/**
 * 대시보드 v2 모듈
 * 1) 현장 이슈: 6개 화면별 이상 요약 타일 + 아래로 모핑 확장되는 상세 현황 & 미니 그래픽
 * 2) 생산계획 KPI: 전체 통합 요약(기본) + 5개 화면(사업계획·생산계획·수신기·SMT·코팅) 품목별 고밀도 차트
 */
(function () {
  'use strict';

  const LS_ISSUE_SCREEN = 'pms_dash_issue_screen_v2';
  const LS_KPI_SCOPE = 'pms_dash_kpi_scope_v2';
  const LS_WEEK_SCOPE = 'pms_dash_week_scope_v2';

  let activePipelineStage = 'ALL'; // 'ALL' | 'plan' | 'smt' | 'insp' | 'daily' | 'quality'
  let activePlanSubChip = 'ALL'; // 'ALL' | 'unreg' | 'changed'
  let activeWeekScope = loadLs(LS_WEEK_SCOPE, 'both'); // 'both' | 'this' | 'next'
  let activeIssueSearch = '';
  let drawerState = { type: '', key: '', filter: 'ALL' }; // type: '' | 'line' | 'erp'
  let activeIssueScreen = loadLs(LS_ISSUE_SCREEN, 'plan');
  let activeKpiScope = loadLs(LS_KPI_SCOPE, 'overview'); // 'overview' | 'biz' | 'plan' | 'receiver' | 'smt' | 'coating'
  let activeKpiPeriod = 'month'; // 'month' | 'quarter' | 'week'
  let activeBizTeam = 'ALL'; // 'ALL' | 'sales' | 'marketing' | 'construct' | 'special' | 'vina'
  let activeKpiItemKey = 'ALL';
  let activeKpiItemSearch = '';
  let chartInstances = {};
  let kpiDataCache = { key: '', ts: 0, value: null };
  let issuesDataCache = { key: '', ts: 0, value: null };
  let activeKpiChartUpdater = null;
  let lastPerItemMeta = { title: '', footer: '' };
  const CACHE_TTL_MS = 15000;

  function invalidateDashV2Cache() {
    kpiDataCache.key = '';
    kpiDataCache.value = null;
    issuesDataCache.key = '';
    issuesDataCache.value = null;
    const kh = document.getElementById('dash-view-kpi');
    if (kh) delete kh.dataset.dv2RenderSig;
  }

  function loadLs(k, def) {
    try { return localStorage.getItem(k) || def; } catch (e) { return def; }
  }
  function saveLs(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }

  function esc(v) {
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(n) {
    return Math.round(Number(n) || 0).toLocaleString('ko-KR');
  }
  function isDark() {
    return document.documentElement.classList.contains('dark-mode');
  }

  function runMorphTransition(fn) {
    fn();
  }

  function destroyCharts(prefix) {
    Object.keys(chartInstances).forEach(k => {
      if (!prefix || k.startsWith(prefix)) {
        try { chartInstances[k].destroy(); } catch (e) {}
        delete chartInstances[k];
      }
    });
  }

  function makeGrad(ctx, cTop, cBottom) {
    const g = ctx.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, cTop);
    g.addColorStop(1, cBottom);
    return g;
  }

  const dv2TopLabelPlugin = {
    id: 'dv2TopLabel',
    afterDatasetsDraw(chart) {
      if (chart.config.type !== 'bar') return;
      const { ctx, data } = chart;
      const dsTotals = data.datasets.map(ds =>
        (ds.data || []).reduce((a, v) => a + (Number(v) || 0), 0)
      );
      ctx.save();
      ctx.font = '600 10px Pretendard, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = isDark() ? '#cbd5e1' : '#475569';
      data.datasets.forEach((ds, dsIdx) => {
        if (ds.type === 'line' || ds.skipTopLabel) return;
        const meta = chart.getDatasetMeta(dsIdx);
        if (!meta || meta.hidden) return;
        const ttl = dsTotals[dsIdx] || 0;
        if (ttl <= 0) return;
        meta.data.forEach((bar, i) => {
          const val = Number(ds.data[i]) || 0;
          if (val <= 0) return;
          const pct = ((val / ttl) * 100).toFixed(1);
          if (Number(pct) < 1) return;
          ctx.fillText(`${pct}%`, bar.x, bar.y - 3);
        });
      });
      ctx.restore();
    }
  };

  function makeChart(key, canvasId, config) {
    const el = document.getElementById(canvasId);
    if (!el || typeof Chart === 'undefined') return null;
    const ctx = el.getContext('2d');
    const dark = isDark();
    const gridColor = dark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(148, 163, 184, 0.2)';
    const tickColor = dark ? '#94a3b8' : '#64748b';
    const legendColor = dark ? '#cbd5e1' : '#334155';

    // 그라데이션 & 곡선 포인트 자동 스타일링
    const palette = [
      ['rgba(59, 130, 246, 0.92)', 'rgba(37, 99, 235, 0.28)'],
      ['rgba(139, 92, 246, 0.88)', 'rgba(109, 40, 217, 0.25)'],
      ['rgba(16, 185, 129, 0.88)', 'rgba(5, 150, 105, 0.25)'],
      ['rgba(6, 182, 212, 0.88)', 'rgba(8, 145, 178, 0.25)'],
      ['rgba(245, 158, 11, 0.88)', 'rgba(217, 119, 6, 0.25)']
    ];
    if (config.data && Array.isArray(config.data.datasets)) {
      config.data.datasets.forEach((ds, idx) => {
        const isLine = ds.type === 'line' || config.type === 'line';
        if (isLine) {
          ds.tension = ds.tension ?? 0.36;
          ds.borderWidth = ds.borderWidth ?? 2.4;
          ds.pointRadius = ds.pointRadius ?? 3.5;
          ds.pointHoverRadius = ds.pointHoverRadius ?? 6;
          ds.pointBackgroundColor = ds.borderColor || '#10b981';
          ds.pointBorderColor = dark ? '#0f172a' : '#ffffff';
          ds.pointBorderWidth = 1.8;
        } else if (config.type === 'bar' && typeof ds.backgroundColor === 'string' && !ds.backgroundColor.startsWith('#')) {
          if (!ds.keepBg) {
            const [c1, c2] = palette[idx % palette.length];
            ds.backgroundColor = makeGrad(ctx, c1, c2);
          }
          ds.borderRadius = ds.borderRadius ?? 6;
          ds.borderSkipped = false;
        }
      });
    }

    config.options = config.options || {};
    config.options.responsive = true;
    config.options.maintainAspectRatio = false;
    config.options.animation = { duration: 140 };
    config.options.interaction = config.options.interaction || { mode: 'index', intersect: false };
    config.options.plugins = config.options.plugins || {};
    config.options.plugins.tooltip = {
      backgroundColor: 'rgba(15, 23, 42, 0.92)',
      titleColor: '#f8fafc',
      bodyColor: '#e2e8f0',
      borderColor: 'rgba(148, 163, 184, 0.25)',
      borderWidth: 1,
      padding: 10,
      cornerRadius: 8,
      ...(config.options.plugins.tooltip || {})
    };
    if (config.options.plugins.legend !== false) {
      config.options.plugins.legend = {
        position: 'top',
        align: 'end',
        ...(config.options.plugins.legend || {}),
        labels: { color: legendColor, usePointStyle: true, pointStyle: 'circle', boxWidth: 8, padding: 14, font: { size: 11 }, ...((config.options.plugins.legend || {}).labels || {}) }
      };
    }
    if (config.options.scales) {
      Object.values(config.options.scales).forEach(sc => {
        if (!sc) return;
        sc.grid = { color: gridColor, ...(sc.grid || {}) };
        sc.ticks = { color: tickColor, font: { size: 10.5 }, ...(sc.ticks || {}) };
      });
    }
    if (config.type === 'bar' && !(config.options.indexAxis === 'y')) {
      config.options.layout = { padding: { top: 18 }, ...(config.options.layout || {}) };
      config.plugins = [...(config.plugins || []), dv2TopLabelPlugin];
    }
    const existing = chartInstances[key];
    if (existing && existing.canvas === el && existing.config && existing.config.type === config.type) {
      existing.data.labels = config.data.labels;
      existing.data.datasets = config.data.datasets;
      existing.options = config.options;
      existing.update();
      return existing;
    }
    if (existing) {
      try { existing.destroy(); } catch (e) {}
    }
    chartInstances[key] = new Chart(ctx, config);
    return chartInstances[key];
  }

  function getBridge() {
    return window.DashBridge || null;
  }

  function getLineFilterIssues() {
    const b = getBridge();
    const st = b ? b.getState() : {};
    return st.dashboardIssueLine || 'ALL';
  }

  function getLineFilterKpi() {
    const b = getBridge();
    const st = b ? b.getState() : {};
    return st.dashboardKpiLine || 'ALL';
  }

  function addBusinessDaysDiff(fromStr, toStr) {
    if (!fromStr || !toStr) return 999;
    const d1 = new Date(`${fromStr}T00:00:00`);
    const d2 = new Date(`${toStr}T00:00:00`);
    if (isNaN(d1) || isNaN(d2)) return 999;
    return Math.round((d2 - d1) / 86400000);
  }

  function parseYmdDate(str) {
    if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function fmtYmdDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function getThisAndNextWeekRanges(todayStr) {
    const base = parseYmdDate(todayStr) || new Date();
    const dow = base.getDay();
    const offsetMon = dow === 0 ? -6 : (1 - dow);
    const thisMon = new Date(base.getFullYear(), base.getMonth(), base.getDate() + offsetMon);
    const dayNames = ['일', '월', '화', '수', '목', '금', '토'];
    const buildWeek = (monDate, key, label) => {
      const days = [];
      for (let i = 0; i < 7; i++) {
        const dt = new Date(monDate.getFullYear(), monDate.getMonth(), monDate.getDate() + i);
        const ymd = fmtYmdDate(dt);
        days.push({
          ymd,
          ym: ymd.slice(0, 7),
          dayNum: dt.getDate(),
          label: `${dt.getMonth() + 1}/${dt.getDate()}(${dayNames[dt.getDay()]})`
        });
      }
      return {
        key,
        label,
        startStr: days[0].ymd,
        endStr: days[6].ymd,
        shortRange: `${days[0].ymd.slice(5).replace('-', '/')}~${days[6].ymd.slice(5).replace('-', '/')}`,
        days
      };
    };
    const nextMon = new Date(thisMon.getFullYear(), thisMon.getMonth(), thisMon.getDate() + 7);
    return {
      thisWeek: buildWeek(thisMon, 'this', '이번주'),
      nextWeek: buildWeek(nextMon, 'next', '차주')
    };
  }

  function getPlanWeekRangeYmd(weekObj) {
    if (!weekObj || !weekObj.endDate) return null;
    const fri = parseYmdDate(weekObj.endDate);
    if (!fri) return null;
    const mon = new Date(fri.getFullYear(), fri.getMonth(), fri.getDate() - 4);
    const sun = new Date(fri.getFullYear(), fri.getMonth(), fri.getDate() + 2);
    return { startStr: fmtYmdDate(mon), endStr: fmtYmdDate(sun) };
  }

  function collectErpUploadStatus(state, todayStr) {
    const b = getBridge();
    let meta = (state && state.erpUploadMeta && typeof state.erpUploadMeta === 'object') ? state.erpUploadMeta : null;
    if (!meta || Object.keys(meta).length === 0) {
      try {
        const raw = localStorage.getItem('pms_erp_upload_meta_v1');
        meta = raw ? JSON.parse(raw) : {};
      } catch (e) {
        meta = {};
      }
    }

    const { thisWeek } = getThisAndNextWeekRanges(todayStr);
    const maxYmd = (arr, pickFn) => {
      let best = '';
      (arr || []).forEach(it => {
        const v = String(pickFn(it) || '').trim().slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(v) && v > best) best = v;
      });
      return best;
    };

    const normFmt = (v) => String(v || '').trim().toUpperCase();
    const normMfg = (fromVal, toVal) => {
      const f = String(fromVal || '').trim();
      const t = String(toVal || '').trim();
      if (!f) return '';
      if (!t || f === t) return f;
      return `${f} - ${t}`;
    };

    // 1) 검사신청목록(KFI) 대사 (올해 기준, 미신청 제외, 신청된 건만 비교)
    const activeYear = String(todayStr || '').slice(0, 4) || String(new Date().getFullYear());
    const extractYear4 = (s) => {
      const m = String(s || '').match(/(20\d{2})/);
      return m ? m[1] : '';
    };
    const kfiMismatches = [];
    const kfiRecords = Array.isArray(state.kfiRecords) ? state.kfiRecords : [];
    const certRows = Array.isArray(state.certSavedRows) ? state.certSavedRows : [];
    const completedMap = b && b.aggregateCompletedByCertRow ? b.aggregateCompletedByCertRow() : {};
    const appliedStatuses = new Set(['검정신청', '품검요청', '실적완료', '일정완료', '부적합']);
    const certAppliedMap = new Map();
    certRows.forEach(r => {
      if (!r) return;
      const rYear = String(r.sourceYear || extractYear4(r.inspectDate) || extractYear4(r.weekDate) || extractYear4(r.writeDate) || '').trim();
      if (rYear && rYear !== activeYear) return;
      const eff = b && b.getEffectiveCertRowStatus ? b.getEffectiveCertRowStatus(r, completedMap) : (r.status || '');
      if (!appliedStatuses.has(eff)) return;
      const fNo = normFmt(r.formatNo);
      const mRange = normMfg(r.from, r.to);
      if (!fNo || !mRange) return;
      const key = `${fNo}_${mRange}`;
      certAppliedMap.set(key, { r, eff, qty: Number(r.qty) || 0, passNo: String(r.passNo || '').trim() });
    });

    const kfiMap = new Map();
    kfiRecords.forEach(k => {
      if (!k) return;
      const kYear = extractYear4(k.inspectDate || k.applyDate || k.receiptDate);
      if (kYear && kYear !== activeYear) return;
      const fNo = normFmt(k.formatNo);
      const mRange = String(k.mfgRange || '').replace(/\s+/g, ' ').trim();
      if (!fNo || !mRange) return;
      const key = `${fNo}_${mRange}`;
      kfiMap.set(key, k);
    });

    certAppliedMap.forEach((cInfo, key) => {
      const k = kfiMap.get(key);
      if (!k) {
        kfiMismatches.push({
          item: `${cInfo.r.name || cInfo.r.code || '-'}`,
          sub: key,
          pmsVal: `신청(${cInfo.eff}) · ${fmt(cInfo.qty)}EA`,
          erpVal: 'KFI 엑셀 없음',
          reason: '검정현황 신청됨 → KFI 엑셀 누락'
        });
      } else {
        const kQty = Number(k.qty) || 0;
        const kPass = String(k.passNo || '').trim();
        if (kQty > 0 && cInfo.qty > 0 && kQty !== cInfo.qty) {
          kfiMismatches.push({
            item: `${cInfo.r.name || k.kfiItemName || '-'}`,
            sub: key,
            pmsVal: `${fmt(cInfo.qty)}EA`,
            erpVal: `${fmt(kQty)}EA`,
            reason: '수량 불일치'
          });
        } else if (kPass && cInfo.passNo && kPass !== cInfo.passNo) {
          kfiMismatches.push({
            item: `${cInfo.r.name || k.kfiItemName || '-'}`,
            sub: key,
            pmsVal: cInfo.passNo,
            erpVal: kPass,
            reason: '합격표시번호 불일치'
          });
        }
      }
    });
    kfiMap.forEach((k, key) => {
      if (!certAppliedMap.has(key)) {
        kfiMismatches.push({
          item: k.kfiItemName || '-',
          sub: key,
          pmsVal: '검정현황 신청 없음',
          erpVal: `${fmt(k.qty)}EA (${k.kfiStatus || '접수'})`,
          reason: 'KFI 엑셀 있음 → 검정현황 미등록/미신청'
        });
      }
    });

    // 2) 출하관리대장 대사 (올해 생산완료 로트 기준, 출하 데이터가 실제로 올라왔을 때만 대사)
    const shipMismatches = [];
    let shipLatest = '';
    let prodLatest = '';
    const shipLotMap = new Map();
    try {
      const rawLs = localStorage.getItem('pms_lot_shipment_ledger_v2') || localStorage.getItem('pms_lot_shipment_ledger_v1');
      if (rawLs) {
        const parsed = JSON.parse(rawLs);
        if (Array.isArray(parsed?.ship)) {
          shipLatest = maxYmd(parsed.ship, r => (Array.isArray(r) ? r[1] : (r?.shipDate || r?.date)));
          parsed.ship.forEach(r => {
            const lot = String(Array.isArray(r) ? (r[9] || '') : (r?.lot || '')).trim().toUpperCase();
            const qty = Number(Array.isArray(r) ? r[8] : r?.qty) || 0;
            const name = String(Array.isArray(r) ? (r[3] || r[2] || '') : (r?.name || r?.code || '')).trim();
            if (!lot) return;
            const prev = shipLotMap.get(lot) || { qty: 0, name };
            prev.qty += qty;
            if (!prev.name && name) prev.name = name;
            shipLotMap.set(lot, prev);
          });
        }
        if (Array.isArray(parsed?.prod)) {
          prodLatest = maxYmd(parsed.prod, r => (Array.isArray(r) ? r[1] : (r?.prodDate || r?.date)));
        }
      }
    } catch (e) { /* ignore */ }

    const certLotMap = new Map();
    if (shipLotMap.size > 0) {
      certRows.forEach(r => {
        if (!r) return;
        const rYear = String(r.sourceYear || extractYear4(r.inspectDate) || extractYear4(r.weekDate) || extractYear4(r.writeDate) || '').trim();
        if (rYear && rYear !== activeYear) return;
        const eff = b && b.getEffectiveCertRowStatus ? b.getEffectiveCertRowStatus(r, completedMap) : (r.status || '');
        if (eff !== '실적완료' && eff !== '일정완료') return;
        const lot = String(r.lotNo || '').trim().toUpperCase();
        if (!lot) return;
        const qty = Math.max(Number(completedMap[r.id]) || 0, Number(r.qty) || 0);
        const prev = certLotMap.get(lot) || { qty: 0, name: r.name || r.code || '-' };
        prev.qty += qty;
        certLotMap.set(lot, prev);
      });

      certLotMap.forEach((cInfo, lot) => {
        const sInfo = shipLotMap.get(lot);
        if (!sInfo) {
          shipMismatches.push({
            item: cInfo.name,
            sub: `로트 ${lot}`,
            pmsVal: `검정완료 ${fmt(cInfo.qty)}EA`,
            erpVal: '출하내역 없음',
            reason: '검정완료 로트 → 출하관리 누락'
          });
        } else if (cInfo.qty !== sInfo.qty) {
          shipMismatches.push({
            item: cInfo.name,
            sub: `로트 ${lot}`,
            pmsVal: `검정 ${fmt(cInfo.qty)}EA`,
            erpVal: `출하 ${fmt(sInfo.qty)}EA`,
            reason: `수량 불일치 (차이 ${fmt(cInfo.qty - sInfo.qty)}EA)`
          });
        }
      });
      shipLotMap.forEach((sInfo, lot) => {
        if (!certLotMap.has(lot)) {
          shipMismatches.push({
            item: sInfo.name || '-',
            sub: `로트 ${lot}`,
            pmsVal: '검정완료 로트 없음',
            erpVal: `출하 ${fmt(sInfo.qty)}EA`,
            reason: '출하관리 있음 → 검정완료 로트 누락'
          });
        }
      });
    }

    // 3) 생산계획(예정물량 / 기간별재고) 주차 및 업로드 주기 체크
    const pd = state.planData || (b ? b.getDefaultPlanData() : { weeks: [], rowsByCode: {} });
    let maxForecastWeek = '';
    let maxWeeklyActualWeek = '';
    (pd.weeks || []).forEach(w => {
      let hasF = false;
      let hasA = false;
      Object.values(pd.rowsByCode || {}).forEach(rowObj => {
        const wd = rowObj?.weeks?.[w.id];
        if (!wd) return;
        if (!hasF && Number(wd.forecast) > 0) hasF = true;
        if (!hasA && Number(wd.actual) > 0) hasA = true;
      });
      if (hasF) maxForecastWeek = w.id;
      if (hasA) maxWeeklyActualWeek = w.id;
    });

    const todayDt = parseYmdDate(todayStr) || new Date();
    const dow = todayDt.getDay(); // 0=일..5=금,6=토
    const thisMonDt = parseYmdDate(thisWeek.startStr);
    const thisFriStr = thisMonDt ? fmtYmdDate(new Date(thisMonDt.getFullYear(), thisMonDt.getMonth(), thisMonDt.getDate() + 4)) : '';
    const lastFriStr = thisMonDt ? fmtYmdDate(new Date(thisMonDt.getFullYear(), thisMonDt.getMonth(), thisMonDt.getDate() - 3)) : '';

    const forecastUpYmd = (meta.forecast?.uploadedAt || '').slice(0, 10);
    const forecastMissingThisWeek = !forecastUpYmd || forecastUpYmd < thisWeek.startStr;

    const weeklyUpYmd = (meta.weekly?.uploadedAt || '').slice(0, 10);
    const needFriStr = (dow === 5 || dow === 6 || dow === 0) ? thisFriStr : lastFriStr;
    const weeklyMissingFriday = !weeklyUpYmd || (needFriStr && weeklyUpYmd < needFriStr);

    // 4) 부적합관리대장(제조오더 / 소요자재) 미매칭·누락 체크
    const ncrOrderMismatches = [];
    const ncrMatMismatches = [];
    try {
      const ncrOrders = JSON.parse(localStorage.getItem('pms_ncr_erp_orders_v1') || '{}') || {};
      const ncrMats = JSON.parse(localStorage.getItem('pms_ncr_erp_mats_v1') || '[]') || [];
      const ncrRows = JSON.parse(localStorage.getItem('pms_ncr_ledger_rows_v1') || '[]') || [];
      const ncrBoms = JSON.parse(localStorage.getItem('pms_ncr_pba_boms_v1') || '[]') || [];

      const bomPbaSet = new Set();
      ncrBoms.forEach(bm => {
        (bm?.pbas || []).forEach(p => { if (p?.code) bomPbaSet.add(String(p.code).trim().toUpperCase()); });
      });

      const seenMissingOrder = new Set();
      ncrMats.forEach(mat => {
        if (!mat || !mat.o) return;
        if (!ncrOrders[mat.o] && !seenMissingOrder.has(mat.o)) {
          seenMissingOrder.add(mat.o);
          ncrOrderMismatches.push({
            item: mat.c || '-',
            sub: `오더 ${mat.o}`,
            pmsVal: '제조오더 없음',
            erpVal: `소요자재 ${fmt(mat.q)}EA`,
            reason: '소요자재 오더번호가 제조오더 목록에 없음'
          });
        }
      });

      ncrRows.forEach(row => {
        if (!row) return;
        const pc = String(row.pbaCode || '').trim().toUpperCase();
        if (!pc) {
          ncrMatMismatches.push({
            item: row.name || row.code || '-',
            sub: row.actualDate || row.yearMonth || '-',
            pmsVal: 'PBA코드 누락',
            erpVal: row.defectName || '-',
            reason: '부적합 행에 PBA코드가 누락됨'
          });
        } else if (bomPbaSet.size > 0 && !bomPbaSet.has(pc)) {
          ncrMatMismatches.push({
            item: row.name || row.code || '-',
            sub: `PBA ${pc}`,
            pmsVal: 'BOM 미매칭',
            erpVal: row.defectName || '-',
            reason: 'PBA BOM에 등록되지 않은 코드'
          });
        }
      });
    } catch (e) { /* ignore */ }

    const defs = [
      {
        key: 'kfi', label: '검사신청목록', tab: 'tab-certification',
        mismatches: kfiMismatches,
        covText: certAppliedMap.size > 0 ? `신청 ${certAppliedMap.size}건 대사` : '신청 건 없음',
        statusBadge: kfiMismatches.length > 0 ? `불일치 ${kfiMismatches.length}건` : (meta.kfi?.uploadedAt ? '일치 ✓' : '미등록'),
        forceTone: kfiMismatches.length > 0 ? 'is-urgent' : (meta.kfi?.uploadedAt ? 'is-ok' : 'is-none')
      },
      {
        key: 'shipment', label: '출하관리대장', tab: 'tab-lot-shipment',
        mismatches: shipMismatches,
        covText: shipLatest ? `출하일 ${shipLatest}까지` : '출하 데이터 없음',
        statusBadge: shipMismatches.length > 0 ? `불일치 ${shipMismatches.length}건` : (shipLatest ? '일치 ✓' : '미등록'),
        forceTone: shipMismatches.length > 0 ? 'is-urgent' : (shipLatest ? 'is-ok' : 'is-none')
      },
      {
        key: 'prod', label: '실적관리대장', tab: 'tab-lot-shipment',
        mismatches: [],
        covText: prodLatest ? `실적일 ${prodLatest}까지` : '실적 데이터 없음'
      },
      {
        key: 'forecast', label: '생산계획(예정)', tab: 'tab-plan',
        mismatches: forecastMissingThisWeek ? [{ item: '생산계획 예정물량', sub: thisWeek.shortRange, pmsVal: maxForecastWeek ? `${maxForecastWeek}까지` : '없음', erpVal: forecastUpYmd || '미업로드', reason: '이번주 예정물량 엑셀 미업로드' }] : [],
        covText: maxForecastWeek ? `${maxForecastWeek}까지 반영` : '주차 데이터 없음',
        statusBadge: forecastMissingThisWeek ? '이번주 미업로드' : '이번주 ✓',
        forceTone: forecastMissingThisWeek ? 'is-warn' : 'is-ok'
      },
      {
        key: 'weekly', label: '생산계획(재고)', tab: 'tab-plan',
        mismatches: weeklyMissingFriday ? [{ item: '기간별재고', sub: `기준 금요일 ${needFriStr || '-'}`, pmsVal: maxWeeklyActualWeek ? `${maxWeeklyActualWeek}까지` : '없음', erpVal: weeklyUpYmd || '미업로드', reason: '금요일 정기 업로드 미반영' }] : [],
        covText: maxWeeklyActualWeek ? `${maxWeeklyActualWeek}까지 반영` : '주차 데이터 없음',
        statusBadge: weeklyMissingFriday ? '금요 미업로드' : '금요 기준 ✓',
        forceTone: weeklyMissingFriday ? 'is-urgent' : 'is-ok'
      },
      {
        key: 'stockLimits', label: '기초·최소재고', tab: 'tab-plan',
        mismatches: [],
        covText: meta.stockLimits?.summary || '기준재고 업로드'
      },
      {
        key: 'ncrOrder', label: '부적합(제조오더)', tab: 'tab-ncr-ledger',
        mismatches: ncrOrderMismatches,
        covText: meta.ncrOrder?.summary || '제조오더 매칭',
        statusBadge: ncrOrderMismatches.length > 0 ? `미매칭 ${ncrOrderMismatches.length}건` : (meta.ncrOrder?.uploadedAt ? '정상 ✓' : '미등록'),
        forceTone: ncrOrderMismatches.length > 0 ? 'is-warn' : (meta.ncrOrder?.uploadedAt ? 'is-ok' : 'is-none')
      },
      {
        key: 'ncrMat', label: '부적합(소요자재)', tab: 'tab-ncr-ledger',
        mismatches: ncrMatMismatches,
        covText: meta.ncrMat?.summary || '소요자재·BOM 매칭',
        statusBadge: ncrMatMismatches.length > 0 ? `누락 ${ncrMatMismatches.length}건` : (meta.ncrMat?.uploadedAt ? '정상 ✓' : '미등록'),
        forceTone: ncrMatMismatches.length > 0 ? 'is-warn' : (meta.ncrMat?.uploadedAt ? 'is-ok' : 'is-none')
      }
    ];

    return defs.map(def => {
      const m = meta[def.key] || null;
      const uploadedAt = m?.uploadedAt || '';
      const upYmd = uploadedAt ? uploadedAt.slice(0, 10) : '';
      let tone = def.forceTone || 'is-none';
      let badge = def.statusBadge || '미등록';
      if (!def.forceTone && upYmd) {
        const diff = addBusinessDaysDiff(upYmd, todayStr);
        if (diff <= 0) { tone = 'is-ok'; badge = '오늘 반영'; }
        else if (diff <= 2) { tone = 'is-warn'; badge = `${diff}일 전`; }
        else { tone = 'is-urgent'; badge = `${diff}일 경과`; }
      }
      return {
        ...def,
        uploadedAt,
        userName: m?.userName || '',
        fileName: m?.fileName || '',
        summary: m?.summary || '',
        tone,
        badge
      };
    });
  }

  function collectConsoleBundle(weekScope = 'both') {
    const b = getBridge();
    if (!b) return null;
    const state = b.getState();
    const todayStr = b.getTodayDateString();
    const { thisWeek, nextWeek } = getThisAndNextWeekRanges(todayStr);
    const completedMap = b.aggregateCompletedByCertRow ? b.aggregateCompletedByCertRow() : {};
    const masterMap = new Map((state.certMasterItems || []).map(it => [String(it?.code || '').trim(), it]));
    const activeYear = String(todayStr || '').slice(0, 4) || String(new Date().getFullYear());

    const inScope = (tag) => {
      if (weekScope === 'this') return tag === 'this' || tag === 'delay';
      if (weekScope === 'next') return tag === 'next';
      return true;
    };

    // A) 근태현황 (오늘 기준 · 제조팀 전체: 직접제조 + 제조지원)
    const workers = Array.isArray(state.workers) ? state.workers : [];
    const defaultGrp = (b.getWorkGroupsList ? b.getWorkGroupsList()[0] : '') || '감지기반';
    const attTeamsMap = new Map();
    ['감지기반', '유도등반', '수신기반'].forEach(ln => attTeamsMap.set(ln, { line: ln, total: 0, present: 0, offCount: 0, notes: [] }));

    workers.forEach(w => {
      if (!w) return;
      const grp = String(w.group || '').trim() || defaultGrp;
      if (!attTeamsMap.has(grp)) attTeamsMap.set(grp, { line: grp, total: 0, present: 0, offCount: 0, notes: [] });
      const tm = attTeamsMap.get(grp);
      tm.total++;
      const att = b.getWorkerAttendanceOnDate ? b.getWorkerAttendanceOnDate(w.id, todayStr) : null;
      const ded = att && b.getAttendanceDeductionInfo ? b.getAttendanceDeductionInfo(att) : { isFullOff: false, deductH: 0 };
      if (ded.isFullOff) {
        tm.offCount++;
        tm.notes.push(`${w.name || '-'} (${att?.typeName || '휴가'})`);
      } else {
        tm.present++;
        if (att && att.typeName) tm.notes.push(`${w.name || '-'} (${att.typeName})`);
      }
    });
    const attTeams = Array.from(attTeamsMap.values()).filter(t => t.total > 0 || ['감지기반', '유도등반', '수신기반'].includes(t.line));
    const attTotal = attTeams.reduce((a, t) => a + t.total, 0);
    const attPresent = attTeams.reduce((a, t) => a + t.present, 0);
    const attRate = attTotal > 0 ? ((attPresent / attTotal) * 100).toFixed(1) : '100.0';
    const attAllNotes = attTeams.flatMap(t => t.notes);

    // B) 금일 생산일보 (dailyV2Data 기준)
    const targetProdDate = todayStr;
    let prodEntries = [];
    if (state.productionDate === targetProdDate && state.dailyV2Data && Array.isArray(state.dailyV2Data.entries)) {
      prodEntries = state.dailyV2Data.entries;
    } else {
      try {
        const rawD = localStorage.getItem('pms_daily_v2_' + targetProdDate);
        if (rawD) prodEntries = JSON.parse(rawD).entries || [];
      } catch (e) { /* ignore */ }
    }
    const dayWorkerHours = b.buildWorkerDayHoursMap ? b.buildWorkerDayHoursMap(prodEntries) : {};
    const dayStatus = typeof window.getAttendanceDayStatus === 'function' ? window.getAttendanceDayStatus(todayStr) : null;
    const isTodayOff = dayStatus ? !!dayStatus.isOffDay : (() => {
      const dow = new Date(`${todayStr}T00:00:00`).getDay();
      return dow === 0 || dow === 6 || !!(window.KR_HOLIDAYS && window.KR_HOLIDAYS[todayStr]);
    })();

    const dailyByLine = {};
    ['감지기반', '유도등반', '수신기반'].forEach(ln => {
      const lineEntries = prodEntries.filter(ent => ent && String(ent.line || '').trim() === ln);
      let todayQty = 0;
      let totalHours = 0;
      lineEntries.forEach(ent => {
        todayQty += b.parseSafeInt(ent.qty);
        if (ent.workerHours) {
          Object.values(ent.workerHours).forEach(v => { totalHours += (parseFloat(v) || 0); });
        }
      });
      const incomplete = !isTodayOff && (b.isLineDailyReportIncomplete ? b.isLineDailyReportIncomplete(ln, prodEntries, targetProdDate, dayWorkerHours) : lineEntries.length === 0);
      dailyByLine[ln] = { line: ln, todayQty, totalHours, done: !incomplete, entryCount: lineEntries.length };
    });

    // C) 5개 반 데이터 & 5단계 조치 항목 수집
    const pd = state.planData || b.getDefaultPlanData();
    const planYear = String(pd.year || activeYear);
    const targetWeeks = [];
    (pd.weeks || []).forEach(w => {
      const rng = getPlanWeekRangeYmd(w);
      if (!rng) return;
      if (rng.startStr <= thisWeek.endStr && rng.endStr >= thisWeek.startStr) {
        targetWeeks.push({ w, tag: 'this', tagLabel: '이번주' });
      } else if (rng.startStr <= nextWeek.endStr && rng.endStr >= nextWeek.startStr) {
        targetWeeks.push({ w, tag: 'next', tagLabel: '다음주' });
      }
    });

    const makeBucket = (key, label) => ({
      key, label, actualQty: 0, targetQty: 0, certTotal: 0, certApplied: 0, qualityWait: 0, delayCnt: 0,
      certCounts: { total: 0, reg: 0, applied: 0, perfDone: 0, schedDone: 0, reject: 0 },
      items: []
    });
    const lineBuckets = {
      '감지기반': makeBucket('감지기반', '감지기반'),
      '유도등반': makeBucket('유도등반', '유도등반'),
      '수신기반': makeBucket('수신기반', '수신기반'),
      'SMT': makeBucket('SMT', 'SMT'),
      '코팅·수삽': makeBucket('코팅·수삽', '코팅·수삽')
    };

    const stageItems = { plan: [], smt: [], insp: [], daily: [], quality: [] };
    let planTargetCnt = 0;
    let planUnregCnt = 0;

    // C-1) 생산계획 (감지기반 · 유도등반 중심, 계획 -> 검정 -> 실적)
    targetWeeks.forEach(({ w, tag, tagLabel }) => {
      if (!inScope(tag)) return;
      Object.entries(pd.rowsByCode || {}).forEach(([code, rowObj]) => {
        const it = masterMap.get(code);
        if (!it) return;
        const grp = String(it.group || '').trim();
        const planQty = b.parsePlanNum(rowObj?.weeks?.[w.id]?.prod);
        if (planQty <= 0) return;

        planTargetCnt++;
        const matchingCerts = (state.certSavedRows || []).filter(r => {
          if (!r || String(r.code || '').trim() !== code) return false;
          if (String(r.sourceWeekId || '').trim() !== w.id) return false;
          const rYear = String(r.sourceYear || (r.weekDate && /^\d{4}/.test(r.weekDate) ? r.weekDate.slice(0, 4) : '')).trim();
          return !rYear || rYear === planYear;
        });

        let doneQty = 0, appliedQty = 0, regQty = 0, hasReject = false;
        matchingCerts.forEach(r => {
          const eff = b.getEffectiveCertRowStatus ? b.getEffectiveCertRowStatus(r, completedMap) : (r.status || '등록완료');
          const rQty = b.parseSafeInt(r.qty);
          const comp = Number(completedMap[r.id]) || 0;
          if (eff === '부적합') hasReject = true;
          if (eff === '일정완료' || eff === '실적완료') doneQty += Math.max(comp, eff === '일정완료' ? rQty : comp);
          else if (eff === '검정신청' || eff === '품검요청') appliedQty += rQty;
          else regQty += rQty;
        });

        const isApplied = (appliedQty > 0 || doneQty > 0);
        if (!isApplied) planUnregCnt++;

        const lb = lineBuckets[grp];
        if (lb && grp !== '수신기반') {
          lb.targetQty += planQty;
          lb.actualQty += Math.min(planQty, doneQty);
          lb.certTotal++;
          if (isApplied) lb.certApplied++;
          // 검정 미등록 건만 생산계획 기준으로 추가 (이미 검정등록된 건은 C-4 certSavedRows에서 상태별로 정확히 표시)
          if (matchingCerts.length === 0) {
            lb.items.push({
              name: b.getDisplayItemName(it) || code,
              sub: `${tagLabel}(${w.id}) · ${code}`,
              status: '미등록',
              certStageKey: 'unreg',
              tone: 'is-cert-reg',
              rate: 0,
              actualQty: 0,
              targetQty: planQty,
              isDone: false,
              isWarn: true,
              tab: 'tab-plan',
              ctx: {}
            });
          }
        }

        if (!isApplied || hasReject) {
          stageItems.plan.push({
            stage: 'plan',
            subType: 'unreg',
            category: '생산계획',
            line: grp || '-',
            code: code || '-',
            lotNo: (matchingCerts[0] && matchingCerts[0].lotNo) || '-',
            name: b.getDisplayItemName(it) || code,
            sub: `${tagLabel} (${w.id}) · ${code}`,
            qtyText: `${fmt(planQty)}EA`,
            status: hasReject ? '부적합' : (regQty > 0 ? '검정 미신청' : '검정 미등록'),
            tone: hasReject ? 'is-urgent' : 'is-warn',
            dueText: w.endDate ? w.endDate.slice(5) : w.id,
            detail: hasReject ? '검정 부적합 재확인 필요' : `생산계획 ${fmt(planQty)}EA · 검정신청 필요`,
            tab: regQty > 0 ? 'tab-certification' : 'tab-plan',
            ctx: {}
          });
        }
      });
    });

    // C-2) 수신기계획 (2주확정 / 이번주 / 다음주 + 지연)
    (state.receiverPlanRows || []).forEach(r => {
      if (!r) return;
      const st = b.getReceiverPlanCertStatus(r);
      const refDate = r.dueDate || r.inspectDate || r.weekDate || '';
      let tag = '';
      if (refDate && refDate >= thisWeek.startStr && refDate <= thisWeek.endStr) tag = 'this';
      else if (refDate && refDate >= nextWeek.startStr && refDate <= nextWeek.endStr) tag = 'next';
      else if (refDate && refDate < thisWeek.startStr && st.normStatus !== '일정완료') tag = 'delay';
      else return;
      if (!inScope(tag)) return;

      planTargetCnt++;
      const qty = b.parseSafeInt(r.qty) || 1;
      const isDone = st.normStatus === '일정완료' || st.normStatus === '실적완료';
      if (!st.isSent) planUnregCnt++;

      const diff = refDate ? addBusinessDaysDiff(todayStr, refDate) : 999;
      const dTxt = refDate ? (diff === 0 ? 'D-Day' : (diff < 0 ? `D+${Math.abs(diff)}` : `D-${diff}`)) : '-';

      const lb = lineBuckets['수신기반'];
      lb.targetQty += qty;
      if (isDone) lb.actualQty += qty;
      lb.certTotal++;
      if (st.isSent) lb.certApplied++;
      if (tag === 'delay') lb.delayCnt++;
      const rpStageKey = st.normStatus === '일정완료' ? 'schedDone' : (st.normStatus === '실적완료' ? 'perfDone' : (st.isSent ? 'applied' : 'reg'));
      const rpStatusLabel = rpStageKey === 'schedDone' ? '일정완료' : (rpStageKey === 'perfDone' ? '실적완료' : (rpStageKey === 'applied' ? '검정신청' : '검정등록'));
      const rpTone = rpStageKey === 'schedDone' ? 'is-cert-done' : (rpStageKey === 'perfDone' ? 'is-cert-perf' : (rpStageKey === 'applied' ? 'is-cert-applied' : 'is-cert-reg'));
      lb.items.push({
        name: r.name || r.code || '-',
        sub: `${r.site || '-'} · 납기 ${refDate ? refDate.slice(5) : '-'} (${dTxt})`,
        status: tag === 'delay' && !isDone ? `${rpStatusLabel} (지연)` : rpStatusLabel,
        certStageKey: rpStageKey,
        tone: rpTone,
        rate: isDone ? 100 : (st.isSent ? 50 : 0),
        actualQty: isDone ? qty : 0,
        targetQty: qty,
        isDone,
        isWarn: !isDone && (tag === 'delay' || !st.isSent),
        tab: 'tab-receiver-plan',
        ctx: {}
      });

      if (!st.isSent || tag === 'delay' || diff <= 3) {
        if (!isDone) {
          stageItems.plan.push({
            stage: 'plan',
            subType: 'unreg',
            category: '수신기계획',
            line: '수신기반',
            code: r.code || '-',
            lotNo: r.lotNo || '-',
            name: r.name || r.code || '-',
            sub: `${r.site || '-'} · ${r.reqNo || '-'}`,
            qtyText: `${fmt(qty)}EA`,
            status: tag === 'delay' ? '납기 경과' : (!st.isSent ? '제작의뢰 미신청' : '납기 임박'),
            tone: (tag === 'delay' || !st.isSent) ? 'is-urgent' : 'is-warn',
            dueText: `${refDate ? refDate.slice(5) : '-'} (${dTxt})`,
            detail: `현재 ${st.label} · 로트 ${r.lotNo || '-'}`,
            tab: 'tab-receiver-plan',
            ctx: {}
          });
        }
      }
    });

    // C-2b) 생산계획 변경 이력 (planHistory)
    let planChangedCnt = 0;
    const histList = Array.isArray(state.planHistory) ? state.planHistory : [];
    histList.slice(0, 25).forEach(h => {
      if (!h) return;
      if (Array.isArray(h.changes) && h.changes.length > 0) {
        h.changes.slice(0, 4).forEach(c => {
          planChangedCnt++;
          stageItems.plan.push({
            stage: 'plan',
            subType: 'changed',
            category: '계획변경',
            line: c.group || '-',
            code: c.code || '-',
            lotNo: '-',
            name: c.name || c.code || '-',
            sub: `${c.weekId || '-'} · 계획변경`,
            qtyText: `${fmt(c.prev)} → ${fmt(c.next)}`,
            status: '계획 변경',
            tone: Number(c.next) > Number(c.prev) ? 'is-info' : 'is-warn',
            dueText: String(h.at || h.ts || '').slice(5, 16) || '최근',
            detail: `${h.userName || '담당자'} · ${h.sourceLabel || '생산계획 수정'}`,
            tab: 'tab-plan',
            ctx: {}
          });
        });
      }
    });

    // C-3) 02 · SMT (PBA일정 · 코팅일정)
    let smtDelayCnt = 0;
    try {
      const smtD = window.SmtPlanModule && window.SmtPlanModule.getData ? window.SmtPlanModule.getData() : null;
      if (smtD && smtD.monthly) {
        const sumRange = (mId, days) => {
          let p = 0, d = 0;
          days.forEach(dayObj => {
            const rd = smtD.monthly?.[dayObj.ym]?.rows?.[mId];
            if (!rd || !rd.daily) return;
            const qty = Number(rd.daily[dayObj.dayNum]) || 0;
            if (qty > 0) {
              p += qty;
              if (rd.dailyColors && rd.dailyColors[dayObj.dayNum] === 'done') d += qty;
            }
          });
          return { plan: p, done: d };
        };

        const lbSmt = lineBuckets['SMT'];
        (smtD.models || []).forEach(m => {
          const tRes = sumRange(m.id, thisWeek.days);
          const nRes = sumRange(m.id, nextWeek.days);
          const pQty = weekScope === 'this' ? tRes.plan : (weekScope === 'next' ? nRes.plan : (tRes.plan + nRes.plan));
          const dQty = weekScope === 'this' ? tRes.done : (weekScope === 'next' ? nRes.done : (tRes.done + nRes.done));
          if (pQty <= 0) return;

          lbSmt.targetQty += pQty;
          lbSmt.actualQty += dQty;
          const rate = Math.min(100, Math.round((dQty / pQty) * 100));
          const isDone = dQty >= pQty;
          const isLag = !isDone && tRes.plan > 0 && tRes.done < tRes.plan;
          if (isLag) lbSmt.delayCnt++;

          lbSmt.items.push({
            name: `${m.model} (${m.code})`,
            sub: m.pcb || '-',
            status: isDone ? '완료' : (dQty > 0 ? '진행중' : '대기'),
            tone: isDone ? 'is-ok' : (dQty > 0 ? 'is-info' : 'is-warn'),
            rate,
            actualQty: dQty,
            targetQty: pQty,
            isDone,
            isWarn: !isDone,
            tab: 'tab-smt-plan',
            ctx: {}
          });

          if (!isDone) {
            if (isLag) smtDelayCnt++;
            stageItems.smt.push({
              stage: 'smt',
              category: 'SMT',
              line: 'SMT',
              code: m.code || '-',
              lotNo: '-',
              name: m.model || m.code || '-',
              sub: m.pcb || '-',
              qtyText: `${fmt(dQty)} / ${fmt(pQty)}`,
              status: dQty > 0 ? '진행중' : '미착수',
              tone: isLag ? 'is-warn' : 'is-info',
              dueText: tRes.plan > 0 ? '이번주' : '다음주',
              detail: `잔량 ${fmt(pQty - dQty)}EA (${rate}%)`,
              tab: 'tab-smt-plan',
              ctx: {}
            });
          }
        });
      }
    } catch (e) { /* ignore */ }

    try {
      const cItems = window.CoatingPlanModule && window.CoatingPlanModule.getItems ? window.CoatingPlanModule.getItems() : [];
      const lbCoat = lineBuckets['코팅·수삽'];
      cItems.forEach(it => {
        if (!it) return;
        const ln = String(it.line || '감지기반').trim();
        const isGuide = ln === '유도등반';
        const refDate = it.inspectDate || it.reqDate || it.issueDate || it.topDate || it.botDate || it.pbaDate || it.insDate || it.date || '';
        let tag = '';
        if (refDate && refDate >= thisWeek.startStr && refDate <= thisWeek.endStr) tag = 'this';
        else if (refDate && refDate >= nextWeek.startStr && refDate <= nextWeek.endStr) tag = 'next';
        else if (refDate && refDate < thisWeek.startStr && !it.done) tag = 'delay';
        else return;
        if (!inScope(tag)) return;

        const qty = b.parseSafeInt(it.qty);
        const steps = [];
        if (isGuide) steps.push({ label: '수삽', ok: !!(it.insDone || it.pbaInDone || it.done) });
        else {
          steps.push({ label: 'PBA', ok: !!(it.pbaDone || it.pbaInDone || it.done) });
          if (it.sideMode === '양면') steps.push({ label: 'BOT', ok: !!(it.botDone || it.done) });
          steps.push({ label: 'TOP', ok: !!(it.topDone || it.done) });
        }
        const okSteps = steps.filter(s => s.ok).length;
        const rate = it.done ? 100 : Math.round((okSteps / steps.length) * 100);

        lbCoat.targetQty += qty;
        if (it.done) lbCoat.actualQty += qty;
        else lbCoat.actualQty += Math.round((qty * okSteps) / steps.length);
        if (tag === 'delay' && !it.done) {
          lbCoat.delayCnt++;
          smtDelayCnt++;
        }

        lbCoat.items.push({
          name: String(it.name || it.itemName || '-').trim(),
          sub: `${ln} · ${isGuide ? '수삽' : (it.sideMode || '단면')} · ${refDate.slice(5)}`,
          status: it.done ? '완료' : (tag === 'delay' ? '공정 지연' : (okSteps > 0 ? '진행중' : '대기')),
          tone: it.done ? 'is-ok' : (tag === 'delay' ? 'is-urgent' : (okSteps > 0 ? 'is-info' : 'is-warn')),
          rate,
          actualQty: it.done ? qty : 0,
          targetQty: qty,
          isDone: !!it.done,
          isWarn: !it.done,
          tab: 'tab-coating-plan',
          ctx: {}
        });

        if (!it.done) {
          stageItems.smt.push({
            stage: 'smt',
            category: isGuide ? '수삽' : '코팅',
            line: ln || '-',
            code: String(it.assyCode || it.code || it.itemCode || '').trim() || '-',
            lotNo: String(it.lotNo || '').trim() || '-',
            name: String(it.name || it.itemName || '-').trim(),
            sub: `${ln} · ${steps.map(s => `${s.label}:${s.ok ? '✓' : '·'}`).join(' ')}`,
            qtyText: `${fmt(qty)}EA`,
            status: tag === 'delay' ? '지연' : (okSteps > 0 ? '진행중' : '대기'),
            tone: tag === 'delay' ? 'is-urgent' : 'is-info',
            dueText: refDate ? refDate.slice(5) : '-',
            detail: `공정 진행 ${okSteps}/${steps.length} (${rate}%)`,
            tab: 'tab-coating-plan',
            ctx: {}
          });
        }
      });
    } catch (e) { /* ignore */ }

    // C-4) 03 · 생산실적 & 05 · 품질검사 & 반별 검정상태 집계 (검정현황 로트 기준)
    let inspAlertCnt = 0;
    let qualWaitCnt = 0;
    let qualRejectCnt = 0;
    const targetWeekIdSet = new Set(targetWeeks.filter(tw => inScope(tw.tag)).map(tw => tw.w.id));
    (state.certSavedRows || []).forEach(r => {
      if (!r) return;
      const rYear = String(r.sourceYear || (r.weekDate && /^\d{4}/.test(r.weekDate) ? r.weekDate.slice(0, 4) : '') || '').trim();
      if (rYear && rYear !== activeYear) return;
      const ln = String(r.group || '').trim();
      const eff = b.getEffectiveCertRowStatus ? b.getEffectiveCertRowStatus(r, completedMap) : (r.status || '');
      const qty = b.parseSafeInt(r.qty);
      const comp = Number(completedMap[r.id]) || 0;
      const dt = r.inspectDate || r.weekDate || '';
      const diff = dt ? addBusinessDaysDiff(todayStr, dt) : 999;

      // 반별 검정상태 집계 (선택된 주차 범위 또는 미완료 진행건)
      let rowTag = '';
      if (dt && dt >= thisWeek.startStr && dt <= thisWeek.endStr) rowTag = 'this';
      else if (dt && dt >= nextWeek.startStr && dt <= nextWeek.endStr) rowTag = 'next';
      else if (r.sourceWeekId && targetWeekIdSet.has(String(r.sourceWeekId).trim())) rowTag = weekScope === 'next' ? 'next' : 'this';
      else if (eff !== '일정완료' && dt && dt < thisWeek.startStr) rowTag = 'delay';

      const lb = lineBuckets[ln];
      if (lb && rowTag && inScope(rowTag)) {
        lb.certCounts.total++;
        let stageKey = 'reg';
        let stageLabel = '검정등록';
        let stageTone = 'is-cert-reg';
        if (eff === '일정완료') {
          lb.certCounts.schedDone++;
          stageKey = 'schedDone'; stageLabel = '일정완료'; stageTone = 'is-cert-done';
        } else if (eff === '실적완료') {
          lb.certCounts.perfDone++;
          stageKey = 'perfDone'; stageLabel = '실적완료'; stageTone = 'is-cert-perf';
        } else if (eff === '검정신청' || eff === '품검요청') {
          lb.certCounts.applied++;
          stageKey = 'applied'; stageLabel = '검정신청'; stageTone = 'is-cert-applied';
        } else if (eff === '부적합') {
          lb.certCounts.reject++;
          stageKey = 'reject'; stageLabel = '부적합'; stageTone = 'is-urgent';
        } else {
          lb.certCounts.reg++;
        }

        if (ln !== '수신기반') {
          const itemDoneQty = eff === '일정완료' ? qty : Math.min(qty, comp);
          const itemRate = qty > 0 ? Math.min(100, Math.round((itemDoneQty / qty) * 100)) : 0;
          // planData에 없던 주간 건이면 targetQty/actualQty도 보완
          if (!r.sourceWeekId || !targetWeekIdSet.has(String(r.sourceWeekId).trim())) {
            lb.targetQty += qty;
            lb.actualQty += itemDoneQty;
          }
          lb.items.push({
            name: r.name || r.code || '-',
            sub: `로트 ${r.lotNo || '-'} · ${dt ? dt.slice(5) : (r.sourceWeekId || '-')}`,
            status: stageLabel,
            certStageKey: stageKey,
            tone: stageTone,
            rate: itemRate,
            actualQty: itemDoneQty,
            targetQty: qty,
            isDone: eff === '일정완료',
            isWarn: eff !== '일정완료' && (stageKey === 'reg' || stageKey === 'reject' || rowTag === 'delay'),
            tab: eff === '실적완료' ? 'tab-quality' : (stageKey === 'reg' ? 'tab-certification' : 'tab-inspection'),
            ctx: { line: ln, subMode: eff === '실적완료' ? 'pending' : '' }
          });
        }
      }

      if (eff === '실적완료') {
        qualWaitCnt++;
        if (lineBuckets[ln]) lineBuckets[ln].qualityWait++;
        stageItems.quality.push({
          stage: 'quality',
          category: '',
          line: ln || '-',
          code: r.code || '-',
          lotNo: r.lotNo || '-',
          name: r.name || r.code || '-',
          sub: `로트 ${r.lotNo || '-'}`,
          qtyText: `${fmt(qty)}EA`,
          status: '품검대기',
          tone: 'is-warn',
          dueText: dt ? dt.slice(5) : '-',
          detail: '생산실적 완료됨 · 품질검사 대기',
          tab: 'tab-quality',
          ctx: { subMode: 'pending' }
        });
      } else if (eff === '부적합') {
        qualRejectCnt++;
        stageItems.quality.push({
          stage: 'quality',
          category: '',
          line: ln || '-',
          code: r.code || '-',
          lotNo: r.lotNo || '-',
          name: r.name || r.code || '-',
          sub: `로트 ${r.lotNo || '-'}`,
          qtyText: `${fmt(qty)}EA`,
          status: '부적합',
          tone: 'is-urgent',
          dueText: dt ? dt.slice(5) : '-',
          detail: '품질/검정 부적합 판정 · 조치 필요',
          tab: 'tab-quality',
          ctx: { subMode: 'pending' }
        });
      } else if (eff === '검정신청' || eff === '품검요청') {
        const isInRange = !dt || (dt <= nextWeek.endStr);
        if (isInRange && diff <= 5) {
          if (diff <= 0) inspAlertCnt++;
          stageItems.insp.push({
            stage: 'insp',
            category: '',
            line: ln || '-',
            code: r.code || '-',
            lotNo: r.lotNo || '-',
            name: r.name || r.code || '-',
            sub: `로트 ${r.lotNo || '-'}`,
            qtyText: `${fmt(comp)} / ${fmt(qty)}`,
            status: diff < 0 ? '수검경과' : (diff === 0 ? '오늘 수검' : `D-${diff}`),
            tone: diff <= 0 ? 'is-urgent' : 'is-warn',
            dueText: dt ? dt.slice(5) : '-',
            detail: `현재 ${eff} · 완료 ${fmt(comp)}EA`,
            tab: 'tab-inspection',
            ctx: { line: ['감지기반', '유도등반', '수신기반'].includes(ln) ? ln : '' }
          });
        }
      }
    });

    // C-5) 04 · 생산일보
    let dailyDoneCnt = 0;
    ['감지기반', '유도등반', '수신기반'].forEach(ln => {
      const dl = dailyByLine[ln];
      if (dl.done) dailyDoneCnt++;
      stageItems.daily.push({
        stage: 'daily',
        category: '',
        line: ln,
        code: '-',
        lotNo: '-',
        name: `${ln} 금일 생산일보`,
        sub: targetProdDate,
        qtyText: dl.todayQty > 0 ? `+${fmt(dl.todayQty)}EA` : '-',
        status: dl.done ? '작성완료' : '미작성',
        tone: dl.done ? 'is-ok' : 'is-warn',
        dueText: `${dl.totalHours.toFixed(1)}h`,
        detail: dl.done ? `금일 ${dl.entryCount}건 입력 · ${dl.totalHours.toFixed(1)}공수` : '금일 생산일보 입력 필요',
        tab: 'tab-production',
        ctx: { subMode: 'daily' }
      });
    });
    const dailyMissingCnt = 3 - dailyDoneCnt;

    // D) 5개 반 라이브 요약 완성
    const lineOrder = ['감지기반', '유도등반', '수신기반', 'SMT', '코팅·수삽'];
    const lineLiveRows = lineOrder.map(key => {
      const lb = lineBuckets[key];
      const rate = lb.targetQty > 0 ? Math.min(100, Math.round((lb.actualQty / lb.targetQty) * 100)) : (lb.items.length > 0 ? 100 : 0);
      const att = (key === 'SMT') ? (attTeamsMap.get('SMT반') || attTeamsMap.get('SMT')) : attTeamsMap.get(key);
      const dl = dailyByLine[key];
      const attText = att && att.total > 0
        ? (isTodayOff ? `정원 ${att.total}명 (휴무)` : `출근 ${att.present}/${att.total}`)
        : (key === 'SMT' ? '일별 계획' : '공정 진행');
      const todayQty = dl ? dl.todayQty : 0;

      let statusText = '진행중';
      let statusTone = 'is-info';
      if (lb.delayCnt > 0) {
        statusText = key === '수신기반' ? '납기 지연' : '일부 지연';
        statusTone = 'is-urgent';
      } else if (dl && !dl.done && !isTodayOff) {
        statusText = '일보 미작성';
        statusTone = 'is-warn';
      } else if (lb.targetQty > 0 && rate >= 100) {
        statusText = '완료';
        statusTone = 'is-ok';
      } else if (lb.targetQty === 0) {
        statusText = '대기';
        statusTone = 'is-none';
      } else {
        statusText = '생산 진행중';
        statusTone = 'is-info';
      }

      let bottleneckText = '-';
      if (key === '감지기반' || key === '유도등반' || key === '수신기반') {
        const cc = lb.certCounts;
        bottleneckText = cc.total > 0
          ? `${cc.total}건 중 등록 ${cc.reg} · 신청 ${cc.applied} · 실적 ${cc.perfDone} · 완료 ${cc.schedDone}${cc.reject > 0 ? ` · 부적합 ${cc.reject}` : ''}`
          : '대상 건 없음';
      } else {
        const rem = Math.max(0, lb.targetQty - lb.actualQty);
        bottleneckText = `잔량 ${fmt(rem)}EA${lb.delayCnt > 0 ? ` · 지연 ${lb.delayCnt}` : ''}`;
      }

      return {
        ...lb,
        rate,
        attText,
        todayQty,
        statusText,
        statusTone,
        bottleneckText
      };
    });

    const prodActualSum = ['감지기반', '유도등반', '수신기반'].reduce((a, k) => a + lineBuckets[k].actualQty, 0);
    const prodTargetSum = ['감지기반', '유도등반', '수신기반'].reduce((a, k) => a + lineBuckets[k].targetQty, 0);
    const inspOverallRate = prodTargetSum > 0 ? Math.min(100, Math.round((prodActualSum / prodTargetSum) * 100)) : 100;

    const smtActualSum = lineBuckets['SMT'].actualQty + lineBuckets['코팅·수삽'].actualQty;
    const smtTargetSum = lineBuckets['SMT'].targetQty + lineBuckets['코팅·수삽'].targetQty;
    const smtOverallRate = smtTargetSum > 0 ? Math.min(100, Math.round((smtActualSum / smtTargetSum) * 100)) : 100;

    const pipelineStages = [
      {
        key: 'plan', num: '01', title: '계획', sub: `대상 ${fmt(planTargetCnt)}건`,
        badge: planUnregCnt > 0 ? `미신청 ${planUnregCnt}` : (planChangedCnt > 0 ? `변경 ${planChangedCnt}` : '정상'),
        tone: planUnregCnt > 0 ? 'is-urgent' : (planChangedCnt > 0 ? 'is-info' : 'is-ok')
      },
      {
        key: 'smt', num: '02', title: 'SMT', sub: `이행 ${smtOverallRate}%`,
        badge: smtDelayCnt > 0 ? `지연 ${smtDelayCnt}` : `진행 ${stageItems.smt.length}`,
        tone: smtDelayCnt > 0 ? 'is-warn' : 'is-info'
      },
      {
        key: 'insp', num: '03', title: '생산실적', sub: `진척 ${inspOverallRate}%`,
        badge: inspAlertCnt > 0 ? `임박·경과 ${inspAlertCnt}` : `진행 ${stageItems.insp.length}`,
        tone: inspAlertCnt > 0 ? 'is-urgent' : 'is-info'
      },
      {
        key: 'daily', num: '04', title: '생산일보', sub: `작성 ${dailyDoneCnt}/3반`,
        badge: dailyMissingCnt > 0 ? `미작성 ${dailyMissingCnt}` : '작성 완료',
        tone: dailyMissingCnt > 0 ? 'is-warn' : 'is-ok'
      },
      {
        key: 'quality', num: '05', title: '품질검사', sub: `대기 ${qualWaitCnt}건`,
        badge: qualRejectCnt > 0 ? `부적합 ${qualRejectCnt}` : (qualWaitCnt > 0 ? `검사대기 ${qualWaitCnt}` : '정상'),
        tone: qualRejectCnt > 0 ? 'is-urgent' : (qualWaitCnt > 0 ? 'is-warn' : 'is-ok')
      }
    ];

    // 통합 기본 리스트(전체 긴급·조치 항목)
    const allUrgentItems = [
      ...stageItems.quality,
      ...stageItems.insp,
      ...stageItems.daily.filter(x => x.tone !== 'is-ok'),
      ...stageItems.plan.filter(x => x.subType === 'unreg'),
      ...stageItems.smt.filter(x => x.tone === 'is-urgent')
    ];

    return {
      erpList: collectErpUploadStatus(state, todayStr),
      pipelineStages,
      stageItems: { ALL: allUrgentItems, ...stageItems },
      lineLiveRows,
      attendance: { teams: attTeams, total: attTotal, present: attPresent, rate: attRate, notes: attAllNotes, isTodayOff }
    };
  }

  function collectWeeklyExecutionBoards(weekScope = 'both') {
    const b = getBridge();
    if (!b) return null;
    const state = b.getState();
    const todayStr = b.getTodayDateString();
    const lineFilter = getLineFilterIssues();
    const matchLine = (ln) => lineFilter === 'ALL' || String(ln || '').trim() === lineFilter;
    const { thisWeek, nextWeek } = getThisAndNextWeekRanges(todayStr);
    const completedMap = b.aggregateCompletedByCertRow ? b.aggregateCompletedByCertRow() : {};
    const masterMap = new Map((state.certMasterItems || []).map(it => [String(it?.code || '').trim(), it]));

    const inScope = (tag) => {
      if (weekScope === 'this') return tag === 'this' || tag === 'delay';
      if (weekScope === 'next') return tag === 'next';
      return true;
    };

    // 1) 생산계획 (이번주 + 차주: 계획 등록 -> 검정등록/신청 -> 이행 현황)
    const planItems = [];
    const pd = state.planData || b.getDefaultPlanData();
    const planYear = String(pd.year || todayStr.slice(0, 4));
    const targetWeeks = [];
    (pd.weeks || []).forEach(w => {
      const rng = getPlanWeekRangeYmd(w);
      if (!rng) return;
      if (rng.startStr <= thisWeek.endStr && rng.endStr >= thisWeek.startStr) {
        targetWeeks.push({ w, tag: 'this', tagLabel: '이번주' });
      } else if (rng.startStr <= nextWeek.endStr && rng.endStr >= nextWeek.startStr) {
        targetWeeks.push({ w, tag: 'next', tagLabel: '차주' });
      }
    });

    targetWeeks.forEach(({ w, tag, tagLabel }) => {
      if (!inScope(tag)) return;
      Object.entries(pd.rowsByCode || {}).forEach(([code, rowObj]) => {
        const it = masterMap.get(code);
        if (!it || !matchLine(it.group)) return;
        const planQty = b.parsePlanNum(rowObj?.weeks?.[w.id]?.prod);
        if (planQty <= 0) return;

        const matchingCerts = (state.certSavedRows || []).filter(r => {
          if (!r || String(r.code || '').trim() !== code) return false;
          if (String(r.sourceWeekId || '').trim() !== w.id) return false;
          const rYear = String(r.sourceYear || (r.weekDate && /^\d{4}/.test(r.weekDate) ? r.weekDate.slice(0, 4) : '')).trim();
          return !rYear || rYear === planYear;
        });

        let doneQty = 0;
        let appliedQty = 0;
        let regQty = 0;
        let hasReject = false;
        matchingCerts.forEach(r => {
          const eff = b.getEffectiveCertRowStatus ? b.getEffectiveCertRowStatus(r, completedMap) : (r.status || '등록완료');
          const rQty = b.parseSafeInt(r.qty);
          const comp = Number(completedMap[r.id]) || 0;
          if (eff === '부적합') hasReject = true;
          if (eff === '일정완료' || eff === '실적완료') {
            doneQty += Math.max(comp, eff === '일정완료' ? rQty : comp);
          } else if (eff === '검정신청' || eff === '품검요청') {
            appliedQty += rQty;
          } else {
            regQty += rQty;
          }
        });

        let certStage = '미등록';
        let certTone = 'is-urgent';
        if (hasReject) {
          certStage = '부적합';
          certTone = 'is-urgent';
        } else if (doneQty >= planQty) {
          certStage = '이행완료';
          certTone = 'is-ok';
        } else if (appliedQty > 0 || doneQty > 0) {
          certStage = '검정신청됨';
          certTone = 'is-info';
        } else if (regQty > 0) {
          certStage = '검정등록(미신청)';
          certTone = 'is-warn';
        }

        const rate = Math.min(100, Math.round((doneQty / planQty) * 100));
        const isDone = doneQty >= planQty;
        planItems.push({
          weekTag: tag,
          weekLabel: `${tagLabel} (${w.id})`,
          line: it.group || '-',
          name: b.getDisplayItemName(it) || code,
          sub: code,
          planQty,
          doneQty,
          rate,
          certStage,
          certTone,
          isTodo: !isDone,
          isAlert: certStage === '미등록' || certStage === '검정등록(미신청)' || hasReject,
          note: matchingCerts.length > 0 ? `검정 ${matchingCerts.length}건` : '검정 미등록'
        });
      });
    });

    // 2) 수신기계획 (이번주 + 차주 + 미완료 지연)
    const receiverItems = [];
    if (matchLine('수신기반')) {
      (state.receiverPlanRows || []).forEach(r => {
        if (!r) return;
        const st = b.getReceiverPlanCertStatus(r);
        const refDate = r.dueDate || r.inspectDate || r.weekDate || '';
        let tag = '';
        let tagLabel = '';
        if (refDate && refDate >= thisWeek.startStr && refDate <= thisWeek.endStr) {
          tag = 'this'; tagLabel = '이번주';
        } else if (refDate && refDate >= nextWeek.startStr && refDate <= nextWeek.endStr) {
          tag = 'next'; tagLabel = '차주';
        } else if (refDate && refDate < thisWeek.startStr && st.normStatus !== '일정완료') {
          tag = 'delay'; tagLabel = '납기경과';
        } else {
          return;
        }
        if (!inScope(tag)) return;

        const isDone = st.normStatus === '일정완료';
        const diff = refDate ? addBusinessDaysDiff(todayStr, refDate) : 999;
        const dTxt = refDate ? (diff === 0 ? 'D-Day' : (diff < 0 ? `D+${Math.abs(diff)}` : `D-${diff}`)) : '-';
        let certStage = st.isSent ? '검정신청됨' : '미신청';
        let certTone = isDone ? 'is-ok' : (st.isSent ? 'is-info' : 'is-urgent');
        if (isDone) certStage = '이행완료';
        else if (tag === 'delay') certTone = 'is-urgent';

        receiverItems.push({
          weekTag: tag,
          weekLabel: `${tagLabel} (${dTxt})`,
          line: '수신기반',
          name: r.name || r.code || '-',
          sub: `${r.site || '-'} · ${r.reqNo || '-'}`,
          planQty: b.parseSafeInt(r.qty),
          doneQty: isDone ? b.parseSafeInt(r.qty) : 0,
          rate: isDone ? 100 : (st.isSent ? 50 : 0),
          certStage,
          certTone,
          isTodo: !isDone,
          isAlert: !st.isSent || tag === 'delay',
          note: `상태: ${st.label} · 납기 ${refDate || '-'}`
        });
      });
    }

    // 3) SMT계획 (일자에 맞게 이번주 + 차주 daily 집계)
    const smtItems = [];
    try {
      const smtD = window.SmtPlanModule && window.SmtPlanModule.getData ? window.SmtPlanModule.getData() : null;
      if (smtD && smtD.monthly) {
        const sumRange = (mId, days) => {
          let p = 0, d = 0;
          days.forEach(dayObj => {
            const rd = smtD.monthly?.[dayObj.ym]?.rows?.[mId];
            if (!rd || !rd.daily) return;
            const qty = Number(rd.daily[dayObj.dayNum]) || 0;
            if (qty > 0) {
              p += qty;
              if (rd.dailyColors && rd.dailyColors[dayObj.dayNum] === 'done') d += qty;
            }
          });
          return { plan: p, done: d };
        };

        (smtD.models || []).forEach(m => {
          const tRes = sumRange(m.id, thisWeek.days);
          const nRes = sumRange(m.id, nextWeek.days);
          const pQty = weekScope === 'this' ? tRes.plan : (weekScope === 'next' ? nRes.plan : (tRes.plan + nRes.plan));
          const dQty = weekScope === 'this' ? tRes.done : (weekScope === 'next' ? nRes.done : (tRes.done + nRes.done));
          if (pQty <= 0) return;

          const rate = Math.min(100, Math.round((dQty / pQty) * 100));
          const isDone = dQty >= pQty;
          const tagParts = [];
          if (tRes.plan > 0 && weekScope !== 'next') tagParts.push(`이번주 ${fmt(tRes.done)}/${fmt(tRes.plan)}`);
          if (nRes.plan > 0 && weekScope !== 'this') tagParts.push(`차주 ${fmt(nRes.done)}/${fmt(nRes.plan)}`);

          smtItems.push({
            weekTag: tRes.plan > 0 ? 'this' : 'next',
            weekLabel: tRes.plan > 0 && nRes.plan > 0 ? '이번주+차주' : (tRes.plan > 0 ? '이번주' : '차주'),
            line: 'SMT',
            name: `${m.model} (${m.code})`,
            sub: m.pcb || '-',
            planQty: pQty,
            doneQty: dQty,
            rate,
            certStage: isDone ? '이행완료' : (dQty > 0 ? '진행중' : '미착수'),
            certTone: isDone ? 'is-ok' : (dQty > 0 ? 'is-info' : 'is-warn'),
            isTodo: !isDone,
            isAlert: !isDone && tRes.plan > 0 && tRes.done < tRes.plan,
            note: tagParts.join(' · ')
          });
        });
      }
    } catch (e) { /* ignore */ }

    // 4) 코팅·수삽계획 (이번주 + 차주 + 미완료 지연)
    const coatingItems = [];
    try {
      const cItems = window.CoatingPlanModule && window.CoatingPlanModule.getItems ? window.CoatingPlanModule.getItems() : [];
      cItems.forEach(it => {
        if (!it) return;
        const ln = String(it.line || '감지기반').trim();
        if (!matchLine(ln)) return;
        const isGuide = ln === '유도등반';
        const refDate = it.inspectDate || it.reqDate || it.issueDate || it.topDate || it.botDate || it.pbaDate || it.insDate || it.date || '';

        let tag = '';
        let tagLabel = '';
        if (refDate && refDate >= thisWeek.startStr && refDate <= thisWeek.endStr) {
          tag = 'this'; tagLabel = '이번주';
        } else if (refDate && refDate >= nextWeek.startStr && refDate <= nextWeek.endStr) {
          tag = 'next'; tagLabel = '차주';
        } else if (refDate && refDate < thisWeek.startStr && !it.done) {
          tag = 'delay'; tagLabel = '지연';
        } else {
          return;
        }
        if (!inScope(tag)) return;

        const steps = [];
        if (isGuide) {
          steps.push({ label: '수삽', ok: !!(it.insDone || it.pbaInDone || it.done) });
        } else {
          steps.push({ label: 'PBA', ok: !!(it.pbaDone || it.pbaInDone || it.done) });
          if (it.sideMode === '양면') steps.push({ label: 'BOT', ok: !!(it.botDone || it.done) });
          steps.push({ label: 'TOP', ok: !!(it.topDone || it.done) });
        }
        const okSteps = steps.filter(s => s.ok).length;
        const rate = it.done ? 100 : Math.round((okSteps / steps.length) * 100);
        const qty = b.parseSafeInt(it.qty);

        coatingItems.push({
          weekTag: tag,
          weekLabel: `${tagLabel} (${refDate.slice(5)})`,
          line: ln,
          name: String(it.name || it.itemName || '-').trim(),
          sub: `${ln} · ${isGuide ? '수삽' : (it.sideMode || '단면')}`,
          planQty: qty,
          doneQty: it.done ? qty : 0,
          rate,
          certStage: it.done ? '이행완료' : (okSteps > 0 ? `진행중(${okSteps}/${steps.length})` : '미착수'),
          certTone: it.done ? 'is-ok' : (tag === 'delay' ? 'is-urgent' : (okSteps > 0 ? 'is-info' : 'is-warn')),
          isTodo: !it.done,
          isAlert: tag === 'delay' && !it.done,
          note: steps.map(s => `${s.label}:${s.ok ? '✓' : '·'}`).join(' ')
        });
      });
    } catch (e) { /* ignore */ }

    const summarize = (list, mode) => {
      const total = list.length;
      const doneCnt = list.filter(x => !x.isTodo).length;
      const alertCnt = list.filter(x => x.isAlert).length;
      const planSum = list.reduce((a, x) => a + (Number(x.planQty) || 0), 0);
      const doneSum = list.reduce((a, x) => a + (Number(x.doneQty) || 0), 0);
      const rate = planSum > 0 ? Math.min(100, Math.round((doneSum / planSum) * 100)) : (total > 0 ? Math.round((doneCnt / total) * 100) : 100);
      const unregCnt = list.filter(x => x.certStage === '미등록' || x.certStage === '미신청').length;
      const appliedCnt = list.filter(x => x.certStage === '검정신청됨' || x.certStage === '이행완료').length;
      return { total, doneCnt, alertCnt, planSum, doneSum, rate, unregCnt, appliedCnt, mode };
    };

    const boards = [
      { key: 'plan', title: '생산계획', tab: 'tab-plan', items: planItems, stats: summarize(planItems, 'cert') },
      { key: 'receiver', title: '수신기계획', tab: 'tab-receiver-plan', items: receiverItems, stats: summarize(receiverItems, 'cert') },
      { key: 'smt', title: 'SMT계획', tab: 'tab-smt-plan', items: smtItems, stats: summarize(smtItems, 'exec') },
      { key: 'coating', title: '코팅·수삽계획', tab: 'tab-coating-plan', items: coatingItems, stats: summarize(coatingItems, 'exec') }
    ];

    return { thisWeek, nextWeek, boards };
  }

  /* =====================================================================
   * 1. 현장 이슈 대시보드 데이터 수집 (6개 화면)
   * ===================================================================== */
  function collectAllScreenIssues() {
    const b = getBridge();
    if (!b) return [];
    const state = b.getState();
    const todayStr = b.getTodayDateString();
    const curYm = todayStr.slice(0, 7);
    const lineFilter = getLineFilterIssues();
    const matchLine = (ln) => lineFilter === 'ALL' || String(ln || '').trim() === lineFilter;
    const completedMap = b.aggregateCompletedByCertRow ? b.aggregateCompletedByCertRow() : {};
    const masterMap = new Map((state.certMasterItems || []).map(it => [String(it?.code || '').trim(), it]));

    // 1) 생산계획
    const planIssues = [];
    try {
      const pd = state.planData || b.getDefaultPlanData();
      const analytics = b.computeDashPlanAnalytics ? b.computeDashPlanAnalytics(pd, String(pd.year || todayStr.slice(0, 4)), Number(todayStr.slice(5, 7)), 'qty', lineFilter) : null;
      if (analytics && Array.isArray(analytics.itemSummaries)) {
        analytics.itemSummaries.forEach(s => {
          if (s.hasRisk && s.firstRiskWeek) {
            planIssues.push({
              sev: s.firstRiskWeek.stock < 0 ? 'urgent' : 'warn',
              type: '최소재고 미만 예상',
              item: `${s.item.name || s.item.code}`,
              sub: `${s.item.group || '-'} · ${s.item.code || '-'}`,
              ref: `${s.firstRiskWeek.id} (${s.firstRiskWeek.month}월)`,
              reason: `예상재고 ${fmt(s.firstRiskWeek.stock)} / 최소 ${fmt(s.minStock)} (-${fmt(s.firstRiskWeek.shortage)})`
            });
          }
        });
      }
      // 당월 검정 미등록 계획 품목
      const curW = (pd.weeks || []).find(w => w.month === Number(todayStr.slice(5, 7)));
      if (curW) {
        const regSet = new Set((state.certSavedRows || []).filter(r => r && r.sourceWeekId === curW.id).map(r => String(r.code || '').trim()));
        Object.entries(pd.rowsByCode || {}).forEach(([code, rowObj]) => {
          const it = masterMap.get(code);
          if (!it || !matchLine(it.group)) return;
          const pQty = b.parsePlanNum(rowObj?.weeks?.[curW.id]?.prod);
          if (pQty > 0 && !regSet.has(code)) {
            planIssues.push({
              sev: 'warn',
              type: '검정 미등록',
              item: b.getDisplayItemName(it) || code,
              sub: `${it.group || '-'} · ${code}`,
              ref: `${curW.id}`,
              reason: `생산계획 ${fmt(pQty)}개 있으나 검정 미등록`
            });
          }
        });
      }
    } catch (e) { /* ignore */ }

    // 2) 수신기계획
    const receiverIssues = [];
    if (matchLine('수신기반')) {
      (state.receiverPlanRows || []).forEach(r => {
        if (!r) return;
        const st = b.getReceiverPlanCertStatus(r);
        if (st.normStatus === '일정완료') return;
        const diff = addBusinessDaysDiff(todayStr, r.dueDate);
        if (r.dueDate && diff <= 5) {
          receiverIssues.push({
            sev: diff <= 0 ? 'urgent' : 'warn',
            type: diff <= 0 ? '납기 경과' : '납기 임박',
            item: r.name || r.code || '-',
            sub: `${r.site || '-'} · ${r.reqNo || '-'}`,
            ref: `납기 ${r.dueDate} (${diff <= 0 ? `D+${Math.abs(diff)}` : `D-${diff}`})`,
            reason: `현재 상태: ${st.label} · 로트 ${r.lotNo || '-'}`
          });
        } else if (!st.isSent) {
          receiverIssues.push({
            sev: 'info',
            type: '검정 미신청',
            item: r.name || r.code || '-',
            sub: `${r.site || '-'} · ${r.reqNo || '-'}`,
            ref: r.dueDate || '-',
            reason: `수신기 제작의뢰 미신청 (${fmt(r.qty)}EA)`
          });
        }
        if (b.isReceiverPlanSerialAnomaly && b.isReceiverPlanSerialAnomaly(r)) {
          receiverIssues.push({
            sev: 'warn',
            type: '로트/제조번호 이상',
            item: r.name || r.code || '-',
            sub: `${r.formatNo || '-'} · ${r.lotNo || '-'}`,
            ref: `${r.serialFrom || '-'} ~ ${r.serialTo || '-'}`,
            reason: '로트번호와 제조번호 불일치'
          });
        }
      });
    }

    // 3) SMT계획
    const smtIssues = [];
    try {
      const smtD = window.SmtPlanModule && window.SmtPlanModule.getData ? window.SmtPlanModule.getData() : null;
      if (smtD && smtD.monthly && smtD.monthly[curYm]) {
        const rows = smtD.monthly[curYm].rows || {};
        (smtD.models || []).forEach(m => {
          const rd = rows[m.id];
          if (!rd) return;
          const plan = Number(rd.plan) || 0;
          const actual = Number(rd.actual) || 0;
          if (plan > 0 && actual < plan) {
            smtIssues.push({
              sev: actual === 0 ? 'warn' : 'info',
              type: '당월 SMT 잔량',
              item: `${m.model} (${m.code})`,
              sub: m.pcb || '-',
              ref: curYm,
              reason: `계획 ${fmt(plan)} / 실적 ${fmt(actual)} (잔량 ${fmt(plan - actual)})`
            });
          }
        });
      }
      const invItems = window.SmtSubViewModule && window.SmtSubViewModule.getInvItems ? window.SmtSubViewModule.getInvItems() : [];
      const lotItems = window.SmtSubViewModule && window.SmtSubViewModule.getLotItems ? window.SmtSubViewModule.getLotItems() : [];
      const lotSum = new Map();
      lotItems.forEach(lt => {
        const ym = window.SmtSubViewModule.extractLotYm ? window.SmtSubViewModule.extractLotYm(lt) : '';
        if (lt.assyCode && ym) lotSum.set(`${lt.assyCode}::${ym}`, (lotSum.get(`${lt.assyCode}::${ym}`) || 0) + (Number(lt.qty) || 0));
      });
      const yNum = Number(todayStr.slice(0, 4)) || 2026;
      invItems.forEach(inv => {
        let pTtl = 0, sTtl = 0;
        for (let mo = 1; mo <= 12; mo++) {
          const ym = `${yNum}-${String(mo).padStart(2, '0')}`;
          const lVal = inv.assyCode ? lotSum.get(`${inv.assyCode}::${ym}`) : undefined;
          pTtl += lVal !== undefined ? lVal : (Number((inv.smtProd || {})[ym]) || 0);
          sTtl += Number((inv.ship || {})[ym]) || 0;
        }
        const curStock = (Number(inv.baseStock) || 0) + pTtl - sTtl;
        const nextPlan = Number((inv.plan || {})[`${yNum + 1}-01`]) || 0;
        const diff = curStock - nextPlan;
        if (diff < 0) {
          smtIssues.push({
            sev: 'urgent',
            type: 'SMT 재고 부족',
            item: `${inv.modelName} (${inv.assyCode || '-'})`,
            sub: `현재고 ${fmt(curStock)} / 익년1월 계획 ${fmt(nextPlan)}`,
            ref: `${yNum}년 과부족`,
            reason: `재고 부족 ${fmt(diff)} EA`
          });
        }
      });
    } catch (e) { /* ignore */ }

    // 4) 코팅·수삽계획
    const coatingIssues = [];
    try {
      const cItems = window.CoatingPlanModule && window.CoatingPlanModule.getItems ? window.CoatingPlanModule.getItems() : [];
      cItems.forEach(it => {
        if (!it || it.done) return;
        const isGuide = String(it.line || '').trim() === '유도등반';
        if (!matchLine(it.line || '감지기반')) return;
        const dispItemName = String(it.name || it.itemName || '-').trim() || '-';
        const issueDt = it.reqDate || it.issueDate || it.date || '';
        if (isGuide) {
          const insDt = it.insDate || it.pbaInDate || it.date || '';
          const insDone = !!(it.insDone || it.pbaInDone);
          if (insDt && insDt < todayStr && !insDone) {
            coatingIssues.push({
              sev: 'urgent',
              type: '유도등 수삽 지연',
              item: dispItemName,
              sub: `유도등반 · ${fmt(it.qty)}EA`,
              ref: `수삽 ${insDt}`,
              reason: `예정일 경과 (${addBusinessDaysDiff(insDt, todayStr)}일 지연)`
            });
          } else if (!issueDt) {
            coatingIssues.push({
              sev: 'info',
              type: '불출일 미배정',
              item: dispItemName,
              sub: `유도등반 · 검정 ${it.inspectDate || '-'}`,
              ref: '미배정',
              reason: '불출/수삽 일정 미배정'
            });
          }
        } else {
          const delays = [];
          const pbaDt = it.pbaDate || it.pbaInDate || '';
          const pbaDone = !!(it.pbaDone || it.pbaInDone);
          if (pbaDt && pbaDt < todayStr && !pbaDone) delays.push(`PBA입고(${pbaDt})`);
          if (it.sideMode === '양면' && it.botDate && it.botDate < todayStr && !it.botDone) delays.push(`BOT(${it.botDate})`);
          if (it.topDate && it.topDate < todayStr && !it.topDone) delays.push(`TOP(${it.topDate})`);
          if (delays.length > 0) {
            coatingIssues.push({
              sev: 'urgent',
              type: '감지기 코팅/입고 지연',
              item: `${dispItemName} (${it.sideMode || it.side || '단면'})`,
              sub: `감지기반 · ${fmt(it.qty)}EA`,
              ref: `검정 ${it.inspectDate || '-'}`,
              reason: `미완료 지연: ${delays.join(', ')}`
            });
          } else if (!issueDt) {
            coatingIssues.push({
              sev: 'info',
              type: '불출일 미배정',
              item: dispItemName,
              sub: `감지기반 · 검정 ${it.inspectDate || '-'}`,
              ref: '미배정',
              reason: '불출/코팅 일정 미배정'
            });
          }
        }
      });
    } catch (e) { /* ignore */ }

    // 5) 검정·이상점검
    const certIssues = [];
    (state.certSavedRows || []).forEach(r => {
      if (!r) return;
      const ln = String(r.group || '').trim();
      if (!matchLine(ln)) return;
      const effSt = b.getEffectiveCertRowStatus(r, completedMap);
      if (effSt === '일정완료') return;
      const diff = addBusinessDaysDiff(todayStr, r.inspectDate || r.weekDate);
      if (effSt === '부적합') {
        certIssues.push({
          sev: 'urgent',
          type: '검정 부적합',
          item: `${r.name || r.code || '-'}`,
          sub: `${ln} · 로트 ${r.lotNo || '-'}`,
          ref: r.inspectDate || r.weekDate || '-',
          reason: `부적합 판정 (${fmt(r.qty)}EA)`
        });
      } else if ((r.inspectDate || r.weekDate) && diff <= 5) {
        certIssues.push({
          sev: diff <= 0 ? 'urgent' : 'warn',
          type: diff <= 0 ? '주차경과 미완료' : '수검일 임박',
          item: `${r.name || r.code || '-'}`,
          sub: `${ln} · 로트 ${r.lotNo || '-'}`,
          ref: `${r.inspectDate || r.weekDate} (${diff <= 0 ? `D+${Math.abs(diff)}` : `D-${diff}`})`,
          reason: `현재 상태: ${effSt} (${fmt(r.qty)}EA)`
        });
      }
    });

    // 6) 품질·생산일보
    const qualityIssues = [];
    (state.certSavedRows || []).forEach(r => {
      if (!r) return;
      const ln = String(r.group || '').trim();
      if (!matchLine(ln)) return;
      const effSt = b.getEffectiveCertRowStatus(r, completedMap);
      if (effSt === '실적완료') {
        qualityIssues.push({
          sev: 'warn',
          type: '품질검사 대기',
          item: `${r.name || r.code || '-'}`,
          sub: `${ln} · 로트 ${r.lotNo || '-'}`,
          ref: r.inspectDate || r.weekDate || '-',
          reason: `생산실적 완료됨 — 품질검사/최종완료 처리 필요 (${fmt(r.qty)}EA)`
        });
      }
    });
    const dayStatus = typeof window.getAttendanceDayStatus === 'function' ? window.getAttendanceDayStatus(todayStr) : null;
    const isTodayOff = dayStatus ? !!dayStatus.isOffDay : (() => {
      const dow = new Date(`${todayStr}T00:00:00`).getDay();
      return dow === 0 || dow === 6 || !!(window.KR_HOLIDAYS && window.KR_HOLIDAYS[todayStr]);
    })();
    if (!isTodayOff) {
      const prodLines = lineFilter === 'ALL' ? ['감지기반', '유도등반', '수신기반'] : [lineFilter];
      const dailyReports = Array.isArray(state.dailyReports) ? state.dailyReports : [];
      prodLines.forEach(ln => {
        const hasToday = dailyReports.some(dr => dr && dr.date === todayStr && dr.line === ln);
        if (!hasToday) {
          qualityIssues.push({
            sev: 'info',
            type: '금일 생산일보 미작성',
            item: `${ln} 생산일보`,
            sub: todayStr,
            ref: '금일',
            reason: `${todayStr} 일자 ${ln} 생산일보가 아직 저장되지 않았습니다.`
          });
        }
      });
    }

    return [
      { key: 'plan', title: '생산계획', tab: 'tab-plan', items: planIssues, desc: '재고부족 · 검정미등록' },
      { key: 'receiver', title: '수신기계획', tab: 'tab-receiver-plan', items: receiverIssues, desc: '납기임박 · 미신청 · 시리얼' },
      { key: 'smt', title: 'SMT계획', tab: 'tab-smt-plan', items: smtIssues, desc: '당월잔량 · 재고과부족' },
      { key: 'coating', title: '코팅·수삽', tab: 'tab-coating-plan', items: coatingIssues, desc: '코팅/수삽 지연 · 미배정' },
      { key: 'cert', title: '검정·이상점검', tab: 'tab-certification', items: certIssues, desc: '주차경과 · 수검임박 · 부적합' },
      { key: 'quality', title: '품질·생산일보', tab: 'tab-quality', items: qualityIssues, desc: '품검대기 · 일보미작성' }
    ];
  }

  function getCachedScreenIssues() {
    const b = getBridge();
    const st = b ? b.getState() : {};
    const key = `${activeWeekScope}::${(st.workers || []).length}::${(st.attendanceRecords || []).length}::${(st.certSavedRows || []).length}`;
    const now = Date.now();
    if (issuesDataCache.value && issuesDataCache.key === key && (now - issuesDataCache.ts) < CACHE_TTL_MS) {
      return issuesDataCache.value;
    }
    const value = collectConsoleBundle(activeWeekScope);
    issuesDataCache = { key, ts: now, value };
    return value;
  }

  function syncHeaderWeekButtons() {
    document.querySelectorAll('#dash-issue-week-filters [data-dv2-header-week]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.dv2HeaderWeek === activeWeekScope);
    });
  }

  function getActionCategoryLabel(it) {
    if (!it) return '-';
    if (it.category) return it.category;
    if (activePipelineStage === 'ALL') {
      if (it.stage === 'insp') return '생산실적';
      if (it.stage === 'daily') return '생산일보';
      if (it.stage === 'quality') return '품질검사';
    }
    return '-';
  }

  function getFilteredActionRows(bundle) {
    const raw = (bundle.stageItems && bundle.stageItems[activePipelineStage]) ? bundle.stageItems[activePipelineStage] : [];
    const q = activeIssueSearch.trim().toLowerCase();
    return raw.filter(it => {
      if (activePipelineStage === 'plan' && activePlanSubChip !== 'ALL' && it.subType !== activePlanSubChip) return false;
      const cat = getActionCategoryLabel(it);
      if (q && !`${cat} ${it.line} ${it.code || ''} ${it.lotNo || ''} ${it.name} ${it.sub} ${it.status} ${it.detail}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }

  function buildActionRowsHtml(rows) {
    if (!rows || rows.length === 0) {
      return '<tr><td colspan="9" class="text-center" style="padding:28px;color:var(--text-muted);">해당 조건의 조치 항목이 없습니다.</td></tr>';
    }
    return rows.slice(0, 120).map((it, idx) => `
      <tr class="dv2-click-row" data-dv2-action-idx="${idx}" data-dv2-goto-tab="${esc(it.tab)}" data-dv2-ctx-line="${esc(it.ctx?.line || '')}" data-dv2-ctx-sub="${esc(it.ctx?.subMode || '')}">
        <td style="font-size:12px;color:var(--text-sub);">${esc(getActionCategoryLabel(it))}</td>
        <td class="font-bold">${esc(it.line || '-')}</td>
        <td class="dv2-num" style="font-size:12px;">${esc(it.code || '-')}</td>
        <td class="font-bold">${esc(it.name || '-')}</td>
        <td class="dv2-num">${esc(it.lotNo || '-')}</td>
        <td class="dv2-num">${esc(it.qtyText)}</td>
        <td><span class="dv2-sev-pill ${it.tone}"><span class="dv2-sev-dot"></span>${esc(it.status)}</span></td>
        <td class="dv2-num" style="font-size:12px;">${esc(it.dueText)}</td>
        <td style="font-size:12px;color:var(--text-sub);">${esc(it.detail)}</td>
      </tr>
    `).join('');
  }

  function updateStageAndGridDOM() {
    const bundle = getCachedScreenIssues();
    if (!bundle) return;
    document.querySelectorAll('.dv2-pipe-card[data-dv2-stage]').forEach(el => {
      el.classList.toggle('is-active', el.dataset.dv2Stage === activePipelineStage);
    });
    const titleEl = document.getElementById('dv2-action-grid-title');
    const chipsEl = document.getElementById('dv2-plan-sub-chips');
    const clearBtn = document.getElementById('btn-dv2-clear-stage');
    const tbody = document.getElementById('dv2-action-tbody');
    const rows = getFilteredActionRows(bundle);
    const stageObj = bundle.pipelineStages.find(s => s.key === activePipelineStage);
    if (titleEl) titleEl.textContent = `${stageObj ? `${stageObj.title} 조치 항목` : '전 공정 주요 조치 항목'} (${fmt(rows.length)}건)`;
    if (chipsEl) {
      chipsEl.style.display = activePipelineStage === 'plan' ? 'inline-flex' : 'none';
      chipsEl.querySelectorAll('[data-dv2-plan-chip]').forEach(c => c.classList.toggle('active', c.dataset.dv2PlanChip === activePlanSubChip));
    }
    if (clearBtn) clearBtn.style.display = activePipelineStage !== 'ALL' ? '' : 'none';
    if (tbody) tbody.innerHTML = buildActionRowsHtml(rows);
  }

  function updateActionGridTbodyDOM() {
    const bundle = getCachedScreenIssues();
    if (!bundle) return;
    const rows = getFilteredActionRows(bundle);
    const titleEl = document.getElementById('dv2-action-grid-title');
    const tbody = document.getElementById('dv2-action-tbody');
    const stageObj = bundle.pipelineStages.find(s => s.key === activePipelineStage);
    if (titleEl) titleEl.textContent = `${stageObj ? `${stageObj.title} 조치 항목` : '전 공정 주요 조치 항목'} (${fmt(rows.length)}건)`;
    if (tbody) tbody.innerHTML = buildActionRowsHtml(rows);
  }

  function renderDrawerDOM() {
    const root = document.getElementById('dv2-drawer-root');
    if (!root) return;
    if (!drawerState.type || !drawerState.key) {
      root.classList.remove('is-open');
      return;
    }
    const bundle = getCachedScreenIssues();
    if (!bundle) return;

    let innerHtml = '';
    if (drawerState.type === 'line') {
      const lineRow = bundle.lineLiveRows.find(l => l.key === drawerState.key);
      if (!lineRow) return;
      const switcherHtml = bundle.lineLiveRows.map(l => `
        <button type="button" class="dv2-drawer-switch-pill ${l.key === lineRow.key ? 'active' : ''}" data-dv2-open-line="${esc(l.key)}">${esc(l.label)}</button>
      `).join('');
      const isCertLine = ['감지기반', '유도등반', '수신기반'].includes(lineRow.key);
      const f = drawerState.filter || 'ALL';
      const items = (lineRow.items || []).filter(it => {
        if (f === 'ALL') return true;
        if (isCertLine) return it.certStageKey === f;
        if (f === 'PROG') return !it.isDone && !it.isWarn;
        if (f === 'WARN') return !it.isDone && it.isWarn;
        if (f === 'DONE') return it.isDone;
        return true;
      });
      const goTab = lineRow.key === '수신기반' ? 'tab-receiver-plan' : (lineRow.key === 'SMT' ? 'tab-smt-plan' : (lineRow.key === '코팅·수삽' ? 'tab-coating-plan' : 'tab-production'));
      const cc = lineRow.certCounts || {};
      const filterDefs = isCertLine ? [
        { k: 'ALL', l: `전체 (${lineRow.items.length})` },
        { k: 'reg', l: `검정등록 (${cc.reg || 0})` },
        { k: 'applied', l: `검정신청 (${cc.applied || 0})` },
        { k: 'perfDone', l: `실적완료 (${cc.perfDone || 0})` },
        { k: 'schedDone', l: `일정완료 (${cc.schedDone || 0})` }
      ] : [
        { k: 'ALL', l: '전체' },
        { k: 'PROG', l: '진행중' },
        { k: 'WARN', l: '주의·대기' },
        { k: 'DONE', l: '완료' }
      ];

      innerHtml = `
        <div class="dv2-drawer-head">
          <div class="dv2-drawer-switcher">${switcherHtml}</div>
          <button type="button" class="dv2-drawer-close" id="btn-dv2-drawer-close" title="닫기 (ESC)">✕</button>
        </div>
        <div class="dv2-drawer-title-row">
          <div>
            <h3>${esc(lineRow.label)} 품목별 진행 상태 (${fmt(lineRow.items.length)}건)</h3>
            <div class="dv2-drawer-sub">${esc(lineRow.attText)} · 합계 <b class="dv2-num">${fmt(lineRow.actualQty)} / ${fmt(lineRow.targetQty)} EA</b> (${lineRow.rate}%)${lineRow.todayQty > 0 ? ` · 금일 <b class="dv2-num">+${fmt(lineRow.todayQty)} EA</b>` : ''}</div>
          </div>
        </div>
        <div class="dv2-drawer-filters">
          ${filterDefs.map(c => `<button type="button" class="dash-filter-chip ${f === c.k ? 'active' : ''}" data-dv2-drawer-filter="${c.k}">${c.l}</button>`).join('')}
        </div>
        <div class="dv2-drawer-body">
          ${items.length > 0 ? items.slice(0, 100).map(it => `
            <div class="dv2-drawer-item-card" data-dv2-goto-tab="${esc(it.tab)}" data-dv2-ctx-line="${esc(it.ctx?.line || '')}">
              <div class="dv2-drawer-item-top">
                <div>
                  <div class="dv2-drawer-item-name">${esc(it.name)}</div>
                  <div class="dv2-drawer-item-sub">${esc(it.sub)}</div>
                </div>
                <span class="dv2-sev-pill ${it.tone}"><span class="dv2-sev-dot"></span>${esc(it.status)}</span>
              </div>
              <div class="dv2-drawer-item-prog">
                <div class="dv2-prog-track"><div class="dv2-prog-fill ${it.rate >= 100 ? 'is-ok' : (it.tone === 'is-urgent' ? 'is-urgent' : '')}" style="width:${it.rate}%"></div></div>
                <span class="dv2-num dv2-drawer-item-pct">${it.rate}%</span>
                <span class="dv2-num dv2-drawer-item-qty">${fmt(it.actualQty)} / ${fmt(it.targetQty)} EA</span>
              </div>
            </div>
          `).join('') : '<div class="dash-empty" style="padding:36px;">해당 조건의 품목이 없습니다.</div>'}
        </div>
        <div class="dv2-drawer-foot">
          <button type="button" class="btn btn-sm btn-outline" id="btn-dv2-drawer-close-foot">닫기</button>
          <button type="button" class="btn btn-sm btn-primary" data-dv2-goto-tab="${goTab}">${lineRow.key === 'SMT' || lineRow.key === '코팅·수삽' || lineRow.key === '수신기반' ? `${lineRow.label} 이동` : '생산일보 등록'}</button>
        </div>
      `;
    } else if (drawerState.type === 'erp') {
      const erp = bundle.erpList.find(x => x.key === drawerState.key);
      if (!erp) return;
      innerHtml = `
        <div class="dv2-drawer-head">
          <div class="dv2-summary-strip">
            <span class="dv2-morph-badge">${esc(erp.label)}</span>
            <span class="dv2-erp-badge ${erp.tone}">${esc(erp.badge)}</span>
          </div>
          <button type="button" class="dv2-drawer-close" id="btn-dv2-drawer-close" title="닫기 (ESC)">✕</button>
        </div>
        <div class="dv2-drawer-title-row">
          <div>
            <h3>ERP 엑셀 대사 상세</h3>
            <div class="dv2-drawer-sub">${esc(erp.covText || '-')} · ${esc(erp.uploadedAt ? `업로드 ${erp.uploadedAt}${erp.userName ? ` (${erp.userName})` : ''}` : '업로드 이력 없음')}</div>
          </div>
        </div>
        <div class="dv2-drawer-body" style="overflow:hidden; padding:12px 18px;">
          ${(erp.mismatches && erp.mismatches.length > 0) ? `
            <div class="dv2-table-scroll" style="max-height:100%; flex:1;">
              <table class="dash-issue-table dv2-table">
                <thead>
                  <tr>
                    <th>품목 / 항목</th>
                    <th>현재 화면 데이터</th>
                    <th>ERP 엑셀</th>
                    <th>차이 사유</th>
                  </tr>
                </thead>
                <tbody>
                  ${erp.mismatches.slice(0, 120).map(m => `
                    <tr>
                      <td><div style="font-weight:700;">${esc(m.item)}</div><div style="font-size:11px;color:var(--text-muted);">${esc(m.sub)}</div></td>
                      <td>${esc(m.pmsVal)}</td>
                      <td>${esc(m.erpVal)}</td>
                      <td style="color:#dc2626;font-weight:600;">${esc(m.reason)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="dash-empty" style="padding:36px;">현재 불일치·누락 건이 없습니다.</div>'}
        </div>
        <div class="dv2-drawer-foot">
          <button type="button" class="btn btn-sm btn-outline" id="btn-dv2-drawer-close-foot">닫기</button>
          <button type="button" class="btn btn-sm btn-primary" data-dv2-goto-tab="${esc(erp.tab)}">${esc(erp.label)} 화면 이동 →</button>
        </div>
      `;
    }

    const panelEl = root.querySelector('.dv2-drawer-panel');
    if (panelEl) panelEl.innerHTML = innerHtml;
    requestAnimationFrame(() => root.classList.add('is-open'));
  }

  function closeDrawerDOM() {
    drawerState = { type: '', key: '', filter: 'ALL' };
    const root = document.getElementById('dv2-drawer-root');
    if (root) root.classList.remove('is-open');
  }

  function renderIssues() {
    const host = document.getElementById('dash-view-issues');
    if (!host) return;
    syncHeaderWeekButtons();
    const bundle = getCachedScreenIssues();
    if (!bundle) return;

    const { erpList, pipelineStages, lineLiveRows, attendance } = bundle;
    const toneRank = { 'is-urgent': 0, 'is-warn': 1, 'is-none': 2, 'is-ok': 3 };
    const sortedErp = [...erpList].sort((a, b) => (toneRank[a.tone] ?? 9) - (toneRank[b.tone] ?? 9));
    const rows = getFilteredActionRows(bundle);
    const activeStageObj = pipelineStages.find(s => s.key === activePipelineStage);

    host.innerHTML = `
      <div class="dv2-console-root" id="dv2-console-root">
        <!-- Zone 1: 5단계 생산 파이프라인 -->
        <div class="dv2-pipe-bar">
          ${pipelineStages.map(st => `
            <button type="button" class="dv2-pipe-card ${activePipelineStage === st.key ? 'is-active' : ''}" data-dv2-stage="${st.key}">
              <div class="dv2-pipe-top">
                <span class="dv2-pipe-num">${st.num} · ${esc(st.title)}</span>
                <span class="dv2-pipe-chevron">›</span>
              </div>
              <div class="dv2-pipe-bottom">
                <strong class="dv2-num">${esc(st.sub)}</strong>
                <span class="dv2-pipe-pill ${st.tone}">${esc(st.badge)}</span>
              </div>
            </button>
          `).join('')}
        </div>

        <!-- Zone 2: 좌측 선택 단계 조치 항목 그리드 (68%) | 우측 ERP 엑셀 8종 (32%) -->
        <div class="dv2-asymmetric-row">
          <section class="dv2-card dv2-grid-card">
            <div class="dv2-card-head">
              <div class="dv2-summary-strip">
                <strong id="dv2-action-grid-title">${esc(activeStageObj ? `${activeStageObj.title} 조치 항목` : '전 공정 주요 조치 항목')} (${fmt(rows.length)}건)</strong>
                <div class="dv2-sev-chips" id="dv2-plan-sub-chips" style="display:${activePipelineStage === 'plan' ? 'inline-flex' : 'none'};">
                  <button type="button" class="dash-filter-chip ${activePlanSubChip === 'ALL' ? 'active' : ''}" data-dv2-plan-chip="ALL">전체</button>
                  <button type="button" class="dash-filter-chip ${activePlanSubChip === 'unreg' ? 'active' : ''}" data-dv2-plan-chip="unreg">미신청·지연</button>
                  <button type="button" class="dash-filter-chip ${activePlanSubChip === 'changed' ? 'active' : ''}" data-dv2-plan-chip="changed">계획 변경</button>
                </div>
                <button type="button" class="btn btn-xs btn-outline" id="btn-dv2-clear-stage" style="display:${activePipelineStage !== 'ALL' ? '' : 'none'};">전체 보기 ✕</button>
              </div>
              <input type="text" id="dv2-issue-search" class="form-input form-input-sm" placeholder="품명, 로트, 상태 검색..." value="${esc(activeIssueSearch)}" style="width:210px;">
            </div>
            <div class="dv2-table-scroll dv2-console-scroll">
              <table class="dash-issue-table dv2-table">
                <thead>
                  <tr>
                    <th style="width:78px;">구분</th>
                    <th style="width:78px;">반</th>
                    <th style="width:110px;">품목코드</th>
                    <th style="min-width:150px;">품명</th>
                    <th style="width:90px;">로트</th>
                    <th style="width:86px;">수량</th>
                    <th style="width:96px;">상태</th>
                    <th style="width:88px;">기한</th>
                    <th style="min-width:160px;">조치내용</th>
                  </tr>
                </thead>
                <tbody id="dv2-action-tbody">${buildActionRowsHtml(rows)}</tbody>
              </table>
            </div>
          </section>

          <aside class="dv2-card dv2-erp-card-list">
            <div class="dv2-card-head">
              <strong>ERP 엑셀 현황 (8종)</strong>
              <button type="button" class="btn btn-xs btn-primary" id="btn-dv2-open-erp-upload">업로드</button>
            </div>
            <div class="dv2-erp-compact-list">
              ${sortedErp.map(it => `
                <button type="button" class="dv2-erp-compact-row" data-dv2-open-erp="${esc(it.key)}" title="${esc(it.covText)}">
                  <span class="dv2-rail-dot ${it.tone}"></span>
                  <span class="dv2-erp-compact-name">${esc(it.label)}</span>
                  <span class="dv2-erp-badge ${it.tone}">${esc(it.badge)}</span>
                  <span class="dv2-num dv2-erp-compact-dt">${esc(it.uploadedAt ? it.uploadedAt.slice(5, 10) : '-')}</span>
                </button>
              `).join('')}
            </div>
          </aside>
        </div>

        <!-- Zone 3: 좌측 반별 라이브 현황 (68%) | 우측 근태현황 (32%) -->
        <div class="dv2-asymmetric-row">
          <section class="dv2-card dv2-lines-card">
            <div class="dv2-card-head">
              <div>
                <strong>반별 라이브 현황</strong>
                <span class="dv2-head-hint">클릭하여 품목별 진행률 상세 확인</span>
              </div>
              <span class="dv2-head-hint">5개 생산·공정 반</span>
            </div>
            <div class="dv2-lines-table">
              <div class="dv2-lines-hdr">
                <span>작업반 · 출근</span>
                <span>생산량 (실적/목표)</span>
                <span>진척률</span>
                <span>실시간 상태</span>
                <span>주요 병목 · 검정 요약</span>
              </div>
              ${lineLiveRows.map(lr => `
                <button type="button" class="dv2-line-row" data-dv2-open-line="${esc(lr.key)}" data-hover-line="${esc(lr.key)}">
                  <div class="dv2-line-col-name">
                    <strong>${esc(lr.label)}</strong>
                    <span>${esc(lr.attText)}</span>
                  </div>
                  <div class="dv2-line-col-qty dv2-num">
                    <strong>${fmt(lr.actualQty)} / ${fmt(lr.targetQty)} EA</strong>
                    <span>${lr.todayQty > 0 ? `금일 +${fmt(lr.todayQty)} EA` : '금일 실적 없음'}</span>
                  </div>
                  <div class="dv2-line-col-prog">
                    <span class="dv2-num dv2-line-pct ${lr.statusTone}">${lr.targetQty > 0 ? `${lr.rate}%` : '-'}</span>
                    <div class="dv2-prog-track"><div class="dv2-prog-fill ${lr.rate >= 100 ? 'is-ok' : (lr.statusTone === 'is-urgent' ? 'is-urgent' : '')}" style="width:${lr.rate}%"></div></div>
                  </div>
                  <div><span class="dv2-sev-pill ${lr.statusTone}"><span class="dv2-sev-dot"></span>${esc(lr.statusText)}</span></div>
                  <div class="dv2-line-col-note">${esc(lr.bottleneckText)}</div>
                </button>
              `).join('')}
            </div>
          </section>

          <aside class="dv2-card dv2-att-card">
            <div class="dv2-card-head">
              <div>
                <strong>근태현황</strong>
                <span class="dv2-att-pill dv2-num">${attendance.isTodayOff ? `총 ${attendance.total}명` : `출근 ${attendance.present}/${attendance.total}명`}</span>
              </div>
              <span class="dv2-num dv2-att-rate" style="${attendance.isTodayOff ? 'color:var(--text-muted);' : ''}">${attendance.isTodayOff ? '금일 휴무일' : `출근율 ${attendance.rate}%`}</span>
            </div>
            <div class="dv2-att-list">
              ${attendance.teams.map(tm => {
                const mappedLine = tm.line === 'SMT반' ? 'SMT' : (['감지기반', '유도등반', '수신기반', 'SMT'].includes(tm.line) ? tm.line : '');
                const actionAttr = mappedLine ? `data-dv2-open-line="${esc(mappedLine)}" data-hover-line="${esc(mappedLine)}"` : `data-dv2-goto-tab="tab-attendance"`;
                const rightCntHtml = attendance.isTodayOff
                  ? `<span>총 <b>${tm.total}</b>명</span><span class="dv2-erp-badge is-none">휴무</span>`
                  : `<span><b>${tm.present}</b> / ${tm.total}명</span><span class="dv2-erp-badge ${tm.offCount > 0 ? 'is-warn' : 'is-ok'}">${tm.offCount > 0 ? `휴가 ${tm.offCount}` : '전원 출근'}</span>`;
                return `
                <button type="button" class="dv2-att-row" ${actionAttr}>
                  <div class="dv2-att-left">
                    <strong>${esc(tm.line)}</strong>
                    <span>${esc(tm.notes.length > 0 ? tm.notes.slice(0, 2).join(', ') : (attendance.isTodayOff ? '주말/휴무일' : '전원 출근 · 정상 가동'))}</span>
                  </div>
                  <div class="dv2-att-right dv2-num">${rightCntHtml}</div>
                </button>`;
              }).join('')}
            </div>
            <div class="dv2-att-foot">
              <span>${esc(attendance.allNotes?.length ? attendance.allNotes.slice(0, 3).join(' · ') : (attendance.isTodayOff ? '금일 휴무일' : '특이사항 없음'))}</span>
              <button type="button" class="dv2-link-btn" data-dv2-goto-tab="tab-attendance">근태관리 →</button>
            </div>
          </aside>
        </div>

        <!-- 우측 슬라이드오버 서랍 (레이아웃 밀림 없음) -->
        <div class="dv2-drawer-root ${drawerState.type ? 'is-open' : ''}" id="dv2-drawer-root">
          <div class="dv2-drawer-backdrop" id="dv2-drawer-backdrop"></div>
          <div class="dv2-drawer-panel" role="dialog" aria-modal="true"></div>
        </div>
      </div>
    `;

    if (drawerState.type && drawerState.key) {
      renderDrawerDOM();
    }
  }

  /* =====================================================================
   * 2. 통합 KPI 대시보드 (전체 통합 요약 + 5개 화면 품목별 고밀도 차트)
   * ===================================================================== */
  const BIZ_TEAM_DEFS = [
    { key: 'sales', label: '판매팀', color: '#10b981' },
    { key: 'marketing', label: '영업팀', color: '#f59e0b' },
    { key: 'construct', label: '시공팀', color: '#06b6d4' },
    { key: 'special', label: '특수사업팀', color: '#ec4899' },
    { key: 'vina', label: '금성비나', color: '#8b5cf6' }
  ];

  function getBizItems(yearNum, unit, lineFilter) {
    const bp = window.BizPlanModule || window.BizPlan;
    if (!bp || typeof bp.getYearProdItemsBreakdown !== 'function') return [];
    const ver = typeof bp.getVersion === 'function' ? bp.getVersion() : 'h1';
    const raw = bp.getYearProdItemsBreakdown(yearNum || new Date().getFullYear(), ver) || [];
    return raw
      .filter(it => !lineFilter || lineFilter === 'ALL' || String(it.line || '').trim() === lineFilter)
      .map(it => {
        const months = Array.isArray(it.byMonth)
          ? it.byMonth.map(m => unit === 'amount' ? (Number(m?.amt) || 0) : (Number(m?.qty) || 0))
          : (Array.isArray(it.months) ? it.months.map(v => Number(v) || 0) : Array(12).fill(0));
        const teamMonths = {};
        BIZ_TEAM_DEFS.forEach(td => {
          const arr = it.byTeam && Array.isArray(it.byTeam[td.key]) ? it.byTeam[td.key] : null;
          teamMonths[td.key] = arr
            ? arr.map(m => unit === 'amount' ? (Number(m?.amt) || 0) : (Number(m?.qty) || 0))
            : Array(12).fill(0);
        });
        return { ...it, months, teamMonths };
      });
  }

  function getKpiMonthlyBizData(yearNum, unit, lineFilter) {
    const res = Array(12).fill(0);
    getBizItems(yearNum, unit, lineFilter).forEach(it => {
      for (let i = 0; i < 12; i++) res[i] += Number(it.months[i]) || 0;
    });
    return res;
  }

  function getKpiSmtModelSeries(yearStr, lineFilter) {
    const smtD = window.SmtPlanModule && window.SmtPlanModule.getData ? window.SmtPlanModule.getData() : { models: [], monthly: {} };
    const lotItems = window.SmtSubViewModule && window.SmtSubViewModule.getLotItems ? window.SmtSubViewModule.getLotItems() : [];
    const invItems = window.SmtSubViewModule && window.SmtSubViewModule.getInvItems ? window.SmtSubViewModule.getInvItems() : [];

    const lotByCodeYm = new Map();
    lotItems.forEach(lt => {
      const ym = window.SmtSubViewModule.extractLotYm ? window.SmtSubViewModule.extractLotYm(lt) : '';
      const code = String(lt.assyCode || '').trim();
      if (!code || !ym.startsWith(yearStr)) return;
      lotByCodeYm.set(`${code}::${ym}`, (lotByCodeYm.get(`${code}::${ym}`) || 0) + (Number(lt.qty) || 0));
    });

    const invByCode = new Map(invItems.filter(x => x.assyCode).map(x => [String(x.assyCode).trim(), x]));
    const models = (smtD.models || []).map(m => {
      const planArr = Array(12).fill(0);
      const lotArr = Array(12).fill(0);
      const shipArr = Array(12).fill(0);
      let ttlPlan = 0, ttlLot = 0;
      for (let mo = 1; mo <= 12; mo++) {
        const ym = `${yearStr}-${String(mo).padStart(2, '0')}`;
        const rd = smtD.monthly && smtD.monthly[ym] && smtD.monthly[ym].rows ? smtD.monthly[ym].rows[m.id] : null;
        const p = Number(rd?.plan) || 0;
        const l = lotByCodeYm.get(`${m.code}::${ym}`) || (Number(rd?.actual) || 0);
        const inv = invByCode.get(String(m.code || '').trim());
        const sh = inv ? (Number((inv.ship || {})[ym]) || 0) : 0;
        planArr[mo - 1] = p;
        lotArr[mo - 1] = l;
        shipArr[mo - 1] = sh;
        ttlPlan += p;
        ttlLot += l;
      }
      return { key: m.id, name: `${m.model} (${m.code})`, sub: m.pcb || m.code, code: m.code, planArr, lotArr, shipArr, ttlPlan, ttlLot };
    }).filter(x => x.ttlPlan > 0 || x.ttlLot > 0);

    return { models, lotItems, invItems, smtD };
  }

  function renderKpi(opts = {}) {
    const partialChartOnly = !!(opts && opts.partialChartOnly);
    const host = document.getElementById('dash-view-kpi');
    if (!host) return;
    const b = getBridge();
    if (!b) return;
    if (typeof b.populateDashKpiFilters === 'function') b.populateDashKpiFilters();
    const state = b.getState();
    const pd = state.planData || b.getDefaultPlanData();
    const targetYear = String(state.dashboardKpiYear || pd.year || new Date().getFullYear());
    const targetMonth = Math.min(12, Math.max(1, parseInt(state.dashboardKpiMonth, 10) || (new Date().getMonth() + 1)));
    const unit = state.dashboardKpiUnit === 'amount' ? 'amount' : 'qty';
    const lineFilter = getLineFilterKpi();
    const unitLabel = unit === 'amount' ? '백만원' : 'EA';
    const fmtM = (v) => {
      const n = Number(v) || 0;
      if (unit !== 'amount') return fmt(n);
      const m = n / 1000000;
      if (Math.abs(m) >= 10 || m === 0) return Math.round(m).toLocaleString('ko-KR');
      return m.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    };
    const fmtSignedM = (v) => {
      const n = Number(v) || 0;
      if (n > 0) return `+${fmtM(n)}`;
      if (n < 0) return fmtM(n);
      return '0';
    };
    const fmtVal = (v) => unit === 'amount' ? `${fmtM(v)}백만원` : `${fmt(v)}`;

    // 1. 각 화면 데이터 집계 (캐시 활용)
    const cacheKey = `${targetYear}|${targetMonth}|${unit}|${lineFilter}`;
    const renderSig = `${cacheKey}|${activeKpiScope}|${activeKpiPeriod}|${activeBizTeam}|${activeKpiItemKey}|${isDark() ? 'D' : 'L'}`;
    if (!partialChartOnly && host.dataset.dv2RenderSig === renderSig && host.querySelector('.dv2-wrap')) {
      syncAllMorphControls();
      return;
    }
    const now = Date.now();
    let ctxData = (kpiDataCache.value && kpiDataCache.key === cacheKey && (now - kpiDataCache.ts) < CACHE_TTL_MS)
      ? kpiDataCache.value
      : null;

    if (!ctxData) {
      const analytics = b.computeDashPlanAnalytics(pd, targetYear, targetMonth, unit, lineFilter);
      const monthlySeries = Array.from({ length: 12 }, (_, mIdx) => {
        const sum = { prod: 0, forecast: 0, actual: 0, stock: 0 };
        (analytics.itemSummaries || []).forEach(st => {
          const bm = (st.byMonth || [])[mIdx];
          if (!bm) return;
          sum.prod += Number(bm.prod) || 0;
          sum.forecast += Number(bm.forecast) || 0;
          sum.actual += Number(bm.actual) || 0;
          sum.stock += Number(bm.stock) || 0;
        });
        return sum;
      });
      analytics.monthlySeries = monthlySeries;
      const bizItems = getBizItems(Number(targetYear), unit, lineFilter);
      const bizMonthly = Array(12).fill(0);
      bizItems.forEach(it => {
        for (let i = 0; i < 12; i++) bizMonthly[i] += Number(it.months[i]) || 0;
      });
      const bizYearSum = bizMonthly.reduce((a, v) => a + v, 0);
      const planMonthProd = monthlySeries[targetMonth - 1]?.prod || 0;
      const planMonthActual = monthlySeries[targetMonth - 1]?.actual || 0;
      const planYearProd = monthlySeries.reduce((a, m) => a + m.prod, 0);
      const planYearActual = monthlySeries.reduce((a, m) => a + m.actual, 0);

      // 수신기계획 집계
      const rpRows = (state.receiverPlanRows || []).filter(r => r && String(r.dueDate || r.weekDate || '').startsWith(targetYear));
      const rpDoneCnt = rpRows.filter(r => {
        const st = b.getReceiverPlanCertStatus(r).normStatus;
        return st === '일정완료' || st === '실적완료';
      }).length;
      const rpPct = rpRows.length > 0 ? Math.round((rpDoneCnt / rpRows.length) * 100) : 0;

      // SMT 집계
      const smtInfo = getKpiSmtModelSeries(targetYear, lineFilter);
      const smtMonthPlan = smtInfo.models.reduce((a, m) => a + m.planArr[targetMonth - 1], 0);
      const smtMonthLot = smtInfo.models.reduce((a, m) => a + m.lotArr[targetMonth - 1], 0);
      const smtPct = smtMonthPlan > 0 ? Math.round((smtMonthLot / smtMonthPlan) * 100) : 0;

      // 코팅·수삽 집계
      const cItems = (window.CoatingPlanModule && window.CoatingPlanModule.getItems ? window.CoatingPlanModule.getItems() : [])
        .filter(it => {
          if (!it) return false;
          const dStr = String(it.date || it.reqDate || it.topDate || it.pbaDate || it.insDate || it.inspectDate || '');
          return dStr.startsWith(targetYear);
        });
      const cDoneCnt = cItems.filter(it => it.done).length;
      const cPct = cItems.length > 0 ? Math.round((cDoneCnt / cItems.length) * 100) : 0;

      ctxData = {
        analytics, monthlySeries, bizItems, bizMonthly, bizYearSum,
        planMonthProd, planMonthActual, planYearProd, planYearActual,
        rpRows, rpDoneCnt, rpPct,
        smtInfo, smtMonthPlan, smtMonthLot, smtPct,
        cItems, cDoneCnt, cPct
      };
      kpiDataCache = { key: cacheKey, ts: now, value: ctxData };
    }

    const {
      analytics, bizItems, bizMonthly, bizYearSum,
      planMonthProd, planMonthActual, planYearProd, planYearActual,
      rpRows, rpDoneCnt, rpPct,
      smtInfo, smtMonthPlan, smtMonthLot, smtPct,
      cItems, cDoneCnt, cPct
    } = ctxData;

    const scopes = ['overview', 'biz', 'plan', 'receiver', 'smt', 'coating'];
    if (!scopes.includes(activeKpiScope)) activeKpiScope = 'overview';

    const topStripHtml = `
      <div class="dash-kpi-grid cols-5 dv2-kpi-5cards">
        <div class="dash-kpi-card tone-indigo is-clickable ${activeKpiScope === 'biz' ? 'is-focused' : ''}" data-dv2-kpi-scope="biz">
          <div class="dash-kpi-top"><span class="dash-kpi-label">사업계획 (${targetYear}년)</span><span class="dash-kpi-link">${activeKpiScope === 'biz' ? '전체 통합 ↺' : '차트 →'}</span></div>
          <div class="dash-kpi-value">${fmtVal(bizYearSum)}</div>
          <div class="dash-kpi-sub">당월 목표 ${fmtVal(bizMonthly[targetMonth - 1] || 0)}</div>
        </div>
        <div class="dash-kpi-card tone-blue is-clickable ${activeKpiScope === 'plan' ? 'is-focused' : ''}" data-dv2-kpi-scope="plan">
          <div class="dash-kpi-top"><span class="dash-kpi-label">생산계획 (${targetMonth}월)</span><span class="dash-kpi-link">${activeKpiScope === 'plan' ? '전체 통합 ↺' : '품목별 →'}</span></div>
          <div class="dash-kpi-value">${fmtVal(planMonthProd)}</div>
          <div class="dash-kpi-sub">실출고 ${fmtVal(planMonthActual)} · 연간 ${fmtVal(planYearProd)}</div>
        </div>
        <div class="dash-kpi-card tone-purple is-clickable ${activeKpiScope === 'receiver' ? 'is-focused' : ''}" data-dv2-kpi-scope="receiver">
          <div class="dash-kpi-top"><span class="dash-kpi-label">수신기계획 진행률</span><span class="dash-kpi-link">${activeKpiScope === 'receiver' ? '전체 통합 ↺' : '품목별 →'}</span></div>
          <div class="dash-kpi-value">${rpPct}%</div>
          <div class="dash-kpi-sub">${fmt(rpDoneCnt)} / ${fmt(rpRows.length)}건 완료</div>
        </div>
        <div class="dash-kpi-card tone-cyan is-clickable ${activeKpiScope === 'smt' ? 'is-focused' : ''}" data-dv2-kpi-scope="smt">
          <div class="dash-kpi-top"><span class="dash-kpi-label">SMT계획 (${targetMonth}월)</span><span class="dash-kpi-link">${activeKpiScope === 'smt' ? '전체 통합 ↺' : '품목별 →'}</span></div>
          <div class="dash-kpi-value">${smtPct}%</div>
          <div class="dash-kpi-sub">계획 ${fmt(smtMonthPlan)} / LOT ${fmt(smtMonthLot)}</div>
        </div>
        <div class="dash-kpi-card tone-emerald is-clickable ${activeKpiScope === 'coating' ? 'is-focused' : ''}" data-dv2-kpi-scope="coating">
          <div class="dash-kpi-top"><span class="dash-kpi-label">코팅·수삽 완료율</span><span class="dash-kpi-link">${activeKpiScope === 'coating' ? '전체 통합 ↺' : '품목별 →'}</span></div>
          <div class="dash-kpi-value">${cPct}%</div>
          <div class="dash-kpi-sub">${fmt(cDoneCnt)} / ${fmt(cItems.length)}건 완료</div>
        </div>
      </div>
    `;

    let mainBodyHtml = '';
    let postRenderChartFn = null;
    const monthsLabels = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);

    const monthWeeks = (analytics.curWeeks || []).filter(w => Number(w.month) === targetMonth);

    function getWeekSeriesForItem(itemSummary) {
      if (!monthWeeks.length) return [];
      return monthWeeks.map(w => {
        if (itemSummary) {
          const wk = itemSummary.byWeek && itemSummary.byWeek[w.id];
          return wk || { prod: 0, forecast: 0, actual: 0, stock: 0 };
        }
        const sum = { prod: 0, forecast: 0, actual: 0, stock: 0 };
        (analytics.itemSummaries || []).forEach(st => {
          const wk = st.byWeek && st.byWeek[w.id];
          if (!wk) return;
          sum.prod += Number(wk.prod) || 0;
          sum.forecast += Number(wk.forecast) || 0;
          sum.actual += Number(wk.actual) || 0;
          sum.stock += Number(wk.stock) || 0;
        });
        return sum;
      });
    }

    function bucketByPeriod(monthlyArr, period, targetMo, weekArr, isPointMetric = false) {
      const mArr = Array.from({ length: 12 }, (_, i) => Number(monthlyArr?.[i]) || 0);
      if (period === 'quarter') {
        return [0, 1, 2, 3].map(q => {
          const sl = mArr.slice(q * 3, q * 3 + 3);
          return isPointMetric ? sl[sl.length - 1] : sl.reduce((a, v) => a + v, 0);
        });
      }
      if (period === 'week') {
        if (Array.isArray(weekArr) && weekArr.length) return weekArr.map(v => Number(v) || 0);
        const wLen = monthWeeks.length || 5;
        const mVal = mArr[Math.max(0, Math.min(11, (targetMo || 1) - 1))] || 0;
        if (isPointMetric) return Array(wLen).fill(mVal);
        const base = Math.floor(mVal / wLen);
        let rem = mVal - base * wLen;
        return Array.from({ length: wLen }, () => {
          const extra = rem > 0 ? 1 : 0;
          if (rem > 0) rem--;
          return base + extra;
        });
      }
      return mArr;
    }

    function getPeriodLabels(period) {
      if (period === 'quarter') return ['1Q', '2Q', '3Q', '4Q'];
      if (period === 'week') {
        return monthWeeks.length
          ? monthWeeks.map(w => w.label || w.id)
          : ['1주차', '2주차', '3주차', '4주차', '5주차'];
      }
      return monthsLabels;
    }

    function getPeriodFooterLabel(period, targetMo) {
      if (period === 'quarter') return '분기별 (1Q~4Q)';
      if (period === 'week') return `${targetMo}월 주차별`;
      return '월별 (1~12월)';
    }

    const periodLabels = getPeriodLabels(activeKpiPeriod);

    if (activeKpiScope === 'overview') {
      const smtMonthlyArr = monthsLabels.map((_, i) => smtInfo.models.reduce((a, m) => a + m.lotArr[i], 0));

      const monthlyRows = monthsLabels.map((lbl, idx) => {
        const biz = Number(bizMonthly[idx]) || 0;
        const prod = Number(analytics.monthlySeries[idx]?.prod) || 0;
        const act = Number(analytics.monthlySeries[idx]?.actual) || 0;
        const smt = Number(smtMonthlyArr[idx]) || 0;
        return { mo: idx + 1, lbl, biz, prod, act, gap: act - prod, smt };
      });
      const totBiz = monthlyRows.reduce((a, r) => a + r.biz, 0);
      const totProd = monthlyRows.reduce((a, r) => a + r.prod, 0);
      const totAct = monthlyRows.reduce((a, r) => a + r.act, 0);
      const totSmt = monthlyRows.reduce((a, r) => a + r.smt, 0);
      const totGap = totAct - totProd;

      // 1) 연간 주력 생산 품목 Top 5
      const topProd5 = [...(analytics.itemSummaries || [])]
        .filter(s => (Number(s.yearProd) || 0) > 0 || (Number(s.yearActual) || 0) > 0)
        .sort((a, b) => (Number(b.yearProd) || 0) - (Number(a.yearProd) || 0))
        .slice(0, 5)
        .map(s => {
          const yp = Number(s.yearProd) || 0;
          const ya = Number(s.yearActual) || 0;
          const pct = yp > 0 ? Math.round((ya / yp) * 100) : 0;
          return { item: s.item, yp, ya, pct };
        });

      // 2) 연간 누계 계획 대비 실적 차이 Top 5
      const yearGapTop5 = [...(analytics.itemSummaries || [])]
        .map(s => {
          const yp = Number(s.yearProd) || 0;
          const ya = Number(s.yearActual) || 0;
          return { item: s.item, yp, ya, gap: ya - yp };
        })
        .filter(x => (x.yp > 0 || x.ya > 0) && x.gap !== 0)
        .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
        .slice(0, 5);

      // 3) 기준월 계획 대비 실적 차이 Top 5
      const monthGapTop5 = (analytics.itemSummaries || []).map(s => {
        let mProd = 0, mAct = 0;
        monthWeeks.forEach(w => {
          const wk = s.byWeek && s.byWeek[w.id];
          if (!wk) return;
          mProd += Number(wk.prod) || 0;
          mAct += Number(wk.actual) || 0;
        });
        return { item: s.item, mProd, mAct, gap: mAct - mProd };
      }).filter(x => (x.mProd > 0 || x.mAct > 0) && x.gap !== 0)
        .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
        .slice(0, 5);

      // 4) 판매채널별 사업계획 비중 · 목표
      const teamRows = BIZ_TEAM_DEFS.map(td => {
        let sum = 0;
        (bizItems || []).forEach(it => {
          const arr = it.teamMonths && it.teamMonths[td.key];
          if (Array.isArray(arr)) sum += arr.reduce((a, v) => a + (Number(v) || 0), 0);
        });
        return { ...td, sum };
      });
      const teamGrandTotal = teamRows.reduce((a, t) => a + t.sum, 0);

      mainBodyHtml = `
        <div class="dv2-kpi-grid-main">
          <div class="dash-card">
            <div class="dash-card-head">
              <div class="dash-card-title"><span>${targetYear}년 5개 공정 통합 월별 추이 (사업계획 · 생산계획 · 실출고 · SMT 실적)</span></div>
            </div>
            <div class="dv2-chart-lg"><canvas id="dv2-ov-trend"></canvas></div>
          </div>
          <div class="dash-card">
            <div class="dash-card-head">
              <div class="dash-card-title"><span>월별 통합 수치 · 계획 대비 차이</span><span class="dash-count-pill">${targetMonth}월 기준 · 단위: ${unitLabel}</span></div>
            </div>
            <div class="dv2-table-scroll" style="max-height:335px;">
              <table class="dash-issue-table dv2-table">
                <thead>
                  <tr>
                    <th style="min-width:58px;white-space:nowrap;">월</th>
                    <th style="text-align:right;white-space:nowrap;">사업계획</th>
                    <th style="text-align:right;white-space:nowrap;">생산계획</th>
                    <th style="text-align:right;white-space:nowrap;">실출고</th>
                    <th style="text-align:right;white-space:nowrap;">차이</th>
                    <th style="text-align:right;white-space:nowrap;">SMT실적</th>
                  </tr>
                </thead>
                <tbody>
                  ${monthlyRows.map(r => `
                    <tr style="${r.mo === targetMonth ? 'background:rgba(37,99,235,0.08);font-weight:700;' : ''}">
                      <td class="dv2-num" style="white-space:nowrap;">${esc(r.lbl)}</td>
                      <td class="dv2-num" style="text-align:right;">${fmtM(r.biz)}</td>
                      <td class="dv2-num" style="text-align:right;">${fmtM(r.prod)}</td>
                      <td class="dv2-num" style="text-align:right;">${fmtM(r.act)}</td>
                      <td class="dv2-num" style="text-align:right;font-weight:700;color:${r.gap < 0 ? '#dc2626' : (r.gap > 0 ? '#059669' : '#64748b')};">${fmtSignedM(r.gap)}</td>
                      <td class="dv2-num" style="text-align:right;">${fmtM(r.smt)}</td>
                    </tr>
                  `).join('')}
                  <tr style="border-top:2px solid var(--border-light,#cbd5e1);font-weight:800;background:rgba(148,163,184,0.08);">
                    <td style="white-space:nowrap;">합계</td>
                    <td class="dv2-num" style="text-align:right;">${fmtM(totBiz)}</td>
                    <td class="dv2-num" style="text-align:right;">${fmtM(totProd)}</td>
                    <td class="dv2-num" style="text-align:right;">${fmtM(totAct)}</td>
                    <td class="dv2-num" style="text-align:right;color:${totGap < 0 ? '#dc2626' : (totGap > 0 ? '#059669' : '#64748b')};">${fmtSignedM(totGap)}</td>
                    <td class="dv2-num" style="text-align:right;">${fmtM(totSmt)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div class="dv2-kpi-grid-bottom dv2-kpi-grid-4">
          <div class="dash-card">
            <div class="dash-card-head">
              <div class="dash-card-title"><span>연간 주력 생산 품목 Top 5</span><span class="dash-count-pill">단위: ${unitLabel}</span></div>
            </div>
            <div class="dash-list">
              ${topProd5.length ? topProd5.map(p => `
                <div class="dash-list-row">
                  <span class="dash-badge" style="background:rgba(37,99,235,0.1);color:#2563eb;">${esc(p.item.group || '-')}</span>
                  <span class="dash-list-text">${esc(p.item.name || p.item.code)} <span style="font-size:11px;color:var(--text-muted);">(${fmtM(p.yp)})</span></span>
                  <span class="dash-badge ${p.pct >= 100 ? 'is-green' : 'is-amber'}">${p.pct}%</span>
                </div>
              `).join('') : '<div class="dash-empty">연간 생산계획 데이터가 없습니다.</div>'}
            </div>
          </div>
          <div class="dash-card">
            <div class="dash-card-head">
              <div class="dash-card-title"><span>연간 누계 계획·실적 차이 Top 5</span><span class="dash-count-pill">단위: ${unitLabel}</span></div>
            </div>
            <div class="dash-list">
              ${yearGapTop5.length ? yearGapTop5.map(g => `
                <div class="dash-list-row">
                  <span class="dash-badge" style="background:rgba(148,163,184,0.16);color:var(--text-sub,#475569);">${esc(g.item.group || '-')}</span>
                  <span class="dash-list-text">${esc(g.item.name || g.item.code)} <span style="font-size:11px;color:var(--text-muted);">(${fmtM(g.ya)}/${fmtM(g.yp)})</span></span>
                  <span class="dash-badge ${g.gap < 0 ? 'is-red' : 'is-green'}">${fmtSignedM(g.gap)}</span>
                </div>
              `).join('') : '<div class="dash-empty">연간 계획 대비 실적 차이 없음</div>'}
            </div>
          </div>
          <div class="dash-card">
            <div class="dash-card-head">
              <div class="dash-card-title"><span>${targetMonth}월 계획·실적 차이 Top 5</span><span class="dash-count-pill">단위: ${unitLabel}</span></div>
            </div>
            <div class="dash-list">
              ${monthGapTop5.length ? monthGapTop5.map(g => `
                <div class="dash-list-row">
                  <span class="dash-badge" style="background:rgba(148,163,184,0.16);color:var(--text-sub,#475569);">${esc(g.item.group || '-')}</span>
                  <span class="dash-list-text">${esc(g.item.name || g.item.code)} <span style="font-size:11px;color:var(--text-muted);">(${fmtM(g.mAct)}/${fmtM(g.mProd)})</span></span>
                  <span class="dash-badge ${g.gap < 0 ? 'is-red' : 'is-green'}">${fmtSignedM(g.gap)}</span>
                </div>
              `).join('') : '<div class="dash-empty">기준월 계획 대비 차이 없음</div>'}
            </div>
          </div>
          <div class="dash-card">
            <div class="dash-card-head">
              <div class="dash-card-title"><span>판매채널별 사업계획 비중</span><span class="dash-count-pill">${fmtM(teamGrandTotal)}${unit === 'amount' ? '백만원' : 'EA'}</span></div>
            </div>
            <div class="dash-list">
              ${teamRows.map(t => {
                const share = teamGrandTotal > 0 ? ((t.sum / teamGrandTotal) * 100).toFixed(1) : '0.0';
                return `
                  <div class="dash-list-row">
                    <span class="dv2-team-dot" style="background:${t.color};flex-shrink:0;"></span>
                    <span class="dash-list-text">${esc(t.label)} <span style="font-size:11px;color:var(--text-muted);">(${fmtM(t.sum)})</span></span>
                    <span class="dash-badge" style="background:rgba(37,99,235,0.08);color:#2563eb;">${share}%</span>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      `;
      postRenderChartFn = () => {
        makeChart('ovTrend', 'dv2-ov-trend', {
          type: 'bar',
          data: {
            labels: monthsLabels,
            datasets: [
              { label: '사업계획', type: 'line', data: bizMonthly, borderColor: '#6366f1', backgroundColor: '#6366f1', tension: 0.3, borderWidth: 2 },
              { label: '생산계획', data: analytics.monthlySeries.map(m => m.prod), backgroundColor: 'rgba(37, 99, 235, 0.75)', borderRadius: 4 },
              { label: '실출고', data: analytics.monthlySeries.map(m => m.actual), backgroundColor: 'rgba(16, 185, 129, 0.78)', borderRadius: 4 },
              { label: 'SMT LOT실적', type: 'line', data: smtMonthlyArr, borderColor: '#06b6d4', backgroundColor: '#06b6d4', tension: 0.3, borderWidth: 2, borderDash: [4, 3] }
            ]
          },
          options: { scales: { y: { beginAtZero: true } } }
        });
      };
    } else if (activeKpiScope === 'biz') {
      const list = bizItems || [];
      const qSearch = activeKpiItemSearch.trim().toLowerCase();
      const filteredBiz = list.filter(it => !qSearch || `${it.name || ''} ${it.code || ''} ${it.group || ''}`.toLowerCase().includes(qSearch));
      const selBiz = activeKpiItemKey === 'ALL' ? null : filteredBiz.find(it => (it.code || it.name) === activeKpiItemKey);

      const teamMonthlyMap = {};
      const teamTotalsMap = {};
      BIZ_TEAM_DEFS.forEach(td => {
        const arr = Array(12).fill(0);
        if (selBiz) {
          const src = (selBiz.teamMonths && selBiz.teamMonths[td.key]) || [];
          for (let i = 0; i < 12; i++) arr[i] = Number(src[i]) || 0;
        } else {
          list.forEach(it => {
            const src = (it.teamMonths && it.teamMonths[td.key]) || [];
            for (let i = 0; i < 12; i++) arr[i] += Number(src[i]) || 0;
          });
        }
        teamMonthlyMap[td.key] = arr;
        teamTotalsMap[td.key] = arr.reduce((a, v) => a + v, 0);
      });

      const totalBizArr = selBiz ? (selBiz.months || Array(12).fill(0)) : bizMonthly;
      const totalBizSeries = bucketByPeriod(totalBizArr, activeKpiPeriod, targetMonth);
      const bizSum = totalBizArr.reduce((a, v) => a + (Number(v) || 0), 0);
      const prodPlanArr = analytics.monthlySeries.map(m => m.prod);
      const prodSeries = bucketByPeriod(prodPlanArr, activeKpiPeriod, targetMonth, activeKpiPeriod === 'week' ? getWeekSeriesForItem(null).map(w => w.prod) : null);

      const teamControlsHtml = `
        <div class="dv2-period-pill-bar dv2-biz-team-bar" id="dv2-biz-team-bar" role="group" aria-label="팀별 보기">
          <button type="button" class="dv2-biz-team-btn ${activeBizTeam === 'ALL' ? 'is-active' : ''}" data-biz-team="ALL">전체</button>
          ${BIZ_TEAM_DEFS.map(td => `
            <button type="button" class="dv2-biz-team-btn ${activeBizTeam === td.key ? 'is-active' : ''}" data-biz-team="${td.key}">${td.label}</button>
          `).join('')}
        </div>
      `;

      const teamSummaryHtml = BIZ_TEAM_DEFS.map(td =>
        `<span class="dv2-team-stat"><i class="dv2-team-dot" style="background:${td.color};"></i>${td.label} <strong>${fmtVal(teamTotalsMap[td.key] || 0)}</strong></span>`
      ).join('');

      const sidebarItems = filteredBiz.map(it => {
        const valArr = activeBizTeam === 'ALL' ? (it.months || []) : ((it.teamMonths && it.teamMonths[activeBizTeam]) || []);
        return {
          key: it.code || it.name,
          name: it.name || it.code,
          sub: `${it.group || '-'} · ${it.code || ''}`,
          val: fmtVal(valArr.reduce((a, v) => a + (Number(v) || 0), 0))
        };
      });

      const activeTeamDef = BIZ_TEAM_DEFS.find(td => td.key === activeBizTeam);
      const titleSuffix = activeTeamDef ? `(${activeTeamDef.label})` : '(전체·팀별)';

      mainBodyHtml = renderPerItemShell(
        sidebarItems,
        selBiz ? `${selBiz.name} 사업계획 ${titleSuffix}` : `${targetYear}년 사업계획 ${titleSuffix} vs 생산계획`,
        'dv2-biz-main',
        `<span>전체 합계: <strong>${fmtVal(bizSum)}</strong></span><span class="dv2-team-stats-wrap">${teamSummaryHtml}</span><span>조회 단위: <strong>${getPeriodFooterLabel(activeKpiPeriod, targetMonth)}</strong></span>`,
        teamControlsHtml
      );
      postRenderChartFn = () => {
        const datasets = [
          { label: '사업계획 총수량', data: totalBizSeries, backgroundColor: 'rgba(59, 130, 246, 0.85)', borderRadius: 4 }
        ];
        if (!selBiz) {
          datasets.push(
            { label: '생산계획', data: prodSeries, backgroundColor: 'rgba(124, 58, 237, 0.82)', borderRadius: 4 }
          );
        }
        const teamsToPlot = activeBizTeam === 'ALL'
          ? BIZ_TEAM_DEFS
          : BIZ_TEAM_DEFS.filter(td => td.key === activeBizTeam);
        teamsToPlot.forEach(td => {
          const tSeries = bucketByPeriod(teamMonthlyMap[td.key] || Array(12).fill(0), activeKpiPeriod, targetMonth);
          datasets.push({
            label: td.label,
            type: 'line',
            data: tSeries,
            borderColor: td.color,
            backgroundColor: td.color,
            tension: 0.36,
            borderWidth: 2.2,
            pointRadius: 3,
            pointHoverRadius: 5.5
          });
        });
        makeChart('bizMain', 'dv2-biz-main', {
          type: 'bar',
          data: { labels: periodLabels, datasets },
          options: {
            scales: {
              x: { stacked: false },
              y: { beginAtZero: true, stacked: false }
            }
          }
        });
      };
    } else if (activeKpiScope === 'plan') {
      const qSearch = activeKpiItemSearch.trim().toLowerCase();
      const filteredPlan = analytics.itemSummaries.filter(s => !qSearch || `${s.item.name || ''} ${s.item.code || ''} ${s.item.group || ''}`.toLowerCase().includes(qSearch));
      const selPlan = activeKpiItemKey === 'ALL' ? null : filteredPlan.find(s => s.item.code === activeKpiItemKey);
      const mSeries = selPlan ? (selPlan.byMonth || analytics.monthlySeries) : analytics.monthlySeries;
      const wSeries = activeKpiPeriod === 'week' ? getWeekSeriesForItem(selPlan) : null;
      const prodSeries = bucketByPeriod(mSeries.map(m => m.prod), activeKpiPeriod, targetMonth, wSeries ? wSeries.map(w => w.prod) : null);
      const fcstSeries = bucketByPeriod(mSeries.map(m => m.forecast), activeKpiPeriod, targetMonth, wSeries ? wSeries.map(w => w.forecast) : null);
      const actSeries = bucketByPeriod(mSeries.map(m => m.actual), activeKpiPeriod, targetMonth, wSeries ? wSeries.map(w => w.actual) : null);
      const stkSeries = bucketByPeriod(mSeries.map(m => m.stock), activeKpiPeriod, targetMonth, wSeries ? wSeries.map(w => w.stock) : null, true);
      const yearPlanSum = mSeries.reduce((a, m) => a + (Number(m.prod) || 0), 0);
      const riskCount = selPlan ? (selPlan.hasRisk ? 1 : 0) : (analytics.itemSummaries || []).filter(s => s.hasRisk).length;

      mainBodyHtml = renderPerItemShell(
        filteredPlan.map(s => ({ key: s.item.code, name: s.item.name || s.item.code, sub: `${s.item.group || '-'} · ${s.item.code}`, val: fmtVal(s.monthProd), risk: s.hasRisk })),
        selPlan ? `${selPlan.item.name} (${selPlan.item.code}) 생산·출고·재고` : `${targetYear}년 전체 생산계획 · 출고 · 재고`,
        'dv2-plan-main',
        `<span>연간 누적 계획: <strong>${fmtVal(yearPlanSum)}</strong></span><span>재고 부족 주의 품목: <strong class="dv2-text-danger">${riskCount}개</strong></span><span>조회 단위: <strong>${getPeriodFooterLabel(activeKpiPeriod, targetMonth)}</strong></span>`
      );
      postRenderChartFn = () => {
        const datasets = [
          { label: '생산계획', data: prodSeries, backgroundColor: 'rgba(37, 99, 235, 0.85)', borderRadius: 4 },
          { label: '출고예정', data: fcstSeries, backgroundColor: 'rgba(124, 58, 237, 0.82)', borderRadius: 4 },
          { label: '실출고', type: 'line', data: actSeries, borderColor: '#10b981', backgroundColor: '#10b981', tension: 0.36, borderWidth: 2.4 },
          { label: '기말재고', type: 'line', data: stkSeries, borderColor: '#f59e0b', backgroundColor: '#f59e0b', borderDash: [4, 4], tension: 0.3, borderWidth: 2 }
        ];
        if (selPlan && selPlan.minStock != null) {
          datasets.push({ label: '최소안전재고', type: 'line', data: Array(periodLabels.length).fill(selPlan.minStock), borderColor: '#ef4444', borderDash: [5, 4], pointRadius: 0, borderWidth: 1.5 });
        }
        makeChart('planMain', 'dv2-plan-main', {
          type: 'bar',
          data: { labels: periodLabels, datasets },
          options: { scales: { y: { beginAtZero: true } } }
        });
      };
    } else if (activeKpiScope === 'receiver') {
      const rpByModel = new Map();
      rpRows.forEach(r => {
        const k = String(r.name || r.code || '기타').trim();
        if (!rpByModel.has(k)) rpByModel.set(k, { key: k, name: k, sub: r.code || '-', totalQty: 0, doneQty: 0, rows: [] });
        const entry = rpByModel.get(k);
        const q = b.parseSafeInt(r.qty) || 1;
        entry.totalQty += q;
        const st = b.getReceiverPlanCertStatus(r).normStatus;
        if (st === '일정완료' || st === '실적완료') entry.doneQty += q;
        entry.rows.push(r);
      });
      const qSearch = activeKpiItemSearch.trim().toLowerCase();
      const modelList = Array.from(rpByModel.values()).filter(m => !qSearch || m.name.toLowerCase().includes(qSearch) || m.sub.toLowerCase().includes(qSearch));
      const selRp = activeKpiItemKey === 'ALL' ? null : modelList.find(m => m.key === activeKpiItemKey);
      const targetRows = selRp ? selRp.rows : rpRows;
      const reqSum = targetRows.reduce((a, r) => a + (b.parseSafeInt(r.qty) || 1), 0);
      const doneSum = targetRows.reduce((a, r) => {
        const st = b.getReceiverPlanCertStatus(r).normStatus;
        return a + ((st === '일정완료' || st === '실적완료') ? (b.parseSafeInt(r.qty) || 1) : 0);
      }, 0);

      mainBodyHtml = renderPerItemShell(
        modelList.map(m => ({ key: m.key, name: m.name, sub: `${m.sub} · ${m.rows.length}건`, val: `${fmt(m.totalQty)}EA` })),
        selRp ? `${selRp.name} 수신기 제작의뢰 vs 완료` : `${targetYear}년 전체 수신기 제작의뢰 vs 완료`,
        'dv2-rp-main',
        `<span>제작의뢰 합계: <strong>${fmt(reqSum)}EA</strong></span><span>완료 수량: <strong class="dv2-text-success">${fmt(doneSum)}EA (${reqSum > 0 ? Math.round((doneSum / reqSum) * 100) : 0}%)</strong></span><span>조회 단위: <strong>${getPeriodFooterLabel(activeKpiPeriod, targetMonth)}</strong></span>`
      );
      postRenderChartFn = () => {
        const reqArr = Array(12).fill(0), doneArr = Array(12).fill(0);
        const wLen = periodLabels.length || 5;
        const reqW = Array(wLen).fill(0), doneW = Array(wLen).fill(0);
        targetRows.forEach(r => {
          const d = String(r.dueDate || r.weekDate || '');
          const mo = Number(d.slice(5, 7));
          const day = Number(d.slice(8, 10)) || 1;
          const q = b.parseSafeInt(r.qty) || 1;
          const st = b.getReceiverPlanCertStatus(r).normStatus;
          const isDone = (st === '일정완료' || st === '실적완료');
          if (mo >= 1 && mo <= 12) {
            reqArr[mo - 1] += q;
            if (isDone) doneArr[mo - 1] += q;
            if (mo === targetMonth) {
              const wi = Math.min(wLen - 1, Math.max(0, Math.floor((day - 1) / 7)));
              reqW[wi] += q;
              if (isDone) doneW[wi] += q;
            }
          }
        });
        const reqSeries = bucketByPeriod(reqArr, activeKpiPeriod, targetMonth, reqW);
        const doneSeries = bucketByPeriod(doneArr, activeKpiPeriod, targetMonth, doneW);
        makeChart('rpMain', 'dv2-rp-main', {
          type: 'bar',
          data: {
            labels: periodLabels,
            datasets: [
              { label: '제작의뢰 수량', data: reqSeries, backgroundColor: 'rgba(139, 92, 246, 0.85)', borderRadius: 4 },
              { label: '완료 수량', type: 'line', data: doneSeries, borderColor: '#10b981', backgroundColor: '#10b981', tension: 0.36, borderWidth: 2.4 }
            ]
          },
          options: { scales: { y: { beginAtZero: true } } }
        });
      };
    } else if (activeKpiScope === 'smt') {
      const qSearch = activeKpiItemSearch.trim().toLowerCase();
      const filteredSmt = smtInfo.models.filter(m => !qSearch || m.name.toLowerCase().includes(qSearch) || m.sub.toLowerCase().includes(qSearch));
      const selSmt = activeKpiItemKey === 'ALL' ? null : filteredSmt.find(m => m.key === activeKpiItemKey);
      const pArr = selSmt ? selSmt.planArr : monthsLabels.map((_, i) => smtInfo.models.reduce((a, m) => a + m.planArr[i], 0));
      const lArr = selSmt ? selSmt.lotArr : monthsLabels.map((_, i) => smtInfo.models.reduce((a, m) => a + m.lotArr[i], 0));
      const sArr = selSmt ? selSmt.shipArr : monthsLabels.map((_, i) => smtInfo.models.reduce((a, m) => a + m.shipArr[i], 0));
      const pSum = pArr.reduce((a, v) => a + (Number(v) || 0), 0);
      const lSum = lArr.reduce((a, v) => a + (Number(v) || 0), 0);

      mainBodyHtml = renderPerItemShell(
        filteredSmt.map(m => ({ key: m.key, name: m.name, sub: m.sub, val: `${fmt(m.lotArr[targetMonth - 1])}EA` })),
        selSmt ? `${selSmt.name} SMT 계획 vs LOT 실적` : `${targetYear}년 전체 SMT 계획 vs LOT 실적`,
        'dv2-smt-main',
        `<span>SMT 계획 합계: <strong>${fmt(pSum)}EA</strong></span><span>LOT 실적 합계: <strong class="dv2-text-success">${fmt(lSum)}EA (${pSum > 0 ? Math.round((lSum / pSum) * 100) : 0}%)</strong></span><span>조회 단위: <strong>${getPeriodFooterLabel(activeKpiPeriod, targetMonth)}</strong></span>`
      );
      postRenderChartFn = () => {
        const pSeries = bucketByPeriod(pArr, activeKpiPeriod, targetMonth);
        const lSeries = bucketByPeriod(lArr, activeKpiPeriod, targetMonth);
        const sSeries = bucketByPeriod(sArr, activeKpiPeriod, targetMonth);
        makeChart('smtMain', 'dv2-smt-main', {
          type: 'bar',
          data: {
            labels: periodLabels,
            datasets: [
              { label: 'SMT 계획', data: pSeries, backgroundColor: 'rgba(37, 99, 235, 0.85)', borderRadius: 4 },
              { label: '재고현황 출하', data: sSeries, backgroundColor: 'rgba(124, 58, 237, 0.82)', borderRadius: 4 },
              { label: 'LOT 실적', type: 'line', data: lSeries, borderColor: '#10b981', backgroundColor: '#10b981', tension: 0.36, borderWidth: 2.4 }
            ]
          },
          options: { scales: { y: { beginAtZero: true } } }
        });
      };
    } else if (activeKpiScope === 'coating') {
      const cByItem = new Map();
      cItems.forEach(it => {
        const k = String(it.name || it.itemName || '기타').trim();
        if (!cByItem.has(k)) cByItem.set(k, { key: k, name: k, sub: it.line || '감지기반', total: 0, done: 0, rows: [] });
        const entry = cByItem.get(k);
        const q = Number(it.qty) || 0;
        entry.total += q;
        if (it.done) entry.done += q;
        entry.rows.push(it);
      });
      const qSearch = activeKpiItemSearch.trim().toLowerCase();
      const cList = Array.from(cByItem.values()).filter(m => !qSearch || m.name.toLowerCase().includes(qSearch));
      const selCoat = activeKpiItemKey === 'ALL' ? null : cList.find(m => m.key === activeKpiItemKey);
      const targetRows = selCoat ? selCoat.rows : cItems;
      const totQty = targetRows.reduce((a, it) => a + (Number(it.qty) || 0), 0);
      const doneQty = targetRows.reduce((a, it) => a + (it.done ? (Number(it.qty) || 0) : 0), 0);

      mainBodyHtml = renderPerItemShell(
        cList.map(m => ({ key: m.key, name: m.name, sub: `${m.sub} · ${m.rows.length}건`, val: `${fmt(m.total)}EA` })),
        selCoat ? `${selCoat.name} 코팅·수삽 물량` : `${targetYear}년 전체 코팅·수삽 완료 vs 잔여`,
        'dv2-coat-main',
        `<span>전체 물량: <strong>${fmt(totQty)}EA</strong></span><span>완료 수량: <strong class="dv2-text-success">${fmt(doneQty)}EA (${totQty > 0 ? Math.round((doneQty / totQty) * 100) : 0}%)</strong></span><span>조회 단위: <strong>${getPeriodFooterLabel(activeKpiPeriod, targetMonth)}</strong></span>`
      );
      postRenderChartFn = () => {
        const doneArr = Array(12).fill(0), pendArr = Array(12).fill(0);
        const wLen = periodLabels.length || 5;
        const doneW = Array(wLen).fill(0), pendW = Array(wLen).fill(0);
        targetRows.forEach(it => {
          const dStr = String(it.date || it.reqDate || it.topDate || it.pbaDate || it.insDate || it.inspectDate || '');
          const mo = Number(dStr.slice(5, 7));
          const day = Number(dStr.slice(8, 10)) || 1;
          const q = Number(it.qty) || 0;
          if (mo >= 1 && mo <= 12) {
            if (it.done) doneArr[mo - 1] += q;
            else pendArr[mo - 1] += q;
            if (mo === targetMonth) {
              const wi = Math.min(wLen - 1, Math.max(0, Math.floor((day - 1) / 7)));
              if (it.done) doneW[wi] += q;
              else pendW[wi] += q;
            }
          }
        });
        const doneSeries = bucketByPeriod(doneArr, activeKpiPeriod, targetMonth, doneW);
        const pendSeries = bucketByPeriod(pendArr, activeKpiPeriod, targetMonth, pendW);
        const totalSeries = doneSeries.map((v, i) => v + pendSeries[i]);
        makeChart('coatMain', 'dv2-coat-main', {
          type: 'bar',
          data: {
            labels: periodLabels,
            datasets: [
              { label: '전체 계획', data: totalSeries, backgroundColor: 'rgba(37, 99, 235, 0.85)', borderRadius: 4 },
              { label: '예정/잔여', data: pendSeries, backgroundColor: 'rgba(124, 58, 237, 0.82)', borderRadius: 4 },
              { label: '완료 수량', type: 'line', data: doneSeries, borderColor: '#10b981', backgroundColor: '#10b981', tension: 0.36, borderWidth: 2.4 }
            ]
          },
          options: { scales: { y: { beginAtZero: true } } }
        });
      };
    }

    if (partialChartOnly && activeKpiScope !== 'overview') {
      const mainCard = host.querySelector('.dv2-peritem-main-card');
      if (mainCard) {
        host.querySelectorAll('.dv2-item-list .dash-item-row').forEach(row => {
          row.classList.toggle('active', row.dataset.dv2KpiItem === activeKpiItemKey);
        });
        host.querySelectorAll('.dv2-kpi-period-btn').forEach(btn => {
          btn.classList.toggle('is-active', btn.dataset.kpiPeriod === activeKpiPeriod);
        });
        syncSlidingPill(document.getElementById('dv2-kpi-period-bar'), '.dv2-kpi-period-btn.is-active');
        host.querySelectorAll('.dv2-biz-team-btn').forEach(btn => {
          btn.classList.toggle('is-active', btn.dataset.bizTeam === activeBizTeam);
        });
        syncSlidingPill(document.getElementById('dv2-biz-team-bar'), '.dv2-biz-team-btn.is-active');
        const titleSpan = mainCard.querySelector('.dv2-peritem-head .dash-card-title span');
        if (titleSpan) titleSpan.textContent = lastPerItemMeta.title;
        const footerEl = mainCard.querySelector('.dv2-chart-footer');
        if (footerEl) footerEl.innerHTML = lastPerItemMeta.footer;
        host.dataset.dv2RenderSig = renderSig;
        if (postRenderChartFn) postRenderChartFn();
        return;
      }
    }

    host.innerHTML = `
      <div class="dv2-wrap">
        ${topStripHtml}
        ${mainBodyHtml}
      </div>
    `;
    host.dataset.dv2RenderSig = renderSig;
    syncAllMorphControls();
    if (postRenderChartFn) postRenderChartFn();
  }

  function renderPerItemShell(itemList, chartTitle, mainCanvasId, footerHtml, extraHeadHtml = '') {
    lastPerItemMeta = { title: chartTitle || '', footer: footerHtml || '' };
    return `
      <div class="dv2-peritem-layout">
        <div class="dash-card dv2-item-sidebar">
          <div class="dv2-item-sidebar-head">
            <input type="text" id="dv2-kpi-item-search" class="form-input form-input-sm" placeholder="품목 검색..." value="${esc(activeKpiItemSearch)}">
          </div>
          <div class="dv2-item-list">
            <button type="button" class="dash-item-row ${activeKpiItemKey === 'ALL' ? 'active' : ''}" data-dv2-kpi-item="ALL">
              <div class="dash-item-main">
                <div class="dash-item-name">전체 합계 (${itemList.length}건)</div>
                <div class="dash-item-sub">전체 품목 통합 그래프</div>
              </div>
            </button>
            ${itemList.map(it => `
              <button type="button" class="dash-item-row ${activeKpiItemKey === it.key ? 'active' : ''}" data-dv2-kpi-item="${esc(it.key)}">
                <div class="dash-item-main">
                  <div class="dash-item-name">
                    ${it.risk ? '<span class="dash-risk-dot" title="재고 부족 위험"></span>' : ''}
                    <span>${esc(it.name)}</span>
                  </div>
                  <div class="dash-item-sub">${esc(it.sub)}</div>
                </div>
                <div class="dash-item-val">${esc(it.val)}</div>
              </button>
            `).join('') || '<div class="dash-empty">검색된 품목이 없습니다.</div>'}
          </div>
        </div>
        <div class="dv2-peritem-charts">
          <div class="dash-card dv2-peritem-main-card">
            <div class="dash-card-head dv2-peritem-head">
              <div class="dash-card-title"><span>${esc(chartTitle)}</span></div>
              <div class="dv2-peritem-head-actions">
                ${extraHeadHtml || ''}
                <div class="dv2-period-pill-bar" id="dv2-kpi-period-bar" role="group" aria-label="조회 단위">
                  <button type="button" class="dv2-kpi-period-btn ${activeKpiPeriod === 'month' ? 'is-active' : ''}" data-kpi-period="month">월별</button>
                  <button type="button" class="dv2-kpi-period-btn ${activeKpiPeriod === 'quarter' ? 'is-active' : ''}" data-kpi-period="quarter">분기별</button>
                  <button type="button" class="dv2-kpi-period-btn ${activeKpiPeriod === 'week' ? 'is-active' : ''}" data-kpi-period="week">주차별</button>
                </div>
              </div>
            </div>
            <div class="dv2-chart-lg"><canvas id="${mainCanvasId}"></canvas></div>
            ${footerHtml ? `<div class="dv2-chart-footer">${footerHtml}</div>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function syncSlidingPill(container, activeSelector) {
    if (!container) return;
    container.classList.add('dv2-has-sliding-pill');
    let thumb = container.querySelector(':scope > .dv2-sliding-thumb');
    if (!thumb) {
      thumb = document.createElement('span');
      thumb.className = 'dv2-sliding-thumb';
      thumb.setAttribute('aria-hidden', 'true');
      container.prepend(thumb);
    }
    const activeBtn = container.querySelector(activeSelector);
    if (!activeBtn || container.offsetParent === null) {
      thumb.style.opacity = '0';
      return;
    }
    thumb.style.opacity = '1';
    thumb.style.width = `${activeBtn.offsetWidth}px`;
    thumb.style.height = `${activeBtn.offsetHeight}px`;
    thumb.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
  }

  let ymPopoverYear = new Date().getFullYear();

  function syncYmStepperDisplay(dir = 0) {
    const ySel = document.getElementById('dash-kpi-year');
    const mSel = document.getElementById('dash-kpi-month');
    const txtEl = document.getElementById('dv2-kpi-ym-text');
    if (ySel && mSel && txtEl) {
      const y = ySel.value || String(new Date().getFullYear());
      const m = mSel.value || String(new Date().getMonth() + 1);
      const nextText = `${y}년 ${m}월`;
      if (dir !== 0 && txtEl.textContent !== nextText) {
        txtEl.classList.remove('is-roll-next', 'is-roll-prev');
        void txtEl.offsetWidth;
        txtEl.textContent = nextText;
        txtEl.classList.add(dir > 0 ? 'is-roll-next' : 'is-roll-prev');
      } else {
        txtEl.textContent = nextText;
      }
    }
  }

  function renderYmPopover(popY) {
    const yTxt = document.getElementById('dv2-kpi-pop-year-txt');
    const grid = document.getElementById('dv2-kpi-pop-months');
    const ySel = document.getElementById('dash-kpi-year');
    const mSel = document.getElementById('dash-kpi-month');
    if (!grid) return;
    ymPopoverYear = Number(popY) || Number(ySel?.value) || new Date().getFullYear();
    if (yTxt) yTxt.textContent = `${ymPopoverYear}년`;
    const curY = Number(ySel?.value) || new Date().getFullYear();
    const curM = Number(mSel?.value) || (new Date().getMonth() + 1);
    grid.innerHTML = Array.from({ length: 12 }, (_, i) => {
      const m = i + 1;
      const act = (ymPopoverYear === curY && m === curM) ? 'is-active' : '';
      return `<button type="button" class="dv2-ym-pop-mbtn ${act}" data-ym-pick-month="${m}">${m}월</button>`;
    }).join('');
  }

  function closeYmPopover() {
    const pop = document.getElementById('dv2-kpi-ym-popover');
    if (!pop || pop.hidden) return;
    pop.classList.remove('is-open');
    setTimeout(() => { if (!pop.classList.contains('is-open')) pop.hidden = true; }, 180);
  }

  function toggleYmPopover() {
    const pop = document.getElementById('dv2-kpi-ym-popover');
    if (!pop) return;
    if (!pop.hidden && pop.classList.contains('is-open')) {
      closeYmPopover();
      return;
    }
    const ySel = document.getElementById('dash-kpi-year');
    renderYmPopover(Number(ySel?.value) || new Date().getFullYear());
    pop.hidden = false;
    requestAnimationFrame(() => pop.classList.add('is-open'));
  }

  function applyYmChange(nextY, nextM, dir = 0) {
    const ySel = document.getElementById('dash-kpi-year');
    const mSel = document.getElementById('dash-kpi-month');
    if (!ySel || !mSel) return;
    const yStr = String(nextY);
    const mStr = String(nextM);
    const hasY = Array.from(ySel.options).some(o => o.value === yStr);
    if (!hasY) {
      const opt = document.createElement('option');
      opt.value = yStr;
      opt.textContent = `${yStr}년`;
      ySel.appendChild(opt);
    }
    const prevY = ySel.value;
    const prevM = mSel.value;
    ySel.value = yStr;
    mSel.value = mStr;
    syncYmStepperDisplay(dir);
    if (prevY !== yStr) ySel.dispatchEvent(new Event('change', { bubbles: true }));
    else if (prevM !== mStr) mSel.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function syncAllMorphControls() {
    requestAnimationFrame(() => {
      syncYmStepperDisplay(0);
      syncSlidingPill(document.getElementById('dash-view-switcher'), '.dash-seg-btn.active');
      syncSlidingPill(document.getElementById('dash-issue-line-filters'), '.dash-pill-btn.active');
      syncSlidingPill(document.getElementById('dash-kpi-line-filters'), '.dash-pill-btn.active');
      syncSlidingPill(document.getElementById('dash-kpi-unit-switcher'), '.dash-seg-btn.active');
      syncSlidingPill(document.getElementById('dv2-kpi-period-bar'), '.dv2-kpi-period-btn.is-active');
      syncSlidingPill(document.getElementById('dv2-biz-team-bar'), '.dv2-biz-team-btn.is-active');
    });
  }

  function bindHeaderMorphEvents() {
    const header = document.querySelector('#tab-dashboard .dash-header');
    if (!header || header.dataset.dv2MorphBound) return;
    header.dataset.dv2MorphBound = '1';

    header.addEventListener('click', (e) => {
      if (e.target.closest('#dash-view-switcher .dash-seg-btn, #dash-issue-line-filters .dash-pill-btn, #dash-kpi-line-filters .dash-pill-btn, #dash-kpi-unit-switcher .dash-seg-btn')) {
        syncAllMorphControls();
        return;
      }
      const ymStepBtn = e.target.closest('[data-ym-step]');
      if (ymStepBtn) {
        const delta = Number(ymStepBtn.dataset.ymStep) || 0;
        const ySel = document.getElementById('dash-kpi-year');
        const mSel = document.getElementById('dash-kpi-month');
        let y = Number(ySel?.value) || new Date().getFullYear();
        let m = (Number(mSel?.value) || (new Date().getMonth() + 1)) + delta;
        if (m < 1) { m = 12; y -= 1; }
        else if (m > 12) { m = 1; y += 1; }
        closeYmPopover();
        applyYmChange(y, m, delta);
        return;
      }
      if (e.target.closest('#dv2-kpi-ym-btn')) {
        toggleYmPopover();
        return;
      }
      const popYearBtn = e.target.closest('[data-ym-pop-year]');
      if (popYearBtn) {
        renderYmPopover(ymPopoverYear + (Number(popYearBtn.dataset.ymPopYear) || 0));
        return;
      }
      const popMonthBtn = e.target.closest('[data-ym-pick-month]');
      if (popMonthBtn) {
        const nextM = Number(popMonthBtn.dataset.ymPickMonth) || 1;
        closeYmPopover();
        applyYmChange(ymPopoverYear, nextM, 0);
      }
    });

    if (!document.body.dataset.dv2YmDocBound) {
      document.body.dataset.dv2YmDocBound = '1';
      document.addEventListener('click', (e) => {
        if (!e.target.closest('#dv2-kpi-ym-stepper')) closeYmPopover();
      });
    }
  }

  function bindEvents() {
    bindHeaderMorphEvents();
    const headerWeekGroup = document.getElementById('dash-issue-week-filters');
    if (headerWeekGroup && !headerWeekGroup.dataset.dv2Bound) {
      headerWeekGroup.dataset.dv2Bound = '1';
      headerWeekGroup.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-dv2-header-week]');
        if (!btn) return;
        const nextScope = btn.dataset.dv2HeaderWeek || 'both';
        if (nextScope === activeWeekScope) return;
        activeWeekScope = nextScope;
        saveLs(LS_WEEK_SCOPE, activeWeekScope);
        invalidateDashV2Cache();
        renderIssues();
      });
    }

    if (!document.body.dataset.dv2DrawerEscBound) {
      document.body.dataset.dv2DrawerEscBound = '1';
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && drawerState.type) {
          closeDrawerDOM();
        }
      });
    }

    const issuesHost = document.getElementById('dash-view-issues');
    if (issuesHost && !issuesHost.dataset.dv2Bound) {
      issuesHost.dataset.dv2Bound = '1';
      issuesHost.addEventListener('click', (e) => {
        const stageBtn = e.target.closest('[data-dv2-stage]');
        if (stageBtn) {
          const st = stageBtn.dataset.dv2Stage || 'ALL';
          activePipelineStage = (activePipelineStage === st) ? 'ALL' : st;
          activePlanSubChip = 'ALL';
          updateStageAndGridDOM();
          return;
        }
        if (e.target.closest('#btn-dv2-clear-stage')) {
          activePipelineStage = 'ALL';
          activePlanSubChip = 'ALL';
          updateStageAndGridDOM();
          return;
        }
        const planChip = e.target.closest('[data-dv2-plan-chip]');
        if (planChip) {
          activePlanSubChip = planChip.dataset.dv2PlanChip || 'ALL';
          document.querySelectorAll('#dv2-plan-sub-chips [data-dv2-plan-chip]').forEach(c => {
            c.classList.toggle('active', c.dataset.dv2PlanChip === activePlanSubChip);
          });
          updateActionGridTbodyDOM();
          return;
        }
        const openLineBtn = e.target.closest('[data-dv2-open-line]');
        if (openLineBtn) {
          const lk = openLineBtn.dataset.dv2OpenLine || '';
          drawerState = { type: 'line', key: lk, filter: 'ALL' };
          renderDrawerDOM();
          return;
        }
        const openErpBtn = e.target.closest('[data-dv2-open-erp]');
        if (openErpBtn) {
          const ek = openErpBtn.dataset.dv2OpenErp || '';
          drawerState = { type: 'erp', key: ek, filter: 'ALL' };
          renderDrawerDOM();
          return;
        }
        const drawerFilterBtn = e.target.closest('[data-dv2-drawer-filter]');
        if (drawerFilterBtn) {
          drawerState.filter = drawerFilterBtn.dataset.dv2DrawerFilter || 'ALL';
          renderDrawerDOM();
          return;
        }
        if (e.target.closest('#btn-dv2-drawer-close') || e.target.closest('#btn-dv2-drawer-close-foot') || e.target.id === 'dv2-drawer-backdrop') {
          closeDrawerDOM();
          return;
        }
        if (e.target.closest('#btn-dv2-open-erp-upload')) {
          if (typeof window.renderErpCommonUploadModal === 'function') window.renderErpCommonUploadModal();
          const m = document.getElementById('modal-erp-common-upload');
          if (m) m.style.display = 'flex';
          return;
        }
        const gotoBtn = e.target.closest('[data-dv2-goto-tab]');
        if (gotoBtn) {
          const b = getBridge();
          if (b) {
            const ctx = {};
            if (gotoBtn.dataset.dv2CtxLine) ctx.line = gotoBtn.dataset.dv2CtxLine;
            if (gotoBtn.dataset.dv2CtxSub) ctx.subMode = gotoBtn.dataset.dv2CtxSub;
            if (gotoBtn.dataset.dv2GotoTab === 'tab-certification') ctx.certSub = 'verify';
            closeDrawerDOM();
            b.activateTab(gotoBtn.dataset.dv2GotoTab, ctx);
          }
        }
      });

      issuesHost.addEventListener('mouseover', (e) => {
        const hoverEl = e.target.closest('[data-hover-line]');
        const lineKey = hoverEl ? hoverEl.dataset.hoverLine : '';
        issuesHost.querySelectorAll('[data-hover-line].is-pair-hover').forEach(el => el.classList.remove('is-pair-hover'));
        if (lineKey) {
          issuesHost.querySelectorAll(`[data-hover-line="${CSS.escape(lineKey)}"]`).forEach(el => el.classList.add('is-pair-hover'));
        }
      });
      issuesHost.addEventListener('mouseleave', () => {
        issuesHost.querySelectorAll('[data-hover-line].is-pair-hover').forEach(el => el.classList.remove('is-pair-hover'));
      });

      let searchRaf = 0;
      issuesHost.addEventListener('input', (e) => {
        if (e.target.id === 'dv2-issue-search') {
          activeIssueSearch = e.target.value || '';
          if (searchRaf) cancelAnimationFrame(searchRaf);
          searchRaf = requestAnimationFrame(() => updateActionGridTbodyDOM());
        }
      });
    }

    const kpiHost = document.getElementById('dash-view-kpi');
    if (kpiHost && !kpiHost.dataset.dv2Bound) {
      kpiHost.dataset.dv2Bound = '1';
      kpiHost.addEventListener('click', (e) => {
        const scopeBtn = e.target.closest('[data-dv2-kpi-scope]');
        if (scopeBtn) {
          const clicked = scopeBtn.dataset.dv2KpiScope;
          activeKpiScope = (clicked === activeKpiScope) ? 'overview' : clicked;
          activeKpiItemKey = 'ALL';
          activeKpiItemSearch = '';
          saveLs(LS_KPI_SCOPE, activeKpiScope);
          runMorphTransition(() => renderKpi());
          return;
        }
        const teamBtn = e.target.closest('.dv2-biz-team-btn[data-biz-team]');
        if (teamBtn) {
          const nextT = teamBtn.dataset.bizTeam || 'ALL';
          if (nextT !== activeBizTeam) {
            activeBizTeam = nextT;
            renderKpi({ partialChartOnly: true });
          }
          return;
        }
        const periodBtn = e.target.closest('.dv2-kpi-period-btn[data-kpi-period]');
        if (periodBtn) {
          const nextP = periodBtn.dataset.kpiPeriod || 'month';
          if (nextP !== activeKpiPeriod) {
            activeKpiPeriod = nextP;
            renderKpi({ partialChartOnly: true });
          }
          return;
        }
        const itemBtn = e.target.closest('[data-dv2-kpi-item]');
        if (itemBtn) {
          activeKpiItemKey = itemBtn.dataset.dv2KpiItem || 'ALL';
          renderKpi({ partialChartOnly: true });
        }
      });
      kpiHost.addEventListener('input', (e) => {
        if (e.target.id === 'dv2-kpi-item-search') {
          activeKpiItemSearch = e.target.value || '';
          const q = activeKpiItemSearch.trim().toLowerCase();
          const listEl = kpiHost.querySelector('.dv2-item-list');
          if (listEl) {
            listEl.querySelectorAll('.dash-item-row[data-dv2-kpi-item]').forEach(row => {
              if (row.dataset.dv2KpiItem === 'ALL') return;
              const txt = row.textContent.toLowerCase();
              row.style.display = (!q || txt.includes(q)) ? '' : 'none';
            });
          } else {
            renderKpi();
          }
        }
      });
    }
  }

  window.DashboardV2 = {
    invalidateCache: invalidateDashV2Cache,
    renderIssues: () => {
      try {
        bindEvents();
        renderIssues();
        syncAllMorphControls();
      } catch (err) {
        console.error('[DashboardV2.renderIssues]', err);
        const h = document.getElementById('dash-view-issues');
        if (h) h.innerHTML = `<div class="dash-card" style="padding:20px;">현장 이슈 대시보드를 불러오는 중 오류가 발생했습니다. (${esc(err && err.message ? err.message : String(err))})</div>`;
      }
    },
    renderKpi: () => {
      try {
        bindEvents();
        renderKpi();
      } catch (err) {
        console.error('[DashboardV2.renderKpi]', err);
        const h = document.getElementById('dash-view-kpi');
        if (h) h.innerHTML = `<div class="dash-card" style="padding:20px;">생산계획 KPI 대시보드를 불러오는 중 오류가 발생했습니다. (${esc(err && err.message ? err.message : String(err))})</div>`;
      }
    }
  };
})();
