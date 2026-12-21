/**
 * 사업계획 경영보고자료 & 공수·인원 집계 모듈
 * - 경영보고자료: 연간 총괄(당해+차년도), 월별 집계(수량/금액 + 점유율), 물량 변동표(재고일수 경보)
 * - 공수·인원 집계: 반별 공수 집계표 + 전사 보고자료 + ExcelJS 내려받기
 */
(function (root) {
  'use strict';

  const LS_REPORT_PREFS = 'pms_bp_rep_prefs_v1';
  const LS_WF_OVERRIDES = 'pms_bp_wf_overrides_v1';

  const repState = {
    year: String(new Date().getFullYear()),
    tab: 'annual', // 'annual' | 'monthly' | 'variance'
    metric: 'qty', // 'qty' | 'amount'
    focusMonth1: Math.max(1, new Date().getMonth()),
    focusMonth2: new Date().getMonth() + 1,
    focusQuarter: Math.floor(new Date().getMonth() / 3) + 1,
    focusShareQuarter: Math.floor(new Date().getMonth() / 3) + 1,
    varMonth: new Date().getMonth() + 1,
    varSnap1: '',
    varSnap2: '__CURRENT__',
    summaryNotes: {},
    customGroups: [], // [{ id, name, entries: [{ type: 'item'|'itemGroup', code?, name? }] }]
    initialized: false
  };

  const wfState = {
    year: String(new Date().getFullYear()),
    version: 'h1',
    dailyHours: 8,
    overrides: {}, // { `${year}_${ver}`: { lines: { line: { m: { workers, days, overtime } } }, notes: { m: '' } } }
    initialized: false
  };

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function fmtInt(n) {
    const v = Math.round(Number(n) || 0);
    return v === 0 ? '-' : v.toLocaleString('ko-KR');
  }

  function fmtIntZero(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }

  function fmtMillion(n) {
    const v = Math.round((Number(n) || 0) / 1000000);
    return v === 0 ? '-' : v.toLocaleString('ko-KR');
  }

  function fmtPct(n, digits = 1) {
    if (!Number.isFinite(n)) return '-';
    return `${n.toFixed(digits)}%`;
  }

  function getCtx() {
    return typeof root.getPmsReportContext === 'function'
      ? root.getPmsReportContext()
      : { planData: null, planHistory: [], stConfig: { items: [] }, workers: [], attendanceHolidays: {}, certMasterItems: [] };
  }

  function loadRepPrefs() {
    try {
      const raw = localStorage.getItem(LS_REPORT_PREFS);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p.tab) repState.tab = p.tab;
      if (p.metric) repState.metric = p.metric;
      if (p.focusMonth1) repState.focusMonth1 = Number(p.focusMonth1);
      if (p.focusMonth2) repState.focusMonth2 = Number(p.focusMonth2);
      if (p.focusQuarter) repState.focusQuarter = Number(p.focusQuarter);
      if (p.focusShareQuarter) repState.focusShareQuarter = Number(p.focusShareQuarter);
      else if (p.focusQuarter) repState.focusShareQuarter = Number(p.focusQuarter);
      if (p.varMonth) repState.varMonth = Number(p.varMonth);
      if (p.summaryNotes && typeof p.summaryNotes === 'object') repState.summaryNotes = p.summaryNotes;
      if (Array.isArray(p.customGroups)) repState.customGroups = p.customGroups;
    } catch (e) { /* ignore */ }
  }

  function saveRepPrefs() {
    try {
      localStorage.setItem(LS_REPORT_PREFS, JSON.stringify({
        tab: repState.tab,
        metric: repState.metric,
        focusMonth1: repState.focusMonth1,
        focusMonth2: repState.focusMonth2,
        focusQuarter: repState.focusQuarter,
        focusShareQuarter: repState.focusShareQuarter,
        varMonth: repState.varMonth,
        summaryNotes: repState.summaryNotes,
        customGroups: repState.customGroups
      }));
    } catch (e) { /* ignore */ }
  }

  function loadWfOverrides() {
    try {
      const raw = localStorage.getItem(LS_WF_OVERRIDES);
      if (raw) wfState.overrides = JSON.parse(raw) || {};
    } catch (e) { wfState.overrides = {}; }
  }

  function saveWfOverrides() {
    try {
      localStorage.setItem(LS_WF_OVERRIDES, JSON.stringify(wfState.overrides || {}));
    } catch (e) { /* ignore */ }
  }

  let wfDbLoaded = false;
  async function loadWfOverridesFromDb() {
    if (wfDbLoaded) return;
    const ctx = getCtx();
    const db = typeof ctx.getDb === 'function' ? ctx.getDb() : null;
    const active = typeof ctx.isFirestoreActive === 'function' ? ctx.isFirestoreActive() : false;
    if (!active || !db) return;
    try {
      const doc = await db.collection('pms_metadata').doc('bp_workforce_overrides').get();
      wfDbLoaded = true;
      if (doc.exists && doc.data()) {
        const d = doc.data();
        if (d.overrides && typeof d.overrides === 'object') {
          wfState.overrides = d.overrides;
          syncWfBaseSnapshot(d.overrides);
          saveWfOverrides();
        }
        if (Number(d.dailyHours) > 0) {
          wfState.dailyHours = Number(d.dailyHours);
        }
      }
      startWfRealtimeSync();
    } catch (e) {
      console.warn('[BizPlanWorkforce] DB 로드 실패:', e);
    }
  }

  let _wfUnsubscribe = null;
  function startWfRealtimeSync() {
    const ctx = getCtx();
    const db = typeof ctx.getDb === 'function' ? ctx.getDb() : null;
    const active = typeof ctx.isFirestoreActive === 'function' ? ctx.isFirestoreActive() : false;
    if (!active || !db || _wfUnsubscribe) return;
    try {
      _wfUnsubscribe = db.collection('pms_metadata').doc('bp_workforce_overrides').onSnapshot((snap) => {
        if (!snap.exists) return;
        if (snap.metadata && snap.metadata.hasPendingWrites) return;
        if (_wfSaveInFlight) return;
        const d = snap.data() || {};
        if (d.overrides && typeof d.overrides === 'object') {
          wfState.overrides = d.overrides;
          syncWfBaseSnapshot(d.overrides);
          saveWfOverrides();
        }
        if (Number(d.dailyHours) > 0) {
          wfState.dailyHours = Number(d.dailyHours);
        }
      }, (err) => {
        console.warn('[BizPlanWorkforce] 실시간 동기화 오류:', err);
      });
    } catch (e) { /* ignore */ }
  }

  let _wfBaseMap = new Map();
  let _wfSaveInFlight = null;

  function syncWfBaseSnapshot(ovObj) {
    const m = new Map();
    Object.entries(ovObj && typeof ovObj === 'object' ? ovObj : {}).forEach(([k, v]) => {
      try { m.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ }
    });
    _wfBaseMap = m;
  }

  function mergeDeepObjThreeWay(baseObj, localObj, remoteObj) {
    const b = (baseObj && typeof baseObj === 'object' && !Array.isArray(baseObj)) ? baseObj : {};
    const l = (localObj && typeof localObj === 'object' && !Array.isArray(localObj)) ? localObj : {};
    const r = (remoteObj && typeof remoteObj === 'object' && !Array.isArray(remoteObj)) ? remoteObj : {};
    const merged = JSON.parse(JSON.stringify(r));
    const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]);
    keys.forEach(k => {
      const bHas = Object.prototype.hasOwnProperty.call(b, k);
      const lHas = Object.prototype.hasOwnProperty.call(l, k);
      const bVal = b[k];
      const lVal = l[k];
      const rVal = merged[k];
      if (!lHas) {
        if (bHas) delete merged[k];
        return;
      }
      const bJson = bHas ? JSON.stringify(bVal) : undefined;
      const lJson = JSON.stringify(lVal);
      if (!bHas) {
        merged[k] = (lVal && typeof lVal === 'object' && !Array.isArray(lVal) && rVal && typeof rVal === 'object' && !Array.isArray(rVal))
          ? mergeDeepObjThreeWay({}, lVal, rVal)
          : lVal;
      } else if (lJson !== bJson) {
        if (lVal && typeof lVal === 'object' && !Array.isArray(lVal) && rVal && typeof rVal === 'object' && !Array.isArray(rVal)) {
          merged[k] = mergeDeepObjThreeWay(bVal, lVal, rVal);
        } else {
          merged[k] = lVal;
        }
      }
    });
    return merged;
  }

  function mergeWfOverridesThreeWay(baseMap, localObj, remoteObj) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const lObj = (localObj && typeof localObj === 'object') ? localObj : {};
    const merged = { ...((remoteObj && typeof remoteObj === 'object') ? remoteObj : {}) };
    Object.entries(lObj).forEach(([k, v]) => {
      let lJson = '';
      try { lJson = JSON.stringify(v); } catch (e) { /* ignore */ }
      if (!bMap.has(k)) {
        merged[k] = (merged[k] && typeof merged[k] === 'object') ? mergeDeepObjThreeWay({}, v, merged[k]) : v;
      } else if (!lJson || lJson !== bMap.get(k)) {
        let bParsed = {};
        try { bParsed = JSON.parse(bMap.get(k)) || {}; } catch (e) { bParsed = {}; }
        merged[k] = (merged[k] && typeof merged[k] === 'object') ? mergeDeepObjThreeWay(bParsed, v, merged[k]) : v;
      }
    });
    bMap.forEach((_, k) => {
      if (!Object.prototype.hasOwnProperty.call(lObj, k)) delete merged[k];
    });
    return merged;
  }

  async function saveWfOverridesToDb() {
    saveWfOverrides();
    const ctx = getCtx();
    const db = typeof ctx.getDb === 'function' ? ctx.getDb() : null;
    const active = typeof ctx.isFirestoreActive === 'function' ? ctx.isFirestoreActive() : false;
    if (!active || !db) {
      if (typeof root.showToast === 'function') root.showToast('로컬에 저장되었습니다. (DB 미연결)');
      return false;
    }
    if (_wfSaveInFlight) {
      try { await _wfSaveInFlight; } catch (e) { /* ignore */ }
    }
    _wfSaveInFlight = (async () => {
      try {
        const docRef = db.collection('pms_metadata').doc('bp_workforce_overrides');
        const localOv = JSON.parse(JSON.stringify(wfState.overrides || {}));
        let finalOv = localOv;
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          const remoteOv = (snap.exists && snap.data()?.overrides && typeof snap.data().overrides === 'object')
            ? snap.data().overrides
            : {};
          finalOv = mergeWfOverridesThreeWay(_wfBaseMap, localOv, remoteOv);
          tx.set(docRef, {
            overrides: finalOv,
            dailyHours: Number(wfState.dailyHours) || 8,
            updatedAt: Date.now()
          });
        });
        wfState.overrides = finalOv;
        syncWfBaseSnapshot(finalOv);
        saveWfOverrides();
        if (typeof root.showToast === 'function') root.showToast('공수·인원 집계 내역이 DB에 저장되었습니다.');
        return true;
      } catch (e) {
        console.error('[BizPlanWorkforce] DB 저장 실패:', e);
        if (typeof root.showToast === 'function') root.showToast('DB 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.');
        return false;
      }
    })().finally(() => {
      _wfSaveInFlight = null;
    });
    return _wfSaveInFlight;
  }

  function populateYearSelect(selEl, curYear) {
    if (!selEl) return;
    const baseY = new Date().getFullYear();
    const years = [baseY - 1, baseY, baseY + 1, baseY + 2].map(String);
    if (!years.includes(String(curYear))) years.unshift(String(curYear));
    selEl.innerHTML = years.map(y => `<option value="${y}" ${y === String(curYear) ? 'selected' : ''}>${y}년</option>`).join('');
  }

  function getBizMonthlyTotals(year, version) {
    const rows = (root.BizPlanModule && typeof root.BizPlanModule.getYearProdItemsBreakdown === 'function')
      ? root.BizPlanModule.getYearProdItemsBreakdown(year, version)
      : [];
    const byMonth = Array.from({ length: 12 }, () => ({ qty: 0, amt: 0 }));
    let totQty = 0;
    let totAmt = 0;
    rows.forEach(r => {
      r.byMonth.forEach((m, idx) => {
        byMonth[idx].qty += m.qty;
        byMonth[idx].amt += m.amt;
        totQty += m.qty;
        totAmt += m.amt;
      });
    });
    return { byMonth, totQty, totAmt, rows };
  }

  function getPlanMonthlyTotals(year) {
    const ctx = getCtx();
    const byMonth = Array.from({ length: 12 }, () => ({ qty: 0, amt: 0, forecastQty: 0, forecastAmt: 0, actualQty: 0, actualAmt: 0, stockQty: 0, stockAmt: 0 }));
    let totQty = 0;
    let totAmt = 0;
    if (!ctx.planData || typeof root.computeDashPlanAnalytics !== 'function') {
      return { byMonth, totQty, totAmt, analyticsQty: null, analyticsAmt: null };
    }
    const analyticsQty = root.computeDashPlanAnalytics(ctx.planData, String(year), 1, 'qty', 'ALL');
    const analyticsAmt = root.computeDashPlanAnalytics(ctx.planData, String(year), 1, 'amount', 'ALL');
    (analyticsQty?.itemSummaries || []).forEach(st => {
      (st.byMonth || []).forEach((qm, m) => {
        if (m < 0 || m >= 12) return;
        byMonth[m].qty += (qm.prod || 0);
        byMonth[m].forecastQty += (qm.forecast || 0);
        byMonth[m].actualQty += (qm.actual || 0);
        byMonth[m].stockQty += (qm.stock || 0);
        totQty += (qm.prod || 0);
      });
    });
    (analyticsAmt?.itemSummaries || []).forEach(st => {
      (st.byMonth || []).forEach((am, m) => {
        if (m < 0 || m >= 12) return;
        byMonth[m].amt += (am.prod || 0);
        byMonth[m].forecastAmt += (am.forecast || 0);
        byMonth[m].actualAmt += (am.actual || 0);
        byMonth[m].stockAmt += (am.stock || 0);
        totAmt += (am.prod || 0);
      });
    });
    return { byMonth, totQty, totAmt, analyticsQty, analyticsAmt };
  }

  function getItemCategoryBucket(item) {
    const g = String(item?.itemGroup || '').trim();
    const n = String(item?.altName || item?.name || '').trim();
    const line = String(item?.group || '').trim();
    if (g.includes('감지') || n.includes('감지기') || line === '감지기반') {
      if (g.includes('중계') || n.includes('중계기')) return '중계기';
      return '감지기';
    }
    if (g.includes('중계') || n.includes('중계기')) return '중계기';
    if (g.includes('유도') || n.includes('유도등') || line === '유도등반') return '유도등';
    if (g.includes('수신') || n.includes('수신기')) return '수신기';
    if (g.includes('PBL') || n.includes('PBL') || line === 'PBL류') return 'PBL류';
    return '기타';
  }

  // =========================================================================
  // 1. 경영보고자료 - 연간 총괄 (4번 사진)
  // =========================================================================
  function buildAnnualReportData(baseYear) {
    const y1 = String(baseYear);
    const y2 = String(Number(baseYear) + 1);
    const prevY = String(Number(baseYear) - 1);

    const prevBiz = getBizMonthlyTotals(prevY, 'h1');
    const y1H1 = getBizMonthlyTotals(y1, 'h1');
    const y1H2 = getBizMonthlyTotals(y1, 'h2');
    const y1Op = getPlanMonthlyTotals(y1);

    const y2H1 = getBizMonthlyTotals(y2, 'h1');
    const y2Op = getPlanMonthlyTotals(y2);

    return { y1, y2, prevY, prevBiz, y1H1, y1H2, y1Op, y2H1, y2Op };
  }

  function computeAnnualGoalDashboardData(d) {
    const hasY2 = (d.y2H1.totAmt > 0 || d.y2H1.totQty > 0);
    const targetYear = hasY2 ? d.y2 : d.y1;
    const prevYear = hasY2 ? d.y1 : d.prevY;
    const targetSrc = hasY2 ? d.y2H1 : (d.y1H2.totAmt > 0 || d.y1H2.totQty > 0 ? d.y1H2 : d.y1H1);
    const prevSrc = hasY2
      ? (d.y1Op.totAmt > 0 || d.y1Op.totQty > 0 ? d.y1Op : (d.y1H2.totAmt > 0 || d.y1H2.totQty > 0 ? d.y1H2 : d.y1H1))
      : d.prevBiz;

    const sumQ = (arr) => [0, 1, 2, 3].map(q => {
      const s = q * 3;
      return (arr[s]?.amt || 0) + (arr[s + 1]?.amt || 0) + (arr[s + 2]?.amt || 0);
    });

    const targetAmt = targetSrc.totAmt || 0;
    const targetQty = targetSrc.totQty || 0;
    const prevAmt = prevSrc.totAmt || 0;
    const prevQty = prevSrc.totQty || 0;

    const fmtEok = (won) => {
      const eok = won / 100000000;
      if (eok === 0) return '0억';
      if (Math.abs(eok) >= 10) return `${Math.round(eok).toLocaleString('ko-KR')}억`;
      return `${(Math.round(eok * 10) / 10).toLocaleString('ko-KR')}억`;
    };
    const fmtGrowth = (cur, prev) => {
      if (!(prev > 0)) return '-';
      const pct = Math.round(((cur - prev) / prev) * 100);
      return `${pct > 0 ? '+' : ''}${pct}%`;
    };

    const qAmts = sumQ(targetSrc.byMonth || []);
    const maxQAmt = Math.max(...qAmts, 0);
    const quarters = qAmts.map((amt, idx) => {
      const pct = targetAmt > 0 ? (amt / targetAmt) * 100 : 0;
      const barPct = (maxQAmt > 0 && amt > 0) ? Math.max(4, Math.round((amt / maxQAmt) * 88)) : 0;
      return {
        label: `${idx + 1}Q`,
        amt,
        baek: Math.round(amt / 1000000),
        pct,
        barPct
      };
    });

    const prevQAmts = sumQ(prevSrc.byMonth || []);
    let minPrevIdx = 0;
    let maxPrevIdx = 0;
    prevQAmts.forEach((v, i) => {
      if (v < prevQAmts[minPrevIdx]) minPrevIdx = i;
      if (v > prevQAmts[maxPrevIdx]) maxPrevIdx = i;
    });
    const prevFoot = prevAmt > 0
      ? `* ${prevYear.slice(-2)}년 최저 ${Math.round(prevQAmts[minPrevIdx] / 1000000).toLocaleString('ko-KR')}백, ${((prevQAmts[minPrevIdx] / prevAmt) * 100).toFixed(1)}%(${minPrevIdx + 1}분기) / 최대 ${Math.round(prevQAmts[maxPrevIdx] / 1000000).toLocaleString('ko-KR')}백, ${((prevQAmts[maxPrevIdx] / prevAmt) * 100).toFixed(1)}%(${maxPrevIdx + 1}분기)`
      : `* ${prevYear.slice(-2)}년 실적·계획 데이터 없음`;

    return {
      targetYear,
      prevYear,
      shortTargetYear: targetYear.slice(-2),
      targetAmt,
      targetQty,
      prevAmt,
      prevQty,
      amtEokText: fmtEok(targetAmt),
      prevAmtEokText: fmtEok(prevAmt),
      qtyText: `${Math.round(targetQty).toLocaleString('ko-KR')} EA`,
      prevQtyText: `${Math.round(prevQty).toLocaleString('ko-KR')} EA`,
      amtGrowthText: fmtGrowth(targetAmt, prevAmt),
      qtyGrowthText: fmtGrowth(targetQty, prevQty),
      quarters,
      prevFoot
    };
  }

  function renderAnnualGoalDashboardHtml(g) {
    return `
      <section class="bp-goal-dash is-compact" aria-label="생산금액 및 수량 대시보드">
        <div class="bp-goal-header">
          <h3 class="bp-goal-title">▸ ${esc(g.shortTargetYear)}년 생산금액, 수량</h3>
          <span class="bp-goal-q-foot-inline">${esc(g.prevFoot)}</span>
        </div>
        <div class="bp-goal-kpi-grid">
          <div class="bp-goal-kpi-card">
            <div class="bp-goal-kpi-label">${esc(g.targetYear)} 생산계획 금액</div>
            <div class="bp-goal-kpi-val">${esc(g.amtEokText)}</div>
            <div class="bp-goal-kpi-sub">${esc(g.prevYear)}년 ${esc(g.prevAmtEokText)}</div>
          </div>
          <div class="bp-goal-kpi-card is-teal">
            <div class="bp-goal-kpi-label">${esc(g.targetYear)} 생산계획 수량</div>
            <div class="bp-goal-kpi-val">${esc(g.qtyText)}</div>
            <div class="bp-goal-kpi-sub">${esc(g.prevYear)}년 ${esc(g.prevQtyText)}</div>
          </div>
          <div class="bp-goal-kpi-card">
            <div class="bp-goal-kpi-label">계획 증가율 (금액, 수량)</div>
            <div class="bp-goal-kpi-val">${esc(g.amtGrowthText)}, ${esc(g.qtyGrowthText)}</div>
            <div class="bp-goal-kpi-sub">${esc(g.prevYear)}년 대비</div>
          </div>
        </div>
        <div class="bp-goal-q-card is-compact">
          <div class="bp-goal-q-grid">
            ${g.quarters.map(q => {
              const valTxt = `${q.baek.toLocaleString('ko-KR')}백 · ${q.pct.toFixed(1)}%`;
              return `
                <div class="bp-goal-q-track is-inline" style="--fill-pct:0%;" data-target-width="${q.barPct}" title="${esc(q.label)}: ${esc(valTxt)}">
                  <div class="bp-goal-q-inner is-empty">
                    <span class="bp-goal-q-tag">${esc(q.label)}</span>
                    <span class="bp-goal-q-val">${esc(valTxt)}</span>
                  </div>
                  <div class="bp-goal-q-fill-layer" aria-hidden="true">
                    <div class="bp-goal-q-inner is-filled">
                      <span class="bp-goal-q-tag">${esc(q.label)}</span>
                      <span class="bp-goal-q-val">${esc(valTxt)}</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    `;
  }

  function buildKpiMonthlyChartData(year, metric) {
    const d = buildAnnualReportData(year);
    const isAmt = metric === 'amount';
    const bizSrc = (d.y1H2.totAmt > 0 || d.y1H2.totQty > 0) ? d.y1H2 : d.y1H1;
    const opSrc = d.y1Op;
    const now = new Date();
    const curY = now.getFullYear();
    const curM = now.getMonth() + 1;
    const yNum = Number(year);

    const months = [];
    let planTotal = 0;
    let actualTotal = 0;
    for (let m = 0; m < 12; m++) {
      const pRaw = bizSrc.byMonth[m] || { qty: 0, amt: 0 };
      const aRaw = opSrc.byMonth[m] || { qty: 0, amt: 0 };
      const planVal = isAmt ? Math.round((pRaw.amt || 0) / 1000000) : Math.round(pRaw.qty || 0);
      const actualVal = isAmt ? Math.round((aRaw.amt || 0) / 1000000) : Math.round(aRaw.qty || 0);
      planTotal += planVal;
      actualTotal += actualVal;
      const isPlannedFuture = yNum > curY || (yNum === curY && (m + 1) > curM);
      months.push({
        label: `${m + 1}월`,
        planVal,
        actualVal,
        isPlannedFuture
      });
    }
    if (isAmt) {
      planTotal = Math.round((bizSrc.totAmt || 0) / 1000000);
      actualTotal = Math.round((opSrc.totAmt || 0) / 1000000);
    }

    const rawMax = Math.max(...months.map(x => Math.max(x.planVal, x.actualVal)), 0);
    const calcNiceStep = (maxV) => {
      if (maxV <= 0) return 100;
      const rough = maxV / 6;
      const mag = Math.pow(10, Math.floor(Math.log10(rough)));
      const norm = rough / mag;
      const nice = norm <= 1 ? 1 : (norm <= 2 ? 2 : (norm <= 5 ? 5 : 10));
      return nice * mag;
    };
    const step = calcNiceStep(rawMax);
    const yMax = rawMax > 0 ? Math.ceil((rawMax * 1.12) / step) * step : step * 6;
    const ticks = [];
    for (let v = 0; v <= yMax; v += step) ticks.push(v);

    return {
      year: String(year),
      isAmt,
      unitText: isAmt ? '백만' : '개',
      titleType: isAmt ? '금액' : '수량',
      months,
      planTotal,
      actualTotal,
      yMax,
      ticks
    };
  }

  function renderKpiMonthlyChartHtml(c) {
    const svgW = 1120;
    const svgH = 290;
    const padL = 78;
    const padR = 16;
    const padT = 22;
    const padB = 28;
    const plotW = svgW - padL - padR;
    const plotH = svgH - padT - padB;
    const cats = [...c.months, { label: '총계', planVal: c.planTotal, actualVal: c.actualTotal, isTotal: true }];
    const slotW = plotW / cats.length;
    const barW = Math.min(20, Math.max(12, Math.floor(slotW * 0.28)));
    const barGap = 3;

    const yOf = (val, isTotal) => {
      if (isTotal) return val > 0 ? padT + 4 : padT + plotH;
      const ratio = c.yMax > 0 ? Math.min(1, Math.max(0, val / c.yMax)) : 0;
      return padT + plotH - ratio * plotH;
    };

    const gridLines = c.ticks.map(t => {
      const y = yOf(t, false);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${svgW - padR}" y2="${y.toFixed(1)}" class="bp-kpi-gridline" />
        <text x="${padL - 10}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="bp-kpi-axis-txt">${t.toLocaleString('ko-KR')}</text>
      `;
    }).join('');

    const barsSvg = cats.map((item, idx) => {
      const cx = padL + slotW * (idx + 0.5);
      const pY = yOf(item.planVal, item.isTotal);
      const aY = yOf(item.actualVal, item.isTotal);
      const baseY = padT + plotH;
      const pH = Math.max(0, baseY - pY);
      const aH = Math.max(0, baseY - aY);
      const pX = cx - barW - barGap / 2;
      const aX = cx + barGap / 2;
      const actColor = item.isPlannedFuture ? '#1e40af' : '#b91c1c';
      const pct = item.planVal > 0 ? `${Math.round((item.actualVal / item.planVal) * 100)}%` : '-';
      const tip = `${item.label} | 사업계획: ${item.planVal.toLocaleString('ko-KR')} ${c.unitText} / 실적·운영: ${item.actualVal.toLocaleString('ko-KR')} ${c.unitText} (${pct})`;
      return `
        <g class="bp-kpi-bar-group">
          <title>${esc(tip)}</title>
          <rect x="${pX.toFixed(1)}" y="${pY.toFixed(1)}" width="${barW}" height="${pH.toFixed(1)}" rx="2" fill="#cbd5e1" />
          <rect x="${aX.toFixed(1)}" y="${aY.toFixed(1)}" width="${barW}" height="${aH.toFixed(1)}" rx="2" fill="${actColor}" />
          <text x="${cx.toFixed(1)}" y="${(baseY + 18).toFixed(1)}" text-anchor="middle" class="bp-kpi-x-txt">${esc(item.label)}</text>
        </g>
      `;
    }).join('');

    return `
      <section class="bp-kpi-chart-card" aria-label="월별 생산 사업계획 대비 실적 그래프">
        <div class="bp-kpi-chart-head">
          <span class="bp-kpi-chart-unit">단위: ${esc(c.unitText)}</span>
          <h3 class="bp-kpi-chart-title">${esc(c.year)}년 월별 생산 <span>사업계획</span> (${esc(c.titleType)})</h3>
          <div class="bp-kpi-chart-legend">
            <span><i class="bp-kpi-swatch is-plan"></i>사업계획</span>
            <span><i class="bp-kpi-swatch is-act"></i>실적/운영</span>
            <span><i class="bp-kpi-swatch is-fut"></i>계획(잔여월)</span>
          </div>
        </div>
        <div class="bp-kpi-svg-wrap">
          <svg viewBox="0 0 ${svgW} ${svgH}" class="bp-kpi-svg" preserveAspectRatio="xMidYMid meet">
            <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" class="bp-kpi-axis-line" />
            <line x1="${padL}" y1="${padT + plotH}" x2="${svgW - padR}" y2="${padT + plotH}" class="bp-kpi-axis-line" />
            ${gridLines}
            ${barsSvg}
          </svg>
        </div>
        <div class="bp-kpi-table-wrap">
          <table class="bp-kpi-data-table">
            <thead>
              <tr>
                <th>구분</th>
                ${cats.map(item => `<th>${esc(item.label)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><span class="bp-kpi-row-lbl"><i class="bp-kpi-swatch is-plan"></i>사업계획</span></td>
                ${cats.map(item => `<td>${item.planVal.toLocaleString('ko-KR')}</td>`).join('')}
              </tr>
              <tr>
                <td><span class="bp-kpi-row-lbl"><i class="bp-kpi-swatch is-act"></i>실적/운영</span></td>
                ${cats.map(item => `<td>${item.actualVal.toLocaleString('ko-KR')}</td>`).join('')}
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  let bpKpiChartInstance = null;

  function mountKpiChart(c) {
    const canvas = document.getElementById('bp-kpi-chart-canvas');
    if (!canvas || typeof root.Chart !== 'function') return;
    if (bpKpiChartInstance) {
      bpKpiChartInstance.destroy();
      bpKpiChartInstance = null;
    }

    const isDark = document.documentElement.classList.contains('dark-mode');
    const labels = c.months.map(m => m.label);
    const planArr = c.months.map(m => m.planVal);
    const actArr = c.months.map(m => m.actualVal);
    const ctx = canvas.getContext('2d');

    const gradPlan = ctx.createLinearGradient(0, 0, 0, 320);
    gradPlan.addColorStop(0, '#3b82f6');
    gradPlan.addColorStop(1, '#2563eb');

    const gradAct = ctx.createLinearGradient(0, 0, 0, 320);
    gradAct.addColorStop(0, '#a855f7');
    gradAct.addColorStop(1, '#7c3aed');

    const gradLineFill = ctx.createLinearGradient(0, 0, 0, 320);
    gradLineFill.addColorStop(0, 'rgba(16, 185, 129, 0.22)');
    gradLineFill.addColorStop(1, 'rgba(16, 185, 129, 0.01)');

    const barPctPlugin = {
      id: 'bpKpiBarPct',
      afterDatasetsDraw(chart) {
        const { ctx: c2d } = chart;
        c2d.save();
        c2d.font = '700 10.5px Pretendard, "Malgun Gothic", sans-serif';
        c2d.textAlign = 'center';
        c2d.textBaseline = 'bottom';
        [0, 1].forEach(dsIdx => {
          const meta = chart.getDatasetMeta(dsIdx);
          if (!meta || meta.hidden) return;
          const total = dsIdx === 0 ? c.planTotal : c.actualTotal;
          if (!(total > 0)) return;
          c2d.fillStyle = dsIdx === 0 ? (isDark ? '#60a5fa' : '#2563eb') : (isDark ? '#c084fc' : '#7c3aed');
          meta.data.forEach((bar, idx) => {
            const val = chart.data.datasets[dsIdx].data[idx] || 0;
            if (val <= 0) return;
            const pct = ((val / total) * 100).toFixed(1);
            c2d.fillText(`${pct}%`, bar.x, bar.y - 3);
          });
        });
        c2d.restore();
      }
    };

    bpKpiChartInstance = new root.Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: '사업계획',
            data: planArr,
            backgroundColor: gradPlan,
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.68,
            order: 2
          },
          {
            label: '실적/운영',
            data: actArr,
            backgroundColor: gradAct,
            borderRadius: 6,
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.68,
            order: 2
          },
          {
            type: 'line',
            label: '실적 추이',
            data: actArr,
            borderColor: '#10b981',
            backgroundColor: gradLineFill,
            borderWidth: 2.5,
            tension: 0.38,
            fill: true,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: isDark ? '#0f172a' : '#ffffff',
            pointBorderColor: '#10b981',
            pointBorderWidth: 2.5,
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        animation: {
          duration: 750,
          easing: 'easeOutQuart'
        },
        layout: {
          padding: { top: 20, right: 8, left: 4, bottom: 0 }
        },
        plugins: {
          legend: {
            display: true,
            position: 'top',
            align: 'end',
            labels: {
              usePointStyle: true,
              boxWidth: 8,
              boxHeight: 8,
              color: isDark ? '#cbd5e1' : '#334155',
              font: { size: 11.5, weight: '700' }
            }
          },
          tooltip: {
            backgroundColor: isDark ? 'rgba(15,23,42,0.95)' : 'rgba(15,23,42,0.9)',
            padding: 10,
            cornerRadius: 8,
            callbacks: {
              label(context) {
                if (context.datasetIndex === 2) return null;
                const val = Number(context.parsed.y || 0);
                const tot = context.datasetIndex === 0 ? c.planTotal : c.actualTotal;
                const pct = tot > 0 ? ` (${((val / tot) * 100).toFixed(1)}%)` : '';
                return ` ${context.dataset.label}: ${val.toLocaleString('ko-KR')} ${c.unitText}${pct}`;
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: isDark ? '#cbd5e1' : '#334155',
              font: { size: 11.5, weight: '700' }
            }
          },
          y: {
            beginAtZero: true,
            grid: {
              color: isDark ? 'rgba(51, 65, 85, 0.55)' : 'rgba(226, 232, 240, 0.8)'
            },
            ticks: {
              color: isDark ? '#94a3b8' : '#64748b',
              font: { size: 11 },
              callback(v) {
                const n = Number(v);
                if (Math.abs(n) >= 1000) return `${(n / 1000).toLocaleString('ko-KR')}k`;
                return n.toLocaleString('ko-KR');
              }
            }
          }
        }
      },
      plugins: [barPctPlugin]
    });
  }

  function renderKpiReport(host) {
    const d = buildAnnualReportData(repState.year);
    const goalData = computeAnnualGoalDashboardData(d);
    const chartData = buildKpiMonthlyChartData(repState.year, repState.metric);
    const rate = chartData.planTotal > 0 ? ((chartData.actualTotal / chartData.planTotal) * 100).toFixed(1) : '-';

    host.innerHTML = `
      <div class="bp-kpi-onepage">
        ${renderAnnualGoalDashboardHtml(goalData)}
        <section class="bp-kpi-chart-card is-vibrant" aria-label="월별 생산 사업계획 대비 실적 그래프">
          <div class="bp-kpi-chart-head">
            <div class="bp-kpi-chart-title-wrap">
              <h3 class="bp-kpi-chart-title">${esc(chartData.year)}년 월별 생산 사업계획 vs 실적 (${esc(chartData.titleType)})</h3>
              <span class="bp-kpi-chart-unit">단위: ${esc(chartData.unitText)}</span>
            </div>
          </div>
          <div class="bp-kpi-canvas-wrap">
            <canvas id="bp-kpi-chart-canvas"></canvas>
          </div>
          <div class="bp-kpi-chart-foot">
            <span>연간 사업계획 합계: <strong>${chartData.planTotal.toLocaleString('ko-KR')} ${esc(chartData.unitText)}</strong></span>
            <span>실적/운영 합계: <strong>${chartData.actualTotal.toLocaleString('ko-KR')} ${esc(chartData.unitText)}</strong></span>
            <span>계획 대비 달성률: <strong>${rate}%</strong></span>
          </div>
        </section>
      </div>
    `;

    requestAnimationFrame(() => {
      host.querySelectorAll('.bp-goal-q-track[data-target-width]').forEach(el => {
        el.style.setProperty('--fill-pct', `${el.dataset.targetWidth}%`);
      });
      mountKpiChart(chartData);
    });
  }

  function renderAnnualReport(host) {
    const d = buildAnnualReportData(repState.year);
    const curYearNum = new Date().getFullYear();
    const showY2Op = Number(d.y2) <= curYearNum; // 내년 1월 시점부터 운영계획 집계 활성화

    const buildRowsHtml = () => {
      let html = '';
      const qAgg = (arr, qIdx, field) => {
        const s = qIdx * 3;
        return (arr[s]?.[field] || 0) + (arr[s + 1]?.[field] || 0) + (arr[s + 2]?.[field] || 0);
      };
      const sharePct = (amt, tot) => (tot > 0 ? `${((amt / tot) * 100).toFixed(1)}%` : '-');
      const diffSpan = (v) => {
        const rv = Math.round(v);
        if (rv === 0) return '<span>0</span>';
        return `<span class="${rv > 0 ? 'bp-diff-pos' : 'bp-diff-neg'}">${rv > 0 ? '+' : ''}${rv.toLocaleString('ko-KR')}</span>`;
      };

      for (let q = 0; q < 4; q++) {
        for (let mOff = 0; mOff < 3; mOff++) {
          const mIdx = q * 3 + mOff;
          const h1Q = d.y1H1.byMonth[mIdx].qty;
          const h1A = d.y1H1.byMonth[mIdx].amt;
          const h2Q = d.y1H2.byMonth[mIdx].qty;
          const h2A = d.y1H2.byMonth[mIdx].amt;
          const opQ = d.y1Op.byMonth[mIdx].qty;
          const opA = d.y1Op.byMonth[mIdx].amt;
          const baseQ = h2Q > 0 ? h2Q : h1Q;
          const baseA = h2A > 0 ? h2A : h1A;

          const nH1Q = d.y2H1.byMonth[mIdx].qty;
          const nH1A = d.y2H1.byMonth[mIdx].amt;
          const nOpQ = showY2Op ? d.y2Op.byMonth[mIdx].qty : 0;
          const nOpA = showY2Op ? d.y2Op.byMonth[mIdx].amt : 0;

          html += `
            <tr>
              <td class="bp-rep-sticky-col text-center font-bold">${mIdx + 1}월</td>
              <td class="text-right">${fmtInt(h1Q)}</td>
              <td class="text-right">${fmtMillion(h1A)}</td>
              <td class="text-right bp-pct-col">${sharePct(h1A, d.y1H1.totAmt)}</td>
              <td class="text-right">${fmtInt(h2Q)}</td>
              <td class="text-right">${fmtMillion(h2A)}</td>
              <td class="text-right bp-pct-col">${sharePct(h2A, d.y1H2.totAmt)}</td>
              <td class="text-right">${fmtInt(opQ)}</td>
              <td class="text-right">${fmtMillion(opA)}</td>
              <td class="text-right bp-pct-col">${sharePct(opA, d.y1Op.totAmt)}</td>
              <td class="text-right">${diffSpan(opQ - baseQ)}</td>
              <td class="text-right">${diffSpan(Math.round((opA - baseA) / 1000000))}</td>

              <td class="bp-rep-year-divider text-right">${fmtInt(nH1Q)}</td>
              <td class="text-right">${fmtMillion(nH1A)}</td>
              <td class="text-right bp-pct-col">${sharePct(nH1A, d.y2H1.totAmt)}</td>
              <td class="text-right">${showY2Op ? fmtInt(nOpQ) : ''}</td>
              <td class="text-right">${showY2Op ? fmtMillion(nOpA) : ''}</td>
              <td class="text-right bp-pct-col">${showY2Op ? sharePct(nOpA, d.y2Op.totAmt) : ''}</td>
              <td class="text-right">${diffSpan(nH1Q - opQ)}</td>
              <td class="text-right">${diffSpan(Math.round((nH1A - opA) / 1000000))}</td>
            </tr>
          `;
        }

        const qH1Q = qAgg(d.y1H1.byMonth, q, 'qty');
        const qH1A = qAgg(d.y1H1.byMonth, q, 'amt');
        const qH2Q = qAgg(d.y1H2.byMonth, q, 'qty');
        const qH2A = qAgg(d.y1H2.byMonth, q, 'amt');
        const qOpQ = qAgg(d.y1Op.byMonth, q, 'qty');
        const qOpA = qAgg(d.y1Op.byMonth, q, 'amt');
        const qBaseQ = qH2Q > 0 ? qH2Q : qH1Q;
        const qBaseA = qH2A > 0 ? qH2A : qH1A;

        const qNH1Q = qAgg(d.y2H1.byMonth, q, 'qty');
        const qNH1A = qAgg(d.y2H1.byMonth, q, 'amt');
        const qNOpQ = showY2Op ? qAgg(d.y2Op.byMonth, q, 'qty') : 0;
        const qNOpA = showY2Op ? qAgg(d.y2Op.byMonth, q, 'amt') : 0;

        html += `
          <tr class="bp-rep-q-row">
            <td class="bp-rep-sticky-col text-center font-bold">${q + 1}Q</td>
            <td class="text-right">${fmtInt(qH1Q)}</td>
            <td class="text-right">${fmtMillion(qH1A)}</td>
            <td class="text-right">${sharePct(qH1A, d.y1H1.totAmt)}</td>
            <td class="text-right">${fmtInt(qH2Q)}</td>
            <td class="text-right">${fmtMillion(qH2A)}</td>
            <td class="text-right">${sharePct(qH2A, d.y1H2.totAmt)}</td>
            <td class="text-right">${fmtInt(qOpQ)}</td>
            <td class="text-right">${fmtMillion(qOpA)}</td>
            <td class="text-right">${sharePct(qOpA, d.y1Op.totAmt)}</td>
            <td class="text-right">${diffSpan(qOpQ - qBaseQ)}</td>
            <td class="text-right">${diffSpan(Math.round((qOpA - qBaseA) / 1000000))}</td>

            <td class="bp-rep-year-divider text-right">${fmtInt(qNH1Q)}</td>
            <td class="text-right">${fmtMillion(qNH1A)}</td>
            <td class="text-right">${sharePct(qNH1A, d.y2H1.totAmt)}</td>
            <td class="text-right">${showY2Op ? fmtInt(qNOpQ) : ''}</td>
            <td class="text-right">${showY2Op ? fmtMillion(qNOpA) : ''}</td>
            <td class="text-right">${showY2Op ? sharePct(qNOpA, d.y2Op.totAmt) : ''}</td>
            <td class="text-right">${diffSpan(qNH1Q - qOpQ)}</td>
            <td class="text-right">${diffSpan(Math.round((qNH1A - qOpA) / 1000000))}</td>
          </tr>
        `;
      }

      const y1BaseQ = d.y1H2.totQty > 0 ? d.y1H2.totQty : d.y1H1.totQty;
      const y1BaseA = d.y1H2.totAmt > 0 ? d.y1H2.totAmt : d.y1H1.totAmt;
      const yoyH1 = d.prevBiz.totAmt > 0 ? `${((d.y1H1.totAmt / d.prevBiz.totAmt) * 100).toFixed(1)}%` : '-';
      const yoyH2 = d.prevBiz.totAmt > 0 ? `${((d.y1H2.totAmt / d.prevBiz.totAmt) * 100).toFixed(1)}%` : '-';
      const yoyOp = d.y1H1.totAmt > 0 ? `${((d.y1Op.totAmt / d.y1H1.totAmt) * 100).toFixed(1)}%` : '-';
      const yoyY2 = d.y1Op.totAmt > 0 ? `${((d.y2H1.totAmt / d.y1Op.totAmt) * 100).toFixed(1)}%` : '-';

      html += `
        <tr class="bp-rep-total-row">
          <td class="bp-rep-sticky-col text-center font-bold">소계(수량)</td>
          <td class="text-right">${fmtIntZero(d.y1H1.totQty)}</td>
          <td class="text-right">-</td>
          <td class="text-right">100%</td>
          <td class="text-right">${fmtIntZero(d.y1H2.totQty)}</td>
          <td class="text-right">-</td>
          <td class="text-right">${d.y1H2.totQty > 0 ? '100%' : '-'}</td>
          <td class="text-right">${fmtIntZero(d.y1Op.totQty)}</td>
          <td class="text-right">-</td>
          <td class="text-right">${d.y1Op.totQty > 0 ? '100%' : '-'}</td>
          <td class="text-right">${diffSpan(d.y1Op.totQty - y1BaseQ)}</td>
          <td class="text-right">-</td>

          <td class="bp-rep-year-divider text-right">${fmtIntZero(d.y2H1.totQty)}</td>
          <td class="text-right">-</td>
          <td class="text-right">${d.y2H1.totQty > 0 ? '100%' : '-'}</td>
          <td class="text-right">${showY2Op ? fmtIntZero(d.y2Op.totQty) : ''}</td>
          <td class="text-right">-</td>
          <td class="text-right">${showY2Op && d.y2Op.totQty > 0 ? '100%' : ''}</td>
          <td class="text-right">${diffSpan(d.y2H1.totQty - d.y1Op.totQty)}</td>
          <td class="text-right">-</td>
        </tr>
        <tr class="bp-rep-total-row is-amt">
          <td class="bp-rep-sticky-col text-center font-bold">소계(백만원)</td>
          <td class="text-right">-</td>
          <td class="text-right">${fmtMillion(d.y1H1.totAmt)}</td>
          <td class="text-center">전년대비 ${yoyH1}</td>
          <td class="text-right">-</td>
          <td class="text-right">${fmtMillion(d.y1H2.totAmt)}</td>
          <td class="text-center">전년대비 ${yoyH2}</td>
          <td class="text-right">-</td>
          <td class="text-right">${fmtMillion(d.y1Op.totAmt)}</td>
          <td class="text-center">계획대비 ${yoyOp}</td>
          <td class="text-right">-</td>
          <td class="text-right">${diffSpan(Math.round((d.y1Op.totAmt - y1BaseA) / 1000000))}</td>

          <td class="bp-rep-year-divider text-right">-</td>
          <td class="text-right">${fmtMillion(d.y2H1.totAmt)}</td>
          <td class="text-center">금년대비 ${yoyY2}</td>
          <td class="text-right">-</td>
          <td class="text-right">${showY2Op ? fmtMillion(d.y2Op.totAmt) : ''}</td>
          <td class="text-center">${showY2Op ? '' : '내년1월 집계의'}</td>
          <td class="text-right">-</td>
          <td class="text-right">${diffSpan(Math.round((d.y2H1.totAmt - d.y1Op.totAmt) / 1000000))}</td>
        </tr>
      `;
      return html;
    };

    host.innerHTML = `
      <div class="bp-rep-note-strip">
        <span>단위: 수량(개) · 금액(백만원)</span>
        <span>${d.y1}년(1차 상반기 · 2차 하반기 · 운영실적&계획) 및 ${d.y2}년 비교 총괄표</span>
      </div>
      <div class="bp-rep-table-scroll">
      <table class="grid-table bp-rep-table">
        <thead>
          <tr>
            <th rowspan="2" class="bp-rep-sticky-col" style="min-width:68px;">구분</th>
            <th colspan="3">${d.y1}년 사업계획(상반기)</th>
            <th colspan="3">${d.y1}년 사업계획(하반기)</th>
            <th colspan="3">${d.y1}년 운영실적 & 계획</th>
            <th colspan="2">차이 (${d.y1})</th>
            <th colspan="3" class="bp-rep-year-divider">${d.y2}년 사업계획</th>
            <th colspan="3">${d.y2}년 운영계획 & 실적</th>
            <th colspan="2">차이 (${d.y2}-${d.y1})</th>
          </tr>
          <tr>
            <th>생산수량</th><th>금액</th><th>월비중</th>
            <th>생산수량</th><th>금액</th><th>월비중</th>
            <th>생산수량</th><th>금액</th><th>월비중</th>
            <th>생산수량</th><th>금액</th>
            <th class="bp-rep-year-divider">생산수량</th><th>금액</th><th>월비중</th>
            <th>생산수량</th><th>금액</th><th>월비중</th>
            <th>생산수량</th><th>금액</th>
          </tr>
        </thead>
        <tbody>${buildRowsHtml()}</tbody>
      </table>
      </div>
    `;
  }

  // =========================================================================
  // 2. 경영보고자료 - 월별 집계표 (2번 사진)
  // =========================================================================
  function buildMonthlyCategoryRows(year, metric) {
    const isAmt = metric === 'amount';
    const ctx = getCtx();
    const biz = getBizMonthlyTotals(year, 'h1');
    const bizH2 = getBizMonthlyTotals(year, 'h2');
    const bizUse = bizH2.totQty > 0 ? bizH2 : biz;
    const op = getPlanMonthlyTotals(year);

    // 품목정보의 '사용' 상태 품목만 대상으로 함
    const masterList = (ctx.certMasterItems || []).filter(it => it && it.useYn !== '미사용');
    const masterMap = new Map(masterList.map(it => [String(it.code || '').trim(), it]));
    const masterOrderMap = new Map(masterList.map((it, idx) => [String(it.code || '').trim(), idx]));

    // 품목코드별 사업계획 / 운영실적 집계 맵 구성
    const bizByCode = new Map();
    const bizAmtByCode = new Map();
    bizUse.rows.forEach(r => {
      const code = String(r.code || '').trim();
      if (!code) return;
      if (!bizByCode.has(code)) bizByCode.set(code, new Array(12).fill(0));
      if (!bizAmtByCode.has(code)) bizAmtByCode.set(code, new Array(12).fill(0));
      const arr = bizByCode.get(code);
      const amtArr = bizAmtByCode.get(code);
      r.byMonth.forEach((m, idx) => {
        arr[idx] += isAmt ? m.amt : m.qty;
        amtArr[idx] += m.amt;
      });
    });

    const opByCode = new Map();
    const opSrc = isAmt ? op.analyticsAmt : op.analyticsQty;
    if (opSrc && Array.isArray(opSrc.itemSummaries)) {
      opSrc.itemSummaries.forEach(st => {
        const code = String(st.item?.code || '').trim();
        if (!code) return;
        if (!opByCode.has(code)) opByCode.set(code, new Array(12).fill(0));
        const arr = opByCode.get(code);
        st.byMonth.forEach((m, idx) => { arr[idx] += (m.prod || 0); });
      });
    }

    const opAmtByCode = new Map();
    if (op.analyticsAmt && Array.isArray(op.analyticsAmt.itemSummaries)) {
      op.analyticsAmt.itemSummaries.forEach(st => {
        const code = String(st.item?.code || '').trim();
        if (!code) return;
        if (!opAmtByCode.has(code)) opAmtByCode.set(code, new Array(12).fill(0));
        const arr = opAmtByCode.get(code);
        st.byMonth.forEach((m, idx) => { arr[idx] += (m.prod || 0); });
      });
    }

    const addArr = (dst, src) => {
      if (!src) return;
      for (let i = 0; i < 12; i++) dst[i] += (src[i] || 0);
    };

    // 사용자 정의 그룹이 설정된 경우: 배정된 그룹과 항목만 표시
    if (Array.isArray(repState.customGroups) && repState.customGroups.length > 0) {
      return repState.customGroups.map(grp => {
        const bucket = {
          name: grp.name || '그룹',
          bizM: new Array(12).fill(0),
          opM: new Array(12).fill(0),
          bizAmtM: new Array(12).fill(0),
          opAmtM: new Array(12).fill(0),
          itemList: []
        };
        (grp.entries || []).forEach(entry => {
          if (entry.type === 'item') {
            const code = String(entry.code || '').trim();
            const mItem = masterMap.get(code);
            if (!mItem) return; // 미사용 또는 삭제된 품목 제외
            const bizM = (bizByCode.get(code) || new Array(12).fill(0)).slice();
            const opM = (opByCode.get(code) || new Array(12).fill(0)).slice();
            addArr(bucket.bizM, bizM);
            addArr(bucket.opM, opM);
            addArr(bucket.bizAmtM, bizAmtByCode.get(code));
            addArr(bucket.opAmtM, opAmtByCode.get(code));
            bucket.itemList.push({
              code,
              name: String(mItem.altName || mItem.name || code).trim(),
              bizM,
              opM
            });
          } else if (entry.type === 'itemGroup') {
            const gName = String(entry.name || '').trim();
            const matched = masterList.filter(it => String(it.itemGroup || '').trim() === gName);
            const bizM = new Array(12).fill(0);
            const opM = new Array(12).fill(0);
            matched.forEach(it => {
              const c = String(it.code || '').trim();
              addArr(bizM, bizByCode.get(c));
              addArr(opM, opByCode.get(c));
              addArr(bucket.bizAmtM, bizAmtByCode.get(c));
              addArr(bucket.opAmtM, opAmtByCode.get(c));
            });
            addArr(bucket.bizM, bizM);
            addArr(bucket.opM, opM);
            bucket.itemList.push({
              code: '',
              name: `${gName} (그룹·${matched.length})`,
              isGroupBundle: true,
              bizM,
              opM
            });
          } else if (entry.type === 'bundle') {
            const igSet = new Set((entry.itemGroups || []).map(x => String(x || '').trim()).filter(Boolean));
            const codeSet = new Set((entry.codes || []).map(x => String(x || '').trim()).filter(Boolean));
            const seen = new Set();
            const bizM = new Array(12).fill(0);
            const opM = new Array(12).fill(0);
            masterList.forEach(it => {
              const c = String(it.code || '').trim();
              const ig = String(it.itemGroup || '').trim();
              if (!c || seen.has(c)) return;
              if (codeSet.has(c) || (ig && igSet.has(ig))) {
                seen.add(c);
                addArr(bizM, bizByCode.get(c));
                addArr(opM, opByCode.get(c));
                addArr(bucket.bizAmtM, bizAmtByCode.get(c));
                addArr(bucket.opAmtM, opAmtByCode.get(c));
              }
            });
            addArr(bucket.bizM, bizM);
            addArr(bucket.opM, opM);
            bucket.itemList.push({
              code: '',
              name: `${String(entry.name || '묶음').trim()} (${seen.size})`,
              isGroupBundle: true,
              bizM,
              opM
            });
          }
        });
        return bucket;
      });
    }

    // 기본(그룹 미설정 시): 품목정보의 모든 '사용' 품목을 기본 품목군별로 전체 표시
    const catOrder = ['감지기', '중계기', '유도등', '수신기', 'PBL류', '기타'];
    const catMap = new Map(catOrder.map(c => [c, {
      name: c,
      bizM: new Array(12).fill(0),
      opM: new Array(12).fill(0),
      bizAmtM: new Array(12).fill(0),
      opAmtM: new Array(12).fill(0),
      items: new Map()
    }]));

    masterList.forEach((mItem, idx) => {
      const code = String(mItem.code || '').trim();
      const cat = getItemCategoryBucket(mItem);
      const bucket = catMap.get(cat);
      const itemName = String(mItem.altName || mItem.name || code).trim();
      const bizM = (bizByCode.get(code) || new Array(12).fill(0)).slice();
      const opM = (opByCode.get(code) || new Array(12).fill(0)).slice();
      addArr(bucket.bizM, bizM);
      addArr(bucket.opM, opM);
      addArr(bucket.bizAmtM, bizAmtByCode.get(code));
      addArr(bucket.opAmtM, opAmtByCode.get(code));
      bucket.items.set(code || itemName, {
        code,
        name: itemName,
        order: masterOrderMap.has(code) ? masterOrderMap.get(code) : idx,
        bizM,
        opM
      });
    });

    return catOrder.map(c => {
      const b = catMap.get(c);
      const itemList = Array.from(b.items.values())
        .sort((a, b2) => (a.order - b2.order) || a.name.localeCompare(b2.name, 'ko'));
      return { ...b, itemList };
    });
  }

  function renderMonthlyReport(host) {
    const isAmt = repState.metric === 'amount';
    const cats = buildMonthlyCategoryRows(repState.year, repState.metric);
    const fmtCell = (v) => isAmt ? fmtMillion(v) : fmtInt(v);
    const fmtDiff = (opV, bizV) => {
      const d = isAmt ? Math.round((opV - bizV) / 1000000) : Math.round(opV - bizV);
      if (d === 0) return '-';
      return `<span class="${d > 0 ? 'bp-diff-pos' : 'bp-diff-neg'}">${d > 0 ? '+' : ''}${d.toLocaleString('ko-KR')}</span>`;
    };
    const rateHtml = (opV, bizV) => {
      if (!(bizV > 0)) return '<span style="color:var(--text-muted);">-</span>';
      const pct = (opV / bizV) * 100;
      const cls = pct >= 100 ? 'bp-rate-good' : (pct < 70 ? 'bp-rate-low' : '');
      return `<span class="${cls}">${pct.toFixed(1)}%</span>`;
    };

    const m1 = Math.min(12, Math.max(1, repState.focusMonth1)) - 1;
    const m2 = Math.min(12, Math.max(1, repState.focusMonth2)) - 1;
    const fq = Math.min(4, Math.max(1, repState.focusQuarter)) - 1;
    const fqShare = Math.min(4, Math.max(1, repState.focusShareQuarter || repState.focusQuarter)) - 1;
    const qMonths = [fq * 3, fq * 3 + 1, fq * 3 + 2];
    const qSum = (arr, q) => (arr[q * 3] || 0) + (arr[q * 3 + 1] || 0) + (arr[q * 3 + 2] || 0);

    const totBizM = new Array(12).fill(0);
    const totOpM = new Array(12).fill(0);
    const totBizAmtM = new Array(12).fill(0);
    const totOpAmtM = new Array(12).fill(0);

    const buildRowCells = (rowObj) => {
      let rowBizTot = 0;
      let rowOpTot = 0;
      for (let m = 0; m < 12; m++) {
        rowBizTot += rowObj.bizM[m];
        rowOpTot += rowObj.opM[m];
      }
      let cells = '';
      qMonths.forEach(m => {
        cells += `<td class="text-right">${fmtCell(rowObj.bizM[m])}</td><td class="text-right">${fmtCell(rowObj.opM[m])}</td>`;
      });
      for (let q = 0; q < 4; q++) {
        cells += `<td class="text-right bp-rep-q-cell">${fmtCell(qSum(rowObj.bizM, q))}</td><td class="text-right bp-rep-q-cell">${fmtCell(qSum(rowObj.opM, q))}</td>`;
      }
      const qBizFocus = qSum(rowObj.bizM, fqShare);
      const qOpFocus = qSum(rowObj.opM, fqShare);
      return `
        ${cells}
        <td class="text-right font-bold">${fmtCell(rowBizTot)}</td>
        <td class="text-right font-bold">${fmtCell(rowOpTot)}</td>
        <td class="text-center font-bold">${rateHtml(rowOpTot, rowBizTot)}</td>
        <td class="bp-rep-year-divider text-center">${rateHtml(rowObj.opM[m1], rowObj.bizM[m1])}</td>
        <td class="text-right">${fmtDiff(rowObj.opM[m1], rowObj.bizM[m1])}</td>
        <td class="text-center">${rateHtml(rowObj.opM[m2], rowObj.bizM[m2])}</td>
        <td class="text-right">${fmtDiff(rowObj.opM[m2], rowObj.bizM[m2])}</td>
        <td class="text-center">${rateHtml(qOpFocus, qBizFocus)}</td>
        <td class="text-right">${fmtDiff(qOpFocus, qBizFocus)}</td>
      `;
    };

    let tbodyHtml = '';
    cats.forEach(c => {
      for (let m = 0; m < 12; m++) {
        totBizM[m] += c.bizM[m];
        totOpM[m] += c.opM[m];
        totBizAmtM[m] += c.bizAmtM[m];
        totOpAmtM[m] += c.opAmtM[m];
      }
      c.itemList.forEach(it => {
        const titleAttr = it.code ? `${it.name} (${it.code})` : it.name;
        tbodyHtml += `
          <tr class="bp-rep-item-row">
            <td class="bp-rep-sticky-col" title="${esc(titleAttr)}" style="padding-left:16px; max-width:185px; overflow:hidden; text-overflow:ellipsis;">${esc(it.name)}</td>
            ${buildRowCells(it)}
          </tr>
        `;
      });
      tbodyHtml += `
        <tr class="bp-rep-q-row">
          <td class="bp-rep-sticky-col font-bold">${esc(c.name)} 소계</td>
          ${buildRowCells(c)}
        </tr>
      `;
    });

    const grandBiz = totBizM.reduce((a, b) => a + b, 0);
    const grandOp = totOpM.reduce((a, b) => a + b, 0);
    const grandBizAmt = totBizAmtM.reduce((a, b) => a + b, 0);
    const grandOpAmt = totOpAmtM.reduce((a, b) => a + b, 0);

    let totCells = '';
    qMonths.forEach(m => {
      totCells += `<td class="text-right">${fmtCell(totBizM[m])}</td><td class="text-right">${fmtCell(totOpM[m])}</td>`;
    });
    for (let q = 0; q < 4; q++) {
      totCells += `<td class="text-right">${fmtCell(qSum(totBizM, q))}</td><td class="text-right">${fmtCell(qSum(totOpM, q))}</td>`;
    }

    let monthThs = '';
    qMonths.forEach(m => { monthThs += `<th colspan="2">${m + 1}월</th>`; });
    for (let q = 1; q <= 4; q++) monthThs += `<th colspan="2">${q}분기</th>`;
    let subThs = '';
    for (let i = 0; i < 7; i++) subThs += `<th>사업계획</th><th>운영실적</th>`;

    let monthlyCols = '<col style="width:170px;">';
    for (let i = 0; i < 14; i++) monthlyCols += '<col style="width:74px;">';
    monthlyCols += '<col style="width:78px;"><col style="width:78px;"><col style="width:68px;">';
    monthlyCols += '<col style="width:68px;"><col style="width:74px;"><col style="width:68px;"><col style="width:74px;"><col style="width:68px;"><col style="width:74px;">';

    const summaryVal = repState.summaryNotes[`${repState.year}_${repState.metric}`] || '';
    host.innerHTML = `
      <div class="bp-rep-note-strip bp-rep-note-strip-monthly">
        <span class="bp-rep-note-basis">기준: <strong>${isAmt ? '금액 집계표 (백만원)' : '수량 집계표 (개)'}</strong></span>
        <div class="bp-rep-inline-summary">
          <label class="bp-rep-summary-lbl" for="bp-rep-summary-note">
            <svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>
            Summary
          </label>
          <input type="text" id="bp-rep-summary-note" class="form-input form-input-sm" value="${esc(summaryVal)}" placeholder="주요 특이사항 및 보고 써머리를 입력하세요 (자동 저장)">
        </div>
        <span>총 사업계획 금액: <strong>${fmtMillion(grandBizAmt)}백만원</strong> · 총 운영실적 금액: <strong>${fmtMillion(grandOpAmt)}백만원</strong></span>
      </div>
      <div class="bp-rep-table-scroll">
      <table class="grid-table bp-rep-table bp-rep-monthly-table">
        <colgroup>${monthlyCols}</colgroup>
        <thead>
          <tr>
            <th rowspan="2" class="bp-rep-sticky-col" style="min-width:110px;">품목군</th>
            ${monthThs}
            <th colspan="2">${repState.year}년 총계</th>
            <th rowspan="2">진도율</th>
            <th colspan="2" class="bp-rep-year-divider bp-rep-hdr-select-th">
              <button type="button" class="bp-rep-hdr-select-btn" data-bp-share-target="month1" title="클릭하여 월 선택">
                <span>${m1 + 1}월 점유율</span>
                <svg class="bp-rep-hdr-caret" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
            </th>
            <th colspan="2" class="bp-rep-hdr-select-th">
              <button type="button" class="bp-rep-hdr-select-btn" data-bp-share-target="month2" title="클릭하여 월 선택">
                <span>${m2 + 1}월 점유율</span>
                <svg class="bp-rep-hdr-caret" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
            </th>
            <th colspan="2" class="bp-rep-hdr-select-th">
              <button type="button" class="bp-rep-hdr-select-btn" data-bp-share-target="quarter" title="클릭하여 분기 선택">
                <span>${fqShare + 1}분기 점유율</span>
                <svg class="bp-rep-hdr-caret" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </button>
            </th>
          </tr>
          <tr>
            ${subThs}
            <th>사업계획</th><th>운영실적</th>
            <th class="bp-rep-year-divider">달성률</th><th>차이</th>
            <th>달성률</th><th>차이</th>
            <th>달성률</th><th>차이</th>
          </tr>
        </thead>
        <tbody>${tbodyHtml}</tbody>
        <tfoot>
          <tr class="bp-rep-total-row">
            <td class="bp-rep-sticky-col font-bold">총 합계</td>
            ${totCells}
            <td class="text-right font-bold">${fmtCell(grandBiz)}</td>
            <td class="text-right font-bold">${fmtCell(grandOp)}</td>
            <td class="text-center font-bold">${rateHtml(grandOp, grandBiz)}</td>
            <td class="bp-rep-year-divider text-center">${rateHtml(totOpM[m1], totBizM[m1])}</td>
            <td class="text-right">${fmtDiff(totOpM[m1], totBizM[m1])}</td>
            <td class="text-center">${rateHtml(totOpM[m2], totBizM[m2])}</td>
            <td class="text-right">${fmtDiff(totOpM[m2], totBizM[m2])}</td>
            <td class="text-center">${rateHtml(qSum(totOpM, fqShare), qSum(totBizM, fqShare))}</td>
            <td class="text-right">${fmtDiff(qSum(totOpM, fqShare), qSum(totBizM, fqShare))}</td>
          </tr>
        </tfoot>
      </table>
      </div>
    `;
  }

  // =========================================================================
  // 3. 경영보고자료 - 물량 변동표 (3번 사진)
  // =========================================================================
  function getPlanSnapshotTotalsByCat(year, month1to12, metric, weekSpec) {
    const ctx = getCtx();
    const isAmt = metric === 'amount';
    const mNum = Math.min(12, Math.max(1, Number(month1to12) || 1));
    let resolvedWNum = weekSpec === 'last' ? 4 : Math.max(1, Number(weekSpec) || 1);

    const masterList = (ctx.certMasterItems || []).filter(it => it && it.useYn !== '미사용');
    const masterMap = new Map(masterList.map(it => [String(it.code || '').trim(), it]));
    const masterOrderMap = new Map(masterList.map((it, idx) => [String(it.code || '').trim(), idx]));

    const targetPd = ctx.planData;
    const srcByCode = new Map();
    const amtByCode = new Map();

    if (targetPd && typeof root.computeDashPlanAnalytics === 'function') {
      const mIdx = mNum - 1;
      const nextIdx = mIdx < 11 ? mIdx + 1 : 0;
      const aQty = root.computeDashPlanAnalytics(targetPd, String(year), mNum, 'qty', 'ALL');
      const aAmt = root.computeDashPlanAnalytics(targetPd, String(year), mNum, 'amount', 'ALL');
      const nextYearJanAmtMap = new Map();
      if (mIdx === 11) {
        const aNextJanAmt = root.computeDashPlanAnalytics(targetPd, String(Number(year) + 1), 1, 'amount', 'ALL');
        (aNextJanAmt?.itemSummaries || []).forEach(st => {
          const code = String(st.item?.code || '').trim();
          if (!code) return;
          nextYearJanAmtMap.set(code, (nextYearJanAmtMap.get(code) || 0) + (st.byMonth?.[0]?.forecast || 0));
        });
      }
      const src = isAmt ? aAmt : aQty;

      const monthWeeks = (src?.curWeeks || []).filter(w => Number(w.month) === mNum);
      if (weekSpec === 'last' && monthWeeks.length > 0) {
        resolvedWNum = monthWeeks.length;
      }
      const targetWeek = monthWeeks[resolvedWNum - 1] || null;

      (src?.itemSummaries || []).forEach(st => {
        const code = String(st.item?.code || '').trim();
        if (!code || !targetWeek) return;
        const wk = (st.byWeek && st.byWeek[targetWeek.id]) || {};
        const prev = srcByCode.get(code) || { out: 0, prod: 0, stock: 0 };
        prev.out += (wk.forecast || 0);
        prev.prod += (wk.prod || 0);
        prev.stock += (wk.stock || 0);
        srcByCode.set(code, prev);
      });
      (aAmt?.itemSummaries || []).forEach(st => {
        const code = String(st.item?.code || '').trim();
        if (!code) return;
        const cur = st.byMonth[mIdx] || {};
        const nxt = st.byMonth[nextIdx] || {};
        const wk = (targetWeek && st.byWeek && st.byWeek[targetWeek.id]) || {};
        const prev = amtByCode.get(code) || { outAmt: 0, nextOutAmt: 0, stockAmt: 0 };
        prev.outAmt += (cur.forecast || 0);
        prev.nextOutAmt += (mIdx < 11 ? (nxt.forecast || 0) : (nextYearJanAmtMap.get(code) || 0));
        prev.stockAmt += (wk.stock || 0);
        amtByCode.set(code, prev);
      });
    }

    const label = `${mNum}월 ${resolvedWNum}주차`;

    const getCodeMetrics = (code) => {
      const s = srcByCode.get(code) || { out: 0, prod: 0, stock: 0 };
      const a = amtByCode.get(code) || { outAmt: 0, nextOutAmt: 0, stockAmt: 0 };
      return {
        out: s.out,
        prod: s.prod,
        stock: s.stock,
        outAmt: a.outAmt,
        nextOutAmt: a.nextOutAmt,
        stockAmt: a.stockAmt
      };
    };

    const addVarMetrics = (dst, m) => {
      dst.out += m.out;
      dst.prod += m.prod;
      dst.stock += m.stock;
      dst.outAmt += m.outAmt;
      dst.nextOutAmt += m.nextOutAmt;
      dst.stockAmt += m.stockAmt;
    };

    if (Array.isArray(repState.customGroups) && repState.customGroups.length > 0) {
      const cats = repState.customGroups.map(grp => {
        const bucket = {
          name: grp.name || '그룹',
          out: 0, prod: 0, stock: 0, outAmt: 0, nextOutAmt: 0, stockAmt: 0,
          itemList: []
        };
        (grp.entries || []).forEach(entry => {
          if (entry.type === 'item') {
            const code = String(entry.code || '').trim();
            const mItem = masterMap.get(code);
            if (!mItem) return;
            const m = getCodeMetrics(code);
            addVarMetrics(bucket, m);
            bucket.itemList.push({
              code,
              name: String(mItem.altName || mItem.name || code).trim(),
              ...m
            });
          } else if (entry.type === 'itemGroup') {
            const gName = String(entry.name || '').trim();
            const matched = masterList.filter(it => String(it.itemGroup || '').trim() === gName);
            const row = {
              code: '',
              name: `${gName} (그룹·${matched.length})`,
              isGroupBundle: true,
              out: 0, prod: 0, stock: 0, outAmt: 0, nextOutAmt: 0, stockAmt: 0
            };
            matched.forEach(it => addVarMetrics(row, getCodeMetrics(String(it.code || '').trim())));
            addVarMetrics(bucket, row);
            bucket.itemList.push(row);
          } else if (entry.type === 'bundle') {
            const igSet = new Set((entry.itemGroups || []).map(x => String(x || '').trim()).filter(Boolean));
            const codeSet = new Set((entry.codes || []).map(x => String(x || '').trim()).filter(Boolean));
            const seen = new Set();
            const row = {
              code: '',
              name: '',
              isGroupBundle: true,
              out: 0, prod: 0, stock: 0, outAmt: 0, nextOutAmt: 0, stockAmt: 0
            };
            masterList.forEach(it => {
              const c = String(it.code || '').trim();
              const ig = String(it.itemGroup || '').trim();
              if (!c || seen.has(c)) return;
              if (codeSet.has(c) || (ig && igSet.has(ig))) {
                seen.add(c);
                addVarMetrics(row, getCodeMetrics(c));
              }
            });
            row.name = `${String(entry.name || '묶음').trim()} (${seen.size})`;
            addVarMetrics(bucket, row);
            bucket.itemList.push(row);
          }
        });
        return bucket;
      });
      return { cats, label };
    }

    const catOrder = ['감지기', '중계기', '유도등', '수신기', 'PBL류', '기타'];
    const map = new Map(catOrder.map(c => [c, {
      name: c,
      out: 0, prod: 0, stock: 0, outAmt: 0, nextOutAmt: 0, stockAmt: 0,
      items: new Map()
    }]));

    masterList.forEach((mItem, idx) => {
      const code = String(mItem.code || '').trim();
      const cat = getItemCategoryBucket(mItem);
      const bucket = map.get(cat);
      const itemName = String(mItem.altName || mItem.name || code).trim();
      const m = getCodeMetrics(code);
      addVarMetrics(bucket, m);
      bucket.items.set(code || itemName, {
        code,
        name: itemName,
        order: masterOrderMap.has(code) ? masterOrderMap.get(code) : idx,
        ...m
      });
    });

    const cats = catOrder.map(c => {
      const b = map.get(c);
      const itemList = Array.from(b.items.values())
        .sort((a, b2) => (a.order - b2.order) || a.name.localeCompare(b2.name, 'ko'));
      return { ...b, itemList };
    });

    return { cats, label };
  }

  function getStockDaysBadgeInfo(days) {
    if (!Number.isFinite(days)) return { text: '-', cls: '' };
    const d = Math.round(days);
    if (d <= 7) return { text: `${d}일`, cls: 'bp-stock-danger' };
    if (d <= 14) return { text: `${d}일`, cls: 'bp-stock-warn' };
    if (d <= 30) return { text: `${d}일`, cls: 'bp-stock-normal' };
    return { text: `${d}일`, cls: 'bp-stock-over' };
  }

  function renderVarianceReport(host) {
    const isAmt = repState.metric === 'amount';
    const fmtCell = (v) => isAmt ? fmtMillion(v) : fmtInt(v);
    const s1 = getPlanSnapshotTotalsByCat(repState.year, repState.varMonth, repState.metric, 2);
    const s2 = getPlanSnapshotTotalsByCat(repState.year, repState.varMonth, repState.metric, 'last');

    const ratioHtml = (cur, prev) => {
      if (!(prev > 0)) return '-';
      const p = (cur / prev) * 100;
      return `<span class="${p > 110 ? 'bp-diff-pos' : (p < 90 ? 'bp-diff-neg' : '')}">${p.toFixed(0)}%</span>`;
    };

    const buildVarCells = (r1, r2) => {
      const denom = r2.outAmt + r2.nextOutAmt;
      const stockDays = denom > 0 ? (r2.stockAmt / denom) * 60 : NaN;
      const sdBadge = getStockDaysBadgeInfo(stockDays);
      return `
        <td class="text-right">${fmtCell(r1.out)}</td>
        <td class="text-right">${fmtCell(r1.prod)}</td>
        <td class="text-right">${fmtCell(r1.stock)}</td>
        <td class="bp-rep-year-divider text-right">${fmtCell(r2.out)}</td>
        <td class="text-center">${ratioHtml(r2.out, r1.out)}</td>
        <td class="text-right">${fmtCell(r2.prod)}</td>
        <td class="text-center">${ratioHtml(r2.prod, r1.prod)}</td>
        <td class="text-right">${fmtCell(r2.stock)}</td>
        <td class="text-center font-bold ${sdBadge.cls}">${sdBadge.text}</td>
      `;
    };

    let tbodyHtml = '';
    const sum1 = { out: 0, prod: 0, stock: 0 };
    const sum2 = { out: 0, prod: 0, stock: 0, outAmt: 0, nextOutAmt: 0, stockAmt: 0 };

    s2.cats.forEach((c2, idx) => {
      const c1 = s1.cats[idx] || { out: 0, prod: 0, stock: 0, itemList: [] };
      sum1.out += c1.out; sum1.prod += c1.prod; sum1.stock += c1.stock;
      sum2.out += c2.out; sum2.prod += c2.prod; sum2.stock += c2.stock;
      sum2.outAmt += c2.outAmt; sum2.nextOutAmt += c2.nextOutAmt; sum2.stockAmt += c2.stockAmt;

      (c2.itemList || []).forEach((it2, itemIdx) => {
        const it1 = (c1.itemList || [])[itemIdx] || { out: 0, prod: 0, stock: 0 };
        const titleAttr = it2.code ? `${it2.name} (${it2.code})` : it2.name;
        tbodyHtml += `
          <tr class="bp-rep-item-row">
            <td class="bp-rep-sticky-col" title="${esc(titleAttr)}" style="padding-left:16px; max-width:200px; overflow:hidden; text-overflow:ellipsis;">${esc(it2.name)}</td>
            ${buildVarCells(it1, it2)}
          </tr>
        `;
      });

      tbodyHtml += `
        <tr class="bp-rep-q-row">
          <td class="bp-rep-sticky-col font-bold">${esc(c2.name)} 소계</td>
          ${buildVarCells(c1, c2)}
        </tr>
      `;
    });

    const totDenom = sum2.outAmt + sum2.nextOutAmt;
    const totDays = totDenom > 0 ? (sum2.stockAmt / totDenom) * 60 : NaN;
    const totSdBadge = getStockDaysBadgeInfo(totDays);

    host.innerHTML = `
      <div class="bp-rep-note-strip">
        <span>대상: <strong>${repState.year}년 ${repState.varMonth}월</strong> (${isAmt ? '금액: 백만원' : '수량: 개'}) · 비교: <strong>${esc(s1.label)} vs ${esc(s2.label)}</strong></span>
        <span class="bp-stock-legend">
          <span class="bp-legend-chip bp-stock-danger">≤7일 부족</span>
          <span class="bp-legend-chip bp-stock-warn">≤14일 주의</span>
          <span class="bp-legend-chip bp-stock-normal">21~30일 적정</span>
          <span class="bp-legend-chip bp-stock-over">≥31일 과재고</span>
        </span>
      </div>
      <div class="bp-rep-table-scroll">
      <table class="grid-table bp-rep-table bp-rep-table-fixed">
        <colgroup>
          <col style="width:18%;">
          <col style="width:9%;">
          <col style="width:9%;">
          <col style="width:9%;">
          <col style="width:10%;">
          <col style="width:8%;">
          <col style="width:10%;">
          <col style="width:8%;">
          <col style="width:10%;">
          <col style="width:9%;">
        </colgroup>
        <thead>
          <tr>
            <th rowspan="2" class="bp-rep-sticky-col">품목군</th>
            <th colspan="3">기준 시점 (${esc(s1.label)})</th>
            <th colspan="6" class="bp-rep-year-divider">비교 시점 (${esc(s2.label)})</th>
          </tr>
          <tr>
            <th>출고</th><th>생산</th><th>재고</th>
            <th class="bp-rep-year-divider">출고</th><th>대비</th>
            <th>생산</th><th>대비</th>
            <th>재고</th>
            <th>재고일수</th>
          </tr>
        </thead>
        <tbody>${tbodyHtml}</tbody>
        <tfoot>
          <tr class="bp-rep-total-row">
            <td class="bp-rep-sticky-col font-bold">총 합계</td>
            <td class="text-right">${fmtCell(sum1.out)}</td>
            <td class="text-right">${fmtCell(sum1.prod)}</td>
            <td class="text-right">${fmtCell(sum1.stock)}</td>
            <td class="bp-rep-year-divider text-right">${fmtCell(sum2.out)}</td>
            <td class="text-center">${ratioHtml(sum2.out, sum1.out)}</td>
            <td class="text-right">${fmtCell(sum2.prod)}</td>
            <td class="text-center">${ratioHtml(sum2.prod, sum1.prod)}</td>
            <td class="text-right">${fmtCell(sum2.stock)}</td>
            <td class="text-center font-bold ${totSdBadge.cls}">${totSdBadge.text}</td>
          </tr>
        </tfoot>
      </table>
      </div>
    `;
  }

  function syncReportControls() {
    const ySel = document.getElementById('bp-rep-year-select');
    populateYearSelect(ySel, repState.year);

    document.querySelectorAll('#bp-rep-subtabs .ncr-chart-seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.bpRep === repState.tab);
    });
    document.querySelectorAll('#bp-rep-metric-toggle .ncr-chart-seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.bpMetric === repState.metric);
    });

    const metricEl = document.getElementById('bp-rep-metric-toggle');
    const quarterWrapEl = document.getElementById('bp-rep-quarter-wrap');
    const varCtrlEl = document.getElementById('bp-rep-var-controls');
    const grpBtn = document.getElementById('btn-bp-rep-group-config');
    const pptxBtn = document.getElementById('btn-bp-rep-export-pptx');
    const xlsxBtn = document.getElementById('btn-bp-rep-export-xlsx');

    if (metricEl) metricEl.style.display = (repState.tab === 'monthly' || repState.tab === 'variance' || repState.tab === 'kpi') ? 'inline-flex' : 'none';
    if (quarterWrapEl) quarterWrapEl.style.display = repState.tab === 'monthly' ? 'inline-flex' : 'none';
    if (varCtrlEl) varCtrlEl.style.display = repState.tab === 'variance' ? 'inline-flex' : 'none';
    if (grpBtn) grpBtn.style.display = (repState.tab === 'monthly' || repState.tab === 'variance') ? 'inline-flex' : 'none';
    if (pptxBtn) pptxBtn.style.display = repState.tab === 'kpi' ? 'inline-flex' : 'none';
    if (xlsxBtn) xlsxBtn.style.display = repState.tab === 'kpi' ? 'none' : 'inline-flex';

    const qSel = document.getElementById('bp-rep-focus-quarter');
    if (qSel && qSel.options.length === 0) {
      for (let q = 1; q <= 4; q++) qSel.add(new Option(`${q}분기`, String(q)));
    }
    if (qSel) qSel.value = String(repState.focusQuarter);

    const varMSel = document.getElementById('bp-rep-var-month');
    if (varMSel && varMSel.options.length === 0) {
      for (let m = 1; m <= 12; m++) varMSel.add(new Option(`${m}월`, String(m)));
    }
    if (varMSel) varMSel.value = String(repState.varMonth);
  }

  async function renderReport() {
    initReportEvents();
    syncReportControls();
    const host = document.getElementById('bp-rep-content');
    if (!host) return;

    const y = repState.year;
    if (root.BizPlanModule && typeof root.BizPlanModule.loadVersionFromDb === 'function') {
      await Promise.all([
        root.BizPlanModule.loadVersionFromDb(y, 'h1'),
        root.BizPlanModule.loadVersionFromDb(y, 'h2'),
        root.BizPlanModule.loadVersionFromDb(String(Number(y) + 1), 'h1')
      ]);
    }

    if (repState.tab === 'annual') renderAnnualReport(host);
    else if (repState.tab === 'monthly') renderMonthlyReport(host);
    else if (repState.tab === 'kpi') renderKpiReport(host);
    else renderVarianceReport(host);
  }

  // =========================================================================
  // 4. 공수 · 인원 집계 (<공수 집계> + <보고자료>) (1번 사진)
  // =========================================================================
  function getDefaultWorkingDaysInMonth(year, month1to12) {
    const ctx = getCtx();
    const holidays = ctx.attendanceHolidays || {};
    const krHols = root.KR_HOLIDAYS || {};
    const y = Number(year);
    const m = Number(month1to12);
    const lastDay = new Date(y, m, 0).getDate();
    let cnt = 0;
    for (let d = 1; d <= lastDay; d++) {
      const dt = new Date(y, m - 1, d);
      const dow = dt.getDay();
      if (dow === 0 || dow === 6) continue;
      const ds = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (holidays[ds] || krHols[ds]) continue;
      cnt++;
    }
    return cnt;
  }

  function buildWorkforceData(year, version, dailyHours) {
    const ctx = getCtx();
    const lines = ['감지기반', '유도등반', '수신기반'];
    const stSecByCode = new Map();
    (ctx.stConfig?.items || []).forEach(it => {
      if (!it) return;
      const sec = (Number(it.stPrep) || 0) + (Number(it.stAssembly) || 0) + (Number(it.stInspect) || 0) + (Number(it.stPack) || 0);
      (it.codes || []).forEach(c => {
        const cc = String(c || '').trim();
        if (cc) stSecByCode.set(cc, sec);
      });
    });

    const workersByLine = { '감지기반': 0, '유도등반': 0, '수신기반': 0 };
    const defaultWorkerGroup = (Array.isArray(ctx.workGroups) && ctx.workGroups[0]?.name) || '감지기반';
    (ctx.workers || []).forEach(w => {
      if (!w || w.retired) return;
      const g = String(w.group || '').trim() || defaultWorkerGroup;
      if (workersByLine[g] !== undefined) workersByLine[g]++;
    });

    const rows = (root.BizPlanModule && typeof root.BizPlanModule.getYearProdItemsBreakdown === 'function')
      ? root.BizPlanModule.getYearProdItemsBreakdown(year, version)
      : [];

    const ovKey = `${year}_${version}`;
    const ov = wfState.overrides[ovKey] || { lines: {}, notes: {} };

    const lineData = {};
    lines.forEach(ln => {
      lineData[ln] = Array.from({ length: 12 }, (_, mIdx) => ({
        qty: 0, amt: 0, reqHours: 0,
        workers: workersByLine[ln] || 0,
        days: getDefaultWorkingDaysInMonth(year, mIdx + 1),
        overtime: 0
      }));
    });

    rows.forEach(r => {
      const ln = lines.includes(r.line) ? r.line : (r.line === 'PBL류' ? '수신기반' : '감지기반');
      const stSec = (root.BizPlanModule && typeof root.BizPlanModule.getUnitStSec === 'function')
        ? root.BizPlanModule.getUnitStSec(year, r.code)
        : (stSecByCode.get(r.code) || 0);
      r.byMonth.forEach((m, mIdx) => {
        lineData[ln][mIdx].qty += m.qty;
        lineData[ln][mIdx].amt += m.amt;
        lineData[ln][mIdx].reqHours += (m.qty * stSec) / 3600;
      });
    });

    lines.forEach(ln => {
      for (let m = 0; m < 12; m++) {
        const mOv = ov.lines?.[ln]?.[m];
        if (mOv) {
          if (mOv.workers !== undefined) lineData[ln][m].workers = Number(mOv.workers) || 0;
          if (mOv.days !== undefined) lineData[ln][m].days = Number(mOv.days) || 0;
          if (mOv.overtime !== undefined) lineData[ln][m].overtime = Number(mOv.overtime) || 0;
        }
        const row = lineData[ln][m];
        row.baseHours = row.workers * row.days * dailyHours;
        row.totalHours = row.baseHours + row.overtime;
        row.effPct = row.totalHours > 0 ? (row.reqHours / row.totalHours) * 100 : 0;
      }
    });

    const totalCurrentWorkers = lines.reduce((s, ln) => s + (workersByLine[ln] || 0), 0);
    const summaryRows = Array.from({ length: 12 }, (_, mIdx) => {
      const mQty = lines.reduce((s, ln) => s + lineData[ln][mIdx].qty, 0);
      const mAmt = lines.reduce((s, ln) => s + lineData[ln][mIdx].amt, 0);
      const mReq = lines.reduce((s, ln) => s + lineData[ln][mIdx].reqHours, 0);
      const mInputTot = lines.reduce((s, ln) => s + lineData[ln][mIdx].totalHours, 0);
      const mWorkers = lines.reduce((s, ln) => s + lineData[ln][mIdx].workers, 0);
      const mDays = lineData['감지기반'][mIdx].days;
      const effPct = mInputTot > 0 ? (mReq / mInputTot) * 100 : 0;
      const neededWorkers = (mDays * dailyHours) > 0 ? (mReq / (mDays * dailyHours)) : 0;
      const adjWorkers = Math.round((neededWorkers - mWorkers) * 10) / 10;
      return {
        month: mIdx + 1,
        days: mDays,
        qty: mQty,
        amt: mAmt,
        curWorkers: mWorkers || totalCurrentWorkers,
        effPct,
        adjWorkers,
        note: ov.notes?.[mIdx] || ''
      };
    });

    return { lines, lineData, summaryRows, workersByLine };
  }

  async function renderWorkforce() {
    initWorkforceEvents();
    await loadWfOverridesFromDb();
    const ySel = document.getElementById('bp-wf-year-select');
    populateYearSelect(ySel, wfState.year);
    const vSel = document.getElementById('bp-wf-version-select');
    if (vSel) vSel.value = wfState.version;
    const dhInp = document.getElementById('bp-wf-daily-hours');
    if (dhInp) dhInp.value = String(wfState.dailyHours);

    if (root.BizPlanModule && typeof root.BizPlanModule.loadVersionFromDb === 'function') {
      await root.BizPlanModule.loadVersionFromDb(wfState.year, wfState.version);
    }

    const host = document.getElementById('bp-wf-content');
    if (!host) return;

    const { lines, lineData, summaryRows } = buildWorkforceData(wfState.year, wfState.version, wfState.dailyHours);
    const shortY = wfState.year.slice(-2);

    const lineCardsHtml = lines.map(ln => {
      const s = { qty: 0, amt: 0, req: 0, w: 0, d: 0, base: 0, ot: 0, tot: 0 };
      let bodyRows = '';
      for (let m = 0; m < 12; m++) {
        const r = lineData[ln][m];
        s.qty += r.qty;
        s.amt += r.amt;
        s.req += r.reqHours;
        s.w += r.workers;
        s.d += r.days;
        s.base += r.baseHours;
        s.ot += r.overtime;
        s.tot += r.totalHours;
        const effCls = r.effPct > 105 ? 'bp-diff-neg' : (r.effPct >= 80 ? 'bp-rate-good' : '');
        bodyRows += `
          <tr>
            <td class="text-center font-bold">${m + 1}월</td>
            <td class="text-right">${fmtInt(r.qty)}</td>
            <td class="text-right">${fmtMillion(r.amt)}</td>
            <td class="text-center font-bold">${Math.round(r.reqHours).toLocaleString('ko-KR')}</td>
            <td class="bp-wf-edit-cell text-center"><input type="text" inputmode="decimal" class="bp-wf-inp" data-wf-line="${ln}" data-wf-m="${m}" data-wf-f="workers" value="${r.workers}"></td>
            <td class="bp-wf-edit-cell text-center"><input type="text" inputmode="numeric" class="bp-wf-inp" data-wf-line="${ln}" data-wf-m="${m}" data-wf-f="days" value="${r.days}"></td>
            <td class="text-center">${Math.round(r.baseHours).toLocaleString('ko-KR')}</td>
            <td class="bp-wf-edit-cell text-center"><input type="text" inputmode="decimal" class="bp-wf-inp" data-wf-line="${ln}" data-wf-m="${m}" data-wf-f="overtime" value="${r.overtime || ''}" placeholder="0"></td>
            <td class="text-center font-bold">${Math.round(r.totalHours).toLocaleString('ko-KR')}</td>
            <td class="text-center font-bold ${effCls}">${r.totalHours > 0 ? `${r.effPct.toFixed(0)}%` : '-'}</td>
          </tr>
        `;
      }
      const avgEff = s.tot > 0 ? `${((s.req / s.tot) * 100).toFixed(1)}%` : '-';
      return `
        <div class="bp-wf-line-card card">
          <div class="wh-team-card-head is-${ln}">
            <div class="bp-wf-card-title">${shortY}년 ${ln}</div>
            <div class="bp-wf-card-metrics">
              <span>필요 <strong style="color:#6366f1;">${Math.round(s.req).toLocaleString('ko-KR')}h</strong></span>
              <span>투입 <strong>${Math.round(s.tot).toLocaleString('ko-KR')}h</strong></span>
              <span>효율 <strong style="color:#0284c7;">${avgEff}</strong></span>
            </div>
          </div>
          <div class="bp-wf-table-scroll">
            <table class="grid-table bp-rep-table bp-wf-card-table">
              <thead>
                <tr>
                  <th>월</th><th>물량</th><th>금액</th><th>필요공수</th><th>투입인원</th><th>근무일</th><th>투입공수</th><th>연장근로</th><th>투입소계</th><th>효율</th>
                </tr>
              </thead>
              <tbody>${bodyRows}</tbody>
              <tfoot>
                <tr class="bp-rep-total-row">
                  <td class="text-center font-bold">합계/평균</td>
                  <td class="text-right">${fmtIntZero(s.qty)}</td>
                  <td class="text-right">${fmtMillion(s.amt)}</td>
                  <td class="text-center">${Math.round(s.req).toLocaleString('ko-KR')}</td>
                  <td class="text-center">${(s.w / 12).toFixed(1)}</td>
                  <td class="text-center">${s.d}</td>
                  <td class="text-center">${Math.round(s.base).toLocaleString('ko-KR')}</td>
                  <td class="text-center">${Math.round(s.ot).toLocaleString('ko-KR')}</td>
                  <td class="text-center">${Math.round(s.tot).toLocaleString('ko-KR')}</td>
                  <td class="text-center">${avgEff}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      `;
    }).join('');

    let repBody = '';
    let totDays = 0; let totQty = 0; let totAmt = 0; let totEff = 0; let effCnt = 0; let totCurW = 0;
    summaryRows.forEach((sr, idx) => {
      totDays += sr.days; totQty += sr.qty; totAmt += sr.amt; totCurW += sr.curWorkers;
      if (sr.effPct > 0) { totEff += sr.effPct; effCnt++; }
      const adjCls = sr.adjWorkers > 0 ? 'bp-diff-neg' : (sr.adjWorkers < 0 ? 'bp-diff-pos' : '');
      repBody += `
        <tr>
          <td class="text-center font-bold">${sr.month}월</td>
          <td class="text-center">${sr.days}</td>
          <td class="text-right">${fmtIntZero(sr.qty)}</td>
          <td class="text-right">${fmtMillion(sr.amt)}</td>
          <td class="text-center font-bold">${sr.curWorkers}</td>
          <td class="text-center font-bold">${sr.effPct > 0 ? `${sr.effPct.toFixed(1)}%` : '-'}</td>
          <td class="text-center font-bold ${adjCls}">${sr.adjWorkers > 0 ? `+${sr.adjWorkers}` : sr.adjWorkers}</td>
          <td><input type="text" class="bp-wf-note-inp" data-wf-note-m="${idx}" value="${esc(sr.note)}" placeholder="비고 입력"></td>
        </tr>
      `;
    });

    host.innerHTML = `
      <div class="bp-wf-cards-grid">${lineCardsHtml}</div>

      <div class="bp-wf-line-card card" style="max-width: 980px;">
        <div class="wh-team-card-head bp-wf-report-head">
          <div class="bp-wf-card-title">보고자료 (${wfState.year}년 사업계획 인원 요약)</div>
          <span class="bp-wf-sub">조정인원(+)은 추가 필요 인원, (-)는 여유 인원 · 금액(백만원)</span>
        </div>
        <div class="bp-wf-table-scroll">
          <table class="grid-table bp-rep-table bp-wf-card-table">
            <thead>
              <tr>
                <th style="width:62px;">월</th>
                <th style="width:68px;">근무일</th>
                <th style="width:110px;">물량</th>
                <th style="width:100px;">금액(백만)</th>
                <th style="width:92px;">현재인원</th>
                <th style="width:100px;">작업공수 효율</th>
                <th style="width:88px;">조정인원</th>
                <th>비고</th>
              </tr>
            </thead>
            <tbody>${repBody}</tbody>
            <tfoot>
              <tr class="bp-rep-total-row">
                <td class="text-center font-bold">합계/평균</td>
                <td class="text-center">${totDays}</td>
                <td class="text-right">${fmtIntZero(totQty)}</td>
                <td class="text-right">${fmtMillion(totAmt)}</td>
                <td class="text-center">${(totCurW / 12).toFixed(1)}</td>
                <td class="text-center">${effCnt > 0 ? `${(totEff / effCnt).toFixed(1)}%` : '-'}</td>
                <td class="text-center">-</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 5. ExcelJS 내려받기 (경영보고자료 & 공수·인원 집계)
  // =========================================================================
  async function exportHtmlTableToExcel(tableEl, fileName, sheetName) {
    if (!tableEl || !window.ExcelJS || typeof window.ExcelJS.Workbook !== 'function') {
      if (typeof root.showToast === 'function') root.showToast('엑셀 내보내기 엔진을 찾을 수 없습니다.');
      return;
    }
    const wb = new window.ExcelJS.Workbook();
    const ws = wb.addWorksheet(sheetName || '보고서', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
    });

    const writeTable = (tbl, startRow) => {
      const occupied = new Set();
      let rIdx = startRow;
      Array.from(tbl.rows).forEach(tr => {
        let cIdx = 1;
        Array.from(tr.cells).forEach(td => {
          while (occupied.has(`${rIdx}_${cIdx}`)) cIdx++;
          const rs = td.rowSpan || 1;
          const cs = td.colSpan || 1;
          const inp = td.querySelector('input');
          const rawTxt = inp ? inp.value : td.textContent.trim();
          const numCandidate = rawTxt.replace(/,/g, '');
          const isNum = rawTxt !== '' && rawTxt !== '-' && /^-?\d+(\.\d+)?$/.test(numCandidate);

          const cell = ws.getRow(rIdx).getCell(cIdx);
          cell.value = isNum ? Number(numCandidate) : rawTxt;
          if (isNum) cell.numFmt = rawTxt.includes('.') ? '#,##0.0' : '#,##0';

          const isHead = tr.parentElement?.tagName === 'THEAD';
          const isFoot = tr.parentElement?.tagName === 'TFOOT' || tr.classList.contains('bp-rep-total-row') || tr.classList.contains('bp-rep-q-row');
          cell.font = { name: '맑은 고딕', size: isHead ? 9.5 : 9, bold: isHead || isFoot };
          cell.alignment = { horizontal: isNum ? 'right' : 'center', vertical: 'middle', wrapText: true };
          if (isHead) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
          } else if (isFoot) {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
          }
          cell.border = {
            top: { style: 'thin', color: { argb: 'FF94A3B8' } },
            bottom: { style: 'thin', color: { argb: 'FF94A3B8' } },
            left: { style: 'thin', color: { argb: 'FF94A3B8' } },
            right: { style: 'thin', color: { argb: 'FF94A3B8' } }
          };

          if (rs > 1 || cs > 1) {
            ws.mergeCells(rIdx, cIdx, rIdx + rs - 1, cIdx + cs - 1);
          }
          for (let rr = rIdx; rr < rIdx + rs; rr++) {
            for (let cc = cIdx; cc < cIdx + cs; cc++) occupied.add(`${rr}_${cc}`);
          }
          cIdx += cs;
        });
        ws.getRow(rIdx).height = 22;
        rIdx++;
      });
      return rIdx;
    };

    const tables = Array.isArray(tableEl) ? tableEl : [tableEl];
    let nextR = 1;
    tables.forEach((tbl, idx) => {
      if (idx > 0) nextR += 2;
      nextR = writeTable(tbl, nextR);
    });

    ws.columns.forEach(col => { col.width = 12; });
    if (ws.columns[0]) ws.columns[0].width = 16;

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // =========================================================================
  // 6. 이벤트 바인딩
  // =========================================================================
  function initReportEvents() {
    if (repState.initialized) return;
    repState.initialized = true;
    loadRepPrefs();

    document.getElementById('bp-rep-year-select')?.addEventListener('change', (e) => {
      repState.year = e.target.value;
      renderReport();
    });

    document.querySelectorAll('#bp-rep-subtabs .ncr-chart-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        repState.tab = btn.dataset.bpRep || 'annual';
        saveRepPrefs();
        renderReport();
      });
    });

    document.querySelectorAll('#bp-rep-metric-toggle .ncr-chart-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        repState.metric = btn.dataset.bpMetric || 'qty';
        saveRepPrefs();
        renderReport();
      });
    });

    document.getElementById('bp-rep-focus-quarter')?.addEventListener('change', (e) => {
      repState.focusQuarter = Number(e.target.value) || 1;
      saveRepPrefs();
      renderReport();
    });

    const closeHdrDropdown = () => {
      document.getElementById('bp-rep-hdr-dropdown-menu')?.remove();
    };
    document.getElementById('bp-rep-content')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.bp-rep-hdr-select-btn');
      if (!btn) return;
      e.stopPropagation();
      const target = btn.dataset.bpShareTarget;
      const existing = document.getElementById('bp-rep-hdr-dropdown-menu');
      if (existing && existing.dataset.target === target) {
        existing.remove();
        return;
      }
      closeHdrDropdown();

      const menu = document.createElement('div');
      menu.id = 'bp-rep-hdr-dropdown-menu';
      menu.className = 'bp-rep-hdr-dropdown-menu';
      menu.dataset.target = target;

      const isQ = target === 'quarter';
      const curVal = target === 'month1'
        ? repState.focusMonth1
        : (target === 'month2' ? repState.focusMonth2 : (repState.focusShareQuarter || repState.focusQuarter));
      const maxN = isQ ? 4 : 12;
      for (let i = 1; i <= maxN; i++) {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = `bp-rep-hdr-dropdown-opt${i === Number(curVal) ? ' active' : ''}`;
        opt.textContent = isQ ? `${i}분기` : `${i}월`;
        opt.addEventListener('click', (ev) => {
          ev.stopPropagation();
          if (target === 'month1') repState.focusMonth1 = i;
          else if (target === 'month2') repState.focusMonth2 = i;
          else repState.focusShareQuarter = i;
          saveRepPrefs();
          closeHdrDropdown();
          renderReport();
        });
        menu.appendChild(opt);
      }

      document.body.appendChild(menu);
      const rect = btn.getBoundingClientRect();
      const menuW = Math.max(rect.width, 104);
      const left = Math.min(window.innerWidth - menuW - 8, Math.max(8, rect.left));
      menu.style.left = `${left}px`;
      menu.style.top = `${rect.bottom + 4}px`;
      menu.style.minWidth = `${menuW}px`;
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('#bp-rep-hdr-dropdown-menu, .bp-rep-hdr-select-btn')) closeHdrDropdown();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeHdrDropdown();
    });

    document.getElementById('bp-rep-var-month')?.addEventListener('change', (e) => {
      repState.varMonth = Number(e.target.value) || 1;
      saveRepPrefs();
      renderReport();
    });

    document.getElementById('bp-rep-content')?.addEventListener('input', (e) => {
      if (e.target && e.target.id === 'bp-rep-summary-note') {
        repState.summaryNotes[`${repState.year}_${repState.metric}`] = e.target.value;
        saveRepPrefs();
      }
    });

    // 월별 집계 그룹 설정 모달 컨트롤러 (폴더 트리 + 다중 선택 + 드래그앤드롭 + 그룹/묶음 병합)
    let grpDraft = [];
    let grpActiveId = '';
    let grpExpandedFolders = new Set();
    let grpSelectedCodes = new Set();
    let grpSelectedFolders = new Set();
    let grpSelectedEntries = new Map(); // key: `${gIdx}:${eIdx}` -> true
    let currentDragPayload = null;

    const SVG_CHEVRON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';
    const SVG_FOLDER = '<svg class="bp-grp-folder-svg" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';

    const getActiveMasterItems = () => (getCtx().certMasterItems || []).filter(it => it && it.useYn !== '미사용');

    const getAssignedSets = () => {
      const assignedItemCodes = new Set();
      const assignedItemGroups = new Set();
      grpDraft.forEach(g => {
        (g.entries || []).forEach(en => {
          if (en.type === 'item' && en.code) assignedItemCodes.add(String(en.code).trim());
          else if (en.type === 'itemGroup' && en.name) assignedItemGroups.add(String(en.name).trim());
          else if (en.type === 'bundle') {
            (en.codes || []).forEach(c => assignedItemCodes.add(String(c).trim()));
            (en.itemGroups || []).forEach(ig => assignedItemGroups.add(String(ig).trim()));
          }
        });
      });
      return { assignedItemCodes, assignedItemGroups };
    };

    const renderGroupModal = () => {
      const unassignedEl = document.getElementById('bp-grp-unassigned-list');
      const cardsEl = document.getElementById('bp-grp-cards-list');
      if (!unassignedEl || !cardsEl) return;

      const masterList = getActiveMasterItems();
      const masterMap = new Map(masterList.map(it => [String(it.code || '').trim(), it]));
      const { assignedItemCodes, assignedItemGroups } = getAssignedSets();

      // 이미 배정된 코드는 선택 목록에서 정리
      Array.from(grpSelectedCodes).forEach(c => {
        const it = masterMap.get(c);
        const ig = String(it?.itemGroup || '').trim();
        if (!it || assignedItemCodes.has(c) || (ig && assignedItemGroups.has(ig))) {
          grpSelectedCodes.delete(c);
        }
      });

      const q = (document.getElementById('bp-grp-search')?.value || '').trim().toLowerCase();

      // 폴더별(itemGroup) 미배정 품목 묶기
      const folderMap = new Map();
      masterList.forEach(it => {
        const code = String(it.code || '').trim();
        const ig = String(it.itemGroup || '').trim() || '(미지정)';
        if (assignedItemCodes.has(code)) return;
        if (ig !== '(미지정)' && assignedItemGroups.has(ig)) return;
        const nm = String(it.altName || it.name || code).trim();
        if (q) {
          const hay = `${code} ${nm} ${ig} ${it.group || ''}`.toLowerCase();
          if (!hay.includes(q)) return;
        }
        if (!folderMap.has(ig)) folderMap.set(ig, []);
        folderMap.get(ig).push(it);
      });

      const folders = Array.from(folderMap.entries()).sort((a, b) => {
        if (a[0] === '(미지정)') return 1;
        if (b[0] === '(미지정)') return -1;
        return a[0].localeCompare(b[0], 'ko');
      });

      const availFolderNames = new Set(folders.map(([fn]) => fn));
      Array.from(grpSelectedFolders).forEach(fn => {
        if (!availFolderNames.has(fn)) grpSelectedFolders.delete(fn);
      });

      unassignedEl.innerHTML = folders.length === 0
        ? '<div style="padding:24px; text-align:center; font-size:12px; color:var(--text-secondary);">추가 가능한 미배정 품목이 없습니다.</div>'
        : folders.map(([folderName, items]) => {
            const isExpanded = q ? true : grpExpandedFolders.has(folderName);
            const isFolderChecked = grpSelectedFolders.has(folderName);
            const canQuickGroup = folderName !== '(미지정)';
            const itemsHtml = isExpanded
              ? `<div class="bp-grp-folder-body">${items.map(it => {
                  const code = String(it.code || '').trim();
                  const nm = String(it.altName || it.name || code).trim();
                  const chk = grpSelectedCodes.has(code);
                  return `
                    <label class="bp-grp-folder-item" draggable="true" data-code="${esc(code)}">
                      <input type="checkbox" class="bp-grp-item-chk" data-code="${esc(code)}" ${chk ? 'checked' : ''}>
                      <span style="flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; font-weight:500;">${esc(nm)}</span>
                      <span style="font-size:11px; color:var(--text-secondary); flex-shrink:0;">${esc(code)}</span>
                    </label>
                  `;
                }).join('')}</div>`
              : '';
            return `
              <div class="bp-grp-folder" data-folder="${esc(folderName)}">
                <div class="bp-grp-folder-head" draggable="true" data-folder="${esc(folderName)}">
                  <div class="bp-grp-folder-left">
                    <span class="bp-grp-folder-arrow${isExpanded ? ' is-open' : ''}">${SVG_CHEVRON}</span>
                    <input type="checkbox" class="bp-grp-folder-chk" data-folder="${esc(folderName)}" ${isFolderChecked ? 'checked' : ''} title="그룹 선택 (체크 후 드래그하여 1행으로 묶기)">
                    ${SVG_FOLDER}
                    <span style="font-weight:700; font-size:12.5px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(folderName)}</span>
                    <span style="font-size:11px; color:var(--text-secondary); flex-shrink:0;">(${items.length})</span>
                  </div>
                  ${canQuickGroup ? `<button type="button" class="btn btn-xs btn-outline bp-grp-quick-folder-add" data-folder="${esc(folderName)}" title="이 품목그룹을 1행으로 바로 추가">+ 1행</button>` : ''}
                </div>
                ${itemsHtml}
              </div>
            `;
          }).join('');

      const selCodeCnt = grpSelectedCodes.size;
      const selFolderCnt = grpSelectedFolders.size;
      const cntEl = document.getElementById('bp-grp-sel-count');
      const btnAddItems = document.getElementById('btn-bp-grp-add-selected-items');
      const btnAddBundle = document.getElementById('btn-bp-grp-add-selected-bundle');
      if (cntEl) {
        const parts = [];
        if (selFolderCnt > 0) parts.push(`그룹 ${selFolderCnt}`);
        if (selCodeCnt > 0) parts.push(`품목 ${selCodeCnt}`);
        cntEl.textContent = parts.length > 0 ? `선택: ${parts.join(' · ')} (드래그 가능)` : '선택: 0건';
      }
      if (btnAddItems) btnAddItems.disabled = selCodeCnt === 0;
      if (btnAddBundle) btnAddBundle.disabled = (selCodeCnt === 0 && selFolderCnt === 0);

      const toggleAllBtn = document.getElementById('btn-bp-grp-toggle-all');
      if (toggleAllBtn) {
        const allOpen = folders.length > 0 && folders.every(([fn]) => grpExpandedFolders.has(fn));
        toggleAllBtn.textContent = allOpen ? '모두 접기' : '모두 펼치기';
      }

      if (!grpActiveId && grpDraft.length > 0) grpActiveId = grpDraft[0].id;
      cardsEl.innerHTML = grpDraft.length === 0
        ? '<div style="padding:36px 16px; text-align:center; font-size:12.5px; color:var(--text-secondary);">생성된 그룹 카드가 없습니다.<br>상단에서 그룹명을 입력하고 [+ 그룹 추가]를 눌러 주세요.</div>'
        : grpDraft.map((g, gIdx) => {
            const isActive = g.id === grpActiveId;
            const checkedInCard = (g.entries || []).filter((_, eIdx) => grpSelectedEntries.has(`${gIdx}:${eIdx}`)).length;
            const entriesHtml = (g.entries || []).length === 0
              ? '<div style="padding:10px; text-align:center; font-size:11.5px; color:var(--text-secondary);">이 카드를 선택한 뒤 좌측 폴더에서 품목이나 그룹을 추가하세요.</div>'
              : g.entries.map((en, eIdx) => {
                  const isGrp = en.type === 'itemGroup';
                  const isBundle = en.type === 'bundle';
                  const mItem = (!isGrp && !isBundle) ? masterMap.get(String(en.code || '').trim()) : null;
                  const entryChk = grpSelectedEntries.has(`${gIdx}:${eIdx}`);
                  const badgeCls = isBundle ? 'is-bundle' : (isGrp ? 'is-group' : 'is-item');
                  const badgeTxt = isBundle ? '묶음(1행)' : (isGrp ? '그룹(1행)' : '개별');
                  let labelHtml = '';
                  if (isBundle) {
                    const igCnt = (en.itemGroups || []).length;
                    const cCnt = (en.codes || []).length;
                    const subDesc = [igCnt ? `그룹 ${igCnt}` : '', cCnt ? `품목 ${cCnt}` : ''].filter(Boolean).join('+');
                    labelHtml = `<input type="text" class="form-input form-input-sm bp-grp-bundle-name-input" data-gidx="${gIdx}" data-eidx="${eIdx}" value="${esc(en.name || '')}" style="width:170px; height:24px; font-size:12px; font-weight:600;"> <span style="font-size:11px; color:var(--text-secondary);">(${subDesc})</span>`;
                  } else if (isGrp) {
                    labelHtml = `<span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(en.name)}</span>`;
                  } else {
                    const txt = `${mItem ? String(mItem.altName || mItem.name || en.code).trim() : en.code} (${en.code})`;
                    labelHtml = `<span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(txt)}</span>`;
                  }
                  return `
                    <div class="bp-grp-entry-row">
                      <div style="display:flex; align-items:center; gap:6px; min-width:0; flex:1;">
                        <input type="checkbox" class="bp-grp-entry-chk" data-gidx="${gIdx}" data-eidx="${eIdx}" ${entryChk ? 'checked' : ''} title="여러 항목을 선택해 1행으로 묶을 수 있습니다">
                        <span class="bp-grp-badge ${badgeCls}">${badgeTxt}</span>
                        ${labelHtml}
                      </div>
                      <div style="display:flex; align-items:center; gap:3px; flex-shrink:0;">
                        <button type="button" class="btn btn-xs btn-outline" data-entry-act="up" data-gidx="${gIdx}" data-eidx="${eIdx}" title="위로" ${eIdx === 0 ? 'disabled' : ''}>▲</button>
                        <button type="button" class="btn btn-xs btn-outline" data-entry-act="down" data-gidx="${gIdx}" data-eidx="${eIdx}" title="아래로" ${eIdx === g.entries.length - 1 ? 'disabled' : ''}>▼</button>
                        <button type="button" class="btn btn-xs btn-outline text-danger" data-entry-act="del" data-gidx="${gIdx}" data-eidx="${eIdx}" title="제거">×</button>
                      </div>
                    </div>
                  `;
                }).join('');
            return `
              <div class="bp-grp-card${isActive ? ' is-active' : ''}" data-gid="${esc(g.id)}">
                <div class="bp-grp-card-head">
                  <div style="display:flex; align-items:center; gap:6px; flex:1; min-width:0;">
                    <input type="text" class="form-input form-input-sm bp-grp-name-input" data-gidx="${gIdx}" value="${esc(g.name)}" style="width:170px; font-weight:700;">
                    <span style="font-size:11px; color:var(--text-secondary);">${(g.entries || []).length}건</span>
                    ${isActive ? '<span class="badge" style="background:#2563eb; color:#fff; font-size:10px;">대상</span>' : ''}
                  </div>
                  <div style="display:flex; align-items:center; gap:4px; flex-shrink:0;">
                    ${checkedInCard >= 2 ? `<button type="button" class="btn btn-xs btn-primary" data-grp-act="merge" data-gidx="${gIdx}" title="선택한 항목/그룹을 1행으로 묶기">선택 ${checkedInCard}건 1행 묶기</button>` : ''}
                    <button type="button" class="btn btn-xs btn-outline text-danger" data-grp-act="del" data-gidx="${gIdx}" title="그룹 삭제">삭제</button>
                  </div>
                </div>
                <div class="bp-grp-card-entries">${entriesHtml}</div>
              </div>
            `;
          }).join('');
    };

    const grpModal = document.getElementById('modal-bp-rep-groups');
    const closeGrpModal = () => { if (grpModal) grpModal.style.display = 'none'; };

    document.getElementById('btn-bp-rep-group-config')?.addEventListener('click', () => {
      grpDraft = JSON.parse(JSON.stringify(Array.isArray(repState.customGroups) ? repState.customGroups : []));
      grpActiveId = grpDraft[0]?.id || '';
      grpSelectedCodes.clear();
      grpSelectedFolders.clear();
      grpSelectedEntries.clear();
      const sEl = document.getElementById('bp-grp-search');
      if (sEl) sEl.value = '';
      renderGroupModal();
      if (grpModal) grpModal.style.display = 'flex';
    });

    document.getElementById('btn-close-bp-grp-modal')?.addEventListener('click', closeGrpModal);
    document.getElementById('btn-bp-grp-cancel')?.addEventListener('click', closeGrpModal);
    document.getElementById('bp-grp-search')?.addEventListener('input', renderGroupModal);

    document.getElementById('btn-bp-grp-toggle-all')?.addEventListener('click', () => {
      const folderEls = Array.from(document.querySelectorAll('#bp-grp-unassigned-list .bp-grp-folder'));
      const names = folderEls.map(el => el.dataset.folder).filter(Boolean);
      const allOpen = names.length > 0 && names.every(n => grpExpandedFolders.has(n));
      if (allOpen) grpExpandedFolders.clear();
      else names.forEach(n => grpExpandedFolders.add(n));
      renderGroupModal();
    });

    document.getElementById('btn-bp-grp-clear-sel')?.addEventListener('click', () => {
      grpSelectedCodes.clear();
      grpSelectedFolders.clear();
      renderGroupModal();
    });

    const addNewGroupCard = () => {
      const inp = document.getElementById('bp-grp-new-name');
      const name = (inp?.value || '').trim() || `그룹 ${grpDraft.length + 1}`;
      const newId = `grp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      grpDraft.push({ id: newId, name, entries: [] });
      grpActiveId = newId;
      if (inp) inp.value = '';
      renderGroupModal();
    };
    document.getElementById('btn-bp-grp-add')?.addEventListener('click', addNewGroupCard);
    document.getElementById('bp-grp-new-name')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addNewGroupCard(); }
    });

    const ensureTargetGroup = () => {
      if (grpDraft.length === 0) {
        alert('먼저 우측에서 보고서 그룹 카드를 추가해 주세요.');
        return null;
      }
      const targetGrp = grpDraft.find(g => g.id === grpActiveId) || grpDraft[0];
      grpActiveId = targetGrp.id;
      return targetGrp;
    };

    const addItemsToGroup = (targetGrp, codes) => {
      if (!targetGrp || !Array.isArray(codes) || codes.length === 0) return;
      const existing = new Set((targetGrp.entries || []).filter(en => en.type === 'item').map(en => String(en.code || '').trim()));
      codes.forEach(code => {
        const c = String(code || '').trim();
        if (c && !existing.has(c)) {
          targetGrp.entries.push({ type: 'item', code: c });
          existing.add(c);
        }
        grpSelectedCodes.delete(c);
      });
    };

    const addFoldersToGroup = (targetGrp, folders) => {
      if (!targetGrp || !Array.isArray(folders) || folders.length === 0) return;
      const masterList = getActiveMasterItems();
      const { assignedItemCodes } = getAssignedSets();
      const namedFolders = folders.filter(f => f && f !== '(미지정)');
      const hasUnassigned = folders.includes('(미지정)');

      const looseUnassignedCodes = hasUnassigned
        ? masterList
            .filter(it => !(String(it.itemGroup || '').trim()) && !assignedItemCodes.has(String(it.code || '').trim()))
            .map(it => String(it.code || '').trim())
        : [];

      const removeCoveredLooseItems = (igNames) => {
        const igSet = new Set(igNames);
        const codesInGrps = new Set(
          masterList
            .filter(it => igSet.has(String(it.itemGroup || '').trim()))
            .map(it => String(it.code || '').trim())
        );
        grpDraft.forEach(g => {
          g.entries = (g.entries || []).filter(en => !(en.type === 'item' && codesInGrps.has(String(en.code || '').trim())));
        });
        codesInGrps.forEach(c => grpSelectedCodes.delete(c));
      };

      if (namedFolders.length === 1 && !hasUnassigned) {
        removeCoveredLooseItems(namedFolders);
        targetGrp.entries.push({ type: 'itemGroup', name: namedFolders[0] });
      } else if (namedFolders.length === 0 && hasUnassigned) {
        addItemsToGroup(targetGrp, looseUnassignedCodes);
      } else {
        const defaultName = namedFolders.length > 0
          ? (namedFolders.length === 1 ? `${namedFolders[0]} 묶음` : `${namedFolders[0]} 외 ${namedFolders.length - 1}개 그룹`)
          : '미지정 묶음';
        const bundleName = prompt('선택한 그룹들을 묶을 새로운 그룹명을 입력하세요:', defaultName);
        if (bundleName === null) return false;
        removeCoveredLooseItems(namedFolders);
        looseUnassignedCodes.forEach(c => grpSelectedCodes.delete(c));
        targetGrp.entries.push({
          type: 'bundle',
          name: bundleName.trim() || defaultName,
          itemGroups: namedFolders,
          codes: looseUnassignedCodes
        });
      }
      folders.forEach(f => grpSelectedFolders.delete(f));
      return true;
    };

    const unassignedListEl = document.getElementById('bp-grp-unassigned-list');
    unassignedListEl?.addEventListener('click', (e) => {
      const quickBtn = e.target.closest('.bp-grp-quick-folder-add');
      if (quickBtn) {
        e.stopPropagation();
        const targetGrp = ensureTargetGroup();
        if (!targetGrp) return;
        addFoldersToGroup(targetGrp, [quickBtn.dataset.folder]);
        renderGroupModal();
        return;
      }
      if (e.target.closest('.bp-grp-folder-chk, .bp-grp-item-chk, .bp-grp-folder-item')) return;
      const head = e.target.closest('.bp-grp-folder-head');
      if (head) {
        const folderName = head.closest('.bp-grp-folder')?.dataset.folder;
        if (!folderName) return;
        if (grpExpandedFolders.has(folderName)) grpExpandedFolders.delete(folderName);
        else grpExpandedFolders.add(folderName);
        renderGroupModal();
      }
    });

    unassignedListEl?.addEventListener('change', (e) => {
      const fChk = e.target.closest('.bp-grp-folder-chk');
      if (fChk) {
        const folderName = fChk.dataset.folder;
        if (fChk.checked) grpSelectedFolders.add(folderName);
        else grpSelectedFolders.delete(folderName);
        renderGroupModal();
        return;
      }
      const iChk = e.target.closest('.bp-grp-item-chk');
      if (iChk) {
        const code = iChk.dataset.code;
        if (iChk.checked) grpSelectedCodes.add(code);
        else grpSelectedCodes.delete(code);
        renderGroupModal();
      }
    });

    unassignedListEl?.addEventListener('dragstart', (e) => {
      const itemEl = e.target.closest('.bp-grp-folder-item');
      if (itemEl) {
        const code = itemEl.dataset.code;
        const codes = grpSelectedCodes.has(code) ? Array.from(grpSelectedCodes) : [code];
        currentDragPayload = { kind: 'items', codes };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `items:${codes.length}`);
        }
        return;
      }
      const headEl = e.target.closest('.bp-grp-folder-head');
      if (headEl && !e.target.closest('.bp-grp-quick-folder-add')) {
        const folder = headEl.dataset.folder;
        const folders = grpSelectedFolders.has(folder) ? Array.from(grpSelectedFolders) : [folder];
        currentDragPayload = { kind: 'folders', folders };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `folders:${folders.length}`);
        }
      }
    });

    unassignedListEl?.addEventListener('dragend', () => {
      currentDragPayload = null;
      document.querySelectorAll('#bp-grp-cards-list .bp-grp-card.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
    });

    const cardsListEl = document.getElementById('bp-grp-cards-list');
    cardsListEl?.addEventListener('dragover', (e) => {
      if (!currentDragPayload) return;
      const card = e.target.closest('.bp-grp-card');
      if (!card) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      document.querySelectorAll('#bp-grp-cards-list .bp-grp-card.is-drag-over').forEach(el => {
        if (el !== card) el.classList.remove('is-drag-over');
      });
      card.classList.add('is-drag-over');
    });

    cardsListEl?.addEventListener('dragleave', (e) => {
      const card = e.target.closest('.bp-grp-card');
      if (card && !card.contains(e.relatedTarget)) {
        card.classList.remove('is-drag-over');
      }
    });

    cardsListEl?.addEventListener('drop', (e) => {
      const card = e.target.closest('.bp-grp-card');
      if (!card || !currentDragPayload) return;
      e.preventDefault();
      card.classList.remove('is-drag-over');
      const targetGrp = grpDraft.find(g => g.id === card.dataset.gid);
      if (!targetGrp) return;
      grpActiveId = targetGrp.id;
      const payload = currentDragPayload;
      currentDragPayload = null;

      if (payload.kind === 'items') {
        addItemsToGroup(targetGrp, payload.codes);
      } else if (payload.kind === 'folders') {
        addFoldersToGroup(targetGrp, payload.folders);
      }
      renderGroupModal();
    });

    document.getElementById('btn-bp-grp-add-selected-items')?.addEventListener('click', () => {
      const targetGrp = ensureTargetGroup();
      if (!targetGrp || grpSelectedCodes.size === 0) return;
      addItemsToGroup(targetGrp, Array.from(grpSelectedCodes));
      renderGroupModal();
    });

    document.getElementById('btn-bp-grp-add-selected-bundle')?.addEventListener('click', () => {
      const targetGrp = ensureTargetGroup();
      if (!targetGrp || (grpSelectedCodes.size === 0 && grpSelectedFolders.size === 0)) return;
      if (grpSelectedFolders.size > 0 && grpSelectedCodes.size === 0) {
        addFoldersToGroup(targetGrp, Array.from(grpSelectedFolders));
        renderGroupModal();
        return;
      }
      const folders = Array.from(grpSelectedFolders).filter(f => f !== '(미지정)');
      const codes = Array.from(grpSelectedCodes);
      const defaultName = folders.length > 0
        ? `${folders[0]} 외 묶음`
        : `선택 품목 묶음 (${codes.length})`;
      const bundleName = prompt('1행으로 합산 표시할 묶음 이름을 입력하세요:', defaultName);
      if (bundleName === null) return;
      const masterList = getActiveMasterItems();
      const igSet = new Set(folders);
      const codesInGrps = new Set(masterList.filter(it => igSet.has(String(it.itemGroup || '').trim())).map(it => String(it.code || '').trim()));
      grpDraft.forEach(g => {
        g.entries = (g.entries || []).filter(en => !(en.type === 'item' && (codesInGrps.has(String(en.code || '').trim()) || codes.includes(String(en.code || '').trim()))));
      });
      targetGrp.entries.push({
        type: 'bundle',
        name: bundleName.trim() || defaultName,
        itemGroups: folders,
        codes: codes.filter(c => !codesInGrps.has(c))
      });
      grpSelectedCodes.clear();
      grpSelectedFolders.clear();
      renderGroupModal();
    });

    document.getElementById('bp-grp-cards-list')?.addEventListener('change', (e) => {
      const eChk = e.target.closest('.bp-grp-entry-chk');
      if (eChk) {
        const key = `${eChk.dataset.gidx}:${eChk.dataset.eidx}`;
        if (eChk.checked) grpSelectedEntries.set(key, true);
        else grpSelectedEntries.delete(key);
        renderGroupModal();
      }
    });

    document.getElementById('bp-grp-cards-list')?.addEventListener('click', (e) => {
      const eBtn = e.target.closest('[data-entry-act]');
      if (eBtn) {
        const gIdx = Number(eBtn.dataset.gidx);
        const eIdx = Number(eBtn.dataset.eidx);
        const act = eBtn.dataset.entryAct;
        const arr = grpDraft[gIdx]?.entries;
        if (!arr) return;
        grpSelectedEntries.clear();
        if (act === 'del') arr.splice(eIdx, 1);
        else if (act === 'up' && eIdx > 0) [arr[eIdx - 1], arr[eIdx]] = [arr[eIdx], arr[eIdx - 1]];
        else if (act === 'down' && eIdx < arr.length - 1) [arr[eIdx + 1], arr[eIdx]] = [arr[eIdx], arr[eIdx + 1]];
        renderGroupModal();
        return;
      }
      const gBtn = e.target.closest('[data-grp-act]');
      if (gBtn) {
        const gIdx = Number(gBtn.dataset.gidx);
        const act = gBtn.dataset.grpAct;
        if (act === 'merge') {
          const grp = grpDraft[gIdx];
          if (!grp) return;
          const pickedIdxs = [];
          (grp.entries || []).forEach((_, eIdx) => {
            if (grpSelectedEntries.has(`${gIdx}:${eIdx}`)) pickedIdxs.push(eIdx);
          });
          if (pickedIdxs.length < 2) return;
          const mergedIgs = [];
          const mergedCodes = [];
          const namesForDefault = [];
          pickedIdxs.forEach(idx => {
            const en = grp.entries[idx];
            if (en.type === 'itemGroup') {
              mergedIgs.push(en.name);
              namesForDefault.push(en.name);
            } else if (en.type === 'item') {
              mergedCodes.push(en.code);
            } else if (en.type === 'bundle') {
              (en.itemGroups || []).forEach(x => mergedIgs.push(x));
              (en.codes || []).forEach(x => mergedCodes.push(x));
              namesForDefault.push(en.name);
            }
          });
          const defaultName = namesForDefault.length > 0 ? `${namesForDefault[0]} 통합` : `통합 묶음 (${pickedIdxs.length}건)`;
          const bundleName = prompt('선택한 그룹/항목을 1행으로 합산할 이름을 입력하세요:', defaultName);
          if (bundleName === null) return;
          const firstPos = pickedIdxs[0];
          const pickedSet = new Set(pickedIdxs);
          const remaining = grp.entries.filter((_, idx) => !pickedSet.has(idx));
          remaining.splice(firstPos, 0, {
            type: 'bundle',
            name: bundleName.trim() || defaultName,
            itemGroups: Array.from(new Set(mergedIgs)),
            codes: Array.from(new Set(mergedCodes))
          });
          grp.entries = remaining;
          grpSelectedEntries.clear();
          renderGroupModal();
          return;
        }
        grpSelectedEntries.clear();
        if (act === 'del') {
          grpDraft.splice(gIdx, 1);
          if (!grpDraft.some(g => g.id === grpActiveId)) grpActiveId = grpDraft[0]?.id || '';
        } else if (act === 'up' && gIdx > 0) {
          [grpDraft[gIdx - 1], grpDraft[gIdx]] = [grpDraft[gIdx], grpDraft[gIdx - 1]];
        } else if (act === 'down' && gIdx < grpDraft.length - 1) {
          [grpDraft[gIdx + 1], grpDraft[gIdx]] = [grpDraft[gIdx], grpDraft[gIdx + 1]];
        }
        renderGroupModal();
        return;
      }
      const card = e.target.closest('.bp-grp-card');
      if (card && !e.target.closest('.bp-grp-name-input, .bp-grp-bundle-name-input, .bp-grp-entry-chk')) {
        grpActiveId = card.dataset.gid;
        renderGroupModal();
      }
    });

    document.getElementById('bp-grp-cards-list')?.addEventListener('input', (e) => {
      if (e.target && e.target.classList.contains('bp-grp-name-input')) {
        const gIdx = Number(e.target.dataset.gidx);
        if (grpDraft[gIdx]) grpDraft[gIdx].name = e.target.value;
      } else if (e.target && e.target.classList.contains('bp-grp-bundle-name-input')) {
        const gIdx = Number(e.target.dataset.gidx);
        const eIdx = Number(e.target.dataset.eidx);
        if (grpDraft[gIdx]?.entries?.[eIdx]) grpDraft[gIdx].entries[eIdx].name = e.target.value;
      }
    });

    document.getElementById('btn-bp-grp-reset')?.addEventListener('click', () => {
      if (!confirm('사용자 정의 그룹 설정을 모두 초기화하시겠습니까?')) return;
      grpDraft = [];
      grpActiveId = '';
      grpSelectedCodes.clear();
      grpSelectedEntries.clear();
      renderGroupModal();
    });

    document.getElementById('btn-bp-grp-save')?.addEventListener('click', () => {
      repState.customGroups = grpDraft.map(g => ({
        id: g.id,
        name: (g.name || '').trim() || '그룹',
        entries: Array.isArray(g.entries) ? g.entries : []
      }));
      saveRepPrefs();
      closeGrpModal();
      renderReport();
      if (typeof root.showToast === 'function') root.showToast('월별 집계표 그룹 설정이 적용되었습니다.');
    });

    document.getElementById('btn-bp-rep-export-pptx')?.addEventListener('click', async () => {
      if (typeof root.PptxGenJS !== 'function') {
        alert('PPT 생성 라이브러리(PptxGenJS)가 아직 로드되지 않았습니다. 네트워크 연결을 확인한 후 다시 시도해주세요.');
        return;
      }
      const d = buildAnnualReportData(repState.year);
      const g = computeAnnualGoalDashboardData(d);
      const c = buildKpiMonthlyChartData(repState.year, repState.metric);
      const pptx = new root.PptxGenJS();
      pptx.layout = 'LAYOUT_WIDE';
      pptx.title = `${g.targetYear}년 생산목표 및 월별 계획 KPI`;

      // Slide 1: 생산금액, 수량 + 분기별 비중
      const slide1 = pptx.addSlide();
      slide1.background = { color: 'FFFFFF' };
      slide1.addText(`▸ ${g.shortTargetYear}년 생산금액, 수량`, {
        x: 0.75, y: 0.5, w: 8.0, h: 0.45,
        fontFace: '맑은 고딕', fontSize: 18, bold: true, color: '0F172A'
      });
      slide1.addShape(pptx.ShapeType.line, {
        x: 0.75, y: 1.02, w: 11.82, h: 0,
        line: { color: 'CBD5E1', width: 1.2 }
      });

      const kpiCards = [
        { title: `${g.targetYear} 생산계획 금액`, val: g.amtEokText, sub: `${g.prevYear}년 ${g.prevAmtEokText}`, accent: '1D4ED8', valColor: '0284C7' },
        { title: `${g.targetYear} 생산계획 수량`, val: g.qtyText, sub: `${g.prevYear}년 ${g.prevQtyText}`, accent: '0D9488', valColor: '0D9488' },
        { title: '계획 증가율 (금액, 수량)', val: `${g.amtGrowthText}, ${g.qtyGrowthText}`, sub: `${g.prevYear}년 대비`, accent: '2563EB', valColor: '0284C7' }
      ];
      kpiCards.forEach((card, idx) => {
        const cx = 0.75 + idx * 4.02;
        const cy = 1.3;
        const cw = 3.78;
        const ch = 1.85;
        slide1.addShape(pptx.ShapeType.roundRect, {
          x: cx, y: cy, w: cw, h: ch, rectRadius: 0.1,
          fill: { color: 'FFFFFF' }, line: { color: 'E2E8F0', width: 0.75 },
          shadow: { type: 'outer', blur: 8, offset: 2, angle: 90, color: '94A3B8', opacity: 0.22 }
        });
        slide1.addShape(pptx.ShapeType.roundRect, {
          x: cx, y: cy, w: 0.11, h: ch, rectRadius: 0.08,
          fill: { color: card.accent }, line: { color: card.accent, width: 0 }
        });
        slide1.addText(card.title, {
          x: cx + 0.3, y: cy + 0.24, w: cw - 0.45, h: 0.3,
          fontFace: '맑은 고딕', fontSize: 12.5, bold: true, color: '475569'
        });
        slide1.addText(card.val, {
          x: cx + 0.3, y: cy + 0.68, w: cw - 0.45, h: 0.58,
          fontFace: '맑은 고딕', fontSize: 28, bold: true, color: card.valColor
        });
        slide1.addText(card.sub, {
          x: cx + 0.3, y: cy + 1.34, w: cw - 0.45, h: 0.28,
          fontFace: '맑은 고딕', fontSize: 11, color: '64748B'
        });
      });

      const qCardX = 0.75, qCardY = 3.45, qCardW = 11.82, qCardH = 3.25;
      slide1.addShape(pptx.ShapeType.roundRect, {
        x: qCardX, y: qCardY, w: qCardW, h: qCardH, rectRadius: 0.1,
        fill: { color: 'FFFFFF' }, line: { color: 'E2E8F0', width: 0.75 },
        shadow: { type: 'outer', blur: 8, offset: 2, angle: 90, color: '94A3B8', opacity: 0.22 }
      });
      slide1.addText('분기별 생산 금액, 비중', {
        x: qCardX + 0.35, y: qCardY + 0.28, w: 6.0, h: 0.38,
        fontFace: '맑은 고딕', fontSize: 16, bold: true, color: '0F172A'
      });

      g.quarters.forEach((q, idx) => {
        const bx = qCardX + 0.35 + idx * 2.82;
        const by = qCardY + 0.95;
        const bw = 2.62;
        slide1.addText(q.label, {
          x: bx, y: by, w: bw, h: 0.3,
          fontFace: '맑은 고딕', fontSize: 14, bold: true, color: '1E293B'
        });
        slide1.addShape(pptx.ShapeType.roundRect, {
          x: bx, y: by + 0.42, w: bw, h: 0.44, rectRadius: 0.16,
          fill: { color: 'E2E8F0' }, line: { color: 'E2E8F0', width: 0 }
        });
        if (q.barPct > 0) {
          slide1.addShape(pptx.ShapeType.roundRect, {
            x: bx, y: by + 0.42, w: Math.max(0.28, (bw * q.barPct) / 100), h: 0.44, rectRadius: 0.16,
            fill: { color: '0284C7' }, line: { color: '0284C7', width: 0 }
          });
        }
        slide1.addText(`${q.baek.toLocaleString('ko-KR')}백, ${q.pct.toFixed(1)}%`, {
          x: bx, y: by + 1.0, w: bw, h: 0.3, align: 'center',
          fontFace: '맑은 고딕', fontSize: 12, color: '475569'
        });
      });

      slide1.addText(g.prevFoot, {
        x: qCardX + 0.35, y: qCardY + 2.68, w: qCardW - 0.7, h: 0.3,
        fontFace: '맑은 고딕', fontSize: 10.5, color: '64748B'
      });

      // Slide 2: 월별 생산 사업계획 대비 실적 막대그래프 + 표
      const slide2 = pptx.addSlide();
      slide2.background = { color: 'FFFFFF' };
      const boxX = 0.65, boxY = 0.55, boxW = 12.02, boxH = 6.35;
      slide2.addShape(pptx.ShapeType.rect, {
        x: boxX, y: boxY, w: boxW, h: boxH,
        fill: { color: 'F8FAFC' }, line: { color: '93C5FD', width: 1.2 }
      });
      slide2.addText(`단위: ${c.unitText}`, {
        x: boxX + 0.35, y: boxY + 0.32, w: 1.8, h: 0.3,
        fontFace: '맑은 고딕', fontSize: 11, color: '475569'
      });
      slide2.addText(`${c.year}년 월별 생산 사업계획 (${c.titleType})`, {
        x: boxX + 2.2, y: boxY + 0.22, w: 7.6, h: 0.44, align: 'center',
        fontFace: '맑은 고딕', fontSize: 18, bold: true, color: '0F172A'
      });

      const plotX = boxX + 1.15, plotY = boxY + 0.9, plotW = 10.45, plotH = 3.55;
      slide2.addShape(pptx.ShapeType.line, {
        x: plotX, y: plotY, w: 0, h: plotH,
        line: { color: '94A3B8', width: 1 }
      });
      slide2.addShape(pptx.ShapeType.line, {
        x: plotX, y: plotY + plotH, w: plotW, h: 0,
        line: { color: '94A3B8', width: 1 }
      });
      c.ticks.forEach(t => {
        const ty = c.yMax > 0 ? (plotY + plotH - (t / c.yMax) * plotH) : (plotY + plotH);
        if (t > 0) {
          slide2.addShape(pptx.ShapeType.line, {
            x: plotX, y: ty, w: plotW, h: 0,
            line: { color: 'E2E8F0', width: 0.5 }
          });
        }
        slide2.addText(t.toLocaleString('ko-KR'), {
          x: boxX + 0.15, y: ty - 0.14, w: 0.9, h: 0.26, align: 'right',
          fontFace: '맑은 고딕', fontSize: 9.5, color: '475569'
        });
      });

      const cats = [...c.months, { label: '총계', planVal: c.planTotal, actualVal: c.actualTotal, isTotal: true }];
      const slotW = plotW / cats.length;
      const barW = 0.22;
      cats.forEach((item, idx) => {
        const cx = plotX + slotW * (idx + 0.5);
        const pH = item.isTotal
          ? (item.planVal > 0 ? plotH - 0.08 : 0)
          : (c.yMax > 0 ? Math.min(plotH, (item.planVal / c.yMax) * plotH) : 0);
        const aH = item.isTotal
          ? (item.actualVal > 0 ? plotH - 0.08 : 0)
          : (c.yMax > 0 ? Math.min(plotH, (item.actualVal / c.yMax) * plotH) : 0);
        if (pH > 0) {
          slide2.addShape(pptx.ShapeType.rect, {
            x: cx - barW - 0.02, y: plotY + plotH - pH, w: barW, h: pH,
            fill: { color: 'CBD5E1' }, line: { color: 'CBD5E1', width: 0 }
          });
        }
        if (aH > 0) {
          const actHex = item.isPlannedFuture ? '1E40AF' : 'B91C1C';
          slide2.addShape(pptx.ShapeType.rect, {
            x: cx + 0.02, y: plotY + plotH - aH, w: barW, h: aH,
            fill: { color: actHex }, line: { color: actHex, width: 0 }
          });
        }
      });

      const tblColW = [0.95, ...cats.map(() => plotW / cats.length)];
      const headerRow = [
        { text: '', options: { fill: { color: 'F8FAFC' } } },
        ...cats.map(item => ({ text: item.label, options: { bold: true, align: 'center', fontSize: 9.5, color: '0F172A', fill: { color: 'F8FAFC' } } }))
      ];
      const planRow = [
        { text: '■ 사업계획', options: { bold: true, align: 'left', fontSize: 9, color: '334155', fill: { color: 'F8FAFC' } } },
        ...cats.map(item => ({ text: item.planVal.toLocaleString('ko-KR'), options: { align: 'center', fontSize: 9, color: '1E293B', fill: { color: 'F8FAFC' } } }))
      ];
      const actRow = [
        { text: '■ 실적/운영', options: { bold: true, align: 'left', fontSize: 9, color: '991B1B', fill: { color: 'F8FAFC' } } },
        ...cats.map(item => ({ text: item.actualVal.toLocaleString('ko-KR'), options: { align: 'center', fontSize: 9, color: '1E293B', fill: { color: 'F8FAFC' } } }))
      ];
      slide2.addTable([headerRow, planRow, actRow], {
        x: plotX - 0.95, y: plotY + plotH + 0.06, w: 0.95 + plotW, colW: tblColW,
        rowH: [0.32, 0.34, 0.34], fontFace: '맑은 고딕',
        border: { type: 'solid', pt: 0.5, color: 'CBD5E1' }
      });

      await pptx.writeFile({ fileName: `생산목표_KPI_${c.year}년_${c.titleType}.pptx` });
    });

    document.getElementById('btn-bp-rep-export-xlsx')?.addEventListener('click', () => {
      const tbl = document.querySelector('#bp-rep-content table');
      const tabNames = { annual: '연간총괄', monthly: '월별집계표', variance: '물량변동표' };
      const label = tabNames[repState.tab] || '경영보고자료';
      exportHtmlTableToExcel(tbl, `사업계획_${label}_${repState.year}년.xlsx`, label);
    });
  }

  function initWorkforceEvents() {
    if (wfState.initialized) return;
    wfState.initialized = true;
    loadWfOverrides();

    document.getElementById('bp-wf-year-select')?.addEventListener('change', (e) => {
      wfState.year = e.target.value;
      renderWorkforce();
    });
    document.getElementById('bp-wf-version-select')?.addEventListener('change', (e) => {
      wfState.version = e.target.value === 'h2' ? 'h2' : 'h1';
      renderWorkforce();
    });
    document.getElementById('bp-wf-daily-hours')?.addEventListener('change', (e) => {
      const v = parseFloat(e.target.value);
      wfState.dailyHours = v > 0 ? v : 8;
      renderWorkforce();
    });

    const contentEl = document.getElementById('bp-wf-content');
    const dailyHoursEl = document.getElementById('bp-wf-daily-hours');
    const bindSelectAll = (el) => {
      if (!el) return;
      el.addEventListener('focusin', (e) => {
        if (e.target.matches('.bp-wf-inp, .bp-wf-note-inp, #bp-wf-daily-hours')) {
          e.target.select();
          e.target._justFocused = true;
        }
      });
      el.addEventListener('mouseup', (e) => {
        if (e.target.matches('.bp-wf-inp, .bp-wf-note-inp, #bp-wf-daily-hours') && e.target._justFocused) {
          e.preventDefault();
          e.target._justFocused = false;
        }
      });
    };
    bindSelectAll(contentEl);
    bindSelectAll(dailyHoursEl);

    contentEl?.addEventListener('change', (e) => {
      const inp = e.target.closest('.bp-wf-inp');
      const ovKey = `${wfState.year}_${wfState.version}`;
      if (inp) {
        const { wfLine, wfM, wfF } = inp.dataset;
        const cleaned = String(inp.value || '').replace(/[^0-9.]/g, '');
        let numVal = parseFloat(cleaned);
        if (!Number.isFinite(numVal) || numVal < 0) numVal = 0;
        if (wfF === 'days') numVal = Math.min(31, Math.round(numVal));
        if (!wfState.overrides[ovKey]) wfState.overrides[ovKey] = { lines: {}, notes: {} };
        if (!wfState.overrides[ovKey].lines[wfLine]) wfState.overrides[ovKey].lines[wfLine] = {};
        if (!wfState.overrides[ovKey].lines[wfLine][wfM]) wfState.overrides[ovKey].lines[wfLine][wfM] = {};
        wfState.overrides[ovKey].lines[wfLine][wfM][wfF] = numVal;
        saveWfOverrides();
        renderWorkforce();
        return;
      }
      const noteInp = e.target.closest('.bp-wf-note-inp');
      if (noteInp) {
        const mIdx = noteInp.dataset.wfNoteM;
        if (!wfState.overrides[ovKey]) wfState.overrides[ovKey] = { lines: {}, notes: {} };
        wfState.overrides[ovKey].notes[mIdx] = noteInp.value;
        saveWfOverrides();
      }
    });

    document.getElementById('btn-bp-wf-reset-defaults')?.addEventListener('click', () => {
      const ovKey = `${wfState.year}_${wfState.version}`;
      delete wfState.overrides[ovKey];
      saveWfOverrides();
      renderWorkforce();
      if (typeof root.showToast === 'function') root.showToast('근무일 및 작업자 인원 기준값을 초기화했습니다.');
    });

    document.getElementById('btn-bp-wf-export-xlsx')?.addEventListener('click', () => {
      const tbls = Array.from(document.querySelectorAll('#bp-wf-content table'));
      exportHtmlTableToExcel(tbls, `사업계획_공수인원집계_${wfState.year}년.xlsx`, '공수인원집계');
    });

    document.getElementById('btn-bp-wf-save')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-bp-wf-save');
      if (btn) btn.disabled = true;
      try {
        await saveWfOverridesToDb();
      } finally {
        if (btn) btn.disabled = false;
      }
    });
  }

  root.BizPlanReportsModule = {
    renderReport,
    renderWorkforce
  };
})(window);
