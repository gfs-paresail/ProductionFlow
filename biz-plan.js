/**
 * 사업계획 모듈 (생산계획 선행 엑셀형 그리드)
 * - 팀별(판매팀 / 영업팀 / 시공팀 / 특수사업팀 / 금성비나) 영업물량 입력 및 전체 취합
 * - 생산계획과 동일한 기간 드롭다운 · 작업반 필터 · 품목그룹 보기 · 고정열 숨기기 팝오버 · 엑셀형 그리드
 * - 품목별 단가 연동 (수량 × 단가 = 영업금액 / 생산금액 자동 산출)
 * - 팀별 DB 문서 분리 저장 & 소속반(user.dept) 기준 오입력 방지
 */
(function (root) {
  'use strict';

  const TEAM_DEFS = [
    { key: 'sales', label: '판매팀', deptKeywords: ['판매'] },
    { key: 'marketing', label: '영업팀', deptKeywords: ['영업'] },
    { key: 'construct', label: '시공팀', deptKeywords: ['시공'] },
    { key: 'special', label: '특수사업팀', deptKeywords: ['특수'] },
    { key: 'vina', label: '금성비나', deptKeywords: ['금성비나', '비나'] }
  ];
  const TEAM_KEYS = TEAM_DEFS.map(t => t.key);
  const SLICE_KEYS = [...TEAM_KEYS, 'prod', 'prices'];
  const LS_PREFIX = 'pms_bp_v1_';
  const LS_ACTIVE_TEAM = 'pms_bp_active_team_v1';
  const LS_PREFS_KEY = 'pms_bp_view_prefs_v1';

  let bpState = {
    year: String(new Date().getFullYear()),
    selectedMonths: new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]),
    teamTab: (() => {
      try {
        const s = localStorage.getItem(LS_ACTIVE_TEAM);
        return (s && ['summary', ...TEAM_KEYS].includes(s)) ? s : 'summary';
      } catch (e) { return 'summary'; }
    })(),
    procFilter: 'ALL',
    searchQuery: '',
    hideSpec: false,
    hidePrice: false,
    groupByCategory: true,
    hiddenGroups: new Set(),
    collapsedGroups: new Set(),
    dataByYear: {},
    loadedYears: new Set(),
    initialized: false
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function safeInt(v) {
    const n = parseInt(String(v ?? '').replace(/[^0-9-]/g, ''), 10);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  }

  function fmtNum(n) {
    const val = Number(n) || 0;
    return val === 0 ? '0' : val.toLocaleString('ko-KR');
  }

  function getFirestoreHandle() {
    const active = (typeof isFirestoreActive !== 'undefined' && Boolean(isFirestoreActive)) || Boolean(root.isFirestoreActive);
    const firestoreDb = (typeof db !== 'undefined' && db) ? db : (root.db || null);
    return { active, db: firestoreDb };
  }

  function ensureYearBucket(year) {
    const y = String(year);
    if (!bpState.dataByYear[y]) {
      bpState.dataByYear[y] = {
        sales: {},
        marketing: {},
        construct: {},
        special: {},
        vina: {},
        prod: {},
        prices: {}
      };
    }
    return bpState.dataByYear[y];
  }

  function loadViewPrefs() {
    try {
      const raw = localStorage.getItem(LS_PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (typeof p.hideSpec === 'boolean') bpState.hideSpec = p.hideSpec;
      if (typeof p.hidePrice === 'boolean') bpState.hidePrice = p.hidePrice;
      if (typeof p.groupByCategory === 'boolean') bpState.groupByCategory = p.groupByCategory;
      if (Array.isArray(p.selectedMonths) && p.selectedMonths.length > 0) {
        bpState.selectedMonths = new Set(p.selectedMonths.filter(m => m >= 1 && m <= 12));
      }
      if (Array.isArray(p.hiddenGroups)) {
        bpState.hiddenGroups = new Set(p.hiddenGroups);
      }
    } catch (e) { /* ignore */ }
  }

  function saveViewPrefs() {
    try {
      localStorage.setItem(LS_PREFS_KEY, JSON.stringify({
        hideSpec: bpState.hideSpec,
        hidePrice: bpState.hidePrice,
        groupByCategory: bpState.groupByCategory,
        selectedMonths: Array.from(bpState.selectedMonths),
        hiddenGroups: Array.from(bpState.hiddenGroups)
      }));
    } catch (e) { /* ignore */ }
  }

  function getMasterItems() {
    let items = [];
    const mem = root.state?.certMasterItems;
    if (Array.isArray(mem) && mem.length > 0) {
      items = mem;
    } else {
      try {
        const raw = localStorage.getItem('pms_cert_master_items_v1');
        const parsed = raw ? JSON.parse(raw) : null;
        if (Array.isArray(parsed) && parsed.length > 0) items = parsed;
      } catch (e) { /* ignore */ }
      if (items.length === 0) {
        const def = root.PMS_CERT_DEFAULTS?.DEFAULT_CERT_MASTER_ITEMS;
        items = Array.isArray(def) ? def : [];
      }
    }
    return items.filter(it => it && (it.useYn || '사용') === '사용');
  }

  function getItemGroup(item) {
    return String(item?.group || item?.itemGroup || '기타').trim() || '기타';
  }

  function sortGroupNamesByPlanOrder(groupNames) {
    const LINE_ORDER = { '감지기반': 1, '유도등반': 2, '수신기반': 3, '기타': 90 };
    return Array.from(new Set(groupNames)).sort((a, b) => {
      const oa = LINE_ORDER[a] || 50;
      const ob = LINE_ORDER[b] || 50;
      if (oa !== ob) return oa - ob;
      return a.localeCompare(b, 'ko');
    });
  }

  function getItemProcGroup(item) {
    const g = `${item?.group || ''} ${item?.itemGroup || ''} ${item?.name || ''}`;
    if (g.includes('감지')) return '감지기반';
    if (g.includes('유도')) return '유도등반';
    if (g.includes('수신') || g.includes('전원') || g.includes('중계')) return '수신기반';
    return '기타';
  }

  function getItemName(item) {
    if (typeof root.getDisplayItemName === 'function') {
      const disp = root.getDisplayItemName(item);
      if (disp) return disp;
    }
    return String(item?.name || item?.code || '').trim();
  }

  function getMonthWeeksCount(year, month1to12) {
    const y = parseInt(year, 10) || new Date().getFullYear();
    const m = month1to12 - 1;
    const days = new Date(y, m + 1, 0).getDate();
    let mondays = 0;
    for (let d = 1; d <= days; d++) {
      if (new Date(y, m, d).getDay() === 1) mondays++;
    }
    return Math.max(4, Math.min(5, mondays));
  }

  function getSortedSelectedMonths() {
    const arr = Array.from(bpState.selectedMonths).filter(m => m >= 1 && m <= 12).sort((a, b) => a - b);
    return arr.length > 0 ? arr : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  }

  function getCurrentUser() {
    return root.state?.currentUser || null;
  }

  function hasBizPlanEditPermission(user) {
    if (!user || user.role === 'guest') return false;
    if (user.role === 'admin') return true;
    const bpPerm = user.permissions?.bizPlan;
    if (bpPerm === 'view' || bpPerm === 'none') return false;
    return true;
  }

  function canEditTeam(teamKey) {
    const user = getCurrentUser();
    if (!hasBizPlanEditPermission(user)) return false;
    if (user.role === 'admin') return true;
    const dept = String(user.dept || '').trim();
    if (!dept) return false;
    if (teamKey === 'summary') {
      return dept.includes('생산') || dept.includes('관리');
    }
    const def = TEAM_DEFS.find(t => t.key === teamKey);
    if (!def) return false;
    return def.deptKeywords.some(kw => dept.includes(kw));
  }

  function canEditPrices() {
    const user = getCurrentUser();
    if (!hasBizPlanEditPermission(user)) return false;
    if (user.role === 'admin') return true;
    const dept = String(user.dept || '').trim();
    return dept.includes('생산') || dept.includes('관리');
  }

  function getUnitPrice(year, code, item) {
    const bucket = ensureYearBucket(year);
    const p = bucket.prices[code];
    if (p !== undefined && p !== null && p !== '') return safeInt(p);
    return safeInt(item?.unitPrice ?? item?.price ?? 0);
  }

  function getQty(year, sliceKey, code, monthStr) {
    const bucket = ensureYearBucket(year);
    return safeInt(bucket[sliceKey]?.[code]?.[monthStr] ?? 0);
  }

  function setQty(year, sliceKey, code, monthStr, val) {
    const bucket = ensureYearBucket(year);
    if (!bucket[sliceKey]) bucket[sliceKey] = {};
    if (!bucket[sliceKey][code]) bucket[sliceKey][code] = {};
    const q = safeInt(val);
    if (q === 0) {
      delete bucket[sliceKey][code][monthStr];
      if (Object.keys(bucket[sliceKey][code]).length === 0) {
        delete bucket[sliceKey][code];
      }
    } else {
      bucket[sliceKey][code][monthStr] = q;
    }
  }

  function getAggregatedSalesQty(year, code, monthStr) {
    let sum = 0;
    TEAM_KEYS.forEach(tk => {
      sum += getQty(year, tk, code, monthStr);
    });
    return sum;
  }

  function loadLocalYear(year) {
    const y = String(year);
    const bucket = ensureYearBucket(y);
    SLICE_KEYS.forEach(sk => {
      try {
        const raw = localStorage.getItem(`${LS_PREFIX}${y}_${sk}`);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          bucket[sk] = parsed;
        }
      } catch (e) { /* ignore */ }
    });
  }

  function saveLocalSlice(year, sliceKey) {
    const y = String(year);
    const bucket = ensureYearBucket(y);
    try {
      localStorage.setItem(`${LS_PREFIX}${y}_${sliceKey}`, JSON.stringify(bucket[sliceKey] || {}));
    } catch (e) { /* ignore */ }
  }

  async function loadYearFromDb(year, force = false) {
    const y = String(year);
    loadLocalYear(y);
    if (bpState.loadedYears.has(y) && !force) return;
    const { active, db: firestoreDb } = getFirestoreHandle();
    if (!active || !firestoreDb) return;

    const bucket = ensureYearBucket(y);
    try {
      const snaps = await Promise.all(
        SLICE_KEYS.map(sk => firestoreDb.collection('pms_metadata').doc(`biz_plan_${y}__${sk}`).get())
      );
      snaps.forEach((doc, idx) => {
        const sk = SLICE_KEYS[idx];
        if (doc.exists) {
          const d = doc.data() || {};
          if (d.data && typeof d.data === 'object') {
            bucket[sk] = d.data;
            saveLocalSlice(y, sk);
          }
        }
      });
      bpState.loadedYears.add(y);
      renderAll();
    } catch (err) {
      console.warn('사업계획 DB 조회 실패:', err);
    }
  }

  async function saveSliceToDb(year, sliceKey, silent = false) {
    const y = String(year);
    const bucket = ensureYearBucket(y);
    saveLocalSlice(y, sliceKey);

    const { active, db: firestoreDb } = getFirestoreHandle();
    if (!active || !firestoreDb) {
      if (!silent && typeof root.showToast === 'function') {
        root.showToast('로컬에 저장되었습니다.');
      }
      return;
    }
    try {
      const cleanData = JSON.parse(JSON.stringify(bucket[sliceKey] || {}));
      await firestoreDb.collection('pms_metadata').doc(`biz_plan_${y}__${sliceKey}`).set({
        year: y,
        sliceKey,
        data: cleanData,
        updatedAt: Date.now(),
        updatedBy: getCurrentUser()?.name || getCurrentUser()?.loginId || ''
      });
      if (!silent && typeof root.showToast === 'function') {
        const label = sliceKey === 'prod' ? '생산계획(사업)' : (sliceKey === 'prices' ? '단가' : (TEAM_DEFS.find(t => t.key === sliceKey)?.label || sliceKey));
        root.showToast(`${y}년 사업계획 [${label}]이 DB에 저장되었습니다.`);
      }
    } catch (err) {
      console.error('사업계획 DB 저장 실패:', err);
      if (!silent && typeof root.showToast === 'function') {
        root.showToast(`DB 저장 실패: ${err?.message || '알 수 없는 오류'}`);
      }
    }
  }

  function renderMonthsDropdown() {
    const grid = document.getElementById('bp-months-checkbox-grid');
    const badge = document.getElementById('bp-months-badge');
    if (grid) {
      grid.innerHTML = Array.from({ length: 12 }, (_, i) => {
        const m = i + 1;
        const checked = bpState.selectedMonths.has(m) ? 'checked' : '';
        return `<label class="plan-month-chk-item"><input type="checkbox" class="chk-bp-month" value="${m}" ${checked}><span>${m}월</span></label>`;
      }).join('');
    }
    if (badge) {
      const arr = getSortedSelectedMonths();
      if (arr.length === 12) badge.textContent = '전체 (1~12월)';
      else if (arr.length === 1) badge.textContent = `${arr[0]}월`;
      else if (arr[arr.length - 1] - arr[0] === arr.length - 1) badge.textContent = `${arr[0]}월 ~ ${arr[arr.length - 1]}월`;
      else badge.textContent = `${arr.map(m => `${m}월`).join(', ')}`;
    }
  }

  function renderItemGroupChecklist() {
    const listEl = document.getElementById('bp-item-group-checklist');
    const expandActions = document.getElementById('bp-ig-expand-actions');
    const chkMode = document.getElementById('chk-bp-group-by');
    if (chkMode) chkMode.checked = Boolean(bpState.groupByCategory);
    if (expandActions) expandActions.style.display = bpState.groupByCategory ? 'flex' : 'none';
    if (!listEl) return;

    const groupCounts = new Map();
    getMasterItems().forEach(it => {
      if (!it || !it.code) return;
      const g = getItemGroup(it);
      groupCounts.set(g, (groupCounts.get(g) || 0) + 1);
    });

    const orderedNames = sortGroupNamesByPlanOrder(groupCounts.keys());
    listEl.innerHTML = orderedNames.map(g => {
      const cnt = groupCounts.get(g) || 0;
      const checked = !bpState.hiddenGroups.has(g) ? 'checked' : '';
      return `
        <label class="plan-opt-item">
          <input type="checkbox" class="chk-bp-ig-item" value="${esc(g)}" ${checked}>
          <span>${esc(g)} (${cnt})</span>
        </label>
      `;
    }).join('');
  }

  function syncToolbarOptions() {
    const yearSel = document.getElementById('bp-year-select');
    if (yearSel && yearSel.options.length === 0) {
      const curY = new Date().getFullYear();
      yearSel.innerHTML = [curY - 1, curY, curY + 1, curY + 2]
        .map(y => `<option value="${y}">${y}년</option>`)
        .join('');
      yearSel.value = bpState.year;
    }
    renderMonthsDropdown();
    renderItemGroupChecklist();
  }

  function getFilteredItems() {
    const items = getMasterItems();
    const proc = bpState.procFilter || 'ALL';
    const q = String(bpState.searchQuery || '').trim().toLowerCase();
    return items.filter(it => {
      if (!it || !it.code) return false;
      const grp = getItemGroup(it);
      if (bpState.hiddenGroups.has(grp)) return false;
      if (proc !== 'ALL' && getItemProcGroup(it) !== proc) return false;
      if (q) {
        const hay = `${it.code} ${getItemName(it)} ${it.spec || ''} ${it.model || ''} ${grp}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updatePermissionUI() {
    const team = bpState.teamTab;
    const editable = canEditTeam(team);
    const priceEditable = canEditPrices();
    const saveBtn = document.getElementById('btn-bp-save-db');
    const copyBtn = document.getElementById('btn-bp-copy-sales-to-prod');
    const priceBtn = document.getElementById('btn-bp-price-modal');

    if (saveBtn) saveBtn.style.display = editable ? '' : 'none';
    if (copyBtn) {
      const showCopy = (team === 'summary' && editable);
      copyBtn.style.display = showCopy ? '' : 'none';
      copyBtn.style.visibility = '';
      copyBtn.style.pointerEvents = '';
    }
    if (priceBtn) priceBtn.style.display = priceEditable ? '' : 'none';
  }

  function syncFixedColsPopoverCheckboxes() {
    const chkAll = document.getElementById('chk-bp-hide-all-fixed');
    const chkSpec = document.getElementById('chk-bp-hide-spec');
    const chkPrice = document.getElementById('chk-bp-hide-price');
    if (chkSpec) chkSpec.checked = Boolean(bpState.hideSpec);
    if (chkPrice) chkPrice.checked = Boolean(bpState.hidePrice);
    if (chkAll) chkAll.checked = Boolean(bpState.hideSpec && bpState.hidePrice);
  }

  function renderGrid() {
    const thead = document.getElementById('bp-grid-thead');
    const tbody = document.getElementById('bp-grid-tbody');
    const tfoot = document.getElementById('bp-grid-tfoot');
    if (!thead || !tbody) return;

    const year = bpState.year;
    const team = bpState.teamTab;
    const isSummary = team === 'summary';
    const editable = canEditTeam(team);
    const months = getSortedSelectedMonths();
    const items = getFilteredItems();

    document.querySelectorAll('#bp-team-tabs .ncr-chart-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.bpTeam === team);
    });
    syncFixedColsPopoverCheckboxes();
    updatePermissionUI();

    const showSpec = !bpState.hideSpec;
    const showPrice = !bpState.hidePrice;
    const fixedColCount = 3 + (showSpec ? 1 : 0) + (showPrice ? 1 : 0);

    let topMonthCells = '';
    let subMonthCells = '';
    months.forEach(m => {
      const wks = getMonthWeeksCount(year, m);
      if (isSummary) {
        topMonthCells += `<th colspan="2" class="bp-th-sales">${m}월 영업 (${wks}주)</th><th colspan="2" class="bp-th-prod">${m}월 생산 (${wks}주)</th>`;
        subMonthCells += `<th class="bp-th-sales-sub">수량</th><th class="bp-th-sales-sub">영업금액</th><th class="bp-th-prod-sub">수량</th><th class="bp-th-prod-sub">생산금액</th>`;
      } else {
        const tLabel = TEAM_DEFS.find(t => t.key === team)?.label || '영업';
        topMonthCells += `<th colspan="2" class="bp-th-sales">${m}월 ${esc(tLabel)} (${wks}주)</th>`;
        subMonthCells += `<th class="bp-th-sales-sub">수량</th><th class="bp-th-sales-sub">영업금액</th>`;
      }
    });

    const totalTopCols = isSummary
      ? `<th colspan="2" class="bp-th-total">영업 합계</th><th colspan="2" class="bp-th-total-prod">생산 합계</th>`
      : `<th colspan="2" class="bp-th-total">팀 합계</th>`;
    const totalSubCols = isSummary
      ? `<th class="bp-th-total-sub">총수량</th><th class="bp-th-total-sub">총영업금액</th><th class="bp-th-total-sub">총수량</th><th class="bp-th-total-sub">총생산금액</th>`
      : `<th class="bp-th-total-sub">총수량</th><th class="bp-th-total-sub">총영업금액</th>`;

    const noBtnHtml = `<button type="button" class="bp-no-col-btn" id="btn-bp-fixed-cols-trigger" title="열 숨기기 설정 (클릭 또는 우클릭)"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/></svg><span>NO</span></button>`;

    thead.innerHTML = `
      <tr>
        <th rowspan="2" class="bp-sticky-col bp-col-no" title="클릭/우클릭 시 고정열 숨기기 설정">${noBtnHtml}</th>
        <th rowspan="2" class="bp-sticky-col bp-col-code">품목코드</th>
        <th rowspan="2" class="bp-sticky-col bp-col-name bp-sticky-last">품명</th>
        ${showSpec ? '<th rowspan="2" class="bp-col-spec">규격</th>' : ''}
        ${showPrice ? '<th rowspan="2" class="bp-col-price">기준단가</th>' : ''}
        ${totalTopCols}
        ${topMonthCells}
      </tr>
      <tr>
        ${totalSubCols}
        ${subMonthCells}
      </tr>
    `;

    if (items.length === 0) {
      const colSpan = fixedColCount + (isSummary ? 4 + months.length * 4 : 2 + months.length * 2);
      tbody.innerHTML = `<tr><td colspan="${colSpan}" style="text-align:center; padding:32px; color:#94a3b8;">표시할 품목이 없습니다.</td></tr>`;
      if (tfoot) tfoot.innerHTML = '';
      return;
    }

    const createAcc = () => ({
      salesQty: 0,
      salesAmt: 0,
      prodQty: 0,
      prodAmt: 0,
      mSalesQty: new Array(12).fill(0),
      mSalesAmt: new Array(12).fill(0),
      mProdQty: new Array(12).fill(0),
      mProdAmt: new Array(12).fill(0)
    });

    const grand = createAcc();

    const buildItemRowData = (it) => {
      const code = String(it.code).trim();
      const name = getItemName(it);
      const spec = String(it.spec || '').trim();
      const group = getItemGroup(it);
      const unitPrice = getUnitPrice(year, code, it);

      let rowSalesQty = 0;
      let rowSalesAmt = 0;
      let rowProdQty = 0;
      let rowProdAmt = 0;
      let monthTds = '';

      months.forEach(m => {
        const mStr = String(m).padStart(2, '0');
        const mIdx = m - 1;
        const sQty = isSummary ? getAggregatedSalesQty(year, code, mStr) : getQty(year, team, code, mStr);
        const sAmt = sQty * unitPrice;

        rowSalesQty += sQty;
        rowSalesAmt += sAmt;
        grand.mSalesQty[mIdx] += sQty;
        grand.mSalesAmt[mIdx] += sAmt;

        if (isSummary) {
          const pQty = getQty(year, 'prod', code, mStr);
          const pAmt = pQty * unitPrice;
          rowProdQty += pQty;
          rowProdAmt += pAmt;
          grand.mProdQty[mIdx] += pQty;
          grand.mProdAmt[mIdx] += pAmt;

          const prodCell = editable
            ? `<input type="text" inputmode="numeric" class="bp-qty-input" data-slice="prod" data-code="${esc(code)}" data-month="${mStr}" value="${pQty === 0 ? '' : fmtNum(pQty)}" placeholder="0">`
            : `<span class="bp-ro-num">${fmtNum(pQty)}</span>`;

          monthTds += `
            <td class="num-cell bp-cell-sales-qty">${fmtNum(sQty)}</td>
            <td class="num-cell bp-cell-amt">${fmtNum(sAmt)}</td>
            <td class="num-cell bp-cell-prod-qty">${prodCell}</td>
            <td class="num-cell bp-cell-amt" data-amt-cell="prod__${esc(code)}__${mStr}">${fmtNum(pAmt)}</td>
          `;
        } else {
          const salesCell = editable
            ? `<input type="text" inputmode="numeric" class="bp-qty-input" data-slice="${esc(team)}" data-code="${esc(code)}" data-month="${mStr}" value="${sQty === 0 ? '' : fmtNum(sQty)}" placeholder="0">`
            : `<span class="bp-ro-num">${fmtNum(sQty)}</span>`;

          monthTds += `
            <td class="num-cell bp-cell-sales-qty">${salesCell}</td>
            <td class="num-cell bp-cell-amt" data-amt-cell="${esc(team)}__${esc(code)}__${mStr}">${fmtNum(sAmt)}</td>
          `;
        }
      });

      grand.salesQty += rowSalesQty;
      grand.salesAmt += rowSalesAmt;
      grand.prodQty += rowProdQty;
      grand.prodAmt += rowProdAmt;

      const rowTotCols = isSummary
        ? `
          <td class="num-cell bp-tot-cell" data-row-tot-qty="sales__${esc(code)}">${fmtNum(rowSalesQty)}</td>
          <td class="num-cell bp-tot-cell" data-row-tot-amt="sales__${esc(code)}">${fmtNum(rowSalesAmt)}</td>
          <td class="num-cell bp-tot-cell" data-row-tot-qty="prod__${esc(code)}">${fmtNum(rowProdQty)}</td>
          <td class="num-cell bp-tot-cell" data-row-tot-amt="prod__${esc(code)}">${fmtNum(rowProdAmt)}</td>
        `
        : `
          <td class="num-cell bp-tot-cell" data-row-tot-qty="${esc(team)}__${esc(code)}">${fmtNum(rowSalesQty)}</td>
          <td class="num-cell bp-tot-cell" data-row-tot-amt="${esc(team)}__${esc(code)}">${fmtNum(rowSalesAmt)}</td>
        `;

      const formatNo = String(it.formatNo || '').trim() || '-';
      const renderHtml = (rowNo) => `
        <tr class="bp-item-row" data-bp-code="${esc(code)}" data-bp-name="${esc(name)}" data-bp-spec="${esc(spec || '-')}" data-bp-format="${esc(formatNo)}" data-bp-group="${esc(group)}">
          <td class="bp-sticky-col bp-col-no">${rowNo}</td>
          <td class="bp-sticky-col bp-col-code"><code>${esc(code)}</code></td>
          <td class="bp-sticky-col bp-col-name bp-sticky-last" title="${esc(name)}">${esc(name)}</td>
          ${showSpec ? `<td class="bp-col-spec" title="${esc(spec)}">${esc(spec || '-')}</td>` : ''}
          ${showPrice ? `<td class="bp-col-price num-cell">${fmtNum(unitPrice)}</td>` : ''}
          ${rowTotCols}
          ${monthTds}
        </tr>
      `;
      return { code, group, rowSalesQty, rowSalesAmt, rowProdQty, rowProdAmt, renderHtml, it, unitPrice };
    };

    const renderSummaryRow = (cls, noHtml, codeHtml, nameHtml, acc, extraAttrs = '') => {
      let mTds = '';
      months.forEach(m => {
        const mIdx = m - 1;
        if (isSummary) {
          mTds += `
            <td class="num-cell">${fmtNum(acc.mSalesQty[mIdx])}</td>
            <td class="num-cell">${fmtNum(acc.mSalesAmt[mIdx])}</td>
            <td class="num-cell">${fmtNum(acc.mProdQty[mIdx])}</td>
            <td class="num-cell">${fmtNum(acc.mProdAmt[mIdx])}</td>
          `;
        } else {
          mTds += `
            <td class="num-cell">${fmtNum(acc.mSalesQty[mIdx])}</td>
            <td class="num-cell">${fmtNum(acc.mSalesAmt[mIdx])}</td>
          `;
        }
      });
      const totCols = isSummary
        ? `
          <td class="num-cell">${fmtNum(acc.salesQty)}</td>
          <td class="num-cell">${fmtNum(acc.salesAmt)}</td>
          <td class="num-cell">${fmtNum(acc.prodQty)}</td>
          <td class="num-cell">${fmtNum(acc.prodAmt)}</td>
        `
        : `
          <td class="num-cell">${fmtNum(acc.salesQty)}</td>
          <td class="num-cell">${fmtNum(acc.salesAmt)}</td>
        `;
      return `
        <tr class="${cls}" ${extraAttrs}>
          <td class="bp-sticky-col bp-col-no">${noHtml}</td>
          <td class="bp-sticky-col bp-col-code">${codeHtml}</td>
          <td class="bp-sticky-col bp-col-name bp-sticky-last">${nameHtml}</td>
          ${showSpec ? '<td class="bp-col-spec">-</td>' : ''}
          ${showPrice ? '<td class="bp-col-price num-cell">-</td>' : ''}
          ${totCols}
          ${mTds}
        </tr>
      `;
    };

    const builtRows = items.map(buildItemRowData);
    let seqNo = 1;

    if (!bpState.groupByCategory) {
      tbody.innerHTML = builtRows.map(r => r.renderHtml(seqNo++)).join('');
    } else {
      const groupsMap = new Map();
      builtRows.forEach(r => {
        if (!groupsMap.has(r.group)) groupsMap.set(r.group, { rows: [], acc: createAcc() });
        const g = groupsMap.get(r.group);
        g.rows.push(r);
        g.acc.salesQty += r.rowSalesQty;
        g.acc.salesAmt += r.rowSalesAmt;
        g.acc.prodQty += r.rowProdQty;
        g.acc.prodAmt += r.rowProdAmt;
        months.forEach(m => {
          const mStr = String(m).padStart(2, '0');
          const mIdx = m - 1;
          const sq = isSummary ? getAggregatedSalesQty(year, r.code, mStr) : getQty(year, team, r.code, mStr);
          g.acc.mSalesQty[mIdx] += sq;
          g.acc.mSalesAmt[mIdx] += sq * r.unitPrice;
          if (isSummary) {
            const pq = getQty(year, 'prod', r.code, mStr);
            g.acc.mProdQty[mIdx] += pq;
            g.acc.mProdAmt[mIdx] += pq * r.unitPrice;
          }
        });
      });

      const bodyParts = [];
      const orderedGrpNames = sortGroupNamesByPlanOrder(groupsMap.keys());
      orderedGrpNames.forEach(grpName => {
        const g = groupsMap.get(grpName);
        if (!g) return;
        const isCollapsed = bpState.collapsedGroups.has(grpName);
        const chevron = isCollapsed ? '▸' : '▾';
        bodyParts.push(renderSummaryRow(
          `bp-group-row${isCollapsed ? ' is-collapsed' : ''}`,
          seqNo++,
          '[그룹]',
          `<span class="bp-grp-chevron">${chevron}</span> <strong>${esc(grpName)}</strong> <span class="bp-grp-cnt">(${g.rows.length}종)</span>`,
          g.acc,
          `data-bp-grp-toggle="${esc(grpName)}"`
        ));
        if (!isCollapsed) {
          g.rows.forEach(r => bodyParts.push(r.renderHtml(seqNo++)));
        }
      });
      tbody.innerHTML = bodyParts.join('');
    }

    if (tfoot) {
      tfoot.innerHTML = renderSummaryRow('bp-grand-row', '계', '합 계', `${items.length}개 품목`, grand);
    }
  }

  function updateRowComputedCells(code, sliceKey, monthStr) {
    const year = bpState.year;
    const months = getSortedSelectedMonths();
    const item = getMasterItems().find(it => String(it.code).trim() === code);
    const unitPrice = getUnitPrice(year, code, item);

    const qty = getQty(year, sliceKey, code, monthStr);
    const amt = qty * unitPrice;
    const amtCell = document.querySelector(`[data-amt-cell="${sliceKey}__${code}__${monthStr}"]`);
    if (amtCell) amtCell.textContent = fmtNum(amt);

    let totQty = 0;
    months.forEach(m => {
      totQty += getQty(year, sliceKey, code, String(m).padStart(2, '0'));
    });
    const totAmt = totQty * unitPrice;
    const totQtyCell = document.querySelector(`[data-row-tot-qty="${sliceKey}__${code}"]`);
    const totAmtCell = document.querySelector(`[data-row-tot-amt="${sliceKey}__${code}"]`);
    if (totQtyCell) totQtyCell.textContent = fmtNum(totQty);
    if (totAmtCell) totAmtCell.textContent = fmtNum(totAmt);
  }

  function renderPriceModal() {
    const tbody = document.getElementById('bp-price-tbody');
    if (!tbody) return;
    const q = String(document.getElementById('bp-price-search')?.value || '').trim().toLowerCase();
    const year = bpState.year;
    const items = getMasterItems().filter(it => {
      if (!it || !it.code) return false;
      if (!q) return true;
      return `${it.code} ${getItemName(it)} ${it.spec || ''}`.toLowerCase().includes(q);
    });
    tbody.innerHTML = items.map(it => {
      const code = String(it.code).trim();
      const price = getUnitPrice(year, code, it);
      return `
        <tr>
          <td><code>${esc(code)}</code></td>
          <td>${esc(getItemName(it))}</td>
          <td style="font-size:11.5px; color:#64748b;">${esc(it.spec || '-')}</td>
          <td><input type="text" inputmode="numeric" class="form-input form-input-sm bp-price-inp" data-code="${esc(code)}" value="${price === 0 ? '' : fmtNum(price)}" placeholder="0" style="text-align:right;"></td>
        </tr>
      `;
    }).join('');
  }

  function openPriceModal() {
    const overlay = document.getElementById('bp-price-modal-overlay');
    if (!overlay) return;
    renderPriceModal();
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closePriceModal() {
    const overlay = document.getElementById('bp-price-modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function exportExcel() {
    const year = bpState.year;
    const team = bpState.teamTab;
    const isSummary = team === 'summary';
    const months = getSortedSelectedMonths();
    const items = getFilteredItems();

    const headers = ['품목코드', '품명', '규격', '기준단가'];
    if (isSummary) {
      headers.push('영업 총수량', '영업 총금액', '생산 총수량', '생산 총금액');
      months.forEach(m => headers.push(`${m}월 영업수량`, `${m}월 영업금액`, `${m}월 생산수량`, `${m}월 생산금액`));
    } else {
      const tLabel = TEAM_DEFS.find(t => t.key === team)?.label || team;
      headers.push(`${tLabel} 총수량`, `${tLabel} 총금액`);
      months.forEach(m => headers.push(`${m}월 ${tLabel}수량`, `${m}월 영업금액`));
    }

    const rows = items.map(it => {
      const code = String(it.code).trim();
      const unitPrice = getUnitPrice(year, code, it);
      const row = [code, getItemName(it), it.spec || '', unitPrice];
      let sTotQ = 0, sTotA = 0, pTotQ = 0, pTotA = 0;
      const mVals = [];
      months.forEach(m => {
        const mStr = String(m).padStart(2, '0');
        const sq = isSummary ? getAggregatedSalesQty(year, code, mStr) : getQty(year, team, code, mStr);
        const sa = sq * unitPrice;
        sTotQ += sq; sTotA += sa;
        if (isSummary) {
          const pq = getQty(year, 'prod', code, mStr);
          const pa = pq * unitPrice;
          pTotQ += pq; pTotA += pa;
          mVals.push(sq, sa, pq, pa);
        } else {
          mVals.push(sq, sa);
        }
      });
      if (isSummary) row.push(sTotQ, sTotA, pTotQ, pTotA, ...mVals);
      else row.push(sTotQ, sTotA, ...mVals);
      return row;
    });

    const teamName = isSummary ? '전체취합' : (TEAM_DEFS.find(t => t.key === team)?.label || team);
    if (root.XLSXEngine && typeof root.XLSXEngine.exportMultiSheetWorkbook === 'function') {
      root.XLSXEngine.exportMultiSheetWorkbook([{ name: teamName, headers, rows }], `사업계획_${year}년_${teamName}.xls`);
    }
  }

  function renderAll() {
    syncToolbarOptions();
    renderGrid();
  }

  function initEvents() {
    if (bpState.initialized) return;
    bpState.initialized = true;
    loadLocalYear(bpState.year);
    loadViewPrefs();

    document.getElementById('bp-year-select')?.addEventListener('change', async (e) => {
      bpState.year = e.target.value;
      await loadYearFromDb(bpState.year);
      renderAll();
    });

    // 기간 드롭다운 (생산계획과 동일)
    const monthWrap = document.getElementById('bp-month-dropdown-wrap');
    document.getElementById('btn-bp-months')?.addEventListener('click', (e) => {
      e.stopPropagation();
      monthWrap?.classList.toggle('is-open');
    });
    document.getElementById('btn-bp-months-all')?.addEventListener('click', () => {
      bpState.selectedMonths = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
      saveViewPrefs();
      renderMonthsDropdown();
      renderGrid();
    });
    document.querySelectorAll('[data-bp-q]').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = parseInt(btn.dataset.bpQ, 10);
        const start = (q - 1) * 3 + 1;
        bpState.selectedMonths = new Set([start, start + 1, start + 2]);
        saveViewPrefs();
        renderMonthsDropdown();
        renderGrid();
      });
    });
    document.getElementById('bp-months-checkbox-grid')?.addEventListener('change', (e) => {
      const chk = e.target.closest('.chk-bp-month');
      if (!chk) return;
      const m = parseInt(chk.value, 10);
      if (chk.checked) bpState.selectedMonths.add(m);
      else if (bpState.selectedMonths.size > 1) bpState.selectedMonths.delete(m);
      else chk.checked = true;
      saveViewPrefs();
      renderMonthsDropdown();
      renderGrid();
    });

    document.getElementById('bp-group-filter')?.addEventListener('change', (e) => {
      bpState.procFilter = e.target.value || 'ALL';
      renderGrid();
    });
    document.getElementById('bp-search-input')?.addEventListener('input', (e) => {
      bpState.searchQuery = e.target.value || '';
      renderGrid();
    });

    // 품목그룹 드롭다운 (생산계획과 동일)
    const igWrap = document.getElementById('bp-item-group-dropdown-wrap');
    document.getElementById('btn-bp-item-groups')?.addEventListener('click', (e) => {
      e.stopPropagation();
      igWrap?.classList.toggle('is-open');
    });
    document.getElementById('chk-bp-group-by')?.addEventListener('change', (e) => {
      bpState.groupByCategory = Boolean(e.target.checked);
      saveViewPrefs();
      renderItemGroupChecklist();
      renderGrid();
    });
    document.getElementById('btn-bp-ig-expand-all')?.addEventListener('click', () => {
      bpState.collapsedGroups.clear();
      renderGrid();
    });
    document.getElementById('btn-bp-ig-collapse-all')?.addEventListener('click', () => {
      getMasterItems().forEach(it => bpState.collapsedGroups.add(getItemGroup(it)));
      renderGrid();
    });
    document.getElementById('btn-bp-ig-show-all')?.addEventListener('click', () => {
      bpState.hiddenGroups.clear();
      saveViewPrefs();
      renderItemGroupChecklist();
      renderGrid();
    });
    document.getElementById('btn-bp-ig-hide-all')?.addEventListener('click', () => {
      getMasterItems().forEach(it => bpState.hiddenGroups.add(getItemGroup(it)));
      saveViewPrefs();
      renderItemGroupChecklist();
      renderGrid();
    });
    document.getElementById('bp-item-group-checklist')?.addEventListener('change', (e) => {
      const chk = e.target.closest('.chk-bp-ig-item');
      if (!chk) return;
      if (chk.checked) bpState.hiddenGroups.delete(chk.value);
      else bpState.hiddenGroups.add(chk.value);
      saveViewPrefs();
      renderGrid();
    });

    // 고정열 숨기기 팝오버 (NO 버튼 클릭 또는 고정열 헤더 우클릭)
    const fixedPopover = document.getElementById('bp-fixed-cols-popover');
    const openFixedColsPopover = (x, y) => {
      if (!fixedPopover) return;
      syncFixedColsPopoverCheckboxes();
      fixedPopover.style.display = 'block';
      const popW = fixedPopover.offsetWidth || 195;
      const popH = fixedPopover.offsetHeight || 120;
      const left = (x + popW > window.innerWidth - 10) ? Math.max(10, window.innerWidth - popW - 10) : x;
      const top = (y + popH > window.innerHeight - 10) ? Math.max(10, window.innerHeight - popH - 10) : y;
      fixedPopover.style.left = `${left}px`;
      fixedPopover.style.top = `${top}px`;
    };
    document.getElementById('bp-grid-thead')?.addEventListener('click', (e) => {
      const btn = e.target.closest('#btn-bp-fixed-cols-trigger');
      if (!btn) return;
      e.stopPropagation();
      const rect = btn.getBoundingClientRect();
      if (fixedPopover && fixedPopover.style.display === 'block') {
        fixedPopover.style.display = 'none';
      } else {
        openFixedColsPopover(rect.left, rect.bottom + 4);
      }
    });
    document.getElementById('bp-grid-thead')?.addEventListener('contextmenu', (e) => {
      if (!e.target.closest('.bp-sticky-col')) return;
      e.preventDefault();
      openFixedColsPopover(e.clientX, e.clientY);
    });
    document.getElementById('chk-bp-hide-all-fixed')?.addEventListener('change', (e) => {
      const v = Boolean(e.target.checked);
      bpState.hideSpec = v;
      bpState.hidePrice = v;
      saveViewPrefs();
      renderGrid();
    });
    document.getElementById('chk-bp-hide-spec')?.addEventListener('change', (e) => {
      bpState.hideSpec = Boolean(e.target.checked);
      saveViewPrefs();
      renderGrid();
    });
    document.getElementById('chk-bp-hide-price')?.addEventListener('change', (e) => {
      bpState.hidePrice = Boolean(e.target.checked);
      saveViewPrefs();
      renderGrid();
    });

    document.addEventListener('click', (e) => {
      if (monthWrap && !monthWrap.contains(e.target)) monthWrap.classList.remove('is-open');
      if (igWrap && !igWrap.contains(e.target)) igWrap.classList.remove('is-open');
      if (fixedPopover && fixedPopover.style.display !== 'none' && !fixedPopover.contains(e.target) && !e.target.closest('#btn-bp-fixed-cols-trigger')) {
        fixedPopover.style.display = 'none';
      }
    });

    document.getElementById('bp-team-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bp-team]');
      if (!btn) return;
      bpState.teamTab = btn.dataset.bpTeam || 'summary';
      try { localStorage.setItem(LS_ACTIVE_TEAM, bpState.teamTab); } catch (err) { /* ignore */ }
      renderGrid();
    });

    // 그리드 인터랙션 (엑셀형 범위 선택, 그룹 접기, 수량 전체선택, 키보드 이동, 호버 툴팁, 복사/붙여넣기)
    const tableEl = document.getElementById('bp-grid-table');
    const tbody = document.getElementById('bp-grid-tbody');
    const hoverTip = document.getElementById('bp-row-hover-tooltip');
    let selectOnMouseUp = null;
    const bpGridSel = { anchor: null, focus: null, isDragging: false };

    const getBpSelectionBounds = () => {
      if (!bpGridSel.anchor || !bpGridSel.focus) return null;
      return {
        r1: Math.min(bpGridSel.anchor.r, bpGridSel.focus.r),
        r2: Math.max(bpGridSel.anchor.r, bpGridSel.focus.r),
        c1: Math.min(bpGridSel.anchor.c, bpGridSel.focus.c),
        c2: Math.max(bpGridSel.anchor.c, bpGridSel.focus.c)
      };
    };

    const applyBpSelectionClasses = () => {
      if (!tbody) return;
      tbody.querySelectorAll('td.plan-cell-selected, td.plan-cell-active, td.plan-range-top, td.plan-range-bottom, td.plan-range-left, td.plan-range-right').forEach(td => {
        td.classList.remove('plan-cell-selected', 'plan-cell-active', 'plan-range-top', 'plan-range-bottom', 'plan-range-left', 'plan-range-right');
      });
      const range = getBpSelectionBounds();
      if (!range) return;
      const trs = Array.from(tbody.querySelectorAll('tr'));
      for (let r = range.r1; r <= range.r2; r++) {
        const tr = trs[r];
        if (!tr) continue;
        for (let c = range.c1; c <= range.c2; c++) {
          const td = tr.cells[c];
          if (!td) continue;
          td.classList.add('plan-cell-selected');
          if (r === range.r1) td.classList.add('plan-range-top');
          if (r === range.r2) td.classList.add('plan-range-bottom');
          if (c === range.c1) td.classList.add('plan-range-left');
          if (c === range.c2) td.classList.add('plan-range-right');
          if (bpGridSel.focus && r === bpGridSel.focus.r && c === bpGridSel.focus.c) {
            td.classList.add('plan-cell-active');
          }
        }
      }
    };

    const getCellCoords = (td) => {
      if (!td || !tbody) return null;
      const tr = td.closest('tr');
      if (!tr || !tbody.contains(tr)) return null;
      const r = Array.prototype.indexOf.call(tbody.children, tr);
      const c = td.cellIndex;
      if (r < 0 || c < 0) return null;
      return { r, c };
    };

    tbody?.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      if (e.target.closest('[data-bp-grp-toggle]')) return;
      const td = e.target.closest('td');
      const coords = getCellCoords(td);
      if (!coords) return;

      if (e.shiftKey && bpGridSel.anchor) {
        e.preventDefault();
        bpGridSel.focus = coords;
        applyBpSelectionClasses();
        return;
      }

      bpGridSel.anchor = coords;
      bpGridSel.focus = coords;
      bpGridSel.isDragging = true;
      tableEl?.classList.add('is-bp-dragging');
      applyBpSelectionClasses();
    });

    document.addEventListener('mouseup', () => {
      if (!bpGridSel.isDragging) return;
      bpGridSel.isDragging = false;
      tableEl?.classList.remove('is-bp-dragging');
    });

    tbody?.addEventListener('click', (e) => {
      const grpRow = e.target.closest('[data-bp-grp-toggle]');
      if (grpRow) {
        const gName = grpRow.dataset.bpGrpToggle;
        if (bpState.collapsedGroups.has(gName)) bpState.collapsedGroups.delete(gName);
        else bpState.collapsedGroups.add(gName);
        bpGridSel.anchor = null;
        bpGridSel.focus = null;
        renderGrid();
      }
    });

    tbody?.addEventListener('focusin', (e) => {
      const inp = e.target.closest('.bp-qty-input');
      if (!inp) return;
      inp.value = inp.value.replace(/,/g, '');
      selectOnMouseUp = inp;
      inp.select();
      const coords = getCellCoords(inp.closest('td'));
      if (coords && !bpGridSel.isDragging) {
        bpGridSel.anchor = coords;
        bpGridSel.focus = coords;
        applyBpSelectionClasses();
      }
    });

    tbody?.addEventListener('mouseup', (e) => {
      const inp = e.target.closest('.bp-qty-input');
      if (inp && selectOnMouseUp === inp) {
        if (!bpGridSel.anchor || !bpGridSel.focus || (bpGridSel.anchor.r === bpGridSel.focus.r && bpGridSel.anchor.c === bpGridSel.focus.c)) {
          e.preventDefault();
          inp.select();
        }
      }
      selectOnMouseUp = null;
    });

    tbody?.addEventListener('keydown', (e) => {
      const inp = e.target.closest('.bp-qty-input');
      if (!inp) return;
      if (e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const dir = e.key === 'ArrowUp' ? -1 : 1;
        const allTrs = Array.from(tbody.querySelectorAll('tr[data-bp-code]'));
        const curTr = inp.closest('tr[data-bp-code]');
        const rIdx = allTrs.indexOf(curTr);
        const colIdx = Array.from(curTr.querySelectorAll('.bp-qty-input')).indexOf(inp);
        const nextTr = allTrs[rIdx + dir];
        if (nextTr) {
          const nextInp = nextTr.querySelectorAll('.bp-qty-input')[colIdx];
          if (nextInp) nextInp.focus();
        }
      }
    });

    document.addEventListener('keydown', async (e) => {
      const pane = document.getElementById('tab-biz-plan');
      if (!pane || !pane.classList.contains('active')) return;
      const range = getBpSelectionBounds();
      if (!range || !tbody) return;

      const activeEl = document.activeElement;
      const isEditingSingleInput = activeEl && activeEl.classList?.contains('bp-qty-input');
      const isMultiCell = range.r1 !== range.r2 || range.c1 !== range.c2;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (isEditingSingleInput && !isMultiCell && activeEl.selectionStart !== activeEl.selectionEnd) return;
        e.preventDefault();
        const trs = Array.from(tbody.querySelectorAll('tr'));
        const lines = [];
        for (let r = range.r1; r <= range.r2; r++) {
          const tr = trs[r];
          if (!tr) continue;
          const rowVals = [];
          for (let c = range.c1; c <= range.c2; c++) {
            const td = tr.cells[c];
            if (!td) { rowVals.push(''); continue; }
            const qInp = td.querySelector('.bp-qty-input');
            rowVals.push(qInp ? (qInp.value || '0').replace(/,/g, '') : td.textContent.trim().replace(/,/g, ''));
          }
          lines.push(rowVals.join('\t'));
        }
        try {
          await navigator.clipboard.writeText(lines.join('\n'));
          if (typeof root.showToast === 'function') {
            root.showToast(`선택한 ${(range.r2 - range.r1 + 1)}행 × ${(range.c2 - range.c1 + 1)}열이 복사되었습니다.`);
          }
        } catch (err) { /* ignore */ }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && (!isEditingSingleInput || isMultiCell)) {
        e.preventDefault();
        const trs = Array.from(tbody.querySelectorAll('tr'));
        let cleared = 0;
        for (let r = range.r1; r <= range.r2; r++) {
          const tr = trs[r];
          if (!tr) continue;
          for (let c = range.c1; c <= range.c2; c++) {
            const qInp = tr.cells[c]?.querySelector('.bp-qty-input');
            if (!qInp) continue;
            const { slice, code, month } = qInp.dataset;
            setQty(bpState.year, slice, code, month, '');
            cleared++;
          }
        }
        if (cleared > 0) {
          if (typeof root.markAsDirty === 'function') root.markAsDirty(true);
          renderGrid();
          applyBpSelectionClasses();
        }
      }
    });

    tbody?.addEventListener('input', (e) => {
      const inp = e.target.closest('.bp-qty-input');
      if (!inp) return;
      const { slice, code, month } = inp.dataset;
      setQty(bpState.year, slice, code, month, inp.value);
      updateRowComputedCells(code, slice, month);
      if (typeof root.markAsDirty === 'function') root.markAsDirty(true);
    });

    tbody?.addEventListener('blur', (e) => {
      const inp = e.target.closest('.bp-qty-input');
      if (!inp) return;
      const q = safeInt(inp.value);
      inp.value = q === 0 ? '' : fmtNum(q);
      setTimeout(() => {
        if (!tbody.contains(document.activeElement)) {
          renderGrid();
        }
      }, 40);
    }, true);

    tbody?.addEventListener('mousemove', (e) => {
      if (bpGridSel.isDragging) {
        if (hoverTip) hoverTip.style.display = 'none';
        const td = e.target.closest('td');
        const coords = getCellCoords(td);
        if (coords && (!bpGridSel.focus || bpGridSel.focus.r !== coords.r || bpGridSel.focus.c !== coords.c)) {
          bpGridSel.focus = coords;
          if (coords.r !== bpGridSel.anchor?.r || coords.c !== bpGridSel.anchor?.c) {
            if (document.activeElement && document.activeElement.classList?.contains('bp-qty-input')) {
              document.activeElement.blur();
            }
            window.getSelection()?.removeAllRanges();
          }
          applyBpSelectionClasses();
        }
        return;
      }
      if (!hoverTip) return;
      const tr = e.target.closest('tr[data-bp-code]');
      if (!tr) {
        hoverTip.style.display = 'none';
        return;
      }
      const code = tr.dataset.bpCode || '';
      const name = tr.dataset.bpName || '-';
      const spec = tr.dataset.bpSpec || '-';
      const formatNo = tr.dataset.bpFormat || '-';
      if (hoverTip.dataset.curCode !== code) {
        hoverTip.dataset.curCode = code;
        hoverTip.innerHTML = `
          <div class="doc-tt-row"><span class="doc-tt-lbl">품명</span><span class="doc-tt-val">${esc(name)}</span></div>
          <div class="doc-tt-row"><span class="doc-tt-lbl">규격</span><span class="doc-tt-val">${esc(spec)}</span></div>
          <div class="doc-tt-row"><span class="doc-tt-lbl">형식번호</span><span class="doc-tt-val">${esc(formatNo)}</span></div>
        `;
      }
      hoverTip.style.display = 'block';
      const tipW = hoverTip.offsetWidth || 260;
      const tipH = hoverTip.offsetHeight || 64;
      const x = (e.clientX + 16 + tipW > window.innerWidth - 10) ? Math.max(10, e.clientX - tipW - 12) : e.clientX + 16;
      const y = (e.clientY + 16 + tipH > window.innerHeight - 10) ? Math.max(10, e.clientY - tipH - 12) : e.clientY + 16;
      hoverTip.style.left = `${x}px`;
      hoverTip.style.top = `${y}px`;
    });

    tbody?.addEventListener('mouseleave', () => {
      if (hoverTip) {
        hoverTip.style.display = 'none';
        delete hoverTip.dataset.curCode;
      }
    });

    tbody?.addEventListener('paste', (e) => {
      const startInp = e.target.closest('.bp-qty-input');
      if (!startInp) return;
      const text = e.clipboardData?.getData('text/plain');
      if (!text || (!text.includes('\t') && !text.includes('\n'))) return;
      e.preventDefault();

      const rowsData = text.replace(/\r/g, '').split('\n').filter((l, idx, arr) => idx < arr.length - 1 || l !== '');
      const allTrs = Array.from(tbody.querySelectorAll('tr[data-bp-code]'));
      const startTr = startInp.closest('tr[data-bp-code]');
      const startRowIdx = allTrs.indexOf(startTr);
      if (startRowIdx < 0) return;

      const startInps = Array.from(startTr.querySelectorAll('.bp-qty-input'));
      const startColIdx = startInps.indexOf(startInp);
      if (startColIdx < 0) return;

      rowsData.forEach((line, rOff) => {
        const tr = allTrs[startRowIdx + rOff];
        if (!tr) return;
        const rowInps = Array.from(tr.querySelectorAll('.bp-qty-input'));
        const cols = line.split('\t');
        cols.forEach((val, cOff) => {
          const targetInp = rowInps[startColIdx + cOff];
          if (!targetInp) return;
          const { slice, code, month } = targetInp.dataset;
          setQty(bpState.year, slice, code, month, val);
        });
      });
      if (typeof root.markAsDirty === 'function') root.markAsDirty(true);
      renderGrid();
    });

    document.getElementById('btn-bp-copy-sales-to-prod')?.addEventListener('click', () => {
      if (!canEditTeam('summary')) return;
      if (!confirm(`${bpState.year}년 취합된 영업 수량을 생산 수량 초안으로 복사하시겠습니까? (저장 버튼을 눌러야 DB에 반영됩니다)`)) return;
      const year = bpState.year;
      const months = getSortedSelectedMonths();
      getFilteredItems().forEach(it => {
        const code = String(it.code).trim();
        months.forEach(m => {
          const mStr = String(m).padStart(2, '0');
          const sq = getAggregatedSalesQty(year, code, mStr);
          setQty(year, 'prod', code, mStr, sq);
        });
      });
      renderGrid();
      if (typeof root.showToast === 'function') root.showToast('영업 합계 수량이 생산 수량으로 복사되었습니다.');
    });

    document.getElementById('btn-bp-save-db')?.addEventListener('click', async () => {
      const sliceKey = bpState.teamTab === 'summary' ? 'prod' : bpState.teamTab;
      if (!canEditTeam(bpState.teamTab)) return;
      const runSave = () => saveSliceToDb(bpState.year, sliceKey, false);
      if (typeof root.withButtonLoading === 'function') {
        await root.withButtonLoading('btn-bp-save-db', '저장 중...', runSave);
      } else {
        await runSave();
      }
    });

    document.getElementById('btn-bp-export-xlsx')?.addEventListener('click', exportExcel);

    document.getElementById('btn-bp-price-modal')?.addEventListener('click', openPriceModal);
    document.getElementById('btn-close-bp-price-modal')?.addEventListener('click', closePriceModal);
    document.getElementById('btn-cancel-bp-price')?.addEventListener('click', closePriceModal);
    document.getElementById('bp-price-search')?.addEventListener('input', renderPriceModal);
    document.getElementById('btn-save-bp-price')?.addEventListener('click', async () => {
      const bucket = ensureYearBucket(bpState.year);
      document.querySelectorAll('#bp-price-tbody .bp-price-inp').forEach(inp => {
        const code = inp.dataset.code;
        const val = safeInt(inp.value);
        if (code) {
          if (val > 0) bucket.prices[code] = val;
          else delete bucket.prices[code];
        }
      });
      closePriceModal();
      await saveSliceToDb(bpState.year, 'prices', false);
      renderGrid();
    });
  }

  root.BizPlanModule = {
    onActivate() {
      initEvents();
      loadYearFromDb(bpState.year);
      renderAll();
    },
    loadFromDb() {
      return loadYearFromDb(bpState.year, true);
    },
    renderAll
  };
})(window);
