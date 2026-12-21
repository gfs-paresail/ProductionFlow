/**
 * 문서관리 - 부적합관리대장 모듈
 * - 부적합대장(통합) 연도/월/공정/완료/검색 관리
 * - 생산실적 불량수량 자동 연동
 * - 수신기 품목별 PBA BOM 설정 및 빠른 선택
 * - KPI · 원인분석 대시보드
 * - 원본 엑셀(.xlsx) 서식 유지 월별 시트(1월~12월) 내보내기
 */
(function (root) {
  'use strict';

  const LS_KEYS = {
    ROWS: 'pms_ncr_ledger_rows_v1',
    BOMS: 'pms_ncr_pba_boms_v1',
    TPL_B64: 'pms_ncr_xlsx_tpl_b64_v1',
    TPL_NAME: 'pms_ncr_xlsx_tpl_name_v1',
    DEFECT_NAMES: 'pms_ncr_defect_names_v1',
    ERP_ORDERS: 'pms_ncr_erp_orders_v1',
    ERP_MATS: 'pms_ncr_erp_mats_v1',
    SUBTAB: 'pms_ncr_active_subtab_v1',
    TARGET_OVERALL: 'pms_ncr_target_overall_v1',
    TARGET_PBA: 'pms_ncr_target_pba_v1',
    KPI_VIEW: 'pms_ncr_kpi_view_v1'
  };

  const DEFAULT_DEFECT_NAMES = [
    '동작이상',
    '전원이상',
    '통신이상',
    '부품파손',
    '부품소손',
    '부품이탈',
    '부품역삽',
    '부품오삽',
    '외관불량',
    '내력이상'
  ];

  const DEFAULT_PBA_BOMS = [
    {
      id: 'bom_gt1',
      code: 'PGGLB-1163',
      name: 'R형 수신기 - GT1',
      matchKeywords: ['GT1', 'PGGL'],
      pbas: [
        { pbaCode: '900-A004A', pbaName: 'G1GL-Main', pbaSpec: 'Main, G1GL-Main Assy, V1.00, 외주' },
        { pbaCode: '900-B007A', pbaName: 'G1GL-POWER', pbaSpec: 'Power, G1GL-POWER Assy, V1.00, 외주' },
        { pbaCode: '900-C006A', pbaName: 'G1GL-DLD', pbaSpec: 'Interface, G1GL-DLD Assy, V1.00, SMT, 외주' },
        { pbaCode: '900-C007A', pbaName: 'G1GL-NIM', pbaSpec: 'Interface, G1GL-NIM Assy, V1.00, SMT, 외주' },
        { pbaCode: '900-C009A', pbaName: 'G1GL-PUMP', pbaSpec: 'Interface, G1GL-PUMP Assy, V1.00, SMT, 외주' },
        { pbaCode: '900-C008A', pbaName: 'G1GL-ROUT', pbaSpec: 'Interface, G1GL-ROUT Assy, V1.00, SMT, 외주' },
        { pbaCode: '900-E001A', pbaName: 'G1GL-BUZSW', pbaSpec: 'Front, G1GL-BUZSW Assy, V1.00, SMT, 외주' },
        { pbaCode: '900-F018P', pbaName: 'G1GL-Terminal', pbaSpec: '' },
        { pbaCode: '900-F019A', pbaName: 'GT1 SYSTEM', pbaSpec: '' },
        { pbaCode: '900-Z001P', pbaName: 'G1GL-MB-MIX', pbaSpec: 'ETC, G1GL-MB-MIX Assy, V1.00, 외주' },
        { pbaCode: '900-Z002P', pbaName: 'G1GL-MB-FDLD', pbaSpec: '' },
        { pbaCode: '900-Z003P', pbaName: 'G1GL-MB-RELAYPUMP', pbaSpec: '' },
        { pbaCode: '900-Z004P', pbaName: 'G1GLE-BASE (벽부전용)', pbaSpec: 'ETC, G1GLE-BASE Assy, V1.00, DIP' }
      ]
    },
    {
      id: 'bom_f3p',
      code: 'PFPCE-3400',
      name: 'P형 수신기 - F3P',
      matchKeywords: ['F3P', 'PFPC'],
      pbas: [
        { pbaCode: '901-A007A', pbaName: 'F3PCE_MAIN', pbaSpec: 'Main, F3PCE_MAIN Assy, 외주' },
        { pbaCode: '901-D002A', pbaName: 'F3PCE_PUMP_CONTROL', pbaSpec: 'Key, F3PCE_PUMP_CONTROL ASSY, 외주' },
        { pbaCode: '901-F019A', pbaName: 'F3PCE_IO', pbaSpec: '' },
        { pbaCode: '901-F020A', pbaName: 'F3PCE_PUMP', pbaSpec: 'PUMP, F3PCE_PUMP Assy, 외주' },
        { pbaCode: '901-H005P', pbaName: 'F3PCE_485', pbaSpec: '' },
        { pbaCode: '901-H006P', pbaName: 'F3PCE_BUZZER', pbaSpec: '' },
        { pbaCode: '900-B007A', pbaName: 'G1GL-POWER', pbaSpec: 'Power, G1GL-POWER Assy, V1.00, 외주' }
      ]
    },
    {
      id: 'bom_redbox',
      code: 'PF3RV-0000',
      name: 'REDBOX',
      matchKeywords: ['REDBOX', 'F3RV', 'PF3R'],
      pbas: [
        { pbaCode: '900-A003A', pbaName: 'F3RV_MAIN', pbaSpec: 'Main, F3RV_MAIN Assy, 외주' },
        { pbaCode: '900-B006A', pbaName: 'F3RV_SPM', pbaSpec: 'Power, F3RV_SPM Assy, 외주' },
        { pbaCode: '900-D007A', pbaName: 'F3RV_SWITCH', pbaSpec: '' },
        { pbaCode: '900-D008P', pbaName: 'F3RV_USB', pbaSpec: '' },
        { pbaCode: '900-F017P', pbaName: 'F3RV_TERMINAL', pbaSpec: '' },
        { pbaCode: '900-G001P', pbaName: 'F3RV_LED', pbaSpec: '' },
        { pbaCode: '900-H006P', pbaName: 'F3RV_BUZZER', pbaSpec: '' }
      ]
    },
    {
      id: 'bom_t4g',
      code: 'PTGXX-4400',
      name: '중계반 - T4G',
      matchKeywords: ['T4G', 'PTGX', '중계반'],
      pbas: [
        { pbaCode: '902-A007A', pbaName: 'MAIN', pbaSpec: 'Main, T4G-40-Main ASSY, V1.00, 외주' },
        { pbaCode: '902-E006A', pbaName: 'FRONT', pbaSpec: 'Front, T4G-40-Front ASSY, V1.00, 외주' },
        { pbaCode: '902-F008P', pbaName: 'TERMINAL', pbaSpec: 'TERMINAL ASSY' }
      ]
    },
    {
      id: 'bom_pwr20a',
      code: 'PPXXX-1201',
      name: '소방전원공급장치 20A',
      matchKeywords: ['20A', 'PPXXX-120', 'P-20A', 'PM-20A'],
      pbas: [
        { pbaCode: '904-A006A', pbaName: 'P-20A,B MAIN', pbaSpec: 'Main, P-20A,B Assy V1.1, SMT, 외주' },
        { pbaCode: '904-F001P', pbaName: 'P-20A TM', pbaSpec: 'Terminal, P-20A TM, Assy' },
        { pbaCode: '904-E001P', pbaName: 'P-20A Front', pbaSpec: 'Front, P-20A Front, Assy' }
      ]
    },
    {
      id: 'bom_pwr15a',
      code: 'PPBXX-1150',
      name: '소방전원공급장치 15A',
      matchKeywords: ['15A', 'PPBXX-115', 'P1-15', 'P1B-15'],
      pbas: [
        { pbaCode: '904-B001P', pbaName: 'P1-15_Power', pbaSpec: 'Power, P1-15_Power, ASSY' },
        { pbaCode: '904-E004P', pbaName: 'P1-15_Front', pbaSpec: 'Front, P1-15_Front, ASSY, DIP' }
      ]
    },
    {
      id: 'bom_pwr5a',
      code: 'PPXXX-1050',
      name: '소방전원공급장치 5A',
      matchKeywords: ['5A', 'P-05', 'PX_05', 'P_05'],
      pbas: [
        { pbaCode: '904-A007A', pbaName: 'Px_05_MAIN', pbaSpec: '' },
        { pbaCode: '904-E002P', pbaName: 'Px_05_FRONT', pbaSpec: '' },
        { pbaCode: '904-E003P', pbaName: 'P_05_FRONT', pbaSpec: '' }
      ]
    },
    {
      id: 'bom_f2pp',
      code: 'PF2PP-0000',
      name: 'F2PP - 약제2구역',
      matchKeywords: ['F2PP', '약제2구역', 'PF2P'],
      pbas: [
        { pbaCode: '901-B007A', pbaName: 'POWER', pbaSpec: '' },
        { pbaCode: '901-E003A', pbaName: 'FRONT', pbaSpec: '' },
        { pbaCode: '901-F017A', pbaName: 'P8OUT', pbaSpec: '' },
        { pbaCode: '901-F014A', pbaName: 'LINE8', pbaSpec: '' }
      ]
    },
    {
      id: 'bom_f3pv',
      code: 'PF3PV-0000',
      name: 'F3PV - P형 5회로',
      matchKeywords: ['F3PV', '5회로'],
      pbas: [
        { pbaCode: '901-B008U', pbaName: 'F3PV-POWER', pbaSpec: '' },
        { pbaCode: '901-E004U', pbaName: 'F3PV FRONT', pbaSpec: '' }
      ]
    },
    {
      id: 'bom_wireless_ind',
      code: 'PYAW-0000',
      name: '무선경보표시기',
      matchKeywords: ['무선경보표시기'],
      pbas: [
        { pbaCode: '901-B008A', pbaName: 'MAIN', pbaSpec: '' },
        { pbaCode: '900-E002A', pbaName: 'FRONT', pbaSpec: '' }
      ]
    },
    {
      id: 'bom_yaw',
      code: 'PYAWX-1000',
      name: '비상경보장치',
      matchKeywords: ['PYAWX', '비상경보'],
      pbas: [
        { pbaCode: '915-A001A', pbaName: 'MAIN', pbaSpec: 'Main,비상경보장치(Y1AW)Assy,-V1.0, 외주' },
        { pbaCode: '915-A002P', pbaName: 'FRONT', pbaSpec: 'Main,비상경보장치(LED_BOARD),V1.0, 외주' }
      ]
    },
    {
      id: 'bom_subind',
      code: 'PFAWW-0202',
      name: '부표시기',
      matchKeywords: ['PFAWW', '부표시기'],
      pbas: [
        { pbaCode: '929-Z011P', pbaName: 'SUBMAIN', pbaSpec: 'GS-SUBMAIN-V01-No2' },
        { pbaCode: '929-Z012P', pbaName: 'SUBKEY', pbaSpec: '' },
        { pbaCode: '929-Z013P', pbaName: 'SUBDAN', pbaSpec: '' }
      ]
    }
  ];

  let ncrState = {
    rows: [],
    boms: [],
    erpOrders: {},
    erpMats: [],
    defectNames: [...DEFAULT_DEFECT_NAMES],
    subtab: (() => {
      try {
        const s = localStorage.getItem(LS_KEYS.SUBTAB);
        return (s && ['ledger', 'kpi', 'bom'].includes(s)) ? s : 'ledger';
      } catch (e) { return 'ledger'; }
    })(),
    yearFilter: String(new Date().getFullYear()),
    monthFilter: 'ALL',
    procFilter: 'ALL',
    searchQuery: '',
    colFilters: {},
    colSort: { key: null, dir: null },
    pageSize: 50,
    currentPage: 1,
    bomSearch: '',
    targetOverall: 0.20,
    targetPba: 1.00,
    kpiPbaSort: 'rate',
    kpiPbaChartType: 'stacked',
    kpiView: (() => {
      try {
        const v = localStorage.getItem('pms_ncr_kpi_view_v1');
        return (v && ['monthly', 'cause', 'pba'].includes(v)) ? v : 'monthly';
      } catch (e) { return 'monthly'; }
    })(),
    pbaCollapsedGroups: new Set(),
    bomTreeCollapsedIds: new Set(),
    selectedIds: new Set(),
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
    return Number.isFinite(n) ? n : 0;
  }

  function formatDefectRate(defectQty, inputQty) {
    if (inputQty <= 0 || defectQty <= 0) return '0.00%';
    return ((defectQty / inputQty) * 100).toFixed(2) + '%';
  }

  function normalizeDateYMD(raw) {
    const s = String(raw || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const m = s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (m) {
      return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    }
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function mapGroupToProcessType(groupName, code, name) {
    const g = String(groupName || '').trim();
    const text = `${g} ${code || ''} ${name || ''}`;
    if (g.includes('감지') || /^PD/i.test(code || '')) return '감지기';
    if (g.includes('유도') || /^PL/i.test(code || '')) return '유도등';
    if (text.includes('중계반') || text.includes('전원')) return '전원/중계반';
    if (text.includes('비상경보')) return '수신기(기타)';
    if (g.includes('수신') || /^P[GF]/i.test(code || '')) return '수신기';
    return '감지기';
  }

  function findMasterItemByCode(code) {
    const c = String(code || '').trim();
    if (!c) return null;
    const list = getMasterItems();
    const exact = list.find(it => String(it.code || '').trim() === c);
    if (exact) return exact;
    const upper = c.toUpperCase();
    return list.find(it => String(it.code || '').trim().toUpperCase() === upper) || null;
  }

  function resolveItemGroupByCode(code, fallbackGroup = '', fallbackName = '') {
    const mItem = findMasterItemByCode(code);
    const grp = String(mItem?.group || '').trim();
    if (grp) return grp;
    const fb = String(fallbackGroup || '').trim();
    if (fb) return fb;
    const mapped = mapGroupToProcessType('', code, fallbackName || mItem?.name || '');
    if (mapped === '감지기') return '감지기반';
    if (mapped === '유도등') return '유도등반';
    if (mapped === '수신기' || mapped === '수신기(기타)') return '수신기반';
    return mapped;
  }

  function syncRowItemGroupsFromMaster() {
    if (!Array.isArray(ncrState.rows) || ncrState.rows.length === 0) return;
    ncrState.rows.forEach(r => {
      if (!r || r.manualItemGroup) return;
      const mItem = findMasterItemByCode(r.code);
      const grp = String(mItem?.group || '').trim();
      if (grp) r.processType = grp;
    });
  }

  function getItemGroupChoices() {
    const seen = new Set();
    const list = [];
    const add = (val) => {
      const s = String(val || '').trim();
      if (!s || seen.has(s)) return;
      seen.add(s);
      list.push(s);
    };
    getMasterItems().forEach(it => add(it?.group));
    ncrState.rows.forEach(r => add(r?.processType));
    if (list.length === 0) {
      ['감지기반', '유도등반', '수신기반', '기타'].forEach(add);
    }
    const GROUP_ORDER = { '감지기반': 1, '유도등반': 2, '수신기반': 3, '기타': 90, '-': 99 };
    list.sort((a, b) => ((GROUP_ORDER[a] || 50) - (GROUP_ORDER[b] || 50)) || a.localeCompare(b, 'ko'));
    return list;
  }

  function syncProcFilterOptions() {
    const sel = document.getElementById('ncr-proc-filter');
    if (!sel) return;
    const choices = getItemGroupChoices();
    sel.innerHTML = `<option value="ALL">전체 작업반</option>` +
      choices.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
    if (ncrState.procFilter !== 'ALL' && !choices.includes(ncrState.procFilter)) {
      ncrState.procFilter = 'ALL';
    }
    sel.value = ncrState.procFilter;
  }

  function syncModalProcOptions(selectedVal = '') {
    const sel = document.getElementById('ncr-f-proc');
    if (!sel) return;
    const choices = getItemGroupChoices();
    const cur = String(selectedVal || '').trim();
    if (cur && !choices.includes(cur)) choices.push(cur);
    sel.innerHTML = choices.map(g => `<option value="${esc(g)}">${esc(g)}</option>`).join('');
    sel.value = cur || choices[0] || '';
  }

  function mergeDefaultPbaBoms(existingList) {
    const base = Array.isArray(existingList) ? existingList.map(b => ({
      ...b,
      matchKeywords: Array.isArray(b.matchKeywords) ? [...b.matchKeywords] : [],
      pbas: Array.isArray(b.pbas) ? b.pbas.map(p => ({ ...p })) : []
    })) : [];
    DEFAULT_PBA_BOMS.forEach(def => {
      const hit = base.find(b => b.id === def.id || (b.code && b.code === def.code) || (b.name && b.name === def.name));
      if (!hit) {
        base.push(JSON.parse(JSON.stringify(def)));
      } else {
        const kwSet = new Set((hit.matchKeywords || []).map(k => String(k).trim()).filter(Boolean));
        (def.matchKeywords || []).forEach(k => kwSet.add(k));
        hit.matchKeywords = Array.from(kwSet);
        const existingMap = new Map((hit.pbas || []).map(p => [String(p.pbaCode || '').trim().toUpperCase(), p]));
        (def.pbas || []).forEach(dp => {
          const pc = String(dp.pbaCode || '').trim().toUpperCase();
          if (!pc) return;
          if (!existingMap.has(pc)) {
            const added = { ...dp };
            hit.pbas.push(added);
            existingMap.set(pc, added);
          } else {
            const ex = existingMap.get(pc);
            if (!ex.pbaName && dp.pbaName) ex.pbaName = dp.pbaName;
            if (!ex.pbaSpec && dp.pbaSpec) ex.pbaSpec = dp.pbaSpec;
          }
        });
      }
    });
    return base;
  }

  function loadLocal() {
    try {
      const rawRows = localStorage.getItem(LS_KEYS.ROWS);
      ncrState.rows = rawRows ? JSON.parse(rawRows) : [];
      if (!Array.isArray(ncrState.rows)) ncrState.rows = [];
    } catch (e) {
      ncrState.rows = [];
    }
    try {
      const rawBoms = localStorage.getItem(LS_KEYS.BOMS);
      const parsed = rawBoms ? JSON.parse(rawBoms) : null;
      ncrState.boms = mergeDefaultPbaBoms(Array.isArray(parsed) && parsed.length > 0 ? parsed : []);
    } catch (e) {
      ncrState.boms = JSON.parse(JSON.stringify(DEFAULT_PBA_BOMS));
    }
    try {
      const rawDefects = localStorage.getItem(LS_KEYS.DEFECT_NAMES);
      const parsedDef = rawDefects ? JSON.parse(rawDefects) : [];
      const merged = [...DEFAULT_DEFECT_NAMES];
      if (Array.isArray(parsedDef)) {
        parsedDef.forEach(d => {
          const s = String(d || '').trim();
          if (s && !merged.includes(s)) merged.push(s);
        });
      }
      ncrState.defectNames = merged;
    } catch (e) {
      ncrState.defectNames = [...DEFAULT_DEFECT_NAMES];
    }
    try {
      const rawOrders = localStorage.getItem(LS_KEYS.ERP_ORDERS);
      const parsedOrders = rawOrders ? JSON.parse(rawOrders) : {};
      ncrState.erpOrders = parsedOrders && typeof parsedOrders === 'object' && !Array.isArray(parsedOrders) ? parsedOrders : {};
    } catch (e) {
      ncrState.erpOrders = {};
    }
    try {
      const rawMats = localStorage.getItem(LS_KEYS.ERP_MATS);
      const parsedMats = rawMats ? JSON.parse(rawMats) : [];
      ncrState.erpMats = Array.isArray(parsedMats) ? parsedMats : [];
    } catch (e) {
      ncrState.erpMats = [];
    }
    try {
      const savedSubtab = localStorage.getItem(LS_KEYS.SUBTAB);
      if (savedSubtab && ['ledger', 'kpi', 'bom'].includes(savedSubtab)) {
        ncrState.subtab = savedSubtab;
      }
    } catch (e) { /* ignore */ }
    try {
      const tOverall = parseFloat(localStorage.getItem(LS_KEYS.TARGET_OVERALL));
      if (Number.isFinite(tOverall) && tOverall >= 0) ncrState.targetOverall = tOverall;
      const tPba = parseFloat(localStorage.getItem(LS_KEYS.TARGET_PBA));
      if (Number.isFinite(tPba) && tPba >= 0) ncrState.targetPba = tPba;
    } catch (e) { /* ignore */ }
  }

  function saveLocal() {
    try {
      localStorage.setItem(LS_KEYS.ROWS, JSON.stringify(ncrState.rows));
      localStorage.setItem(LS_KEYS.BOMS, JSON.stringify(ncrState.boms));
      localStorage.setItem(LS_KEYS.DEFECT_NAMES, JSON.stringify(ncrState.defectNames));
      localStorage.setItem(LS_KEYS.ERP_ORDERS, JSON.stringify(ncrState.erpOrders || {}));
      localStorage.setItem(LS_KEYS.ERP_MATS, JSON.stringify(ncrState.erpMats || []));
    } catch (e) { /* ignore */ }
  }

  function getAllDefectNames() {
    const set = new Set(ncrState.defectNames || DEFAULT_DEFECT_NAMES);
    ncrState.rows.forEach(r => {
      const d = String(r.defectName || '').trim();
      if (d) set.add(d);
    });
    return Array.from(set);
  }

  function addCustomDefectName(name) {
    const clean = String(name || '').trim();
    if (!clean) return '';
    if (!ncrState.defectNames.includes(clean)) {
      ncrState.defectNames.push(clean);
      saveLocal();
    }
    return clean;
  }

  function getBomPbaOptionsForRow(code, name) {
    const matchedBom = findBomForProduct(code, name);
    const seen = new Set();
    const list = [];
    const pushBom = (bom, isMatched) => {
      if (!bom || !Array.isArray(bom.pbas)) return;
      bom.pbas.forEach(p => {
        const pc = String(p.pbaCode || '').trim();
        if (!pc || seen.has(pc)) return;
        seen.add(pc);
        list.push({
          pbaCode: pc,
          pbaSpec: String(p.pbaSpec || '').trim(),
          bomName: String(bom.name || bom.code || '').trim(),
          isMatched
        });
      });
    };
    if (matchedBom) pushBom(matchedBom, true);
    ncrState.boms.forEach(b => {
      if (b !== matchedBom) pushBom(b, false);
    });
    return list;
  }

  function findPbaSpecInBoms(pbaCode, code = '', name = '') {
    const target = String(pbaCode || '').trim();
    if (!target) return '';
    const matchedBom = findBomForProduct(code, name);
    if (matchedBom && Array.isArray(matchedBom.pbas)) {
      const hit = matchedBom.pbas.find(p => String(p.pbaCode || '').trim() === target);
      if (hit) return String(hit.pbaSpec || '').trim();
    }
    for (const bom of ncrState.boms) {
      const hit = (bom.pbas || []).find(p => String(p.pbaCode || '').trim() === target);
      if (hit) return String(hit.pbaSpec || '').trim();
    }
    return '';
  }

  function getFirestoreHandle() {
    const active = (typeof isFirestoreActive !== 'undefined' && Boolean(isFirestoreActive)) || Boolean(root.isFirestoreActive);
    const firestoreDb = (typeof db !== 'undefined' && db) ? db : (root.db || null);
    return { active, db: firestoreDb };
  }

  let _ncrBaseSnap = null;
  let _ncrSaveInFlight = null;
  let _ncrSavePending = false;
  let _ncrSavePendingSilent = true;
  let _ncrSaveGen = 0;
  let _ncrSavingInProgress = false;
  let _ncrUnsubscribe = null;

  function ncrRowKey(r) {
    if (!r || typeof r !== 'object') return '';
    if (r.id) return String(r.id);
    const fb = `${r.actualDate || r.date || ''}__${r.code || ''}__${r.lotNo || ''}__${r.pbaCode || ''}__${r.defectName || ''}`;
    return fb.replace(/_/g, '') ? fb : '';
  }

  function ncrBomKey(b) {
    if (!b || typeof b !== 'object') return '';
    if (b.id) return String(b.id);
    if (b.code) return String(b.code).trim().toUpperCase();
    return JSON.stringify(b);
  }

  function syncNcrBaseSnapshot(rows, boms) {
    const rowsMap = new Map();
    (Array.isArray(rows) ? rows : []).forEach(r => {
      const k = ncrRowKey(r);
      if (k) {
        try { rowsMap.set(k, JSON.stringify(r)); } catch (e) { /* ignore */ }
      }
    });
    const bomsMap = new Map();
    (Array.isArray(boms) ? boms : []).forEach(b => {
      const k = ncrBomKey(b);
      if (k) {
        try { bomsMap.set(k, JSON.stringify(b)); } catch (e) { /* ignore */ }
      }
    });
    _ncrBaseSnap = { rowsMap, bomsMap };
  }

  function mergeNcrArrThreeWay(baseMap, localArr, remoteArr, keyFn) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const localMap = new Map();
    (Array.isArray(localArr) ? localArr : []).forEach(item => {
      const k = keyFn(item);
      if (k) localMap.set(k, item);
    });
    const mergedMap = new Map();
    (Array.isArray(remoteArr) ? remoteArr : []).forEach(item => {
      const k = keyFn(item);
      if (k) mergedMap.set(k, item);
    });
    localMap.forEach((lItem, k) => {
      let lJson = '';
      try { lJson = JSON.stringify(lItem); } catch (e) { /* ignore */ }
      if (!bMap.has(k) || !lJson || lJson !== bMap.get(k)) {
        mergedMap.set(k, lItem);
      }
    });
    bMap.forEach((_, k) => {
      if (!localMap.has(k)) {
        mergedMap.delete(k);
      }
    });
    return Array.from(mergedMap.values());
  }

  function applyRemoteNcrData(d) {
    if (!d || typeof d !== 'object') return;
    if (Array.isArray(d.rows) && (d.rows.length > 0 || ncrState.rows.length === 0)) {
      ncrState.rows = d.rows;
    }
    if (Array.isArray(d.boms) && d.boms.length > 0) ncrState.boms = mergeDefaultPbaBoms(d.boms);
    if (d.erpOrders && typeof d.erpOrders === 'object' && (Object.keys(d.erpOrders).length > 0 || Object.keys(ncrState.erpOrders || {}).length === 0)) {
      ncrState.erpOrders = d.erpOrders;
    }
    if (Array.isArray(d.erpMats) && (d.erpMats.length > 0 || (ncrState.erpMats || []).length === 0)) {
      ncrState.erpMats = d.erpMats;
    }
    syncNcrBaseSnapshot(ncrState.rows, ncrState.boms);
    saveLocal();
    renderAll();
  }

  function startRealtimeSync() {
    const { active, db: firestoreDb } = getFirestoreHandle();
    if (!active || !firestoreDb || _ncrUnsubscribe) return;
    try {
      _ncrUnsubscribe = firestoreDb.collection('pms_metadata').doc('ncr_ledger').onSnapshot((snap) => {
        if (!snap.exists) return;
        if (snap.metadata && snap.metadata.hasPendingWrites) return;
        if (_ncrSavingInProgress || _ncrSaveInFlight || _ncrSavePending) return;
        applyRemoteNcrData(snap.data() || {});
      }, (err) => {
        console.warn('부적합관리대장 실시간 동기화 오류:', err);
      });
    } catch (e) {
      console.warn('부적합관리대장 실시간 리스너 등록 실패:', e);
    }
  }

  async function saveToDb(silent = false) {
    _ncrSaveGen += 1;
    saveLocal();
    const { active, db: firestoreDb } = getFirestoreHandle();
    if (!active || !firestoreDb) {
      if (!silent && typeof root.showToast === 'function') {
        root.showToast('로컬에 저장되었습니다.');
      }
      return;
    }
    if (_ncrSaveInFlight) {
      _ncrSavePending = true;
      if (!silent) _ncrSavePendingSilent = false;
      return _ncrSaveInFlight;
    }

    const executeSave = async (curSilent) => {
      const genAtStart = _ncrSaveGen;
      _ncrSavingInProgress = true;
      try {
        const docRef = firestoreDb.collection('pms_metadata').doc('ncr_ledger');
        const base = _ncrBaseSnap || { rowsMap: new Map(), bomsMap: new Map() };
        const localRows = JSON.parse(JSON.stringify(ncrState.rows || []));
        const localBoms = JSON.parse(JSON.stringify(ncrState.boms || []));
        const erpJsonLen = JSON.stringify(ncrState.erpOrders || {}).length + JSON.stringify(ncrState.erpMats || []).length;

        let finalRows = localRows;
        let finalBoms = localBoms;

        await firestoreDb.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          const r = snap.exists ? (snap.data() || {}) : {};
          const rRows = Array.isArray(r.rows) ? r.rows : [];
          const rBoms = Array.isArray(r.boms) ? r.boms : [];

          finalRows = mergeNcrArrThreeWay(base.rowsMap, localRows, rRows, ncrRowKey);
          finalBoms = mergeNcrArrThreeWay(base.bomsMap, localBoms, rBoms, ncrBomKey);
          if (finalBoms.length === 0 && localBoms.length > 0) finalBoms = localBoms;

          const payload = {
            rows: finalRows,
            boms: finalBoms,
            updatedAt: Date.now()
          };
          if (erpJsonLen < 650000) {
            payload.erpOrders = ncrState.erpOrders || {};
            payload.erpMats = ncrState.erpMats || [];
          } else if (r.erpOrders || r.erpMats) {
            if (r.erpOrders) payload.erpOrders = r.erpOrders;
            if (r.erpMats) payload.erpMats = r.erpMats;
          }
          tx.set(docRef, JSON.parse(JSON.stringify(payload)));
        });

        if (_ncrSaveGen === genAtStart) {
          ncrState.rows = finalRows;
          ncrState.boms = mergeDefaultPbaBoms(finalBoms);
          saveLocal();
          syncNcrBaseSnapshot(finalRows, finalBoms);
        } else {
          syncNcrBaseSnapshot(localRows, localBoms);
        }
        if (!curSilent && typeof root.showToast === 'function') {
          root.showToast('부적합관리대장이 DB에 저장되었습니다.');
        }
      } catch (err) {
        console.error('부적합관리대장 DB 저장 실패:', err);
        if (!curSilent && typeof root.showToast === 'function') {
          root.showToast(`DB 저장 실패: ${err?.message || '알 수 없는 오류'}`);
        }
      } finally {
        _ncrSavingInProgress = false;
      }
    };

    _ncrSaveInFlight = (async () => {
      await executeSave(silent);
      while (_ncrSavePending) {
        const nextSilent = _ncrSavePendingSilent;
        _ncrSavePending = false;
        _ncrSavePendingSilent = true;
        await executeSave(nextSilent);
      }
    })().finally(() => {
      _ncrSaveInFlight = null;
    });
    return _ncrSaveInFlight;
  }

  async function loadFromDb() {
    loadLocal();
    const { active, db: firestoreDb } = getFirestoreHandle();
    if (!active || !firestoreDb) return;
    try {
      const [doc, tplDoc] = await Promise.all([
        firestoreDb.collection('pms_metadata').doc('ncr_ledger').get(),
        firestoreDb.collection('pms_metadata').doc('ncr_xlsx_tpl').get().catch(() => null)
      ]);
      if (tplDoc && tplDoc.exists) {
        const td = tplDoc.data() || {};
        if (td.b64 && td.name) {
          try {
            localStorage.setItem(LS_KEYS.TPL_B64, String(td.b64));
            localStorage.setItem(LS_KEYS.TPL_NAME, String(td.name));
          } catch (e) { /* ignore */ }
        }
      }
      if (doc.exists) {
        applyRemoteNcrData(doc.data() || {});
      } else {
        syncNcrBaseSnapshot(ncrState.rows, ncrState.boms);
      }
      startRealtimeSync();
    } catch (err) {
      console.warn('부적합관리대장 DB 조회 실패:', err);
    }
  }

  function getCertSavedRows() {
    const mem = root.state?.certSavedRows;
    if (Array.isArray(mem) && mem.length > 0) return mem;
    try {
      const raw = localStorage.getItem('pms_cert_saved_rows_v4');
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function findCertRowForNcr(row) {
    if (!row) return null;
    const saved = getCertSavedRows();
    if (saved.length === 0) return null;
    if (row.linkedCertRowId) {
      const byId = saved.find(c => c && c.id === row.linkedCertRowId);
      if (byId) return byId;
    }
    const lot = String(row.lotNo || '').trim().toUpperCase();
    const code = String(row.code || '').trim().toUpperCase();
    if (lot && code) {
      const byLotCode = saved.find(c => c && String(c.lotNo || '').trim().toUpperCase() === lot && String(c.code || '').trim().toUpperCase() === code);
      if (byLotCode) return byLotCode;
    }
    return null;
  }

  function isCurrentUserAdmin() {
    return root.state?.currentUser?.role === 'admin';
  }

  function isProdCompletedRow(r) {
    if (!r) return false;
    const lc = findCertRowForNcr(r);
    return Boolean(lc && (lc.status === '일정완료' || lc.hideFromSchedule));
  }

  function getGroupSiblings(r) {
    if (!r) return [];
    if (!r.lotGroupId) return [r];
    return ncrState.rows.filter(x => x && x.lotGroupId === r.lotGroupId);
  }

  function expandIdsWithLotGroups(ids) {
    const out = new Set();
    (ids || []).forEach(id => {
      const r = ncrState.rows.find(x => x && x.id === id);
      if (!r) return;
      getGroupSiblings(r).forEach(s => out.add(s.id));
    });
    return Array.from(out);
  }

  function countSelectedLotGroups() {
    const seen = new Set();
    (ncrState.selectedIds || new Set()).forEach(id => {
      const r = ncrState.rows.find(x => x && x.id === id);
      if (!r) return;
      seen.add(r.lotGroupId ? `grp:${r.lotGroupId}` : `row:${r.id}`);
    });
    return seen.size;
  }

  function isRowLocked(r) {
    if (!r) return false;
    return getGroupSiblings(r).some(s => Boolean(s.done || (isProdCompletedRow(s) && !s.adminUnlocked)));
  }

  function getMasterItems() {
    const appState = root.state || {};
    const list = [];
    const seen = new Set();
    (appState.certMasterItems || []).forEach(it => {
      if (!it || !it.code || seen.has(it.code)) return;
      seen.add(it.code);
      list.push(it);
    });
    (appState.masterItems || []).forEach(it => {
      if (!it || !it.code || seen.has(it.code)) return;
      seen.add(it.code);
      list.push(it);
    });
    return list;
  }

  function findBomForProduct(code, name) {
    const c = String(code || '').trim().toUpperCase();
    const n = String(name || '').trim().toUpperCase();
    if (!c && !n) return null;
    const exact = ncrState.boms.find(b => String(b.code || '').trim().toUpperCase() === c);
    if (exact) return exact;
    return ncrState.boms.find(b => {
      const kws = Array.isArray(b.matchKeywords) ? b.matchKeywords : [];
      return kws.some(kw => {
        const k = String(kw || '').trim().toUpperCase();
        return k && (c.includes(k) || n.includes(k));
      });
    }) || null;
  }

  function isReceiverUnitLot(code, groupOrProc, name, qty) {
    if (safeInt(qty) !== 1) return false;
    const mItem = findMasterItemByCode(code);
    const grp = `${groupOrProc || ''} ${mItem?.group || ''} ${mItem?.itemGroup || ''} ${name || ''} ${mItem?.name || ''}`;
    return grp.includes('수신');
  }

  function syncFromProductionDefect(cRow, defectQty) {
    if (!cRow || !cRow.id) return;
    if (!ncrState.initialized) loadLocal();

    const dQty = Math.max(0, safeInt(defectQty));
    const idx = ncrState.rows.findIndex(r => r.linkedCertRowId === cRow.id);

    if (dQty <= 0) {
      if (idx >= 0) {
        const cur = ncrState.rows[idx];
        if (!cur.done && !cur.cause && !cur.action && !cur.pbaCode) {
          ncrState.rows.splice(idx, 1);
        } else {
          cur.defectQty = 0;
          cur.prodQty = Math.max(0, safeInt(cRow.qty));
          cur.inputQty = cur.prodQty;
        }
        saveToDb(true);
        if (document.getElementById('tab-ncr-ledger')?.classList.contains('active')) renderAll();
      }
      return;
    }

    const mItem = findMasterItemByCode(cRow.code) || {};
    const dateStr = normalizeDateYMD(cRow.inspectDate || cRow.weekDate || '');
    const year = dateStr.slice(0, 4);
    const month = dateStr.slice(5, 7);
    const prodQty = Math.max(0, safeInt(cRow.qty));
    const itemGroup = resolveItemGroupByCode(cRow.code, cRow.group || mItem.group, cRow.name || mItem.name);
    const dispName = (typeof root.getDisplayItemName === 'function' ? root.getDisplayItemName(mItem) : '') || cRow.name || mItem.name || cRow.code || '';
    const inputQty = isReceiverUnitLot(cRow.code, itemGroup, dispName, prodQty) ? prodQty : (prodQty + dQty);
    const spec = String(cRow.spec || mItem.spec || '').trim();

    if (idx >= 0) {
      const row = ncrState.rows[idx];
      row.prodQty = prodQty;
      row.defectQty = dQty;
      row.inputQty = inputQty;
      if (!row.manualItemGroup) row.processType = itemGroup;
      row.lotNo = cRow.lotNo || row.lotNo || '';
      if (cRow.site) row.site = String(cRow.site).trim();
      row.actualDate = dateStr;
      row.year = year;
      row.month = month;
      row.yearMonth = `${year}. ${month}`;
      if (row.lotGroupId) {
        ncrState.rows.forEach(sib => {
          if (sib && sib.id !== row.id && sib.lotGroupId === row.lotGroupId) {
            sib.prodQty = prodQty;
            sib.inputQty = inputQty;
            if (!sib.manualItemGroup) sib.processType = itemGroup;
            sib.lotNo = row.lotNo;
            if (row.site) sib.site = row.site;
            sib.actualDate = dateStr;
            sib.year = year;
            sib.month = month;
            sib.yearMonth = row.yearMonth;
          }
        });
      }
    } else {
      ncrState.rows.unshift({
        id: `ncr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        linkedCertRowId: cRow.id,
        done: false,
        year,
        month,
        yearMonth: `${year}. ${month}`,
        actualDate: dateStr,
        processType: itemGroup,
        lotNo: String(cRow.lotNo || '').trim(),
        site: String(cRow.site || '').trim(),
        code: String(cRow.code || '').trim(),
        name: dispName,
        spec,
        prodQty,
        inputQty,
        defectQty: dQty,
        pbaCode: '',
        pbaSpec: '',
        defectName: '동작이상',
        cause: '',
        action: '',
        inputMode: itemGroup.includes('감지') ? '자동조립' : '',
        remark: ''
      });
    }
    saveToDb(true);
    if (document.getElementById('tab-ncr-ledger')?.classList.contains('active')) {
      renderAll();
    }
  }

  function getRowColVal(r, colKey) {
    if (!r) return '';
    const pQty = safeInt(r.prodQty);
    const iQty = safeInt(r.inputQty);
    const dQty = safeInt(r.defectQty);
    switch (colKey) {
      case 'processType': return String(r.processType || '');
      case 'actualDate': return String(r.actualDate || '');
      case 'lotNo': return String(r.lotNo || '');
      case 'code': return String(r.code || '');
      case 'spec': return String(r.spec || r.name || '');
      case 'inputQty': return String(iQty);
      case 'prodQty': return String(pQty);
      case 'defectQty': return String(dQty);
      case 'defectRate': return formatDefectRate(dQty, iQty);
      case 'pbaCode': return String(r.pbaCode || '');
      case 'pbaSpec': return String(r.pbaSpec || '');
      case 'defectName': return String(r.defectName || '');
      case 'cause': return String(r.cause || '');
      case 'action': return String(r.action || '');
      case 'inputMode': return String(r.inputMode || '');
      case 'remark': return String(r.remark || '');
      default: return String(r[colKey] || '');
    }
  }

  function getBaseFilteredRows() {
    const q = ncrState.searchQuery.trim().toLowerCase();
    return ncrState.rows.filter(r => {
      const rYear = String(r.year || (r.actualDate || '').slice(0, 4) || '');
      const rMonth = String(r.month || (r.actualDate || '').slice(5, 7) || '');
      if (ncrState.yearFilter !== 'ALL' && rYear !== ncrState.yearFilter) return false;
      if (ncrState.monthFilter !== 'ALL' && rMonth !== ncrState.monthFilter) return false;
      if (ncrState.procFilter !== 'ALL' && String(r.processType || '') !== ncrState.procFilter) return false;
      if (q) {
        const hay = [
          r.actualDate, r.yearMonth, r.processType, r.code, r.name, r.spec,
          r.lotNo, r.inputQty, r.prodQty, r.defectQty,
          r.pbaCode, r.pbaSpec, r.defectName, r.cause, r.action, r.inputMode, r.remark
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function getFilteredRows() {
    let rows = getBaseFilteredRows();
    const cf = ncrState.colFilters || {};
    const activeEntries = Object.entries(cf).filter(([, s]) => s instanceof Set);
    if (activeEntries.length > 0) {
      rows = rows.filter(r => activeEntries.every(([k, allowed]) => {
        const raw = String(getRowColVal(r, k) ?? '').trim();
        const token = (raw === '' || raw === '-') ? '(비어 있음)' : raw;
        return allowed.has(token);
      }));
    }
    const sort = ncrState.colSort;
    if (sort && sort.key && sort.dir) {
      const isNum = ['inputQty', 'prodQty', 'defectQty', 'defectRate'].includes(sort.key);
      const factor = sort.dir === 'desc' ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const strA = String(getRowColVal(a, sort.key) ?? '').trim();
        const strB = String(getRowColVal(b, sort.key) ?? '').trim();
        const emptyA = strA === '' || strA === '-';
        const emptyB = strB === '' || strB === '-';
        if (emptyA && emptyB) return 0;
        if (emptyA) return 1;
        if (emptyB) return -1;
        if (isNum) {
          const nA = Number(strA.replace(/[,%]/g, ''));
          const nB = Number(strB.replace(/[,%]/g, ''));
          if (Number.isFinite(nA) && Number.isFinite(nB) && nA !== nB) {
            return (nA - nB) * factor;
          }
        }
        return strA.localeCompare(strB, 'ko', { numeric: true, sensitivity: 'base' }) * factor;
      });
    }
    return rows;
  }

  function renderPagination(totalCount) {
    const infoEl = document.getElementById('ncr-page-range-info');
    const btnsEl = document.getElementById('ncr-page-btns');
    const limitSel = document.getElementById('ncr-row-limit');
    if (limitSel) limitSel.value = String(ncrState.pageSize);

    if (totalCount === 0) {
      if (infoEl) infoEl.textContent = '0건';
      if (btnsEl) btnsEl.innerHTML = '';
      return { startIdx: 0, endIdx: 0 };
    }

    if (ncrState.pageSize === 'ALL') {
      if (infoEl) infoEl.textContent = `1-${totalCount} / 총 ${totalCount.toLocaleString()}건`;
      if (btnsEl) btnsEl.innerHTML = '';
      return { startIdx: 0, endIdx: totalCount };
    }

    const size = Math.max(1, Number(ncrState.pageSize) || 50);
    const totalPages = Math.max(1, Math.ceil(totalCount / size));
    if (ncrState.currentPage > totalPages) ncrState.currentPage = totalPages;
    if (ncrState.currentPage < 1) ncrState.currentPage = 1;

    const startIdx = (ncrState.currentPage - 1) * size;
    const endIdx = Math.min(totalCount, startIdx + size);
    if (infoEl) {
      infoEl.textContent = `${(startIdx + 1).toLocaleString()}-${endIdx.toLocaleString()} / 총 ${totalCount.toLocaleString()}건`;
    }

    if (btnsEl) {
      if (totalPages <= 1) {
        btnsEl.innerHTML = '';
      } else {
        const cur = ncrState.currentPage;
        const maxBtns = 7;
        let pStart = Math.max(1, cur - Math.floor(maxBtns / 2));
        let pEnd = Math.min(totalPages, pStart + maxBtns - 1);
        if (pEnd - pStart + 1 < maxBtns) pStart = Math.max(1, pEnd - maxBtns + 1);

        let html = `<button type="button" class="btn btn-xs btn-outline ncr-page-btn" data-page="${cur - 1}" ${cur <= 1 ? 'disabled' : ''}>이전</button>`;
        for (let p = pStart; p <= pEnd; p++) {
          html += `<button type="button" class="btn btn-xs ${p === cur ? 'btn-primary' : 'btn-outline'} ncr-page-btn" data-page="${p}">${p}</button>`;
        }
        html += `<button type="button" class="btn btn-xs btn-outline ncr-page-btn" data-page="${cur + 1}" ${cur >= totalPages ? 'disabled' : ''}>다음</button>`;
        btnsEl.innerHTML = html;
      }
    }
    return { startIdx, endIdx };
  }

  function syncYearOptions() {
    const sel = document.getElementById('ncr-year-filter');
    if (!sel) return;
    const curY = new Date().getFullYear();
    const yearSet = new Set([String(curY - 1), String(curY), String(curY + 1)]);
    ncrState.rows.forEach(r => {
      const y = String(r.year || (r.actualDate || '').slice(0, 4) || '').trim();
      if (/^\d{4}$/.test(y)) yearSet.add(y);
    });
    const sorted = Array.from(yearSet).sort((a, b) => b.localeCompare(a));
    sel.innerHTML = `<option value="ALL">전체 연도</option>` +
      sorted.map(y => `<option value="${y}">${y}년</option>`).join('');
    if (ncrState.yearFilter !== 'ALL' && !yearSet.has(ncrState.yearFilter)) {
      ncrState.yearFilter = String(curY);
    }
    sel.value = ncrState.yearFilter;
  }

  function sumUniqueLotInputQty(rows) {
    const seen = new Set();
    let total = 0;
    (rows || []).forEach(r => {
      if (!r) return;
      const gKey = r.lotGroupId ? `grp:${r.lotGroupId}` : `row:${r.id}`;
      if (seen.has(gKey)) return;
      seen.add(gKey);
      total += safeInt(r.inputQty);
    });
    return total;
  }

  function renderLedger() {
    const tbody = document.getElementById('ncr-ledger-tbody');
    const strip = document.getElementById('ncr-ledger-summary-strip');
    if (!tbody) return;

    const list = getFilteredRows();
    const totalCount = list.length;
    const totalDefect = list.reduce((s, r) => s + safeInt(r.defectQty), 0);
    const totalInput = sumUniqueLotInputQty(list);
    const rate = formatDefectRate(totalDefect, totalInput);

    if (strip) {
      const selCount = countSelectedLotGroups();
      const disAttr = selCount === 0 ? 'disabled' : '';
      strip.innerHTML = `
        <div class="ls-card-head-left" style="gap:8px; flex-wrap:wrap;">
          <h4 class="ls-sheet-title">부적합 발생 · 조치 내역</h4>
          <span class="summary-pill">조회 건수: <strong>${totalCount.toLocaleString()}건</strong></span>
          <span class="summary-pill">총 불량수량: <strong style="color:#dc2626;">${totalDefect.toLocaleString()}개</strong></span>
          <span class="summary-pill pill-primary">평균 불량률: <strong>${rate}</strong></span>
        </div>
        <div class="ls-card-head-right" style="gap:6px; flex-wrap:wrap;">
          <button type="button" class="btn btn-xs btn-primary" id="btn-ncr-bulk-confirm" ${disAttr} title="체크한 행을 확정 처리(노랑색 · 잠금)">확정 처리 (${selCount})</button>
          <button type="button" class="btn btn-xs btn-outline" id="btn-ncr-bulk-unconfirm" ${disAttr} title="체크한 행의 확정/잠금 해제 (생산완료 항목은 관리자만 가능)">확정/잠금 해제 (${selCount})</button>
          <button type="button" class="btn btn-xs btn-outline text-danger" id="btn-ncr-bulk-delete" ${disAttr} title="체크한 행 삭제 (잠금 행 제외)">선택 삭제 (${selCount})</button>
        </div>
      `;
    }

    const { startIdx, endIdx } = renderPagination(totalCount);

    const selectAllChk = document.getElementById('ncr-select-all-chk');
    if (list.length === 0) {
      if (selectAllChk) selectAllChk.checked = false;
      tbody.innerHTML = `<tr><td colspan="17" style="text-align:center; padding:28px; color:#94a3b8;">조건에 해당하는 부적합 내역이 없습니다.</td></tr>`;
      return;
    }

    const defectChoices = getAllDefectNames();
    const pageRows = list.slice(startIdx, endIdx);
    if (selectAllChk) {
      selectAllChk.checked = pageRows.length > 0 && pageRows.every(r => ncrState.selectedIds.has(r.id));
    }

    let groupSeq = 0;
    tbody.innerHTML = pageRows.map((r, idx) => {
      const pQty = safeInt(r.prodQty);
      const iQty = safeInt(r.inputQty);
      const dQty = safeInt(r.defectQty);
      const rateStr = formatDefectRate(dQty, iQty);
      const curPba = String(r.pbaCode || '').trim();

      const prevRow = idx > 0 ? pageRows[idx - 1] : null;
      const isMergedCont = Boolean(r.lotGroupId && prevRow && prevRow.lotGroupId === r.lotGroupId);
      let rowSpan = 1;
      if (!isMergedCont) {
        groupSeq += 1;
        if (r.lotGroupId) {
          for (let j = idx + 1; j < pageRows.length; j++) {
            if (pageRows[j].lotGroupId === r.lotGroupId) rowSpan += 1;
            else break;
          }
        }
      }
      const spanAttr = rowSpan > 1 ? ` rowspan="${rowSpan}"` : '';

      const curDefect = String(r.defectName || '').trim();
      const defectSelectHtml = `
        <option value="">선택</option>
        ${defectChoices.map(d => `<option value="${esc(d)}" ${d === curDefect ? 'selected' : ''}>${esc(d)}</option>`).join('')}
        ${curDefect && !defectChoices.includes(curDefect) ? `<option value="${esc(curDefect)}" selected>${esc(curDefect)}</option>` : ''}
        <option value="__ADD_DEFECT__">+ 불량명 추가...</option>
      `;

      const curAction = String(r.action || '').trim();
      const actionChoices = ['RMA창고 이관', '수리완료', '수리불가', '폐기처리'];
      const actionSelectHtml = `
        <option value="">선택</option>
        ${actionChoices.map(a => `<option value="${esc(a)}" ${curAction === a ? 'selected' : ''}>${esc(a)}</option>`).join('')}
        ${curAction && !actionChoices.includes(curAction) ? `<option value="${esc(curAction)}" selected>${esc(curAction)}</option>` : ''}
      `;

      const curMode = String(r.inputMode || '').trim();
      const modeSelectHtml = `
        <option value="">선택</option>
        <option value="자동조립" ${curMode === '자동조립' ? 'selected' : ''}>자동조립</option>
        <option value="수동조립" ${curMode === '수동조립' ? 'selected' : ''}>수동조립</option>
        ${curMode && curMode !== '자동조립' && curMode !== '수동조립' ? `<option value="${esc(curMode)}" selected>${esc(curMode)}</option>` : ''}
      `;

      const groupSibs = getGroupSiblings(r);
      const prodLocked = groupSibs.some(s => isProdCompletedRow(s) && !s.adminUnlocked);
      const groupDone = groupSibs.some(s => Boolean(s.done));
      const locked = Boolean(groupDone || prodLocked);
      const disCellAttr = locked ? 'disabled' : '';
      const lockBadge = locked
        ? `<span title="${prodLocked ? '생산완료 자동 잠금 (관리자만 해제 가능)' : '확정 잠금'}" style="display:inline-flex; align-items:center; vertical-align:middle; margin-left:3px; color:#64748b;"><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg></span>`
        : '';
      const isChecked = groupSibs.some(s => ncrState.selectedIds.has(s.id));

      const mergedLeftCells = isMergedCont ? '' : `
          <td class="text-center ncr-fixed-col ncr-col-chk"${spanAttr}><input type="checkbox" class="ncr-row-chk" data-id="${esc(r.id)}" ${isChecked ? 'checked' : ''}></td>
          <td class="text-center ncr-fixed-col ncr-col-no"${spanAttr}>${startIdx + groupSeq}${lockBadge}</td>
          <td class="text-center ncr-fixed-col ncr-col-date"${spanAttr}>${esc(r.actualDate || '-')}</td>
          <td class="text-center ncr-fixed-col ncr-col-code"${spanAttr}><code>${esc(r.code || '-')}</code></td>
          <td class="ncr-spec-cell"${spanAttr} title="${esc(r.name || '')} ${esc(r.spec || '')}">${esc(r.spec || r.name || '-')}</td>
          <td class="text-center"${spanAttr}>${esc(r.lotNo || '-')}</td>
          <td class="num-cell text-center"${spanAttr}>${iQty.toLocaleString()}</td>
          <td class="num-cell text-center"${spanAttr}>${pQty.toLocaleString()}</td>
      `;

      const isZeroDefect = groupSibs.every(s => safeInt(s.defectQty) === 0);
      const isConfirmed = !isZeroDefect && groupDone;
      const rowClsList = [];
      if (isZeroDefect) rowClsList.push('is-ncr-zero-defect');
      else if (isConfirmed) rowClsList.push('is-ncr-has-cause-action');
      if (locked) rowClsList.push('is-ncr-locked');

      return `
        <tr data-ncr-id="${esc(r.id)}" class="${rowClsList.join(' ')}">
          ${mergedLeftCells}
          <td class="num-cell text-center font-bold" style="color:#dc2626;">${dQty.toLocaleString()}</td>
          <td class="num-cell text-center">${rateStr}</td>
          <td>
            <button type="button" class="ncr-pba-tree-trigger" data-id="${esc(r.id)}" title="수신기 폴더에서 자품목 선택" ${disCellAttr}>
              ${esc(curPba || '선택')}
            </button>
          </td>
          <td class="ncr-wrap-cell ncr-inline-pba-spec" data-id="${esc(r.id)}">${esc(r.pbaSpec || '-')}</td>
          <td class="text-center">
            <select class="ncr-inline-select ncr-select-center ncr-inline-defect" data-id="${esc(r.id)}" title="불량명 선택 또는 추가" ${disCellAttr}>
              ${defectSelectHtml}
            </select>
          </td>
          <td>
            <input type="text" class="ncr-inline-input ncr-inline-text" data-id="${esc(r.id)}" data-field="cause" value="${esc(r.cause || '')}" placeholder="원인 입력" ${disCellAttr}>
          </td>
          <td class="text-center">
            <select class="ncr-inline-select ncr-select-center ncr-inline-action" data-id="${esc(r.id)}" title="대책 선택" ${disCellAttr}>
              ${actionSelectHtml}
            </select>
          </td>
          <td class="text-center">
            <select class="ncr-inline-select ncr-select-center ncr-inline-mode" data-id="${esc(r.id)}" title="구분 선택" ${disCellAttr}>
              ${modeSelectHtml}
            </select>
          </td>
          <td>
            <input type="text" class="ncr-inline-input ncr-inline-text" data-id="${esc(r.id)}" data-field="remark" value="${esc(r.remark || '')}" placeholder="비고 입력" ${disCellAttr}>
          </td>
        </tr>
      `;
    }).join('');
  }

  const kpiChartInstances = {};

  function normalizeProcessGroup(proc) {
    const p = String(proc || '').trim();
    if (!p) return '기타';
    if (p.includes('감지')) return '감지기반';
    if (p.includes('유도')) return '유도등반';
    if (p.includes('수신') || p.includes('전원') || p.includes('중계')) return '수신기반';
    return '기타';
  }

  function normalizeCauseGroup(rawToken) {
    const s = String(rawToken || '').trim();
    if (!s) return '기타';
    if (s.includes('초기화')) return '초기화';
    if (/단자|접불|접촉/.test(s)) return '단자눌림/접불';
    if (s.includes('프로그램')) return '프로그램';
    if (/파손|소손|불량|이탈|오삽|역삽|누락|퓨즈|동판|LED|IC|U2/i.test(s)) return '부품불량/파손';
    if (/납|솔더|코팅|패턴|쇼트|단선|이물/i.test(s)) return '납땜/코팅·이물';
    return '기타';
  }

  function getCauseGroupSearchKeyword(groupName) {
    switch (groupName) {
      case '초기화': return '초기화';
      case '단자눌림/접불': return '단자';
      case '프로그램': return '프로그램';
      case '부품불량/파손': return '불량';
      case '납땜/코팅·이물': return '코팅';
      default: return '';
    }
  }

  function destroyKpiChart(key) {
    if (kpiChartInstances[key]) {
      try { kpiChartInstances[key].destroy(); } catch (e) { /* ignore */ }
      delete kpiChartInstances[key];
    }
  }

  function computePbaKpiSummary(yearTarget, monthTarget, procTarget) {
    const allBoms = Array.isArray(ncrState.boms) ? ncrState.boms : [];
    const pbaToBoms = new Map();
    const bomStats = new Map();
    const pbaDetailMap = new Map();

    allBoms.forEach(b => {
      const childrenMap = new Map();
      (b.pbas || []).forEach(p => {
        const pc = String(p.pbaCode || '').trim().toUpperCase();
        if (!pc) return;
        if (!pbaToBoms.has(pc)) pbaToBoms.set(pc, []);
        pbaToBoms.get(pc).push(b);
        if (!childrenMap.has(pc)) {
          childrenMap.set(pc, {
            bomId: b.id,
            bomName: b.name,
            bomCode: b.code,
            pbaCode: String(p.pbaCode || '').trim(),
            pbaName: String(p.pbaName || '').trim(),
            pbaSpec: String(p.pbaSpec || '').trim(),
            req: 0,
            fail: 0,
            types: new Map(),
            causes: new Map()
          });
        }
        if (!pbaDetailMap.has(pc)) {
          pbaDetailMap.set(pc, {
            pbaCode: String(p.pbaCode || '').trim(),
            pbaName: String(p.pbaName || '').trim(),
            pbaSpec: String(p.pbaSpec || '').trim(),
            bomNames: new Set([b.name]),
            req: 0,
            fail: 0,
            types: new Map(),
            causes: new Map()
          });
        } else {
          pbaDetailMap.get(pc).bomNames.add(b.name);
        }
      });
      bomStats.set(b.id, { id: b.id, code: b.code, name: b.name, req: 0, fail: 0, childrenMap });
    });

    const certRows = getCertSavedRows();
    const certSiteMap = new Map();
    certRows.forEach(c => {
      if (!c) return;
      const site = String(c.site || '').trim().toUpperCase();
      if (!site || site.length < 2) return;
      const info = `${c.code || ''} ${c.name || ''} ${c.spec || ''}`.trim();
      if (info && !certSiteMap.has(site)) certSiteMap.set(site, info);
    });
    const findCertInfoByTarget = (targetText) => {
      const t = String(targetText || '').trim().toUpperCase();
      if (!t || t.length < 2) return '';
      if (certSiteMap.has(t)) return certSiteMap.get(t);
      for (const [site, info] of certSiteMap.entries()) {
        if (t.includes(site) || site.includes(t)) return info;
      }
      return '';
    };

    (ncrState.erpMats || []).forEach(mat => {
      if (!mat || !mat.c) return;
      if (yearTarget !== 'ALL' && String(mat.y || '') !== yearTarget) return;
      if (monthTarget !== 'ALL' && String(mat.m || '').padStart(2, '0') !== monthTarget) return;
      const pc = String(mat.c).trim().toUpperCase();
      const candidates = pbaToBoms.get(pc);
      if (!candidates || candidates.length === 0) return;

      const order = ncrState.erpOrders[mat.o];
      const certInfo = (!order && candidates.length > 1) ? findCertInfoByTarget(mat.t) : '';
      const matchText = `${order?.itemCode || ''} ${order?.itemName || ''} ${mat.t || ''} ${certInfo}`;
      const targetBom = resolveBomForPba(candidates, matchText);
      if (!targetBom) return;

      const qty = Number(mat.q) || 0;
      const bs = bomStats.get(targetBom.id);
      if (bs) {
        bs.req += qty;
        const ch = bs.childrenMap.get(pc);
        if (ch) ch.req += qty;
      }
      const pd = pbaDetailMap.get(pc);
      if (pd) pd.req += qty;
    });

    (ncrState.rows || []).forEach(row => {
      if (!row) return;
      const rYear = String(row.year || (row.actualDate || '').slice(0, 4) || (row.yearMonth || '').slice(0, 4) || '').trim();
      const rMonth = String(row.month || (row.actualDate || '').slice(5, 7) || '').trim().padStart(2, '0');
      if (yearTarget !== 'ALL' && rYear !== yearTarget) return;
      if (monthTarget !== 'ALL' && rMonth !== monthTarget) return;
      if (procTarget !== 'ALL' && normalizeProcessGroup(row.processType) !== normalizeProcessGroup(procTarget) && String(row.processType || '').trim() !== procTarget) return;

      const pc = String(row.pbaCode || '').trim().toUpperCase();
      if (!pc) return;
      const candidates = pbaToBoms.get(pc);
      if (!candidates || candidates.length === 0) return;

      const matchText = `${row.code || ''} ${row.name || ''} ${row.spec || ''}`;
      const targetBom = resolveBomForPba(candidates, matchText);
      if (!targetBom) return;

      const dQty = Math.max(0, safeInt(row.defectQty));
      const tName = String(row.defectName || '동작이상').trim() || '동작이상';
      const rawCause = String(row.cause || '').trim();
      const bs = bomStats.get(targetBom.id);
      if (bs) {
        bs.fail += dQty;
        const ch = bs.childrenMap.get(pc);
        if (ch) {
          ch.fail += dQty;
          ch.types.set(tName, (ch.types.get(tName) || 0) + dQty);
          if (rawCause) {
            rawCause.split(/[,/]/).map(s => s.trim()).filter(Boolean).forEach(tk => {
              const grp = normalizeCauseGroup(tk);
              ch.causes.set(grp, (ch.causes.get(grp) || 0) + 1);
            });
          }
        }
      }
      const pd = pbaDetailMap.get(pc);
      if (pd) {
        pd.fail += dQty;
        pd.types.set(tName, (pd.types.get(tName) || 0) + dQty);
        if (rawCause) {
          rawCause.split(/[,/]/).map(s => s.trim()).filter(Boolean).forEach(tk => {
            const grp = normalizeCauseGroup(tk);
            pd.causes.set(grp, (pd.causes.get(grp) || 0) + 1);
          });
        }
      }
    });

    const bomList = Array.from(bomStats.values()).map(b => {
      const inp = b.req + b.fail;
      const rate = inp > 0 ? (b.fail / inp) * 100 : 0;
      const children = Array.from(b.childrenMap.values()).map(ch => {
        const cInp = ch.req + ch.fail;
        const cRate = cInp > 0 ? (ch.fail / cInp) * 100 : 0;
        const topType = Array.from(ch.types.entries()).sort((a, c) => c[1] - a[1])[0]?.[0] || '-';
        const topCause = Array.from(ch.causes.entries()).sort((a, c) => c[1] - a[1])[0]?.[0] || '-';
        return { ...ch, inp: cInp, rate: cRate, topType, topCause };
      });
      return { ...b, inp, rate, children };
    });
    const pbaList = Array.from(pbaDetailMap.values()).map(p => {
      const inp = p.req + p.fail;
      const rate = inp > 0 ? (p.fail / inp) * 100 : 0;
      const topType = Array.from(p.types.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      const topCause = Array.from(p.causes.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      return {
        ...p,
        bomLabel: Array.from(p.bomNames).join(', '),
        inp,
        rate,
        topType,
        topCause
      };
    });
    const totPbaInp = bomList.reduce((s, b) => s + b.inp, 0);
    const totPbaFail = bomList.reduce((s, b) => s + b.fail, 0);
    const totPbaRate = totPbaInp > 0 ? (totPbaFail / totPbaInp) * 100 : 0;

    return { bomList, pbaList, totPbaInp, totPbaFail, totPbaRate };
  }

  function renderKpi() {
    const cardsEl = document.getElementById('ncr-kpi-cards');
    if (!cardsEl) return;

    const tOverallInp = document.getElementById('ncr-target-overall');
    const tPbaInp = document.getElementById('ncr-target-pba');
    const pbaSortSel = document.getElementById('ncr-kpi-pba-sort');
    if (tOverallInp && document.activeElement !== tOverallInp) tOverallInp.value = ncrState.targetOverall.toFixed(2);
    if (tPbaInp && document.activeElement !== tPbaInp) tPbaInp.value = ncrState.targetPba.toFixed(2);
    if (pbaSortSel) pbaSortSel.value = ncrState.kpiPbaSort || 'rate';

    const targetOverall = Math.max(0, Number(ncrState.targetOverall) || 0);
    const targetPba = Math.max(0, Number(ncrState.targetPba) || 0);

    const rows = getFilteredRows();
    const totalCases = rows.length;
    const totalDef = rows.reduce((s, r) => s + safeInt(r.defectQty), 0);
    const totalIn = sumUniqueLotInputQty(rows);
    const overallRateNum = totalIn > 0 ? (totalDef / totalIn) * 100 : 0;
    const doneCases = rows.filter(r => r.done).length;
    const pendingCases = Math.max(0, totalCases - doneCases);
    const donePct = totalCases > 0 ? ((doneCases / totalCases) * 100).toFixed(1) : '0.0';

    // 조치/대책별 건수 (수리 / RMA / 폐기 / 기타)
    let repairCases = 0;
    let rmaCases = 0;
    let scrapCases = 0;
    let otherActionCases = 0;
    rows.forEach(r => {
      const act = String(r.action || '').trim();
      if (act.includes('수리')) repairCases++;
      else if (act.includes('RMA')) rmaCases++;
      else if (act.includes('폐기')) scrapCases++;
      else if (r.done || act) otherActionCases++;
    });

    const yearTarget = ncrState.yearFilter || 'ALL';
    const monthTarget = ncrState.monthFilter || 'ALL';
    const procTarget = ncrState.procFilter || 'ALL';
    const pbaSummary = computePbaKpiSummary(yearTarget, monthTarget, procTarget);

    // 대표 원인 그룹 집계 + 주요 품목
    const causeMap = new Map();
    rows.forEach(r => {
      const raw = String(r.cause || '').trim();
      if (!raw) return;
      const seenInRow = new Set();
      raw.split(/[,/]/).map(s => s.trim()).filter(Boolean).forEach(tk => {
        const grp = normalizeCauseGroup(tk);
        if (seenInRow.has(grp)) return;
        seenInRow.add(grp);
        const prev = causeMap.get(grp) || { cases: 0, qty: 0, items: new Map() };
        prev.cases += 1;
        const dq = Math.max(0, safeInt(r.defectQty));
        prev.qty += dq;
        const itemLabel = String(r.name || r.code || '').trim();
        if (itemLabel) prev.items.set(itemLabel, (prev.items.get(itemLabel) || 0) + dq);
        causeMap.set(grp, prev);
      });
    });
    const causeSorted = Array.from(causeMap.entries()).sort((a, b) => b[1].cases - a[1].cases || b[1].qty - a[1].qty);
    const topCause = causeSorted[0];

    const scopeLabel = document.getElementById('ncr-kpi-scope-label');
    if (scopeLabel) {
      const yText = yearTarget === 'ALL' ? '전체 연도' : `${yearTarget}년`;
      const mText = monthTarget === 'ALL' ? '전체 월' : `${Number(monthTarget)}월`;
      scopeLabel.textContent = `${yText} · ${mText} 기준 (부적합 ${totalCases}건 / PBA ${pbaSummary.bomList.length}종 모품목)`;
    }

    const overallOver = targetOverall > 0 && overallRateNum > targetOverall;
    const pbaOver = targetPba > 0 && pbaSummary.totPbaRate > targetPba;

    cardsEl.innerHTML = `
      <div class="ncr-kpi-card ncr-kpi-anim">
        <span class="ncr-kpi-label">총 부적합 건수</span>
        <span class="ncr-kpi-value">${totalCases.toLocaleString()}건</span>
        <span class="ncr-kpi-sub">불량수량 ${totalDef.toLocaleString()}개 · 투입 ${totalIn.toLocaleString()}개</span>
      </div>
      <div class="ncr-kpi-card ncr-kpi-anim" style="animation-delay:0.04s;">
        <span class="ncr-kpi-label">전체 불량률 vs 목표</span>
        <span class="ncr-kpi-value" style="color:${overallOver ? '#dc2626' : '#2563eb'};">${overallRateNum.toFixed(2)}%</span>
        <span class="ncr-kpi-sub">목표 ${targetOverall.toFixed(2)}% · <strong style="color:${overallOver ? '#dc2626' : '#059669'};">${overallOver ? '초과' : '달성'}</strong></span>
      </div>
      <div class="ncr-kpi-card ncr-kpi-anim" style="animation-delay:0.08s;">
        <span class="ncr-kpi-label">PBA 평균 불량률 (F/R)</span>
        <span class="ncr-kpi-value" style="color:${pbaOver ? '#dc2626' : '#0284c7'};">${pbaSummary.totPbaRate.toFixed(2)}%</span>
        <span class="ncr-kpi-sub">FAIL ${pbaSummary.totPbaFail.toLocaleString()} / INPUT ${pbaSummary.totPbaInp.toLocaleString()} (목표 ${targetPba.toFixed(2)}%)</span>
      </div>
      <div class="ncr-kpi-card ncr-kpi-anim" style="animation-delay:0.12s;">
        <span class="ncr-kpi-label">최다 대표 원인</span>
        <span class="ncr-kpi-value" style="font-size:18px; color:#d97706;">${esc(topCause ? topCause[0] : '-')}</span>
        <span class="ncr-kpi-sub">${topCause ? `${topCause[1].cases}건 (${topCause[1].qty.toLocaleString()}개)` : '-'}</span>
      </div>
      <div class="ncr-kpi-card ncr-kpi-anim" style="animation-delay:0.16s;">
        <span class="ncr-kpi-label">조치 완료율 &amp; 처리 내역</span>
        <span class="ncr-kpi-value" style="color:#059669;">${donePct}%</span>
        <div class="ncr-kpi-progress"><div class="ncr-kpi-progress-fill" style="width:${donePct}%"></div></div>
        <span class="ncr-kpi-sub">수리 ${repairCases} · RMA ${rmaCases} · 폐기 ${scrapCases}${otherActionCases > 0 ? ` · 기타 ${otherActionCases}` : ''} · 미완료 ${pendingCases}</span>
      </div>
    `;

    // View tabs state
    const activeView = ncrState.kpiView || 'monthly';
    document.querySelectorAll('#ncr-kpi-view-tabs .ncr-chart-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.kpiView === activeView);
    });
    const pbaModesWrap = document.getElementById('ncr-kpi-pba-chart-modes');
    if (pbaModesWrap) {
      pbaModesWrap.style.display = activeView === 'pba' ? 'inline-flex' : 'none';
      const activePbaMode = ncrState.kpiPbaChartType === 'bar' ? 'bar' : 'stacked';
      pbaModesWrap.querySelectorAll('.ncr-chart-seg-btn').forEach(b => {
        b.classList.toggle('active', b.dataset.pbaChart === activePbaMode);
      });
    }

    const canvasWrap = document.getElementById('ncr-kpi-canvas-wrap');
    const treemapWrap = document.getElementById('ncr-kpi-treemap-wrap');
    const chartBadgeEl = document.getElementById('ncr-kpi-chart-badge');
    const detailTitleEl = document.getElementById('ncr-kpi-detail-title');
    const detailSubEl = document.getElementById('ncr-kpi-detail-sub');
    const detailThead = document.getElementById('ncr-kpi-detail-thead');
    const detailTbody = document.getElementById('ncr-kpi-detail-tbody');

    destroyKpiChart('main');

    const isDark = document.documentElement.classList.contains('dark-mode');
    const txtColor = isDark ? '#cbd5e1' : '#475569';
    const gridColor = isDark ? 'rgba(148,163,184,0.14)' : 'rgba(148,163,184,0.22)';
    const baseAnim = { duration: 600, easing: 'easeOutQuart' };

    if (activeView === 'monthly') {
      if (canvasWrap) canvasWrap.style.display = 'block';
      if (treemapWrap) treemapWrap.style.display = 'none';
      if (chartBadgeEl) chartBadgeEl.textContent = `목표 ${targetOverall.toFixed(2)}% (초과 월 빨강)`;

      const monthBuckets = Array.from({ length: 12 }, () => ({ rows: [], qty: 0, causes: new Map() }));
      rows.forEach(r => {
        const mNum = parseInt(r.month || (r.actualDate || '').slice(5, 7) || '0', 10);
        if (mNum >= 1 && mNum <= 12) {
          const b = monthBuckets[mNum - 1];
          b.rows.push(r);
          b.qty += Math.max(0, safeInt(r.defectQty));
          const rawC = String(r.cause || '').trim();
          if (rawC) {
            rawC.split(/[,/]/).map(s => s.trim()).filter(Boolean).forEach(tk => {
              const g = normalizeCauseGroup(tk);
              b.causes.set(g, (b.causes.get(g) || 0) + 1);
            });
          }
        }
      });

      const mLabels = Array.from({ length: 12 }, (_, i) => `${i + 1}월`);
      const mQtyData = monthBuckets.map(b => b.qty);
      const mInpData = monthBuckets.map(b => sumUniqueLotInputQty(b.rows));
      const mRateData = monthBuckets.map((b, idx) => mInpData[idx] > 0 ? Number(((b.qty / mInpData[idx]) * 100).toFixed(3)) : 0);

      const ctx = document.getElementById('ncr-kpi-main-canvas');
      if (ctx && typeof root.Chart === 'function') {
        kpiChartInstances.main = new root.Chart(ctx, {
          data: {
            labels: mLabels,
            datasets: [
              {
                type: 'bar',
                label: '불량수량(개)',
                data: mQtyData,
                backgroundColor: mRateData.map(r => (targetOverall > 0 && r > targetOverall ? 'rgba(239,68,68,0.78)' : 'rgba(59,130,246,0.78)')),
                borderRadius: 5,
                yAxisID: 'y'
              },
              {
                type: 'line',
                label: '불량률(%)',
                data: mRateData,
                borderColor: '#f59e0b',
                backgroundColor: '#f59e0b',
                borderWidth: 2.5,
                pointRadius: 4,
                tension: 0.25,
                yAxisID: 'y1'
              },
              {
                type: 'line',
                label: `목표(${targetOverall.toFixed(2)}%)`,
                data: Array(12).fill(targetOverall),
                borderColor: '#ef4444',
                borderWidth: 1.6,
                borderDash: [6, 4],
                pointRadius: 0,
                fill: false,
                yAxisID: 'y1'
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: baseAnim,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { labels: { color: txtColor, boxWidth: 12, font: { size: 11.5 } } } },
            scales: {
              x: { ticks: { color: txtColor, font: { size: 11 } }, grid: { display: false } },
              y: { position: 'left', ticks: { color: txtColor, font: { size: 11 } }, grid: { color: gridColor } },
              y1: { position: 'right', ticks: { color: txtColor, font: { size: 11 }, callback: v => `${v}%` }, grid: { drawOnChartArea: false } }
            }
          }
        });
      }

      if (detailTitleEl) detailTitleEl.textContent = '월별 불량 상세 집계';
      if (detailSubEl) detailSubEl.textContent = '1월~12월 투입·불량·목표 달성 현황';
      if (detailThead) {
        detailThead.innerHTML = '<tr><th>월</th><th class="num-cell">건수</th><th class="num-cell">투입수량</th><th class="num-cell">불량수량</th><th class="num-cell">불량률(%)</th><th>목표 대비</th><th>최다 대표 원인</th></tr>';
      }
      if (detailTbody) {
        detailTbody.innerHTML = monthBuckets.map((b, i) => {
          const inp = mInpData[i];
          const rate = mRateData[i];
          const over = targetOverall > 0 && rate > targetOverall;
          const statusBadge = b.rows.length === 0
            ? '<span style="color:#94a3b8;">-</span>'
            : (over ? '<span class="ncr-status-pill is-over">초과</span>' : '<span class="ncr-status-pill is-ok">달성</span>');
          const topC = Array.from(b.causes.entries()).sort((a, c) => c[1] - a[1])[0]?.[0] || '-';
          return `
            <tr>
              <td><strong>${i + 1}월</strong></td>
              <td class="num-cell">${b.rows.length.toLocaleString()}건</td>
              <td class="num-cell">${inp.toLocaleString()}</td>
              <td class="num-cell">${b.qty.toLocaleString()}</td>
              <td class="num-cell" style="font-weight:700; color:${over ? '#dc2626' : '#2563eb'};">${rate.toFixed(2)}%</td>
              <td>${statusBadge}</td>
              <td>${esc(topC)}</td>
            </tr>
          `;
        }).join('');
      }
    } else if (activeView === 'cause') {
      if (canvasWrap) canvasWrap.style.display = 'block';
      if (treemapWrap) treemapWrap.style.display = 'none';
      if (chartBadgeEl) chartBadgeEl.textContent = '막대/행 클릭 시 대장 필터링';

      const paretoLabels = causeSorted.map(e => e[0]);
      const paretoCases = causeSorted.map(e => e[1].cases);
      const totalCauseCases = Math.max(1, paretoCases.reduce((a, c) => a + c, 0));
      let accCases = 0;
      const paretoCumPct = paretoCases.map(c => {
        accCases += c;
        return Number(((accCases / totalCauseCases) * 100).toFixed(1));
      });

      const ctx = document.getElementById('ncr-kpi-main-canvas');
      if (ctx && typeof root.Chart === 'function') {
        kpiChartInstances.main = new root.Chart(ctx, {
          data: {
            labels: paretoLabels,
            datasets: [
              {
                type: 'bar',
                label: '발생 건수',
                data: paretoCases,
                backgroundColor: 'rgba(239,68,68,0.80)',
                borderRadius: 5,
                yAxisID: 'y'
              },
              {
                type: 'line',
                label: '누적비율(%)',
                data: paretoCumPct,
                borderColor: '#2563eb',
                backgroundColor: '#2563eb',
                borderWidth: 2.5,
                pointRadius: 4,
                tension: 0.2,
                yAxisID: 'y1'
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: baseAnim,
            onClick: (_, elements) => {
              if (!elements || elements.length === 0) return;
              const grpName = paretoLabels[elements[0].index];
              const kw = getCauseGroupSearchKeyword(grpName);
              ncrState.searchQuery = kw;
              const inp = document.getElementById('ncr-search-input');
              if (inp) inp.value = kw;
              ncrState.subtab = 'ledger';
              try { localStorage.setItem(LS_KEYS.SUBTAB, 'ledger'); } catch (err) { /* ignore */ }
              renderAll();
            },
            plugins: {
              legend: { labels: { color: txtColor, boxWidth: 12, font: { size: 11.5 } } },
              tooltip: {
                callbacks: {
                  afterLabel: (c) => c.datasetIndex === 0 ? `불량수량: ${(causeSorted[c.dataIndex]?.[1]?.qty || 0).toLocaleString()}개 (클릭 시 대장 필터)` : ''
                }
              }
            },
            scales: {
              x: { ticks: { color: txtColor, font: { size: 11 } }, grid: { display: false } },
              y: { position: 'left', ticks: { color: txtColor, font: { size: 11 } }, grid: { color: gridColor } },
              y1: { position: 'right', min: 0, max: 100, ticks: { color: txtColor, font: { size: 11 }, callback: v => `${v}%` }, grid: { drawOnChartArea: false } }
            }
          }
        });
      }

      if (detailTitleEl) detailTitleEl.textContent = '대표 원인별 상세 집계 (행 클릭 시 대장 필터)';
      if (detailSubEl) detailSubEl.textContent = '유사 표기를 대표 원인으로 통합 집계한 내역입니다.';
      if (detailThead) {
        detailThead.innerHTML = '<tr><th>순위</th><th>대표 원인</th><th class="num-cell">발생 건수</th><th class="num-cell">불량수량</th><th class="num-cell">점유율(%)</th><th class="num-cell">누적비율(%)</th><th>주요 발생 품목</th></tr>';
      }
      if (detailTbody) {
        if (causeSorted.length === 0) {
          detailTbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:24px; color:#94a3b8;">집계할 원인 데이터가 없습니다.</td></tr>';
        } else {
          detailTbody.innerHTML = causeSorted.map(([grp, info], idx) => {
            const share = ((info.cases / totalCauseCases) * 100).toFixed(1);
            const cum = paretoCumPct[idx].toFixed(1);
            const topItems = Array.from(info.items.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => `${x[0]}(${x[1]})`).join(', ') || '-';
            return `
              <tr class="ncr-kpi-click-row" data-cause-grp="${esc(grp)}" title="클릭 시 해당 원인 내역만 대장에서 조회">
                <td>${idx + 1}</td>
                <td><strong>${esc(grp)}</strong></td>
                <td class="num-cell">${info.cases.toLocaleString()}건</td>
                <td class="num-cell">${info.qty.toLocaleString()}개</td>
                <td class="num-cell">${share}%</td>
                <td class="num-cell" style="font-weight:700; color:#2563eb;">${cum}%</td>
                <td>${esc(topItems)}</td>
              </tr>
            `;
          }).join('');
        }
      }
    } else {
      // 'pba' -> 세로막대(모품목별 개별 자품목 막대) / 가로막대(모품목별) + 모품목·자품목 상세 그리드
      const pbaMode = ncrState.kpiPbaChartType === 'bar' ? 'bar' : 'stacked';
      const sortMode = ncrState.kpiPbaSort || 'rate';
      if (chartBadgeEl) chartBadgeEl.textContent = `목표 ${targetPba.toFixed(2)}% · 막대에 마우스를 올리면 상세 품목 표시`;

      // 소방전원공급장치 5A, 15A, 20A를 하나의 모품목('소방전원공급장치')으로 통합
      const mergedBomMap = new Map();
      pbaSummary.bomList
        .filter(b => b.fail > 0 || b.inp > 0)
        .forEach(b => {
          const isPowerSupply = String(b.name || '').includes('소방전원공급장치');
          const key = isPowerSupply ? '소방전원공급장치' : b.name;
          if (!mergedBomMap.has(key)) {
            mergedBomMap.set(key, {
              name: key,
              fail: 0,
              inp: 0,
              rate: 0,
              childrenMap: new Map()
            });
          }
          const grp = mergedBomMap.get(key);
          grp.fail += (b.fail || 0);
          grp.inp += (b.inp || 0);
          (b.children || []).forEach(ch => {
            if (!(ch.fail > 0 || ch.inp > 0)) return;
            const cKey = String(ch.pbaCode || ch.pbaName || '');
            if (!grp.childrenMap.has(cKey)) {
              grp.childrenMap.set(cKey, { ...ch, bomName: key });
            } else {
              const ex = grp.childrenMap.get(cKey);
              ex.fail += (ch.fail || 0);
              ex.inp += (ch.inp || 0);
              ex.rate = ex.inp > 0 ? (ex.fail / ex.inp) * 100 : 0;
            }
          });
        });

      const activeBoms = Array.from(mergedBomMap.values()).map(grp => {
        const children = Array.from(grp.childrenMap.values());
        return {
          name: grp.name,
          fail: grp.fail,
          inp: grp.inp,
          rate: grp.inp > 0 ? (grp.fail / grp.inp) * 100 : 0,
          children
        };
      }).sort((a, b) => sortMode === 'qty'
        ? (b.fail - a.fail || b.rate - a.rate)
        : (b.fail - a.fail || b.rate - a.rate));

      const shortBomName = (nm) => String(nm || '').replace(/R형 수신기 - |P형 수신기 - /g, '').trim();

      if (pbaMode === 'stacked') {
        if (treemapWrap) treemapWrap.style.display = 'none';
        if (canvasWrap) canvasWrap.style.display = 'block';
        const bomsWithFail = activeBoms.filter(b => b.fail > 0);
        const ctx = document.getElementById('ncr-kpi-main-canvas');
        if (ctx && typeof root.Chart === 'function') {
          const palette = [
            'rgba(239, 68, 68, 0.85)',
            'rgba(245, 158, 11, 0.85)',
            'rgba(59, 130, 246, 0.85)',
            'rgba(16, 185, 129, 0.85)',
            'rgba(139, 92, 246, 0.85)',
            'rgba(14, 165, 233, 0.85)',
            'rgba(236, 72, 153, 0.85)',
            'rgba(100, 116, 139, 0.85)'
          ];
          const barItems = [];
          const groupDividers = [];
          bomsWithFail.forEach((b, gIdx) => {
            const failChildren = b.children
              .filter(ch => ch.fail > 0)
              .sort((a, c) => c.fail - a.fail || c.rate - a.rate);
            if (failChildren.length === 0) return;
            const startIdx = barItems.length;
            if (startIdx > 0) groupDividers.push(startIdx);
            const endIdx = startIdx + failChildren.length - 1;
            const midIdx = Math.floor((startIdx + endIdx) / 2);
            const grpLabel = shortBomName(b.name);
            const color = palette[gIdx % palette.length];
            failChildren.forEach(ch => {
              const sharePct = b.fail > 0 ? (ch.fail / b.fail) * 100 : 0;
              barItems.push({
                ...ch,
                bomFail: b.fail,
                bomRate: b.rate,
                sharePct,
                grpLabel,
                midIdx,
                color
              });
            });
          });

          const vertBarOverlayPlugin = {
            id: 'ncrPbaVertOverlay',
            afterDatasetsDraw: (chart) => {
              const xScale = chart.scales.x;
              const yScale = chart.scales.y;
              const meta = chart.getDatasetMeta(0);
              if (!xScale || !yScale || !meta || !meta.data) return;
              const c2d = chart.ctx;
              c2d.save();

              // 모품목 구분선
              if (groupDividers.length > 0) {
                c2d.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.28)' : 'rgba(100, 116, 139, 0.25)';
                c2d.lineWidth = 1;
                c2d.setLineDash([4, 3]);
                groupDividers.forEach(idx => {
                  const x1 = xScale.getPixelForValue(idx - 1);
                  const x2 = xScale.getPixelForValue(idx);
                  const midX = (x1 + x2) / 2;
                  c2d.beginPath();
                  c2d.moveTo(midX, yScale.top);
                  c2d.lineTo(midX, yScale.bottom);
                  c2d.stroke();
                });
                c2d.setLineDash([]);
              }

              // 막대 위 모품목 내 자품목 비율(%) 표시
              c2d.fillStyle = isDark ? '#e2e8f0' : '#334155';
              c2d.font = '700 10px Pretendard, sans-serif';
              c2d.textAlign = 'center';
              c2d.textBaseline = 'bottom';
              meta.data.forEach((barEl, idx) => {
                const item = barItems[idx];
                if (!item || !barEl) return;
                const pctText = item.sharePct >= 10 ? `${Math.round(item.sharePct)}%` : `${item.sharePct.toFixed(1)}%`;
                c2d.fillText(pctText, barEl.x, barEl.y - 3);
              });

              c2d.restore();
            }
          };

          kpiChartInstances.main = new root.Chart(ctx, {
            type: 'bar',
            data: {
              labels: barItems.map(p => p.pbaCode),
              datasets: [{
                label: '불량수량(개)',
                data: barItems.map(p => p.fail),
                backgroundColor: barItems.map(p => p.color),
                borderRadius: 4,
                maxBarThickness: 38
              }]
            },
            plugins: [vertBarOverlayPlugin],
            options: {
              responsive: true,
              maintainAspectRatio: false,
              animation: baseAnim,
              onClick: (_, elements) => {
                if (!elements || elements.length === 0) return;
                const p = barItems[elements[0].index];
                if (!p) return;
                ncrState.searchQuery = p.pbaCode;
                const inp = document.getElementById('ncr-search-input');
                if (inp) inp.value = p.pbaCode;
                ncrState.subtab = 'ledger';
                try { localStorage.setItem(LS_KEYS.SUBTAB, 'ledger'); } catch (err) { /* ignore */ }
                renderAll();
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    title: (items) => {
                      if (!items || !items.length) return '';
                      const p = barItems[items[0].dataIndex];
                      return p ? `[${p.bomName}] ${p.pbaCode} ${p.pbaName || ''}` : '';
                    },
                    label: (c) => {
                      const p = barItems[c.dataIndex];
                      if (!p) return '';
                      return `FAIL ${p.fail}개 (모품목 내 비중 ${p.sharePct.toFixed(1)}%) · F/R ${p.rate.toFixed(2)}%`;
                    },
                    afterLabel: (c) => {
                      const p = barItems[c.dataIndex];
                      if (!p) return '';
                      return `투입 ${p.inp.toLocaleString()}개 · 주요 유형: ${p.topType} · 원인: ${p.topCause}`;
                    }
                  }
                }
              },
              scales: {
                x: {
                  ticks: {
                    color: txtColor,
                    font: { size: 11, weight: '600' },
                    autoSkip: false,
                    maxRotation: 0,
                    minRotation: 0,
                    callback: (_, idx) => {
                      const item = barItems[idx];
                      return (item && idx === item.midIdx) ? item.grpLabel : '';
                    }
                  },
                  grid: { display: false }
                },
                y: {
                  beginAtZero: true,
                  grace: '14%',
                  ticks: { color: txtColor, font: { size: 11 }, callback: v => `${v}개` },
                  grid: { color: gridColor }
                }
              }
            }
          });
        }
      } else {
        // 'bar' -> 모품목별 누적 가로막대 (한 막대 안에 자품목별 색상 구분 + 비중% 표시)
        if (canvasWrap) canvasWrap.style.display = 'block';
        if (treemapWrap) treemapWrap.style.display = 'none';
        const bomList = activeBoms
          .filter(b => b.fail > 0)
          .sort((a, b) => sortMode === 'qty'
            ? (b.fail - a.fail || b.rate - a.rate)
            : (b.rate - a.rate || b.fail - a.fail));
        const ctx = document.getElementById('ncr-kpi-main-canvas');
        if (ctx && typeof root.Chart === 'function') {
          const palette = [
            'rgba(239, 68, 68, 0.86)',
            'rgba(245, 158, 11, 0.86)',
            'rgba(59, 130, 246, 0.86)',
            'rgba(16, 185, 129, 0.86)',
            'rgba(139, 92, 246, 0.86)',
            'rgba(14, 165, 233, 0.86)',
            'rgba(236, 72, 153, 0.86)',
            'rgba(100, 116, 139, 0.86)'
          ];
          const sortedChildrenPerBom = bomList.map(b =>
            b.children.filter(ch => ch.fail > 0).sort((a, c) => c.fail - a.fail || c.rate - a.rate)
          );
          const maxSlices = Math.max(0, ...sortedChildrenPerBom.map(arr => arr.length));
          const datasets = [];
          for (let sIdx = 0; sIdx < maxSlices; sIdx++) {
            datasets.push({
              label: `자품목 #${sIdx + 1}`,
              data: sortedChildrenPerBom.map(arr => (arr[sIdx] ? arr[sIdx].fail : 0)),
              pbaRefs: sortedChildrenPerBom.map((arr, bIdx) => {
                const ch = arr[sIdx];
                if (!ch) return null;
                const b = bomList[bIdx];
                return {
                  ...ch,
                  bomFail: b.fail,
                  sharePct: b.fail > 0 ? (ch.fail / b.fail) * 100 : 0
                };
              }),
              backgroundColor: palette[sIdx % palette.length],
              borderColor: isDark ? '#0f172a' : '#ffffff',
              borderWidth: 1,
              borderRadius: 2,
              maxBarThickness: 28
            });
          }

          const horizRatioPlugin = {
            id: 'ncrPbaHorizRatio',
            afterDatasetsDraw: (chart) => {
              const c2d = chart.ctx;
              c2d.save();
              c2d.font = '700 10px Pretendard, sans-serif';
              c2d.textBaseline = 'middle';

              // 각 세그먼트 내부에 비중(%) 표시 (공간이 충분할 때)
              datasets.forEach((ds, dsIdx) => {
                const meta = chart.getDatasetMeta(dsIdx);
                if (!meta || !meta.data) return;
                meta.data.forEach((barEl, bIdx) => {
                  const p = ds.pbaRefs[bIdx];
                  if (!p || !barEl || p.fail <= 0) return;
                  const segW = Math.abs(barEl.x - barEl.base);
                  if (segW >= 26) {
                    const midX = (barEl.x + barEl.base) / 2;
                    c2d.fillStyle = '#ffffff';
                    c2d.textAlign = 'center';
                    const txt = p.sharePct >= 10 ? `${Math.round(p.sharePct)}%` : `${p.sharePct.toFixed(1)}%`;
                    c2d.fillText(txt, midX, barEl.y);
                  }
                });
              });

              // 막대 우측 끝에 모품목 총 불량수량 표시
              c2d.fillStyle = isDark ? '#cbd5e1' : '#475569';
              c2d.textAlign = 'left';
              bomList.forEach((b, bIdx) => {
                let maxX = chart.scales.x.left;
                let barY = null;
                datasets.forEach((_, dsIdx) => {
                  const barEl = chart.getDatasetMeta(dsIdx)?.data?.[bIdx];
                  if (barEl && barEl.x > maxX) {
                    maxX = barEl.x;
                    barY = barEl.y;
                  }
                });
                if (barY !== null) {
                  c2d.fillText(`${b.fail}개`, maxX + 6, barY);
                }
              });

              c2d.restore();
            }
          };

          kpiChartInstances.main = new root.Chart(ctx, {
            type: 'bar',
            data: {
              labels: bomList.map(b => shortBomName(b.name)),
              datasets
            },
            plugins: [horizRatioPlugin],
            options: {
              indexAxis: 'y',
              responsive: true,
              maintainAspectRatio: false,
              animation: baseAnim,
              onClick: (_, elements) => {
                if (!elements || elements.length === 0) return;
                const el = elements[0];
                const ds = datasets[el.datasetIndex];
                const p = ds && ds.pbaRefs ? ds.pbaRefs[el.index] : null;
                if (!p) return;
                ncrState.searchQuery = p.pbaCode;
                const inp = document.getElementById('ncr-search-input');
                if (inp) inp.value = p.pbaCode;
                ncrState.subtab = 'ledger';
                try { localStorage.setItem(LS_KEYS.SUBTAB, 'ledger'); } catch (err) { /* ignore */ }
                renderAll();
              },
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    title: (items) => {
                      if (!items || !items.length) return '';
                      const b = bomList[items[0].dataIndex];
                      return b ? `${b.name} (총 ${b.fail}개 · F/R ${b.rate.toFixed(2)}%)` : '';
                    },
                    label: (c) => {
                      const ds = datasets[c.datasetIndex];
                      const p = ds && ds.pbaRefs ? ds.pbaRefs[c.dataIndex] : null;
                      if (!p) return null;
                      return `${p.pbaCode} ${p.pbaName || ''}: ${p.fail}개 (모품목 내 비중 ${p.sharePct.toFixed(1)}% · F/R ${p.rate.toFixed(2)}%)`;
                    },
                    afterLabel: (c) => {
                      const ds = datasets[c.datasetIndex];
                      const p = ds && ds.pbaRefs ? ds.pbaRefs[c.dataIndex] : null;
                      if (!p) return null;
                      return `투입 ${p.inp.toLocaleString()}개 · 주요 유형: ${p.topType} · 원인: ${p.topCause}`;
                    }
                  }
                }
              },
              scales: {
                x: {
                  stacked: true,
                  grace: '10%',
                  ticks: { color: txtColor, font: { size: 11 }, callback: v => `${v}개` },
                  grid: { color: gridColor }
                },
                y: {
                  stacked: true,
                  ticks: { color: txtColor, font: { size: 11, weight: '600' } },
                  grid: { display: false }
                }
              }
            }
          });
        }
      }

      if (detailTitleEl) detailTitleEl.textContent = '모품목·자품목 PBA 상세 집계 (행 클릭 시 대장 필터)';
      if (detailSubEl) detailSubEl.textContent = `총 ${allChildren.length}종 PBA (${sortMode === 'qty' ? '불량수량 순' : '불량률 F/R 순'})`;
      if (detailThead) {
        detailThead.innerHTML = '<tr><th>순위</th><th>모품목</th><th>PBA 코드</th><th>품명</th><th class="num-cell">INPUT</th><th class="num-cell">FAIL</th><th class="num-cell">F/R(%)</th><th>목표 대비</th><th>주요 유형</th><th>대표 원인</th></tr>';
      }
      if (detailTbody) {
        if (allChildren.length === 0) {
          detailTbody.innerHTML = '<tr><td colspan="10" style="text-align:center; padding:24px; color:#94a3b8;">집계할 PBA 데이터가 없습니다.</td></tr>';
        } else {
          detailTbody.innerHTML = allChildren.map((ch, idx) => {
            const over = targetPba > 0 && ch.rate > targetPba;
            const statusBadge = ch.fail === 0
              ? '<span style="color:#94a3b8;">양호</span>'
              : (over ? '<span class="ncr-status-pill is-over">초과</span>' : '<span class="ncr-status-pill is-ok">달성</span>');
            return `
              <tr class="ncr-kpi-click-row" data-pba-code="${esc(ch.pbaCode)}" title="클릭 시 해당 PBA 내역만 대장에서 조회">
                <td>${idx + 1}</td>
                <td>${esc(ch.bomName)}</td>
                <td><code>${esc(ch.pbaCode)}</code></td>
                <td><strong>${esc(ch.pbaName || ch.pbaSpec || '-')}</strong></td>
                <td class="num-cell">${ch.inp.toLocaleString()}</td>
                <td class="num-cell" style="font-weight:700; color:${ch.fail > 0 ? '#dc2626' : '#64748b'};">${ch.fail.toLocaleString()}</td>
                <td class="num-cell" style="font-weight:700; color:${over ? '#dc2626' : '#2563eb'};">${ch.rate.toFixed(2)}%</td>
                <td>${statusBadge}</td>
                <td>${esc(ch.topType)}</td>
                <td>${esc(ch.topCause)}</td>
              </tr>
            `;
          }).join('');
        }
      }
    }
  }

  function parseErpDateYMD(val) {
    if (val instanceof Date && !isNaN(val.getTime())) {
      return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, '0')}-${String(val.getDate()).padStart(2, '0')}`;
    }
    if (typeof val === 'number' && Number.isFinite(val) && val > 30000 && val < 70000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(val) * 86400000);
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }
    const s = String(val ?? '').trim();
    if (!s) return '';
    const num = Number(s);
    if (/^\d{5}(\.\d+)?$/.test(s) && num > 30000 && num < 70000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(num) * 86400000);
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
    }
    const m = s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const m8 = s.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m8) return `${m8[1]}-${m8[2]}-${m8[3]}`;
    return '';
  }

  function parseErpQty(val) {
    if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
    const cleaned = String(val ?? '').replace(/[,\s]/g, '');
    const n = Number(cleaned);
    return Number.isFinite(n) ? Math.round(n) : 0;
  }

  function resolveBomForPba(candidateBoms, matchText) {
    if (!candidateBoms || candidateBoms.length === 0) return null;
    if (candidateBoms.length === 1) return candidateBoms[0];
    const upper = String(matchText || '').toUpperCase();
    if (upper) {
      const hit = candidateBoms.find(b => {
        const kws = Array.isArray(b.matchKeywords) ? b.matchKeywords : [];
        if (kws.some(kw => { const k = String(kw || '').trim().toUpperCase(); return k && upper.includes(k); })) return true;
        const bc = String(b.code || '').trim().toUpperCase();
        if (bc && upper.includes(bc)) return true;
        return false;
      });
      if (hit) return hit;
    }
    return candidateBoms[0];
  }

  async function handleErpExcelUpload(file) {
    if (!file) return;
    if (!root.XLSXEngine || typeof root.XLSXEngine.parseSpreadsheetFile !== 'function') {
      alert('엑셀 파싱 엔진(XLSXEngine)이 로드되지 않았습니다.');
      return;
    }
    const parsed = await root.XLSXEngine.parseSpreadsheetFile(file);
    const sheetList = parsed?.sheets && Object.keys(parsed.sheets).length > 0
      ? Object.values(parsed.sheets)
      : [parsed?.data || []];

    let orderAdded = 0;
    let orderUpdated = 0;
    let matAdded = 0;
    let matUpdated = 0;

    const matMap = new Map();
    (ncrState.erpMats || []).forEach(m => {
      if (m && m.k) matMap.set(m.k, m);
    });

    sheetList.forEach(rows => {
      if (!Array.isArray(rows) || rows.length < 2) return;
      let headerIdx = -1;
      let hdr = [];
      for (let r = 0; r < Math.min(rows.length, 15); r++) {
        const cand = (rows[r] || []).map(c => String(c ?? '').replace(/[\s\r\n]+/g, ''));
        if (cand.includes('제조오더번호')) {
          headerIdx = r;
          hdr = cand;
          break;
        }
      }
      if (headerIdx < 0) return;

      const colIdx = (names) => hdr.findIndex(h => names.includes(h));
      const isMatSheet = colIdx(['부품', '부품코드', '자품목', '자품목코드']) >= 0 && colIdx(['필요량', '소요량']) >= 0;
      const isOrderSheet = colIdx(['품목', '품목코드', '제품코드']) >= 0;

      if (isMatSheet) {
        const idxDate = colIdx(['필요일', '소요일', '일자']);
        const idxOrder = colIdx(['제조오더번호']);
        const idxPart = colIdx(['부품', '부품코드', '자품목', '자품목코드']);
        const idxPartName = colIdx(['부품명', '자품목명', '품명']);
        const idxQty = colIdx(['필요량', '소요량']);
        const idxTarget = colIdx(['대상', '현장명', '품목명']);

        const registeredPbaSet = new Set();
        (ncrState.boms || []).forEach(b => {
          (b.pbas || []).forEach(p => {
            const pc = String(p.pbaCode || '').trim().toUpperCase();
            if (pc) registeredPbaSet.add(pc);
          });
        });

        for (let r = headerIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          if (!Array.isArray(row)) continue;
          const orderNo = idxOrder >= 0 ? String(row[idxOrder] ?? '').trim() : '';
          const partCode = idxPart >= 0 ? String(row[idxPart] ?? '').trim().toUpperCase() : '';
          const partName = idxPartName >= 0 ? String(row[idxPartName] ?? '').trim() : '';
          const reqQty = idxQty >= 0 ? parseErpQty(row[idxQty]) : 0;
          if (!orderNo || !partCode || reqQty <= 0) continue;

          // 일반 자재(저항/박스/하네스 등)는 제외하고 등록된 PBA 또는 PCB/9xx- 코드만 저장해 용량 초과 방지
          const isPbaCandidate = registeredPbaSet.has(partCode) || /^9\d{2}-/i.test(partCode) || /PCB|PBA/i.test(partName);
          if (!isPbaCandidate) continue;

          let ymd = idxDate >= 0 ? parseErpDateYMD(row[idxDate]) : '';
          if (!ymd && ncrState.erpOrders[orderNo]?.completeDate) {
            ymd = ncrState.erpOrders[orderNo].completeDate;
          }
          const y = ymd ? ymd.slice(0, 4) : String(ncrState.yearFilter !== 'ALL' ? ncrState.yearFilter : new Date().getFullYear());
          const m = ymd ? ymd.slice(5, 7) : '01';
          const target = idxTarget >= 0 ? String(row[idxTarget] ?? '').trim() : '';
          const key = `${orderNo}__${partCode}`;
          const rec = { k: key, y, m, o: orderNo, c: partCode, q: reqQty, t: target };
          if (matMap.has(key)) matUpdated++;
          else matAdded++;
          matMap.set(key, rec);
        }
      } else if (isOrderSheet) {
        const idxOrder = colIdx(['제조오더번호']);
        const idxSite = colIdx(['현장명']);
        const idxItem = colIdx(['품목', '품목코드', '제품코드']);
        const idxName = colIdx(['품목명', '제품명']);
        const idxComp = colIdx(['실완료일', '완료예정', '실착수일', '착수예정']);

        for (let r = headerIdx + 1; r < rows.length; r++) {
          const row = rows[r];
          if (!Array.isArray(row)) continue;
          const orderNo = idxOrder >= 0 ? String(row[idxOrder] ?? '').trim() : '';
          const itemCode = idxItem >= 0 ? String(row[idxItem] ?? '').trim() : '';
          if (!orderNo || !itemCode) continue;
          const itemName = idxName >= 0 ? String(row[idxName] ?? '').trim() : '';
          const site = idxSite >= 0 ? String(row[idxSite] ?? '').trim() : '';
          const completeDate = idxComp >= 0 ? parseErpDateYMD(row[idxComp]) : '';
          if (ncrState.erpOrders[orderNo]) orderUpdated++;
          else orderAdded++;
          ncrState.erpOrders[orderNo] = {
            itemCode,
            itemName: `${itemName} ${site}`.trim(),
            completeDate
          };
        }
      }
    });

    ncrState.erpMats = Array.from(matMap.values());
    if (orderAdded + orderUpdated + matAdded + matUpdated === 0) {
      alert('유효한 ERP 제조오더 또는 소요자재 데이터를 찾지 못했습니다. 엑셀 헤더(제조오더번호, 품목/부품, 필요량)를 확인해 주세요.');
      return;
    }

    await saveToDb(false);
    renderBom();
    if (typeof root.recordErpUploadMeta === 'function') {
      if (orderAdded + orderUpdated > 0) {
        await root.recordErpUploadMeta('ncrOrder', { fileName: file.name, summary: `신규 ${orderAdded}건 · 갱신 ${orderUpdated}건` });
      }
      if (matAdded + matUpdated > 0) {
        await root.recordErpUploadMeta('ncrMat', { fileName: file.name, summary: `신규 ${matAdded}건 · 갱신 ${matUpdated}건` });
      }
    }
    const parts = [];
    if (orderAdded + orderUpdated > 0) parts.push(`제조오더 신규 ${orderAdded}건·갱신 ${orderUpdated}건`);
    if (matAdded + matUpdated > 0) parts.push(`소요자재 신규 ${matAdded}건·갱신 ${matUpdated}건`);
    if (typeof root.showToast === 'function') {
      root.showToast(`ERP 반영 완료 (${parts.join(', ')})`);
    }
  }
  root.handleNcrErpExcelUpload = handleErpExcelUpload;

  function renderBom() {
    const thead = document.getElementById('ncr-pba-analysis-thead');
    const tbody = document.getElementById('ncr-pba-analysis-tbody');
    const statusEl = document.getElementById('ncr-pba-erp-status');
    const toggleBtn = document.getElementById('btn-ncr-pba-toggle-all');
    if (!thead || !tbody) return;

    const yearTarget = ncrState.yearFilter || 'ALL';
    const monthTarget = ncrState.monthFilter || 'ALL';
    const procTarget = ncrState.procFilter || 'ALL';
    const searchQ = String(ncrState.searchQuery || '').trim().toLowerCase();
    const visibleMonths = (monthTarget !== 'ALL' && /^\d{2}$/.test(monthTarget))
      ? [Math.max(0, Math.min(11, parseInt(monthTarget, 10) - 1))]
      : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

    const allBoms = Array.isArray(ncrState.boms) ? ncrState.boms : [];
    const totalPbaCount = allBoms.reduce((acc, b) => acc + ((b.pbas || []).length), 0);

    if (toggleBtn) {
      const allCollapsed = allBoms.length > 0 && allBoms.every(b => ncrState.pbaCollapsedGroups.has(b.id));
      toggleBtn.textContent = allCollapsed ? '전체 펼치기' : '전체 접기';
    }

    const monthHeaders = visibleMonths.map(i => `<th colspan="3" class="ncr-pba-m-head">${i + 1}월</th>`).join('');
    const subHeaders = visibleMonths.map(() => '<th>INPUT</th><th>FAIL</th><th>F/R</th>').join('');
    const totHeadLabel = visibleMonths.length === 1 ? `${visibleMonths[0] + 1}월 계` : '총 계';
    thead.innerHTML = `
      <tr class="header-row-primary">
        <th rowspan="2" class="ncr-pba-sticky-col ncr-pba-col-code">품목코드</th>
        <th rowspan="2" class="ncr-pba-sticky-col ncr-pba-col-name">모품목 / PBA명</th>
        <th colspan="3" class="ncr-pba-total-head">${totHeadLabel}</th>
        ${monthHeaders}
      </tr>
      <tr class="header-row-secondary">
        <th class="ncr-pba-total-sub">총투입수</th>
        <th class="ncr-pba-total-sub">총불량수</th>
        <th class="ncr-pba-total-sub">총불량률</th>
        ${subHeaders}
      </tr>
    `;

    // Build lookup: pbaCode -> [bom, ...]
    const pbaToBoms = new Map();
    const groupMap = new Map();
    allBoms.forEach(b => {
      const pbaMap = new Map();
      (b.pbas || []).forEach(p => {
        const pc = String(p.pbaCode || '').trim().toUpperCase();
        if (!pc) return;
        if (!pbaToBoms.has(pc)) pbaToBoms.set(pc, []);
        pbaToBoms.get(pc).push(b);
        if (!pbaMap.has(pc)) {
          pbaMap.set(pc, {
            pbaCode: String(p.pbaCode || '').trim(),
            pbaName: String(p.pbaName || '').trim(),
            pbaSpec: String(p.pbaSpec || '').trim(),
            req: new Array(12).fill(0),
            fail: new Array(12).fill(0)
          });
        }
      });
      groupMap.set(b.id, { bom: b, pbas: pbaMap });
    });

    // Build site -> product lookup from 검정현황 (certSavedRows) so shared PBAs resolve even without ERP 제조오더
    const certRows = getCertSavedRows();
    const certSiteMap = new Map();
    certRows.forEach(c => {
      if (!c) return;
      const site = String(c.site || '').trim().toUpperCase();
      if (!site || site.length < 2) return;
      const info = `${c.code || ''} ${c.name || ''} ${c.spec || ''}`.trim();
      if (info && !certSiteMap.has(site)) certSiteMap.set(site, info);
    });
    const findCertInfoByTarget = (targetText) => {
      const t = String(targetText || '').trim().toUpperCase();
      if (!t || t.length < 2) return '';
      if (certSiteMap.has(t)) return certSiteMap.get(t);
      for (const [site, info] of certSiteMap.entries()) {
        if (t.includes(site) || site.includes(t)) return info;
      }
      return '';
    };

    // Aggregate ERP 소요자재 (only registered PBA codes)
    (ncrState.erpMats || []).forEach(mat => {
      if (!mat || !mat.c) return;
      if (yearTarget !== 'ALL' && String(mat.y || '') !== yearTarget) return;
      const pc = String(mat.c).trim().toUpperCase();
      const candidates = pbaToBoms.get(pc);
      if (!candidates || candidates.length === 0) return;

      const order = ncrState.erpOrders[mat.o];
      const certInfo = (!order && candidates.length > 1) ? findCertInfoByTarget(mat.t) : '';
      const matchText = `${order?.itemCode || ''} ${order?.itemName || ''} ${mat.t || ''} ${certInfo}`;
      const targetBom = resolveBomForPba(candidates, matchText);
      if (!targetBom) return;

      const mIdx = Math.max(0, Math.min(11, (parseInt(mat.m, 10) || 1) - 1));
      const pbaEntry = groupMap.get(targetBom.id)?.pbas.get(pc);
      if (pbaEntry) pbaEntry.req[mIdx] += (Number(mat.q) || 0);
    });

    // Aggregate 부적합관리대장 FAIL (only registered PBA codes)
    let yearNcrCount = 0;
    let matchedFailCount = 0;
    (ncrState.rows || []).forEach(row => {
      if (!row) return;
      const rYear = String(row.year || (row.actualDate || '').slice(0, 4) || (row.yearMonth || '').slice(0, 4) || '').trim();
      if (yearTarget !== 'ALL' && rYear !== yearTarget) return;
      if (procTarget !== 'ALL' && String(row.processType || '').trim() !== procTarget) return;
      yearNcrCount++;
      const pc = String(row.pbaCode || '').trim().toUpperCase();
      if (!pc) return;
      const candidates = pbaToBoms.get(pc);
      if (!candidates || candidates.length === 0) return;

      const matchText = `${row.code || ''} ${row.name || ''} ${row.spec || ''}`;
      const targetBom = resolveBomForPba(candidates, matchText);
      if (!targetBom) return;

      const mNum = parseInt(row.month || (row.actualDate || '').slice(5, 7) || '1', 10);
      const mIdx = Math.max(0, Math.min(11, (Number.isFinite(mNum) ? mNum : 1) - 1));
      const pbaEntry = groupMap.get(targetBom.id)?.pbas.get(pc);
      if (pbaEntry) {
        pbaEntry.fail[mIdx] += Math.max(0, safeInt(row.defectQty));
        matchedFailCount++;
      }
    });

    if (statusEl) {
      const orderCount = Object.keys(ncrState.erpOrders || {}).length;
      const matCount = (ncrState.erpMats || []).length;
      const yLabel = yearTarget === 'ALL' ? '전체 연도' : `${yearTarget}년`;
      statusEl.innerHTML = `
        <span>기준: <strong>${esc(yLabel)}${visibleMonths.length === 1 ? ` ${visibleMonths[0] + 1}월` : ''}</strong></span>
        <span>·</span>
        <span>등록 BOM: <strong>${allBoms.length}개 모품목 / ${totalPbaCount}종 PBA</strong></span>
        <span>·</span>
        <span>부적합대장: <strong>${yearNcrCount.toLocaleString()}건</strong> (PBA 매칭 <strong>${matchedFailCount.toLocaleString()}건</strong>)</span>
        <span>·</span>
        <span>ERP 제조오더: <strong>${orderCount.toLocaleString()}건</strong></span>
        <span>·</span>
        <span>ERP 소요자재: <strong>${matCount.toLocaleString()}건</strong></span>
        ${(orderCount > 0 || matCount > 0) ? '<button type="button" class="btn btn-xs btn-outline text-danger" id="btn-ncr-erp-clear" style="margin-left:auto;">ERP 초기화</button>' : ''}
      `;
    }

    const fmtNum = (n) => (n > 0 ? n.toLocaleString() : '0');
    const fmtRate = (fail, inp) => (inp > 0 && fail > 0 ? ((fail / inp) * 100).toFixed(2) + '%' : '0.00%');

    const grandInp = new Array(12).fill(0);
    const grandFail = new Array(12).fill(0);
    const groupRowsData = [];

    allBoms.forEach(b => {
      const grp = groupMap.get(b.id);
      const parentMatch = !searchQ || `${b.code || ''} ${b.name || ''} ${(b.matchKeywords || []).join(' ')}`.toLowerCase().includes(searchQ);
      const grpInp = new Array(12).fill(0);
      const grpFail = new Array(12).fill(0);
      const children = [];

      grp.pbas.forEach(entry => {
        const childMatch = !searchQ || `${entry.pbaCode} ${entry.pbaName || ''} ${entry.pbaSpec}`.toLowerCase().includes(searchQ);
        if (!parentMatch && !childMatch) return;

        let totInp = 0;
        let totFail = 0;
        const mCells = [];
        for (let i = 0; i < 12; i++) {
          const f = entry.fail[i];
          const inp = entry.req[i] + f;
          if (visibleMonths.includes(i)) {
            totInp += inp;
            totFail += f;
            grpInp[i] += inp;
            grpFail[i] += f;
            grandInp[i] += inp;
            grandFail[i] += f;
          }
          mCells.push({ inp, fail: f });
        }
        children.push({ ...entry, totInp, totFail, mCells });
      });

      if (searchQ && !parentMatch && children.length === 0) return;

      const grpTotInp = visibleMonths.reduce((a, i) => a + grpInp[i], 0);
      const grpTotFail = visibleMonths.reduce((a, i) => a + grpFail[i], 0);
      groupRowsData.push({ bom: b, grpInp, grpFail, grpTotInp, grpTotFail, children });
    });

    const grandTotInp = visibleMonths.reduce((a, i) => a + grandInp[i], 0);
    const grandTotFail = visibleMonths.reduce((a, i) => a + grandFail[i], 0);

    const renderMetricCells = (inpArr, failArr, totInp, totFail, isTotalRow = false) => {
      const totFr = fmtRate(totFail, totInp);
      const totFailCls = totFail > 0 ? ' is-has-fail' : '';
      let html = `
        <td class="num-cell ncr-pba-tot-col">${fmtNum(totInp)}</td>
        <td class="num-cell ncr-pba-tot-col${totFailCls}">${fmtNum(totFail)}</td>
        <td class="num-cell ncr-pba-tot-col${totFailCls}">${totFr}</td>
      `;
      visibleMonths.forEach(i => {
        const inp = inpArr[i];
        const f = failArr[i];
        const fr = fmtRate(f, inp);
        const failCls = f > 0 ? ' is-has-fail' : '';
        const dimCls = (!isTotalRow && inp === 0 && f === 0) ? ' is-zero' : '';
        html += `
          <td class="num-cell${dimCls}">${fmtNum(inp)}</td>
          <td class="num-cell${failCls}${dimCls}">${fmtNum(f)}</td>
          <td class="num-cell${failCls}${dimCls}">${fr}</td>
        `;
      });
      return html;
    };

    if (allBoms.length === 0) {
      tbody.innerHTML = '<tr><td colspan="41" style="text-align:center; padding:32px; color:#94a3b8;">등록된 PCB BOM이 없습니다. 우측 상단 <strong>PCB BOM 관리</strong> 버튼에서 모품목(폴더)과 자품목(PBA)을 추가하세요.</td></tr>';
      return;
    }

    if (groupRowsData.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${5 + visibleMonths.length * 3}" style="text-align:center; padding:32px; color:#94a3b8;">검색 조건(<strong>${esc(ncrState.searchQuery)}</strong>)에 일치하는 모품목 또는 자품목(PBA)이 없습니다.</td></tr>`;
      return;
    }

    const rowsHtml = [];
    // Grand Total Row
    rowsHtml.push(`
      <tr class="ncr-pba-grand-row">
        <td class="ncr-pba-sticky-col ncr-pba-col-code">전체 합계</td>
        <td class="ncr-pba-sticky-col ncr-pba-col-name">모품목 ${groupRowsData.length}개 (${groupRowsData.reduce((s, g) => s + g.children.length, 0)}종 PBA)</td>
        ${renderMetricCells(grandInp, grandFail, grandTotInp, grandTotFail, true)}
      </tr>
    `);

    const FOLDER_SVG = '<svg class="ncr-svg-icon ncr-icon-folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
    groupRowsData.forEach(g => {
      const isCollapsed = !searchQ && ncrState.pbaCollapsedGroups.has(g.bom.id);
      const chevron = isCollapsed ? '▸' : '▾';
      rowsHtml.push(`
        <tr class="ncr-pba-group-row${isCollapsed ? ' is-collapsed' : ''}" data-bom-id="${esc(g.bom.id)}">
          <td class="ncr-pba-sticky-col ncr-pba-col-code">
            <span class="ncr-pba-chevron">${chevron}</span>${FOLDER_SVG}<span>${esc(g.bom.code || '품목코드')}</span>
          </td>
          <td class="ncr-pba-sticky-col ncr-pba-col-name" title="${esc(g.bom.name)}">${esc(g.bom.name)} <span class="ncr-pba-cnt-badge">${g.children.length}</span></td>
          ${renderMetricCells(g.grpInp, g.grpFail, g.grpTotInp, g.grpTotFail, true)}
        </tr>
      `);

      if (!isCollapsed) {
        g.children.forEach(ch => {
          const inpArr = ch.mCells.map(c => c.inp);
          const failArr = ch.mCells.map(c => c.fail);
          rowsHtml.push(`
            <tr class="ncr-pba-child-row" data-parent-bom-id="${esc(g.bom.id)}">
              <td class="ncr-pba-sticky-col ncr-pba-col-code ncr-pba-child-code"><code>${esc(ch.pbaCode)}</code></td>
              <td class="ncr-pba-sticky-col ncr-pba-col-name" title="${esc(ch.pbaSpec || ch.pbaName || '')}">${esc(ch.pbaName || ch.pbaSpec || '-')}</td>
              ${renderMetricCells(inpArr, failArr, ch.totInp, ch.totFail, false)}
            </tr>
          `);
        });
      }
    });

    tbody.innerHTML = rowsHtml.join('');
  }

  function renderBomTree() {
    const treeEl = document.getElementById('ncr-bom-folder-tree');
    if (!treeEl) return;
    const q = ncrState.bomSearch.trim().toLowerCase();
    const list = (ncrState.boms || []).filter(b => {
      if (!q) return true;
      const pbaText = (b.pbas || []).map(p => `${p.pbaCode} ${p.pbaName || ''} ${p.pbaSpec}`).join(' ');
      return `${b.code} ${b.name} ${(b.matchKeywords || []).join(' ')} ${pbaText}`.toLowerCase().includes(q);
    });

    if (list.length === 0) {
      treeEl.innerHTML = '<div style="color:#94a3b8; font-size:12.5px; padding:24px; text-align:center;">등록된 모품목(폴더)이 없습니다. 상단 <strong>+ 모품목(폴더) 추가</strong> 버튼을 눌러 등록하세요.</div>';
      return;
    }

    const FOLDER_SVG = '<svg class="ncr-svg-icon ncr-icon-folder" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>';
    const FILE_SVG = '<svg class="ncr-svg-icon ncr-icon-file" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>';
    treeEl.innerHTML = list.map(b => {
      const isCollapsed = !q && ncrState.bomTreeCollapsedIds.has(b.id);
      const chevron = isCollapsed ? '▸' : '▾';
      const kws = Array.isArray(b.matchKeywords) && b.matchKeywords.length > 0 ? b.matchKeywords.join(', ') : '-';
      const pbas = Array.isArray(b.pbas) ? b.pbas : [];
      const filesHtml = pbas.length > 0
        ? pbas.map((p, idx) => `
          <div class="ncr-bom-tree-file">
            ${FILE_SVG}
            <code class="ncr-bom-file-code">${esc(p.pbaCode)}</code>
            <span class="ncr-bom-file-name">${esc(p.pbaName || '-')}</span>
            <span class="ncr-bom-file-spec" title="${esc(p.pbaSpec)}">${esc(p.pbaSpec || '규격 미매칭')}</span>
            <button type="button" class="btn btn-xs btn-outline text-danger btn-ncr-tree-del-pba" data-bom-id="${esc(b.id)}" data-idx="${idx}" title="이 자품목(PBA) 삭제">삭제</button>
          </div>
        `).join('')
        : '<div class="ncr-bom-tree-empty">등록된 자품목(PBA)이 없습니다. 우측 <strong>+ 자품목</strong>으로 추가하세요.</div>';

      return `
        <div class="ncr-bom-tree-folder" data-bom-id="${esc(b.id)}">
          <div class="ncr-bom-tree-folder-head">
            <button type="button" class="ncr-bom-tree-toggle" data-bom-id="${esc(b.id)}" title="폴더 접기/펼치기">
              <span class="ncr-pba-chevron">${chevron}</span>
              ${FOLDER_SVG}
              <strong>${esc(b.name)}</strong>
              <code class="ncr-bom-folder-code">${esc(b.code)}</code>
              <span class="ncr-bom-folder-meta">자품목 ${pbas.length}종 · 키워드: ${esc(kws)}</span>
            </button>
            <div style="display:flex; gap:4px; flex-shrink:0;">
              <button type="button" class="btn btn-xs btn-outline btn-ncr-tree-quick-add" data-bom-id="${esc(b.id)}">+ 자품목</button>
              <button type="button" class="btn btn-xs btn-outline btn-ncr-bom-edit" data-id="${esc(b.id)}">수정</button>
              <button type="button" class="btn btn-xs btn-outline text-danger btn-ncr-bom-del" data-id="${esc(b.id)}">삭제</button>
            </div>
          </div>
          <div class="ncr-bom-tree-children" style="display:${isCollapsed ? 'none' : 'flex'};">
            ${filesHtml}
            <div class="ncr-bom-quick-add-form" data-bom-id="${esc(b.id)}" style="display:none;">
              <input type="text" class="form-input form-input-sm ncr-quick-pba-code" placeholder="품목코드 (예: 900-A004A)" style="width:140px;">
              <input type="text" class="form-input form-input-sm ncr-quick-pba-name" placeholder="품명 (예: G1GL-Main)" style="width:145px;">
              <input type="text" class="form-input form-input-sm ncr-quick-pba-spec" placeholder="규격 (자재소요량 업로드 시 자동매칭)" style="flex:1;">
              <button type="button" class="btn btn-xs btn-primary btn-ncr-quick-save" data-bom-id="${esc(b.id)}">추가</button>
              <button type="button" class="btn btn-xs btn-outline btn-ncr-quick-cancel" data-bom-id="${esc(b.id)}">취소</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function openBomTreeModal() {
    const overlay = document.getElementById('ncr-bom-tree-modal-overlay');
    if (!overlay) return;
    renderBomTree();
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeBomTreeModal() {
    const overlay = document.getElementById('ncr-bom-tree-modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function renderAll() {
    syncRowItemGroupsFromMaster();
    syncYearOptions();
    syncProcFilterOptions();
    const tplName = localStorage.getItem(LS_KEYS.TPL_NAME);
    const tplLbl = document.getElementById('ncr-tpl-status-label');
    if (tplLbl) tplLbl.textContent = tplName ? '양식 등록됨' : '양식 등록';

    document.querySelectorAll('#ncr-subtab-group .plan-seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.ncrSubtab === ncrState.subtab);
    });
    const pLedger = document.getElementById('ncr-pane-ledger');
    const pKpi = document.getElementById('ncr-pane-kpi');
    const pBom = document.getElementById('ncr-pane-bom');
    if (pLedger) pLedger.style.display = ncrState.subtab === 'ledger' ? 'flex' : 'none';
    if (pKpi) pKpi.style.display = ncrState.subtab === 'kpi' ? 'flex' : 'none';
    if (pBom) pBom.style.display = ncrState.subtab === 'bom' ? 'flex' : 'none';

    if (ncrState.subtab === 'ledger') renderLedger();
    else if (ncrState.subtab === 'kpi') renderKpi();
    else renderBom();
  }

  let activePbaTreeContext = null;

  function closePbaTreePopover() {
    const pop = document.getElementById('ncr-pba-tree-popover');
    if (pop) pop.classList.remove('is-open');
    activePbaTreeContext = null;
  }

  function openPbaTreePopover(triggerBtn, rowId) {
    const r = ncrState.rows.find(x => x.id === rowId);
    if (!r || !triggerBtn) return;

    let pop = document.getElementById('ncr-pba-tree-popover');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'ncr-pba-tree-popover';
      pop.className = 'ncr-pba-tree-popover';
      document.body.appendChild(pop);

      pop.addEventListener('click', (e) => {
        e.stopPropagation();
        const folderBtn = e.target.closest('.ncr-pba-folder-btn');
        if (folderBtn) {
          const itemsEl = folderBtn.nextElementSibling;
          const isOpen = folderBtn.classList.toggle('is-open');
          if (itemsEl) itemsEl.classList.toggle('is-open', isOpen);
          const arrow = folderBtn.querySelector('.ncr-pba-folder-arrow');
          if (arrow) arrow.textContent = isOpen ? '▾' : '▸';
          return;
        }
        const subBtn = e.target.closest('.ncr-pba-sub-item');
        if (subBtn && activePbaTreeContext) {
          const { row, btn } = activePbaTreeContext;
          row.pbaBomId = subBtn.dataset.bomId || '';
          row.pbaCode = subBtn.dataset.pbaCode || '';
          row.pbaSpec = subBtn.dataset.pbaSpec || '';
          btn.textContent = row.pbaCode || '선택';
          const specTd = btn.closest('tr')?.querySelector('.ncr-inline-pba-spec');
          if (specTd) specTd.textContent = row.pbaSpec || '-';
          saveToDb(true);
          closePbaTreePopover();
        }
      });
    }

    if (activePbaTreeContext && activePbaTreeContext.btn === triggerBtn && pop.classList.contains('is-open')) {
      closePbaTreePopover();
      return;
    }

    activePbaTreeContext = { row: r, btn: triggerBtn };
    const curPba = String(r.pbaCode || '').trim();
    const matchedBom = (r.pbaBomId && ncrState.boms.find(b => b.id === r.pbaBomId))
      || (curPba ? ncrState.boms.find(b => (b.pbas || []).some(p => String(p.pbaCode || '').trim() === curPba)) : null)
      || findBomForProduct(r.code, r.name);

    const clearHtml = `
      <button type="button" class="ncr-pba-sub-item" data-bom-id="" data-pba-code="" data-pba-spec="" style="border-bottom:1px solid #e2e8f0; margin-bottom:4px;">
        <span class="ncr-pba-sub-code" style="color:#64748b;">선택 해제</span>
      </button>
    `;

    const folderSvg = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0; color:#475569;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`;
    const foldersHtml = ncrState.boms.map(bom => {
      const isOpen = matchedBom && matchedBom.id === bom.id;
      const pbas = Array.isArray(bom.pbas) ? bom.pbas : [];
      return `
        <button type="button" class="ncr-pba-folder-btn ${isOpen ? 'is-open' : ''}">
          <span class="ncr-pba-folder-arrow">${isOpen ? '▾' : '▸'}</span>
          ${folderSvg}
          <span>${esc(bom.name || bom.code)}</span>
        </button>
        <div class="ncr-pba-folder-items ${isOpen ? 'is-open' : ''}">
          ${pbas.map(p => {
            const pc = String(p.pbaCode || '').trim();
            const ps = String(p.pbaSpec || '').trim();
            const sel = curPba && curPba === pc;
            return `
              <button type="button" class="ncr-pba-sub-item ${sel ? 'is-selected' : ''}" data-bom-id="${esc(bom.id)}" data-pba-code="${esc(pc)}" data-pba-spec="${esc(ps)}">
                <span class="ncr-pba-sub-code">${esc(pc)}</span>
                ${ps ? `<span class="ncr-pba-sub-spec">${esc(ps)}</span>` : ''}
              </button>
            `;
          }).join('')}
        </div>
      `;
    }).join('');

    pop.innerHTML = clearHtml + foldersHtml;

    const rect = triggerBtn.getBoundingClientRect();
    pop.classList.add('is-open');
    const popW = Math.min(360, Math.max(280, pop.offsetWidth || 280));
    const popH = Math.min(320, pop.offsetHeight || 260);
    let left = rect.left;
    if (left + popW > window.innerWidth - 12) left = Math.max(8, window.innerWidth - popW - 12);
    let top = rect.bottom + 4;
    if (top + popH > window.innerHeight - 12) top = Math.max(8, rect.top - popH - 4);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
  }

  function syncModalDefectSelect(selectedVal = '동작이상') {
    const sel = document.getElementById('ncr-f-defect-name');
    if (!sel) return;
    const choices = getAllDefectNames();
    const cur = String(selectedVal || '').trim();
    sel.innerHTML = `<option value="">선택</option>` +
      choices.map(d => `<option value="${esc(d)}">${esc(d)}</option>`).join('') +
      (cur && !choices.includes(cur) ? `<option value="${esc(cur)}">${esc(cur)}</option>` : '') +
      `<option value="__ADD_DEFECT__">+ 불량명 추가...</option>`;
    sel.value = cur || (choices.includes('동작이상') ? '동작이상' : '');
  }

  function syncModalBomAndPbaSelect(bomId, selectedPbaCode = '') {
    const bomSel = document.getElementById('ncr-f-pba-bom');
    const pbaWrap = document.getElementById('ncr-f-pba-code-wrap');
    const pbaSel = document.getElementById('ncr-f-pba-code');
    if (!bomSel || !pbaSel) return;

    bomSel.innerHTML = `<option value="">수신기 선택</option>` +
      ncrState.boms.map(b => `<option value="${esc(b.id)}">${esc(b.name || b.code)}</option>`).join('');
    bomSel.value = bomId && ncrState.boms.some(b => b.id === bomId) ? bomId : '';

    const bom = ncrState.boms.find(b => b.id === bomSel.value);
    const curPba = String(selectedPbaCode || '').trim();
    if (bom || curPba) {
      if (pbaWrap) pbaWrap.style.display = '';
      const pbas = bom && Array.isArray(bom.pbas) ? bom.pbas : [];
      const hasCur = !curPba || pbas.some(p => String(p.pbaCode || '').trim() === curPba);
      pbaSel.innerHTML = `<option value="">자품목 선택</option>` +
        (!hasCur ? `<option value="${esc(curPba)}">${esc(curPba)}</option>` : '') +
        pbas.map(p => `<option value="${esc(p.pbaCode)}">${esc(p.pbaCode)} · ${esc(p.pbaSpec || '')}</option>`).join('');
      pbaSel.value = curPba;
    } else {
      if (pbaWrap) pbaWrap.style.display = 'none';
      pbaSel.innerHTML = `<option value="">자품목 선택</option>`;
      pbaSel.value = '';
    }
  }

  function updatePbaPickerInModal(code, name) {
    const wrap = document.getElementById('ncr-pba-bom-picker-wrap');
    const chipsEl = document.getElementById('ncr-pba-bom-chips');
    const bom = findBomForProduct(code, name);
    const bomSel = document.getElementById('ncr-f-pba-bom');
    const pbaSel = document.getElementById('ncr-f-pba-code');
    if (bom && bomSel && !bomSel.value) {
      syncModalBomAndPbaSelect(bom.id, pbaSel ? pbaSel.value : '');
    }
    if (!wrap || !chipsEl) return;
    if (!bom || !Array.isArray(bom.pbas) || bom.pbas.length === 0) {
      wrap.style.display = 'none';
      chipsEl.innerHTML = '';
      return;
    }
    wrap.style.display = 'block';
    chipsEl.innerHTML = bom.pbas.map(p => `
      <button type="button" class="ncr-pba-chip-btn" data-bom-id="${esc(bom.id)}" data-pba-code="${esc(p.pbaCode)}" data-pba-spec="${esc(p.pbaSpec)}">
        ${esc(p.pbaCode)} · ${esc(p.pbaSpec)}
      </button>
    `).join('');
  }

  function openEditModal(rowId = '') {
    const overlay = document.getElementById('ncr-edit-modal-overlay');
    if (!overlay) return;
    const dl = document.getElementById('ncr-master-code-list');
    if (dl) {
      dl.innerHTML = getMasterItems().map(it => `<option value="${esc(it.code)}">${esc(it.name || '')}</option>`).join('');
    }
    const r = rowId ? ncrState.rows.find(x => x.id === rowId) : null;
    document.getElementById('ncr-edit-modal-title').textContent = r ? '부적합 내역 수정' : '부적합 내역 등록';
    document.getElementById('ncr-edit-id').value = r ? r.id : '';
    document.getElementById('ncr-f-date').value = normalizeDateYMD(r ? r.actualDate : '');
    const initGroup = (r && r.processType) || (r?.code ? resolveItemGroupByCode(r.code, '', r.name) : '') || '감지기반';
    syncModalProcOptions(initGroup);
    document.getElementById('ncr-f-lot').value = (r && r.lotNo) || '';
    document.getElementById('ncr-f-code').value = (r && r.code) || '';
    document.getElementById('ncr-f-name').value = (r && r.name) || '';
    document.getElementById('ncr-f-spec').value = (r && r.spec) || '';
    document.getElementById('ncr-f-prod-qty').value = r ? safeInt(r.prodQty) : 0;
    document.getElementById('ncr-f-input-qty').value = r ? safeInt(r.inputQty) : 0;
    document.getElementById('ncr-f-defect-qty').value = r ? safeInt(r.defectQty) : 1;
    syncModalDefectSelect((r && r.defectName) || '동작이상');
    document.getElementById('ncr-f-action').value = (r && r.action) || '';
    document.getElementById('ncr-f-input-mode').value = (r && r.inputMode) || '';
    const initBom = (r?.pbaBomId && ncrState.boms.find(b => b.id === r.pbaBomId))
      || (r?.pbaCode ? ncrState.boms.find(b => (b.pbas || []).some(p => p.pbaCode === r.pbaCode)) : null)
      || findBomForProduct(r?.code || '', r?.name || '');
    syncModalBomAndPbaSelect(initBom ? initBom.id : '', (r && r.pbaCode) || '');
    document.getElementById('ncr-f-pba-spec').value = (r && r.pbaSpec) || '';
    document.getElementById('ncr-f-cause').value = (r && r.cause) || '';
    document.getElementById('ncr-f-remark').value = (r && r.remark) || '';

    updatePbaPickerInModal(r?.code || '', r?.name || '');
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeEditModal() {
    const overlay = document.getElementById('ncr-edit-modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function appendBomEditorRow(pbaCode = '', pbaName = '', pbaSpec = '') {
    const wrap = document.getElementById('ncr-bom-rows-editor');
    if (!wrap) return;
    const div = document.createElement('div');
    div.className = 'ncr-bom-editor-row';
    div.style.cssText = 'display:grid; grid-template-columns:115px 140px 1fr 32px; gap:6px; align-items:center;';
    div.innerHTML = `
      <input type="text" class="form-input form-input-sm ncr-bom-pba-code" placeholder="품목코드" value="${esc(pbaCode)}">
      <input type="text" class="form-input form-input-sm ncr-bom-pba-name" placeholder="품명 (표시명)" value="${esc(pbaName)}">
      <input type="text" class="form-input form-input-sm ncr-bom-pba-spec" placeholder="규격 (자재소요량 매칭)" value="${esc(pbaSpec)}">
      <button type="button" class="btn btn-xs btn-outline text-danger ncr-bom-row-del">×</button>
    `;
    wrap.appendChild(div);
  }

  function openBomModal(bomId = '') {
    const overlay = document.getElementById('ncr-bom-modal-overlay');
    if (!overlay) return;
    const b = bomId ? ncrState.boms.find(x => x.id === bomId) : null;
    document.getElementById('ncr-bom-modal-title').textContent = b ? '모품목(폴더) PCB BOM 수정' : '모품목(폴더) PCB BOM 추가';
    document.getElementById('ncr-bom-edit-id').value = b ? b.id : '';
    document.getElementById('ncr-bom-code').value = b ? b.code : '';
    document.getElementById('ncr-bom-name').value = b ? b.name : '';
    const kwInp = document.getElementById('ncr-bom-keywords');
    if (kwInp) {
      kwInp.value = b && Array.isArray(b.matchKeywords) ? b.matchKeywords.join(', ') : '';
    }
    const editor = document.getElementById('ncr-bom-rows-editor');
    if (editor) {
      editor.innerHTML = '';
      if (b && Array.isArray(b.pbas) && b.pbas.length > 0) {
        b.pbas.forEach(p => appendBomEditorRow(p.pbaCode, p.pbaName || '', p.pbaSpec || ''));
      } else {
        appendBomEditorRow('', '', '');
      }
    }
    overlay.classList.add('is-open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeBomModal() {
    const overlay = document.getElementById('ncr-bom-modal-overlay');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  // =========================================================================
  // 원본 엑셀(.xlsx) 서식 유지 월별 시트 패처 (Stored/Deflate ZIP)
  // =========================================================================
  function crc32Bytes(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) {
      crc ^= bytes[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
      }
    }
    return (crc ^ -1) >>> 0;
  }

  async function buildZipBlobFromEntries(entries) {
    const enc = new TextEncoder();
    const parts = [];
    const centralParts = [];
    let offset = 0;

    for (const ent of entries) {
      const nameBytes = enc.encode(ent.name);
      const data = ent.bytes;
      const crc = crc32Bytes(data);

      const lh = new ArrayBuffer(30 + nameBytes.length);
      const lv = new DataView(lh);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // UTF-8
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, 0, true);
      lv.setUint16(12, 0, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      new Uint8Array(lh, 30).set(nameBytes);

      parts.push(new Uint8Array(lh), data);

      const ch = new ArrayBuffer(46 + nameBytes.length);
      const cv = new DataView(ch);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, 0, true);
      cv.setUint16(14, 0, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      new Uint8Array(ch, 46).set(nameBytes);

      centralParts.push(new Uint8Array(ch));
      offset += 30 + nameBytes.length + data.length;
    }

    const cdSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new ArrayBuffer(22);
    const ev = new DataView(eocd);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, cdSize, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);

    return new Blob([...parts, ...centralParts, new Uint8Array(eocd)], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  async function decompressZipEntryBytes(entry) {
    const method = entry.compMethod !== undefined ? entry.compMethod : entry.compressionMethod;
    const raw = entry.data !== undefined ? entry.data : entry.compressedData;
    if (method === 0) return raw;
    if (method === 8 && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('deflate-raw');
      const writer = ds.writable.getWriter();
      writer.write(raw);
      writer.close();
      return new Uint8Array(await new Response(ds.readable).arrayBuffer());
    }
    throw new Error('지원되지 않는 압축 방식');
  }

  function toExcelSerialDate(dateStr) {
    const s = normalizeDateYMD(dateStr);
    const [y, m, d] = s.split('-').map(Number);
    const utc = Date.UTC(y, m - 1, d);
    const epoch = Date.UTC(1899, 11, 30);
    return Math.round((utc - epoch) / 86400000);
  }

  function xmlEscape(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function normHeaderText(s) {
    return String(s || '').replace(/[\s\r\n]+/g, '').toUpperCase();
  }

  function getWorksheetCellText(cEl, ns, sharedStrings) {
    const tAttr = cEl.getAttribute('t');
    if (tAttr === 's') {
      const vEl = cEl.getElementsByTagNameNS(ns, 'v')[0] || cEl.getElementsByTagName('v')[0];
      const idx = vEl ? parseInt(vEl.textContent, 10) : NaN;
      return Number.isFinite(idx) && sharedStrings[idx] !== undefined ? String(sharedStrings[idx]) : '';
    }
    if (tAttr === 'inlineStr') {
      const tEls = cEl.getElementsByTagNameNS(ns, 't');
      let out = '';
      for (let i = 0; i < tEls.length; i++) out += tEls[i].textContent || '';
      return out;
    }
    const tEl = cEl.getElementsByTagNameNS(ns, 't')[0];
    if (tEl) return tEl.textContent || '';
    const vEl = cEl.getElementsByTagNameNS(ns, 'v')[0];
    return vEl ? (vEl.textContent || '') : '';
  }

  function setWorksheetCellInlineText(doc, ns, cEl, text) {
    while (cEl.firstChild) cEl.removeChild(cEl.firstChild);
    if (text === '' || text === null || text === undefined) {
      cEl.removeAttribute('t');
      return;
    }
    cEl.setAttribute('t', 'inlineStr');
    const isEl = doc.createElementNS(ns, 'is');
    const tEl = doc.createElementNS(ns, 't');
    if (/^\s|\s$|\n/.test(String(text))) tEl.setAttribute('xml:space', 'preserve');
    tEl.textContent = String(text);
    isEl.appendChild(tEl);
    cEl.appendChild(isEl);
  }

  function mapHeaderToFieldKey(headerNorm) {
    if (!headerNorm) return '';
    if (['NO', '번호', '순번'].includes(headerNorm)) return 'no';
    if (['작업반', '품목그룹', '공정구분'].includes(headerNorm)) return 'processType';
    if (['제품코드', '품목코드', '코드'].includes(headerNorm)) return 'code';
    if (['완료일자', '일자', '발생일', '날짜'].includes(headerNorm)) return 'actualDate';
    if (['LOTNO.', 'LOTNO', 'LOT번호', '로트번호'].includes(headerNorm)) return 'lotNo';
    if (['제품명', '품목명', '품명'].includes(headerNorm)) return 'name';
    if (['규격', '모델/규격'].includes(headerNorm)) return 'spec';
    if (['생산수량'].includes(headerNorm)) return 'prodQty';
    if (['투입수량', '로트수량'].includes(headerNorm)) return 'inputQty';
    if (['불량수량'].includes(headerNorm)) return 'defectQty';
    if (['불량률', '불량율'].includes(headerNorm)) return 'defectRate';
    if (['자품목코드', '부품코드', 'PBA코드'].includes(headerNorm)) return 'pbaCode';
    if (['자품목', '자품목명', '자품목규격', '부품명', 'PBA규격'].includes(headerNorm)) return 'pbaSpec';
    if (['불량명'].includes(headerNorm)) return 'defectName';
    if (['불량현상'].includes(headerNorm)) return 'defectSymptom';
    if (['원인', '불량원인'].includes(headerNorm)) return 'cause';
    if (['대책', '조치', '조치내용', '개선대책', '처리방안'].includes(headerNorm)) return 'action';
    if (['내외작구분', '구분'].includes(headerNorm)) return 'inputMode';
    if (['비고'].includes(headerNorm)) return 'remark';
    return '';
  }

  function colLetterToNum(colStr) {
    let n = 0;
    const s = String(colStr || '').trim().toUpperCase();
    for (let i = 0; i < s.length; i++) {
      const code = s.charCodeAt(i);
      if (code >= 65 && code <= 90) n = n * 26 + (code - 64);
    }
    return n;
  }

  function applyHiddenColumnsToWorksheet(doc, ns, sheetData, hiddenCols = []) {
    if (!Array.isArray(hiddenCols) || hiddenCols.length === 0) return;
    const hiddenSet = new Set(hiddenCols.map(colLetterToNum).filter(n => n > 0));
    if (hiddenSet.size === 0) return;

    let colsEl = doc.getElementsByTagNameNS(ns, 'cols')[0];
    if (!colsEl) {
      colsEl = doc.createElementNS(ns, 'cols');
      doc.documentElement.insertBefore(colsEl, sheetData);
    }

    const existingCols = Array.from(colsEl.getElementsByTagNameNS(ns, 'col'));
    const newColNodes = [];
    const covered = new Set();

    existingCols.forEach(c => {
      const min = parseInt(c.getAttribute('min') || '0', 10);
      const max = parseInt(c.getAttribute('max') || String(min), 10);
      if (!min || max < min) {
        newColNodes.push(c);
        return;
      }
      let intersects = false;
      for (let k = min; k <= max; k++) {
        if (hiddenSet.has(k)) { intersects = true; break; }
      }
      if (!intersects) {
        for (let k = min; k <= max; k++) covered.add(k);
        newColNodes.push(c);
        return;
      }
      for (let k = min; k <= max; k++) {
        covered.add(k);
        const clone = c.cloneNode(true);
        clone.setAttribute('min', String(k));
        clone.setAttribute('max', String(k));
        if (hiddenSet.has(k)) clone.setAttribute('hidden', '1');
        newColNodes.push(clone);
      }
    });

    hiddenSet.forEach(k => {
      if (!covered.has(k)) {
        const c = doc.createElementNS(ns, 'col');
        c.setAttribute('min', String(k));
        c.setAttribute('max', String(k));
        c.setAttribute('width', '10');
        c.setAttribute('hidden', '1');
        newColNodes.push(c);
      }
    });

    newColNodes.sort((a, b) => parseInt(a.getAttribute('min') || '0', 10) - parseInt(b.getAttribute('min') || '0', 10));
    while (colsEl.firstChild) colsEl.removeChild(colsEl.firstChild);
    newColNodes.forEach(n => colsEl.appendChild(n));
  }

  function patchMonthlyWorksheetXml(xmlStr, monthRows, yearNum, monthNum, sharedStrings = [], options = {}) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlStr, 'application/xml');
    const ns = doc.documentElement.namespaceURI || 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const sheetData = doc.getElementsByTagNameNS(ns, 'sheetData')[0];
    if (!sheetData) return xmlStr;

    if (options && Array.isArray(options.hiddenCols) && options.hiddenCols.length > 0) {
      applyHiddenColumnsToWorksheet(doc, ns, sheetData, options.hiddenCols);
    }

    const allRows = Array.from(sheetData.getElementsByTagNameNS(ns, 'row'));
    let headerRowNum = 3;
    let headerRowEl = null;
    for (const r of allRows) {
      const cellTexts = Array.from(r.getElementsByTagNameNS(ns, 'c')).map(c =>
        normHeaderText(getWorksheetCellText(c, ns, sharedStrings))
      );
      if (
        cellTexts.some(t => t === '제품코드' || t === '품목코드') &&
        cellTexts.some(t => t === '불량명' || t === '불량현상' || t === '불량수량')
      ) {
        headerRowNum = parseInt(r.getAttribute('r'), 10) || 3;
        headerRowEl = r;
        break;
      }
    }
    const startRowNum = headerRowNum + 1;

    // 기존 제목 행의 [ YYYY년   MM월 ] 갱신 (sharedStrings 포함, 없으면 A2 셀 갱신)
    const monthTitleText = `[ ${yearNum}년   ${String(monthNum).padStart(2, '0')}월 ]`;
    let titleUpdated = false;
    let a1Cell = null;
    let a2Cell = null;
    allRows.forEach(r => {
      const rNum = parseInt(r.getAttribute('r'), 10);
      if (rNum < headerRowNum) {
        Array.from(r.getElementsByTagNameNS(ns, 'c')).forEach(c => {
          const refUpper = (c.getAttribute('r') || '').toUpperCase();
          if (refUpper === 'A1') a1Cell = c;
          if (refUpper === 'A2') a2Cell = c;
          const txt = getWorksheetCellText(c, ns, sharedStrings);
          if (/\d{4}\s*년/.test(txt)) {
            setWorksheetCellInlineText(doc, ns, c, monthTitleText);
            titleUpdated = true;
          }
        });
      }
    });
    if (options && options.sheetTitle && a1Cell) {
      setWorksheetCellInlineText(doc, ns, a1Cell, options.sheetTitle);
    }
    if (!titleUpdated && a2Cell) {
      setWorksheetCellInlineText(doc, ns, a2Cell, monthTitleText);
    }

    // 헤더명 기반 열 매핑 구성 (헤더를 찾지 못하면 기본 A~P 매핑 사용)
    const defaultCols = [
      { col: 'A', field: 'no' },
      { col: 'B', field: 'code' },
      { col: 'C', field: 'actualDate' },
      { col: 'D', field: 'lotNo' },
      { col: 'E', field: 'name' },
      { col: 'F', field: 'spec' },
      { col: 'G', field: 'prodQty' },
      { col: 'H', field: 'inputQty' },
      { col: 'I', field: 'defectQty' },
      { col: 'J', field: 'defectRate' },
      { col: 'K', field: 'pbaCode' },
      { col: 'L', field: 'pbaSpec' },
      { col: 'M', field: 'defectName' },
      { col: 'N', field: 'defectSymptom' },
      { col: 'O', field: 'cause' },
      { col: 'P', field: 'action' }
    ];

    let mappedCols = [];
    if (headerRowEl) {
      Array.from(headerRowEl.getElementsByTagNameNS(ns, 'c')).forEach(c => {
        const ref = c.getAttribute('r') || '';
        const col = ref.replace(/\d+/g, '');
        if (!col) return;
        const hNorm = normHeaderText(getWorksheetCellText(c, ns, sharedStrings));
        const field = mapHeaderToFieldKey(hNorm);
        if (field === 'action' && options && options.actionHeaderLabel) {
          setWorksheetCellInlineText(doc, ns, c, options.actionHeaderLabel);
        }
        mappedCols.push({ col, field });
      });
    }
    if (!mappedCols.some(m => m.field === 'code' || m.field === 'name' || m.field === 'defectName')) {
      mappedCols = defaultCols;
    }

    // 템플릿 데이터 첫 행(startRowNum)에서 열별 스타일(s) 추출
    const colStyles = {};
    let templateRowHeight = '';
    const sampleRow = allRows.find(r => parseInt(r.getAttribute('r'), 10) === startRowNum);
    if (sampleRow) {
      templateRowHeight = sampleRow.getAttribute('ht') || '';
      Array.from(sampleRow.getElementsByTagNameNS(ns, 'c')).forEach(c => {
        const ref = c.getAttribute('r') || '';
        const col = ref.replace(/\d+/g, '');
        const s = c.getAttribute('s');
        if (col && s) colStyles[col] = s;
      });
    }

    // 기존 데이터 행(>= startRowNum) 제거 후 월별 데이터로 채움
    allRows.forEach(r => {
      const rNum = parseInt(r.getAttribute('r'), 10);
      if (rNum >= startRowNum) sheetData.removeChild(r);
    });

    const createCell = (col, rowNum, val, isNum = false) => {
      const c = doc.createElementNS(ns, 'c');
      c.setAttribute('r', `${col}${rowNum}`);
      if (colStyles[col]) c.setAttribute('s', colStyles[col]);
      if (val === '' || val === null || val === undefined) return c;
      if (isNum && Number.isFinite(Number(val))) {
        const vEl = doc.createElementNS(ns, 'v');
        vEl.textContent = String(Number(val));
        c.appendChild(vEl);
      } else {
        setWorksheetCellInlineText(doc, ns, c, String(val));
      }
      return c;
    };

    monthRows.forEach((item, idx) => {
      const rNum = startRowNum + idx;
      const rowEl = doc.createElementNS(ns, 'row');
      rowEl.setAttribute('r', String(rNum));
      if (templateRowHeight) {
        rowEl.setAttribute('ht', templateRowHeight);
        rowEl.setAttribute('customHeight', '1');
      }
      const pQty = safeInt(item.prodQty);
      const iQty = safeInt(item.inputQty);
      const dQty = safeInt(item.defectQty);
      const rateNum = iQty > 0 ? (dQty / iQty) : 0;

      const resolved = mappedCols.map((m) => {
        switch (m.field) {
          case 'no': return [idx + 1, true];
          case 'processType': return [item.processType || '', false];
          case 'code': return [item.code || '', false];
          case 'actualDate': return [item.actualDate ? toExcelSerialDate(item.actualDate) : '', true];
          case 'lotNo': return [item.lotNo || '', false];
          case 'name': return [item.name || '', false];
          case 'spec': return [item.spec || '', false];
          case 'prodQty': return [pQty, true];
          case 'inputQty': return [iQty, true];
          case 'defectQty': return [dQty, true];
          case 'defectRate': return [rateNum, true];
          case 'pbaCode': return [item.pbaCode || '', false];
          case 'pbaSpec': return [item.pbaSpec || '', false];
          case 'defectName': return [item.defectName || '', false];
          case 'defectSymptom': return ['__PENDING_LEFT__', false];
          case 'cause': return [item.cause || '', false];
          case 'action': return [item.action || '', false];
          case 'inputMode': return [item.inputMode || '', false];
          case 'remark': return [item.remark || '', false];
          default: return ['', false];
        }
      });

      // 불량현상은 왼쪽 셀이 비어있지 않으면 "동작불량"으로 채움
      mappedCols.forEach((m, cIdx) => {
        if (m.field === 'defectSymptom') {
          const leftVal = cIdx > 0 ? resolved[cIdx - 1][0] : (item.defectName || '');
          resolved[cIdx] = [String(leftVal ?? '').trim() !== '' ? '동작불량' : '', false];
        }
        rowEl.appendChild(createCell(m.col, rNum, resolved[cIdx][0], resolved[cIdx][1]));
      });
      sheetData.appendChild(rowEl);
    });

    return new XMLSerializer().serializeToString(doc);
  }

  async function exportMonthlyExcelWithRows(byMonth, yearFilter, filePrefix, toastLabel, options = {}) {
    const tplB64 = localStorage.getItem(LS_KEYS.TPL_B64);
    if (tplB64 && root.XLSXEngine && typeof root.XLSXEngine.readZipEntries === 'function') {
      try {
        const bin = atob(tplB64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);

        const zipEntries = await root.XLSXEngine.readZipEntries(bytes.buffer);
        const dec = new TextDecoder();
        const enc = new TextEncoder();

        let sharedStrings = [];
        if (zipEntries['xl/sharedStrings.xml'] && typeof root.XLSXEngine.parseSharedStrings === 'function') {
          const ssXml = dec.decode(await decompressZipEntryBytes(zipEntries['xl/sharedStrings.xml']));
          sharedStrings = root.XLSXEngine.parseSharedStrings(ssXml);
        }

        const wbEnt = zipEntries['xl/workbook.xml'];
        const relEnt = zipEntries['xl/_rels/workbook.xml.rels'];
        const ctEnt = zipEntries['[Content_Types].xml'];
        const wbXml = dec.decode(await decompressZipEntryBytes(wbEnt));
        const relXml = dec.decode(await decompressZipEntryBytes(relEnt));

        const parser = new DOMParser();
        const wbDoc = parser.parseFromString(wbXml, 'application/xml');
        const relDoc = parser.parseFromString(relXml, 'application/xml');
        const relMap = new Map();
        Array.from(relDoc.getElementsByTagName('Relationship')).forEach(rel => {
          relMap.set(rel.getAttribute('Id'), rel.getAttribute('Target'));
        });

        const sheetNodes = Array.from(wbDoc.getElementsByTagName('sheet'));
        const sheetPathToMonth = new Map();
        sheetNodes.forEach(s => {
          const title = String(s.getAttribute('name') || '').trim();
          const mMatch = title.match(/^(\d{1,2})월$/);
          if (!mMatch) return;
          const rId = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
          const target = relMap.get(rId);
          if (target) {
            const cleanTarget = target.replace(/^\/+/, '');
            const fullPath = cleanTarget.startsWith('xl/') ? cleanTarget : `xl/${cleanTarget}`;
            sheetPathToMonth.set(fullPath, Number(mMatch[1]));
          }
        });

        const hasAll12Sheets = sheetPathToMonth.size >= 12;
        const outEntries = [];

        if (hasAll12Sheets) {
          for (const [name, ent] of Object.entries(zipEntries)) {
            if (name === 'xl/calcChain.xml') continue;
            const rawBytes = await decompressZipEntryBytes(ent);
            if (sheetPathToMonth.has(name)) {
              const mNum = sheetPathToMonth.get(name);
              const mKey = String(mNum).padStart(2, '0');
              const patchedXml = patchMonthlyWorksheetXml(dec.decode(rawBytes), byMonth.get(mKey) || [], yearFilter, mNum, sharedStrings, options);
              outEntries.push({ name, bytes: enc.encode(patchedXml) });
            } else {
              outEntries.push({ name, bytes: rawBytes });
            }
          }
        } else {
          // 단일 시트(또는 12개월 미만) 양식을 1월~12월 시트로 복제하여 생성
          const baseSheetEl = sheetNodes.find(s => /^1월$/.test(String(s.getAttribute('name') || '').trim())) || sheetNodes[0];
          const baseRId = baseSheetEl?.getAttribute('r:id') || baseSheetEl?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
          const baseTarget = relMap.get(baseRId) || 'worksheets/sheet1.xml';
          const cleanBase = baseTarget.replace(/^\.\//, '').replace(/^\/+/, '');
          const basePath = cleanBase.startsWith('xl/') ? cleanBase : `xl/${cleanBase}`;
          const tplSheetXml = dec.decode(await decompressZipEntryBytes(zipEntries[basePath]));

          const baseFileName = basePath.split('/').pop();
          const baseSheetRelsPath = `xl/worksheets/_rels/${baseFileName}.rels`;
          const baseSheetRelsBytes = zipEntries[baseSheetRelsPath]
            ? await decompressZipEntryBytes(zipEntries[baseSheetRelsPath])
            : null;

          // workbook.xml의 <sheets> 재구성
          const wbNs = wbDoc.documentElement.namespaceURI || 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
          const relNsAttr = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
          const sheetsContainer = wbDoc.getElementsByTagName('sheets')[0];
          while (sheetsContainer.firstChild) sheetsContainer.removeChild(sheetsContainer.firstChild);

          // workbook.xml.rels의 기존 worksheet 관계 제거 후 1~12월 추가
          const relRoot = relDoc.documentElement;
          const relNs = relRoot.namespaceURI || 'http://schemas.openxmlformats.org/package/2006/relationships';
          Array.from(relDoc.getElementsByTagName('Relationship')).forEach(rel => {
            if ((rel.getAttribute('Type') || '').endsWith('/worksheet')) {
              relRoot.removeChild(rel);
            }
          });

          // definedNames의 localSheetId 충돌 방지
          const definedNames = wbDoc.getElementsByTagName('definedNames')[0];
          if (definedNames) {
            while (definedNames.firstChild) definedNames.removeChild(definedNames.firstChild);
          }

          for (let m = 1; m <= 12; m++) {
            const rId = `rIdNcrSheet${m}`;
            const shEl = wbDoc.createElementNS(wbNs, 'sheet');
            shEl.setAttribute('name', `${m}월`);
            shEl.setAttribute('sheetId', String(m));
            shEl.setAttributeNS(relNsAttr, 'r:id', rId);
            sheetsContainer.appendChild(shEl);

            const rEl = relDoc.createElementNS(relNs, 'Relationship');
            rEl.setAttribute('Id', rId);
            rEl.setAttribute('Type', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet');
            rEl.setAttribute('Target', `worksheets/sheet${m}.xml`);
            relRoot.appendChild(rEl);
          }

          const newWbXml = new XMLSerializer().serializeToString(wbDoc);
          const newRelXml = new XMLSerializer().serializeToString(relDoc);

          // [Content_Types].xml 갱신
          let newCtXml = null;
          if (ctEnt) {
            const ctXml = dec.decode(await decompressZipEntryBytes(ctEnt));
            const ctDoc = parser.parseFromString(ctXml, 'application/xml');
            const ctRoot = ctDoc.documentElement;
            const ctNs = ctRoot.namespaceURI || 'http://schemas.openxmlformats.org/package/2006/content-types';
            Array.from(ctDoc.getElementsByTagName('Override')).forEach(ov => {
              const pn = ov.getAttribute('PartName') || '';
              if (/^\/xl\/worksheets\/sheet\d+\.xml$/i.test(pn) || pn === '/xl/calcChain.xml') {
                ctRoot.removeChild(ov);
              }
            });
            for (let m = 1; m <= 12; m++) {
              const ov = ctDoc.createElementNS(ctNs, 'Override');
              ov.setAttribute('PartName', `/xl/worksheets/sheet${m}.xml`);
              ov.setAttribute('ContentType', 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml');
              ctRoot.appendChild(ov);
            }
            newCtXml = new XMLSerializer().serializeToString(ctDoc);
          }

          for (const [name, ent] of Object.entries(zipEntries)) {
            if (/^xl\/worksheets\/sheet\d+\.xml$/i.test(name)) continue;
            if (/^xl\/worksheets\/_rels\/sheet\d+\.xml\.rels$/i.test(name)) continue;
            if (name === 'xl/calcChain.xml') continue;
            if (name === 'xl/workbook.xml') {
              outEntries.push({ name, bytes: enc.encode(newWbXml) });
            } else if (name === 'xl/_rels/workbook.xml.rels') {
              outEntries.push({ name, bytes: enc.encode(newRelXml) });
            } else if (name === '[Content_Types].xml' && newCtXml) {
              outEntries.push({ name, bytes: enc.encode(newCtXml) });
            } else {
              outEntries.push({ name, bytes: await decompressZipEntryBytes(ent) });
            }
          }

          for (let m = 1; m <= 12; m++) {
            const mKey = String(m).padStart(2, '0');
            const patchedXml = patchMonthlyWorksheetXml(tplSheetXml, byMonth.get(mKey) || [], yearFilter, m, sharedStrings, options);
            outEntries.push({ name: `xl/worksheets/sheet${m}.xml`, bytes: enc.encode(patchedXml) });
            if (baseSheetRelsBytes) {
              outEntries.push({ name: `xl/worksheets/_rels/sheet${m}.xml.rels`, bytes: baseSheetRelsBytes });
            }
          }
        }

        const blob = await buildZipBlobFromEntries(outEntries);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${filePrefix}_${yearFilter}년.xlsx`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        if (typeof root.showToast === 'function') root.showToast(toastLabel);
        return true;
      } catch (err) {
        console.error('원본 양식 엑셀 패치 실패:', err);
        if (typeof root.showToast === 'function') root.showToast('원본 양식 처리 중 오류가 발생해 기본 시트로 내보냅니다.');
      }
    }
    return false;
  }

  async function exportMonthlyExcel() {
    const yearFilter = ncrState.yearFilter === 'ALL' ? String(new Date().getFullYear()) : ncrState.yearFilter;
    const yearRows = ncrState.rows.filter(r => {
      const y = String(r.year || (r.actualDate || '').slice(0, 4) || '');
      return y === yearFilter;
    });

    const byMonth = new Map();
    for (let m = 1; m <= 12; m++) byMonth.set(String(m).padStart(2, '0'), []);
    yearRows.forEach(r => {
      const m = String(r.month || (r.actualDate || '').slice(5, 7) || '01').padStart(2, '0');
      if (byMonth.has(m)) byMonth.get(m).push(r);
    });

    const exportedTpl = await exportMonthlyExcelWithRows(
      byMonth,
      yearFilter,
      '부적합관리대장',
      `원본 서식을 유지하여 ${yearFilter}년 월별 엑셀을 저장했습니다.`,
      { sheetTitle: '부적합품 관리대장', actionHeaderLabel: '대책', hiddenCols: ['B', 'F', 'K', 'L'] }
    );
    if (exportedTpl) return;

    // 양식 미등록 시 기본 다중 월별 시트 내보내기
    if (root.XLSXEngine && typeof root.XLSXEngine.exportMultiSheetWorkbook === 'function') {
      const headers = [['No', '제품코드', '완료일자', 'LOT NO.', '제품명', '규격', '생산수량', '투입수량', '불량수량', '불량률', '자품목코드', '자품목', '불량명', '불량현상', '원인', '대책']];
      const sheets = [];
      for (let m = 1; m <= 12; m++) {
        const mKey = String(m).padStart(2, '0');
        const list = byMonth.get(mKey) || [];
        const rows = list.map((r, i) => [
          i + 1, r.code || '', r.actualDate || '', r.lotNo || '', r.name || '', r.spec || '',
          safeInt(r.prodQty), safeInt(r.inputQty), safeInt(r.defectQty), formatDefectRate(safeInt(r.defectQty), safeInt(r.inputQty)),
          r.pbaCode || '', r.pbaSpec || '', r.defectName || '',
          String(r.defectName || '').trim() !== '' ? '동작불량' : '',
          r.cause || '', r.action || ''
        ]);
        sheets.push({ name: `${m}월`, headers, rows });
      }
      root.XLSXEngine.exportMultiSheetWorkbook(sheets, `부적합관리대장_${yearFilter}년.xls`);
      return;
    }

    if (typeof root.showToast === 'function') {
      root.showToast('엑셀 엔진(XLSXEngine)이 로드되지 않았습니다. 새로고침(Ctrl+F5) 후 다시 시도해 주세요.');
    }
  }

  async function exportCombinedMonthlyExcel() {
    const yearFilter = ncrState.yearFilter === 'ALL' ? String(new Date().getFullYear()) : ncrState.yearFilter;
    const lsMod = root.LotShipmentModule;
    if (lsMod && typeof lsMod.isDbLoaded === 'function' && !lsMod.isDbLoaded() && typeof lsMod.loadFromDb === 'function') {
      await lsMod.loadFromDb(false);
    }
    const rawProd = lsMod && typeof lsMod.getProdRows === 'function' ? lsMod.getProdRows() : [];
    const prodList = rawProd.filter(p => {
      if (!p) return false;
      const code = String(p.code || '').trim();
      const y = String(p.date || '').slice(0, 4);
      return /^P/i.test(code) && y === yearFilter;
    });

    if (prodList.length === 0) {
      if (typeof root.showToast === 'function') {
        root.showToast(`${yearFilter}년 LOT생산실적(P코드) 데이터가 없습니다. 로트출하관리대장에서 LOT생산실적을 먼저 첨부해 주세요.`);
      }
      return;
    }

    const yearNcrRows = ncrState.rows.filter(r => {
      const y = String(r.year || (r.actualDate || '').slice(0, 4) || '');
      return y === yearFilter;
    });

    const ncrByCodeLot = new Map();
    yearNcrRows.forEach(r => {
      const c = String(r.code || '').trim().toUpperCase();
      const l = String(r.lotNo || '').trim().toUpperCase();
      if (!c || !l) return;
      const k = `${c}||${l}`;
      if (!ncrByCodeLot.has(k)) ncrByCodeLot.set(k, []);
      ncrByCodeLot.get(k).push(r);
    });

    const matchedNcrIds = new Set();
    const byMonth = new Map();
    for (let m = 1; m <= 12; m++) byMonth.set(String(m).padStart(2, '0'), []);

    const sortedProd = [...prodList].sort((a, b) => {
      const dCmp = String(a.date || '').localeCompare(String(b.date || ''));
      if (dCmp !== 0) return dCmp;
      const cCmp = String(a.code || '').localeCompare(String(b.code || ''));
      if (cCmp !== 0) return cCmp;
      return String(a.lot || '').localeCompare(String(b.lot || ''), 'ko', { numeric: true });
    });

    sortedProd.forEach(p => {
      const mKey = String(p.date || '').slice(5, 7);
      if (!byMonth.has(mKey)) return;
      const code = String(p.code || '').trim();
      const lot = String(p.lot || '').trim();
      const pQty = Math.max(0, safeInt(p.qty));
      const mItem = findMasterItemByCode(code);
      const dispName = (mItem && typeof root.getDisplayItemName === 'function' ? root.getDisplayItemName(mItem) : '') || p.name || mItem?.name || '';
      const dispSpec = p.spec || mItem?.spec || '';

      const key = `${code.toUpperCase()}||${lot.toUpperCase()}`;
      const matched = ncrByCodeLot.get(key) || [];

      if (matched.length === 0) {
        byMonth.get(mKey).push({
          code,
          actualDate: p.date || '',
          lotNo: lot,
          name: dispName,
          spec: dispSpec,
          prodQty: pQty,
          inputQty: pQty,
          defectQty: 0,
          pbaCode: '',
          pbaSpec: '',
          defectName: '',
          cause: '',
          action: '',
          inputMode: '',
          remark: ''
        });
      } else {
        matched.forEach(ncr => matchedNcrIds.add(ncr.id));
        const mergeFieldLines = (vals, numbered = true) => {
          const clean = vals.map(v => String(v || '').trim()).filter(Boolean);
          if (clean.length === 0) return '';
          const uniq = Array.from(new Set(clean));
          if (uniq.length === 1) return uniq[0];
          return numbered ? clean.map((v, i) => `${i + 1}. ${v}`).join('\n') : uniq.join(', ');
        };
        const first = matched[0];
        const sumDefect = matched.reduce((s, x) => s + Math.max(0, safeInt(x.defectQty)), 0);
        const isRecv1 = isReceiverUnitLot(code, first.processType || mItem?.group, dispName, pQty);
        const dQty = isRecv1 ? (sumDefect > 0 ? 1 : 0) : sumDefect;
        const iQty = isRecv1 ? pQty : (pQty + dQty);

        byMonth.get(mKey).push({
          code,
          actualDate: p.date || first.actualDate || '',
          lotNo: lot,
          name: first.name || dispName,
          spec: first.spec || dispSpec,
          prodQty: pQty,
          inputQty: iQty,
          defectQty: dQty,
          pbaCode: mergeFieldLines(matched.map(x => x.pbaCode), true),
          pbaSpec: mergeFieldLines(matched.map(x => x.pbaSpec), true),
          defectName: mergeFieldLines(matched.map(x => x.defectName), false),
          cause: mergeFieldLines(matched.map(x => x.cause), true),
          action: mergeFieldLines(matched.map(x => x.action), true),
          inputMode: mergeFieldLines(matched.map(x => x.inputMode), false),
          remark: mergeFieldLines(matched.map(x => x.remark), false)
        });
      }
    });

    const unmatchedGroups = new Map();
    yearNcrRows.forEach(ncr => {
      if (matchedNcrIds.has(ncr.id)) return;
      if (!/^P/i.test(String(ncr.code || '').trim())) return;
      const gKey = ncr.lotGroupId ? `grp:${ncr.lotGroupId}` : `row:${ncr.id}`;
      if (!unmatchedGroups.has(gKey)) unmatchedGroups.set(gKey, []);
      unmatchedGroups.get(gKey).push(ncr);
    });
    unmatchedGroups.forEach(grpRows => {
      const first = grpRows[0];
      const mKey = String(first.month || (first.actualDate || '').slice(5, 7) || '01').padStart(2, '0');
      if (!byMonth.has(mKey)) return;
      if (grpRows.length === 1) {
        byMonth.get(mKey).push(first);
        return;
      }
      const mergeFieldLines = (vals, numbered = true) => {
        const clean = vals.map(v => String(v || '').trim()).filter(Boolean);
        if (clean.length === 0) return '';
        const uniq = Array.from(new Set(clean));
        if (uniq.length === 1) return uniq[0];
        return numbered ? clean.map((v, i) => `${i + 1}. ${v}`).join('\n') : uniq.join(', ');
      };
      const pQty = Math.max(0, safeInt(first.prodQty));
      const sumDefect = grpRows.reduce((s, x) => s + Math.max(0, safeInt(x.defectQty)), 0);
      const isRecv1 = isReceiverUnitLot(first.code, first.processType, first.name, pQty);
      const dQty = isRecv1 ? (sumDefect > 0 ? 1 : 0) : sumDefect;
      const iQty = isRecv1 ? pQty : Math.max(safeInt(first.inputQty), pQty + dQty);
      byMonth.get(mKey).push({
        ...first,
        prodQty: pQty,
        inputQty: iQty,
        defectQty: dQty,
        pbaCode: mergeFieldLines(grpRows.map(x => x.pbaCode), true),
        pbaSpec: mergeFieldLines(grpRows.map(x => x.pbaSpec), true),
        defectName: mergeFieldLines(grpRows.map(x => x.defectName), false),
        cause: mergeFieldLines(grpRows.map(x => x.cause), true),
        action: mergeFieldLines(grpRows.map(x => x.action), true),
        inputMode: mergeFieldLines(grpRows.map(x => x.inputMode), false),
        remark: mergeFieldLines(grpRows.map(x => x.remark), false)
      });
    });

    const exportedTpl = await exportMonthlyExcelWithRows(
      byMonth,
      yearFilter,
      '공정검사관리대장',
      `${yearFilter}년 LOT생산실적(P코드) + 부적합 통합 엑셀을 저장했습니다.`,
      { sheetTitle: '공정검사 관리대장', actionHeaderLabel: '처리방안', hiddenCols: ['B', 'K', 'L'] }
    );
    if (exportedTpl) return;

    if (root.XLSXEngine && typeof root.XLSXEngine.exportMultiSheetWorkbook === 'function') {
      const headers = [['No', '품목코드', '완료일자', 'LOT NO.', '제품명', '모델/규격', '생산수량', '투입수량', '불량수량', '불량률', '자품목코드', '자품목', '불량명', '불량현상', '처리방안', '내외작 구분']];
      const sheets = [];
      for (let m = 1; m <= 12; m++) {
        const mKey = String(m).padStart(2, '0');
        const list = byMonth.get(mKey) || [];
        const rows = list.map((r, i) => [
          i + 1, r.code || '', r.actualDate || '', r.lotNo || '', r.name || '', r.spec || '',
          safeInt(r.prodQty), safeInt(r.inputQty), safeInt(r.defectQty),
          safeInt(r.inputQty) > 0 && safeInt(r.defectQty) > 0 ? formatDefectRate(safeInt(r.defectQty), safeInt(r.inputQty)) : '0%',
          r.pbaCode || '', r.pbaSpec || '', r.defectName || '',
          String(r.defectName || '').trim() !== '' ? '동작불량' : '',
          r.action || r.cause || '', r.inputMode || ''
        ]);
        sheets.push({ name: `${m}월`, headers, rows });
      }
      root.XLSXEngine.exportMultiSheetWorkbook(sheets, `공정검사관리대장_${yearFilter}년.xls`);
      if (typeof root.showToast === 'function') {
        root.showToast(`${yearFilter}년 LOT생산실적(P코드) + 부적합 통합 엑셀을 저장했습니다.`);
      }
      return;
    }

    if (typeof root.showToast === 'function') {
      root.showToast('엑셀 엔진(XLSXEngine)이 로드되지 않았습니다. 새로고침(Ctrl+F5) 후 다시 시도해 주세요.');
    }
  }

  function initEvents() {
    if (ncrState.initialized) return;
    ncrState.initialized = true;
    loadLocal();

    document.getElementById('ncr-subtab-group')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-ncr-subtab]');
      if (!btn) return;
      ncrState.subtab = btn.dataset.ncrSubtab;
      try { localStorage.setItem(LS_KEYS.SUBTAB, ncrState.subtab); } catch (err) { /* ignore */ }
      renderAll();
    });

    document.getElementById('ncr-year-filter')?.addEventListener('change', (e) => {
      ncrState.yearFilter = e.target.value;
      ncrState.currentPage = 1;
      renderAll();
    });
    document.getElementById('ncr-month-filter')?.addEventListener('change', (e) => {
      ncrState.monthFilter = e.target.value;
      ncrState.currentPage = 1;
      renderAll();
    });
    document.getElementById('ncr-proc-filter')?.addEventListener('change', (e) => {
      ncrState.procFilter = e.target.value;
      ncrState.currentPage = 1;
      renderAll();
    });
    document.getElementById('ncr-search-input')?.addEventListener('input', (e) => {
      ncrState.searchQuery = e.target.value || '';
      ncrState.currentPage = 1;
      renderAll();
    });
    document.getElementById('ncr-row-limit')?.addEventListener('change', (e) => {
      const v = e.target.value;
      ncrState.pageSize = v === 'ALL' ? 'ALL' : (parseInt(v, 10) || 50);
      ncrState.currentPage = 1;
      renderLedger();
    });
    document.getElementById('ncr-page-btns')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.ncr-page-btn');
      if (!btn || btn.disabled) return;
      const p = parseInt(btn.dataset.page, 10);
      if (Number.isFinite(p) && p >= 1) {
        ncrState.currentPage = p;
        renderLedger();
      }
    });
    document.getElementById('ncr-bom-search')?.addEventListener('input', (e) => {
      ncrState.bomSearch = e.target.value || '';
      renderBomTree();
    });

    document.getElementById('btn-ncr-add')?.addEventListener('click', () => {
      let dateStr = normalizeDateYMD('');
      const fy = ncrState.filterYear && ncrState.filterYear !== 'ALL' ? String(ncrState.filterYear) : '';
      const fm = ncrState.filterMonth && ncrState.filterMonth !== 'ALL' ? String(ncrState.filterMonth).padStart(2, '0') : '';
      if (fy && dateStr.slice(0, 4) !== fy) {
        dateStr = `${fy}-${fm || dateStr.slice(5, 7)}-${dateStr.slice(8, 10)}`;
      } else if (fm && dateStr.slice(5, 7) !== fm) {
        dateStr = `${dateStr.slice(0, 4)}-${fm}-01`;
      }
      const procVal = ncrState.filterProc && ncrState.filterProc !== 'ALL' ? ncrState.filterProc : '감지기반';
      ncrState.rows.unshift({
        id: `ncr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        year: dateStr.slice(0, 4),
        month: dateStr.slice(5, 7),
        yearMonth: `${dateStr.slice(0, 4)}. ${dateStr.slice(5, 7)}`,
        actualDate: dateStr,
        processType: procVal,
        manualItemGroup: false,
        lotNo: '',
        code: '',
        name: '',
        spec: '',
        prodQty: 0,
        inputQty: 0,
        defectQty: 1,
        defectName: '동작이상',
        action: '',
        inputMode: '',
        pbaBomId: '',
        pbaCode: '',
        pbaSpec: '',
        cause: '',
        remark: ''
      });
      ncrState.currentPage = 1;
      saveLocal();
      saveToDb(true);
      renderAll();
      if (typeof root.showToast === 'function') root.showToast('새 부적합 행이 추가되었습니다.');
    });
    document.getElementById('btn-ncr-save-db')?.addEventListener('click', async () => {
      if (typeof root.withButtonLoading === 'function') {
        await root.withButtonLoading('btn-ncr-save-db', '저장 중...', () => saveToDb(false));
      } else {
        await saveToDb(false);
      }
    });
    document.getElementById('ncr-target-overall')?.addEventListener('change', (e) => {
      const v = parseFloat(e.target.value);
      ncrState.targetOverall = Number.isFinite(v) && v >= 0 ? v : 0.20;
      try { localStorage.setItem(LS_KEYS.TARGET_OVERALL, String(ncrState.targetOverall)); } catch (err) { /* ignore */ }
      if (ncrState.subtab === 'kpi') renderKpi();
    });
    document.getElementById('ncr-target-pba')?.addEventListener('change', (e) => {
      const v = parseFloat(e.target.value);
      ncrState.targetPba = Number.isFinite(v) && v >= 0 ? v : 1.00;
      try { localStorage.setItem(LS_KEYS.TARGET_PBA, String(ncrState.targetPba)); } catch (err) { /* ignore */ }
      if (ncrState.subtab === 'kpi') renderKpi();
    });
    document.getElementById('ncr-kpi-pba-sort')?.addEventListener('change', (e) => {
      ncrState.kpiPbaSort = e.target.value || 'rate';
      if (ncrState.subtab === 'kpi') renderKpi();
    });
    document.getElementById('ncr-kpi-view-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-kpi-view]');
      if (!btn) return;
      ncrState.kpiView = btn.dataset.kpiView || 'monthly';
      try { localStorage.setItem(LS_KEYS.KPI_VIEW, ncrState.kpiView); } catch (err) { /* ignore */ }
      if (ncrState.subtab === 'kpi') renderKpi();
    });
    document.getElementById('ncr-kpi-pba-chart-modes')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pba-chart]');
      if (!btn) return;
      ncrState.kpiPbaChartType = btn.dataset.pbaChart || 'treemap';
      if (ncrState.subtab === 'kpi') renderKpi();
    });
    const jumpToLedgerFilter = (kw) => {
      ncrState.searchQuery = kw || '';
      const inp = document.getElementById('ncr-search-input');
      if (inp) inp.value = ncrState.searchQuery;
      ncrState.subtab = 'ledger';
      try { localStorage.setItem(LS_KEYS.SUBTAB, 'ledger'); } catch (err) { /* ignore */ }
      renderAll();
    };
    document.getElementById('ncr-kpi-treemap-wrap')?.addEventListener('click', (e) => {
      const tile = e.target.closest('[data-pba-code]');
      if (tile) jumpToLedgerFilter(tile.dataset.pbaCode);
    });
    document.getElementById('ncr-kpi-detail-tbody')?.addEventListener('click', (e) => {
      const row = e.target.closest('.ncr-kpi-click-row');
      if (!row) return;
      if (row.dataset.causeGrp) {
        jumpToLedgerFilter(getCauseGroupSearchKeyword(row.dataset.causeGrp));
      } else if (row.dataset.pbaCode) {
        jumpToLedgerFilter(row.dataset.pbaCode);
      }
    });
    document.getElementById('btn-ncr-export-xlsx')?.addEventListener('click', exportMonthlyExcel);
    document.getElementById('btn-ncr-export-combined-xlsx')?.addEventListener('click', exportCombinedMonthlyExcel);

    document.getElementById('ncr-template-file-input')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const buf = await file.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i += 8192) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
        }
        const b64Str = btoa(bin);
        localStorage.setItem(LS_KEYS.TPL_B64, b64Str);
        localStorage.setItem(LS_KEYS.TPL_NAME, file.name);
        const { active, db: firestoreDb } = getFirestoreHandle();
        if (active && firestoreDb && b64Str.length < 750000) {
          firestoreDb.collection('pms_metadata').doc('ncr_xlsx_tpl').set({
            b64: b64Str,
            name: file.name,
            updatedAt: Date.now()
          }).catch(() => {});
        }
        renderAll();
        if (typeof root.showToast === 'function') root.showToast(`원본 양식(${file.name})이 등록되었습니다.`);
      } catch (err) {
        if (typeof root.showToast === 'function') root.showToast('양식 파일이 너무 크거나 읽을 수 없습니다.');
      }
      e.target.value = '';
    });

    document.getElementById('ncr-ledger-tbody')?.addEventListener('change', (e) => {
      const rowChk = e.target.closest('.ncr-row-chk');
      if (rowChk) {
        const id = rowChk.dataset.id;
        const r = id ? ncrState.rows.find(x => x && x.id === id) : null;
        if (r) {
          getGroupSiblings(r).forEach(s => {
            if (rowChk.checked) ncrState.selectedIds.add(s.id);
            else ncrState.selectedIds.delete(s.id);
          });
          renderLedger();
        }
        return;
      }

      const defectSel = e.target.closest('.ncr-inline-defect');
      if (defectSel) {
        const r = ncrState.rows.find(x => x.id === defectSel.dataset.id);
        if (!r) return;
        if (defectSel.value === '__ADD_DEFECT__') {
          const added = addCustomDefectName(prompt('추가할 불량명을 입력하세요:', '') || '');
          if (added) {
            r.defectName = added;
            saveToDb(true);
            renderLedger();
          } else {
            defectSel.value = r.defectName || '';
          }
          return;
        }
        r.defectName = defectSel.value;
        saveToDb(true);
        return;
      }

      const actionSel = e.target.closest('.ncr-inline-action');
      if (actionSel) {
        const r = ncrState.rows.find(x => x.id === actionSel.dataset.id);
        if (r) {
          if (isRowLocked(r)) {
            actionSel.value = r.action || '';
            return;
          }
          r.action = actionSel.value;
          saveToDb(true);
        }
        return;
      }

      const modeSel = e.target.closest('.ncr-inline-mode');
      if (modeSel) {
        const r = ncrState.rows.find(x => x.id === modeSel.dataset.id);
        if (r) {
          r.inputMode = modeSel.value;
          saveToDb(true);
        }
        return;
      }

      const txtInp = e.target.closest('.ncr-inline-text');
      if (txtInp) {
        const r = ncrState.rows.find(x => x.id === txtInp.dataset.id);
        const field = txtInp.dataset.field;
        if (r && field) {
          if (isRowLocked(r)) {
            txtInp.value = r[field] || '';
            return;
          }
          r[field] = txtInp.value.trim();
          saveToDb(true);
        }
      }
    });

    document.getElementById('ncr-ledger-tbody')?.addEventListener('click', (e) => {
      const pbaTrigger = e.target.closest('.ncr-pba-tree-trigger');
      if (pbaTrigger) {
        e.stopPropagation();
        openPbaTreePopover(pbaTrigger, pbaTrigger.dataset.id);
        return;
      }
      const editBtn = e.target.closest('.btn-ncr-edit');
      if (editBtn) {
        openEditModal(editBtn.dataset.id);
        return;
      }
      const delBtn = e.target.closest('.btn-ncr-del');
      if (delBtn) {
        if (!confirm('이 부적합 내역을 삭제하시겠습니까?')) return;
        ncrState.rows = ncrState.rows.filter(x => x.id !== delBtn.dataset.id);
        saveToDb(true);
        renderAll();
      }
    });

    let ctxRowId = '';
    const ctxMenu = document.getElementById('ncr-row-context-menu');
    const hoverTip = document.getElementById('ncr-row-hover-tooltip');
    const closeRowContextMenu = () => {
      if (ctxMenu) {
        ctxMenu.style.display = 'none';
        ctxMenu.classList.remove('is-open');
      }
      if (hoverTip) {
        hoverTip.style.display = 'none';
        hoverTip.classList.remove('is-ctx-docked');
      }
      ctxRowId = '';
    };

    function addChildPbaRow(baseRowId) {
      const baseIdx = ncrState.rows.findIndex(x => x.id === baseRowId);
      if (baseIdx < 0) return;
      const base = ncrState.rows[baseIdx];
      const groupId = base.lotGroupId || base.id;
      base.lotGroupId = groupId;

      let insertIdx = baseIdx;
      for (let i = baseIdx + 1; i < ncrState.rows.length; i++) {
        if (ncrState.rows[i].lotGroupId === groupId) insertIdx = i;
        else break;
      }

      const newRow = {
        id: `ncr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        lotGroupId: groupId,
        isChildPbaRow: true,
        done: false,
        year: base.year,
        month: base.month,
        yearMonth: base.yearMonth,
        actualDate: base.actualDate,
        processType: base.processType,
        manualItemGroup: base.manualItemGroup || false,
        lotNo: base.lotNo || '',
        site: base.site || '',
        code: base.code || '',
        name: base.name || '',
        spec: base.spec || '',
        prodQty: safeInt(base.prodQty),
        inputQty: safeInt(base.inputQty),
        defectQty: 1,
        pbaBomId: base.pbaBomId || '',
        pbaCode: '',
        pbaSpec: '',
        defectName: '동작이상',
        cause: '',
        action: '',
        inputMode: base.inputMode || '',
        remark: ''
      };
      ncrState.rows.splice(insertIdx + 1, 0, newRow);
      saveToDb(true);
      renderAll();
      if (typeof root.showToast === 'function') {
        root.showToast('같은 로트에 자품목 행을 추가했습니다.');
      }
    }

    const tbodyEl = document.getElementById('ncr-ledger-tbody');
    if (tbodyEl && hoverTip) {
      tbodyEl.addEventListener('mousemove', (e) => {
        if (ctxMenu && ctxMenu.style.display !== 'none') {
          return;
        }
        const tr = e.target.closest('tr[data-ncr-id]');
        if (!tr) {
          hoverTip.style.display = 'none';
          return;
        }
        const row = ncrState.rows.find(x => x.id === tr.dataset.ncrId);
        if (!row) {
          hoverTip.style.display = 'none';
          return;
        }
        const mItem = findMasterItemByCode(row.code);
        const dispName = (mItem && typeof root.getDisplayItemName === 'function' ? root.getDisplayItemName(mItem) : '') || row.name || mItem?.name || '-';
        const dispSpec = row.spec || mItem?.spec || '-';
        const linkedCert = findCertRowForNcr(row);
        const dispSite = row.site || linkedCert?.site || row.remark || '-';

        hoverTip.innerHTML = `
          <div class="doc-tt-row"><span class="doc-tt-lbl">품명</span><span class="doc-tt-val">${esc(dispName)}</span></div>
          <div class="doc-tt-row"><span class="doc-tt-lbl">규격</span><span class="doc-tt-val">${esc(dispSpec)}</span></div>
          <div class="doc-tt-row"><span class="doc-tt-lbl">현장명(비고)</span><span class="doc-tt-val">${esc(dispSite)}</span></div>
        `;
        hoverTip.style.display = 'block';
        const pad = 14;
        let x = e.clientX + pad;
        let y = e.clientY + pad;
        if (x + hoverTip.offsetWidth > window.innerWidth - 10) {
          x = Math.max(10, e.clientX - hoverTip.offsetWidth - pad);
        }
        if (y + hoverTip.offsetHeight > window.innerHeight - 10) {
          y = Math.max(10, e.clientY - hoverTip.offsetHeight - pad);
        }
        hoverTip.style.left = `${x}px`;
        hoverTip.style.top = `${y}px`;
      });

      tbodyEl.addEventListener('mouseleave', () => {
        if (ctxMenu && ctxMenu.style.display !== 'none') return;
        hoverTip.style.display = 'none';
      });
    }

    function confirmRowsByIds(ids) {
      const targetIds = expandIdsWithLotGroups(ids);
      let changed = 0;
      targetIds.forEach(id => {
        const r = ncrState.rows.find(x => x && x.id === id);
        if (!r || r.done) return;
        r.done = true;
        changed++;
      });
      if (changed > 0) {
        ncrState.selectedIds.clear();
        saveToDb(true);
        if (typeof root.appendAdminAuditLog === 'function') {
          root.appendAdminAuditLog('확정 처리', '부적합관리대장', `${changed}행 확정 처리`);
        }
        renderAll();
        if (typeof root.showToast === 'function') root.showToast('확정 처리했습니다.');
      }
    }

    function unconfirmOrUnlockRowsByIds(ids) {
      const targetIds = expandIdsWithLotGroups(ids);
      const isAdmin = isCurrentUserAdmin();
      let unlocked = 0;
      let blockedProd = 0;
      targetIds.forEach(id => {
        const r = ncrState.rows.find(x => x && x.id === id);
        if (!r) return;
        const prodComp = isProdCompletedRow(r);
        if (prodComp && !r.adminUnlocked) {
          if (!isAdmin) {
            blockedProd++;
            return;
          }
          r.adminUnlocked = true;
          r.done = false;
          unlocked++;
        } else if (r.done) {
          r.done = false;
          unlocked++;
        }
      });
      if (unlocked > 0) {
        ncrState.selectedIds.clear();
        saveToDb(true);
        if (typeof root.appendAdminAuditLog === 'function') {
          root.appendAdminAuditLog('잠금 해제', '부적합관리대장', `${unlocked}행 확정/잠금 해제`);
        }
        renderAll();
      }
      if (blockedProd > 0 && typeof root.showToast === 'function') {
        root.showToast('생산완료 잠금 항목은 관리자만 해제할 수 있습니다.');
      } else if (unlocked > 0 && typeof root.showToast === 'function') {
        root.showToast('확정/잠금을 해제했습니다.');
      }
    }

    function deleteCheckedRowsByIds(ids, expandGroups = true) {
      const targetIds = expandGroups ? expandIdsWithLotGroups(ids) : (Array.isArray(ids) ? ids : []);
      const isAdmin = isCurrentUserAdmin();
      const deletable = [];
      let blockedLocked = 0;
      targetIds.forEach(id => {
        const r = ncrState.rows.find(x => x && x.id === id);
        if (!r) return;
        const prodLocked = isProdCompletedRow(r) && !r.adminUnlocked;
        if (r.done || (prodLocked && !isAdmin)) {
          blockedLocked++;
          return;
        }
        deletable.push(id);
      });
      if (deletable.length === 0) {
        if (blockedLocked > 0 && typeof root.showToast === 'function') {
          root.showToast('확정 또는 생산완료 잠금된 행은 먼저 해제해야 삭제할 수 있습니다.');
        }
        return;
      }
      if (!confirm(`선택한 부적합 내역(${deletable.length}행)을 삭제하시겠습니까?${blockedLocked > 0 ? ` (잠금 ${blockedLocked}행 제외)` : ''}`)) return;
      const delSet = new Set(deletable);
      ncrState.rows = ncrState.rows.filter(x => !delSet.has(x.id));
      ncrState.selectedIds.clear();
      saveToDb(true);
      if (typeof root.appendAdminAuditLog === 'function') {
        root.appendAdminAuditLog('행 삭제', '부적합관리대장', `${deletable.length}행 삭제`);
      }
      renderAll();
      if (typeof root.showToast === 'function') root.showToast(`${deletable.length}행을 삭제했습니다.`);
    }

    document.getElementById('ncr-select-all-chk')?.addEventListener('change', (e) => {
      const list = getFilteredRows();
      const { startIdx, endIdx } = renderPagination(list.length);
      const pageRows = list.slice(startIdx, endIdx);
      pageRows.forEach(r => {
        if (e.target.checked) ncrState.selectedIds.add(r.id);
        else ncrState.selectedIds.delete(r.id);
      });
      renderLedger();
    });

    document.getElementById('ncr-ledger-summary-strip')?.addEventListener('click', (e) => {
      const ids = Array.from(ncrState.selectedIds);
      if (ids.length === 0) return;
      if (e.target.closest('#btn-ncr-bulk-confirm')) {
        confirmRowsByIds(ids);
      } else if (e.target.closest('#btn-ncr-bulk-unconfirm')) {
        unconfirmOrUnlockRowsByIds(ids);
      } else if (e.target.closest('#btn-ncr-bulk-delete')) {
        deleteCheckedRowsByIds(ids);
      }
    });

    document.getElementById('ncr-ledger-tbody')?.addEventListener('contextmenu', (e) => {
      const tr = e.target.closest('tr[data-ncr-id]');
      if (!tr || !ctxMenu) return;
      e.preventDefault();
      ctxRowId = tr.dataset.ncrId || '';
      const targetRow = ncrState.rows.find(x => x.id === ctxRowId);
      const groupSibs = targetRow ? getGroupSiblings(targetRow) : [];
      const prodLocked = groupSibs.some(s => isProdCompletedRow(s) && !s.adminUnlocked);
      const groupDone = groupSibs.some(s => Boolean(s.done));
      const locked = Boolean(groupDone || prodLocked);
      const isAdmin = isCurrentUserAdmin();

      const confirmBtn = document.getElementById('ncr-ctx-confirm');
      const unconfirmBtn = document.getElementById('ncr-ctx-unconfirm');
      const delBtn = document.getElementById('ncr-ctx-del');
      if (confirmBtn) {
        confirmBtn.disabled = groupDone;
        confirmBtn.title = groupDone ? '이미 확정된 항목입니다.' : '';
      }
      if (unconfirmBtn) {
        const canUnconfirm = locked && (!prodLocked || isAdmin);
        unconfirmBtn.disabled = !canUnconfirm;
        unconfirmBtn.textContent = prodLocked && !isAdmin ? '잠금 해제 (관리자 전용)' : '확정/잠금 해제';
        unconfirmBtn.title = prodLocked && !isAdmin ? '생산완료 잠금은 관리자만 해제할 수 있습니다.' : '';
      }
      if (delBtn) {
        delBtn.disabled = locked;
        delBtn.title = locked ? '잠금된 행은 해제 후 삭제하세요.' : '';
      }

      const linkedCert = targetRow ? findCertRowForNcr(targetRow) : null;
      const goLinkedBtn = document.getElementById('ncr-ctx-go-linked');
      const goLinkedSep = document.getElementById('ncr-ctx-go-linked-sep');
      if (goLinkedBtn) {
        goLinkedBtn.style.display = linkedCert ? 'flex' : 'none';
      }
      if (goLinkedSep) {
        goLinkedSep.style.display = linkedCert ? 'block' : 'none';
      }
      ctxMenu.style.display = 'flex';
      ctxMenu.classList.add('is-open');
      const menuW = ctxMenu.offsetWidth || 210;
      const menuH = ctxMenu.offsetHeight || 120;
      const left = Math.max(8, Math.min(e.clientX, window.innerWidth - menuW - 8));
      const top = Math.max(8, Math.min(e.clientY, window.innerHeight - menuH - 8));
      ctxMenu.style.left = `${left}px`;
      ctxMenu.style.top = `${top}px`;

      if (hoverTip && hoverTip.style.display !== 'none') {
        hoverTip.classList.add('is-ctx-docked');
        void hoverTip.offsetWidth;
        const tipW = hoverTip.offsetWidth || 260;
        const tipH = hoverTip.offsetHeight || 80;
        const tipLeft = (left + tipW > window.innerWidth - 10) ? Math.max(10, window.innerWidth - tipW - 10) : left;
        let tipTop = top + menuH + 8;
        if (tipTop + tipH > window.innerHeight - 10) {
          tipTop = Math.max(10, top - tipH - 8);
        }
        requestAnimationFrame(() => {
          hoverTip.style.left = `${tipLeft}px`;
          hoverTip.style.top = `${tipTop}px`;
        });
      }
    });

    document.getElementById('ncr-ctx-add-pba')?.addEventListener('click', () => {
      const targetId = ctxRowId;
      closeRowContextMenu();
      if (targetId) addChildPbaRow(targetId);
    });
    document.getElementById('ncr-ctx-confirm')?.addEventListener('click', () => {
      const targetId = ctxRowId;
      closeRowContextMenu();
      if (!targetId) return;
      if (ncrState.selectedIds.size > 0 && ncrState.selectedIds.has(targetId)) {
        confirmRowsByIds(Array.from(ncrState.selectedIds));
      } else {
        confirmRowsByIds([targetId]);
      }
    });
    document.getElementById('ncr-ctx-unconfirm')?.addEventListener('click', () => {
      const targetId = ctxRowId;
      closeRowContextMenu();
      if (!targetId) return;
      if (ncrState.selectedIds.size > 0 && ncrState.selectedIds.has(targetId)) {
        unconfirmOrUnlockRowsByIds(Array.from(ncrState.selectedIds));
      } else {
        unconfirmOrUnlockRowsByIds([targetId]);
      }
    });
    document.getElementById('ncr-ctx-go-linked')?.addEventListener('click', () => {
      const targetId = ctxRowId;
      closeRowContextMenu();
      const targetRow = targetId ? ncrState.rows.find(x => x.id === targetId) : null;
      const linkedCert = targetRow ? findCertRowForNcr(targetRow) : null;
      if (linkedCert && typeof root.jumpToInspectionCertRow === 'function') {
        root.jumpToInspectionCertRow(linkedCert.id);
      }
    });
    document.getElementById('ncr-ctx-del')?.addEventListener('click', () => {
      const targetId = ctxRowId;
      closeRowContextMenu();
      if (!targetId) return;
      if (ncrState.selectedIds.size > 0 && ncrState.selectedIds.has(targetId)) {
        deleteCheckedRowsByIds(Array.from(ncrState.selectedIds), true);
      } else {
        const targetRow = ncrState.rows.find(x => x.id === targetId);
        const expand = !(targetRow && targetRow.isChildPbaRow && getGroupSiblings(targetRow).length > 1);
        deleteCheckedRowsByIds([targetId], expand);
      }
    });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('#ncr-pba-tree-popover') && !e.target.closest('.ncr-pba-tree-trigger')) {
        closePbaTreePopover();
      }
      if (!e.target.closest('#ncr-row-context-menu')) {
        closeRowContextMenu();
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeRowContextMenu();
    });

    document.getElementById('ncr-kpi-causes')?.addEventListener('click', (e) => {
      const row = e.target.closest('[data-cause-kw]');
      if (!row) return;
      ncrState.searchQuery = row.dataset.causeKw || '';
      const inp = document.getElementById('ncr-search-input');
      if (inp) inp.value = ncrState.searchQuery;
      ncrState.subtab = 'ledger';
      renderAll();
    });

    // 등록/수정 모달 이벤트
    document.getElementById('btn-close-ncr-modal')?.addEventListener('click', closeEditModal);
    document.getElementById('btn-cancel-ncr-modal')?.addEventListener('click', closeEditModal);
    document.getElementById('ncr-f-code')?.addEventListener('input', (e) => {
      const code = String(e.target.value || '').trim();
      const m = findMasterItemByCode(code);
      if (m) {
        document.getElementById('ncr-f-name').value = m.name || '';
        document.getElementById('ncr-f-spec').value = m.spec || '';
        syncModalProcOptions(resolveItemGroupByCode(m.code, m.group, m.name));
      }
      updatePbaPickerInModal(code, document.getElementById('ncr-f-name').value);
    });
    document.getElementById('ncr-pba-bom-chips')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.ncr-pba-chip-btn');
      if (!btn) return;
      const bomId = btn.dataset.bomId || '';
      const pbaCode = btn.dataset.pbaCode || '';
      const pbaSpec = btn.dataset.pbaSpec || '';
      syncModalBomAndPbaSelect(bomId, pbaCode);
      document.getElementById('ncr-f-pba-spec').value = pbaSpec;
    });
    document.getElementById('ncr-f-pba-bom')?.addEventListener('change', (e) => {
      syncModalBomAndPbaSelect(e.target.value, '');
      document.getElementById('ncr-f-pba-spec').value = '';
    });
    document.getElementById('ncr-f-pba-code')?.addEventListener('change', (e) => {
      const bomId = document.getElementById('ncr-f-pba-bom')?.value || '';
      const bom = ncrState.boms.find(b => b.id === bomId);
      const hit = bom?.pbas?.find(p => String(p.pbaCode || '').trim() === e.target.value);
      const code = document.getElementById('ncr-f-code')?.value || '';
      const name = document.getElementById('ncr-f-name')?.value || '';
      document.getElementById('ncr-f-pba-spec').value = hit ? String(hit.pbaSpec || '').trim() : findPbaSpecInBoms(e.target.value, code, name);
    });
    document.getElementById('ncr-f-defect-name')?.addEventListener('change', (e) => {
      if (e.target.value === '__ADD_DEFECT__') {
        const added = addCustomDefectName(prompt('추가할 불량명을 입력하세요:', '') || '');
        syncModalDefectSelect(added || '동작이상');
      }
    });

    document.getElementById('form-ncr-edit')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('ncr-edit-id').value;
      const dateStr = normalizeDateYMD(document.getElementById('ncr-f-date').value);
      const prodQty = Math.max(0, safeInt(document.getElementById('ncr-f-prod-qty').value));
      const defectQty = Math.max(0, safeInt(document.getElementById('ncr-f-defect-qty').value));
      let inputQty = Math.max(0, safeInt(document.getElementById('ncr-f-input-qty').value));
      const defectSelVal = document.getElementById('ncr-f-defect-name').value;
      const codeVal = document.getElementById('ncr-f-code').value.trim();
      const nameVal = document.getElementById('ncr-f-name').value.trim();
      const procVal = document.getElementById('ncr-f-proc').value;
      if (inputQty === 0 && (prodQty > 0 || defectQty > 0)) {
        inputQty = isReceiverUnitLot(codeVal, procVal, nameVal, prodQty) ? prodQty : (prodQty + defectQty);
      }
      const masterMatch = findMasterItemByCode(codeVal);
      const autoGroup = masterMatch ? String(masterMatch.group || '').trim() : '';
      const payload = {
        year: dateStr.slice(0, 4),
        month: dateStr.slice(5, 7),
        yearMonth: `${dateStr.slice(0, 4)}. ${dateStr.slice(5, 7)}`,
        actualDate: dateStr,
        processType: procVal,
        manualItemGroup: Boolean(autoGroup && procVal !== autoGroup),
        lotNo: document.getElementById('ncr-f-lot').value.trim(),
        code: codeVal,
        name: document.getElementById('ncr-f-name').value.trim(),
        spec: document.getElementById('ncr-f-spec').value.trim(),
        prodQty,
        inputQty,
        defectQty,
        defectName: defectSelVal === '__ADD_DEFECT__' ? '' : defectSelVal.trim(),
        action: document.getElementById('ncr-f-action').value.trim(),
        inputMode: document.getElementById('ncr-f-input-mode').value.trim(),
        pbaBomId: document.getElementById('ncr-f-pba-bom')?.value || '',
        pbaCode: document.getElementById('ncr-f-pba-code').value.trim(),
        pbaSpec: document.getElementById('ncr-f-pba-spec').value.trim(),
        cause: document.getElementById('ncr-f-cause').value.trim(),
        remark: document.getElementById('ncr-f-remark').value.trim()
      };

      if (editId) {
        const idx = ncrState.rows.findIndex(x => x.id === editId);
        if (idx >= 0) ncrState.rows[idx] = { ...ncrState.rows[idx], ...payload };
      } else {
        ncrState.rows.unshift({
          id: `ncr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          ...payload
        });
      }
      closeEditModal();
      saveToDb(true);
      renderAll();
    });

    // PBA 불량분석 & ERP 업로드 & 폴더형 PCB BOM 팝업 이벤트
    document.getElementById('btn-ncr-erp-order-upload')?.addEventListener('click', () => {
      const inp = document.getElementById('ncr-erp-order-input');
      if (inp) { inp.value = ''; inp.click(); }
    });
    document.getElementById('ncr-erp-order-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) await handleErpExcelUpload(file);
    });
    document.getElementById('btn-ncr-erp-mat-upload')?.addEventListener('click', () => {
      const inp = document.getElementById('ncr-erp-mat-input');
      if (inp) { inp.value = ''; inp.click(); }
    });
    document.getElementById('ncr-erp-mat-input')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (file) await handleErpExcelUpload(file);
    });

    document.getElementById('ncr-pba-erp-status')?.addEventListener('click', async (e) => {
      if (!e.target.closest('#btn-ncr-erp-clear')) return;
      if (!confirm('업로드된 ERP 제조오더·소요자재 데이터를 초기화하시겠습니까?')) return;
      ncrState.erpOrders = {};
      ncrState.erpMats = [];
      await saveToDb(true);
      renderBom();
    });

    document.getElementById('btn-ncr-pba-toggle-all')?.addEventListener('click', () => {
      const boms = ncrState.boms || [];
      const allCollapsed = boms.length > 0 && boms.every(b => ncrState.pbaCollapsedGroups.has(b.id));
      if (allCollapsed) {
        ncrState.pbaCollapsedGroups.clear();
      } else {
        boms.forEach(b => ncrState.pbaCollapsedGroups.add(b.id));
      }
      renderBom();
    });

    document.getElementById('ncr-pba-analysis-tbody')?.addEventListener('click', (e) => {
      const grpRow = e.target.closest('.ncr-pba-group-row');
      if (!grpRow) return;
      const bomId = grpRow.dataset.bomId;
      if (!bomId) return;
      if (ncrState.pbaCollapsedGroups.has(bomId)) ncrState.pbaCollapsedGroups.delete(bomId);
      else ncrState.pbaCollapsedGroups.add(bomId);
      renderBom();
    });

    // 폴더형 PCB BOM 관리 팝업
    document.getElementById('btn-ncr-bom-manager')?.addEventListener('click', openBomTreeModal);
    document.getElementById('btn-close-ncr-bom-tree-modal')?.addEventListener('click', closeBomTreeModal);
    document.getElementById('btn-done-ncr-bom-tree-modal')?.addEventListener('click', closeBomTreeModal);

    document.getElementById('ncr-bom-folder-tree')?.addEventListener('click', (e) => {
      const toggle = e.target.closest('.ncr-bom-tree-toggle');
      if (toggle) {
        const bomId = toggle.dataset.bomId;
        if (ncrState.bomTreeCollapsedIds.has(bomId)) ncrState.bomTreeCollapsedIds.delete(bomId);
        else ncrState.bomTreeCollapsedIds.add(bomId);
        renderBomTree();
        return;
      }

      const quickAdd = e.target.closest('.btn-ncr-tree-quick-add');
      if (quickAdd) {
        const bomId = quickAdd.dataset.bomId;
        ncrState.bomTreeCollapsedIds.delete(bomId);
        renderBomTree();
        const form = document.querySelector(`.ncr-bom-quick-add-form[data-bom-id="${bomId}"]`);
        if (form) {
          form.style.display = 'flex';
          form.querySelector('.ncr-quick-pba-code')?.focus();
        }
        return;
      }

      const quickCancel = e.target.closest('.btn-ncr-quick-cancel');
      if (quickCancel) {
        const form = quickCancel.closest('.ncr-bom-quick-add-form');
        if (form) form.style.display = 'none';
        return;
      }

      const quickSave = e.target.closest('.btn-ncr-quick-save');
      if (quickSave) {
        const bomId = quickSave.dataset.bomId;
        const form = quickSave.closest('.ncr-bom-quick-add-form');
        const pc = form?.querySelector('.ncr-quick-pba-code')?.value.trim();
        const pn = form?.querySelector('.ncr-quick-pba-name')?.value.trim() || '';
        const ps = form?.querySelector('.ncr-quick-pba-spec')?.value.trim() || '';
        if (!pc) { alert('자품목 품목코드를 입력하세요.'); return; }
        const bom = ncrState.boms.find(x => x.id === bomId);
        if (bom) {
          if (!Array.isArray(bom.pbas)) bom.pbas = [];
          if (!bom.pbas.some(p => String(p.pbaCode).trim().toUpperCase() === pc.toUpperCase())) {
            bom.pbas.push({ pbaCode: pc, pbaName: pn, pbaSpec: ps });
          }
          saveToDb(true);
          renderBomTree();
          renderBom();
        }
        return;
      }

      const delPba = e.target.closest('.btn-ncr-tree-del-pba');
      if (delPba) {
        const bomId = delPba.dataset.bomId;
        const idx = parseInt(delPba.dataset.idx, 10);
        const bom = ncrState.boms.find(x => x.id === bomId);
        if (bom && Array.isArray(bom.pbas) && idx >= 0 && confirm('이 자품목(PBA)을 삭제하시겠습니까?')) {
          bom.pbas.splice(idx, 1);
          saveToDb(true);
          renderBomTree();
          renderBom();
        }
        return;
      }

      const edit = e.target.closest('.btn-ncr-bom-edit');
      if (edit) return openBomModal(edit.dataset.id);
      const del = e.target.closest('.btn-ncr-bom-del');
      if (del && confirm('이 모품목(폴더) BOM을 삭제하시겠습니까?')) {
        ncrState.boms = ncrState.boms.filter(x => x.id !== del.dataset.id);
        saveToDb(true);
        renderBomTree();
        renderBom();
      }
    });

    // BOM 모달 이벤트
    document.getElementById('btn-ncr-bom-add')?.addEventListener('click', () => openBomModal(''));
    document.getElementById('btn-close-ncr-bom-modal')?.addEventListener('click', closeBomModal);
    document.getElementById('btn-cancel-ncr-bom')?.addEventListener('click', closeBomModal);
    document.getElementById('btn-ncr-bom-add-row')?.addEventListener('click', () => appendBomEditorRow('', '', ''));
    document.getElementById('ncr-bom-rows-editor')?.addEventListener('click', (e) => {
      const del = e.target.closest('.ncr-bom-row-del');
      if (del) del.closest('.ncr-bom-editor-row')?.remove();
    });
    document.getElementById('form-ncr-bom')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const editId = document.getElementById('ncr-bom-edit-id').value;
      const code = document.getElementById('ncr-bom-code').value.trim();
      const name = document.getElementById('ncr-bom-name').value.trim();
      const kwRaw = document.getElementById('ncr-bom-keywords')?.value || '';
      const parsedKws = kwRaw.split(',').map(s => s.trim()).filter(Boolean);
      const matchKeywords = parsedKws.length > 0 ? parsedKws : [code].filter(Boolean);
      const pbas = [];
      document.querySelectorAll('#ncr-bom-rows-editor .ncr-bom-editor-row').forEach(row => {
        const pc = row.querySelector('.ncr-bom-pba-code')?.value.trim();
        const pn = row.querySelector('.ncr-bom-pba-name')?.value.trim() || '';
        const ps = row.querySelector('.ncr-bom-pba-spec')?.value.trim() || '';
        if (pc) pbas.push({ pbaCode: pc, pbaName: pn, pbaSpec: ps });
      });
      if (editId) {
        const idx = ncrState.boms.findIndex(x => x.id === editId);
        if (idx >= 0) ncrState.boms[idx] = { ...ncrState.boms[idx], code, name, matchKeywords, pbas };
      } else {
        ncrState.boms.push({
          id: `bom_${Date.now()}`,
          code,
          name,
          matchKeywords,
          pbas
        });
      }
      closeBomModal();
      saveToDb(true);
      renderBomTree();
      renderBom();
    });
  }

  async function restoreBackupRows(importedRows, { targetYear = '2026', mode = 'overwrite', cutoffDate = '' } = {}) {
    if (!ncrState.initialized) loadLocal();
    const yTarget = String(targetYear || '').trim();
    const normalized = (importedRows || []).map((raw, idx) => {
      const code = String(raw.code || '').trim();
      const mItem = findMasterItemByCode(code) || {};
      const dateStr = normalizeDateYMD(raw.actualDate || (yTarget ? `${yTarget}-01-01` : ''));
      const year = String(raw.year || dateStr.slice(0, 4) || yTarget || new Date().getFullYear());
      const month = String(raw.month || dateStr.slice(5, 7) || '01').padStart(2, '0');
      const prodQty = Math.max(0, safeInt(raw.prodQty));
      const defectQty = Math.max(0, safeInt(raw.defectQty));
      const dispName = String(raw.name || '').trim() || (typeof root.getDisplayItemName === 'function' ? root.getDisplayItemName(mItem) : '') || mItem.name || code;
      const spec = String(raw.spec || mItem.spec || '').trim();
      const workGroup = String(raw.processType || '').trim() || resolveItemGroupByCode(code, mItem.group, dispName);
      let inputQty = Math.max(0, safeInt(raw.inputQty));
      if (inputQty === 0 && (prodQty > 0 || defectQty > 0)) {
        inputQty = isReceiverUnitLot(code, workGroup, dispName, prodQty) ? prodQty : (prodQty + defectQty);
      }
      const isDone = Boolean(raw.done || (cutoffDate && dateStr <= cutoffDate));
      return {
        id: String(raw.id || `ncr_bk_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 5)}`),
        linkedCertRowId: raw.linkedCertRowId || '',
        lotGroupId: raw.lotGroupId || '',
        done: isDone,
        year,
        month,
        yearMonth: `${year}. ${month}`,
        actualDate: dateStr,
        processType: workGroup,
        manualItemGroup: Boolean(raw.manualItemGroup),
        lotNo: String(raw.lotNo || '').trim(),
        site: String(raw.site || '').trim(),
        code,
        name: dispName,
        spec,
        prodQty,
        inputQty,
        defectQty,
        pbaBomId: raw.pbaBomId || '',
        pbaCode: String(raw.pbaCode || '').trim(),
        pbaSpec: String(raw.pbaSpec || '').trim(),
        defectName: String(raw.defectName || '').trim() || '동작이상',
        cause: String(raw.cause || '').trim(),
        action: String(raw.action || '').trim(),
        inputMode: String(raw.inputMode || '').trim() || (workGroup.includes('감지') ? '자동조립' : ''),
        remark: String(raw.remark || '').trim()
      };
    });

    if (mode === 'overwrite') {
      if (yTarget && /^\d{4}$/.test(yTarget)) {
        const otherYears = ncrState.rows.filter(r => String(r.year || (r.actualDate || '').slice(0, 4) || '') !== yTarget);
        ncrState.rows = [...normalized, ...otherYears];
      } else {
        ncrState.rows = normalized;
      }
    } else {
      ncrState.rows = [...normalized, ...ncrState.rows];
    }

    await saveToDb(false);
    renderAll();
    return { count: normalized.length, total: ncrState.rows.length };
  }

  root.NcrLedgerModule = {
    onActivate() {
      initEvents();
      renderAll();
    },
    loadFromDb,
    restoreBackupRows,
    syncFromProductionDefect,
    getBaseFilteredRows,
    getRowColVal,
    setGridSortAndFilters(sort, filters) {
      ncrState.colSort = sort || { key: null, dir: null };
      ncrState.colFilters = filters || {};
      ncrState.currentPage = 1;
    },
    renderLedger
  };
})(window);
