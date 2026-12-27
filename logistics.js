/**
 * 물류관리 모듈 (Smart MES)
 * - 검정현황 완료(일정완료) 품목 자동 유입 -> 인수확인 -> 랙(Rack) 분할 적치 -> 출고/위치 추적
 * - 랙 구조 설계 (구역 × 랙 × 단 × 칸당 파렛트 수) & 품목별 1파렛트 적재수량 기준 설정
 */
(function (root) {
  'use strict';

  const LS_KEY = 'pms_logistics_data_v1';
  const LS_SUBTAB = 'pms_logistics_subtab_v1';

  const DEFAULT_ZONES = [
    { id: 'z_A', code: 'A', name: 'A구역', racks: 7, levels: 4, palletsPerSlot: 1 },
    { id: 'z_B', code: 'B', name: 'B구역', racks: 7, levels: 4, palletsPerSlot: 1 },
    { id: 'z_C', code: 'C', name: 'C구역', racks: 7, levels: 4, palletsPerSlot: 1 },
    { id: 'z_D', code: 'D', name: 'D구역', racks: 4, levels: 4, palletsPerSlot: 1 }
  ];

  // 업로드된 창고 평면도 기준 9열 × 5행 배치 (C04/B04/A04 상단 + C/B/A 복열 + D04~D01 하단)
  const DEFAULT_FLOOR_LAYOUT = [
    { rackId: 'C-04', zoneCode: 'C', col: 2, row: 1 },
    { rackId: 'B-04', zoneCode: 'B', col: 5, row: 1 },
    { rackId: 'A-04', zoneCode: 'A', col: 8, row: 1 },

    { rackId: 'C-05', zoneCode: 'C', col: 1, row: 2 },
    { rackId: 'C-06', zoneCode: 'C', col: 1, row: 3 },
    { rackId: 'C-07', zoneCode: 'C', col: 1, row: 4 },

    { rackId: 'C-03', zoneCode: 'C', col: 3, row: 2 },
    { rackId: 'C-02', zoneCode: 'C', col: 3, row: 3 },
    { rackId: 'C-01', zoneCode: 'C', col: 3, row: 4 },

    { rackId: 'B-05', zoneCode: 'B', col: 4, row: 2 },
    { rackId: 'B-06', zoneCode: 'B', col: 4, row: 3 },
    { rackId: 'B-07', zoneCode: 'B', col: 4, row: 4 },

    { rackId: 'B-03', zoneCode: 'B', col: 6, row: 2 },
    { rackId: 'B-02', zoneCode: 'B', col: 6, row: 3 },
    { rackId: 'B-01', zoneCode: 'B', col: 6, row: 4 },

    { rackId: 'A-05', zoneCode: 'A', col: 7, row: 2 },
    { rackId: 'A-06', zoneCode: 'A', col: 7, row: 3 },
    { rackId: 'A-07', zoneCode: 'A', col: 7, row: 4 },

    { rackId: 'A-03', zoneCode: 'A', col: 9, row: 2 },
    { rackId: 'A-02', zoneCode: 'A', col: 9, row: 3 },
    { rackId: 'A-01', zoneCode: 'A', col: 9, row: 4 },

    { rackId: 'D-04', zoneCode: 'D', col: 1, row: 6 },
    { rackId: 'D-03', zoneCode: 'D', col: 2, row: 6 },
    { rackId: 'D-02', zoneCode: 'D', col: 7, row: 6 },
    { rackId: 'D-01', zoneCode: 'D', col: 8, row: 6 }
  ];

  const lgState = {
    initialized: false,
    dbLoaded: false,
    subtab: 'inbound', // 'inbound' | 'rackmap' | 'outbound'
    rackInnerView: 'map', // 'map' | 'config'
    statusFilter: 'ALL', // 'ALL' | 'WAIT_ACCEPT' | 'NEED_PLACE' | 'STORED' | 'SHIPPED'
    lineFilter: 'ALL',
    search: '',
    rackZoneFilter: 'ALL',
    rackSearch: '',
    rackEditMode: false,
    cfgSearch: '',
    cfgLineFilter: 'ALL',
    obStatusFilter: 'ALL',
    obSearch: '',
    obExpandedId: null,
    outboundCart: null, // { pendingId?, siteName, date, items: [{ id, certId, plId, slotId, code, name, spec, lotNo, line, qty }] }
    outboundPending: [], // [{ id, date, siteName, createdAt, createdBy, items: [...] }]
    pendingDetailId: null,
    outboundHistory: [], // [{ id, outboundNo, date, siteName, createdAt, createdBy, status, cancelledAt, cancelledBy, items: [...] }]
    manualLots: [], // [{ id, code, name, spec, line, lotNo, qty, createdAt }]
    excludedCertIds: {}, // { [certId]: true } (초기화 시 기존 검정완료 건 숨김 처리)
    gridRows: 6,
    gridCols: 9,
    rackNames: {}, // { [rackId]: displayName }
    rackSummaries: {}, // { [rackId]: summaryText }
    zones: JSON.parse(JSON.stringify(DEFAULT_ZONES)),
    rackPositions: {}, // { [rackId]: { col, row } }
    disabledSlots: {}, // { [slotId]: true }
    palletStandards: {}, // { [code]: number }
    lotRecords: {} // { [certId]: { certId, accepted, acceptedAt, acceptedBy, placements: [{ id, slotId, qty, initialQty }], shippedQty, note } }
  };

  let deps = {
    getDb: () => null,
    isFirestoreActive: () => false,
    getUser: () => null,
    getCertRows: () => [],
    getMasterItems: () => [],
    showToast: (msg) => console.log('[Logistics]', msg),
    isGuestReadOnly: () => false
  };

  function esc(v) {
    return String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtNum(n) {
    return (Number(n) || 0).toLocaleString('ko-KR');
  }

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function loadLocal() {
    try {
      const st = localStorage.getItem(LS_SUBTAB);
      if (st === 'config') {
        lgState.subtab = 'rackmap';
        lgState.rackInnerView = 'config';
      } else if (st === 'inbound' || st === 'rackmap' || st === 'outbound') {
        lgState.subtab = st;
      }
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.zones) && parsed.zones.length > 0) lgState.zones = parsed.zones;
        if (parsed.rackPositions && typeof parsed.rackPositions === 'object') lgState.rackPositions = parsed.rackPositions;
        if (parsed.disabledSlots && typeof parsed.disabledSlots === 'object') lgState.disabledSlots = parsed.disabledSlots;
        if (parsed.palletStandards && typeof parsed.palletStandards === 'object') lgState.palletStandards = parsed.palletStandards;
        if (parsed.lotRecords && typeof parsed.lotRecords === 'object') lgState.lotRecords = parsed.lotRecords;
        if (Array.isArray(parsed.outboundHistory)) lgState.outboundHistory = parsed.outboundHistory;
        if (Array.isArray(parsed.outboundPending)) lgState.outboundPending = parsed.outboundPending;
        if (parsed.outboundCart && typeof parsed.outboundCart === 'object') lgState.outboundCart = parsed.outboundCart;
        if (Array.isArray(parsed.manualLots)) lgState.manualLots = parsed.manualLots;
        if (parsed.excludedCertIds && typeof parsed.excludedCertIds === 'object') lgState.excludedCertIds = parsed.excludedCertIds;
        if (Number(parsed.gridRows) >= 4) lgState.gridRows = Number(parsed.gridRows);
        if (Number(parsed.gridCols) >= 4) lgState.gridCols = Number(parsed.gridCols);
        if (parsed.rackNames && typeof parsed.rackNames === 'object') lgState.rackNames = parsed.rackNames;
        if (parsed.rackSummaries && typeof parsed.rackSummaries === 'object') lgState.rackSummaries = parsed.rackSummaries;
      }
    } catch (e) { /* ignore */ }
  }

  function saveLocal() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        zones: lgState.zones,
        rackPositions: lgState.rackPositions,
        disabledSlots: lgState.disabledSlots,
        palletStandards: lgState.palletStandards,
        lotRecords: lgState.lotRecords,
        outboundHistory: lgState.outboundHistory,
        outboundPending: lgState.outboundPending,
        outboundCart: lgState.outboundCart,
        manualLots: lgState.manualLots,
        excludedCertIds: lgState.excludedCertIds,
        gridRows: lgState.gridRows,
        gridCols: lgState.gridCols,
        rackNames: lgState.rackNames,
        rackSummaries: lgState.rackSummaries
      }));
    } catch (e) { /* ignore */ }
  }

  let _lgBaseSnap = null;
  let _lgSaveInFlight = null;
  let _lgSavePending = false;
  let _lgSavePendingSilent = true;
  let _lgSaveGen = 0;
  let _lgSavingInProgress = false;
  let _lgUnsubscribe = null;

  function lgItemKey(item, fallbackPrefix) {
    if (!item || typeof item !== 'object') return '';
    if (item.id) return String(item.id);
    if (item.lotKey) return String(item.lotKey);
    if (item.lotNo && item.code) return `${item.code}__${item.lotNo}`;
    return fallbackPrefix ? `${fallbackPrefix}__${JSON.stringify(item)}` : JSON.stringify(item);
  }

  function snapshotObjToMap(obj) {
    const m = new Map();
    Object.entries(obj && typeof obj === 'object' ? obj : {}).forEach(([k, v]) => {
      try { m.set(k, JSON.stringify(v)); } catch (e) { /* ignore */ }
    });
    return m;
  }

  function snapshotArrToMap(arr, prefix) {
    const m = new Map();
    (Array.isArray(arr) ? arr : []).forEach(item => {
      const k = lgItemKey(item, prefix);
      if (k) {
        try { m.set(k, JSON.stringify(item)); } catch (e) { /* ignore */ }
      }
    });
    return m;
  }

  function syncLogisticsBaseSnapshot(src) {
    const s = src || lgState;
    _lgBaseSnap = {
      zones: snapshotArrToMap(s.zones, 'z'),
      rackPositions: snapshotObjToMap(s.rackPositions),
      disabledSlots: snapshotObjToMap(s.disabledSlots),
      palletStandards: snapshotObjToMap(s.palletStandards),
      lotRecords: snapshotObjToMap(s.lotRecords),
      outboundHistory: snapshotArrToMap(s.outboundHistory, 'oh'),
      outboundPending: snapshotArrToMap(s.outboundPending, 'op'),
      manualLots: snapshotArrToMap(s.manualLots, 'ml'),
      excludedCertIds: snapshotObjToMap(s.excludedCertIds),
      rackNames: snapshotObjToMap(s.rackNames),
      rackSummaries: snapshotObjToMap(s.rackSummaries),
      gridRows: Number(s.gridRows) || 6,
      gridCols: Number(s.gridCols) || 8
    };
  }

  function mergeLgObjThreeWay(baseMap, localObj, remoteObj) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const lObj = (localObj && typeof localObj === 'object') ? localObj : {};
    const merged = { ...((remoteObj && typeof remoteObj === 'object') ? remoteObj : {}) };
    Object.entries(lObj).forEach(([k, v]) => {
      let lJson = '';
      try { lJson = JSON.stringify(v); } catch (e) { /* ignore */ }
      if (!bMap.has(k) || !lJson || lJson !== bMap.get(k)) {
        merged[k] = v;
      }
    });
    bMap.forEach((_, k) => {
      if (!Object.prototype.hasOwnProperty.call(lObj, k)) {
        delete merged[k];
      }
    });
    return merged;
  }

  function mergeLgArrThreeWay(baseMap, localArr, remoteArr, prefix) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const localMap = new Map();
    (Array.isArray(localArr) ? localArr : []).forEach(item => {
      const k = lgItemKey(item, prefix);
      if (k) localMap.set(k, item);
    });
    const mergedMap = new Map();
    (Array.isArray(remoteArr) ? remoteArr : []).forEach(item => {
      const k = lgItemKey(item, prefix);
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

  function applyRemoteLogisticsData(d) {
    if (!d || typeof d !== 'object') return;
    if (Array.isArray(d.zones) && d.zones.length > 0) lgState.zones = d.zones;
    if (d.rackPositions && typeof d.rackPositions === 'object') lgState.rackPositions = d.rackPositions;
    if (d.disabledSlots && typeof d.disabledSlots === 'object') lgState.disabledSlots = d.disabledSlots;
    if (d.palletStandards && typeof d.palletStandards === 'object') lgState.palletStandards = d.palletStandards;
    if (d.lotRecords && typeof d.lotRecords === 'object') lgState.lotRecords = d.lotRecords;
    if (Array.isArray(d.outboundHistory)) lgState.outboundHistory = d.outboundHistory;
    if (Array.isArray(d.outboundPending)) lgState.outboundPending = d.outboundPending;
    if (Array.isArray(d.manualLots)) lgState.manualLots = d.manualLots;
    if (d.excludedCertIds && typeof d.excludedCertIds === 'object') lgState.excludedCertIds = d.excludedCertIds;
    if (Number(d.gridRows) >= 4) lgState.gridRows = Number(d.gridRows);
    if (Number(d.gridCols) >= 4) lgState.gridCols = Number(d.gridCols);
    if (d.rackNames && typeof d.rackNames === 'object') lgState.rackNames = d.rackNames;
    if (d.rackSummaries && typeof d.rackSummaries === 'object') lgState.rackSummaries = d.rackSummaries;
    syncLogisticsBaseSnapshot(lgState);
    saveLocal();
  }

  function startRealtimeSync() {
    const db = deps.getDb();
    const active = deps.isFirestoreActive();
    if (!active || !db || _lgUnsubscribe) return;
    try {
      _lgUnsubscribe = db.collection('pms_metadata').doc('logistics_data').onSnapshot((snap) => {
        if (!snap.exists) return;
        if (snap.metadata && snap.metadata.hasPendingWrites) return;
        if (_lgSavingInProgress || _lgSaveInFlight) return;
        const d = snap.data() || {};
        applyRemoteLogisticsData(d);
        const tab = document.getElementById('tab-logistics');
        if (tab && tab.classList.contains('active')) {
          render();
        }
      }, (err) => {
        console.warn('[Logistics] 실시간 동기화 오류:', err);
      });
    } catch (e) {
      console.warn('[Logistics] 실시간 리스너 등록 실패:', e);
    }
  }

  async function loadFromDb() {
    if (lgState.dbLoaded) {
      startRealtimeSync();
      return;
    }
    const db = deps.getDb();
    const active = deps.isFirestoreActive();
    if (!active || !db) return;
    try {
      const doc = await db.collection('pms_metadata').doc('logistics_data').get();
      lgState.dbLoaded = true;
      if (doc.exists && doc.data()) {
        applyRemoteLogisticsData(doc.data());
      } else {
        syncLogisticsBaseSnapshot(lgState);
      }
      startRealtimeSync();
    } catch (e) {
      console.warn('[Logistics] DB 로드 실패:', e);
    }
  }

  async function saveToDb(silent = false) {
    _lgSaveGen += 1;
    saveLocal();
    const db = deps.getDb();
    const active = deps.isFirestoreActive();
    if (!active || !db) {
      if (!silent) deps.showToast('로컬에 저장되었습니다. (DB 미연결)');
      return false;
    }
    if (_lgSaveInFlight) {
      _lgSavePending = true;
      if (!silent) _lgSavePendingSilent = false;
      return _lgSaveInFlight;
    }

    const executeSave = async (curSilent) => {
      const genAtStart = _lgSaveGen;
      _lgSavingInProgress = true;
      try {
        const docRef = db.collection('pms_metadata').doc('logistics_data');
        const base = _lgBaseSnap || {
          zones: new Map(), rackPositions: new Map(), disabledSlots: new Map(),
          palletStandards: new Map(), lotRecords: new Map(), outboundHistory: new Map(),
          outboundPending: new Map(), manualLots: new Map(), excludedCertIds: new Map(),
          rackNames: new Map(), rackSummaries: new Map(), gridRows: lgState.gridRows, gridCols: lgState.gridCols
        };
        const localSnap = JSON.parse(JSON.stringify({
          zones: lgState.zones,
          rackPositions: lgState.rackPositions,
          disabledSlots: lgState.disabledSlots,
          palletStandards: lgState.palletStandards,
          lotRecords: lgState.lotRecords,
          outboundHistory: lgState.outboundHistory,
          outboundPending: lgState.outboundPending,
          manualLots: lgState.manualLots,
          excludedCertIds: lgState.excludedCertIds,
          gridRows: lgState.gridRows,
          gridCols: lgState.gridCols,
          rackNames: lgState.rackNames,
          rackSummaries: lgState.rackSummaries
        }));

        let finalPayload = localSnap;
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          const r = snap.exists ? (snap.data() || {}) : {};
          const mergedZones = mergeLgArrThreeWay(base.zones, localSnap.zones, r.zones, 'z');
          finalPayload = {
            zones: mergedZones.length > 0 ? mergedZones : localSnap.zones,
            rackPositions: mergeLgObjThreeWay(base.rackPositions, localSnap.rackPositions, r.rackPositions),
            disabledSlots: mergeLgObjThreeWay(base.disabledSlots, localSnap.disabledSlots, r.disabledSlots),
            palletStandards: mergeLgObjThreeWay(base.palletStandards, localSnap.palletStandards, r.palletStandards),
            lotRecords: mergeLgObjThreeWay(base.lotRecords, localSnap.lotRecords, r.lotRecords),
            outboundHistory: mergeLgArrThreeWay(base.outboundHistory, localSnap.outboundHistory, r.outboundHistory, 'oh'),
            outboundPending: mergeLgArrThreeWay(base.outboundPending, localSnap.outboundPending, r.outboundPending, 'op'),
            manualLots: mergeLgArrThreeWay(base.manualLots, localSnap.manualLots, r.manualLots, 'ml'),
            excludedCertIds: mergeLgObjThreeWay(base.excludedCertIds, localSnap.excludedCertIds, r.excludedCertIds),
            rackNames: mergeLgObjThreeWay(base.rackNames, localSnap.rackNames, r.rackNames),
            rackSummaries: mergeLgObjThreeWay(base.rackSummaries, localSnap.rackSummaries, r.rackSummaries),
            gridRows: (localSnap.gridRows !== base.gridRows) ? localSnap.gridRows : (Number(r.gridRows) >= 4 ? Number(r.gridRows) : localSnap.gridRows),
            gridCols: (localSnap.gridCols !== base.gridCols) ? localSnap.gridCols : (Number(r.gridCols) >= 4 ? Number(r.gridCols) : localSnap.gridCols),
            updatedAt: Date.now()
          };
          tx.set(docRef, finalPayload);
        });

        if (_lgSaveGen === genAtStart) {
          applyRemoteLogisticsData(finalPayload);
        } else {
          syncLogisticsBaseSnapshot(localSnap);
        }
        if (!curSilent) deps.showToast('물류관리 데이터가 DB에 저장되었습니다.');
        return true;
      } catch (e) {
        console.error('[Logistics] DB 저장 실패:', e);
        if (!curSilent) deps.showToast('DB 저장에 실패했습니다.');
        return false;
      } finally {
        _lgSavingInProgress = false;
      }
    };

    _lgSaveInFlight = (async () => {
      const ok = await executeSave(silent);
      while (_lgSavePending) {
        const nextSilent = _lgSavePendingSilent;
        _lgSavePending = false;
        _lgSavePendingSilent = true;
        await executeSave(nextSilent);
      }
      return ok;
    })().finally(() => {
      _lgSaveInFlight = null;
    });
    return _lgSaveInFlight;
  }

  function buildAllSlots() {
    const slots = [];
    (lgState.zones || []).forEach(z => {
      const code = String(z.code || 'A').trim().toUpperCase();
      const racks = Math.max(1, Math.min(30, Number(z.racks) || 1));
      const levels = Math.max(1, Math.min(10, Number(z.levels) || 1));
      const cap = Math.max(1, Math.min(10, Number(z.palletsPerSlot) || 1));
      for (let r = 1; r <= racks; r++) {
        const rackStr = String(r).padStart(2, '0');
        for (let lv = 1; lv <= levels; lv++) {
          slots.push({
            slotId: `${code}-${rackStr}-${lv}`,
            zoneId: z.id,
            zoneCode: code,
            zoneName: z.name || `${code}구역`,
            rackNo: r,
            rackLabel: `${code}-${rackStr}`,
            level: lv,
            capacity: cap
          });
        }
      }
    });
    return slots;
  }

  function getMasterMap() {
    const map = new Map();
    (deps.getMasterItems() || []).forEach(it => {
      if (it && it.code) map.set(String(it.code).trim(), it);
    });
    return map;
  }

  function getQtyPerPallet(code) {
    const v = Number(lgState.palletStandards[String(code || '').trim()] || 0);
    return v > 0 ? v : 0;
  }

  function formatPalletSummary(qty, qtyPerPallet) {
    const q = Math.max(0, Number(qty) || 0);
    if (!qtyPerPallet || qtyPerPallet <= 0) return '기준 미설정';
    const full = Math.floor(q / qtyPerPallet);
    const rem = q % qtyPerPallet;
    if (full > 0 && rem > 0) return `${full}P + ${fmtNum(rem)}개 (${full + 1}칸)`;
    if (full > 0) return `${full}P`;
    return `${fmtNum(rem)}개 (1칸)`;
  }

  function getCompletedCertLots() {
    const masterMap = getMasterMap();
    const excl = lgState.excludedCertIds || {};
    const certRows = (deps.getCertRows() || []).filter(r => {
      if (!r || r.status !== '일정완료') return false;
      const cid = String(r.id || `${r.code}_${r.lotNo}`);
      return !excl[cid];
    });
    const manualRows = (Array.isArray(lgState.manualLots) ? lgState.manualLots : []).map(m => ({
      id: m.id,
      code: m.code,
      name: m.name,
      spec: m.spec || '',
      line: m.line || '-',
      lotNo: m.lotNo,
      qty: m.qty,
      writeDate: (m.createdAt || '').slice(0, 10),
      inspectDate: (m.createdAt || '').slice(0, 10),
      isManual: true
    }));
    return [...manualRows, ...certRows].map(r => {
      const cid = String(r.id || `${r.code}_${r.lotNo}`);
      const rec = lgState.lotRecords[cid] || {
        certId: cid,
        accepted: false,
        acceptedAt: '',
        acceptedBy: '',
        placements: [],
        shippedQty: 0,
        note: ''
      };
      const totalQty = Math.max(0, Number(r.qty) || 0);
      const shippedQty = Math.max(0, Math.min(totalQty, Number(rec.shippedQty) || 0));
      const remainQty = Math.max(0, totalQty - shippedQty);
      const placements = Array.isArray(rec.placements) ? rec.placements : [];
      const placedQty = placements.reduce((s, p) => s + (Number(p.qty) || 0), 0);
      const mItem = masterMap.get(String(r.code || '').trim());
      const qpp = getQtyPerPallet(r.code);

      let statusKey = 'WAIT_ACCEPT';
      let statusLabel = '입고대기';
      let statusCls = 'is-amber';
      if (remainQty === 0 && totalQty > 0) {
        statusKey = 'SHIPPED';
        statusLabel = '출하완료';
        statusCls = 'is-gray';
      } else if (!rec.accepted) {
        statusKey = 'WAIT_ACCEPT';
        statusLabel = '입고대기';
        statusCls = 'is-amber';
      } else if (placedQty < remainQty) {
        statusKey = 'NEED_PLACE';
        statusLabel = placedQty > 0 ? '일부적치' : '적치필요';
        statusCls = 'is-blue';
      } else {
        statusKey = 'STORED';
        statusLabel = '보관중';
        statusCls = 'is-green';
      }

      return {
        certId: cid,
        code: String(r.code || '').trim(),
        name: String(mItem?.altName || mItem?.name || r.name || r.code || '-').trim(),
        spec: String(mItem?.spec || r.spec || '').trim(),
        line: String(r.line || mItem?.group || '-').trim(),
        lotNo: String(r.lotNo || '-').trim(),
        writeDate: String(r.writeDate || '').slice(0, 10),
        inspectDate: String(r.inspectDate || '').slice(0, 10),
        totalQty,
        shippedQty,
        remainQty,
        placedQty,
        qtyPerPallet: qpp,
        rec,
        placements,
        statusKey,
        statusLabel,
        statusCls
      };
    });
  }

  function getSlotOccupancyMap(lots) {
    const occMap = new Map(); // slotId -> [{ lot, placement }]
    lots.forEach(lot => {
      (lot.placements || []).forEach(pl => {
        if (!pl || !pl.slotId || !(Number(pl.qty) > 0)) return;
        if (!occMap.has(pl.slotId)) occMap.set(pl.slotId, []);
        occMap.get(pl.slotId).push({ lot, placement: pl });
      });
    });
    return occMap;
  }

  function ensureRecord(certId) {
    if (!lgState.lotRecords[certId]) {
      lgState.lotRecords[certId] = {
        certId,
        accepted: false,
        acceptedAt: '',
        acceptedBy: '',
        placements: [],
        shippedQty: 0,
        note: ''
      };
    }
    return lgState.lotRecords[certId];
  }

  function renderSubtabs() {
    if (!['inbound', 'rackmap', 'outbound'].includes(lgState.subtab)) lgState.subtab = 'inbound';
    document.querySelectorAll('#lg-subtabs .ncr-chart-seg-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.lgSub === lgState.subtab);
    });
    const chip = document.getElementById('chip-lg-mode');
    if (chip) {
      chip.textContent = lgState.subtab === 'rackmap'
        ? '물품적치현황'
        : (lgState.subtab === 'outbound' ? '출고이력관리' : '입고대기현황');
    }
    document.querySelectorAll('.nav-dropdown-item[data-parent-tab="tab-logistics"]').forEach(el => {
      el.classList.toggle('active', (el.getAttribute('data-lg-sub') || 'inbound') === lgState.subtab);
    });
    const inbEl = document.getElementById('lg-pane-inbound');
    const rmEl = document.getElementById('lg-pane-rackmap');
    const obEl = document.getElementById('lg-pane-outbound');
    if (inbEl) inbEl.style.display = lgState.subtab === 'inbound' ? 'flex' : 'none';
    if (rmEl) rmEl.style.display = lgState.subtab === 'rackmap' ? 'flex' : 'none';
    if (obEl) obEl.style.display = lgState.subtab === 'outbound' ? 'flex' : 'none';

    const todayObBtn = document.getElementById('btn-lg-today-outbound');
    const editBtn = document.getElementById('btn-lg-rack-edit-mode');
    const editBar = document.getElementById('lg-rack-edit-bar');
    const searchWrap = document.getElementById('lg-rack-search-wrap');
    const legendStrip = document.getElementById('lg-rack-legend-strip');
    const mapHost = document.getElementById('lg-rackmap-host');

    if (todayObBtn) {
      todayObBtn.style.display = '';
      todayObBtn.classList.toggle('is-active', !!lgState.outboundCart);
    }
    if (editBtn) editBtn.style.display = '';
    if (editBar) editBar.style.display = (lgState.subtab === 'rackmap' && lgState.rackEditMode) ? 'flex' : 'none';
    if (searchWrap) searchWrap.style.display = 'inline-flex';
    if (legendStrip) legendStrip.style.display = 'flex';
    if (mapHost) mapHost.style.display = 'flex';
  }

  function renderInboundPane(lots, slots, occMap) {
    const kpiHost = document.getElementById('lg-kpi-strip');
    const tbody = document.getElementById('lg-inbound-tbody');
    if (!tbody) return;

    const waitCnt = lots.filter(l => l.statusKey === 'WAIT_ACCEPT').length;
    const needPlaceCnt = lots.filter(l => l.statusKey === 'NEED_PLACE').length;
    const storedLots = lots.filter(l => l.statusKey === 'STORED');
    const storedQty = storedLots.reduce((s, l) => s + l.remainQty, 0);
    const totalCap = slots.reduce((s, sl) => s + sl.capacity, 0);
    let usedPallets = 0;
    occMap.forEach(arr => { usedPallets += arr.length; });
    const occRate = totalCap > 0 ? Math.round((usedPallets / totalCap) * 100) : 0;

    if (kpiHost) {
      kpiHost.innerHTML = `
        <div class="dash-kpi-card tone-amber is-clickable" data-lg-kpi-filter="WAIT_ACCEPT">
          <div class="dash-kpi-top"><span class="dash-kpi-label">입고 대기 (검정완료·수동)</span><span class="dash-kpi-link">필터 →</span></div>
          <div class="dash-kpi-value">${fmtNum(waitCnt)}건</div>
          <div class="dash-kpi-sub">제조·품질 완료 또는 수동 등록 대기</div>
        </div>
        <div class="dash-kpi-card tone-blue is-clickable" data-lg-kpi-filter="NEED_PLACE">
          <div class="dash-kpi-top"><span class="dash-kpi-label">적치 위치 미배정</span><span class="dash-kpi-link">필터 →</span></div>
          <div class="dash-kpi-value">${fmtNum(needPlaceCnt)}건</div>
          <div class="dash-kpi-sub">입고 확인 후 랙 지정 필요</div>
        </div>
        <div class="dash-kpi-card tone-emerald is-clickable" data-lg-kpi-filter="STORED">
          <div class="dash-kpi-top"><span class="dash-kpi-label">보관중 재고</span><span class="dash-kpi-link">필터 →</span></div>
          <div class="dash-kpi-value">${fmtNum(storedLots.length)}건</div>
          <div class="dash-kpi-sub">총 ${fmtNum(storedQty)}개 (${fmtNum(usedPallets)} 파렛트 적치)</div>
        </div>
        <div class="dash-kpi-card tone-purple is-clickable" data-lg-goto-sub="rackmap">
          <div class="dash-kpi-top"><span class="dash-kpi-label">창고 랙 가동률</span><span class="dash-kpi-link">배치도 →</span></div>
          <div class="dash-kpi-value">${occRate}%</div>
          <div class="dash-kpi-sub">${fmtNum(usedPallets)} / ${fmtNum(totalCap)} 파렛트 (${slots.length}칸)</div>
        </div>
      `;
    }

    const q = (lgState.search || '').trim().toLowerCase();
    const filtered = lots.filter(l => {
      if (lgState.statusFilter !== 'ALL' && l.statusKey !== lgState.statusFilter) return false;
      if (lgState.lineFilter !== 'ALL' && l.line !== lgState.lineFilter) return false;
      if (q) {
        const slotTxt = (l.placements || []).map(p => p.slotId).join(' ');
        const hay = `${l.code} ${l.name} ${l.lotNo} ${l.line} ${slotTxt}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:32px; color:var(--text-sub);">조건에 해당하는 물류 내역이 없습니다. (검정현황에서 [일정완료] 처리된 품목이 자동 유입됩니다.)</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(l => {
      const slotTags = (l.placements || []).length > 0
        ? l.placements.map(p => `<span class="lg-slot-pill" title="${esc(p.slotId)}: ${fmtNum(p.qty)}개"><strong>${esc(p.slotId)}</strong> (${fmtNum(p.qty)}개)</span>`).join(' ')
        : '<span style="color:var(--text-muted); font-size:11.5px;">미배정</span>';

      const palletInfo = l.qtyPerPallet > 0
        ? `<div style="font-size:11px; color:var(--text-sub);">${fmtNum(l.qtyPerPallet)}개/P · ${esc(formatPalletSummary(l.remainQty, l.qtyPerPallet))}</div>`
        : `<div style="font-size:11px; color:#d97706;">1P 기준 미설정</div>`;

      const acceptBtn = !l.rec.accepted
        ? `<button type="button" class="btn btn-xs btn-primary lg-btn-accept" data-cid="${esc(l.certId)}">입고확인</button>`
        : `<button type="button" class="btn btn-xs btn-outline lg-btn-place" data-cid="${esc(l.certId)}">적치배정</button>`;

      const shipBtn = l.rec.accepted && l.remainQty > 0
        ? `<button type="button" class="btn btn-xs btn-outline lg-btn-ship" data-cid="${esc(l.certId)}">출고</button>`
        : '';

      return `
        <tr data-cid="${esc(l.certId)}">
          <td class="text-center"><input type="checkbox" class="lg-row-chk" data-cid="${esc(l.certId)}" ${l.rec.accepted ? 'disabled' : ''}></td>
          <td class="text-center"><span class="dash-badge ${l.statusCls}">${esc(l.statusLabel)}</span></td>
          <td class="text-center"><span class="dash-badge is-blue">${esc(l.line)}</span></td>
          <td>
            <div style="font-weight:700;">${esc(l.name)}</div>
            <div style="font-size:11px; color:var(--text-sub);">${esc(l.code)}${l.spec ? ` · ${esc(l.spec)}` : ''}</div>
          </td>
          <td class="text-center font-bold">${esc(l.lotNo)}</td>
          <td style="text-align:right;">
            <div style="font-weight:700;">${fmtNum(l.remainQty)}개${l.shippedQty > 0 ? ` <small style="color:var(--text-sub);">(총 ${fmtNum(l.totalQty)})</small>` : ''}</div>
            ${palletInfo}
          </td>
          <td><div class="lg-slot-pills-wrap">${slotTags}</div></td>
          <td class="text-center" style="font-size:11.5px; color:var(--text-sub);">
            ${l.rec.accepted ? `<span>${esc(l.rec.acceptedAt || '-')}</span>` : '<span style="color:var(--text-muted);">미입고</span>'}
          </td>
          <td class="text-center">
            <div style="display:inline-flex; gap:4px; flex-wrap:wrap; justify-content:center;">
              ${acceptBtn}
              ${shipBtn}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function renderRackSummaryBar(occMap) {
    const summaryEl = document.getElementById('lg-rack-summary-bar');
    if (!summaryEl) return;
    const masterMap = getMasterMap();
    const itemCodes = new Set();
    let totalStockQty = 0;
    let totalStockAmount = 0;

    occMap.forEach(entries => {
      entries.forEach(({ lot, placement }) => {
        const stockQty = Math.max(0, Number(placement.qty) || 0);
        if (stockQty <= 0) return;
        const codeKey = String(lot.code || lot.name || lot.certId || '').trim();
        if (codeKey) itemCodes.add(codeKey);
        totalStockQty += stockQty;
        const mItem = masterMap.get(String(lot.code || '').trim());
        const unitPrice = Number(String(mItem?.unitPrice ?? '').replace(/,/g, '')) || 0;
        totalStockAmount += stockQty * unitPrice;
      });
    });

    summaryEl.innerHTML = `
      <div class="lg-rack-stat" title="현재 랙에 적치된 고유 품목 건수">
        <span class="lg-rack-stat-label">품목건수</span>
        <strong class="lg-rack-stat-val">${fmtNum(itemCodes.size)}건</strong>
      </div>
      <div class="lg-rack-stat" title="현재 랙에 보관 중인 재고 수량">
        <span class="lg-rack-stat-label">재고수량</span>
        <strong class="lg-rack-stat-val">${fmtNum(totalStockQty)}개</strong>
      </div>
      <div class="lg-rack-stat is-amount" title="현재 재고수량 × 품목 단가 합계">
        <span class="lg-rack-stat-label">재고금액</span>
        <strong class="lg-rack-stat-val">${fmtNum(Math.round(totalStockAmount))}원</strong>
      </div>
    `;
  }

  function renderRackMapPane(lots, slots, occMap) {
    renderRackSummaryBar(occMap);
    const zoneTabsEl = document.getElementById('lg-rack-zone-tabs');
    const host = document.getElementById('lg-rackmap-host');
    const editBtn = document.getElementById('btn-lg-rack-edit-mode');
    const unplacedBar = document.getElementById('lg-unplaced-bar');
    if (!host) return;

    if (editBtn) {
      editBtn.classList.toggle('is-active', Boolean(lgState.rackEditMode));
      editBtn.innerHTML = lgState.rackEditMode
        ? '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg> 편집모드 완료'
        : '<svg class="btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg> 편집모드';
    }

    if (zoneTabsEl) {
      zoneTabsEl.innerHTML = [
        `<button type="button" class="ncr-chart-seg-btn ${lgState.rackZoneFilter === 'ALL' ? 'active' : ''}" data-lg-zone="ALL">전체 구역</button>`,
        ...lgState.zones.map(z => `<button type="button" class="ncr-chart-seg-btn ${lgState.rackZoneFilter === z.id ? 'active' : ''}" data-lg-zone="${esc(z.id)}">${esc(z.name || `${z.code}구역`)}</button>`)
      ].join('');
    }

    // 적치 미배정 LOT 드래그 칩 바
    const unplacedLots = lots.filter(l => l.rec.accepted && l.remainQty > l.placedQty);
    if (unplacedBar) {
      if (unplacedLots.length === 0) {
        unplacedBar.style.display = 'none';
      } else {
        unplacedBar.style.display = 'flex';
        unplacedBar.innerHTML = `
          <span style="font-size:12px; font-weight:700; color:var(--primary);">미적치 팔레트 (드래그하여 랙에 놓기):</span>
          ${unplacedLots.map(l => {
            const remToPlace = l.remainQty - l.placedQty;
            const dragQ = l.qtyPerPallet > 0 ? Math.min(remToPlace, l.qtyPerPallet) : remToPlace;
            return `<div class="lg-unplaced-chip" draggable="true" data-lg-drag-kind="unplaced" data-cid="${esc(l.certId)}" data-qty="${dragQ}" title="드래그하여 원하는 랙 단에 놓으세요">${esc(l.name)} · ${esc(l.lotNo)} (<b>${fmtNum(dragQ)}개</b>${remToPlace > dragQ ? ` / 잔여 ${fmtNum(remToPlace)}` : ''})</div>`;
          }).join('')}
        `;
      }
    }

    const q = (lgState.rackSearch || '').trim().toLowerCase();
    const fifoInfo = q ? getFifoTargetMap(occMap) : { keySet: new Set(), nextLotByItem: new Map() };
    const zoneByCode = new Map((lgState.zones || []).map(z => [String(z.code || '').trim().toUpperCase(), z]));
    const selectedZoneObj = lgState.rackZoneFilter === 'ALL' ? null : lgState.zones.find(z => z.id === lgState.rackZoneFilter);
    const selectedZoneCode = selectedZoneObj ? String(selectedZoneObj.code || '').trim().toUpperCase() : 'ALL';

    const renderRackCardHtml = (rackId, zoneObj, extraStyle = '') => {
      const levels = Math.max(1, Math.min(10, Number(zoneObj?.levels) || 4));
      let levelsHtml = '';
      for (let lv = levels; lv >= 1; lv--) {
        const slotId = `${rackId}-${lv}`;
        const isDisabled = Boolean(lgState.disabledSlots[slotId]);
        const occs = occMap.get(slotId) || [];
        const isMatch = q && (slotId.toLowerCase().includes(q) || occs.some(o => `${o.lot.name} ${o.lot.code} ${o.lot.lotNo}`.toLowerCase().includes(q)));
        const isDim = q && !isMatch;

        if (isDisabled) {
          levelsHtml += `
            <div class="lg-fp-level is-disabled${isDim ? ' is-dim' : ''}" data-slot-id="${esc(slotId)}">
              <div class="lg-fp-level-content">
                <span class="lg-fp-lv-tag">${lv}단</span>
                <span style="flex:1; font-size:10px;">비활성</span>
                ${lgState.rackEditMode ? `<button type="button" class="lg-fp-edit-btn lg-fp-toggle-disable" data-slot-id="${esc(slotId)}" title="활성화">활성</button>` : ''}
              </div>
            </div>
          `;
        } else if (occs.length === 0) {
          levelsHtml += `
            <div class="lg-fp-level is-empty${isMatch ? ' is-highlight' : ''}${isDim ? ' is-dim' : ''}" data-slot-id="${esc(slotId)}">
              <div class="lg-fp-level-content">
                <span class="lg-fp-lv-tag">${lv}단</span>
                <span style="flex:1; font-size:10px;">빈 칸</span>
                ${lgState.rackEditMode ? `<button type="button" class="lg-fp-edit-btn lg-fp-toggle-disable" data-slot-id="${esc(slotId)}" title="비활성화">잠금</button>` : ''}
              </div>
            </div>
          `;
        } else {
          const first = occs[0];
          const isMixed = occs.length > 1;
          const getAvailQty = (o) => Math.max(0, (Number(o.placement.qty) || 0) - getCartReservedQty(o.lot.certId, slotId));
          const totalInSlot = occs.reduce((s, o) => s + getAvailQty(o), 0);
          const baseRef = occs.reduce((s, o) => {
            const pl = o.placement;
            const ref = Number(pl.initialQty) || Number(o.lot.qtyPerPallet) || Number(o.lot.totalQty) || Number(pl.qty) || 1;
            return s + ref;
          }, 0);
          const ratioPct = totalInSlot <= 0 ? 0 : Math.max(4, Math.min(100, Math.round((totalInSlot / Math.max(1, baseRef)) * 100)));
          const ratioCls = ratioPct >= 70 ? 'is-high' : (ratioPct >= 30 ? 'is-mid' : 'is-low');
          const tooltipTxt = occs.map(o => {
            const rawQ = Number(o.placement.qty) || 0;
            const resQ = getCartReservedQty(o.lot.certId, slotId);
            const avQ = Math.max(0, rawQ - resQ);
            return `${o.lot.name} (${o.lot.lotNo}) : ${fmtNum(avQ)}개${resQ > 0 ? ` (출고대기/리스트 ${fmtNum(resQ)}개)` : ''}`;
          }).join('\n');
          const mixedCls = isMixed ? ` is-mixed${isMatch ? ' is-search-expanded' : ''}` : '';
          const labelTxt = isMixed
            ? `${esc(first.lot.name)} 외 ${occs.length - 1}건`
            : `${esc(first.lot.name)} · ${esc(first.lot.lotNo)}`;

          const mixedListHtml = isMixed ? `
            <div class="lg-fp-mixed-list">
              ${occs.map(o => {
                const itemMatch = q && `${slotId} ${o.lot.name} ${o.lot.code} ${o.lot.lotNo}`.toLowerCase().includes(q);
                const itemFifo = itemMatch && fifoInfo.keySet.has(`${slotId}|${o.lot.certId}`);
                const pl = o.placement;
                const itemQty = getAvailQty(o);
                const itemRef = Number(pl.initialQty) || Number(o.lot.qtyPerPallet) || Number(o.lot.totalQty) || Number(pl.qty) || 1;
                const itemRatioPct = itemQty <= 0 ? 0 : Math.max(4, Math.min(100, Math.round((itemQty / Math.max(1, itemRef)) * 100)));
                const itemRatioCls = itemRatioPct >= 70 ? 'is-high' : (itemRatioPct >= 30 ? 'is-mid' : 'is-low');
                return `
                  <div class="lg-fp-mixed-item${itemMatch ? ' is-item-match' : ''}${itemFifo ? ' is-fifo' : ''}" draggable="true" data-slot-id="${esc(slotId)}" data-cid="${esc(o.lot.certId)}" data-pl-id="${esc(o.placement.id)}" title="${esc(o.lot.name)} (${esc(o.lot.lotNo)}) : ${fmtNum(itemQty)}개 (잔량비율 ${itemRatioPct}%)${itemFifo ? ' · 선입선출 우선 출고 LOT' : ''}">
                    <div class="lg-fp-level-fill ${itemRatioCls}" style="width:${itemRatioPct}%;"></div>
                    <span style="flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;"><strong>${esc(o.lot.name)}</strong> · ${esc(o.lot.lotNo)}</span>
                    <span style="font-weight:700; flex-shrink:0;">${fmtNum(itemQty)}</span>
                    ${lgState.rackEditMode ? `<button type="button" class="lg-fp-edit-btn lg-fp-edit-qty" data-slot-id="${esc(slotId)}" data-cid="${esc(o.lot.certId)}" data-pl-id="${esc(o.placement.id)}" title="수량/위치 편집">수정</button>` : ''}
                  </div>
                `;
              }).join('')}
            </div>
          ` : '';

          const slotHasFifo = isMatch && occs.some(o => {
            const itemMatch = `${slotId} ${o.lot.name} ${o.lot.code} ${o.lot.lotNo}`.toLowerCase().includes(q);
            return itemMatch && fifoInfo.keySet.has(`${slotId}|${o.lot.certId}`);
          });

          levelsHtml += `
            <div class="lg-fp-level is-occupied${mixedCls}${isMatch ? ' is-highlight' : ''}${slotHasFifo ? ' is-fifo' : ''}${isDim ? ' is-dim' : ''}" draggable="true" data-lg-drag-kind="slot" data-slot-id="${esc(slotId)}" data-cid="${esc(first.lot.certId)}" data-pl-id="${esc(first.placement.id)}" title="${esc(slotId)}&#10;${esc(tooltipTxt)}&#10;잔량비율 ${ratioPct}% (드래그로 이동)">
              ${slotHasFifo ? '<span class="lg-fifo-dot lg-fifo-dot-outside" title="선입선출(FIFO) 우선 출고 대상"></span>' : ''}
              <div class="lg-fp-level-fill ${ratioCls}" style="width:${ratioPct}%;"></div>
              <div class="lg-fp-level-content">
                <span class="lg-fp-lv-tag">${lv}단</span>
                ${isMixed ? `<span class="lg-fp-mixed-badge">혼합 ${occs.length}</span>` : ''}
                <span class="lg-fp-lv-item">${labelTxt}</span>
                <span class="lg-fp-lv-qty">${fmtNum(totalInSlot)}</span>
                ${!isMixed && lgState.rackEditMode ? `<button type="button" class="lg-fp-edit-btn lg-fp-edit-qty" data-slot-id="${esc(slotId)}" data-cid="${esc(first.lot.certId)}" data-pl-id="${esc(first.placement.id)}" title="수량/위치 편집">수정</button>` : ''}
              </div>
              ${mixedListHtml}
            </div>
          `;
        }
      }

      const rackSummary = (lgState.rackSummaries && lgState.rackSummaries[rackId]) || '';
      const rackHasMatch = q && (rackId.toLowerCase().includes(q) || rackSummary.toLowerCase().includes(q) || levelsHtml.includes('is-highlight'));
      const rackDim = q && !rackHasMatch;
      const draggableRackAttr = lgState.rackEditMode ? `draggable="true" data-lg-rack-drag="${esc(rackId)}"` : '';
      const titleHtml = lgState.rackEditMode
        ? `<span class="lg-fp-rack-title-wrap"><span class="lg-fp-rack-code-fixed">${esc(rackId)}</span><input type="text" class="lg-fp-rack-summary-inp" data-rack-id="${esc(rackId)}" value="${esc(rackSummary)}" placeholder="요약..." title="랙 요약 입력 (${esc(rackId)})"></span>`
        : `<span class="lg-fp-rack-title-wrap"><span class="lg-fp-rack-code-fixed">${esc(rackId)}</span>${rackSummary ? `<span class="lg-fp-rack-summary-tag" title="${esc(rackSummary)}">${esc(rackSummary)}</span>` : ''}</span>`;
      return `
        <div class="lg-fp-rack${rackDim ? ' is-dim' : ''}" data-rack-id="${esc(rackId)}" ${draggableRackAttr} style="${extraStyle}">
          <div class="lg-fp-rack-head">
            ${titleHtml}
            <span style="display:inline-flex; align-items:center; gap:4px;">
              <span style="font-size:10px; font-weight:600; color:var(--text-sub);">${levels}단</span>
              ${lgState.rackEditMode && lgState.rackPositions[rackId] ? `<button type="button" class="lg-fp-edit-btn lg-fp-unplace-rack" data-rack-id="${esc(rackId)}" title="격자에서 빼기">×</button>` : ''}
            </span>
          </div>
          <div class="lg-fp-levels">${levelsHtml}</div>
        </div>
      `;
    };

    // 모든 구역의 랙 목록 + 좌표 계산 (DEFAULT_FLOOR_LAYOUT + 사용자 배치 lgState.rackPositions)
    const defaultPosMap = new Map(DEFAULT_FLOOR_LAYOUT.map(it => [it.rackId, { col: it.col, row: it.row }]));
    const allRacks = [];
    lgState.zones.forEach(z => {
      const code = String(z.code || '').trim().toUpperCase();
      const racks = Math.max(1, Math.min(30, Number(z.racks) || 1));
      for (let r = 1; r <= racks; r++) {
        const rackId = `${code}-${String(r).padStart(2, '0')}`;
        const customPos = lgState.rackPositions[rackId];
        const defPos = defaultPosMap.get(rackId);
        const pos = customPos === null ? null : (customPos || defPos || null);
        allRacks.push({ rackId, zoneCode: code, zoneObj: z, pos });
      }
    });

    const gridCols = Math.max(4, Math.min(20, Number(lgState.gridCols) || 9));
    const baseRows = Math.max(4, Math.min(20, Number(lgState.gridRows) || 6));
    const occupiedCellMap = new Map(); // "col,row" -> rackObj
    let maxRow = baseRows;
    allRacks.forEach(rk => {
      if (rk.pos && rk.pos.col >= 1 && rk.pos.row >= 1) {
        occupiedCellMap.set(`${rk.pos.col},${rk.pos.row}`, rk);
        if (rk.pos.row > maxRow) maxRow = rk.pos.row;
      }
    });

    const floorItemsHtml = allRacks
      .filter(rk => rk.pos && (selectedZoneCode === 'ALL' || rk.zoneCode === selectedZoneCode))
      .map(rk => renderRackCardHtml(rk.rackId, rk.zoneObj, `grid-column:${rk.pos.col}; grid-row:${rk.pos.row};`))
      .join('');

    // 편집모드일 때는 빈 격자 셀(gridCols열 × maxRow행)을 모두 표시해 어디든 드래그 배치 가능
    let gridCellsHtml = '';
    if (lgState.rackEditMode) {
      for (let r = 1; r <= maxRow; r++) {
        for (let c = 1; c <= gridCols; c++) {
          if (occupiedCellMap.has(`${c},${r}`)) continue;
          gridCellsHtml += `<div class="lg-fp-grid-cell" data-grid-col="${c}" data-grid-row="${r}" style="grid-column:${c}; grid-row:${r};">${c}-${r}</div>`;
        }
      }
    }

    // 통로 안내 라벨 (일반 보기 시, D열 위 5행 통로 포함)
    const aisleHtml = (!lgState.rackEditMode && selectedZoneCode === 'ALL') ? `
      ${gridCols >= 2 ? '<div class="lg-fp-aisle" style="grid-column:2; grid-row:2 / span 3;">통로 1</div>' : ''}
      ${gridCols >= 5 ? '<div class="lg-fp-aisle" style="grid-column:5; grid-row:2 / span 3;">통로 2</div>' : ''}
      ${gridCols >= 8 ? '<div class="lg-fp-aisle" style="grid-column:8; grid-row:2 / span 3;">통로 3</div>' : ''}
      ${maxRow >= 5 ? '<div class="lg-fp-aisle-h" style="grid-column:1 / -1; grid-row:5;">통 로</div>' : ''}
    ` : '';

    // 격자에 배치되지 않은 추가 랙 트레이 (드래그해서 격자 칸에 놓기 가능)
    const unplacedRacks = allRacks.filter(rk => !rk.pos && (selectedZoneCode === 'ALL' || rk.zoneCode === selectedZoneCode));
    const extraZonesHtml = unplacedRacks.length === 0 ? '' : `
      <div class="lg-zone-section card" style="margin-top:10px;">
        <div class="lg-zone-head">
          <strong>미배치 랙 (${unplacedRacks.length}개)</strong>
          <span style="font-size:12px; color:var(--text-sub);">${lgState.rackEditMode ? '랙 제목을 드래그해 위 격자 칸에 배치하세요.' : '[편집모드]를 켜면 위 격자 칸에 원하는 위치로 배치할 수 있습니다.'}</span>
        </div>
        <div class="lg-zone-racks-scroll">${unplacedRacks.map(rk => renderRackCardHtml(rk.rackId, rk.zoneObj, 'min-width:140px;')).join('')}</div>
      </div>
    `;

    // A-04 오른쪽 빈 칸(9열 1행) 출고 대기 버튼
    const pendingList = Array.isArray(lgState.outboundPending) ? lgState.outboundPending : [];
    const pendingCount = pendingList.length;
    const pendingBtnHtml = (!lgState.rackEditMode && !occupiedCellMap.has('9,1') && (selectedZoneCode === 'ALL' || selectedZoneCode === 'A')) ? `
      <div class="lg-fp-pending-slot" style="grid-column:9; grid-row:1;">
        <button type="button" class="lg-fp-pending-btn${pendingCount > 0 ? ' has-items' : ''}" id="btn-lg-pending-outbound" title="출고 대기 리스트 보기">
          <span class="lg-fp-pending-label">출고 대기</span>
          ${pendingCount > 0 ? `<span class="lg-fp-pending-badge">${pendingCount}</span>` : ''}
        </button>
      </div>
    ` : '';

    host.innerHTML = `
      <div class="lg-floorplan-scroll">
        <div class="lg-floorplan-grid" style="--lg-grid-cols:${gridCols};">
          ${aisleHtml}
          ${gridCellsHtml}
          ${floorItemsHtml}
          ${pendingBtnHtml}
        </div>
      </div>
      ${extraZonesHtml}
    `;

    renderRackEditBar();
    renderRackSearchResults(lots, occMap);
    renderOutboundCartDock(lots, occMap);
  }

  function renderRackEditBar() {
    const bar = document.getElementById('lg-rack-edit-bar');
    if (!bar) return;
    if (!lgState.rackEditMode) {
      bar.style.display = 'none';
      return;
    }
    bar.style.display = 'flex';
    const gridRows = Math.max(4, Math.min(20, Number(lgState.gridRows) || 6));
    const gridCols = Math.max(4, Math.min(20, Number(lgState.gridCols) || 9));

    const zoneChipsHtml = (lgState.zones || []).map((z, idx) => `
      <div class="lg-edit-zone-chip">
        <strong>${esc(z.code)}랙 수량</strong>
        <input type="number" min="1" max="30" class="form-input form-input-sm text-center lg-edit-zone-racks" data-zidx="${idx}" value="${Number(z.racks) || 1}" style="width:52px; height:24px; padding:2px 4px;">
        <span style="color:var(--text-sub);">단</span>
        <input type="number" min="1" max="10" class="form-input form-input-sm text-center lg-edit-zone-levels" data-zidx="${idx}" value="${Number(z.levels) || 4}" style="width:46px; height:24px; padding:2px 4px;">
        ${lgState.zones.length > 1 ? `<button type="button" class="btn btn-xs btn-outline text-danger lg-edit-zone-del" data-zidx="${idx}" style="height:22px; padding:0 5px;" title="구역 삭제">×</button>` : ''}
      </div>
    `).join('');

    bar.innerHTML = `
      <div class="lg-edit-bar-group">
        <span>격자 크기</span>
        <span>행</span>
        <input type="number" min="4" max="20" id="lg-edit-grid-rows" class="form-input form-input-sm text-center" value="${gridRows}" style="width:52px; height:26px;">
        <span>× 열</span>
        <input type="number" min="4" max="20" id="lg-edit-grid-cols" class="form-input form-input-sm text-center" value="${gridCols}" style="width:52px; height:26px;">
      </div>
      <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px; flex:1;">
        ${zoneChipsHtml}
        <button type="button" class="btn btn-xs btn-primary" id="btn-lg-edit-add-zone">+ 구역 추가</button>
      </div>
    `;
  }

  function getFifoTargetMap(occMap) {
    const byItem = new Map();
    occMap.forEach((occs, slotId) => {
      occs.forEach(o => {
        const qty = Number(o.placement.qty) || 0;
        if (qty <= 0) return;
        const itemKey = String(o.lot.code || o.lot.name || '').trim();
        if (!itemKey) return;
        const inCart = getCartReservedQty(o.lot.certId, slotId);
        const avail = Math.max(0, qty - inCart);
        if (!byItem.has(itemKey)) byItem.set(itemKey, []);
        byItem.get(itemKey).push({
          slotId,
          certId: o.lot.certId,
          lotNo: String(o.lot.lotNo || '').trim(),
          avail,
          qty
        });
      });
    });

    const keySet = new Set();
    const nextLotByItem = new Map();
    byItem.forEach((entries, itemKey) => {
      const distinctLots = new Set(entries.map(e => e.lotNo));
      const availEntries = entries
        .filter(e => e.avail > 0)
        .sort((a, b) => {
          const cmp = a.lotNo.localeCompare(b.lotNo, undefined, { numeric: true, sensitivity: 'base' });
          return cmp !== 0 ? cmp : a.slotId.localeCompare(b.slotId, undefined, { numeric: true, sensitivity: 'base' });
        });
      if (availEntries.length === 0) return;
      const firstLotNo = availEntries[0].lotNo;
      if (distinctLots.size > 1 || entries.length > 1) {
        availEntries.forEach(e => {
          if (e.lotNo === firstLotNo) keySet.add(`${e.slotId}|${e.certId}`);
        });
      }
      const nextEntry = availEntries.find(e => e.lotNo !== firstLotNo) || availEntries[1] || null;
      nextLotByItem.set(itemKey, { first: availEntries[0], next: nextEntry });
    });

    return { keySet, nextLotByItem };
  }

  function getCartReservedQty(certId, slotId) {
    let total = 0;
    if (lgState.outboundCart && Array.isArray(lgState.outboundCart.items)) {
      total += lgState.outboundCart.items
        .filter(it => it.certId === certId && it.slotId === slotId)
        .reduce((s, it) => s + (Number(it.qty) || 0), 0);
    }
    const editingPendingId = lgState.outboundCart?.pendingId || '';
    (lgState.outboundPending || []).forEach(p => {
      if (!p || p.id === editingPendingId || !Array.isArray(p.items)) return;
      total += p.items
        .filter(it => it.certId === certId && it.slotId === slotId)
        .reduce((s, it) => s + (Number(it.qty) || 0), 0);
    });
    return total;
  }

  function addToOutboundCart(certId, slotId, qty) {
    if (!lgState.outboundCart) {
      deps.showToast('먼저 상단 [오늘출고 설정]에서 현장명을 설정해 주세요.');
      return false;
    }
    const lots = getCompletedCertLots();
    const lot = lots.find(l => l.certId === certId);
    if (!lot) return false;
    const pl = (lot.placements || []).find(p => p.slotId === slotId && Number(p.qty) > 0);
    if (!pl) {
      deps.showToast('해당 랙 칸에 재고가 없습니다.');
      return false;
    }
    const inCart = getCartReservedQty(certId, slotId);
    const maxAvail = Math.max(0, Number(pl.qty) - inCart);
    if (maxAvail <= 0) {
      deps.showToast('해당 랙 칸의 보관 수량이 이미 모두 출고리스트에 담겨 있습니다.');
      return false;
    }
    const addQty = Math.min(maxAvail, Math.max(1, Math.round(Number(qty) || maxAvail)));
    const existing = lgState.outboundCart.items.find(it => it.certId === certId && it.slotId === slotId);
    if (existing) {
      existing.qty += addQty;
    } else {
      lgState.outboundCart.items.push({
        id: `ci_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        certId: lot.certId,
        plId: pl.id || '',
        slotId,
        code: lot.code || '',
        name: lot.name || '',
        spec: lot.spec || '',
        lotNo: lot.lotNo || '',
        line: lot.line || '',
        qty: addQty
      });
    }
    saveLocal();
    const afterOccMap = getSlotOccupancyMap(getCompletedCertLots());
    const afterFifo = getFifoTargetMap(afterOccMap);
    const itemKey = String(lot.code || lot.name || '').trim();
    const nextEntry = afterFifo.nextLotByItem.get(itemKey)?.first;
    render();
    if (maxAvail - addQty <= 0 && nextEntry && (nextEntry.lotNo !== lot.lotNo || nextEntry.slotId !== slotId)) {
      deps.showToast(`[${lot.name}] LOT ${lot.lotNo} 수량 완료 → 다음 우선출고 LOT: ${nextEntry.lotNo} (${nextEntry.slotId})`);
    } else {
      deps.showToast(`[${lgState.outboundCart.siteName}] 오늘 출고리스트에 ${lot.name} (${fmtNum(addQty)}개) 담김`);
    }
    return true;
  }

  function renderRackSearchResults(lots, occMap) {
    const el = document.getElementById('lg-rack-search-results');
    if (!el) return;
    const q = (lgState.rackSearch || '').trim().toLowerCase();
    if (!q) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    const matches = [];
    occMap.forEach((occs, slotId) => {
      occs.forEach(o => {
        const hay = `${slotId} ${o.lot.name} ${o.lot.code} ${o.lot.lotNo} ${o.lot.line}`.toLowerCase();
        if (hay.includes(q)) {
          const inCart = getCartReservedQty(o.lot.certId, slotId);
          const avail = Math.max(0, (Number(o.placement.qty) || 0) - inCart);
          matches.push({ slotId, lot: o.lot, placement: o.placement, avail, inCart });
        }
      });
    });

    el.style.display = 'flex';
    if (matches.length === 0) {
      el.innerHTML = `<div class="lg-search-res-head"><span>검색 결과: "${esc(lgState.rackSearch)}"에 해당하는 적치 품목이 없습니다.</span></div>`;
      return;
    }

    const fifoInfo = getFifoTargetMap(occMap);
    matches.sort((a, b) => {
      const aFifo = fifoInfo.keySet.has(`${a.slotId}|${a.lot.certId}`) ? 0 : 1;
      const bFifo = fifoInfo.keySet.has(`${b.slotId}|${b.lot.certId}`) ? 0 : 1;
      const nameCmp = String(a.lot.name || '').localeCompare(String(b.lot.name || ''), 'ko', { numeric: true });
      if (nameCmp !== 0) return nameCmp;
      if (aFifo !== bFifo) return aFifo - bFifo;
      const lotCmp = String(a.lot.lotNo || '').localeCompare(String(b.lot.lotNo || ''), undefined, { numeric: true, sensitivity: 'base' });
      if (lotCmp !== 0) return lotCmp;
      return a.slotId.localeCompare(b.slotId, undefined, { numeric: true, sensitivity: 'base' });
    });

    const hasCart = !!lgState.outboundCart;
    el.innerHTML = `
      <div class="lg-search-res-head">
        <span>검색된 적치 품목 <strong>${matches.length}</strong>건 ${hasCart ? `— [${esc(lgState.outboundCart.siteName)}] 오늘 출고리스트에 바로 담을 수 있습니다.` : '— 출고하려면 상단 [오늘출고 설정]을 먼저 눌러주세요.'}</span>
      </div>
      <div class="lg-search-res-list">
        ${matches.map(m => {
          const isFifo = fifoInfo.keySet.has(`${m.slotId}|${m.lot.certId}`);
          return `
          <div class="lg-search-res-chip">
            ${isFifo ? '<span class="lg-fifo-chip" title="가장 낮은 LOT번호 선입선출 우선 출고 대상"><span class="lg-fifo-dot"></span>선입선출</span>' : ''}
            <span class="lg-slot-pill">${esc(m.slotId)}</span>
            <strong>${esc(m.lot.name)}</strong>
            <span style="color:var(--text-sub);">${esc(m.lot.lotNo)}</span>
            <span>보관 <strong>${fmtNum(m.placement.qty)}</strong>개${m.inCart > 0 ? ` <em style="color:#0f766e;">(담김 ${fmtNum(m.inCart)})</em>` : ''}</span>
            ${hasCart ? `
              <input type="number" min="1" max="${m.avail}" value="${m.avail}" class="form-input form-input-sm text-right lg-search-pick-qty" data-cid="${esc(m.lot.certId)}" data-slot-id="${esc(m.slotId)}" style="width:68px; height:24px; padding:2px 6px;" ${m.avail <= 0 ? 'disabled' : ''}>
              <button type="button" class="btn btn-xs btn-primary lg-search-pick-btn" data-cid="${esc(m.lot.certId)}" data-slot-id="${esc(m.slotId)}" ${m.avail <= 0 ? 'disabled' : ''}>+ 담기</button>
            ` : ''}
          </div>
        `;
        }).join('')}
      </div>
    `;
  }

  function renderOutboundCartDock(lots, occMap) {
    const dock = document.getElementById('lg-outbound-cart-dock');
    if (!dock) return;
    const cart = lgState.outboundCart;
    if (!cart || lgState.rackInnerView === 'config') {
      dock.style.display = 'none';
      dock.innerHTML = '';
      return;
    }

    const items = Array.isArray(cart.items) ? cart.items : [];
    const totalQty = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);

    const rowsHtml = items.length === 0
      ? `<tr><td colspan="6" style="text-align:center; padding:14px; color:var(--text-sub);">위 평면도에서 출고할 랙 칸을 클릭하거나, 통합검색으로 품목을 찾아 [+ 담기]를 눌러주세요.</td></tr>`
      : items.map((it, idx) => {
          const occs = occMap.get(it.slotId) || [];
          const found = occs.find(o => o.lot.certId === it.certId);
          const stockQty = found ? Number(found.placement.qty) || 0 : 0;
          return `
            <tr>
              <td><strong>${esc(it.name)}</strong>${it.spec ? ` <span style="color:var(--text-sub); font-size:11px;">(${esc(it.spec)})</span>` : ''}</td>
              <td style="text-align:center;">${esc(it.lotNo || '-')}</td>
              <td style="text-align:center;"><span class="lg-slot-pill">${esc(it.slotId)}</span></td>
              <td style="text-align:right;">${fmtNum(stockQty)}개</td>
              <td style="text-align:center;">
                <input type="number" min="1" max="${Math.max(1, stockQty)}" value="${Number(it.qty) || 1}" class="form-input form-input-sm text-right lg-cart-qty-inp" data-cidx="${idx}" style="width:82px;">
              </td>
              <td style="text-align:center;">
                <button type="button" class="btn btn-xs btn-outline text-danger lg-cart-del-btn" data-cidx="${idx}" title="리스트에서 제외">삭제</button>
              </td>
            </tr>
          `;
        }).join('');

    dock.style.display = 'flex';
    dock.innerHTML = `
      <div class="lg-cart-head">
        <div class="lg-cart-title-group">
          <span class="lg-cart-badge">오늘 출고리스트</span>
          <span class="lg-cart-site">${esc(cart.siteName)}</span>
          <input type="date" id="lg-cart-date" class="form-input form-input-sm" value="${esc(cart.date || todayStr())}" style="width:136px;">
          <span style="font-size:12.5px; color:var(--text-sub);">총 <strong>${items.length}</strong>품목 / <strong>${fmtNum(totalQty)}</strong>개</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <button type="button" class="btn btn-xs btn-outline" id="btn-lg-cart-edit-site">현장명 변경</button>
          <button type="button" class="btn btn-xs btn-outline text-danger" id="btn-lg-cart-cancel">리스트 취소</button>
          <button type="button" class="btn btn-sm btn-save-success" id="btn-lg-cart-confirm" ${items.length === 0 ? 'disabled' : ''}>리스트 저장</button>
        </div>
      </div>
      <div class="lg-cart-body">
        <table class="lg-cart-table">
          <thead>
            <tr>
              <th>품명 · 규격</th>
              <th style="width:110px; text-align:center;">LOT번호</th>
              <th style="width:95px; text-align:center;">출고 랙</th>
              <th style="width:90px; text-align:right;">보관수량</th>
              <th style="width:105px; text-align:center;">출고수량</th>
              <th style="width:70px; text-align:center;">제외</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function openOutboundSetupModal() {
    const modal = document.getElementById('modal-lg-outbound-setup');
    const siteInp = document.getElementById('lg-ob-setup-site');
    const dateInp = document.getElementById('lg-ob-setup-date');
    if (!modal || !siteInp || !dateInp) return;
    siteInp.value = lgState.outboundCart?.siteName || '';
    dateInp.value = lgState.outboundCart?.date || todayStr();
    modal.style.display = 'flex';
    setTimeout(() => siteInp.focus(), 30);
  }

  function openPickOutboundModal(slotId, focusCertId = '') {
    const modal = document.getElementById('modal-lg-pick-outbound');
    const titleEl = document.getElementById('lg-pick-ob-title');
    const metaEl = document.getElementById('lg-pick-ob-meta');
    const listEl = document.getElementById('lg-pick-ob-list');
    if (!modal || !listEl) return;

    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots);
    const rawOccs = occMap.get(slotId) || [];
    if (rawOccs.length === 0) {
      deps.showToast(`[${slotId}] 빈 랙 칸입니다.`);
      return;
    }
    const occs = focusCertId
      ? [...rawOccs].sort((a, b) => (a.lot.certId === focusCertId ? -1 : (b.lot.certId === focusCertId ? 1 : 0)))
      : rawOccs;

    if (titleEl) titleEl.textContent = `[${slotId}] 오늘 출고리스트 담기`;
    if (metaEl) {
      metaEl.innerHTML = `대상 현장: <strong>${esc(lgState.outboundCart?.siteName || '')}</strong> · 이 칸에 적치된 품목 <strong>${occs.length}</strong>건`;
    }
    listEl.innerHTML = occs.map(o => {
      const inCart = getCartReservedQty(o.lot.certId, slotId);
      const avail = Math.max(0, (Number(o.placement.qty) || 0) - inCart);
      const isFocused = focusCertId && o.lot.certId === focusCertId;
      return `
        <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 12px; border:${isFocused ? '1.5px solid #0f766e' : '1px solid var(--border-light)'}; background:${isFocused ? 'rgba(15,118,110,0.06)' : 'transparent'}; border-radius:8px;">
          <div style="min-width:0; flex:1;">
            <div style="font-weight:700; font-size:13px;">${esc(o.lot.name)}</div>
            <div style="font-size:11.5px; color:var(--text-sub);">LOT: ${esc(o.lot.lotNo || '-')} · 보관 ${fmtNum(o.placement.qty)}개${inCart > 0 ? ` (담김 ${fmtNum(inCart)}개)` : ''}</div>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <input type="number" min="1" max="${Math.max(1, avail)}" value="${avail}" class="form-input form-input-sm text-right lg-pick-ob-qty" data-cid="${esc(o.lot.certId)}" data-slot-id="${esc(slotId)}" style="width:80px;" ${avail <= 0 ? 'disabled' : ''}>
            <button type="button" class="btn btn-sm btn-primary lg-pick-ob-add" data-cid="${esc(o.lot.certId)}" data-slot-id="${esc(slotId)}" ${avail <= 0 ? 'disabled' : ''}>담기</button>
          </div>
        </div>
      `;
    }).join('');
    modal.style.display = 'flex';
  }

  async function executeOutboundItems(siteName, dateStr, items) {
    if (deps.isGuestReadOnly()) return false;
    if (!Array.isArray(items) || items.length === 0) return false;
    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots);

    for (const item of items) {
      const q = Math.max(0, Number(item.qty) || 0);
      if (q <= 0) {
        alert(`[${item.name}] 출고 수량은 1개 이상이어야 합니다.`);
        return false;
      }
      const occs = occMap.get(item.slotId) || [];
      const found = occs.find(o => o.lot.certId === item.certId);
      const stock = found ? (Number(found.placement.qty) || 0) : 0;
      if (q > stock) {
        alert(`[${item.name} / ${item.slotId}] 출고 수량(${fmtNum(q)}개)이 현재 보관 수량(${fmtNum(stock)}개)을 초과합니다.`);
        return false;
      }
    }

    const outItems = [];
    items.forEach(item => {
      const q = Number(item.qty) || 0;
      const rec = ensureRecord(item.certId);
      const plIdx = (rec.placements || []).findIndex(p => p.slotId === item.slotId && Number(p.qty) > 0);
      if (plIdx < 0) return;
      const pl = rec.placements[plIdx];
      const deduct = Math.min(q, Number(pl.qty) || 0);
      pl.qty = Math.max(0, (Number(pl.qty) || 0) - deduct);
      if (pl.qty <= 0) rec.placements.splice(plIdx, 1);
      rec.shippedQty = (Number(rec.shippedQty) || 0) + deduct;
      outItems.push({
        certId: item.certId,
        plId: pl.id || '',
        slotId: item.slotId,
        code: item.code || '',
        name: item.name || '',
        spec: item.spec || '',
        lotNo: item.lotNo || '',
        line: item.line || '',
        qty: deduct
      });
    });

    if (outItems.length === 0) return false;
    const dStr = dateStr || todayStr();
    const dayPrefix = `OUT-${dStr.replace(/-/g, '')}`;
    const seq = (lgState.outboundHistory || []).filter(h => String(h.outboundNo || '').startsWith(dayPrefix)).length + 1;
    const user = deps.getUser();
    const historyEntry = {
      id: `ob_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      outboundNo: `${dayPrefix}-${String(seq).padStart(3, '0')}`,
      date: dStr,
      siteName,
      createdAt: new Date().toISOString(),
      createdBy: (user && (user.displayName || user.name || user.email)) || '담당자',
      status: 'COMPLETED',
      cancelledAt: '',
      cancelledBy: '',
      items: outItems
    };
    lgState.outboundHistory = [historyEntry, ...(lgState.outboundHistory || [])];
    const totalOut = outItems.reduce((s, it) => s + it.qty, 0);
    const afterOccMap = getSlotOccupancyMap(getCompletedCertLots());
    const afterFifo = getFifoTargetMap(afterOccMap);
    const nextNotices = [];
    outItems.forEach(it => {
      const itemKey = String(it.code || it.name || '').trim();
      const nextEntry = afterFifo.nextLotByItem.get(itemKey)?.first;
      const stillInSlot = (afterOccMap.get(it.slotId) || []).some(o => o.lot.certId === it.certId && Number(o.placement.qty) > 0);
      if (!stillInSlot && nextEntry && nextEntry.lotNo !== it.lotNo) {
        nextNotices.push(`${it.name}: 다음 LOT ${nextEntry.lotNo}(${nextEntry.slotId})`);
      }
    });
    const nextSuffix = nextNotices.length > 0 ? ` | ${nextNotices.join(', ')}` : '';
    deps.showToast(`[${historyEntry.siteName}] ${outItems.length}품목 (${fmtNum(totalOut)}개) 출고 완료${nextSuffix}`);
    return true;
  }

  async function saveOutboundCartToPending() {
    if (deps.isGuestReadOnly()) return;
    const cart = lgState.outboundCart;
    if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) return;
    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots);

    for (const item of cart.items) {
      const q = Math.max(0, Number(item.qty) || 0);
      if (q <= 0) {
        alert(`[${item.name}] 출고 수량은 1개 이상이어야 합니다.`);
        return;
      }
      const occs = occMap.get(item.slotId) || [];
      const found = occs.find(o => o.lot.certId === item.certId);
      const stock = found ? (Number(found.placement.qty) || 0) : 0;
      if (q > stock) {
        alert(`[${item.name} / ${item.slotId}] 출고 수량(${fmtNum(q)}개)이 현재 보관 수량(${fmtNum(stock)}개)을 초과합니다.`);
        return;
      }
    }

    if (!Array.isArray(lgState.outboundPending)) lgState.outboundPending = [];
    const user = deps.getUser();
    const userName = (user && (user.displayName || user.name || user.email)) || '담당자';
    const clonedItems = cart.items.map(it => ({ ...it, qty: Math.max(1, Number(it.qty) || 1) }));

    const existingIdx = cart.pendingId ? lgState.outboundPending.findIndex(p => p.id === cart.pendingId) : -1;
    if (existingIdx >= 0) {
      lgState.outboundPending[existingIdx] = {
        ...lgState.outboundPending[existingIdx],
        siteName: cart.siteName,
        date: cart.date || todayStr(),
        items: clonedItems,
        updatedAt: new Date().toISOString()
      };
    } else {
      lgState.outboundPending.unshift({
        id: `pend_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        date: cart.date || todayStr(),
        siteName: cart.siteName,
        createdAt: new Date().toISOString(),
        createdBy: userName,
        items: clonedItems
      });
    }

    const savedSite = cart.siteName;
    lgState.outboundCart = null;
    await saveToDb(true);
    render();
    deps.showToast(`[${savedSite}] 출고 대기 리스트에 저장되었습니다.`);
  }

  function renderPendingOutboundModal() {
    const modal = document.getElementById('modal-lg-pending-outbound');
    const bodyEl = document.getElementById('lg-pending-ob-body');
    const titleEl = document.getElementById('lg-pending-ob-title');
    if (!modal || !bodyEl) return;

    const list = Array.isArray(lgState.outboundPending) ? lgState.outboundPending : [];
    if (titleEl) titleEl.textContent = `출고 대기 리스트 (${list.length}건)`;

    if (list.length === 0) {
      bodyEl.innerHTML = `<div style="padding:28px; text-align:center; color:var(--text-sub); font-size:13px;">현재 출고 대기 중인 리스트가 없습니다.<br>상단 [오늘출고 설정]에서 현장명을 입력하고 물품을 담은 뒤 [리스트 저장]을 눌러주세요.</div>`;
      return;
    }

    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots);

    bodyEl.innerHTML = list.map(pend => {
      const items = Array.isArray(pend.items) ? pend.items : [];
      const totalQty = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
      const isExpanded = lgState.pendingDetailId === pend.id;

      const detailHtml = !isExpanded ? '' : `
        <div class="lg-pending-site-detail">
          <table class="lg-cart-table" style="margin-bottom:10px;">
            <thead>
              <tr>
                <th>품명 · 규격</th>
                <th style="width:100px; text-align:center;">LOT번호</th>
                <th style="width:85px; text-align:center;">출고 랙</th>
                <th style="width:80px; text-align:right;">보관수량</th>
                <th style="width:95px; text-align:center;">출고수량</th>
                <th style="width:65px; text-align:center;">삭제</th>
              </tr>
            </thead>
            <tbody>
              ${items.length === 0
                ? `<tr><td colspan="6" style="text-align:center; padding:12px; color:var(--text-sub);">담긴 품목이 없습니다. [품목추가]로 물품을 담아주세요.</td></tr>`
                : items.map((it, idx) => {
                    const occs = occMap.get(it.slotId) || [];
                    const found = occs.find(o => o.lot.certId === it.certId);
                    const stockQty = found ? (Number(found.placement.qty) || 0) : 0;
                    return `
                      <tr>
                        <td><strong>${esc(it.name)}</strong>${it.spec ? ` <span style="color:var(--text-sub); font-size:11px;">(${esc(it.spec)})</span>` : ''}</td>
                        <td style="text-align:center;">${esc(it.lotNo || '-')}</td>
                        <td style="text-align:center;"><span class="lg-slot-pill">${esc(it.slotId)}</span></td>
                        <td style="text-align:right;">${fmtNum(stockQty)}개</td>
                        <td style="text-align:center;">
                          <input type="number" min="1" max="${Math.max(1, stockQty)}" value="${Number(it.qty) || 1}" class="form-input form-input-sm text-right lg-pending-qty-inp" data-pid="${esc(pend.id)}" data-idx="${idx}" style="width:76px;">
                        </td>
                        <td style="text-align:center;">
                          <button type="button" class="btn btn-xs btn-outline text-danger lg-pending-del-item" data-pid="${esc(pend.id)}" data-idx="${idx}">삭제</button>
                        </td>
                      </tr>
                    `;
                  }).join('')
              }
            </tbody>
          </table>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-xs btn-outline text-danger lg-pending-del-entry" data-pid="${esc(pend.id)}">대기건 삭제</button>
            <div style="display:flex; align-items:center; gap:8px;">
              <button type="button" class="btn btn-sm btn-outline lg-pending-add-items" data-pid="${esc(pend.id)}">+ 품목추가</button>
              <button type="button" class="btn btn-sm btn-save-success lg-pending-confirm-out" data-pid="${esc(pend.id)}" ${items.length === 0 ? 'disabled' : ''}>출고</button>
            </div>
          </div>
        </div>
      `;

      return `
        <div class="lg-pending-site-card">
          <div class="lg-pending-site-head">
            <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
              <strong style="font-size:14px; color:var(--text-main);">${esc(pend.siteName)}</strong>
              <span style="font-size:12px; color:var(--text-sub);">예정일: ${esc(pend.date || '-')}</span>
              <span style="font-size:12px; color:#0f766e; font-weight:700;">${items.length}품목 / ${fmtNum(totalQty)}개</span>
            </div>
            <div style="display:flex; align-items:center; gap:6px;">
              <button type="button" class="btn btn-xs ${isExpanded ? 'btn-primary' : 'btn-outline'} lg-pending-toggle-detail" data-pid="${esc(pend.id)}">${isExpanded ? '접기' : '상세보기'}</button>
            </div>
          </div>
          ${detailHtml}
        </div>
      `;
    }).join('');
  }

  function openPendingOutboundModal() {
    const modal = document.getElementById('modal-lg-pending-outbound');
    if (!modal) return;
    const list = Array.isArray(lgState.outboundPending) ? lgState.outboundPending : [];
    if (lgState.pendingDetailId && !list.some(p => p.id === lgState.pendingDetailId)) {
      lgState.pendingDetailId = null;
    }
    renderPendingOutboundModal();
    modal.style.display = 'flex';
  }

  async function cancelOutboundHistory(obId) {
    if (deps.isGuestReadOnly()) return;
    const ob = (lgState.outboundHistory || []).find(h => h.id === obId);
    if (!ob || ob.status === 'CANCELLED') return;
    const totalQty = (ob.items || []).reduce((s, it) => s + (Number(it.qty) || 0), 0);
    if (!confirm(`[${ob.siteName}] 출고 건(${ob.outboundNo}, ${fmtNum(totalQty)}개)을 취소하고 랙 재고를 원복하시겠습니까?`)) return;

    (ob.items || []).forEach(it => {
      const q = Math.max(0, Number(it.qty) || 0);
      if (q <= 0) return;
      const rec = ensureRecord(it.certId);
      rec.shippedQty = Math.max(0, (Number(rec.shippedQty) || 0) - q);
      if (!Array.isArray(rec.placements)) rec.placements = [];
      const existingPl = rec.placements.find(p => p.slotId === it.slotId);
      if (existingPl) {
        existingPl.qty = (Number(existingPl.qty) || 0) + q;
        if (!existingPl.initialQty || existingPl.qty > existingPl.initialQty) existingPl.initialQty = existingPl.qty;
      } else {
        rec.placements.push({
          id: it.plId || `pl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          slotId: it.slotId,
          qty: q,
          initialQty: q
        });
      }
    });

    const user = deps.getUser();
    ob.status = 'CANCELLED';
    ob.cancelledAt = new Date().toISOString();
    ob.cancelledBy = (user && (user.displayName || user.name || user.email)) || '담당자';
    await saveToDb(true);
    render();
    deps.showToast(`[${ob.siteName}] 출고가 취소되어 랙 재고가 복구되었습니다.`);
  }

  function renderOutboundPane() {
    const kpiEl = document.getElementById('lg-outbound-kpi-strip');
    const tbody = document.getElementById('lg-outbound-tbody');
    const history = Array.isArray(lgState.outboundHistory) ? lgState.outboundHistory : [];
    const today = todayStr();

    const completed = history.filter(h => h.status !== 'CANCELLED');
    const cancelled = history.filter(h => h.status === 'CANCELLED');
    const todayCnt = completed.filter(h => h.date === today).length;
    const totalOutQty = completed.reduce((s, h) => s + (h.items || []).reduce((ss, it) => ss + (Number(it.qty) || 0), 0), 0);

    if (kpiEl) {
      kpiEl.innerHTML = `
        <div class="dash-kpi-card">
          <div class="dash-kpi-label">총 출고 건수</div>
          <div class="dash-kpi-value">${fmtNum(completed.length)}<span style="font-size:13px; font-weight:500;">건</span></div>
          <div class="dash-kpi-sub">현장 단위 출고 기록</div>
        </div>
        <div class="dash-kpi-card">
          <div class="dash-kpi-label">금일 출고 건수</div>
          <div class="dash-kpi-value" style="color:#0f766e;">${fmtNum(todayCnt)}<span style="font-size:13px; font-weight:500;">건</span></div>
          <div class="dash-kpi-sub">${esc(today)} 기준</div>
        </div>
        <div class="dash-kpi-card">
          <div class="dash-kpi-label">총 출고 수량</div>
          <div class="dash-kpi-value" style="color:#2563eb;">${fmtNum(totalOutQty)}<span style="font-size:13px; font-weight:500;">개</span></div>
          <div class="dash-kpi-sub">정상 출고 누적</div>
        </div>
        <div class="dash-kpi-card">
          <div class="dash-kpi-label">출고 취소 건수</div>
          <div class="dash-kpi-value" style="color:#64748b;">${fmtNum(cancelled.length)}<span style="font-size:13px; font-weight:500;">건</span></div>
          <div class="dash-kpi-sub">랙 재고 원복 완료</div>
        </div>
      `;
    }

    if (!tbody) return;
    const q = (lgState.obSearch || '').trim().toLowerCase();
    const filtered = history.filter(h => {
      if (lgState.obStatusFilter !== 'ALL' && (h.status || 'COMPLETED') !== lgState.obStatusFilter) return false;
      if (q) {
        const itemsText = (h.items || []).map(it => `${it.name} ${it.code} ${it.lotNo} ${it.slotId}`).join(' ');
        const hay = `${h.outboundNo} ${h.date} ${h.siteName} ${h.createdBy} ${itemsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" style="text-align:center; padding:32px; color:var(--text-sub);">출고 이력이 없습니다. 적치현황에서 [오늘출고 설정] 후 물품을 담아 출고 확정해 주세요.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered.map(h => {
      const items = h.items || [];
      const sumQty = items.reduce((s, it) => s + (Number(it.qty) || 0), 0);
      const isCancelled = h.status === 'CANCELLED';
      const firstName = items[0]?.name || '-';
      const summaryTxt = items.length > 1 ? `${firstName} 외 ${items.length - 1}건` : firstName;
      const isExpanded = lgState.obExpandedId === h.id;

      const mainRow = `
        <tr style="${isCancelled ? 'opacity:0.65;' : ''}">
          <td style="text-align:center; font-weight:700;">${esc(h.outboundNo || '-')}</td>
          <td style="text-align:center;">${esc(h.date || '-')}</td>
          <td style="font-weight:700;">${esc(h.siteName || '-')}</td>
          <td style="text-align:center;">${items.length}품목</td>
          <td style="text-align:right; font-weight:700;">${fmtNum(sumQty)}개</td>
          <td>${esc(summaryTxt)}</td>
          <td style="text-align:center;">${esc(h.createdBy || '-')}</td>
          <td style="text-align:center;">
            <span class="lg-status-badge ${isCancelled ? 'is-muted' : 'is-green'}">${isCancelled ? '출고취소' : '출고완료'}</span>
          </td>
          <td style="text-align:center;">
            <div style="display:inline-flex; gap:4px;">
              <button type="button" class="btn btn-xs btn-outline lg-ob-toggle-detail" data-obid="${esc(h.id)}">${isExpanded ? '접기' : '상세'}</button>
              ${!isCancelled ? `<button type="button" class="btn btn-xs btn-outline text-danger lg-ob-cancel-btn" data-obid="${esc(h.id)}">출고 취소</button>` : ''}
            </div>
          </td>
        </tr>
      `;

      const detailRow = isExpanded ? `
        <tr class="lg-ob-detail-row">
          <td colspan="9">
            <div class="lg-ob-detail-list">
              ${items.map(it => `
                <div class="lg-ob-detail-chip">
                  <span class="lg-slot-pill">${esc(it.slotId)}</span>
                  <strong>${esc(it.name)}</strong>
                  <span style="color:var(--text-sub);">${esc(it.lotNo || '-')}</span>
                  <span><strong>${fmtNum(it.qty)}</strong>개</span>
                </div>
              `).join('')}
            </div>
          </td>
        </tr>
      ` : '';

      return mainRow + detailRow;
    }).join('');
  }

  function renderConfigPane() {
    const zonesTbody = document.getElementById('lg-cfg-zones-tbody');
    const itemsTbody = document.getElementById('lg-cfg-items-tbody');

    if (zonesTbody) {
      zonesTbody.innerHTML = lgState.zones.length === 0
        ? '<tr><td colspan="6" style="text-align:center; padding:20px; color:var(--text-sub);">구역을 추가하세요.</td></tr>'
        : lgState.zones.map((z, idx) => {
            const totalSlots = (Number(z.racks) || 1) * (Number(z.levels) || 1);
            const totalCap = totalSlots * (Number(z.palletsPerSlot) || 1);
            return `
              <tr>
                <td><input type="text" class="form-input form-input-sm text-center lg-cfg-zone-inp" data-zidx="${idx}" data-zf="code" value="${esc(z.code)}" style="width:58px; font-weight:700;"></td>
                <td><input type="text" class="form-input form-input-sm lg-cfg-zone-inp" data-zidx="${idx}" data-zf="name" value="${esc(z.name)}" style="width:140px;"></td>
                <td class="text-center"><input type="number" min="1" max="30" class="form-input form-input-sm text-center lg-cfg-zone-inp" data-zidx="${idx}" data-zf="racks" value="${Number(z.racks) || 1}" style="width:62px;"></td>
                <td class="text-center"><input type="number" min="1" max="10" class="form-input form-input-sm text-center lg-cfg-zone-inp" data-zidx="${idx}" data-zf="levels" value="${Number(z.levels) || 1}" style="width:62px;"></td>
                <td class="text-center"><input type="number" min="1" max="10" class="form-input form-input-sm text-center lg-cfg-zone-inp" data-zidx="${idx}" data-zf="palletsPerSlot" value="${Number(z.palletsPerSlot) || 1}" style="width:62px;"></td>
                <td class="text-center" style="font-size:11.5px; color:var(--text-sub);">${totalSlots}칸 (${totalCap}P)</td>
                <td class="text-center"><button type="button" class="btn btn-xs btn-outline text-danger lg-cfg-zone-del" data-zidx="${idx}">삭제</button></td>
              </tr>
            `;
          }).join('');
    }

    if (itemsTbody) {
      const q = (lgState.cfgSearch || '').trim().toLowerCase();
      const masterList = (deps.getMasterItems() || []).filter(it => {
        if (!it || it.useYn === '미사용') return false;
        if (lgState.cfgLineFilter !== 'ALL' && String(it.group || '').trim() !== lgState.cfgLineFilter) return false;
        if (q) {
          const hay = `${it.code || ''} ${it.altName || ''} ${it.name || ''} ${it.itemGroup || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      itemsTbody.innerHTML = masterList.length === 0
        ? '<tr><td colspan="5" style="text-align:center; padding:24px; color:var(--text-sub);">조건에 맞는 품목이 없습니다.</td></tr>'
        : masterList.map(it => {
            const code = String(it.code || '').trim();
            const qpp = getQtyPerPallet(code);
            return `
              <tr>
                <td class="text-center"><span class="dash-badge is-blue">${esc(it.group || '-')}</span></td>
                <td class="text-center font-bold">${esc(code)}</td>
                <td>${esc(it.altName || it.name || '-')}</td>
                <td style="font-size:11.5px; color:var(--text-sub);">${esc(it.itemGroup || '-')}</td>
                <td class="text-center">
                  <input type="number" min="0" class="form-input form-input-sm text-right lg-cfg-qpp-inp" data-code="${esc(code)}" value="${qpp || ''}" placeholder="예: 500" style="width:96px;">
                </td>
              </tr>
            `;
          }).join('');
    }
  }

  let placementTargetCertId = '';
  let placementDraft = []; // [{ id, slotId, qty }]

  function openPlacementModal(certId) {
    const lots = getCompletedCertLots();
    const lot = lots.find(l => l.certId === certId);
    if (!lot) return;
    placementTargetCertId = certId;
    placementDraft = JSON.parse(JSON.stringify(lot.placements || []));

    const modal = document.getElementById('modal-lg-placement');
    const infoEl = document.getElementById('lg-place-lot-info');
    if (infoEl) {
      infoEl.innerHTML = `
        <div><strong>${esc(lot.name)}</strong> (${esc(lot.code)}) · LOT <strong>${esc(lot.lotNo)}</strong></div>
        <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
          보관 대상 수량: <strong>${fmtNum(lot.remainQty)}개</strong>
          ${lot.qtyPerPallet > 0 ? ` · 1파렛트 기준: <strong>${fmtNum(lot.qtyPerPallet)}개</strong> (${esc(formatPalletSummary(lot.remainQty, lot.qtyPerPallet))})` : ' · 1파렛트 기준 미설정'}
        </div>
      `;
    }
    renderPlacementModalRows(lot);
    if (modal) modal.style.display = 'flex';
  }

  function renderPlacementModalRows(lot) {
    const host = document.getElementById('lg-place-rows-host');
    const sumEl = document.getElementById('lg-place-sum-info');
    if (!host) return;
    const allSlots = buildAllSlots();
    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots.filter(l => l.certId !== placementTargetCertId));

    const slotOptionsHtml = (selectedId) => {
      return [
        '<option value="">랙 위치 선택</option>',
        ...allSlots.map(sl => {
          const used = (occMap.get(sl.slotId) || []).length;
          const fullTxt = used >= sl.capacity ? ' [만차]' : (used > 0 ? ` [${used}/${sl.capacity}P]` : '');
          return `<option value="${esc(sl.slotId)}" ${sl.slotId === selectedId ? 'selected' : ''}>${esc(sl.slotId)}${fullTxt}</option>`;
        })
      ].join('');
    };

    host.innerHTML = placementDraft.length === 0
      ? '<div style="padding:20px; text-align:center; font-size:12px; color:var(--text-sub);">[자동 분할 추천] 또는 [+ 칸 추가] 버튼을 눌러 랙 위치를 지정하세요.</div>'
      : placementDraft.map((row, idx) => `
          <div class="lg-place-row">
            <span style="font-size:12px; font-weight:700; color:var(--text-sub); width:54px;">#${idx + 1} 파렛트</span>
            <select class="form-select form-select-sm lg-place-slot-sel" data-pidx="${idx}" style="flex:1;">
              ${slotOptionsHtml(row.slotId)}
            </select>
            <input type="number" min="0" class="form-input form-input-sm text-right lg-place-qty-inp" data-pidx="${idx}" value="${row.qty || ''}" placeholder="수량" style="width:105px;">
            <span style="font-size:12px; color:var(--text-sub);">개</span>
            <button type="button" class="btn btn-xs btn-outline text-danger lg-place-del-btn" data-pidx="${idx}">×</button>
          </div>
        `).join('');

    const placedSum = placementDraft.reduce((s, p) => s + (Number(p.qty) || 0), 0);
    if (sumEl && lot) {
      const diff = lot.remainQty - placedSum;
      sumEl.innerHTML = `배정 합계: <strong>${fmtNum(placedSum)}개</strong> / 대상 ${fmtNum(lot.remainQty)}개 ${diff === 0 ? '<span style="color:#16a34a; font-weight:700;">(일치)</span>' : `<span style="color:#d97706; font-weight:700;">(미배정 ${fmtNum(diff)}개)</span>`}`;
    }
  }

  function autoSplitPlacement(lot) {
    const allSlots = buildAllSlots();
    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots.filter(l => l.certId !== lot.certId));
    const emptySlots = allSlots.filter(sl => !lgState.disabledSlots[sl.slotId] && (occMap.get(sl.slotId) || []).length < sl.capacity);

    const qpp = lot.qtyPerPallet > 0 ? lot.qtyPerPallet : lot.remainQty;
    let rem = lot.remainQty;
    const nextDraft = [];
    let sIdx = 0;
    while (rem > 0) {
      const chunk = Math.min(rem, qpp);
      const pickedSlot = emptySlots[sIdx]?.slotId || '';
      sIdx++;
      nextDraft.push({
        id: `pl_${Date.now()}_${sIdx}`,
        slotId: pickedSlot,
        qty: chunk,
        initialQty: chunk
      });
      rem -= chunk;
    }
    placementDraft = nextDraft;
    renderPlacementModalRows(lot);
  }

  function render() {
    renderSubtabs();
    const lots = getCompletedCertLots();
    const slots = buildAllSlots();
    const occMap = getSlotOccupancyMap(lots);

    try {
      const activeLots = lots.filter(l => l.statusKey !== 'SHIPPED');
      const prioritized = [
        ...activeLots.filter(l => l.statusKey === 'WAIT_ACCEPT'),
        ...activeLots.filter(l => l.statusKey === 'NEED_PLACE'),
        ...activeLots.filter(l => l.statusKey === 'STORED')
      ];
      const qrSampleLots = prioritized
        .slice(0, 12)
        .map(l => ({
          name: l.name,
          code: l.code,
          lotNo: l.lotNo,
          qty: l.remainQty || l.totalQty,
          statusLabel: l.statusLabel
        }));
      localStorage.setItem('pms_qr_test_lots_v1', JSON.stringify(qrSampleLots));
    } catch (e) { /* ignore */ }

    if (lgState.subtab === 'inbound') renderInboundPane(lots, slots, occMap);
    else if (lgState.subtab === 'outbound') renderOutboundPane();
    else renderRackMapPane(lots, slots, occMap);
  }

  function bindEvents() {
    if (lgState.initialized) return;
    lgState.initialized = true;

    document.getElementById('lg-subtabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lg-sub]');
      if (!btn) return;
      lgState.subtab = btn.dataset.lgSub || 'inbound';
      try { localStorage.setItem(LS_SUBTAB, lgState.subtab); } catch (err) { /* ignore */ }
      render();
    });

    const palletCfgModal = document.getElementById('modal-lg-pallet-config');
    const closePalletCfgModal = () => { if (palletCfgModal) palletCfgModal.style.display = 'none'; };
    document.getElementById('btn-lg-pallet-cfg')?.addEventListener('click', () => {
      renderConfigPane();
      if (palletCfgModal) palletCfgModal.style.display = 'flex';
    });
    document.getElementById('btn-close-lg-pallet-cfg')?.addEventListener('click', closePalletCfgModal);
    document.getElementById('btn-lg-pallet-cfg-close')?.addEventListener('click', closePalletCfgModal);
    document.getElementById('btn-lg-pallet-cfg-save')?.addEventListener('click', async () => {
      await saveToDb(false);
      closePalletCfgModal();
      render();
    });

    const editBarEl = document.getElementById('lg-rack-edit-bar');
    editBarEl?.addEventListener('change', async (e) => {
      if (deps.isGuestReadOnly()) return;
      if (e.target.id === 'lg-edit-grid-rows') {
        lgState.gridRows = Math.max(4, Math.min(20, Number(e.target.value) || 6));
        await saveToDb(true);
        render();
        return;
      }
      if (e.target.id === 'lg-edit-grid-cols') {
        lgState.gridCols = Math.max(4, Math.min(20, Number(e.target.value) || 9));
        await saveToDb(true);
        render();
        return;
      }
      const racksInp = e.target.closest('.lg-edit-zone-racks');
      if (racksInp) {
        const z = lgState.zones[Number(racksInp.dataset.zidx)];
        if (z) {
          z.racks = Math.max(1, Math.min(30, Number(racksInp.value) || 1));
          await saveToDb(true);
          render();
        }
        return;
      }
      const lvInp = e.target.closest('.lg-edit-zone-levels');
      if (lvInp) {
        const z = lgState.zones[Number(lvInp.dataset.zidx)];
        if (z) {
          z.levels = Math.max(1, Math.min(10, Number(lvInp.value) || 4));
          await saveToDb(true);
          render();
        }
      }
    });
    editBarEl?.addEventListener('click', async (e) => {
      if (deps.isGuestReadOnly()) return;
      if (e.target.closest('#btn-lg-edit-add-zone')) {
        const nextChar = String.fromCharCode(65 + lgState.zones.length);
        lgState.zones.push({
          id: `z_${Date.now()}`,
          code: nextChar,
          name: `${nextChar}구역`,
          racks: 4,
          levels: 4,
          palletsPerSlot: 1
        });
        await saveToDb(true);
        render();
        return;
      }
      const delBtn = e.target.closest('.lg-edit-zone-del');
      if (delBtn) {
        if (lgState.zones.length <= 1) { alert('최소 1개 구역은 유지해야 합니다.'); return; }
        lgState.zones.splice(Number(delBtn.dataset.zidx), 1);
        await saveToDb(true);
        render();
      }
    });

    const rackHostEl = document.getElementById('lg-rackmap-host');
    rackHostEl?.addEventListener('mousedown', (e) => {
      const sumInp = e.target.closest('.lg-fp-rack-summary-inp');
      if (sumInp) {
        const rackEl = sumInp.closest('.lg-fp-rack');
        if (rackEl) rackEl.setAttribute('draggable', 'false');
      }
    });
    rackHostEl?.addEventListener('blur', (e) => {
      const sumInp = e.target.closest('.lg-fp-rack-summary-inp');
      if (sumInp && lgState.rackEditMode) {
        const rackEl = sumInp.closest('.lg-fp-rack');
        if (rackEl) rackEl.setAttribute('draggable', 'true');
      }
    }, true);
    rackHostEl?.addEventListener('change', async (e) => {
      const sumInp = e.target.closest('.lg-fp-rack-summary-inp');
      if (!sumInp || deps.isGuestReadOnly()) return;
      const rid = sumInp.dataset.rackId;
      const nextSum = (sumInp.value || '').trim();
      if (!lgState.rackSummaries || typeof lgState.rackSummaries !== 'object') lgState.rackSummaries = {};
      if (!nextSum) delete lgState.rackSummaries[rid];
      else lgState.rackSummaries[rid] = nextSum;
      await saveToDb(true);
      deps.showToast(`[${rid}] 랙 요약이 ${nextSum ? `[${nextSum}](으)로 저장` : '삭제'}되었습니다.`);
    });

    document.getElementById('lg-status-filter')?.addEventListener('change', (e) => {
      lgState.statusFilter = e.target.value || 'ALL';
      render();
    });
    document.getElementById('lg-line-filter')?.addEventListener('change', (e) => {
      lgState.lineFilter = e.target.value || 'ALL';
      render();
    });
    document.getElementById('lg-search-input')?.addEventListener('input', (e) => {
      lgState.search = e.target.value || '';
      render();
    });

    document.getElementById('lg-kpi-strip')?.addEventListener('click', (e) => {
      const kpiCard = e.target.closest('[data-lg-kpi-filter]');
      if (kpiCard) {
        const f = kpiCard.dataset.lgKpiFilter || 'ALL';
        lgState.statusFilter = lgState.statusFilter === f ? 'ALL' : f;
        const sel = document.getElementById('lg-status-filter');
        if (sel) sel.value = lgState.statusFilter;
        render();
        return;
      }
      const subCard = e.target.closest('[data-lg-goto-sub]');
      if (subCard) {
        lgState.subtab = subCard.dataset.lgGotoSub;
        try { localStorage.setItem(LS_SUBTAB, lgState.subtab); } catch (err) { /* ignore */ }
        render();
      }
    });

    document.getElementById('lg-chk-all')?.addEventListener('change', (e) => {
      const checked = e.target.checked;
      document.querySelectorAll('#lg-inbound-tbody .lg-row-chk:not(:disabled)').forEach(cb => { cb.checked = checked; });
    });

    document.getElementById('btn-lg-bulk-accept')?.addEventListener('click', async () => {
      if (deps.isGuestReadOnly()) return;
      const cids = Array.from(document.querySelectorAll('#lg-inbound-tbody .lg-row-chk:checked')).map(cb => cb.dataset.cid);
      if (cids.length === 0) {
        deps.showToast('입고확인할 미입고 LOT를 선택해 주세요.');
        return;
      }
      const u = deps.getUser();
      const userName = u ? (u.name || u.loginId || '담당자') : '담당자';
      const now = todayStr();
      cids.forEach(cid => {
        const rec = ensureRecord(cid);
        rec.accepted = true;
        rec.acceptedAt = now;
        rec.acceptedBy = userName;
      });
      await saveToDb(true);
      render();
      deps.showToast(`${cids.length}건 입고확인 완료! 랙 적치 위치를 지정해 주세요.`);
    });

    // 수동 입고 등록 모달
    let manualSelectedItem = null;
    const renderManualItemResults = (query) => {
      const listEl = document.getElementById('lg-manual-item-results');
      if (!listEl) return;
      const q = (query || '').trim().toLowerCase();
      const all = (deps.getMasterItems() || []).filter(it => {
        if (!it || (!it.code && !it.name)) return false;
        if (!q) return true;
        const hay = `${it.code || ''} ${it.name || ''} ${it.altName || ''} ${it.spec || ''} ${it.group || ''}`.toLowerCase();
        return hay.includes(q);
      }).slice(0, 60);

      if (all.length === 0) {
        listEl.innerHTML = '<div style="padding:12px; text-align:center; font-size:12px; color:var(--text-sub);">검색된 품목이 없습니다.</div>';
        return;
      }
      listEl.innerHTML = all.map(it => {
        const code = String(it.code || '').trim();
        const name = String(it.altName || it.name || code).trim();
        const line = String(it.group || '-').trim();
        const isSel = manualSelectedItem && manualSelectedItem.code === code;
        return `
          <button type="button" class="lg-manual-pick-item" data-code="${esc(code)}" style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:7px 10px; border:none; border-bottom:1px solid var(--border-light); background:${isSel ? '#eff6ff' : 'transparent'}; text-align:left; cursor:pointer; font-size:12px;">
            <span style="font-weight:700;">${esc(name)} <span style="font-weight:400; color:var(--text-sub);">(${esc(code)}${it.spec ? ` · ${esc(it.spec)}` : ''})</span></span>
            <span class="dash-badge is-blue" style="flex-shrink:0;">${esc(line)}</span>
          </button>
        `;
      }).join('');
    };

    const manualModal = document.getElementById('modal-lg-manual-add');
    const closeManualModal = () => { if (manualModal) manualModal.style.display = 'none'; };
    document.getElementById('btn-close-lg-manual')?.addEventListener('click', closeManualModal);
    document.getElementById('btn-lg-manual-cancel')?.addEventListener('click', closeManualModal);
    document.getElementById('btn-lg-manual-add')?.addEventListener('click', () => {
      if (deps.isGuestReadOnly()) return;
      manualSelectedItem = null;
      const sInp = document.getElementById('lg-manual-item-search');
      const selEl = document.getElementById('lg-manual-selected-item');
      const lotInp = document.getElementById('lg-manual-lot-no');
      const qtyInp = document.getElementById('lg-manual-qty');
      if (sInp) sInp.value = '';
      if (selEl) selEl.innerHTML = '품목을 선택해 주세요.';
      if (lotInp) lotInp.value = '';
      if (qtyInp) qtyInp.value = '';
      renderManualItemResults('');
      if (manualModal) manualModal.style.display = 'flex';
      setTimeout(() => sInp?.focus(), 30);
    });
    document.getElementById('lg-manual-item-search')?.addEventListener('input', (e) => {
      renderManualItemResults(e.target.value || '');
    });
    document.getElementById('lg-manual-item-results')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.lg-manual-pick-item');
      if (!btn) return;
      const code = btn.dataset.code;
      const found = (deps.getMasterItems() || []).find(it => String(it.code || '').trim() === code);
      if (!found) return;
      manualSelectedItem = {
        code,
        name: String(found.altName || found.name || code).trim(),
        spec: String(found.spec || '').trim(),
        line: String(found.group || '-').trim()
      };
      const selEl = document.getElementById('lg-manual-selected-item');
      if (selEl) {
        selEl.innerHTML = `<strong style="color:#2563eb;">[${esc(manualSelectedItem.line)}] ${esc(manualSelectedItem.name)}</strong> (${esc(manualSelectedItem.code)}) 선택됨`;
      }
      renderManualItemResults(document.getElementById('lg-manual-item-search')?.value || '');
      document.getElementById('lg-manual-lot-no')?.focus();
    });
    document.getElementById('btn-lg-manual-save')?.addEventListener('click', async () => {
      if (deps.isGuestReadOnly()) return;
      if (!manualSelectedItem) {
        alert('품목정보에서 품목을 선택해 주세요.');
        return;
      }
      const lotNo = (document.getElementById('lg-manual-lot-no')?.value || '').trim();
      const qty = Math.max(0, Math.round(Number(document.getElementById('lg-manual-qty')?.value) || 0));
      if (!lotNo) {
        alert('로트번호를 입력해 주세요.');
        document.getElementById('lg-manual-lot-no')?.focus();
        return;
      }
      if (qty <= 0) {
        alert('로트수량은 1개 이상 입력해 주세요.');
        document.getElementById('lg-manual-qty')?.focus();
        return;
      }
      if (!Array.isArray(lgState.manualLots)) lgState.manualLots = [];
      lgState.manualLots.unshift({
        id: `man_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        code: manualSelectedItem.code,
        name: manualSelectedItem.name,
        spec: manualSelectedItem.spec,
        line: manualSelectedItem.line,
        lotNo,
        qty,
        createdAt: new Date().toISOString()
      });
      await saveToDb(true);
      closeManualModal();
      render();
      deps.showToast(`[${manualSelectedItem.name} / ${lotNo}] ${fmtNum(qty)}개 입고대기 등록 완료`);
    });

    document.getElementById('lg-inbound-tbody')?.addEventListener('click', async (e) => {
      const accBtn = e.target.closest('.lg-btn-accept');
      if (accBtn) {
        if (deps.isGuestReadOnly()) return;
        const cid = accBtn.dataset.cid;
        const rec = ensureRecord(cid);
        const u = deps.getUser();
        rec.accepted = true;
        rec.acceptedAt = todayStr();
        rec.acceptedBy = u ? (u.name || u.loginId || '담당자') : '담당자';
        await saveToDb(true);
        render();
        deps.showToast('입고확인 처리되었습니다. 적치 위치를 배정해 주세요.');
        return;
      }
      const placeBtn = e.target.closest('.lg-btn-place');
      if (placeBtn) {
        if (deps.isGuestReadOnly()) return;
        openPlacementModal(placeBtn.dataset.cid);
        return;
      }
      const shipBtn = e.target.closest('.lg-btn-ship');
      if (shipBtn) {
        if (deps.isGuestReadOnly()) return;
        const cid = shipBtn.dataset.cid;
        const lot = getCompletedCertLots().find(l => l.certId === cid);
        if (!lot) return;
        const raw = prompt(`[${lot.name} / LOT ${lot.lotNo}] 출고 수량을 입력하세요 (현재 잔량: ${lot.remainQty}개):`, String(lot.remainQty));
        if (raw === null) return;
        const shipQ = Math.max(0, Math.min(lot.remainQty, Number(raw) || 0));
        if (shipQ <= 0) return;
        const rec = ensureRecord(cid);
        rec.shippedQty = (Number(rec.shippedQty) || 0) + shipQ;
        // 뒤쪽(잔량) 파렛트부터 출고 수량 차감
        let toDeduct = shipQ;
        for (let i = rec.placements.length - 1; i >= 0 && toDeduct > 0; i--) {
          const p = rec.placements[i];
          const curQ = Number(p.qty) || 0;
          if (curQ <= toDeduct) {
            toDeduct -= curQ;
            rec.placements.splice(i, 1);
          } else {
            p.qty = curQ - toDeduct;
            toDeduct = 0;
          }
        }
        await saveToDb(true);
        render();
        deps.showToast(`${fmtNum(shipQ)}개 출고 차감되었습니다.`);
      }
    });

    // 적치 모달 이벤트
    const placeModal = document.getElementById('modal-lg-placement');
    const closePlaceModal = () => { if (placeModal) placeModal.style.display = 'none'; };
    document.getElementById('btn-close-lg-place')?.addEventListener('click', closePlaceModal);
    document.getElementById('btn-lg-place-cancel')?.addEventListener('click', closePlaceModal);

    document.getElementById('btn-lg-place-auto')?.addEventListener('click', () => {
      const lot = getCompletedCertLots().find(l => l.certId === placementTargetCertId);
      if (lot) autoSplitPlacement(lot);
    });
    document.getElementById('btn-lg-place-add-row')?.addEventListener('click', () => {
      const lot = getCompletedCertLots().find(l => l.certId === placementTargetCertId);
      placementDraft.push({ id: `pl_${Date.now()}`, slotId: '', qty: 0 });
      renderPlacementModalRows(lot);
    });

    document.getElementById('lg-place-rows-host')?.addEventListener('change', (e) => {
      const sel = e.target.closest('.lg-place-slot-sel');
      if (sel) {
        const idx = Number(sel.dataset.pidx);
        if (placementDraft[idx]) placementDraft[idx].slotId = sel.value;
      }
    });
    document.getElementById('lg-place-rows-host')?.addEventListener('input', (e) => {
      const inp = e.target.closest('.lg-place-qty-inp');
      if (inp) {
        const idx = Number(inp.dataset.pidx);
        if (placementDraft[idx]) placementDraft[idx].qty = Math.max(0, Number(inp.value) || 0);
        const lot = getCompletedCertLots().find(l => l.certId === placementTargetCertId);
        const sumEl = document.getElementById('lg-place-sum-info');
        const placedSum = placementDraft.reduce((s, p) => s + (Number(p.qty) || 0), 0);
        if (sumEl && lot) {
          const diff = lot.remainQty - placedSum;
          sumEl.innerHTML = `배정 합계: <strong>${fmtNum(placedSum)}개</strong> / 대상 ${fmtNum(lot.remainQty)}개 ${diff === 0 ? '<span style="color:#16a34a; font-weight:700;">(일치)</span>' : `<span style="color:#d97706; font-weight:700;">(미배정 ${fmtNum(diff)}개)</span>`}`;
        }
      }
    });
    document.getElementById('lg-place-rows-host')?.addEventListener('click', (e) => {
      const delBtn = e.target.closest('.lg-place-del-btn');
      if (delBtn) {
        const idx = Number(delBtn.dataset.pidx);
        placementDraft.splice(idx, 1);
        const lot = getCompletedCertLots().find(l => l.certId === placementTargetCertId);
        renderPlacementModalRows(lot);
      }
    });

    document.getElementById('btn-lg-place-save')?.addEventListener('click', async () => {
      const lot = getCompletedCertLots().find(l => l.certId === placementTargetCertId);
      if (!lot) return;
      const valid = placementDraft.filter(p => p.slotId && Number(p.qty) > 0);
      const total = valid.reduce((s, p) => s + Number(p.qty), 0);
      if (total > lot.remainQty) {
        alert(`배정 수량 합계(${fmtNum(total)}개)가 보관 대상 수량(${fmtNum(lot.remainQty)}개)을 초과할 수 없습니다.`);
        return;
      }
      const rec = ensureRecord(lot.certId);
      rec.placements = valid.map(p => ({
        ...p,
        initialQty: Number(p.initialQty) > 0 ? Number(p.initialQty) : Number(p.qty)
      }));
      await saveToDb(true);
      closePlaceModal();
      render();
      deps.showToast('랙 적치 위치가 저장되었습니다.');
    });

    // 랙 배치도 (2D 평면도) 이벤트 + 편집모드 + 드래그앤드롭
    let rackDragPayload = null;

    document.getElementById('btn-lg-rack-edit-mode')?.addEventListener('click', () => {
      if (deps.isGuestReadOnly()) return;
      lgState.rackEditMode = !lgState.rackEditMode;
      render();
    });

    document.getElementById('lg-rack-zone-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lg-zone]');
      if (!btn) return;
      lgState.rackZoneFilter = btn.dataset.lgZone || 'ALL';
      render();
    });
    document.getElementById('lg-rack-search')?.addEventListener('input', (e) => {
      lgState.rackSearch = e.target.value || '';
      render();
    });

    const rackPaneEl = document.getElementById('lg-pane-rackmap');
    rackPaneEl?.addEventListener('dragstart', (e) => {
      const chip = e.target.closest('.lg-unplaced-chip');
      if (chip) {
        rackDragPayload = {
          kind: 'unplaced',
          cid: chip.dataset.cid,
          qty: Number(chip.dataset.qty) || 0
        };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', rackDragPayload.cid);
        }
        return;
      }
      const mixedItem = e.target.closest('.lg-fp-mixed-item');
      if (mixedItem) {
        e.stopPropagation();
        rackDragPayload = {
          kind: 'slot',
          fromSlotId: mixedItem.dataset.slotId,
          cid: mixedItem.dataset.cid,
          plId: mixedItem.dataset.plId
        };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', rackDragPayload.cid);
        }
        return;
      }
      const lv = e.target.closest('.lg-fp-level.is-occupied');
      if (lv) {
        rackDragPayload = {
          kind: 'slot',
          fromSlotId: lv.dataset.slotId,
          cid: lv.dataset.cid,
          plId: lv.dataset.plId
        };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', rackDragPayload.fromSlotId);
        }
        return;
      }
      const rackEl = e.target.closest('.lg-fp-rack[data-lg-rack-drag]');
      if (rackEl) {
        rackDragPayload = {
          kind: 'rack',
          rackId: rackEl.dataset.lgRackDrag
        };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', rackDragPayload.rackId);
        }
      }
    });

    rackPaneEl?.addEventListener('dragend', () => {
      rackDragPayload = null;
      document.querySelectorAll('.lg-fp-level.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
      document.querySelectorAll('.is-rack-drag-over').forEach(el => el.classList.remove('is-rack-drag-over'));
    });

    rackPaneEl?.addEventListener('dragover', (e) => {
      if (!rackDragPayload) return;
      if (rackDragPayload.kind === 'rack') {
        const cell = e.target.closest('.lg-fp-grid-cell');
        const targetRack = e.target.closest('.lg-fp-rack[data-rack-id]');
        const dropEl = cell || (targetRack && targetRack.dataset.rackId !== rackDragPayload.rackId ? targetRack : null);
        if (!dropEl) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        document.querySelectorAll('.is-rack-drag-over').forEach(el => {
          if (el !== dropEl) el.classList.remove('is-rack-drag-over');
        });
        dropEl.classList.add('is-rack-drag-over');
        return;
      }

      const lv = e.target.closest('.lg-fp-level');
      if (!lv || lv.classList.contains('is-disabled')) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      document.querySelectorAll('.lg-fp-level.is-drag-over').forEach(el => {
        if (el !== lv) el.classList.remove('is-drag-over');
      });
      lv.classList.add('is-drag-over');
    });

    rackPaneEl?.addEventListener('dragleave', (e) => {
      const lv = e.target.closest('.lg-fp-level');
      if (lv && !lv.contains(e.relatedTarget)) lv.classList.remove('is-drag-over');
      const rackTarget = e.target.closest('.lg-fp-grid-cell, .lg-fp-rack');
      if (rackTarget && !rackTarget.contains(e.relatedTarget)) rackTarget.classList.remove('is-rack-drag-over');
    });

    rackPaneEl?.addEventListener('drop', async (e) => {
      if (!rackDragPayload) return;
      if (rackDragPayload.kind === 'rack') {
        const cell = e.target.closest('.lg-fp-grid-cell');
        const targetRack = e.target.closest('.lg-fp-rack[data-rack-id]');
        const dropEl = cell || (targetRack && targetRack.dataset.rackId !== rackDragPayload.rackId ? targetRack : null);
        if (!dropEl) return;
        e.preventDefault();
        dropEl.classList.remove('is-rack-drag-over');
        if (deps.isGuestReadOnly()) return;

        const payload = rackDragPayload;
        rackDragPayload = null;
        if (!lgState.rackPositions || typeof lgState.rackPositions !== 'object') lgState.rackPositions = {};

        const getEffectivePos = (id) => {
          if (Object.prototype.hasOwnProperty.call(lgState.rackPositions, id)) {
            return lgState.rackPositions[id] ? { ...lgState.rackPositions[id] } : null;
          }
          const def = DEFAULT_FLOOR_LAYOUT.find(r => r.id === id);
          return def ? { col: def.col, row: def.row } : null;
        };

        if (cell) {
          const col = Number(cell.dataset.gridCol);
          const row = Number(cell.dataset.gridRow);
          lgState.rackPositions[payload.rackId] = { col, row };
          await saveToDb(true);
          render();
          deps.showToast(`${payload.rackId} 랙을 (${row}행 ${col}열)에 배치했습니다.`);
        } else if (targetRack) {
          const targetId = targetRack.dataset.rackId;
          const posA = getEffectivePos(payload.rackId);
          const posB = getEffectivePos(targetId);
          if (!posB) return;
          lgState.rackPositions[payload.rackId] = { col: posB.col, row: posB.row };
          lgState.rackPositions[targetId] = posA ? { col: posA.col, row: posA.row } : null;
          await saveToDb(true);
          render();
          deps.showToast(`${payload.rackId} ↔ ${targetId} 위치가 변경되었습니다.`);
        }
        return;
      }

      const lv = e.target.closest('.lg-fp-level');
      if (!lv) return;
      e.preventDefault();
      lv.classList.remove('is-drag-over');
      if (deps.isGuestReadOnly()) return;

      const targetSlotId = lv.dataset.slotId;
      if (lgState.disabledSlots[targetSlotId]) {
        deps.showToast(`[${targetSlotId}] 비활성화된 단에는 적치할 수 없습니다.`);
        rackDragPayload = null;
        return;
      }

      const payload = rackDragPayload;
      rackDragPayload = null;

      if (payload.kind === 'slot') {
        if (payload.fromSlotId === targetSlotId) return;
        const rec = ensureRecord(payload.cid);
        const pl = (rec.placements || []).find(p => p.id === payload.plId)
          || (rec.placements || []).find(p => p.slotId === payload.fromSlotId);
        if (!pl) return;
        pl.slotId = targetSlotId;
        await saveToDb(true);
        render();
        deps.showToast(`${payload.fromSlotId} → ${targetSlotId} 이동 완료`);
      } else if (payload.kind === 'unplaced') {
        const lots = getCompletedCertLots();
        const lot = lots.find(l => l.certId === payload.cid);
        if (!lot) return;
        const availToPlace = Math.max(0, lot.remainQty - lot.placedQty);
        const addQ = Math.min(availToPlace, payload.qty || availToPlace);
        if (addQ <= 0) return;
        const rec = ensureRecord(lot.certId);
        rec.placements.push({
          id: `pl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          slotId: targetSlotId,
          qty: addQ,
          initialQty: addQ
        });
        await saveToDb(true);
        render();
        deps.showToast(`${lot.name} (${fmtNum(addQ)}개) → ${targetSlotId} 적치 완료`);
      }
    });

    document.getElementById('lg-rackmap-host')?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-lg-pending-outbound')) {
        openPendingOutboundModal();
        return;
      }
      const unplaceBtn = e.target.closest('.lg-fp-unplace-rack');
      if (unplaceBtn) {
        e.stopPropagation();
        if (deps.isGuestReadOnly()) return;
        const rid = unplaceBtn.dataset.rackId;
        if (!lgState.rackPositions || typeof lgState.rackPositions !== 'object') lgState.rackPositions = {};
        lgState.rackPositions[rid] = null;
        await saveToDb(true);
        render();
        deps.showToast(`${rid} 랙을 미배치 영역으로 이동했습니다.`);
        return;
      }
      const toggleBtn = e.target.closest('.lg-fp-toggle-disable');
      if (toggleBtn) {
        e.stopPropagation();
        if (deps.isGuestReadOnly()) return;
        const sid = toggleBtn.dataset.slotId;
        if (lgState.disabledSlots[sid]) delete lgState.disabledSlots[sid];
        else lgState.disabledSlots[sid] = true;
        await saveToDb(true);
        render();
        return;
      }

      const editQtyBtn = e.target.closest('.lg-fp-edit-qty');
      if (editQtyBtn) {
        e.stopPropagation();
        if (deps.isGuestReadOnly()) return;
        const sid = editQtyBtn.dataset.slotId;
        const cid = editQtyBtn.dataset.cid;
        const plId = editQtyBtn.dataset.plId;
        const rec = ensureRecord(cid);
        const plIdx = (rec.placements || []).findIndex(p => p.id === plId || p.slotId === sid);
        if (plIdx < 0) return;
        const pl = rec.placements[plIdx];
        const raw = prompt(`[${sid}] 적치 수량을 입력하세요 (0 입력 시 해당 칸 적치 해제):`, String(pl.qty || 0));
        if (raw === null) return;
        const nextQ = Math.max(0, Number(raw) || 0);
        if (nextQ === 0) {
          rec.placements.splice(plIdx, 1);
        } else {
          if (!pl.initialQty || nextQ > pl.initialQty) pl.initialQty = nextQ;
          pl.qty = nextQ;
        }
        await saveToDb(true);
        render();
        deps.showToast(`[${sid}] 수량이 수정되었습니다.`);
        return;
      }

      const mixedItem = e.target.closest('.lg-fp-mixed-item');
      if (mixedItem) {
        e.stopPropagation();
        const mSlotId = mixedItem.dataset.slotId;
        const mCid = mixedItem.dataset.cid;
        if (lgState.outboundCart && !lgState.rackEditMode) {
          openPickOutboundModal(mSlotId, mCid);
        } else {
          openPlacementModal(mCid);
        }
        return;
      }

      const lv = e.target.closest('.lg-fp-level');
      if (!lv) return;
      const slotId = lv.dataset.slotId;
      if (lgState.disabledSlots[slotId]) {
        deps.showToast(`[${slotId}] 비활성화된 단입니다. 편집모드에서 활성화할 수 있습니다.`);
        return;
      }
      const lots = getCompletedCertLots();
      const occMap = getSlotOccupancyMap(lots);
      const occs = occMap.get(slotId) || [];
      if (occs.length > 0) {
        if (lgState.outboundCart && !lgState.rackEditMode) {
          openPickOutboundModal(slotId);
        } else {
          openPlacementModal(occs[0].lot.certId);
        }
      } else {
        const unplaced = lots.find(l => l.rec.accepted && l.placedQty < l.remainQty);
        if (unplaced) {
          openPlacementModal(unplaced.certId);
        } else {
          deps.showToast(`[${slotId}] 빈 랙 칸입니다.`);
        }
      }
    });

    // 오늘출고 설정 / 검색 빠른담기 / 장바구니 / 출고이력관리 이벤트
    document.getElementById('btn-lg-today-outbound')?.addEventListener('click', () => {
      if (deps.isGuestReadOnly()) return;
      openOutboundSetupModal();
    });

    const setupModal = document.getElementById('modal-lg-outbound-setup');
    const closeSetupModal = () => { if (setupModal) setupModal.style.display = 'none'; };
    document.getElementById('btn-close-lg-ob-setup')?.addEventListener('click', closeSetupModal);
    document.getElementById('btn-lg-ob-setup-cancel')?.addEventListener('click', closeSetupModal);
    document.getElementById('btn-lg-ob-setup-confirm')?.addEventListener('click', () => {
      const site = (document.getElementById('lg-ob-setup-site')?.value || '').trim();
      const date = (document.getElementById('lg-ob-setup-date')?.value || todayStr()).trim();
      if (!site) {
        alert('현장명을 입력해 주세요.');
        document.getElementById('lg-ob-setup-site')?.focus();
        return;
      }
      if (lgState.outboundCart) {
        lgState.outboundCart.siteName = site;
        lgState.outboundCart.date = date || todayStr();
      } else {
        lgState.outboundCart = { siteName: site, date: date || todayStr(), items: [] };
      }
      saveLocal();
      closeSetupModal();
      render();
      deps.showToast(`[${site}] 오늘 출고리스트가 열렸습니다.`);
    });
    document.getElementById('lg-ob-setup-site')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        document.getElementById('btn-lg-ob-setup-confirm')?.click();
      }
    });

    const pickModal = document.getElementById('modal-lg-pick-outbound');
    const closePickModal = () => { if (pickModal) pickModal.style.display = 'none'; };
    document.getElementById('btn-close-lg-pick-ob')?.addEventListener('click', closePickModal);
    document.getElementById('btn-lg-pick-ob-close')?.addEventListener('click', closePickModal);
    document.getElementById('lg-pick-ob-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.lg-pick-ob-add');
      if (!btn) return;
      const cid = btn.dataset.cid;
      const sid = btn.dataset.slotId;
      const row = btn.closest('div');
      const qtyInp = row?.querySelector('.lg-pick-ob-qty');
      const qty = Number(qtyInp?.value) || 0;
      if (addToOutboundCart(cid, sid, qty)) {
        closePickModal();
      }
    });

    document.getElementById('lg-rack-search-results')?.addEventListener('click', (e) => {
      const btn = e.target.closest('.lg-search-pick-btn');
      if (!btn) return;
      const cid = btn.dataset.cid;
      const sid = btn.dataset.slotId;
      const chip = btn.closest('.lg-search-res-chip');
      const qtyInp = chip?.querySelector('.lg-search-pick-qty');
      const qty = Number(qtyInp?.value) || 0;
      addToOutboundCart(cid, sid, qty);
    });

    const cartDock = document.getElementById('lg-outbound-cart-dock');
    cartDock?.addEventListener('change', (e) => {
      if (!lgState.outboundCart) return;
      if (e.target.id === 'lg-cart-date') {
        lgState.outboundCart.date = e.target.value || todayStr();
        saveLocal();
        return;
      }
      const qtyInp = e.target.closest('.lg-cart-qty-inp');
      if (qtyInp) {
        const idx = Number(qtyInp.dataset.cidx);
        const item = lgState.outboundCart.items[idx];
        if (!item) return;
        const maxQ = Number(qtyInp.getAttribute('max')) || Number(item.qty) || 1;
        item.qty = Math.min(maxQ, Math.max(1, Math.round(Number(qtyInp.value) || 1)));
        saveLocal();
        render();
      }
    });
    cartDock?.addEventListener('click', async (e) => {
      if (e.target.closest('#btn-lg-cart-edit-site')) {
        openOutboundSetupModal();
        return;
      }
      if (e.target.closest('#btn-lg-cart-cancel')) {
        if (!lgState.outboundCart) return;
        if (lgState.outboundCart.items.length > 0 && !confirm('오늘 출고리스트에 담긴 물품을 비우고 취소하시겠습니까?')) return;
        lgState.outboundCart = null;
        saveLocal();
        render();
        return;
      }
      if (e.target.closest('#btn-lg-cart-confirm')) {
        await saveOutboundCartToPending();
        return;
      }
      const delBtn = e.target.closest('.lg-cart-del-btn');
      if (delBtn && lgState.outboundCart) {
        const idx = Number(delBtn.dataset.cidx);
        lgState.outboundCart.items.splice(idx, 1);
        saveLocal();
        render();
      }
    });

    const pendingModal = document.getElementById('modal-lg-pending-outbound');
    const closePendingModal = () => { if (pendingModal) pendingModal.style.display = 'none'; };
    document.getElementById('btn-close-lg-pending-ob')?.addEventListener('click', closePendingModal);
    document.getElementById('btn-lg-pending-ob-close')?.addEventListener('click', closePendingModal);
    const pendingBody = document.getElementById('lg-pending-ob-body');
    pendingBody?.addEventListener('change', async (e) => {
      const qtyInp = e.target.closest('.lg-pending-qty-inp');
      if (!qtyInp) return;
      const pid = qtyInp.dataset.pid;
      const idx = Number(qtyInp.dataset.idx);
      const pend = (lgState.outboundPending || []).find(p => p.id === pid);
      if (!pend || !pend.items[idx]) return;
      const maxQ = Number(qtyInp.getAttribute('max')) || Number(pend.items[idx].qty) || 1;
      pend.items[idx].qty = Math.min(maxQ, Math.max(1, Math.round(Number(qtyInp.value) || 1)));
      await saveToDb(true);
      renderPendingOutboundModal();
      render();
    });
    pendingBody?.addEventListener('click', async (e) => {
      const toggleBtn = e.target.closest('.lg-pending-toggle-detail');
      if (toggleBtn) {
        const pid = toggleBtn.dataset.pid;
        lgState.pendingDetailId = lgState.pendingDetailId === pid ? null : pid;
        renderPendingOutboundModal();
        return;
      }
      const delItemBtn = e.target.closest('.lg-pending-del-item');
      if (delItemBtn) {
        if (deps.isGuestReadOnly()) return;
        const pid = delItemBtn.dataset.pid;
        const idx = Number(delItemBtn.dataset.idx);
        const pend = (lgState.outboundPending || []).find(p => p.id === pid);
        if (!pend || !Array.isArray(pend.items)) return;
        pend.items.splice(idx, 1);
        await saveToDb(true);
        renderPendingOutboundModal();
        render();
        return;
      }
      const delEntryBtn = e.target.closest('.lg-pending-del-entry');
      if (delEntryBtn) {
        if (deps.isGuestReadOnly()) return;
        const pid = delEntryBtn.dataset.pid;
        const pend = (lgState.outboundPending || []).find(p => p.id === pid);
        if (!pend) return;
        if (!confirm(`[${pend.siteName}] 출고 대기 건을 삭제하시겠습니까?`)) return;
        lgState.outboundPending = (lgState.outboundPending || []).filter(p => p.id !== pid);
        if (lgState.pendingDetailId === pid) lgState.pendingDetailId = null;
        await saveToDb(true);
        renderPendingOutboundModal();
        render();
        return;
      }
      const addItemsBtn = e.target.closest('.lg-pending-add-items');
      if (addItemsBtn) {
        if (deps.isGuestReadOnly()) return;
        const pid = addItemsBtn.dataset.pid;
        const pend = (lgState.outboundPending || []).find(p => p.id === pid);
        if (!pend) return;
        lgState.outboundCart = {
          pendingId: pend.id,
          siteName: pend.siteName,
          date: pend.date || todayStr(),
          items: (pend.items || []).map(it => ({ ...it }))
        };
        saveLocal();
        closePendingModal();
        render();
        deps.showToast(`[${pend.siteName}] 하단 오늘 출고리스트에서 품목을 추가한 뒤 [리스트 저장]을 눌러주세요.`);
        return;
      }
      const confirmOutBtn = e.target.closest('.lg-pending-confirm-out');
      if (confirmOutBtn) {
        if (deps.isGuestReadOnly()) return;
        const pid = confirmOutBtn.dataset.pid;
        const pend = (lgState.outboundPending || []).find(p => p.id === pid);
        if (!pend || !Array.isArray(pend.items) || pend.items.length === 0) return;
        const ok = await executeOutboundItems(pend.siteName, pend.date, pend.items);
        if (!ok) return;
        lgState.outboundPending = (lgState.outboundPending || []).filter(p => p.id !== pid);
        if (lgState.pendingDetailId === pid) lgState.pendingDetailId = null;
        await saveToDb(true);
        renderPendingOutboundModal();
        render();
      }
    });

    document.getElementById('lg-ob-status-filter')?.addEventListener('change', (e) => {
      lgState.obStatusFilter = e.target.value || 'ALL';
      renderOutboundPane();
    });
    document.getElementById('lg-ob-search-input')?.addEventListener('input', (e) => {
      lgState.obSearch = e.target.value || '';
      renderOutboundPane();
    });
    document.getElementById('lg-outbound-tbody')?.addEventListener('click', async (e) => {
      const cancelBtn = e.target.closest('.lg-ob-cancel-btn');
      if (cancelBtn) {
        await cancelOutboundHistory(cancelBtn.dataset.obid);
        return;
      }
      const detailBtn = e.target.closest('.lg-ob-toggle-detail');
      if (detailBtn) {
        const obid = detailBtn.dataset.obid;
        lgState.obExpandedId = lgState.obExpandedId === obid ? null : obid;
        renderOutboundPane();
      }
    });

    // 기준 설정 이벤트
    document.getElementById('btn-lg-cfg-add-zone')?.addEventListener('click', () => {
      const nextChar = String.fromCharCode(65 + lgState.zones.length);
      lgState.zones.push({
        id: `z_${Date.now()}`,
        code: nextChar,
        name: `${nextChar}구역`,
        racks: 4,
        levels: 4,
        palletsPerSlot: 1
      });
      renderConfigPane();
    });
    document.getElementById('lg-cfg-zones-tbody')?.addEventListener('input', (e) => {
      const inp = e.target.closest('.lg-cfg-zone-inp');
      if (!inp) return;
      const idx = Number(inp.dataset.zidx);
      const field = inp.dataset.zf;
      const z = lgState.zones[idx];
      if (!z) return;
      if (field === 'code') z.code = String(inp.value || '').toUpperCase().slice(0, 4);
      else if (field === 'name') z.name = inp.value;
      else z[field] = Math.max(1, Number(inp.value) || 1);
    });
    document.getElementById('lg-cfg-zones-tbody')?.addEventListener('click', (e) => {
      const del = e.target.closest('.lg-cfg-zone-del');
      if (!del) return;
      const idx = Number(del.dataset.zidx);
      if (lgState.zones.length <= 1) { alert('최소 1개 구역은 유지해야 합니다.'); return; }
      lgState.zones.splice(idx, 1);
      renderConfigPane();
    });

    document.getElementById('lg-cfg-line-filter')?.addEventListener('change', (e) => {
      lgState.cfgLineFilter = e.target.value || 'ALL';
      renderConfigPane();
    });
    document.getElementById('lg-cfg-search')?.addEventListener('input', (e) => {
      lgState.cfgSearch = e.target.value || '';
      renderConfigPane();
    });
    document.getElementById('lg-cfg-items-tbody')?.addEventListener('input', (e) => {
      const inp = e.target.closest('.lg-cfg-qpp-inp');
      if (!inp) return;
      const code = inp.dataset.code;
      const val = Math.max(0, Number(inp.value) || 0);
      if (val > 0) lgState.palletStandards[code] = val;
      else delete lgState.palletStandards[code];
    });

    document.querySelectorAll('.js-lg-save-db').forEach(btn => {
      btn.addEventListener('click', () => saveToDb(false));
    });
  }

  function getSubView() {
    return ['inbound', 'rackmap', 'outbound'].includes(lgState.subtab) ? lgState.subtab : 'inbound';
  }

  function setSubView(sub, { skipRender = false } = {}) {
    lgState.subtab = ['inbound', 'rackmap', 'outbound'].includes(sub) ? sub : 'inbound';
    try { localStorage.setItem(LS_SUBTAB, lgState.subtab); } catch (err) { /* ignore */ }
    if (!skipRender) render();
    else renderSubtabs();
  }

  function init(customDeps = {}) {
    deps = { ...deps, ...customDeps };
    loadLocal();
    bindEvents();
  }

  async function onActivate() {
    await loadFromDb();
    render();
  }

  function getSummaryStats() {
    const lots = getCompletedCertLots();
    return {
      lotCount: lots.length,
      manualCount: (lgState.manualLots || []).length,
      outboundCount: (lgState.outboundHistory || []).length
    };
  }

  async function resetAllData() {
    await loadFromDb();
    const prevLots = getCompletedCertLots().length;
    const prevOutbound = (lgState.outboundHistory || []).length;
    if (!lgState.excludedCertIds || typeof lgState.excludedCertIds !== 'object') {
      lgState.excludedCertIds = {};
    }
    (deps.getCertRows() || []).forEach(r => {
      if (!r || r.status !== '일정완료') return;
      const cid = String(r.id || `${r.code}_${r.lotNo}`);
      lgState.excludedCertIds[cid] = true;
    });
    lgState.lotRecords = {};
    lgState.manualLots = [];
    lgState.outboundHistory = [];
    lgState.outboundPending = [];
    lgState.pendingDetailId = null;
    lgState.outboundCart = null;
    await saveToDb(true);
    render();
    return { prevLots, prevOutbound };
  }

  function findLotByQr(code, lotNo, qty) {
    const normCode = String(code || '').trim().toUpperCase();
    const normLot = String(lotNo || '').trim().toUpperCase();
    const targetQty = Number(qty) || 0;
    const lots = getCompletedCertLots();

    // 1순위: 품목코드 + 로트번호 + (수량) 모두 일치하고 입고대기/적치필요인 건
    const candidates = lots.filter(l => {
      if (String(l.code || '').trim().toUpperCase() !== normCode) return false;
      if (normLot && String(l.lotNo || '').trim().toUpperCase() !== normLot) return false;
      return true;
    });

    if (!candidates.length) {
      return { ok: false, reason: 'not_found', message: `일치하는 품목/로트(${normCode} / ${normLot || '-'})가 없습니다.` };
    }

    const activeCands = candidates.filter(l => l.statusKey === 'WAIT_ACCEPT' || l.statusKey === 'NEED_PLACE');
    const pool = activeCands.length ? activeCands : candidates;

    let matched = pool[0];
    if (targetQty > 0) {
      const exactQtyMatch = pool.find(l => l.totalQty === targetQty || l.remainQty === targetQty);
      if (exactQtyMatch) {
        matched = exactQtyMatch;
      } else {
        const partialMatch = pool.find(l => l.remainQty >= targetQty);
        if (partialMatch) {
          matched = partialMatch;
        } else {
          return {
            ok: false,
            reason: 'qty_mismatch',
            lot: pool[0],
            message: `QR 수량(${fmtNum(targetQty)}개)이 입고대기 잔량(${fmtNum(pool[0].remainQty)}개)보다 큽니다.`
          };
        }
      }
    }

    return { ok: true, lot: matched };
  }

  function getAllSlotOptions() {
    const slots = buildAllSlots();
    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots);
    return slots
      .filter(s => !lgState.disabledSlots[s.slotId])
      .map(s => {
        const used = (occMap.get(s.slotId) || []).length;
        return {
          slotId: s.slotId,
          used,
          capacity: s.capacity
        };
      });
  }

  function getSlotInfo(slotId) {
    const normSlot = String(slotId || '').trim().toUpperCase();
    const slots = buildAllSlots();
    const slot = slots.find(s => s.slotId === normSlot);
    if (!slot) return null;
    const lots = getCompletedCertLots();
    const occMap = getSlotOccupancyMap(lots);
    const usedList = occMap.get(normSlot) || [];
    return {
      ...slot,
      disabled: !!lgState.disabledSlots[normSlot],
      usedCount: usedList.length
    };
  }

  async function acceptAndPlaceByQr(certId, slotId, qty) {
    if (deps.isGuestReadOnly()) {
      return { ok: false, message: '게스트(조회전용) 모드에서는 입고/적치 저장을 할 수 없습니다.' };
    }
    const normSlot = String(slotId || '').trim().toUpperCase();
    const slot = getSlotInfo(normSlot);
    if (!slot) {
      return { ok: false, message: `존재하지 않는 렉 번호입니다: ${normSlot || '-'}` };
    }
    if (slot.disabled) {
      return { ok: false, message: `사용 중지된 렉 위치입니다: ${normSlot}` };
    }

    const lots = getCompletedCertLots();
    const lot = lots.find(l => l.certId === certId);
    if (!lot) {
      return { ok: false, message: '대상 로트 정보를 찾을 수 없습니다.' };
    }

    const rec = ensureRecord(certId);
    if (!rec.accepted) {
      const u = deps.getUser();
      rec.accepted = true;
      rec.acceptedAt = todayStr();
      rec.acceptedBy = u ? (u.name || u.loginId || '담당자') : '담당자';
    }

    const placeQty = Math.max(1, Number(qty) || lot.remainQty || lot.totalQty || 0);
    if (!Array.isArray(rec.placements)) rec.placements = [];
    const existing = rec.placements.find(p => String(p.slotId || '').toUpperCase() === normSlot);
    if (existing) {
      existing.qty = (Number(existing.qty) || 0) + placeQty;
      existing.initialQty = (Number(existing.initialQty) || 0) + placeQty;
    } else {
      rec.placements.push({
        id: `pl_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        slotId: normSlot,
        qty: placeQty,
        initialQty: placeQty
      });
    }

    saveLocal();
    await saveToDb(true);
    render();
    return {
      ok: true,
      lot,
      slotId: normSlot,
      qty: placeQty,
      message: `[${lot.name} / ${lot.lotNo}] ${fmtNum(placeQty)}개 → ${normSlot} 입고·적치 완료`
    };
  }

  function getOutboundState() {
    return {
      cart: lgState.outboundCart ? JSON.parse(JSON.stringify(lgState.outboundCart)) : null,
      pending: Array.isArray(lgState.outboundPending) ? JSON.parse(JSON.stringify(lgState.outboundPending)) : []
    };
  }

  function startOrSetOutboundCart(siteName, dateStr) {
    const cleanSite = String(siteName || '').trim();
    if (!cleanSite) return { ok: false, message: '현장명을 입력해 주세요.' };
    if (!lgState.outboundCart) {
      lgState.outboundCart = {
        siteName: cleanSite,
        date: dateStr || todayStr(),
        items: []
      };
    } else {
      lgState.outboundCart.siteName = cleanSite;
      if (dateStr) lgState.outboundCart.date = dateStr;
    }
    saveLocal();
    render();
    return { ok: true, cart: lgState.outboundCart };
  }

  function findOutboundLotByQr(code, lotNo, slotId) {
    const normCode = String(code || '').trim().toUpperCase();
    const normLot = String(lotNo || '').trim().toUpperCase();
    const normSlot = String(slotId || '').trim().toUpperCase();

    const lots = getCompletedCertLots();
    const lot = lots.find(l => {
      if (String(l.code || '').trim().toUpperCase() !== normCode) return false;
      if (normLot && String(l.lotNo || '').trim().toUpperCase() !== normLot) return false;
      return (l.placements || []).some(p => Number(p.qty) > 0 && (!normSlot || String(p.slotId || '').toUpperCase() === normSlot));
    });

    if (!lot) {
      return { ok: false, message: `적치된 재고에서 일치하는 품목/로트(${normCode} / ${normLot || '-'})를 찾을 수 없습니다.` };
    }

    const validPlacements = (lot.placements || []).filter(p => Number(p.qty) > 0 && (!normSlot || String(p.slotId || '').toUpperCase() === normSlot));
    if (!validPlacements.length) {
      return { ok: false, message: '해당 품목의 적치 재고가 없습니다.' };
    }

    const availSlots = validPlacements
      .map(pl => {
        const inCart = getCartReservedQty(lot.certId, pl.slotId);
        const avail = Math.max(0, Number(pl.qty) - inCart);
        return { slotId: pl.slotId, avail };
      })
      .filter(s => s.avail > 0);

    const totalAvail = availSlots.reduce((s, x) => s + x.avail, 0);
    if (totalAvail <= 0) {
      return { ok: false, message: '해당 품목의 가용 재고가 이미 모두 출고리스트에 담겼습니다.' };
    }

    return {
      ok: true,
      lot: {
        certId: lot.certId,
        code: lot.code,
        name: lot.name,
        lotNo: lot.lotNo,
        totalQty: lot.totalQty,
        availQty: totalAvail,
        slots: availSlots
      }
    };
  }

  function addCartItemByQr(code, lotNo, qty, slotId) {
    if (!lgState.outboundCart) {
      return { ok: false, message: '먼저 출고 현장명을 설정해 주세요.' };
    }
    const normCode = String(code || '').trim().toUpperCase();
    const normLot = String(lotNo || '').trim().toUpperCase();
    const normSlot = String(slotId || '').trim().toUpperCase();
    const reqQty = Number(qty) || 0;

    const lots = getCompletedCertLots();
    const lot = lots.find(l => {
      if (String(l.code || '').trim().toUpperCase() !== normCode) return false;
      if (normLot && String(l.lotNo || '').trim().toUpperCase() !== normLot) return false;
      return (l.placements || []).some(p => Number(p.qty) > 0 && (!normSlot || String(p.slotId || '').toUpperCase() === normSlot));
    });

    if (!lot) {
      return { ok: false, message: `적치된 재고에서 일치하는 품목/로트(${normCode} / ${normLot || '-'})를 찾을 수 없습니다.` };
    }

    const validPlacements = (lot.placements || []).filter(p => Number(p.qty) > 0 && (!normSlot || String(p.slotId || '').toUpperCase() === normSlot));
    if (!validPlacements.length) {
      return { ok: false, message: '해당 품목의 적치 재고가 없습니다.' };
    }

    // 여러 렉에 나뉘어 있으면 요청 수량만큼 순차적으로 담기
    let remainingToPick = reqQty > 0 ? reqQty : validPlacements.reduce((s, p) => s + (Number(p.qty) || 0), 0);
    let totalAdded = 0;

    for (const pl of validPlacements) {
      if (remainingToPick <= 0) break;
      const inCart = getCartReservedQty(lot.certId, pl.slotId);
      const avail = Math.max(0, Number(pl.qty) - inCart);
      if (avail <= 0) continue;
      const take = Math.min(avail, remainingToPick);
      const ok = addToOutboundCart(lot.certId, pl.slotId, take);
      if (ok) {
        totalAdded += take;
        remainingToPick -= take;
      }
    }

    if (totalAdded <= 0) {
      return { ok: false, message: '해당 품목의 가용 재고가 이미 모두 출고리스트에 담겼습니다.' };
    }

    return {
      ok: true,
      addedQty: totalAdded,
      lot,
      message: `[${lot.name} / ${lot.lotNo}] ${fmtNum(totalAdded)}개 출고리스트에 담김`
    };
  }

  async function confirmPendingById(pid) {
    if (deps.isGuestReadOnly()) {
      return { ok: false, message: '게스트(조회전용) 모드에서는 출고 확정을 할 수 없습니다.' };
    }
    const pend = (lgState.outboundPending || []).find(p => p.id === pid);
    if (!pend || !Array.isArray(pend.items) || pend.items.length === 0) {
      return { ok: false, message: '출고 대기 리스트를 찾을 수 없습니다.' };
    }
    const ok = await executeOutboundItems(pend.siteName, pend.date, pend.items);
    if (!ok) return { ok: false, message: '출고 처리 중 오류가 발생했습니다.' };
    lgState.outboundPending = (lgState.outboundPending || []).filter(p => p.id !== pid);
    if (lgState.pendingDetailId === pid) lgState.pendingDetailId = null;
    await saveToDb(true);
    render();
    return { ok: true, message: `[${pend.siteName}] 출고 완료 처리되었습니다.` };
  }

  async function deletePendingById(pid) {
    if (deps.isGuestReadOnly()) return false;
    lgState.outboundPending = (lgState.outboundPending || []).filter(p => p.id !== pid);
    if (lgState.pendingDetailId === pid) lgState.pendingDetailId = null;
    await saveToDb(true);
    render();
    return true;
  }

  root.LogisticsModule = {
    init,
    onActivate,
    render,
    saveToDb,
    getSubView,
    setSubView,
    getSummaryStats,
    getQtyPerPallet,
    resetAllData,
    findLotByQr,
    getSlotInfo,
    getAllSlotOptions,
    acceptAndPlaceByQr,
    getOutboundState,
    startOrSetOutboundCart,
    findOutboundLotByQr,
    addCartItemByQr,
    saveOutboundCartToPending,
    confirmPendingById,
    deletePendingById
  };
})(window);
