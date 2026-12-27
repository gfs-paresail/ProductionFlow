/**
 * 코팅계획 모듈 (tab-coating-plan)
 * - 캘린더 자재요청(감지기반/유도등반) 연동 및 코팅 일정 관리
 * - 양면 코팅 품목(방수형/정방/차방) 자동 BOT/TOP 2줄 생성
 * - 완료 건 이동·수정·삭제 잠금
 * - Firestore 3-way 병합 트랜잭션 저장 & 실시간 동기화
 */
(function () {
  'use strict';

  const COATING_STORAGE_KEY = 'pms_coating_plan_v1';

  // 2026년 12월 Google Sheets(PBA_생산_계획 > 2026년 작업 일정) 기준 초기 코팅계획
  const DEFAULT_COATING_ITEMS = [
    // W45 (11/30 ~ 12/5)
    { id: 'coat_2612_01', date: '2026-11-30', line: '유도등반', name: '계벽소', side: '', qty: 1000, inspectDate: '12/18', done: true, doneDate: '2026-11-30', note: '', requestId: '' },
    { id: 'coat_2612_02', date: '2026-12-01', line: '감지기반', name: '일반 광전식', side: '', qty: 6000, inspectDate: '12/11', done: true, doneDate: '2026-12-01', note: '', requestId: '' },
    { id: 'coat_2612_03', date: '2026-12-01', line: '유도등반', name: '계벽소', side: '', qty: 500, inspectDate: '12/18', done: true, doneDate: '2026-12-01', note: '', requestId: '' },
    { id: 'coat_2612_04', date: '2026-12-01', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 3000, inspectDate: '12/18', done: true, doneDate: '2026-12-01', note: '', requestId: '' },
    { id: 'coat_2612_05', date: '2026-12-02', line: '감지기반', name: '일반 차동식', side: '', qty: 3000, inspectDate: '12/11', done: true, doneDate: '2026-12-02', note: '', requestId: '' },
    { id: 'coat_2612_06', date: '2026-12-02', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 3000, inspectDate: '12/18', done: true, doneDate: '2026-12-02', note: '', requestId: '' },
    { id: 'coat_2612_07', date: '2026-12-02', line: '감지기반', name: '일반 차동식', side: '', qty: 3000, inspectDate: '12/18', done: true, doneDate: '2026-12-02', note: '', requestId: '' },
    { id: 'coat_2612_08', date: '2026-12-03', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '12/11', done: true, doneDate: '2026-12-03', note: '코팅액교체_일반', requestId: '' },
    { id: 'coat_2612_09', date: '2026-12-03', line: '감지기반', name: '일반 광전식', side: '', qty: 3000, inspectDate: '12/04', done: true, doneDate: '2026-12-03', note: '', requestId: '' },
    { id: 'coat_2612_10', date: '2026-12-04', line: '감지기반', name: 'AN 광전식', side: '', qty: 6000, inspectDate: '12/18', done: true, doneDate: '2026-12-04', note: '', requestId: '' },

    // W46 (12/7 ~ 12/11)
    { id: 'coat_2612_11', date: '2026-12-07', line: '유도등반', name: '피벽중', side: '', qty: 500, inspectDate: '12/24', done: true, doneDate: '2026-12-07', note: '', requestId: '' },
    { id: 'coat_2612_12', date: '2026-12-07', line: '감지기반', name: '일반 광전식', side: '', qty: 6000, inspectDate: '12/18', done: true, doneDate: '2026-12-07', note: '', requestId: '' },
    { id: 'coat_2612_13', date: '2026-12-07', line: '감지기반', name: '일반 정온식', side: '', qty: 3000, inspectDate: '12/18', done: true, doneDate: '2026-12-07', note: '', requestId: '' },
    { id: 'coat_2612_14', date: '2026-12-08', line: '감지기반', name: 'AN 광전식', side: '', qty: 6000, inspectDate: '12/24', done: true, doneDate: '2026-12-08', note: '코팅액교체_일반', requestId: '' },
    { id: 'coat_2612_15', date: '2026-12-08', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 3000, inspectDate: '12/18', done: true, doneDate: '2026-12-08', note: '', requestId: '' },
    { id: 'coat_2612_16', date: '2026-12-09', line: '감지기반', name: 'AN 정온식', side: '', qty: 6000, inspectDate: '12/24', done: true, doneDate: '2026-12-09', note: '', requestId: '' },
    { id: 'coat_2612_17', date: '2026-12-09', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 3000, inspectDate: '12/18', done: true, doneDate: '2026-12-09', note: '', requestId: '' },
    { id: 'coat_2612_18', date: '2026-12-09', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-09', note: '', requestId: '' },
    { id: 'coat_2612_19', date: '2026-12-09', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 1200, inspectDate: '', done: true, doneDate: '2026-12-09', note: 'ni도금', requestId: '' },
    { id: 'coat_2612_20', date: '2026-12-10', line: '감지기반', name: 'AN 정온식', side: '', qty: 6000, inspectDate: '12/18', done: true, doneDate: '2026-12-10', note: '', requestId: '' },
    { id: 'coat_2612_21', date: '2026-12-11', line: '감지기반', name: 'AN 광전식', side: '', qty: 6000, inspectDate: '12/18', done: true, doneDate: '2026-12-11', note: '', requestId: '' },
    { id: 'coat_2612_22', date: '2026-12-11', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 1200, inspectDate: '', done: true, doneDate: '2026-12-11', note: 'ni도금', requestId: '' },
    { id: 'coat_2612_23', date: '2026-12-11', line: '감지기반', name: '일반 광전식', side: '', qty: 6000, inspectDate: '12/24', done: true, doneDate: '2026-12-11', note: '', requestId: '' },
    { id: 'coat_2612_24', date: '2026-12-11', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-11', note: '', requestId: '' },
    { id: 'coat_2612_25', date: '2026-12-11', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-11', note: '', requestId: '' },

    // W47 (12/14 ~ 12/18)
    { id: 'coat_2612_26', date: '2026-12-14', line: '감지기반', name: '일반 차동식', side: '', qty: 6000, inspectDate: '12/24', done: true, doneDate: '2026-12-14', note: '', requestId: '' },
    { id: 'coat_2612_27', date: '2026-12-14', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-14', note: '', requestId: '' },
    { id: 'coat_2612_28', date: '2026-12-14', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-14', note: '', requestId: '' },
    { id: 'coat_2612_29', date: '2026-12-14', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 3000, inspectDate: '27/01/08', done: true, doneDate: '2026-12-14', note: '', requestId: '' },
    { id: 'coat_2612_30', date: '2026-12-15', line: '감지기반', name: 'AN 정온식', side: '', qty: 3000, inspectDate: '12/30', done: true, doneDate: '2026-12-15', note: '코팅액교체_일반/7800', requestId: '' },
    { id: 'coat_2612_31', date: '2026-12-15', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 3000, inspectDate: '27/01/08', done: true, doneDate: '2026-12-15', note: '', requestId: '' },
    { id: 'coat_2612_32', date: '2026-12-15', line: '유도등반', name: '피벽중', side: '', qty: 1500, inspectDate: '01/08', done: true, doneDate: '2026-12-15', note: '', requestId: '' },
    { id: 'coat_2612_33', date: '2026-12-15', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '12/30', done: true, doneDate: '2026-12-15', note: '', requestId: '' },
    { id: 'coat_2612_34', date: '2026-12-17', line: '감지기반', name: '일반 차동식', side: '', qty: 3000, inspectDate: '12/30', done: true, doneDate: '2026-12-17', note: '', requestId: '' },
    { id: 'coat_2612_35', date: '2026-12-17', line: '감지기반', name: '일반 정온식 방수형', side: 'BOT', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-17', note: '', requestId: '' },
    { id: 'coat_2612_36', date: '2026-12-17', line: '감지기반', name: '일반 정온식 방수형', side: 'TOP', qty: 3000, inspectDate: '12/24', done: true, doneDate: '2026-12-17', note: '', requestId: '' },
    { id: 'coat_2612_37', date: '2026-12-17', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '12/30', done: true, doneDate: '2026-12-17', note: '', requestId: '' },
    { id: 'coat_2612_38', date: '2026-12-18', line: '유도등반', name: '계벽소', side: '', qty: 1000, inspectDate: '01/08', done: true, doneDate: '2026-12-18', note: '', requestId: '' },
    { id: 'coat_2612_39', date: '2026-12-18', line: '감지기반', name: 'AN 정온식', side: '', qty: 3000, inspectDate: '12/30', done: true, doneDate: '2026-12-18', note: '', requestId: '' },
    { id: 'coat_2612_40', date: '2026-12-18', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '1/8', done: true, doneDate: '2026-12-18', note: '', requestId: '' },

    // W48 (12/21 ~ 12/25)
    { id: 'coat_2612_41', date: '2026-12-21', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '1/8', done: true, doneDate: '2026-12-21', note: '', requestId: '' },
    { id: 'coat_2612_42', date: '2026-12-22', line: '유도등반', name: '피벽소', side: '', qty: 600, inspectDate: '1/8', done: true, doneDate: '2026-12-22', note: '', requestId: '' },
    { id: 'coat_2612_43', date: '2026-12-22', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '1/8', done: true, doneDate: '2026-12-22', note: '', requestId: '' },
    { id: 'coat_2612_44', date: '2026-12-22', line: '감지기반', name: 'AN 정온식', side: '', qty: 3000, inspectDate: '1/15', done: true, doneDate: '2026-12-22', note: '', requestId: '' },
    { id: 'coat_2612_45', date: '2026-12-22', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '1/15', done: true, doneDate: '2026-12-22', note: '', requestId: '' },
    { id: 'coat_2612_46', date: '2026-12-23', line: '감지기반', name: 'AN 정온식', side: '', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },
    { id: 'coat_2612_47', date: '2026-12-23', line: '감지기반', name: 'AN 정방', side: 'BOT', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },
    { id: 'coat_2612_48', date: '2026-12-23', line: '유도등반', name: '거벽중', side: '', qty: 1000, inspectDate: '1/8', done: true, doneDate: '2026-12-23', note: '', requestId: '' },
    { id: 'coat_2612_49', date: '2026-12-23', line: '유도등반', name: '피벽중', side: '', qty: 1000, inspectDate: '1/8', done: true, doneDate: '2026-12-23', note: '', requestId: '' },
    { id: 'coat_2612_50', date: '2026-12-23', line: '감지기반', name: 'AN 정방', side: 'TOP', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },
    { id: 'coat_2612_51', date: '2026-12-24', line: '감지기반', name: '일반 차동식', side: '', qty: 6000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },

    // W49 (12/28 ~ 12/31)
    { id: 'coat_2612_52', date: '2026-12-28', line: '감지기반', name: 'AN 정온식', side: '', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },
    { id: 'coat_2612_53', date: '2026-12-28', line: '감지기반', name: '일반 광전식', side: '', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },
    { id: 'coat_2612_54', date: '2026-12-29', line: '감지기반', name: '일반 정온식', side: '', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },
    { id: 'coat_2612_55', date: '2026-12-29', line: '감지기반', name: 'AN 광전식', side: '', qty: 3000, inspectDate: '1/15', done: false, doneDate: '', note: '', requestId: '' },

    // 2027년 1월 (PBA_생산_계획 > 2027년 작업 일정)
    { id: 'coat_2701_01', date: '2027-01-04', line: '유도등반', name: '복벽소', side: '', qty: 500, inspectDate: '1/8', done: false, doneDate: '', note: '', requestId: '' }
  ];

  const COATING_VIEW_KEY = 'pms_coating_view_mode_v1';
  const COATING_LINE_KEY = 'pms_coating_line_mode_v1';
  const COATING_PROG_MODE_KEY = 'pms_coating_prog_mode_v1';
  const COATING_UNASSIGNED_OPEN_KEY = 'pms_coating_unassigned_open_v1';
  const COATING_PAGE_SIZE_KEY = 'pms_coating_page_size_v1';
  const COATING_HIDE_DONE_KEY = 'pms_coating_hide_done_v1';

  let coatingData = null;
  let coatingEventsBound = false;
  let coatingYear = 2026;
  let coatingMonth = 12;
  let coatingLineMode = (() => {
    try {
      return localStorage.getItem(COATING_LINE_KEY) === '유도등반' ? '유도등반' : '감지기반';
    } catch (e) {
      return '감지기반';
    }
  })();
  let coatingPageSize = (() => {
    try {
      const n = Number(localStorage.getItem(COATING_PAGE_SIZE_KEY));
      return (n === 50 || n === 100) ? n : 20;
    } catch (e) {
      return 20;
    }
  })();
  let coatingHideDone = (() => {
    try {
      return localStorage.getItem(COATING_HIDE_DONE_KEY) === '1';
    } catch (e) {
      return false;
    }
  })();
  let coatingPage = 1;
  let coatingInspOffset = 0;
  const coatingExpandedDayCards = new Set();
  const coatingExpandedInspCards = new Set();
  let coatingSearchQuery = '';
  let coatingViewMode = (() => {
    try {
      const saved = localStorage.getItem(COATING_VIEW_KEY);
      return saved === 'weekly' ? 'weekly' : 'grid';
    } catch (e) {
      return 'grid';
    }
  })();
  let coatingProgressMode = (() => {
    try {
      return localStorage.getItem(COATING_PROG_MODE_KEY) === 'summary' ? 'summary' : 'stage';
    } catch (e) {
      return 'stage';
    }
  })();
  let coatingUnassignedOpen = (() => {
    try {
      const saved = localStorage.getItem(COATING_UNASSIGNED_OPEN_KEY);
      return saved === null ? true : saved === '1';
    } catch (e) {
      return true;
    }
  })();
  let coatingWeekAnchor = '';
  let coatingWeeklyFilter = 'ALL'; // 'ALL' | '감지기반' | '유도등반' | 'PBA' | 'COAT' | 'PENDING'
  let coatingKpiFilter = ''; // '' | 'overdue' | 'pba' | 'today'
  let _coatDbSyncTimer = null;
  let _coatSaveInFlight = null;
  let _coatSaveGen = 0;
  let _coatSavePending = false;
  let _coatBaseMap = new Map();

  function escHtml(v) {
    if (typeof escapeHtmlPlan === 'function') return escapeHtmlPlan(v);
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function isDoubleSideCoatingItem(name) {
    const s = String(name || '').trim();
    if (!s) return false;
    return /방수|정방|차방|BOT|TOP/i.test(s);
  }

  const SMT_MODEL_ALIAS_ENTRIES = [
    // 감지기반 (코팅)
    { keys: ['정온식방수', '일반정온식방수형', '일반정온식(방수형)'], model: '일반 정온식(방수형)', code: '905-A010S' },
    { keys: ['차동식방수', '일반차동식방수형', '일반차동식(방수형)'], model: '일반 차동식(방수형)', code: '905-A008S' },
    { keys: ['차동식', '일반차동식', '일반감지기차동식'], model: '일반감지기 차동식', code: '905-A007S' },
    { keys: ['정온식', '일반정온식', '일반감지기정온식'], model: '일반감지기 정온식', code: '905-A006S' },
    { keys: ['광전식', '일반광전식', '일반감지기광전식'], model: '일반감지기 광전식', code: '905-A005S' },
    { keys: ['an정방', 'an정온식방수', 'an정온식방수형', 'an정온식(방수형)'], model: 'AN정온식(방수형)', code: '905-A019S' },
    { keys: ['an정온식', 'an정온식(s/wx)'], model: 'AN정온식(S/W X)', code: '905-A017S' },
    { keys: ['an광전식', 'an광전식(s/wx)'], model: 'AN광전식(S/W X)', code: '905-A018S' },
    { keys: ['an정온식,x2', 'an정온식x2'], model: 'AN정온식, X2', code: '905-A004S' },
    { keys: ['an광전식,x2', 'an광전식x2'], model: 'AN광전식, X2', code: '905-A003S' },
    { keys: ['주소형차동식'], model: '주소형 차동식', code: '905-A015S' },
    { keys: ['주소형정온식'], model: '주소형 정온식', code: '905-A014S' },
    { keys: ['주소형광전식'], model: '주소형 광전식', code: '905-A016S' },
    { keys: ['isolator(base)', 'isolator', '아이솔레이터', 'dbi'], model: 'Isolator(Base)', code: '905-A009S' },
    // 유도등반 (수삽)
    { keys: ['피벽소', '유도등(피벽소)'], model: '유도등(피벽소)', code: '906-A026S' },
    { keys: ['피벽중', '유도등(피벽중)'], model: '유도등(피벽중)', code: '906-A023S' },
    { keys: ['피천중', '피천중단', '피천중-f', '유도등(피천중)', '유도등(피천중)-f'], model: '유도등(피천중)-F', code: '906-A040S' },
    { keys: ['피천소', '피천소단', '유도등(피천소)'], model: '유도등(피천소)', code: '906-A031S' },
    { keys: ['복벽소', '유도등(복벽소)'], model: '유도등(복벽소)', code: '906-A027S' },
    { keys: ['계벽소', '유도등(계벽소)'], model: '유도등(계벽소)', code: '906-A024S' },
    { keys: ['거벽중', '유도등(거벽중)'], model: '유도등(거벽중)', code: '906-A025S' },
    { keys: ['중형음성가로', '음성(벽부중형)-main', '음성(벽부중형)'], model: '음성(벽부중형)-Main', code: '906-A038S' },
    { keys: ['와이드유도등(main)', '와이드유도등main'], model: '와이드유도등(Main)', code: '906-A022S' },
    { keys: ['와이드음성', '와이드유도등(음성점멸)'], model: '와이드유도등(음성점멸)', code: '906-A030S' }
  ];

  const normSmtMatchKey = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '');

  function resolveSmtModelMatch(rawName) {
    const norm = normSmtMatchKey(rawName);
    if (!norm) return null;

    const smtModels = (window.SmtPlanModule && typeof window.SmtPlanModule.getModels === 'function')
      ? window.SmtPlanModule.getModels()
      : [];

    // 1) SMT 마스터 모델명 직접 일치
    const direct = smtModels.find(m => m && normSmtMatchKey(m.model) === norm);
    if (direct) return { model: direct.model, code: direct.code || '' };

    // 2) 약칭/별칭 테이블 매칭
    for (const entry of SMT_MODEL_ALIAS_ENTRIES) {
      if (entry.keys.includes(norm)) {
        const targetNorm = normSmtMatchKey(entry.model);
        const live = smtModels.find(m => m && normSmtMatchKey(m.model) === targetNorm);
        return {
          model: live ? live.model : entry.model,
          code: (live && live.code) ? live.code : entry.code
        };
      }
    }
    return null;
  }

  function parseNum(v) {
    if (v === '' || v === null || v === undefined) return 0;
    const n = Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  }

  function buildPbaLotBalanceMap() {
    const map = new Map();
    const smtLots = (window.SmtSubViewModule && typeof window.SmtSubViewModule.getLotItems === 'function')
      ? window.SmtSubViewModule.getLotItems()
      : [];
    const invItems = (window.SmtSubViewModule && typeof window.SmtSubViewModule.getInvItems === 'function')
      ? window.SmtSubViewModule.getInvItems()
      : [];
    const extractYm = (window.SmtSubViewModule && typeof window.SmtSubViewModule.extractLotYm === 'function')
      ? window.SmtSubViewModule.extractLotYm
      : (() => '');

    const lotsByAssy = new Map();
    smtLots.forEach(l => {
      if (!l) return;
      const code = String(l.assyCode || '').trim();
      const qty = parseNum(l.qty);
      if (!code || qty <= 0) return;
      if (!lotsByAssy.has(code)) lotsByAssy.set(code, []);
      lotsByAssy.get(code).push({
        id: String(l.id || ''),
        lotNo: String(l.lotNo || '-').trim(),
        prodDate: String(l.prodDate || '').trim(),
        ym: extractYm(l),
        qty
      });
    });

    const invNovEndByAssy = new Map();
    invItems.forEach(it => {
      const code = String(it && it.assyCode || '').trim();
      if (!code) return;
      let stock = parseNum(it.baseStock);
      for (let m = 1; m <= 11; m++) {
        const ym = `2026-${String(m).padStart(2, '0')}`;
        const lotSum = (lotsByAssy.get(code) || []).filter(l => l.ym === ym).reduce((a, b) => a + b.qty, 0);
        const prod = lotSum > 0 ? lotSum : parseNum((it.smtProd || {})[ym]);
        const ship = parseNum((it.ship || {})[ym]);
        stock += prod - ship;
      }
      invNovEndByAssy.set(code, stock);
    });

    const coatDoneAllByAssy = new Map();
    const coatDoneDecPlusByAssy = new Map();
    const coatDoneItemsByAssy = new Map();
    ((coatingData && coatingData.items) || []).forEach(c => {
      if (!c || !c.done) return;
      const matched = resolveSmtModelMatch(c.name);
      const code = String(c.assyCode || (matched && matched.code) || '').trim();
      if (!code) return;
      const q = parseNum(c.qty);
      if (q <= 0) return;
      coatDoneAllByAssy.set(code, (coatDoneAllByAssy.get(code) || 0) + q);
      const dt = String(c.topDate || c.botDate || c.insDate || c.date || '');
      if (!dt || dt >= '2026-12-01') {
        coatDoneDecPlusByAssy.set(code, (coatDoneDecPlusByAssy.get(code) || 0) + q);
      }
      if (!coatDoneItemsByAssy.has(code)) coatDoneItemsByAssy.set(code, []);
      coatDoneItemsByAssy.get(code).push({
        id: c.id,
        qty: q,
        dt: String(c.topDate || c.botDate || c.insDate || c.date || ''),
        name: String(c.name || '')
      });
    });

    const cutoffs = (coatingData && coatingData.pbaLotCutoffs) || {};
    lotsByAssy.forEach((lots, code) => {
      const totalCoatDone = coatDoneAllByAssy.get(code) || 0;
      const cutoff = cutoffs[code] || null;
      const cutoffIdx = cutoff ? lots.findIndex(l => l.id === cutoff.lotId) : -1;
      const computedLots = lots.map(l => ({ ...l, remain: 0 }));

      if (cutoff && cutoffIdx >= 0) {
        let toConsume = Math.max(0, totalCoatDone - parseNum(cutoff.baselineDoneQty));
        for (let i = cutoffIdx; i < computedLots.length; i++) {
          const l = computedLots[i];
          if (toConsume >= l.qty) {
            l.remain = 0;
            toConsume -= l.qty;
          } else {
            l.remain = l.qty - toConsume;
            toConsume = 0;
          }
        }
      } else {
        const decPlusSmt = lots.filter(l => !l.ym || l.ym >= '2026-12').reduce((a, b) => a + b.qty, 0);
        const decPlusDone = coatDoneDecPlusByAssy.get(code) || 0;
        let totalAvail = invNovEndByAssy.has(code)
          ? Math.max(0, invNovEndByAssy.get(code) + decPlusSmt - decPlusDone)
          : Math.max(0, lots.reduce((a, b) => a + b.qty, 0) - totalCoatDone);

        for (let i = computedLots.length - 1; i >= 0 && totalAvail > 0; i--) {
          const take = Math.min(computedLots[i].qty, totalAvail);
          computedLots[i].remain = take;
          totalAvail -= take;
        }
      }

      const activeLots = computedLots.filter(l => l.remain > 0);
      const totalRemain = activeLots.reduce((a, b) => a + b.remain, 0);

      // 각 완료 행별 당시(차감 전) 잔량 역산: 최신 완료 행부터 거꾸로 합산
      const rowRemainById = new Map();
      const doneList = (coatDoneItemsByAssy.get(code) || []).slice().sort((a, b) =>
        b.dt.localeCompare(a.dt) || b.name.localeCompare(a.name)
      );
      let runningRemain = totalRemain;
      if (cutoff && cutoffIdx >= 0) {
        let refundableLimit = Math.max(0, totalCoatDone - parseNum(cutoff.baselineDoneQty));
        doneList.forEach(d => {
          const addBack = Math.min(d.qty, refundableLimit);
          runningRemain += addBack;
          refundableLimit -= addBack;
          rowRemainById.set(d.id, runningRemain);
        });
      } else {
        doneList.forEach(d => {
          runningRemain += d.qty;
          rowRemainById.set(d.id, runningRemain);
        });
      }

      map.set(code, {
        code,
        totalRemain,
        rowRemainById,
        activeLots,
        recentLots: computedLots.slice(-15).reverse(),
        currentLot: activeLots[0] || null,
        cutoff: cutoffIdx >= 0 ? cutoff : null,
        totalCoatDone
      });
    });

    return map;
  }

  function syncCoatingBaseSnapshot(items) {
    const m = new Map();
    (Array.isArray(items) ? items : []).forEach(it => {
      if (it && it.id) {
        try { m.set(String(it.id), JSON.stringify(it)); } catch (e) { /* ignore */ }
      }
    });
    _coatBaseMap = m;
  }

  function mergeCoatingThreeWay(baseMap, localItems, remoteItems) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const localMap = new Map();
    (Array.isArray(localItems) ? localItems : []).forEach(it => {
      if (it && it.id) localMap.set(String(it.id), it);
    });
    const mergedMap = new Map();
    (Array.isArray(remoteItems) ? remoteItems : []).forEach(it => {
      if (it && it.id) mergedMap.set(String(it.id), it);
    });
    localMap.forEach((it, id) => {
      let lJson = '';
      try { lJson = JSON.stringify(it); } catch (e) { /* ignore */ }
      if (!bMap.has(id) || !lJson || lJson !== bMap.get(id)) {
        mergedMap.set(id, it);
      }
    });
    bMap.forEach((_, id) => {
      if (!localMap.has(id)) mergedMap.delete(id);
    });
    return Array.from(mergedMap.values());
  }

  function loadLocalCoatingData() {
    try {
      const raw = localStorage.getItem(COATING_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) {
          coatingData = {
            items: parsed.items,
            pbaLotCutoffs: (parsed.pbaLotCutoffs && typeof parsed.pbaLotCutoffs === 'object') ? parsed.pbaLotCutoffs : {}
          };
          return coatingData;
        }
      }
    } catch (e) { /* ignore */ }
    coatingData = { items: DEFAULT_COATING_ITEMS.map(x => ({ ...x })), pbaLotCutoffs: {} };
    return coatingData;
  }

  function saveLocalCoatingData() {
    if (!coatingData) return;
    try {
      localStorage.setItem(COATING_STORAGE_KEY, JSON.stringify(coatingData));
    } catch (e) { /* ignore */ }
  }

  async function saveCoatingToDb(silent = false) {
    if (typeof isGuestReadOnly === 'function' && isGuestReadOnly(!silent)) return false;
    _coatSaveGen += 1;
    if (!coatingData) loadLocalCoatingData();
    saveLocalCoatingData();

    if (_coatSaveInFlight) {
      _coatSavePending = true;
      if (silent) return _coatSaveInFlight;
      try { await _coatSaveInFlight; } catch (e) { /* ignore */ }
    }

    if (typeof isFirestoreActive !== 'undefined' && isFirestoreActive && typeof db !== 'undefined' && db) {
      const executeSave = async () => {
        const genAtStart = _coatSaveGen;
        const cleanLocal = JSON.parse(JSON.stringify(coatingData.items || []));
        const cleanCutoffs = JSON.parse(JSON.stringify(coatingData.pbaLotCutoffs || {}));
        const docRef = db.collection('pms_data').doc('coating_plan');
        let finalItems = cleanLocal;
        let finalCutoffs = cleanCutoffs;
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          const snapData = snap.exists ? (snap.data() || {}) : {};
          const rItems = Array.isArray(snapData.items) ? snapData.items : [];
          finalItems = mergeCoatingThreeWay(_coatBaseMap, cleanLocal, rItems);
          finalCutoffs = { ...(snapData.pbaLotCutoffs || {}), ...cleanCutoffs };
          tx.set(docRef, {
            items: finalItems,
            pbaLotCutoffs: finalCutoffs,
            updatedAt: Date.now(),
            updatedBy: (typeof state !== 'undefined' && state.currentUser) ? (state.currentUser.name || state.currentUser.username || '') : ''
          });
        });
        if (_coatSaveGen === genAtStart) {
          coatingData = { items: finalItems, pbaLotCutoffs: finalCutoffs };
          syncCoatingBaseSnapshot(finalItems);
          saveLocalCoatingData();
        } else {
          syncCoatingBaseSnapshot(cleanLocal);
        }
      };
      _coatSaveInFlight = (async () => {
        await executeSave();
        while (_coatSavePending) {
          _coatSavePending = false;
          await executeSave();
        }
      })();
      try {
        if (typeof window.setAppBusyCursor === 'function') window.setAppBusyCursor(true);
        await _coatSaveInFlight;
      } catch (e) {
        console.warn('코팅계획 DB 저장 오류:', e);
        if (!silent && typeof showToast === 'function') showToast('코팅계획 저장 중 오류가 발생했습니다.', 'error');
        return false;
      } finally {
        if (typeof window.setAppBusyCursor === 'function') window.setAppBusyCursor(false);
        _coatSaveInFlight = null;
      }
    } else {
      syncCoatingBaseSnapshot(coatingData.items);
    }

    if (typeof state !== 'undefined' && state.dirtyTabs instanceof Set && !_coatSavePending) {
      state.dirtyTabs.delete('tab-coating-plan');
      if (state.currentTab === 'tab-coating-plan' && typeof markAsDirty === 'function') {
        markAsDirty(false, 'tab-coating-plan');
      }
    }
    if (!silent && typeof showToast === 'function') {
      showToast('코팅계획이 저장되었습니다.');
    }
    if (typeof renderAttendanceModule === 'function' && typeof state !== 'undefined' && state.currentTab === 'tab-attendance' && state.calendarMode === 'issue') {
      renderAttendanceModule();
    }
    return true;
  }

  function scheduleSaveCoatingToDb() {
    _coatSaveGen += 1;
    saveLocalCoatingData();
    if (typeof state !== 'undefined' && state.currentTab === 'tab-coating-plan' && typeof markAsDirty === 'function') {
      markAsDirty(true, 'tab-coating-plan');
    }
    if (typeof isFirestoreActive !== 'undefined' && isFirestoreActive && typeof db !== 'undefined' && db) {
      if (typeof isGuestReadOnly === 'function' && isGuestReadOnly(false)) return;
      clearTimeout(_coatDbSyncTimer);
      _coatDbSyncTimer = setTimeout(() => {
        saveCoatingToDb(true);
      }, 600);
    }
  }

  function applyRemoteCoatingData(d) {
    if (!d || !Array.isArray(d.items)) return false;
    let nextJson = '', prevJson = '';
    try {
      nextJson = JSON.stringify({ items: d.items, pbaLotCutoffs: d.pbaLotCutoffs || {} });
      prevJson = JSON.stringify({ items: (coatingData && coatingData.items) || [], pbaLotCutoffs: (coatingData && coatingData.pbaLotCutoffs) || {} });
    } catch (e) { /* ignore */ }
    if (nextJson && nextJson === prevJson) {
      syncCoatingBaseSnapshot(d.items);
      return false;
    }
    coatingData = {
      items: d.items,
      pbaLotCutoffs: (d.pbaLotCutoffs && typeof d.pbaLotCutoffs === 'object') ? d.pbaLotCutoffs : {}
    };
    syncCoatingBaseSnapshot(d.items);
    saveLocalCoatingData();
    return true;
  }

  async function loadCoatingFromDb() {
    loadLocalCoatingData();
    syncCoatingBaseSnapshot(coatingData.items);
    if (typeof isFirestoreActive !== 'undefined' && isFirestoreActive && typeof db !== 'undefined' && db) {
      if (typeof window.setAppBusyCursor === 'function') window.setAppBusyCursor(true);
      try {
        const doc = await db.collection('pms_data').doc('coating_plan').get();
        if (doc.exists) {
          applyRemoteCoatingData(doc.data() || {});
        } else if (coatingData && coatingData.items.length > 0) {
          await saveCoatingToDb(true);
        }
      } catch (e) { /* ignore */ } finally {
        if (typeof window.setAppBusyCursor === 'function') window.setAppBusyCursor(false);
      }
    }
  }

  function isNonCoatingItemName(name) {
    return /비콘|외작|표시면|중계기|발신기|경종|동조기|시각동기|시각비동기|표시등|혼앤스트로브/.test(String(name || '').trim());
  }

  function getUnassignedIssueRequests(ymKey) {
    const reqs = (typeof state !== 'undefined' && Array.isArray(state.calIssueCustomItems)) ? state.calIssueCustomItems : [];
    const assignedReqIds = new Set((coatingData?.items || []).map(it => it.requestId).filter(Boolean));
    return reqs.filter(r => {
      if (!r || !r.id) return false;
      const line = String(r.lineName || r.line || '').trim();
      if (line !== '감지기반' && line !== '유도등반') return false;
      if (isNonCoatingItemName(r.name || r.label)) return false;
      const ds = String(r.dateStr || r.date || '').trim();
      if (ymKey && !ds.startsWith(ymKey)) return false;
      return !assignedReqIds.has(String(r.id));
    });
  }

  function normalizeCoatingItem(it) {
    if (!it || typeof it !== 'object') return it;
    const smtMatch = resolveSmtModelMatch(it.name);
    if (smtMatch && smtMatch.code) {
      it.assyCode = smtMatch.code;
    } else if (it.assyCode === undefined) {
      it.assyCode = '';
    }
    if (it.line === '유도등반') {
      it.sideMode = '단면';
      if (it.insDate === undefined) {
        it.insDate = it.botDate || it.date || it.pbaDate || '';
      }
      if (it.insDone === undefined) {
        it.insDone = !!(it.done || it.botDone || it.pbaDone);
      }
      it.done = !!it.insDone;
      if (it.reqDate === undefined) it.reqDate = '';
      if (it.pbaDate === undefined) it.pbaDate = '';
      if (it.botDate === undefined) it.botDate = '';
      if (it.topDate === undefined) it.topDate = '';
      return it;
    }
    if (it.sideMode !== '단면' && it.sideMode !== '양면') {
      const legacySide = String(it.side || '').toUpperCase();
      it.sideMode = (legacySide === 'BOT' || legacySide === 'TOP' || isDoubleSideCoatingItem(it.name)) ? '양면' : '단면';
    }
    const legacySide = String(it.side || '').toUpperCase();
    if (it.sideMode === '단면') {
      if (it.topDate === undefined) {
        it.topDate = legacySide === 'BOT' ? (it.date || '') : (it.botDate || it.date || '');
      } else if (!it.topDate && (it.botDate || it.date)) {
        it.topDate = it.botDate || it.date || '';
      }
      if (it.topDone === undefined) {
        it.topDone = !!(it.botDone || it.done);
      } else if (!it.topDone && (it.botDone || it.done)) {
        it.topDone = !!(it.botDone || it.done);
      }
      it.botDate = '';
      it.botDone = false;
    } else {
      if (it.botDate === undefined) {
        it.botDate = legacySide === 'TOP' ? '' : (it.date || '');
      }
      if (it.topDate === undefined) {
        it.topDate = it.date || '';
      }
      if (it.botDone === undefined) {
        it.botDone = legacySide === 'TOP' ? false : !!it.done;
      }
      if (it.topDone === undefined) {
        it.topDone = !!it.done;
      }
    }
    if (it.pbaDate === undefined) it.pbaDate = '';
    if (it.pbaDone === undefined) it.pbaDone = !!it.done;
    if (it.reqDate === undefined) it.reqDate = '';
    return it;
  }

  function syncRowCompletionState(it) {
    if (!it) return;
    if (it.line === '유도등반') {
      it.done = !!it.insDone;
      it.doneDate = it.done ? (it.doneDate || (typeof getTodayDateString === 'function' ? getTodayDateString() : '')) : '';
      return;
    }
    const isDouble = it.sideMode === '양면';
    const nextDone = isDouble
      ? (!!it.pbaDone && !!it.botDone && !!it.topDone)
      : (!!it.pbaDone && !!it.topDone);
    it.done = nextDone;
    it.doneDate = nextDone ? (it.doneDate || (typeof getTodayDateString === 'function' ? getTodayDateString() : '')) : '';
  }

  function assignRequestToCoating(reqObj, coatingDate) {
    if (!reqObj || !reqObj.id) return;
    if (!coatingData) loadLocalCoatingData();
    const reqDate = String(reqObj.dateStr || reqObj.date || '').trim();
    const reqLine = String(reqObj.lineName || reqObj.line || '감지기반').trim();
    const fallbackDate = coatingDate || reqDate || (typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-12-23');
    const pbaDate = reqLine === '유도등반' ? '' : (reqDate ? calcWorkdayOffsetDate(reqDate, -14) : '');
    const coatDate = reqDate ? calcWorkdayOffsetDate(reqDate, -7) : fallbackDate;
    const name = String(reqObj.name || reqObj.label || '').trim();
    const qty = parseNum(reqObj.qty) || 0;
    const isExit = reqLine === '유도등반';
    const isDouble = !isExit && isDoubleSideCoatingItem(name);
    const sideMode = isDouble ? '양면' : '단면';
    const ts = Date.now().toString(36);
    coatingData.items.push(normalizeCoatingItem({
      id: `coat_${ts}`,
      date: coatDate,
      reqDate,
      pbaDate,
      pbaDone: false,
      botDate: (!isExit && isDouble) ? coatDate : '',
      botDone: false,
      topDate: isExit ? '' : coatDate,
      topDone: false,
      insDate: isExit ? coatDate : '',
      insDone: false,
      sideMode,
      line: reqLine,
      name,
      qty,
      inspectDate: formatInspectYmd(reqObj.inspectDate || '', reqDate || fallbackDate),
      lotNo: reqObj.lotNo || '',
      done: false,
      doneDate: '',
      note: reqObj.note || '',
      requestId: String(reqObj.id)
    }));
    scheduleSaveCoatingToDb();
    renderCoatingPlanModule();
    if (typeof showToast === 'function') showToast(`${isExit ? '수삽' : '코팅'}계획에 등록되었습니다.`);
  }

  function getTodayDateStr() {
    if (typeof getTodayDateString === 'function') {
      const s = getTodayDateString();
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(s || ''))) return s;
    }
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function addDaysStr(dateStr, delta) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + delta);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  }

  function getWeekInfo(anchorStr) {
    const base = /^\d{4}-\d{2}-\d{2}$/.test(String(anchorStr || '')) ? anchorStr : getTodayDateStr();
    const [y, m, d] = base.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dow = dt.getDay(); // 0=Sun..6=Sat
    const diffToMon = dow === 0 ? -6 : (1 - dow);
    const mon = addDaysStr(base, diffToMon);
    const days = [];
    for (let i = 0; i < 6; i++) {
      days.push(addDaysStr(mon, i)); // Mon..Sat
    }
    const sun = addDaysStr(mon, 6);
    // ISO week number
    const [my, mm, md] = mon.split('-').map(Number);
    const tmp = new Date(Date.UTC(my, mm - 1, md));
    tmp.setUTCDate(tmp.getUTCDate() + 4 - (tmp.getUTCDay() || 7));
    const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((tmp - yearStart) / 86400000) + 1) / 7);
    return {
      mon,
      fri: days[4],
      sat: days[5],
      sun,
      days,
      weekNo
    };
  }

  function formatMmDdKor(dateStr) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return String(dateStr || '');
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const names = ['일', '월', '화', '수', '목', '금', '토'];
    return `${m}/${d} (${names[dt.getDay()]})`;
  }

  function formatInspectYmd(val, refDate) {
    const s = String(val || '').trim();
    if (!s) return '';
    const mFull = s.match(/^(\d{2,4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (mFull) {
      const yy = mFull[1].length === 2 ? `20${mFull[1]}` : mFull[1];
      return `${yy}-${String(Number(mFull[2])).padStart(2, '0')}-${String(Number(mFull[3])).padStart(2, '0')}`;
    }
    const mShort = s.match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (mShort) {
      const mo = Number(mShort[1]);
      const da = Number(mShort[2]);
      let ry = coatingYear;
      let rm = coatingMonth;
      const refMatch = String(refDate || '').match(/^(\d{4})-(\d{2})/);
      if (refMatch) {
        ry = Number(refMatch[1]);
        rm = Number(refMatch[2]);
      }
      let yr = ry;
      if (rm >= 10 && mo <= 3) yr = ry + 1;
      else if (rm <= 3 && mo >= 10) yr = ry - 1;
      return `${yr}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
    }
    return s;
  }

  function parseInspectSortKey(inspectStr, refYear) {
    const s = String(inspectStr || '').trim();
    if (!s) return '9999-99-99';
    const mFull = s.match(/^(\d{2,4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (mFull) {
      const yy = mFull[1].length === 2 ? `20${mFull[1]}` : mFull[1];
      return `${yy}-${String(Number(mFull[2])).padStart(2, '0')}-${String(Number(mFull[3])).padStart(2, '0')}`;
    }
    const mShort = s.match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (mShort) {
      const mo = Number(mShort[1]);
      const da = Number(mShort[2]);
      let yr = refYear;
      if (coatingMonth >= 10 && mo <= 3) yr = refYear + 1;
      else if (coatingMonth <= 3 && mo >= 10) yr = refYear - 1;
      return `${yr}-${String(mo).padStart(2, '0')}-${String(da).padStart(2, '0')}`;
    }
    return `9998-${s}`;
  }

  function collectStageTasks(items) {
    const tasks = [];
    (items || []).forEach(it => {
      if (!it) return;
      if (it.line === '유도등반') {
        if (it.insDate) {
          tasks.push({
            item: it,
            id: it.id,
            stage: 'ins',
            stageLabel: 'PBA수삽',
            date: it.insDate,
            done: !!it.insDone,
            line: '유도등반',
            name: it.name || '',
            qty: parseNum(it.qty),
            inspectDate: it.inspectDate || '',
            note: it.note || ''
          });
        }
        if (it.reqDate) {
          tasks.push({
            item: it,
            id: it.id,
            stage: 'req',
            stageLabel: '불출',
            date: it.reqDate,
            done: !!it.done,
            line: '유도등반',
            name: it.name || '',
            qty: parseNum(it.qty),
            inspectDate: it.inspectDate || '',
            note: it.note || ''
          });
        }
        return;
      }
      const isDouble = it.sideMode === '양면';
      if (it.pbaDate) {
        tasks.push({
          item: it,
          id: it.id,
          stage: 'pba',
          stageLabel: 'PBA입고',
          date: it.pbaDate,
          done: !!it.pbaDone,
          line: it.line || '감지기반',
          name: it.name || '',
          qty: parseNum(it.qty),
          inspectDate: it.inspectDate || '',
          note: it.note || ''
        });
      }
      if (isDouble && it.botDate) {
        tasks.push({
          item: it,
          id: it.id,
          stage: 'bot',
          stageLabel: 'BOT',
          date: it.botDate,
          done: !!it.botDone,
          line: it.line || '감지기반',
          name: it.name || '',
          qty: parseNum(it.qty),
          inspectDate: it.inspectDate || '',
          note: it.note || ''
        });
      }
      if (it.topDate) {
        tasks.push({
          item: it,
          id: it.id,
          stage: 'top',
          stageLabel: isDouble ? 'TOP' : '단면',
          date: it.topDate,
          done: !!it.topDone,
          line: it.line || '감지기반',
          name: it.name || '',
          qty: parseNum(it.qty),
          inspectDate: it.inspectDate || '',
          note: it.note || ''
        });
      }
      if (it.reqDate) {
        tasks.push({
          item: it,
          id: it.id,
          stage: 'req',
          stageLabel: '불출',
          date: it.reqDate,
          done: !!it.done,
          line: it.line || '감지기반',
          name: it.name || '',
          qty: parseNum(it.qty),
          inspectDate: it.inspectDate || '',
          note: it.note || ''
        });
      }
    });
    return tasks;
  }

  function renderCoatingDashboard(allItems, ymKey, unassigned) {
    const dashWrap = document.getElementById('coating-dashboard');
    if (!dashWrap) return;

    const isExitMode = coatingLineMode === '유도등반';
    const lineItems = (allItems || []).filter(it => (it.line || '감지기반') === coatingLineMode);
    const todayStr = getTodayDateStr();
    const curWeek = getWeekInfo(todayStr);
    const allTasks = collectStageTasks(lineItems);

    // 1) 진행률 (감지기반=BOT/TOP 코팅, 유도등반=PBA수삽)
    const coatTasks = isExitMode
      ? allTasks.filter(t => t.stage === 'ins')
      : allTasks.filter(t => t.stage === 'bot' || t.stage === 'top');
    const weekCoatTasks = coatTasks.filter(t => t.date >= curWeek.mon && t.date <= curWeek.sun);
    const weekCoatDone = weekCoatTasks.filter(t => t.done).length;
    const weekCoatPct = weekCoatTasks.length ? Math.round((weekCoatDone / weekCoatTasks.length) * 100) : 0;

    const monthCoatTasks = coatTasks.filter(t => String(t.date || '').startsWith(ymKey));
    const monthCoatDone = monthCoatTasks.filter(t => t.done).length;
    const monthCoatPct = monthCoatTasks.length ? Math.round((monthCoatDone / monthCoatTasks.length) * 100) : 0;

    // 2) 오늘 남은 일
    const todayWorkTasks = allTasks.filter(t => t.date === todayStr && t.stage !== 'req');
    const todayRemainTasks = todayWorkTasks.filter(t => !t.done);
    const todayRemainQty = todayRemainTasks.reduce((s, t) => s + t.qty, 0);

    // 3) 이번 주 PBA 입고 (감지기반) / 이번 주 수삽 (유도등반)
    const weekPbaTasks = isExitMode
      ? weekCoatTasks
      : allTasks.filter(t => t.stage === 'pba' && t.date >= curWeek.mon && t.date <= curWeek.sun);
    const weekPbaDone = weekPbaTasks.filter(t => t.done).length;
    const weekPbaPct = weekPbaTasks.length ? Math.round((weekPbaDone / weekPbaTasks.length) * 100) : 0;
    const weekPbaQty = weekPbaTasks.reduce((s, t) => s + t.qty, 0);

    // 4) 다음 불출 / 검정 기한
    const pendingItems = lineItems.filter(it => !it.done);
    const upcomingReqItems = pendingItems
      .filter(it => it.reqDate && it.reqDate >= todayStr)
      .sort((a, b) => String(a.reqDate).localeCompare(String(b.reqDate)));
    let nextDeadlineText = '-';
    let nextDeadlineSub = '예정된 불출/검정 없음';
    if (upcomingReqItems.length > 0) {
      const nearestDate = upcomingReqItems[0].reqDate;
      const sameDateQty = upcomingReqItems.filter(it => it.reqDate === nearestDate).reduce((s, it) => s + parseNum(it.qty), 0);
      nextDeadlineText = formatMmDdKor(nearestDate);
      nextDeadlineSub = `불출 대기 수량 ${sameDateQty.toLocaleString()}개`;
    } else {
      const inspPending = pendingItems
        .filter(it => it.inspectDate)
        .sort((a, b) => parseInspectSortKey(a.inspectDate, coatingYear).localeCompare(parseInspectSortKey(b.inspectDate, coatingYear)));
      if (inspPending.length > 0) {
        const nearestInsp = inspPending[0].inspectDate;
        const sameInspQty = inspPending.filter(it => it.inspectDate === nearestInsp).reduce((s, it) => s + parseNum(it.qty), 0);
        nextDeadlineText = `검정 ${nearestInsp}`;
        nextDeadlineSub = `남은 수량 ${sameInspQty.toLocaleString()}개`;
      }
    }

    // 5) 확인 필요 (지연 공정 + 미배정 자재요청)
    const overdueTasks = allTasks.filter(t => t.stage !== 'req' && !t.done && t.date && t.date < todayStr);
    const overdueCount = overdueTasks.length;
    const unassignedCount = Array.isArray(unassigned) ? unassigned.length : 0;

    // 6) 다가오는 불출 (7일 이내)
    const sevenDaysLater = addDaysStr(todayStr, 7);
    const nearReqItems = pendingItems
      .filter(it => it.reqDate && it.reqDate >= todayStr && it.reqDate <= sevenDaysLater)
      .sort((a, b) => String(a.reqDate).localeCompare(String(b.reqDate)));

    // 7) 다음 검정 코팅 진행률
    const inspGroups = new Map();
    lineItems.forEach(it => {
      const rawInsp = String(it.inspectDate || '').trim();
      if (!rawInsp) return;
      const key = formatInspectYmd(rawInsp, it.reqDate || it.insDate || it.topDate || it.botDate || it.pbaDate || it.date) || rawInsp;
      if (!inspGroups.has(key)) inspGroups.set(key, []);
      inspGroups.get(key).push(it);
    });
    const sortedInspKeys = Array.from(inspGroups.keys()).sort((a, b) =>
      parseInspectSortKey(a, coatingYear).localeCompare(parseInspectSortKey(b, coatingYear))
    );
    const activeInspKey = sortedInspKeys.find(k => inspGroups.get(k).some(it => !it.done)) || sortedInspKeys[sortedInspKeys.length - 1] || '';
    let inspBlockHtml = '<div class="coat-detail-empty">검정일 일정이 없습니다.</div>';
    if (activeInspKey) {
      const groupItems = inspGroups.get(activeInspKey) || [];
      const groupTotalQty = groupItems.reduce((s, it) => s + parseNum(it.qty), 0);
      const groupDoneQty = groupItems.filter(it => {
        const isDbl = it.sideMode === '양면';
        return !!it.topDone && (!isDbl || !!it.botDone);
      }).reduce((s, it) => s + parseNum(it.qty), 0);
      const groupPct = groupTotalQty > 0 ? Math.round((groupDoneQty / groupTotalQty) * 100) : 0;

      // 품목별 집계
      const byName = new Map();
      groupItems.forEach(it => {
        const nm = String(it.name || '기타').trim();
        if (!byName.has(nm)) byName.set(nm, { total: 0, done: 0 });
        const entry = byName.get(nm);
        const q = parseNum(it.qty);
        entry.total += q;
        const isDbl = it.sideMode === '양면';
        if (it.topDone && (!isDbl || it.botDone)) entry.done += q;
      });
      const itemBarsHtml = Array.from(byName.entries()).slice(0, 4).map(([nm, stat]) => {
        const p = stat.total > 0 ? Math.round((stat.done / stat.total) * 100) : 0;
        const doneMark = stat.done >= stat.total && stat.total > 0 ? ' ✓' : '';
        return `
          <div class="coat-insp-row">
            <span class="coat-insp-item-name" title="${escHtml(nm)}">${escHtml(nm)}${doneMark}</span>
            <div class="coat-prog-track is-thin"><div class="coat-prog-fill is-green" style="width:${p}%;"></div></div>
            <span class="coat-insp-item-qty">${stat.done.toLocaleString()}/${stat.total.toLocaleString()}</span>
          </div>
        `;
      }).join('');

      const activeIdx = sortedInspKeys.indexOf(activeInspKey);
      const nextInspKey = activeIdx >= 0 && activeIdx + 1 < sortedInspKeys.length ? sortedInspKeys[activeIdx + 1] : '';
      let nextInspHtml = '';
      if (nextInspKey) {
        const nextRemain = (inspGroups.get(nextInspKey) || []).filter(it => !it.done).reduce((s, it) => s + parseNum(it.qty), 0);
        if (nextRemain > 0) {
          nextInspHtml = `<div class="coat-insp-next">다음: ${escHtml(nextInspKey)} 남은 ${nextRemain.toLocaleString()}개</div>`;
        }
      }

      inspBlockHtml = `
        <div class="coat-insp-summary">
          <span class="coat-insp-pct">${groupPct}%</span>
          <span class="coat-insp-meta">검정 ${escHtml(activeInspKey)} · ${groupDoneQty.toLocaleString()} / ${groupTotalQty.toLocaleString()}</span>
        </div>
        <div style="display:flex; flex-direction:column; gap:4px;">${itemBarsHtml}</div>
        ${nextInspHtml}
      `;
    }

    const todayListHtml = todayWorkTasks.length > 0
      ? todayWorkTasks.map(t => {
          const stageCls = t.stage === 'pba' ? 'is-pba' : (t.stage === 'top' ? 'is-top' : 'is-bot');
          return `
            <div class="coat-today-item ${t.done ? 'is-done' : ''}">
              <div class="coat-today-left">
                <label>
                  <input type="checkbox" class="coat-dash-task-chk" data-coat-id="${escHtml(t.id)}" data-side="${escHtml(t.stage)}" ${t.done ? 'checked' : ''}>
                  <span class="coat-stage-pill ${stageCls}">${escHtml(t.stageLabel)}</span>
                  <span class="coat-today-name">${escHtml(t.name)} ${t.qty.toLocaleString()}개</span>
                </label>
              </div>
              <span style="font-size:10.5px; color:#64748b; white-space:nowrap;">${escHtml(t.line)}</span>
            </div>
          `;
        }).join('')
      : '<div class="coat-detail-empty">오늘 예정된 코팅/입고 작업이 없습니다.</div>';

    const nearReqHtml = nearReqItems.length > 0
      ? nearReqItems.slice(0, 4).map(it => `
          <div class="coat-today-item">
            <div class="coat-today-left">
              <span class="coat-stage-pill is-req">${escHtml(formatMmDdKor(it.reqDate))}</span>
              <span class="coat-today-name">${escHtml(it.name)} ${parseNum(it.qty).toLocaleString()}개</span>
            </div>
            <span style="font-size:10.5px; color:#64748b; white-space:nowrap;">${escHtml(it.line || '')}</span>
          </div>
        `).join('')
      : '<div class="coat-detail-empty">7일 안에 남은 불출이 없어요.</div>';

    dashWrap.style.display = '';

    const weekCoatTotalQty = weekCoatTasks.reduce((s, t) => s + t.qty, 0);
    const weekCoatDoneQty = weekCoatTasks.filter(t => t.done).reduce((s, t) => s + t.qty, 0);
    const monthCoatTotalQty = monthCoatTasks.reduce((s, t) => s + t.qty, 0);
    const monthCoatDoneQty = monthCoatTasks.filter(t => t.done).reduce((s, t) => s + t.qty, 0);

    // 전체 건수 중 완료 건수 모드용 (해당 월 전체 품목 행 기준)
    const monthRows = lineItems.filter(it => {
      const inspFull = formatInspectYmd(it.inspectDate, it.reqDate || it.insDate || it.topDate || it.botDate || it.pbaDate || it.date);
      if (/^\d{4}-\d{2}/.test(inspFull)) return inspFull.startsWith(ymKey);
      return [it.insDate, it.botDate, it.topDate, it.pbaDate, it.reqDate, it.date].some(d => String(d || '').startsWith(ymKey));
    });
    const monthRowDone = monthRows.filter(it => !!it.done).length;
    const monthRowPct = monthRows.length ? Math.round((monthRowDone / monthRows.length) * 100) : 0;
    const monthRowTotalQty = monthRows.reduce((s, it) => s + parseNum(it.qty), 0);
    const monthRowDoneQty = monthRows.filter(it => !!it.done).reduce((s, it) => s + parseNum(it.qty), 0);
    const monthRowQtyPct = monthRowTotalQty > 0 ? Math.round((monthRowDoneQty / monthRowTotalQty) * 100) : 0;

    const isSummaryMode = coatingProgressMode === 'summary';
    const card1Html = isSummaryMode
      ? `
        <div class="ls-kpi-progress-card coat-dual-prog-card is-inverted" id="btn-coat-prog-mode" title="클릭 시 주간/월간 공정 진행률 모드로 전환합니다">
          <div class="ls-kpi-progress-top">
            <span class="ls-kpi-label">${coatingMonth}월 전체 완료</span>
            <span class="coat-dual-pct">건 <b>${monthRowPct}%</b> · 수량 <b>${monthRowQtyPct}%</b></span>
          </div>
          <div class="coat-dual-bar-row">
            <span class="coat-dual-bar-lbl">건수</span>
            <div class="ls-kpi-bar-track coat-dual-track"><div class="ls-kpi-bar-fill" style="width:${monthRowPct}%;"></div></div>
            <span class="coat-dual-bar-cnt">${monthRowDone}/${monthRows.length}건</span>
          </div>
          <div class="coat-dual-bar-row">
            <span class="coat-dual-bar-lbl">수량</span>
            <div class="ls-kpi-bar-track coat-dual-track"><div class="ls-kpi-bar-fill is-month" style="width:${monthRowQtyPct}%;"></div></div>
            <span class="coat-dual-bar-cnt">${monthRowDoneQty.toLocaleString()}/${monthRowTotalQty.toLocaleString()}</span>
          </div>
        </div>
      `
      : `
        <div class="ls-kpi-progress-card coat-dual-prog-card" id="btn-coat-prog-mode" title="클릭 시 ${coatingMonth}월 전체 건수·수량 완료 모드로 전환합니다 (주간 수량: ${weekCoatDoneQty.toLocaleString()} / ${weekCoatTotalQty.toLocaleString()} EA)">
          <div class="ls-kpi-progress-top">
            <span class="ls-kpi-label">${isExitMode ? '수삽 진행률' : '코팅 진행률'}</span>
            <span class="coat-dual-pct">주 <b>${weekCoatPct}%</b> · 월 <b>${monthCoatPct}%</b></span>
          </div>
          <div class="coat-dual-bar-row">
            <span class="coat-dual-bar-lbl">주간</span>
            <div class="ls-kpi-bar-track coat-dual-track"><div class="ls-kpi-bar-fill" style="width:${weekCoatPct}%;"></div></div>
            <span class="coat-dual-bar-cnt">${weekCoatDone}/${weekCoatTasks.length}</span>
          </div>
          <div class="coat-dual-bar-row">
            <span class="coat-dual-bar-lbl">${coatingMonth}월</span>
            <div class="ls-kpi-bar-track coat-dual-track"><div class="ls-kpi-bar-fill is-month" style="width:${monthCoatPct}%;"></div></div>
            <span class="coat-dual-bar-cnt">${monthCoatDone}/${monthCoatTasks.length}</span>
          </div>
        </div>
      `;

    // 다음 불출 요약 (5번 카드)
    let nextReqVal = '-';
    let nextReqSub = '7일 내 불출 없음';
    if (upcomingReqItems.length > 0) {
      const nearestReq = upcomingReqItems[0].reqDate;
      const sameReqQty = upcomingReqItems.filter(it => it.reqDate === nearestReq).reduce((s, it) => s + parseNum(it.qty), 0);
      nextReqVal = formatMmDdKor(nearestReq);
      nextReqSub = `대기 ${sameReqQty.toLocaleString()}개 · 7일 내 ${nearReqItems.length}건`;
    }

    // 다음 검정 코팅/수삽 요약 (6번 카드)
    let nextInspVal = '-';
    let nextInspSub = '예정 검정 없음';
    if (activeInspKey) {
      const gItems = inspGroups.get(activeInspKey) || [];
      const gTot = gItems.reduce((s, it) => s + parseNum(it.qty), 0);
      const gDone = gItems.filter(it => {
        if (it.line === '유도등반') return !!it.insDone;
        const isDbl = it.sideMode === '양면';
        return !!it.topDone && (!isDbl || !!it.botDone);
      }).reduce((s, it) => s + parseNum(it.qty), 0);
      const gPct = gTot > 0 ? Math.round((gDone / gTot) * 100) : 0;
      nextInspVal = `${gPct}%`;
      nextInspSub = `${formatInspectYmd(activeInspKey, `${coatingYear}-${String(coatingMonth).padStart(2, '0')}-01`)} · ${gDone.toLocaleString()}/${gTot.toLocaleString()}`;
    }

    const todaySummarySub = todayRemainTasks.length > 0
      ? `${todayRemainTasks[0].name} 등 ${todayRemainQty.toLocaleString()}개`
      : (todayWorkTasks.length > 0 ? `오늘 ${todayWorkTasks.length}건 모두 완료` : '오늘 예정 작업 없음');

    dashWrap.innerHTML = `
      <div class="coat-ls-kpi-bar">
        ${card1Html}

        <div class="ls-kpi-card ${coatingKpiFilter === 'today' ? 'active' : ''}" data-kpi-filter="today" title="클릭 시 오늘 작업만 필터링합니다">
          <div class="ls-kpi-label">오늘 할 일</div>
          <div class="ls-kpi-val ${todayRemainTasks.length > 0 ? 'is-remain' : 'is-match'}">${todayRemainTasks.length}건</div>
          <div class="ls-kpi-sub">${escHtml(todaySummarySub)}</div>
        </div>

        <div class="ls-kpi-card ${coatingKpiFilter === 'pba' ? 'active' : ''}" data-kpi-filter="pba" title="${isExitMode ? '클릭 시 이번 주 수삽 항목만 필터링합니다' : '클릭 시 이번 주 PBA 입고 항목만 필터링합니다'}">
          <div class="ls-kpi-label">${isExitMode ? '이번 주 PBA 수삽' : '이번 주 PBA 입고'}</div>
          <div class="ls-kpi-val is-remain">${weekPbaDone}/${weekPbaTasks.length}건</div>
          <div class="ls-kpi-sub">${isExitMode ? '수삽 예정' : '입고 예정'} ${weekPbaQty.toLocaleString()}개</div>
        </div>

        <div class="ls-kpi-card ${coatingKpiFilter === 'overdue' ? 'active' : ''}" data-kpi-filter="overdue" title="클릭 시 지연된 미완료 항목만 필터링합니다">
          <div class="ls-kpi-label">확인 필요</div>
          <div class="ls-kpi-val ${overdueCount > 0 ? 'is-danger' : 'is-match'}">${overdueCount}건</div>
          <div class="ls-kpi-sub">지연 ${overdueCount} · 미배정 ${unassignedCount}건</div>
        </div>

        <div class="ls-kpi-card" id="btn-coat-go-weekly" title="클릭 시 주간 보드로 이동합니다">
          <div class="ls-kpi-label">다음 불출</div>
          <div class="ls-kpi-val is-noprod" style="font-size:16px;">${escHtml(nextReqVal)}</div>
          <div class="ls-kpi-sub">${escHtml(nextReqSub)}</div>
        </div>

        <div class="ls-kpi-card" id="btn-coat-go-weekly-insp" title="클릭 시 주간 보드의 검정일별 진행 현황으로 이동합니다">
          <div class="ls-kpi-label">${isExitMode ? '다음 검정 수삽' : '다음 검정 코팅'}</div>
          <div class="ls-kpi-val is-match">${escHtml(nextInspVal)}</div>
          <div class="ls-kpi-sub">${escHtml(nextInspSub)}</div>
        </div>
      </div>
    `;
  }

  function renderCoatingWeeklyView(allItems) {
    const weeklyWrap = document.getElementById('coating-weekly-wrap');
    if (!weeklyWrap) return;
    const prevWeeklyScroll = weeklyWrap.scrollTop;

    const todayStr = getTodayDateStr();
    if (!coatingWeekAnchor) coatingWeekAnchor = todayStr;
    const wk = getWeekInfo(coatingWeekAnchor);
    const curWk = getWeekInfo(todayStr);
    const isCurrentWeek = wk.mon === curWk.mon;

    const isExitMode = coatingLineMode === '유도등반';
    const q = coatingSearchQuery.trim().toLowerCase();
    const filteredItems = (allItems || []).filter(it => {
      if (!it || (it.line || '감지기반') !== coatingLineMode) return false;
      if (coatingHideDone && it.done) return false;
      if (q && !`${it.line || ''} ${it.name || ''} ${it.sideMode || ''} ${it.note || ''} ${it.inspectDate || ''} ${it.lotNo || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });

    const allTasks = collectStageTasks(filteredItems).filter(t => {
      if (coatingKpiFilter === 'overdue' && !(t.stage !== 'req' && !t.done && t.date && t.date < todayStr)) return false;
      if (coatingKpiFilter === 'today' && !(t.stage !== 'req' && t.date === todayStr)) return false;
      if (coatingKpiFilter === 'pba') {
        const matchStage = isExitMode ? (t.stage === 'ins') : (t.stage === 'pba');
        if (!(matchStage && t.date >= curWk.mon && t.date <= curWk.sun)) return false;
      }
      if (coatingWeeklyFilter === 'PBA') return isExitMode ? t.stage === 'ins' : t.stage === 'pba';
      if (coatingWeeklyFilter === 'COAT') return t.stage === 'bot' || t.stage === 'top';
      if (coatingWeeklyFilter === 'REQ') return t.stage === 'req';
      if (coatingWeeklyFilter === 'PENDING') return !t.done;
      return true;
    });

    const satHasTasks = allTasks.some(t => t.date === wk.sat);
    const visibleDays = satHasTasks ? wk.days : wk.days.slice(0, 5);
    const rangeEndStr = visibleDays[visibleDays.length - 1];
    const rangeLabel = `${wk.mon.slice(5).replace('-', '/')} ~ ${rangeEndStr.slice(5).replace('-', '/')} (${isCurrentWeek ? '이번 주' : `W${wk.weekNo}`})`;

    const pills = isExitMode
      ? [
          { key: 'ALL', label: '전체' },
          { key: 'PBA', label: 'PBA 수삽' },
          { key: 'REQ', label: '불출 예정' },
          { key: 'PENDING', label: '남은 일만' }
        ]
      : [
          { key: 'ALL', label: '전체' },
          { key: 'PBA', label: 'PBA 입고' },
          { key: 'COAT', label: '코팅(BOT/TOP)' },
          { key: 'REQ', label: '불출 예정' },
          { key: 'PENDING', label: '남은 일만' }
        ];

    const dayCardsHtml = visibleDays.map(ds => {
      const isToday = ds === todayStr;
      const dayTasks = allTasks.filter(t => t.date === ds);
      const dayStatus = typeof window.getAttendanceDayStatus === 'function' ? window.getAttendanceDayStatus(ds) : null;
      const isOff = !!(dayStatus && dayStatus.isOffDay);
      const offTitle = dayStatus && (dayStatus.holidayName || dayStatus.reason || (isOff ? '휴무일' : ''));

      const doneCnt = dayTasks.filter(t => t.done).length;
      const dayQtySum = dayTasks.filter(t => t.stage !== 'req').reduce((s, t) => s + t.qty, 0);
      const cntLabel = dayTasks.length > 0 ? `${doneCnt}/${dayTasks.length}건` : '';

      const groups = isExitMode
        ? [
            { title: 'PBA 수삽', dot: '#10b981', items: dayTasks.filter(t => t.stage === 'ins') },
            { title: '불출 예정', dot: '#ea580c', items: dayTasks.filter(t => t.stage === 'req') }
          ].filter(g => g.items.length > 0)
        : [
            { title: 'PBA 입고', dot: '#0284c7', items: dayTasks.filter(t => t.stage === 'pba') },
            { title: '감지기반 코팅', dot: '#7c3aed', items: dayTasks.filter(t => t.stage === 'bot' || t.stage === 'top') },
            { title: '불출 예정', dot: '#ea580c', items: dayTasks.filter(t => t.stage === 'req') }
          ].filter(g => g.items.length > 0);

      const groupsHtml = groups.map(g => `
        <div class="coat-day-group">
          <div class="coat-day-group-title">
            <span class="coat-legend-dot" style="background:${g.dot};"></span>
            <span>${escHtml(g.title)}</span>
          </div>
          ${g.items.map(t => {
            const isReq = t.stage === 'req';
            const canDrag = !isReq && !t.done;
            const stageTag = (t.stage === 'bot' || t.stage === 'top') ? `[${t.stageLabel}] ` : '';
            const stageCls = `is-stage-${t.stage}`;
            return `
              <div class="coat-task-row ${stageCls} ${t.done ? 'is-done' : ''}" ${canDrag ? `draggable="true" data-coat-id="${escHtml(t.id)}" data-side="${escHtml(t.stage)}"` : ''}>
                ${isReq
                  ? '<span style="font-size:11px; color:#ea580c; font-weight:700; margin-top:1px;">•</span>'
                  : `<input type="checkbox" class="coat-task-chk coat-week-task-chk" data-coat-id="${escHtml(t.id)}" data-side="${escHtml(t.stage)}" ${t.done ? 'checked' : ''}>`
                }
                <div class="coat-task-body">
                  <div class="coat-task-title">${escHtml(stageTag)}${escHtml(t.name)} ${t.qty.toLocaleString()}개${t.done ? ' ✓' : ''}</div>
                  <div class="coat-task-meta">
                    ${t.inspectDate ? `<span>검정 ${escHtml(t.inspectDate)}</span>` : ''}
                    ${t.note ? `<span>· ${escHtml(t.note)}</span>` : ''}
                    ${canDrag
                      ? `<button type="button" class="coat-task-edit-btn coat-week-date-btn" data-coat-id="${escHtml(t.id)}" data-field="${t.stage === 'ins' ? 'insDate' : (t.stage === 'pba' ? 'pbaDate' : (t.stage === 'top' ? 'topDate' : 'botDate'))}" data-full-date="${escHtml(ds)}">수정</button>`
                      : ''
                    }
                  </div>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `).join('');

      const isDayExpanded = coatingExpandedDayCards.has(ds);
      const needsDayMore = dayTasks.length > 4;
      return `
        <div class="coat-day-card ${isToday ? 'is-today' : ''} ${isOff ? 'is-offday' : ''} ${isDayExpanded ? 'is-card-expanded' : ''}" data-day="${escHtml(ds)}">
          <div class="coat-day-head">
            <div class="coat-day-head-row">
              <span class="coat-day-date">${escHtml(formatMmDdKor(ds))}${isToday ? ' 오늘' : ''}</span>
              <span class="coat-day-cnt">${escHtml(cntLabel)}</span>
            </div>
            ${dayQtySum > 0 ? `<div class="coat-day-qty-sum">총 ${dayQtySum.toLocaleString()} EA</div>` : ''}
          </div>
          ${offTitle ? `<div class="coat-day-off-label">${escHtml(offTitle)}</div>` : ''}
          <div class="coat-day-body-scroll ${isDayExpanded ? 'is-expanded' : ''}">
            ${groupsHtml || '<div class="coat-day-empty">일정 없음</div>'}
          </div>
          ${needsDayMore ? `<button type="button" class="coat-card-more-btn" data-more-kind="day" data-more-key="${escHtml(ds)}">${isDayExpanded ? '접기 ▴' : `+ 더보기 (${dayTasks.length}건)`}</button>` : ''}
        </div>
      `;
    }).join('');

    weeklyWrap.innerHTML = `
      <div class="coat-weekly-top">
        <div class="coat-weekly-top-left">
          <div class="coat-weekly-title">
            <span class="coat-legend-dot" style="background:var(--primary, #2563eb); width:8px; height:8px;"></span>
            <span>${isExitMode ? '요일별 수삽 보드' : '요일별 코팅 보드'}</span>
          </div>
          <div class="coat-weekly-pills">
            ${pills.map(p => `
              <button type="button" class="coat-filter-pill ${coatingWeeklyFilter === p.key ? 'active' : ''}" data-coat-wfilter="${p.key}">${p.label}</button>
            `).join('')}
          </div>
        </div>
        <div class="coat-weekly-nav">
          <div class="coat-weekly-legend" style="margin-right:8px;">
            ${isExitMode
              ? '<span class="coat-legend-item"><span class="coat-legend-dot" style="background:#10b981;"></span>PBA수삽</span><span class="coat-legend-item"><span class="coat-legend-dot" style="background:#ea580c;"></span>불출</span>'
              : '<span class="coat-legend-item"><span class="coat-legend-dot" style="background:#0284c7;"></span>PBA</span><span class="coat-legend-item"><span class="coat-legend-dot" style="background:#7c3aed;"></span>BOT</span><span class="coat-legend-item"><span class="coat-legend-dot" style="background:#db2777;"></span>TOP</span><span class="coat-legend-item"><span class="coat-legend-dot" style="background:#ea580c;"></span>불출</span>'
            }
          </div>
          <button type="button" class="coat-week-nav-btn" id="btn-coat-week-prev" title="이전 주">‹</button>
          <span class="coat-week-range-label">${escHtml(rangeLabel)}</span>
          <button type="button" class="coat-week-nav-btn" id="btn-coat-week-next" title="다음 주">›</button>
          <button type="button" class="btn btn-xs btn-outline" id="btn-coat-week-today">이번 주</button>
        </div>
      </div>
      <div class="coat-weekly-split">
        <div class="coat-weekly-grid ${satHasTasks ? 'has-sat' : ''}">
          ${dayCardsHtml}
        </div>
        ${renderCoatingInspectProgressSection(allItems)}
      </div>
    `;
    weeklyWrap.scrollTop = prevWeeklyScroll;
  }

  function renderCoatingInspectProgressSection(allItems) {
    const todayStr = getTodayDateStr();
    const targetLine = coatingLineMode;
    const isExitMode = targetLine === '유도등반';
    const sectionTitle = isExitMode ? '유도등 검정일별 수삽 진행' : '감지기 검정일별 코팅 진행';

    const inspMap = new Map();
    (allItems || []).forEach(it => {
      if (!it || (it.line || '감지기반') !== targetLine) return;
      const rawInsp = String(it.inspectDate || '').trim();
      if (!rawInsp) return;
      const inspKey = formatInspectYmd(rawInsp, it.reqDate || it.insDate || it.botDate || it.pbaDate || it.date) || rawInsp;
      if (!inspMap.has(inspKey)) inspMap.set(inspKey, []);
      inspMap.get(inspKey).push(it);
    });

    const sortedKeys = Array.from(inspMap.keys()).sort((a, b) =>
      parseInspectSortKey(a, coatingYear).localeCompare(parseInspectSortKey(b, coatingYear))
    );

    if (sortedKeys.length === 0) return '';

    // 최근 완료 검정일(최대 2개) + 미완료/예정 검정일 모두 표시
    const recentLimitDate = addDaysStr(todayStr, -14);
    const visibleKeys = sortedKeys.filter(k => {
      const items = inspMap.get(k) || [];
      const hasPending = items.some(it => {
        if (it.line === '유도등반') return !it.insDone;
        const isDbl = it.sideMode === '양면';
        return !(it.topDone && (!isDbl || it.botDone));
      });
      if (hasPending) return true;
      const fullDate = parseInspectSortKey(k, coatingYear);
      return fullDate >= recentLimitDate;
    });
    const finalKeys = visibleKeys.length > 0 ? visibleKeys : sortedKeys.slice(-5);
    const maxOffset = Math.max(0, finalKeys.length - 5);
    if (coatingInspOffset > maxOffset) coatingInspOffset = maxOffset;
    if (coatingInspOffset < 0) coatingInspOffset = 0;
    const pagedKeys = finalKeys.slice(coatingInspOffset, coatingInspOffset + 5);
    const inspRangeText = pagedKeys.length > 0
      ? `${pagedKeys[0].slice(5).replace('-', '/')} ~ ${pagedKeys[pagedKeys.length - 1].slice(5).replace('-', '/')}`
      : '';

    const cardsHtml = pagedKeys.map(inspKey => {
      const items = inspMap.get(inspKey) || [];
      const fullDate = parseInspectSortKey(inspKey, coatingYear);
      const headerDateLabel = /^\d{4}-\d{2}-\d{2}$/.test(fullDate) ? formatMmDdKor(fullDate) : inspKey;

      let cardTotalQty = 0;
      let cardDoneQty = 0;
      const byName = new Map();

      items.forEach(it => {
        const nm = String(it.name || '기타').trim();
        const q = parseNum(it.qty);
        const isDbl = it.line !== '유도등반' && it.sideMode === '양면';
        const coatDone = it.line === '유도등반' ? !!it.insDone : (!!it.topDone && (!isDbl || !!it.botDone));
        const hasSchedule = it.line === '유도등반' ? !!it.insDate : !!(it.topDate || (isDbl && it.botDate));

        cardTotalQty += q;
        if (coatDone) cardDoneQty += q;

        if (!byName.has(nm)) {
          byName.set(nm, {
            total: 0,
            done: 0,
            scheduled: 0,
            unscheduled: 0,
            isDouble: isDbl,
            botDoneQty: 0,
            topDoneQty: 0,
            reqDates: new Map()
          });
        }
        const entry = byName.get(nm);
        entry.total += q;
        if (isDbl) entry.isDouble = true;
        if (isDbl && it.botDone) entry.botDoneQty += q;
        if (it.topDone) entry.topDoneQty += q;
        if (coatDone) {
          entry.done += q;
        } else if (hasSchedule) {
          entry.scheduled += q;
        } else {
          entry.unscheduled += q;
        }
        if (it.reqDate) {
          const reqDone = !!it.done || (it.reqDate <= todayStr && coatDone);
          const prev = entry.reqDates.get(it.reqDate) || false;
          entry.reqDates.set(it.reqDate, prev || reqDone);
        }
      });

      const remainQty = Math.max(0, cardTotalQty - cardDoneQty);
      const badgeHtml = remainQty === 0
        ? `<span class="coat-insp-card-badge is-done">${isExitMode ? '수삽 완료' : '코팅 완료'}</span>`
        : `<span class="coat-insp-card-badge is-remain">${isExitMode ? '수삽' : '코팅'} 남은 ${remainQty.toLocaleString()}</span>`;

      const rowsHtml = Array.from(byName.entries()).map(([nm, st]) => {
        const isItemDone = st.done >= st.total && st.total > 0;
        const itemRemain = Math.max(0, st.total - st.done);
        const statusText = isItemDone
          ? '완료 ✓'
          : (st.done > 0 ? `남음 ${itemRemain.toLocaleString()}` : (st.scheduled > 0 ? '예정' : '미정'));
        const statusCls = isItemDone ? 'is-done' : (st.done > 0 ? 'is-partial' : 'is-pending');

        const subParts = [];
        if (st.isDouble && (st.botDoneQty > 0 || st.topDoneQty > 0)) {
          subParts.push(`TOP ${st.topDoneQty.toLocaleString()} · BOT ${st.botDoneQty.toLocaleString()}`);
        } else if (!isItemDone && st.scheduled > 0) {
          subParts.push(`예정 ${st.scheduled.toLocaleString()}`);
        }
        if (st.unscheduled > 0) {
          subParts.push(`일정 없음 ${st.unscheduled.toLocaleString()}`);
        }
        if (st.reqDates.size > 0) {
          const reqList = Array.from(st.reqDates.entries())
            .sort((a, b) => a[0].localeCompare(b[0]))
            .map(([rd, rdDone]) => {
              const mmdd = rd.slice(5).replace('-', '/').replace(/^0/, '').replace('/0', '/');
              return `${mmdd}${rdDone ? ' ✓' : ''}`;
            })
            .join(' ');
          subParts.push(`불출 ${reqList}`);
        }

        return `
          <div class="coat-task-row coat-insp-kanban-row ${isItemDone ? 'is-done' : 'is-stage-bot'}">
            <div class="coat-task-body">
              <div class="coat-insp-kanban-top">
                <span class="coat-task-title">${escHtml(nm)} ${st.total.toLocaleString()}개</span>
                <span class="coat-insp-status-pill ${statusCls}">${escHtml(statusText)}</span>
              </div>
              ${subParts.length > 0 ? `<div class="coat-task-meta">${escHtml(subParts.join(' · '))}</div>` : ''}
            </div>
          </div>
        `;
      }).join('');

      const isInspExpanded = coatingExpandedInspCards.has(inspKey);
      const needsInspMore = byName.size > 4;
      return `
        <div class="coat-insp-card ${isInspExpanded ? 'is-card-expanded' : ''}">
          <div class="coat-insp-card-head">
            <span class="coat-insp-card-title">검정 ${escHtml(headerDateLabel)}</span>
            ${badgeHtml}
          </div>
          <div class="coat-insp-card-body coat-insp-body-scroll ${isInspExpanded ? 'is-expanded' : ''}">
            ${rowsHtml}
          </div>
          ${needsInspMore ? `<button type="button" class="coat-card-more-btn" data-more-kind="insp" data-more-key="${escHtml(inspKey)}">${isInspExpanded ? '접기 ▴' : `+ 더보기 (${byName.size}품목)`}</button>` : ''}
        </div>
      `;
    }).join('');

    return `
      <aside class="coat-insp-panel">
        <div class="coat-insp-section-head">
          <div class="coat-insp-section-title">
            <span class="coat-legend-dot" style="background:var(--primary, #2563eb); width:8px; height:8px;"></span>
            <span>${escHtml(sectionTitle)}</span>
            <span class="coat-kpi-tag">${finalKeys.length}건</span>
          </div>
          <div class="coat-weekly-nav">
            ${finalKeys.length > 5 ? `
              <button type="button" class="coat-week-nav-btn" id="btn-coat-insp-prev" ${coatingInspOffset <= 0 ? 'disabled style="opacity:0.4; cursor:default;"' : ''} title="이전 검정일">‹</button>
              <span class="coat-week-range-label" style="min-width:105px;">${escHtml(inspRangeText)}</span>
              <button type="button" class="coat-week-nav-btn" id="btn-coat-insp-next" ${coatingInspOffset >= maxOffset ? 'disabled style="opacity:0.4; cursor:default;"' : ''} title="다음 검정일">›</button>
            ` : ''}
          </div>
        </div>
        <div class="coat-insp-cards-list">
          ${cardsHtml}
        </div>
      </aside>
    `;
  }

  function renderCoatingUnassignedSidebar(unassigned) {
    const sidebar = document.getElementById('coating-unassigned-sidebar');
    const toggleBtn = document.getElementById('btn-coat-unassigned-toggle');
    const alertIcon = document.getElementById('coat-unassigned-alert-icon');
    const count = Array.isArray(unassigned) ? unassigned.length : 0;

    if (alertIcon) {
      alertIcon.style.display = count > 0 ? 'inline-block' : 'none';
    }
    if (toggleBtn) {
      toggleBtn.classList.toggle('is-open', coatingUnassignedOpen);
      toggleBtn.classList.toggle('has-unassigned', count > 0);
    }
    if (!sidebar) return;

    if (!coatingUnassignedOpen) {
      sidebar.style.display = 'none';
      sidebar.innerHTML = '';
      return;
    }
    sidebar.style.display = 'flex';

    // 검정일별 그룹핑
    const groupMap = new Map();
    (unassigned || []).forEach(r => {
      const refDs = String(r.dateStr || r.date || '').trim();
      const inspYmd = formatInspectYmd(r.inspectDate || '', refDs) || '검정일 미정';
      if (!groupMap.has(inspYmd)) groupMap.set(inspYmd, []);
      groupMap.get(inspYmd).push(r);
    });

    const sortedKeys = Array.from(groupMap.keys()).sort((a, b) => {
      if (a === '검정일 미정') return 1;
      if (b === '검정일 미정') return -1;
      return a.localeCompare(b);
    });

    const listHtml = sortedKeys.length > 0
      ? sortedKeys.map(k => {
          const items = groupMap.get(k) || [];
          const headLabel = /^\d{4}-\d{2}-\d{2}$/.test(k) ? `검정 ${formatMmDdKor(k)}` : k;
          return `
            <div class="coat-unassigned-group">
              <div class="coat-unassigned-group-head">
                <span>${escHtml(headLabel)}</span>
                <span>${items.length}건</span>
              </div>
              ${items.map(r => {
                const lineText = String(r.lineName || r.line || '').trim();
                const reqDs = String(r.dateStr || r.date || '').trim();
                const itemName = String(r.name || r.label || '').trim();
                return `
                  <div class="coat-unassigned-item">
                    <div class="coat-unassigned-item-info">
                      <div class="coat-unassigned-item-name" title="${escHtml(itemName)}">${escHtml(itemName)}</div>
                      <div class="coat-unassigned-item-meta">
                        ${lineText ? `${escHtml(lineText)} · ` : ''}${parseNum(r.qty).toLocaleString()}개${reqDs ? ` · 불출 ${escHtml(reqDs.slice(5))}` : ''}
                      </div>
                    </div>
                    <button type="button" class="btn-coat-assign-req" data-req-id="${escHtml(r.id)}">+ 배정</button>
                  </div>
                `;
              }).join('')}
            </div>
          `;
        }).join('')
      : '<div class="coat-unassigned-empty">미배정 자재요청이 없습니다.</div>';

    sidebar.innerHTML = `
      <div class="coat-unassigned-head">
        <div class="coat-unassigned-title">
          <span>미배정 자재요청</span>
          <span class="coat-unassigned-badge ${count > 0 ? 'has-items' : ''}">${count}</span>
        </div>
        <button type="button" class="coat-unassigned-hide-btn" id="btn-coat-unassigned-hide" title="사이드바 숨기기">숨기기 ›</button>
      </div>
      <div class="coat-unassigned-list">
        ${listHtml}
      </div>
    `;
  }

  function renderCoatingPlanModule() {
    if (!coatingData) loadLocalCoatingData();
    const wrap = document.getElementById('coating-grid-wrap');
    const weeklyWrap = document.getElementById('coating-weekly-wrap');
    if (!wrap) return;

    document.querySelectorAll('#coating-line-seg .plan-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.coatLine === coatingLineMode);
    });
    const titleEl = document.getElementById('coating-plan-title');
    if (titleEl) {
      titleEl.textContent = coatingLineMode === '유도등반' ? '유도등 수삽계획' : '감지기 코팅계획';
    }
    document.querySelectorAll('#coating-view-seg .plan-seg-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.coatView === coatingViewMode);
    });
    wrap.style.display = coatingViewMode === 'grid' ? '' : 'none';
    if (weeklyWrap) weeklyWrap.style.display = coatingViewMode === 'weekly' ? '' : 'none';

    const yearSel = document.getElementById('coating-year-select');
    const monthSel = document.getElementById('coating-month-select');
    if (yearSel && yearSel.options.length === 0) {
      for (let yr = 2025; yr <= 2028; yr++) {
        const opt = document.createElement('option');
        opt.value = String(yr);
        opt.textContent = `${yr}년`;
        if (yr === coatingYear) opt.selected = true;
        yearSel.appendChild(opt);
      }
    }
    if (monthSel && monthSel.options.length === 0) {
      for (let mo = 1; mo <= 12; mo++) {
        const opt = document.createElement('option');
        opt.value = String(mo);
        opt.textContent = `${mo}월`;
        if (mo === coatingMonth) opt.selected = true;
        monthSel.appendChild(opt);
      }
    }

    const ymKey = `${coatingYear}-${String(coatingMonth).padStart(2, '0')}`;
    const unassigned = getUnassignedIssueRequests(ymKey).filter(r => String(r.lineName || r.line || '').trim() === coatingLineMode);
    renderCoatingUnassignedSidebar(unassigned);

    const isExitMode = coatingLineMode === '유도등반';
    const allNormalized = (coatingData.items || []).map(it => normalizeCoatingItem(it)).filter(Boolean);
    renderCoatingDashboard(allNormalized, ymKey, unassigned);
    if (coatingViewMode === 'weekly') {
      renderCoatingWeeklyView(allNormalized);
    }

    const todayStrForFilter = getTodayDateStr();
    const curWkForFilter = getWeekInfo(todayStrForFilter);
    const q = coatingSearchQuery.trim().toLowerCase();
    const filtered = allNormalized
      .filter(it => {
        if (!it || (it.line || '감지기반') !== coatingLineMode) return false;
        const inspFull = formatInspectYmd(it.inspectDate, it.reqDate || it.insDate || it.topDate || it.botDate || it.pbaDate || it.date);
        const matchMonth = /^\d{4}-\d{2}/.test(inspFull)
          ? inspFull.startsWith(ymKey)
          : [it.insDate, it.botDate, it.topDate, it.pbaDate, it.reqDate, it.date].some(d => String(d || '').startsWith(ymKey));
        if (!matchMonth) return false;
        if (coatingKpiFilter === 'overdue') {
          const isOverdue = isExitMode
            ? (!it.insDone && it.insDate && it.insDate < todayStrForFilter)
            : ((!it.pbaDone && it.pbaDate && it.pbaDate < todayStrForFilter)
              || (it.sideMode === '양면' && !it.botDone && it.botDate && it.botDate < todayStrForFilter)
              || (!it.topDone && it.topDate && it.topDate < todayStrForFilter));
          if (!isOverdue) return false;
        } else if (coatingKpiFilter === 'today') {
          const isTodayItem = isExitMode
            ? (it.insDate === todayStrForFilter)
            : (it.pbaDate === todayStrForFilter || (it.sideMode === '양면' && it.botDate === todayStrForFilter) || it.topDate === todayStrForFilter);
          if (!isTodayItem) return false;
        } else if (coatingKpiFilter === 'pba') {
          const isWeekPba = isExitMode
            ? (it.insDate && it.insDate >= curWkForFilter.mon && it.insDate <= curWkForFilter.sun)
            : (it.pbaDate && it.pbaDate >= curWkForFilter.mon && it.pbaDate <= curWkForFilter.sun);
          if (!isWeekPba) return false;
        }
        if (coatingHideDone && it.done) return false;
        if (q && !`${it.line || ''} ${it.name || ''} ${it.assyCode || ''} ${it.sideMode || ''} ${it.note || ''} ${it.inspectDate || ''} ${it.lotNo || ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const da = isExitMode ? (a.insDate || a.date || '') : (a.topDate || a.botDate || a.date || '');
        const db = isExitMode ? (b.insDate || b.date || '') : (b.topDate || b.botDate || b.date || '');
        return String(da).localeCompare(String(db)) || String(a.name || '').localeCompare(String(b.name || ''));
      });

    const totalFiltered = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalFiltered / coatingPageSize));
    if (coatingPage > totalPages) coatingPage = totalPages;
    if (coatingPage < 1) coatingPage = 1;
    const pageStart = (coatingPage - 1) * coatingPageSize;
    const pagedItems = filtered.slice(pageStart, pageStart + coatingPageSize);

    const pbaBalanceMap = buildPbaLotBalanceMap();

    const rowsHtml = pagedItems.map((it, idx) => {
      const rowNum = pageStart + idx + 1;
      const locked = !!it.done;
      const isExitLine = it.line === '유도등반';
      const matchedMeta = resolveSmtModelMatch(it.name);
      const displayAssyCode = String(it.assyCode || (matchedMeta && matchedMeta.code) || '').trim() || '-';
      const pbaInfo = (displayAssyCode !== '-') ? pbaBalanceMap.get(displayAssyCode) : null;
      const pbaCellHtml = (() => {
        if (displayAssyCode === '-') return `<td style="text-align:center !important; color:#94a3b8;">-</td>`;
        const displayRemain = pbaInfo
          ? (it.done && pbaInfo.rowRemainById && pbaInfo.rowRemainById.has(it.id) ? pbaInfo.rowRemainById.get(it.id) : pbaInfo.totalRemain)
          : 0;
        return `<td class="coat-pba-cell" data-coat-assy="${escHtml(displayAssyCode)}" style="text-align:right !important; padding-right:10px !important; font-weight:600; cursor:pointer; color:${displayRemain > 0 ? 'inherit' : '#94a3b8'};">${displayRemain.toLocaleString()}</td>`;
      })();
      if (isExitMode) {
        const insLocked = locked || !!it.insDone;
        return `
          <tr data-coat-id="${escHtml(it.id)}" class="${locked ? 'coat-row-done' : ''}">
            <td style="text-align:center !important;">${rowNum}</td>
            <td style="text-align:center !important;"><input type="checkbox" class="coat-done-chk" data-coat-id="${escHtml(it.id)}" ${locked ? 'checked' : ''} style="margin:0; vertical-align:middle;" title="전체 완료"></td>
            <td style="text-align:center !important; white-space:nowrap;"><span class="coat-line-text is-exit">유도등반</span></td>
            <td class="coat-inspect-cell" style="text-align:center !important; font-weight:600; white-space:nowrap;">${escHtml(formatInspectYmd(it.inspectDate, it.reqDate || it.insDate || it.date) || '-')}</td>
            <td style="text-align:center !important; font-family:monospace; font-weight:600; color:#2563eb; white-space:nowrap;">${escHtml(displayAssyCode)}</td>
            ${pbaCellHtml}
            <td style="text-align:center !important; font-weight:700;">${escHtml(it.name || '')}</td>
            <td style="text-align:center !important;"><input type="number" class="form-input form-input-sm text-center coat-field-input" data-coat-id="${escHtml(it.id)}" data-field="qty" value="${parseNum(it.qty) || ''}" min="0" ${locked ? 'disabled' : ''} style="width:74px; margin:0 auto; padding:0 6px;"></td>
            <td style="text-align:center !important;">
              <div style="display:inline-flex; align-items:center; gap:4px; justify-content:center;">
                <input type="checkbox" class="coat-side-done-chk" data-coat-id="${escHtml(it.id)}" data-side="ins" ${it.insDone ? 'checked' : ''} style="margin:0;" title="PBA수삽 완료">
                <input type="text" class="form-input form-input-sm text-center coat-date-pick ${it.insDone ? 'is-stage-done' : ''}" data-coat-id="${escHtml(it.id)}" data-field="insDate" value="${escHtml(it.insDate || '')}" data-full-date="${escHtml(it.insDate || '')}" placeholder="YYYY-MM-DD" readonly ${insLocked ? 'disabled' : ''} style="width:94px; padding:0 4px; cursor:${insLocked ? 'default' : 'pointer'};">
              </div>
            </td>
            <td class="coat-req-cell" style="text-align:center !important; white-space:nowrap;">${it.reqDate ? escHtml(it.reqDate) : '-'}</td>
            <td style="text-align:center !important;"><input type="text" class="form-input form-input-sm coat-field-input" data-coat-id="${escHtml(it.id)}" data-field="note" value="${escHtml(it.note || '')}" placeholder="비고" style="width:100%; min-width:0; box-sizing:border-box;"></td>
            <td style="text-align:center !important;"><button type="button" class="btn btn-xs btn-outline text-danger btn-coat-del" data-coat-id="${escHtml(it.id)}" ${locked ? 'disabled title="완료 건은 삭제할 수 없습니다"' : ''}>×</button></td>
          </tr>
        `;
      }
      const isDouble = it.sideMode === '양면';
      const pbaLocked = locked || !!it.pbaDone;
      const botDisabled = !isDouble;
      const botLocked = locked || botDisabled || !!it.botDone;
      const topLocked = locked || !!it.topDone;
      return `
        <tr data-coat-id="${escHtml(it.id)}" class="${locked ? 'coat-row-done' : ''}">
          <td style="text-align:center !important;">${rowNum}</td>
          <td style="text-align:center !important;"><input type="checkbox" class="coat-done-chk" data-coat-id="${escHtml(it.id)}" ${locked ? 'checked' : ''} style="margin:0; vertical-align:middle;" title="전체 완료"></td>
          <td style="text-align:center !important; white-space:nowrap;"><span class="coat-line-text ${isExitLine ? 'is-exit' : 'is-det'}">${escHtml(it.line || '감지기반')}</span></td>
          <td class="coat-inspect-cell" style="text-align:center !important; font-weight:600; white-space:nowrap;">${escHtml(formatInspectYmd(it.inspectDate, it.reqDate || it.topDate || it.botDate || it.pbaDate || it.date) || '-')}</td>
          <td style="text-align:center !important; font-family:monospace; font-weight:600; color:#2563eb; white-space:nowrap;">${escHtml(displayAssyCode)}</td>
          ${pbaCellHtml}
          <td style="text-align:center !important; font-weight:700;">${escHtml(it.name || '')}</td>
          <td style="text-align:center !important;">
            <select class="form-select form-select-sm coat-field-input coat-sidemode-select ${isDouble ? 'is-double' : ''}" data-coat-id="${escHtml(it.id)}" data-field="sideMode" ${locked ? 'disabled' : ''} style="width:66px; margin:0 auto; font-weight:700;">
              <option value="단면" ${!isDouble ? 'selected' : ''}>단면</option>
              <option value="양면" ${isDouble ? 'selected' : ''}>양면</option>
            </select>
          </td>
          <td style="text-align:center !important;"><input type="number" class="form-input form-input-sm text-center coat-field-input" data-coat-id="${escHtml(it.id)}" data-field="qty" value="${parseNum(it.qty) || ''}" min="0" ${locked ? 'disabled' : ''} style="width:74px; margin:0 auto; padding:0 6px;"></td>
          <td style="text-align:center !important;">
            <div style="display:inline-flex; align-items:center; gap:4px; justify-content:center;">
              <input type="checkbox" class="coat-side-done-chk" data-coat-id="${escHtml(it.id)}" data-side="pba" ${it.pbaDone ? 'checked' : ''} style="margin:0;" title="PBA입고 완료">
              <input type="text" class="form-input form-input-sm text-center coat-date-pick ${it.pbaDone ? 'is-stage-done' : ''}" data-coat-id="${escHtml(it.id)}" data-field="pbaDate" value="${escHtml(it.pbaDate || '')}" data-full-date="${escHtml(it.pbaDate || '')}" placeholder="YYYY-MM-DD" readonly ${pbaLocked ? 'disabled' : ''} style="width:94px; padding:0 4px; cursor:${pbaLocked ? 'default' : 'pointer'};">
            </div>
          </td>
          <td style="text-align:center !important;">
            <div style="display:inline-flex; align-items:center; gap:4px; justify-content:center; ${botDisabled ? 'opacity:0.45;' : ''}">
              <input type="checkbox" class="coat-side-done-chk" data-coat-id="${escHtml(it.id)}" data-side="bot" ${(!botDisabled && it.botDone) ? 'checked' : ''} ${botDisabled ? 'disabled' : ''} style="margin:0;" title="BOT 완료">
              <input type="text" class="form-input form-input-sm text-center coat-date-pick ${(!botDisabled && it.botDone) ? 'is-stage-done' : ''}" data-coat-id="${escHtml(it.id)}" data-field="botDate" value="${escHtml(botDisabled ? '' : (it.botDate || ''))}" data-full-date="${escHtml(botDisabled ? '' : (it.botDate || ''))}" placeholder="${botDisabled ? '-' : 'YYYY-MM-DD'}" readonly ${botLocked ? 'disabled' : ''} style="width:94px; padding:0 4px; cursor:${botLocked ? 'default' : 'pointer'};">
            </div>
          </td>
          <td style="text-align:center !important;">
            <div style="display:inline-flex; align-items:center; gap:4px; justify-content:center;">
              <input type="checkbox" class="coat-side-done-chk" data-coat-id="${escHtml(it.id)}" data-side="top" ${it.topDone ? 'checked' : ''} style="margin:0;" title="TOP 완료">
              <input type="text" class="form-input form-input-sm text-center coat-date-pick ${it.topDone ? 'is-stage-done' : ''}" data-coat-id="${escHtml(it.id)}" data-field="topDate" value="${escHtml(it.topDate || '')}" data-full-date="${escHtml(it.topDate || '')}" placeholder="YYYY-MM-DD" readonly ${topLocked ? 'disabled' : ''} style="width:94px; padding:0 4px; cursor:${topLocked ? 'default' : 'pointer'};">
            </div>
          </td>
          <td class="coat-req-cell" style="text-align:center !important; white-space:nowrap;">${it.reqDate ? escHtml(it.reqDate) : '-'}</td>
          <td style="text-align:center !important;"><input type="text" class="form-input form-input-sm coat-field-input" data-coat-id="${escHtml(it.id)}" data-field="note" value="${escHtml(it.note || '')}" placeholder="비고" style="width:100%; min-width:0; box-sizing:border-box;"></td>
          <td style="text-align:center !important;"><button type="button" class="btn btn-xs btn-outline text-danger btn-coat-del" data-coat-id="${escHtml(it.id)}" ${locked ? 'disabled title="완료 건은 삭제할 수 없습니다"' : ''}>×</button></td>
        </tr>
      `;
    }).join('');

    const theadHtml = isExitMode
      ? `
          <tr class="header-row-primary">
            <th style="width:40px; text-align:center !important; white-space:nowrap;">No</th>
            <th style="width:42px; text-align:center !important; white-space:nowrap;">완료</th>
            <th style="width:72px; text-align:center !important; white-space:nowrap;">구분</th>
            <th style="width:92px; text-align:center !important; white-space:nowrap;">검정일</th>
            <th style="width:92px; text-align:center !important; white-space:nowrap;">ASSY CODE</th>
            <th style="width:82px; text-align:center !important; white-space:nowrap;">PBA 잔량</th>
            <th style="min-width:120px; text-align:center !important; white-space:nowrap;">품목명</th>
            <th style="width:78px; text-align:center !important; white-space:nowrap;">수량</th>
            <th style="width:126px; text-align:center !important; white-space:nowrap;">PBA수삽일</th>
            <th style="width:90px; text-align:center !important; white-space:nowrap;">불출일</th>
            <th style="min-width:90px; text-align:center !important; white-space:nowrap;">비고</th>
            <th style="width:42px; text-align:center !important; white-space:nowrap;">삭제</th>
          </tr>
        `
      : `
          <tr class="header-row-primary">
            <th style="width:40px; text-align:center !important; white-space:nowrap;">No</th>
            <th style="width:42px; text-align:center !important; white-space:nowrap;">완료</th>
            <th style="width:72px; text-align:center !important; white-space:nowrap;">구분</th>
            <th style="width:92px; text-align:center !important; white-space:nowrap;">검정일</th>
            <th style="width:92px; text-align:center !important; white-space:nowrap;">ASSY CODE</th>
            <th style="width:82px; text-align:center !important; white-space:nowrap;">PBA 잔량</th>
            <th style="min-width:115px; text-align:center !important; white-space:nowrap;">품목명</th>
            <th style="width:72px; text-align:center !important; white-space:nowrap;">구분(면)</th>
            <th style="width:78px; text-align:center !important; white-space:nowrap;">수량</th>
            <th style="width:124px; text-align:center !important; white-space:nowrap;">PBA입고일</th>
            <th style="width:124px; text-align:center !important; white-space:nowrap;">BOT 일자</th>
            <th style="width:124px; text-align:center !important; white-space:nowrap;">TOP 일자</th>
            <th style="width:90px; text-align:center !important; white-space:nowrap;">불출일</th>
            <th style="min-width:90px; text-align:center !important; white-space:nowrap;">비고</th>
            <th style="width:42px; text-align:center !important; white-space:nowrap;">삭제</th>
          </tr>
        `;

    const countRangeText = totalFiltered > 0
      ? `전체 <b>${totalFiltered}</b>건 중 ${pageStart + 1}-${Math.min(pageStart + coatingPageSize, totalFiltered)}건`
      : '전체 0건';
    let pageNumsHtml = '';
    for (let p = 1; p <= totalPages; p++) {
      const isAct = p === coatingPage;
      pageNumsHtml += `<button type="button" class="btn btn-xs ${isAct ? 'btn-primary' : 'btn-outline'} btn-coat-page-num" data-page="${p}" style="min-width:26px; font-weight:700;">${p}</button>`;
    }
    const paginationHtml = `
      <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:8px 12px; font-size:12px; color:var(--text-sub); border-top:1px solid var(--border-light); background:var(--bg-card, #ffffff);">
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <label style="display:inline-flex; align-items:center; gap:5px; font-size:12px; font-weight:600; color:var(--text-sub); cursor:pointer; user-select:none;">
            <input type="checkbox" id="coating-hide-done-chk" ${coatingHideDone ? 'checked' : ''} style="margin:0; cursor:pointer;">
            <span>완료 숨김</span>
          </label>
          <span style="font-size:12px; color:var(--text-muted);">페이지당</span>
          <select id="coating-page-size" class="form-select form-select-sm font-bold" style="width:76px;" title="그리드 표시 건수">
            <option value="20" ${coatingPageSize === 20 ? 'selected' : ''}>20건</option>
            <option value="50" ${coatingPageSize === 50 ? 'selected' : ''}>50건</option>
            <option value="100" ${coatingPageSize === 100 ? 'selected' : ''}>100건</option>
          </select>
          <span>${countRangeText}</span>
        </div>
        <div style="display:flex; align-items:center; gap:4px;">
          <button type="button" class="btn btn-xs btn-outline btn-coat-page-prev" ${coatingPage <= 1 ? 'disabled' : ''}>이전</button>
          ${pageNumsHtml}
          <button type="button" class="btn btn-xs btn-outline btn-coat-page-next" ${coatingPage >= totalPages ? 'disabled' : ''}>다음</button>
        </div>
      </div>
    `;

    wrap.innerHTML = `
      <table class="grid-table coating-grid-table" style="width:100%; font-size:12px;">
        <thead>${theadHtml}</thead>
        <tbody>
          ${rowsHtml || `<tr><td colspan="${isExitMode ? 12 : 15}" class="text-center" style="padding:28px; color:#64748b;">해당 월에 등록된 ${isExitMode ? '수삽' : '코팅'} 일정이 없습니다.</td></tr>`}
        </tbody>
      </table>
      ${paginationHtml}
    `;

    bindCoatingEvents();
  }

  function openCoatingAddModal() {
    const modal = document.getElementById('coating-add-modal');
    if (!modal) return;
    const today = typeof getTodayDateString === 'function' ? getTodayDateString() : '2026-12-23';
    document.getElementById('coat-add-date').value = today;
    document.getElementById('coat-add-line').value = coatingLineMode;
    document.getElementById('coat-add-name').value = '';
    document.getElementById('coat-add-qty').value = '3000';
    document.getElementById('coat-add-inspect').value = '';
    document.getElementById('coat-add-note').value = '';
    modal.style.display = 'flex';
  }

  function closeCoatingAddModal() {
    const modal = document.getElementById('coating-add-modal');
    if (modal) modal.style.display = 'none';
  }

  function bindCoatingEvents() {
    if (coatingEventsBound) return;
    coatingEventsBound = true;

    document.querySelectorAll('#coating-line-seg .plan-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextLine = btn.dataset.coatLine === '유도등반' ? '유도등반' : '감지기반';
        coatingLineMode = nextLine;
        coatingWeeklyFilter = 'ALL';
        coatingKpiFilter = '';
        coatingInspOffset = 0;
        coatingPage = 1;
        try { localStorage.setItem(COATING_LINE_KEY, nextLine); } catch (e) { /* ignore */ }
        renderCoatingPlanModule();
      });
    });

    document.querySelectorAll('#coating-view-seg .plan-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextView = btn.dataset.coatView === 'weekly' ? 'weekly' : 'grid';
        coatingViewMode = nextView;
        try { localStorage.setItem(COATING_VIEW_KEY, nextView); } catch (e) { /* ignore */ }
        renderCoatingPlanModule();
      });
    });

    document.getElementById('coating-dashboard')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-coat-prog-mode')) {
        coatingProgressMode = coatingProgressMode === 'summary' ? 'stage' : 'summary';
        try { localStorage.setItem(COATING_PROG_MODE_KEY, coatingProgressMode); } catch (err) { /* ignore */ }
        renderCoatingPlanModule();
        return;
      }
      if (e.target.closest('#btn-coat-go-weekly') || e.target.closest('#btn-coat-go-weekly-insp')) {
        coatingViewMode = 'weekly';
        coatingWeekAnchor = getTodayDateStr();
        try { localStorage.setItem(COATING_VIEW_KEY, 'weekly'); } catch (err) { /* ignore */ }
        renderCoatingPlanModule();
        return;
      }
      const kpiCard = e.target.closest('.ls-kpi-card[data-kpi-filter]');
      if (kpiCard) {
        const nextFilter = kpiCard.dataset.kpiFilter || '';
        coatingKpiFilter = coatingKpiFilter === nextFilter ? '' : nextFilter;
        renderCoatingPlanModule();
      }
    });

    document.getElementById('coating-dashboard')?.addEventListener('change', (e) => {
      const chk = e.target.closest('.coat-dash-task-chk');
      if (!chk) return;
      if (!coatingData) loadLocalCoatingData();
      const item = (coatingData.items || []).find(x => x.id === chk.dataset.coatId);
      if (!item) return;
      normalizeCoatingItem(item);
      const side = chk.dataset.side;
      if (side === 'ins') item.insDone = !!chk.checked;
      else if (side === 'pba') item.pbaDone = !!chk.checked;
      else if (side === 'bot' && item.sideMode === '양면') item.botDone = !!chk.checked;
      else if (side === 'top') item.topDone = !!chk.checked;
      syncRowCompletionState(item);
      scheduleSaveCoatingToDb();
      renderCoatingPlanModule();
    });

    const weeklyWrapEl = document.getElementById('coating-weekly-wrap');
    if (weeklyWrapEl) {
      weeklyWrapEl.addEventListener('click', (e) => {
        if (e.target.closest('#btn-coat-insp-prev')) {
          if (coatingInspOffset > 0) {
            coatingInspOffset -= 1;
            renderCoatingPlanModule();
          }
          return;
        }
        if (e.target.closest('#btn-coat-insp-next')) {
          coatingInspOffset += 1;
          renderCoatingPlanModule();
          return;
        }
        if (e.target.closest('#btn-coat-week-prev')) {
          coatingWeekAnchor = addDaysStr(coatingWeekAnchor || getTodayDateStr(), -7);
          renderCoatingPlanModule();
          return;
        }
        if (e.target.closest('#btn-coat-week-next')) {
          coatingWeekAnchor = addDaysStr(coatingWeekAnchor || getTodayDateStr(), 7);
          renderCoatingPlanModule();
          return;
        }
        if (e.target.closest('#btn-coat-week-today')) {
          coatingWeekAnchor = getTodayDateStr();
          renderCoatingPlanModule();
          return;
        }
        const moreBtn = e.target.closest('.coat-card-more-btn');
        if (moreBtn) {
          const kind = moreBtn.dataset.moreKind;
          const key = moreBtn.dataset.moreKey;
          if (key) {
            const setRef = kind === 'insp' ? coatingExpandedInspCards : coatingExpandedDayCards;
            if (setRef.has(key)) setRef.delete(key);
            else setRef.add(key);
            renderCoatingPlanModule();
          }
          return;
        }
        const fBtn = e.target.closest('.coat-filter-pill');
        if (fBtn) {
          coatingWeeklyFilter = fBtn.dataset.coatWfilter || 'ALL';
          renderCoatingPlanModule();
          return;
        }
        const editBtn = e.target.closest('.coat-week-date-btn');
        if (editBtn) {
          if (!coatingData) loadLocalCoatingData();
          const item = (coatingData.items || []).find(x => x.id === editBtn.dataset.coatId);
          if (!item) return;
          normalizeCoatingItem(item);
          const fld = editBtn.dataset.field;
          if (item.done || (fld === 'pbaDate' && item.pbaDone) || (fld === 'botDate' && (item.botDone || item.sideMode !== '양면')) || (fld === 'topDate' && item.topDone)) {
            if (typeof showToast === 'function') showToast('완료된 일정은 변경할 수 없습니다.', 'warn');
            return;
          }
          if (typeof window.openUnifiedDatePicker === 'function') {
            window.openUnifiedDatePicker({
              anchorEl: editBtn,
              value: item[fld] || editBtn.dataset.fullDate || '',
              defaultYear: coatingYear,
              onSelect: (ds) => {
                item[fld] = ds;
                item.date = item.topDate || item.botDate || item.pbaDate || item.reqDate || '';
                scheduleSaveCoatingToDb();
                renderCoatingPlanModule();
              }
            });
          }
        }
      });

      weeklyWrapEl.addEventListener('change', (e) => {
        const chk = e.target.closest('.coat-week-task-chk');
        if (!chk) return;
        if (!coatingData) loadLocalCoatingData();
        const item = (coatingData.items || []).find(x => x.id === chk.dataset.coatId);
        if (!item) return;
        normalizeCoatingItem(item);
        const side = chk.dataset.side;
        if (side === 'ins') item.insDone = !!chk.checked;
        else if (side === 'pba') item.pbaDone = !!chk.checked;
        else if (side === 'bot' && item.sideMode === '양면') item.botDone = !!chk.checked;
        else if (side === 'top') item.topDone = !!chk.checked;
        syncRowCompletionState(item);
        scheduleSaveCoatingToDb();
        renderCoatingPlanModule();
      });

      // 드래그 앤 드롭으로 요일 간 일정 이동
      let dragPayload = null;
      weeklyWrapEl.addEventListener('dragstart', (e) => {
        const row = e.target.closest('.coat-task-row[draggable="true"]');
        if (!row) return;
        dragPayload = { coatId: row.dataset.coatId, side: row.dataset.side };
        row.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', `${dragPayload.coatId}:${dragPayload.side}`);
        }
      });
      weeklyWrapEl.addEventListener('dragend', () => {
        dragPayload = null;
        weeklyWrapEl.querySelectorAll('.is-dragging').forEach(el => el.classList.remove('is-dragging'));
        weeklyWrapEl.querySelectorAll('.is-drag-over').forEach(el => el.classList.remove('is-drag-over'));
      });
      weeklyWrapEl.addEventListener('dragover', (e) => {
        if (!dragPayload) return;
        const card = e.target.closest('.coat-day-card[data-day]');
        if (!card) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
        weeklyWrapEl.querySelectorAll('.coat-day-card.is-drag-over').forEach(el => {
          if (el !== card) el.classList.remove('is-drag-over');
        });
        card.classList.add('is-drag-over');
      });
      weeklyWrapEl.addEventListener('dragleave', (e) => {
        const card = e.target.closest('.coat-day-card[data-day]');
        if (card && !card.contains(e.relatedTarget)) {
          card.classList.remove('is-drag-over');
        }
      });
      weeklyWrapEl.addEventListener('drop', (e) => {
        const card = e.target.closest('.coat-day-card[data-day]');
        if (!card || !dragPayload) return;
        e.preventDefault();
        card.classList.remove('is-drag-over');
        const targetDay = card.dataset.day;
        if (!targetDay) return;
        const moved = moveCoatingDateFromCalendar(dragPayload.coatId, targetDay, dragPayload.side);
        dragPayload = null;
        if (moved) {
          renderCoatingPlanModule();
          if (typeof showToast === 'function') showToast(`${formatMmDdKor(targetDay)}로 일정이 이동되었습니다.`);
        }
      });
    }

    document.getElementById('coating-year-select')?.addEventListener('change', (e) => {
      coatingYear = Number(e.target.value) || 2026;
      coatingPage = 1;
      renderCoatingPlanModule();
    });
    document.getElementById('coating-month-select')?.addEventListener('change', (e) => {
      coatingMonth = Number(e.target.value) || 12;
      coatingPage = 1;
      renderCoatingPlanModule();
    });
    let sTimer = null;
    document.getElementById('coating-search-input')?.addEventListener('input', (e) => {
      coatingSearchQuery = e.target.value || '';
      coatingPage = 1;
      clearTimeout(sTimer);
      sTimer = setTimeout(() => renderCoatingPlanModule(), 160);
    });
    document.getElementById('btn-coating-add')?.addEventListener('click', openCoatingAddModal);
    document.getElementById('btn-coating-save')?.addEventListener('click', async () => {
      clearTimeout(_coatDbSyncTimer);
      await saveCoatingToDb(false);
    });

    document.getElementById('btn-coat-add-close')?.addEventListener('click', closeCoatingAddModal);
    document.getElementById('btn-coat-add-cancel')?.addEventListener('click', closeCoatingAddModal);
    document.getElementById('btn-coat-add-save')?.addEventListener('click', () => {
      const date = document.getElementById('coat-add-date').value.trim();
      const line = document.getElementById('coat-add-line').value;
      const name = document.getElementById('coat-add-name').value.trim();
      const qty = parseNum(document.getElementById('coat-add-qty').value);
      const inspectDate = document.getElementById('coat-add-inspect').value.trim();
      const note = document.getElementById('coat-add-note').value.trim();
      if (!date || !name || qty <= 0) {
        if (typeof showToast === 'function') showToast('날짜, 품목명, 수량을 입력해 주세요.', 'warn');
        return;
      }
      if (!coatingData) loadLocalCoatingData();
      const ts = Date.now().toString(36);
      const isExit = line === '유도등반';
      const isDouble = !isExit && isDoubleSideCoatingItem(name);
      const sideMode = isDouble ? '양면' : '단면';
      coatingData.items.push(normalizeCoatingItem({
        id: `coat_${ts}`,
        date,
        pbaDate: '',
        pbaDone: false,
        botDate: (!isExit && isDouble) ? date : '',
        botDone: false,
        topDate: isExit ? '' : date,
        topDone: false,
        insDate: isExit ? date : '',
        insDone: false,
        reqDate: '',
        sideMode,
        line,
        name,
        qty,
        inspectDate,
        done: false,
        doneDate: '',
        note,
        requestId: ''
      }));
      scheduleSaveCoatingToDb();
      closeCoatingAddModal();
      renderCoatingPlanModule();
      if (typeof showToast === 'function') showToast(`코팅 일정이 추가되었습니다. (${sideMode})`);
    });

    document.getElementById('btn-coat-unassigned-toggle')?.addEventListener('click', () => {
      coatingUnassignedOpen = !coatingUnassignedOpen;
      try { localStorage.setItem(COATING_UNASSIGNED_OPEN_KEY, coatingUnassignedOpen ? '1' : '0'); } catch (e) { /* ignore */ }
      renderCoatingPlanModule();
    });

    document.getElementById('coating-unassigned-sidebar')?.addEventListener('click', (e) => {
      if (e.target.closest('#btn-coat-unassigned-hide')) {
        coatingUnassignedOpen = false;
        try { localStorage.setItem(COATING_UNASSIGNED_OPEN_KEY, '0'); } catch (err) { /* ignore */ }
        renderCoatingPlanModule();
        return;
      }
      const btn = e.target.closest('.btn-coat-assign-req');
      if (!btn) return;
      const reqId = btn.dataset.reqId;
      const reqObj = (typeof state !== 'undefined' && Array.isArray(state.calIssueCustomItems))
        ? state.calIssueCustomItems.find(x => String(x.id) === String(reqId))
        : null;
      if (reqObj) assignRequestToCoating(reqObj, reqObj.dateStr || reqObj.date);
    });

    const wrap = document.getElementById('coating-grid-wrap');
    if (wrap) {
      wrap.addEventListener('change', (e) => {
        if (e.target.id === 'coating-page-size') {
          const n = Number(e.target.value);
          coatingPageSize = (n === 50 || n === 100) ? n : 20;
          coatingPage = 1;
          try { localStorage.setItem(COATING_PAGE_SIZE_KEY, String(coatingPageSize)); } catch (err) { /* ignore */ }
          renderCoatingPlanModule();
          return;
        }
        if (e.target.id === 'coating-hide-done-chk') {
          coatingHideDone = !!e.target.checked;
          coatingPage = 1;
          try { localStorage.setItem(COATING_HIDE_DONE_KEY, coatingHideDone ? '1' : '0'); } catch (err) { /* ignore */ }
          renderCoatingPlanModule();
          return;
        }
        if (!coatingData) loadLocalCoatingData();
        const sideChk = e.target.closest('.coat-side-done-chk');
        if (sideChk) {
          const item = (coatingData.items || []).find(x => x.id === sideChk.dataset.coatId);
          if (item) {
            normalizeCoatingItem(item);
            const side = sideChk.dataset.side;
            if (side === 'ins') item.insDone = !!sideChk.checked;
            else if (side === 'pba') item.pbaDone = !!sideChk.checked;
            else if (side === 'bot' && item.sideMode === '양면') item.botDone = !!sideChk.checked;
            else if (side === 'top') item.topDone = !!sideChk.checked;
            syncRowCompletionState(item);
            scheduleSaveCoatingToDb();
            renderCoatingPlanModule();
          }
          return;
        }
        const chk = e.target.closest('.coat-done-chk');
        if (chk) {
          const item = (coatingData.items || []).find(x => x.id === chk.dataset.coatId);
          if (item) {
            normalizeCoatingItem(item);
            const nextDone = !!chk.checked;
            if (item.line === '유도등반') {
              item.insDone = nextDone;
            } else {
              item.pbaDone = nextDone;
              item.botDone = item.sideMode === '양면' ? nextDone : false;
              item.topDone = nextDone;
            }
            item.done = nextDone;
            item.doneDate = nextDone ? (typeof getTodayDateString === 'function' ? getTodayDateString() : '') : '';
            scheduleSaveCoatingToDb();
            renderCoatingPlanModule();
          }
          return;
        }
        const inp = e.target.closest('.coat-field-input');
        if (inp) {
          const item = (coatingData.items || []).find(x => x.id === inp.dataset.coatId);
          if (!item) return;
          normalizeCoatingItem(item);
          const fld = inp.dataset.field;
          if (item.done && fld !== 'note') {
            if (typeof showToast === 'function') showToast('완료된 코팅 건은 이동·수정할 수 없습니다.', 'warn');
            renderCoatingPlanModule();
            return;
          }
          if (fld === 'sideMode') {
            item.sideMode = inp.value === '양면' ? '양면' : '단면';
            if (item.sideMode === '단면') {
              if (!item.topDate && item.botDate) item.topDate = item.botDate;
              item.botDate = '';
              item.botDone = false;
            } else if (!item.botDate) {
              item.botDate = item.topDate || item.date || '';
            }
            syncRowCompletionState(item);
          } else {
            item[fld] = fld === 'qty' ? parseNum(inp.value) : inp.value.trim();
          }
          scheduleSaveCoatingToDb();
          renderCoatingPlanModule();
        }
      });

      let activePbaPopCleanup = null;
      let pbaHoverCloseTimer = null;
      let activePbaAnchorCell = null;
      const cancelPbaHoverClose = () => {
        if (pbaHoverCloseTimer) {
          clearTimeout(pbaHoverCloseTimer);
          pbaHoverCloseTimer = null;
        }
      };
      const closePbaLotPopover = () => {
        cancelPbaHoverClose();
        if (activePbaPopCleanup) {
          activePbaPopCleanup();
          activePbaPopCleanup = null;
        }
        activePbaAnchorCell = null;
        document.querySelectorAll('.coat-pba-popover').forEach(el => el.remove());
      };
      const schedulePbaHoverClose = () => {
        cancelPbaHoverClose();
        pbaHoverCloseTimer = setTimeout(() => {
          closePbaLotPopover();
        }, 220);
      };

      const openPbaLotPopover = (cell, assyCode, isHover = false) => {
        cancelPbaHoverClose();
        if (isHover && activePbaAnchorCell === cell && document.querySelector('.coat-pba-popover')) return;
        closePbaLotPopover();
        const info = buildPbaLotBalanceMap().get(assyCode);
        if (!info) {
          if (!isHover && typeof showToast === 'function') showToast(`${assyCode}에 등록된 SMT LOT가 없습니다.`, 'warn');
          return;
        }
        activePbaAnchorCell = cell;

        const pop = document.createElement('div');
        pop.className = 'smt-lot-assy-popover coat-pba-popover';
        pop.style.zIndex = '9850';
        pop.style.width = '320px';
        pop.style.maxHeight = 'none';
        pop.style.overflow = 'visible';

        const listHtml = info.recentLots.map(l => {
          const isCutoff = info.cutoff && info.cutoff.lotId === l.id;
          return `
            <div class="coat-pba-pop-row ${l.remain > 0 ? 'is-active' : 'is-done'}">
              <div style="min-width:0;flex:1;">
                <div style="display:flex;align-items:center;gap:6px;">
                  <strong style="font-size:12px;">${escHtml(l.lotNo)}</strong>
                  <span style="font-size:11px;color:#64748b;">${escHtml(l.prodDate || '-')}</span>
                  ${isCutoff ? '<span class="coat-pba-cutoff-badge">현재 기준</span>' : ''}
                </div>
                <div style="font-size:11px;color:${l.remain > 0 ? '#0369a1' : '#94a3b8'};font-weight:600;">
                  잔량 ${l.remain.toLocaleString()} / 생산 ${l.qty.toLocaleString()}EA
                </div>
              </div>
              <button type="button" class="btn btn-xs ${isCutoff ? 'btn-primary' : 'btn-outline'}" data-pba-cutoff="${escHtml(l.id)}" data-pba-lotno="${escHtml(l.lotNo)}" style="white-space:nowrap;font-size:11px;">
                이전 완료·이 로트부터
              </button>
            </div>
          `;
        }).join('');

        pop.innerHTML = `
          <div style="padding:6px 10px;border-bottom:1px solid var(--border-light,#e2e8f0);display:flex;justify-content:space-between;align-items:center;font-size:12px;font-weight:700;">
            <span>${escHtml(assyCode)} · 총 잔량 ${info.totalRemain.toLocaleString()}EA</span>
            ${info.cutoff ? `<button type="button" class="btn btn-xs btn-outline text-danger" data-pba-reset="1" style="font-size:10.5px;">기준 초기화</button>` : ''}
          </div>
          <div style="max-height:240px;overflow-y:auto;padding:4px;">${listHtml || '<div class="smt-lot-assy-pop-empty">SMT LOT 이력이 없습니다.</div>'}</div>
        `;
        document.body.appendChild(pop);

        const rect = cell.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const pw = pop.offsetWidth || 320;
        const ph = pop.offsetHeight || 260;
        const left = (rect.right + pw + 10 <= vw) ? rect.right + 2 : Math.max(8, rect.left - pw - 2);
        const top = Math.min(rect.top, Math.max(8, vh - ph - 8));
        pop.style.left = `${Math.max(8, left)}px`;
        pop.style.top = `${Math.max(8, top)}px`;

        pop.addEventListener('mouseenter', cancelPbaHoverClose);
        pop.addEventListener('mouseleave', schedulePbaHoverClose);

        pop.addEventListener('click', (ev) => {
          const cutBtn = ev.target.closest('[data-pba-cutoff]');
          if (cutBtn) {
            ev.preventDefault();
            if (!coatingData) loadLocalCoatingData();
            if (!coatingData.pbaLotCutoffs || typeof coatingData.pbaLotCutoffs !== 'object') {
              coatingData.pbaLotCutoffs = {};
            }
            const lotId = cutBtn.dataset.pbaCutoff;
            const lotNo = cutBtn.dataset.pbaLotno || '';
            coatingData.pbaLotCutoffs[assyCode] = {
              lotId,
              lotNo,
              baselineDoneQty: info.totalCoatDone,
              updatedAt: Date.now()
            };
            closePbaLotPopover();
            scheduleSaveCoatingToDb();
            renderCoatingPlanModule();
            if (typeof showToast === 'function') showToast(`${assyCode}: 이전 로트 완료처리 (${lotNo}부터 카운트)`);
            return;
          }
          const resetBtn = ev.target.closest('[data-pba-reset]');
          if (resetBtn) {
            ev.preventDefault();
            if (coatingData && coatingData.pbaLotCutoffs) {
              delete coatingData.pbaLotCutoffs[assyCode];
            }
            closePbaLotPopover();
            scheduleSaveCoatingToDb();
            renderCoatingPlanModule();
            if (typeof showToast === 'function') showToast(`${assyCode}: 로트 기준이 초기화되었습니다.`);
          }
        });

        const onDocDown = (ev) => {
          if (cell.contains(ev.target) || pop.contains(ev.target)) return;
          closePbaLotPopover();
        };
        const onKey = (ev) => {
          if (ev.key === 'Escape') closePbaLotPopover();
        };
        document.addEventListener('mousedown', onDocDown);
        document.addEventListener('keydown', onKey);
        activePbaPopCleanup = () => {
          document.removeEventListener('mousedown', onDocDown);
          document.removeEventListener('keydown', onKey);
        };
      };

      wrap.addEventListener('mouseover', (e) => {
        const cell = e.target.closest('.coat-pba-cell');
        if (!cell) return;
        if (e.relatedTarget && cell.contains(e.relatedTarget)) return;
        const assyCode = String(cell.dataset.coatAssy || '').trim();
        if (assyCode) openPbaLotPopover(cell, assyCode, true);
      });

      wrap.addEventListener('mouseout', (e) => {
        const cell = e.target.closest('.coat-pba-cell');
        if (!cell) return;
        if (e.relatedTarget && (cell.contains(e.relatedTarget) || (e.relatedTarget.closest && e.relatedTarget.closest('.coat-pba-popover')))) return;
        schedulePbaHoverClose();
      });

      wrap.addEventListener('click', (e) => {
        if (e.target.closest('.btn-coat-page-prev')) {
          if (coatingPage > 1) {
            coatingPage -= 1;
            renderCoatingPlanModule();
          }
          return;
        }
        if (e.target.closest('.btn-coat-page-next')) {
          coatingPage += 1;
          renderCoatingPlanModule();
          return;
        }
        const pageNumBtn = e.target.closest('.btn-coat-page-num');
        if (pageNumBtn) {
          coatingPage = Number(pageNumBtn.dataset.page) || 1;
          renderCoatingPlanModule();
          return;
        }
        const pbaCell = e.target.closest('.coat-pba-cell');
        if (pbaCell) {
          const assyCode = String(pbaCell.dataset.coatAssy || '').trim();
          if (assyCode) openPbaLotPopover(pbaCell, assyCode);
          return;
        }
        const datePick = e.target.closest('.coat-date-pick');
        if (datePick) {
          if (datePick.disabled) return;
          if (!coatingData) loadLocalCoatingData();
          const item = (coatingData.items || []).find(x => x.id === datePick.dataset.coatId);
          if (!item) return;
          normalizeCoatingItem(item);
          const fld = datePick.dataset.field;
          if (item.done || (fld === 'insDate' && item.insDone) || (fld === 'pbaDate' && item.pbaDone) || (fld === 'botDate' && (item.botDone || item.sideMode !== '양면')) || (fld === 'topDate' && item.topDone)) {
            if (typeof showToast === 'function') showToast('완료된 일정은 변경할 수 없습니다.', 'warn');
            return;
          }
          if (typeof window.openUnifiedDatePicker === 'function') {
            window.openUnifiedDatePicker({
              anchorEl: datePick,
              value: item[fld] || datePick.dataset.fullDate || '',
              defaultYear: coatingYear,
              onSelect: (ds) => {
                item[fld] = ds;
                item.date = item.line === '유도등반' ? (item.insDate || item.reqDate || '') : (item.topDate || item.botDate || item.pbaDate || item.reqDate || '');
                scheduleSaveCoatingToDb();
                renderCoatingPlanModule();
              }
            });
          }
          return;
        }
        const delBtn = e.target.closest('.btn-coat-del');
        if (!delBtn) return;
        if (!coatingData) loadLocalCoatingData();
        const item = (coatingData.items || []).find(x => x.id === delBtn.dataset.coatId);
        if (!item) return;
        if (item.done) {
          if (typeof showToast === 'function') showToast('완료된 코팅 건은 삭제할 수 없습니다.', 'warn');
          return;
        }
        coatingData.items = coatingData.items.filter(x => x.id !== item.id);
        scheduleSaveCoatingToDb();
        renderCoatingPlanModule();
      });
    }
  }

  function moveCoatingDateFromCalendar(coatId, targetDate, side = '') {
    if (!coatingData) loadLocalCoatingData();
    const item = (coatingData.items || []).find(x => x.id === coatId);
    if (!item) return false;
    normalizeCoatingItem(item);
    const s = String(side || '').toLowerCase();
    if (item.done || (s === 'ins' && item.insDone) || (s === 'pba' && item.pbaDone) || (s === 'bot' && item.botDone) || (s === 'top' && item.topDone)) {
      if (typeof showToast === 'function') showToast('완료된 일정은 이동할 수 없습니다.', 'warn');
      return false;
    }
    if (item.line === '유도등반' || s === 'ins') {
      item.insDate = targetDate;
      item.date = targetDate;
    } else if (s === 'pba') {
      item.pbaDate = targetDate;
    } else if (s === 'bot' && item.sideMode === '양면') {
      item.botDate = targetDate;
    } else if (s === 'top') {
      item.topDate = targetDate;
      item.date = targetDate;
    } else {
      item.date = targetDate;
      item.topDate = targetDate;
    }
    scheduleSaveCoatingToDb();
    return true;
  }

  function formatInspectMmDd(val) {
    const s = String(val || '').trim();
    if (!s) return '';
    const m1 = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (m1) return `${String(Number(m1[2])).padStart(2, '0')}/${String(Number(m1[3])).padStart(2, '0')}`;
    const m2 = s.match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (m2) return `${String(Number(m2[1])).padStart(2, '0')}/${String(Number(m2[2])).padStart(2, '0')}`;
    return s;
  }

  function calcWorkdayOffsetDate(issueDateStr, offsetDays = -7) {
    const s = String(issueDateStr || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    const [y, m, d] = s.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + offsetDays);
    const fmt = (dateObj) => {
      const yy = dateObj.getFullYear();
      const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
      const dd = String(dateObj.getDate()).padStart(2, '0');
      return `${yy}-${mm}-${dd}`;
    };
    for (let i = 0; i < 30; i++) {
      const ds = fmt(dt);
      let isOff = false;
      if (typeof window.getAttendanceDayStatus === 'function') {
        isOff = !!window.getAttendanceDayStatus(ds)?.isOffDay;
      } else {
        const dow = dt.getDay();
        isOff = (dow === 0 || dow === 6);
      }
      if (!isOff) return ds;
      dt.setDate(dt.getDate() - 1);
    }
    return fmt(dt);
  }

  function syncFromIssueItems(issueItems) {
    if (!coatingData) loadLocalCoatingData();
    if (!Array.isArray(coatingData.items)) coatingData.items = [];

    const validIssue = (Array.isArray(issueItems) ? issueItems : []).filter(it =>
      it && it.id && (it.lineName === '감지기반' || it.lineName === '유도등반') && !isNonCoatingItemName(it.name) && /^\d{4}-\d{2}-\d{2}$/.test(String(it.dateStr || ''))
    );
    const validIds = new Set(validIssue.map(it => it.id));

    // 자재요청에서 삭제되었거나 비코팅 품목(비콘·PBL류)으로 전환된 건 정리
    let changed = false;
    const nextItems = coatingData.items.filter(c => {
      if (c && typeof c.requestId === 'string' && c.requestId.startsWith('cissue_') && !validIds.has(c.requestId)) {
        if (!c.done || isNonCoatingItemName(c.name)) {
          changed = true;
          return false;
        }
      }
      return true;
    });

    validIssue.forEach(it => {
      const nameStr = String(it.name || '').trim();
      if (!nameStr) return;
      const smtMatch = resolveSmtModelMatch(nameStr);
      const assyCodeStr = smtMatch ? smtMatch.code : '';
      const isExit = it.lineName === '유도등반';
      const isDouble = !isExit && isDoubleSideCoatingItem(nameStr);
      const sideMode = isDouble ? '양면' : '단면';
      const qtyVal = parseNum(it.qty);
      const inspStr = formatInspectYmd(it.inspectDate || '', String(it.dateStr || '').trim());
      const lotStr = String(it.lotNo || '').trim();
      const issueDate = String(it.dateStr || '').trim();
      const calcPbaDate = isExit ? '' : calcWorkdayOffsetDate(issueDate, -14);
      const calcCoatDate = calcWorkdayOffsetDate(issueDate, -7);

      let unified = nextItems.find(c => c && c.id === `coat_req_${it.id}`);
      const legacyNonDone = nextItems.filter(c => c && c.requestId === it.id && c.id !== `coat_req_${it.id}` && !c.done);
      if (legacyNonDone.length > 0) {
        const legacySet = new Set(legacyNonDone.map(c => c.id));
        for (let i = nextItems.length - 1; i >= 0; i--) {
          if (legacySet.has(nextItems[i]?.id)) nextItems.splice(i, 1);
        }
        changed = true;
      }

      if (unified) {
        normalizeCoatingItem(unified);
        if (!unified.done) {
          if (unified.line !== it.lineName) { unified.line = it.lineName; changed = true; }
          if (unified.name !== nameStr) { unified.name = nameStr; changed = true; }
          if ((unified.assyCode || '') !== assyCodeStr) { unified.assyCode = assyCodeStr; changed = true; }
          if (parseNum(unified.qty) !== qtyVal) { unified.qty = qtyVal; changed = true; }
          if ((unified.inspectDate || '') !== inspStr) { unified.inspectDate = inspStr; changed = true; }
          if ((unified.lotNo || '') !== lotStr) { unified.lotNo = lotStr; changed = true; }
          if ((unified.reqDate || '') !== issueDate) { unified.reqDate = issueDate; changed = true; }
          if (unified.sideMode !== sideMode) {
            unified.sideMode = sideMode;
            if (sideMode === '단면') {
              unified.botDate = '';
              unified.botDone = false;
            }
            changed = true;
          }
          if (isExit) {
            if (!unified.insDone && (!unified.insDate || unified.insDate === (unified.sourceCoatDate || '') || unified.insDate === (unified.sourceIssueDate || ''))) {
              if (unified.insDate !== calcCoatDate) { unified.insDate = calcCoatDate; changed = true; }
            }
            unified.pbaDate = '';
            unified.botDate = '';
            unified.topDate = '';
            unified.date = unified.insDate || issueDate;
          } else {
            if (!unified.pbaDone && (!unified.pbaDate || unified.pbaDate === (unified.sourcePbaDate || ''))) {
              if (unified.pbaDate !== calcPbaDate) { unified.pbaDate = calcPbaDate; changed = true; }
            }
            if (sideMode === '양면' && !unified.botDone && (!unified.botDate || unified.botDate === (unified.sourceCoatDate || '') || unified.botDate === (unified.sourceIssueDate || ''))) {
              if (unified.botDate !== calcCoatDate) { unified.botDate = calcCoatDate; changed = true; }
            }
            if (!unified.topDone && (!unified.topDate || unified.topDate === (unified.sourceCoatDate || '') || unified.topDate === (unified.sourceIssueDate || ''))) {
              if (unified.topDate !== calcCoatDate) { unified.topDate = calcCoatDate; changed = true; }
            }
            unified.date = unified.topDate || unified.botDate || unified.pbaDate || issueDate;
          }
          unified.sourceIssueDate = issueDate;
          unified.sourcePbaDate = calcPbaDate;
          unified.sourceCoatDate = calcCoatDate;
          syncRowCompletionState(unified);
        }
      } else {
        const hasDoneLegacy = nextItems.some(c => c && c.requestId === it.id && c.done);
        if (!hasDoneLegacy) {
          nextItems.push({
            id: `coat_req_${it.id}`,
            date: calcCoatDate,
            reqDate: issueDate,
            pbaDate: calcPbaDate,
            pbaDone: false,
            botDate: (!isExit && isDouble) ? calcCoatDate : '',
            botDone: false,
            topDate: isExit ? '' : calcCoatDate,
            topDone: false,
            insDate: isExit ? calcCoatDate : '',
            insDone: false,
            sideMode,
            sourceIssueDate: issueDate,
            sourcePbaDate: calcPbaDate,
            sourceCoatDate: calcCoatDate,
            line: it.lineName,
            name: nameStr,
            assyCode: assyCodeStr,
            qty: qtyVal,
            inspectDate: inspStr,
            lotNo: lotStr,
            done: false,
            doneDate: '',
            note: '',
            requestId: it.id
          });
          changed = true;
        }
      }
    });

    if (changed) {
      coatingData.items = nextItems;
      scheduleSaveCoatingToDb();
      if (document.getElementById('tab-coating-plan')?.classList.contains('active')) {
        renderCoatingPlanModule();
      }
    }
    return changed;
  }

  window.CoatingPlanModule = {
    loadLocal: loadLocalCoatingData,
    loadFromDb: loadCoatingFromDb,
    render: renderCoatingPlanModule,
    saveToDb: saveCoatingToDb,
    isSaveInFlight: () => !!_coatSaveInFlight,
    applyRemoteData: applyRemoteCoatingData,
    getItems: () => {
      if (!coatingData) loadLocalCoatingData();
      return coatingData.items || [];
    },
    moveItemDate: moveCoatingDateFromCalendar,
    syncFromIssueItems,
    isRequestDone: (reqId) => {
      if (!reqId) return false;
      if (!coatingData) loadLocalCoatingData();
      const matched = (coatingData.items || []).filter(x => x && x.requestId === reqId);
      return matched.length > 0 && matched.every(x => !!x.done);
    }
  };
})();
