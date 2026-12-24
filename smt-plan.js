/**
 * SMT 생산계획 모듈 (tab-smt-plan)
 * - 좌측 B~D열(Model, ASSY CODE, PCB) 고정, F~L열(Model 정보) 펼침/숨김
 * - 상단 연도/월 선택 시 우측에 해당 월 1일~말일 일자별 그리드 표시
 * - M(당월 발주), N(익월 발주), O(당월 생산수량) 직접 입력, P(가동시간) = O / K(EA/1h) 자동 계산
 * - 모델 등록/수정/삭제 팝업 모달 및 엑셀 73개 기본 모델 내장
 */
(function () {
  'use strict';

  const SMT_STORAGE_KEY = 'pms_smt_plan_v1';
  const SMT_EXCEL_SEED_VERSION = '202701_v2';

  // 엑셀 '12월' 시트 5~77행 기준 2026년 12월 기본 계획·실적·일별 수량
  const DEFAULT_SMT_MONTHLY = {
    '2026-12': {
      availCur: 290,
      availNext: 200,
      rows: {
        'smt_m_01': { orderCur:'', orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{7:3000}, dailyColors:{7:'done'} },
        'smt_m_02': { orderCur:9000, orderNext:6000, prodCur:9000, prodNext:'', plan:9000, actual:9000, daily:{7:9000}, dailyColors:{7:'done'} },
        'smt_m_03': { orderCur:15000, orderNext:24000, prodCur:30000, prodNext:'', plan:30000, actual:18000, daily:{8:18000,24:3000,28:9000}, dailyColors:{} },
        'smt_m_04': { orderCur:3000, orderNext:6000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{8:6000}, dailyColors:{8:'done'} },
        'smt_m_05': { orderCur:18000, orderNext:18000, prodCur:24000, prodNext:'', plan:24000, actual:18000, daily:{9:18000,24:6000}, dailyColors:{} },
        'smt_m_10': { orderCur:21000, orderNext:15000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_12': { orderCur:18000, orderNext:27000, prodCur:12000, prodNext:'', plan:12000, actual:'', daily:{22:1000,23:10000,24:1000}, dailyColors:{} },
        'smt_m_13': { orderCur:33000, orderNext:30000, prodCur:33600, prodNext:'', plan:33600, actual:16800, daily:{7:16800,21:9000,22:7800}, dailyColors:{7:'done'} },
        'smt_m_14': { orderCur:'', orderNext:500, prodCur:500, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:300, orderNext:600, prodCur:600, prodNext:'', plan:600, actual:600, daily:{15:600}, dailyColors:{} },
        'smt_m_16': { orderCur:1500, orderNext:1500, prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{14:1500}, dailyColors:{} },
        'smt_m_17': { orderCur:3900, orderNext:2400, prodCur:3700, prodNext:'', plan:3700, actual:2700, daily:{14:2700}, dailyColors:{} },
        'smt_m_19': { orderCur:'', orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{15:500}, dailyColors:{} },
        'smt_m_20': { orderCur:1500, orderNext:2500, prodCur:2500, prodNext:'', plan:2500, actual:2500, daily:{15:2000}, dailyColors:{} },
        'smt_m_21': { orderCur:1000, orderNext:1000, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{14:500,15:500}, dailyColors:{} },
        'smt_m_22': { orderCur:1000, orderNext:2500, prodCur:2500, prodNext:'', plan:2500, actual:1500, daily:{12:1000,14:500}, dailyColors:{} },
        'smt_m_23': { orderCur:1000, orderNext:2500, prodCur:4800, prodNext:'', plan:4800, actual:4800, daily:{16:4800}, dailyColors:{} },
        'smt_m_27': { orderCur:4000, orderNext:5000, prodCur:6000, prodNext:'', plan:6000, actual:5000, daily:{9:2000,10:3000}, dailyColors:{} },
        'smt_m_28': { orderCur:11000, orderNext:10000, prodCur:11000, prodNext:'', plan:11000, actual:6000, daily:{10:2000,11:4000}, dailyColors:{} },
        'smt_m_35': { orderCur:1500, orderNext:2000, prodCur:6000, prodNext:'', plan:6000, actual:'', daily:{18:3000,19:3000}, dailyColors:{} },
        'smt_m_36': { orderCur:400, orderNext:350, prodCur:500, prodNext:'', plan:500, actual:'', daily:{17:500}, dailyColors:{} },
        'smt_m_37': { orderCur:400, orderNext:350, prodCur:500, prodNext:'', plan:500, actual:'', daily:{16:500}, dailyColors:{} },
        'smt_m_38': { orderCur:350, orderNext:150, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_49': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:'', daily:{18:200}, dailyColors:{} },
        'smt_m_50': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:'', daily:{17:200}, dailyColors:{} },
        'smt_m_51': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:'', daily:{17:200}, dailyColors:{} },
        'smt_m_52': { orderCur:'', orderNext:300, prodCur:300, prodNext:'', plan:300, actual:'', daily:{17:300}, dailyColors:{} },
        'smt_m_53': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:'', daily:{17:200}, dailyColors:{} },
        'smt_m_54': { orderCur:'', orderNext:300, prodCur:300, prodNext:'', plan:300, actual:'', daily:{18:300}, dailyColors:{} },
        'smt_m_55': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:'', daily:{17:200}, dailyColors:{} },
        'smt_m_56': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:'', daily:{17:200}, dailyColors:{} },
        'smt_m_59': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} }
      }
    },
    '2027-01': {
      availCur: 230,
      availNext: 200,
      rows: {
        'smt_m_01': { orderCur:3000, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_02': { orderCur:6000, orderNext:3000, prodCur:3000, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_03': { orderCur:24000, orderNext:9000, prodCur:9000, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_04': { orderCur:6000, orderNext:6000, prodCur:6000, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_05': { orderCur:18000, orderNext:12000, prodCur:12000, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_10': { orderCur:6000, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_12': { orderCur:30000, orderNext:24000, prodCur:24000, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_13': { orderCur:30000, orderNext:18000, prodCur:18000, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_14': { orderCur:500, orderNext:2000, prodCur:2004, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:600, orderNext:600, prodCur:600, prodNext:'', plan:'', actual:'', daily:{12:600}, dailyColors:{} },
        'smt_m_16': { orderCur:500, orderNext:2000, prodCur:2000, prodNext:'', plan:'', actual:'', daily:{12:1000}, dailyColors:{} },
        'smt_m_17': { orderCur:2400, orderNext:900, prodCur:1900, prodNext:'', plan:'', actual:'', daily:{11:1900}, dailyColors:{} },
        'smt_m_20': { orderCur:2500, orderNext:3000, prodCur:3000, prodNext:'', plan:'', actual:'', daily:{13:2500}, dailyColors:{} },
        'smt_m_21': { orderCur:1000, orderNext:1000, prodCur:1000, prodNext:'', plan:'', actual:'', daily:{12:1000}, dailyColors:{} },
        'smt_m_22': { orderCur:2500, orderNext:3000, prodCur:4000, prodNext:'', plan:'', actual:'', daily:{8:500,9:1000,11:500}, dailyColors:{} },
        'smt_m_23': { orderCur:2500, orderNext:3000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:4000, orderNext:2000, prodCur:3000, prodNext:'', plan:'', actual:'', daily:{5:3000}, dailyColors:{} },
        'smt_m_28': { orderCur:10000, orderNext:2000, prodCur:7000, prodNext:'', plan:'', actual:'', daily:{6:2500,7:2500,8:2000}, dailyColors:{} },
        'smt_m_35': { orderCur:2500, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:300, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:300, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:300, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_40': { orderCur:50, orderNext:'', prodCur:300, prodNext:'', plan:300, actual:'', daily:{}, dailyColors:{} },
        'smt_m_49': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:'', daily:{}, dailyColors:{} },
        'smt_m_50': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_51': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_52': { orderCur:300, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_53': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_54': { orderCur:300, orderNext:'', prodCur:300, prodNext:'', plan:300, actual:'', daily:{}, dailyColors:{} },
        'smt_m_55': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_56': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} }
      }
    }
  };

  // 엑셀 '12월' 시트 5~77행 기준 기본 모델 73건
  const DEFAULT_SMT_MODELS = [
    { id: 'smt_m_01', model: '일반 차동식(방수형)', code: '905-A008S', pcb: 'DCFW-70,DCRW-V1.10', score: 24, array: 12, st: 2.8, mt: 33.6, aoi: 36.0, item: 38 },
    { id: 'smt_m_02', model: '일반 정온식(방수형)', code: '905-A010S', pcb: 'DCFW-70,DCRW-V1.10', score: 24, array: 12, st: 2.8, mt: 33.6, aoi: 36.0, item: 38 },
    { id: 'smt_m_03', model: '일반감지기 차동식', code: '905-A007S', pcb: 'MP-D1CFS_70/D1CRS-V1.10', score: 25, array: 12, st: 2.8, mt: 33.6, aoi: 32.0, item: 45 },
    { id: 'smt_m_04', model: '일반감지기 정온식', code: '905-A006S', pcb: 'MP-D1CFS_70/D1CRS-V1.10', score: 25, array: 12, st: 2.8, mt: 33.6, aoi: 32.0, item: 45 },
    { id: 'smt_m_05', model: '일반감지기 광전식', code: '905-A005S', pcb: 'MP-D1CPS-V1.10', score: 32, array: 12, st: 3.2, mt: 38.4, aoi: 33.0, item: 47 },
    { id: 'smt_m_06', model: '주소형 차동식', code: '905-A015S', pcb: 'D3TRW,D3TFW-70-V1.00', score: 42, array: 12, st: 3.8, mt: 45.6, aoi: null, item: null },
    { id: 'smt_m_07', model: '주소형 정온식', code: '905-A014S', pcb: 'D3TRW,D3TFW-70-V1.00', score: 40, array: 12, st: 3.8, mt: 45.6, aoi: null, item: null },
    { id: 'smt_m_08', model: '주소형 광전식', code: '905-A016S', pcb: 'D3TPS-V1.00', score: 56, array: 12, st: 5.0, mt: 60.0, aoi: null, item: null },
    { id: 'smt_m_09', model: 'AN정온식, X2', code: '905-A004S', pcb: 'X2-AN-V1-R4', score: 47, array: 12, st: 4.8, mt: 57.6, aoi: 52.0, item: 49 },
    { id: 'smt_m_10', model: 'AN정온식(방수형)', code: '905-A019S', pcb: 'D3CFS-70-V1.00(PSR : 청색)', score: 40, array: 12, st: 3.7, mt: 43.0, aoi: 41.0, item: null },
    { id: 'smt_m_11', model: 'AN광전식, X2', code: '905-A003S', pcb: 'X2-AN-V1-R4', score: 61, array: 12, st: 5.8, mt: 70.0, aoi: 62.0, item: 70 },
    { id: 'smt_m_12', model: 'AN정온식(S/W X)', code: '905-A017S', pcb: 'D3CFS-70-V1.00', score: 40, array: 12, st: 3.7, mt: 44.0, aoi: 42.0, item: null },
    { id: 'smt_m_13', model: 'AN광전식(S/W X)', code: '905-A018S', pcb: 'D3TPS-V1.00', score: 56, array: 12, st: 4.5, mt: 54.0, aoi: 46.0, item: null },
    { id: 'smt_m_14', model: 'Isolator(Base)', code: '905-A009S', pcb: 'DBI-V1.00', score: 53, array: 6, st: 7.0, mt: 42.0, aoi: 31.0, item: 24 },
    { id: 'smt_m_15', model: '유도등(피벽소)', code: '906-A026S', pcb: 'L2ESW_V1.0', score: 90, array: 2, st: 17.0, mt: 34.0, aoi: 32.0, item: null },
    { id: 'smt_m_16', model: '유도등(피벽중)', code: '906-A023S', pcb: 'L2EMW-V1.0', score: 93, array: 2, st: 18.0, mt: 36.0, aoi: 35.0, item: 53 },
    { id: 'smt_m_17', model: '유도등(피천중)-F', code: '906-A040S', pcb: 'L3H(E)MC-10-V1.0', score: 97, array: 4, st: 15.0, mt: 60.0, aoi: 32.0, item: 54 },
    { id: 'smt_m_18', model: '유도등(피천소)', code: '906-A031S', pcb: 'L2ESC-10-V1.0(BOT+TOP)', score: 86, array: 4, st: 20.0, mt: 74.0, aoi: 66.0, item: 48 },
    { id: 'smt_m_19', model: '유도등(복벽소)', code: '906-A027S', pcb: 'L2CSW_V1.0', score: 92, array: 2, st: 17.0, mt: 34.0, aoi: 32.0, item: null },
    { id: 'smt_m_20', model: '유도등(계벽소)', code: '906-A024S', pcb: 'L2SSW_V1.0', score: 95, array: 2, st: 17.0, mt: 34.0, aoi: 32.0, item: null },
    { id: 'smt_m_21', model: '유도등(거벽중)', code: '906-A025S', pcb: 'L2HMW-V1.0', score: 102, array: 2, st: 18.0, mt: 36.0, aoi: 34.0, item: null },
    { id: 'smt_m_22', model: '음성(벽부중형)-Main', code: '906-A038S', pcb: '', score: 162, array: 1, st: 40.0, mt: 40.0, aoi: 40.0, item: null },
    { id: 'smt_m_23', model: '음성(벽부중형)-LED', code: '906-G017S', pcb: '', score: 10, array: 24, st: 1.7, mt: 40.0, aoi: 32.0, item: null },
    { id: 'smt_m_24', model: '와이드유도등(음성점멸)', code: '906-A030S', pcb: 'L2EWW_13', score: 76, array: 4, st: 10.5, mt: 42.0, aoi: 32.0, item: null },
    { id: 'smt_m_25', model: '와이드유도등(Main)', code: '906-A022S', pcb: 'L1EWW_11_MAIN', score: 77, array: 5, st: 17.0, mt: 85.0, aoi: 44.0, item: null },
    { id: 'smt_m_26', model: '와이드유도등(LED)', code: '906-G016S', pcb: 'L1EWW_11_LED-V1.00', score: 24, array: 16, st: 3.2, mt: 48.0, aoi: 43.0, item: 2 },
    { id: 'smt_m_27', model: '중계기 2회로,V5', code: '903-A014S', pcb: 'M2GIO_22_44-V5 2022.10.06', score: 131, array: 8, st: 11.0, mt: 88.0, aoi: 40.0, item: 44 },
    { id: 'smt_m_28', model: '중계기 4회로,V5', code: '903-A015S', pcb: 'M2GIO_22_44-V5 2022.10.06', score: 207, array: 8, st: 16.5, mt: 132.0, aoi: 48.0, item: 44 },
    { id: 'smt_m_29', model: '중계기 2회로(단선단락)', code: '903-A019S', pcb: 'M4AIO_22/44-V1.00', score: 160, array: 8, st: 18.0, mt: 144.0, aoi: 40.0, item: null },
    { id: 'smt_m_30', model: '중계기 4회로(단선단락)', code: '903-A020S', pcb: 'M4AIO_22/44-V1.00', score: 246, array: 8, st: 24.0, mt: 192.0, aoi: 48.0, item: null },
    { id: 'smt_m_31', model: '태극 발신기 4단자', code: '908-G001S', pcb: 'PL-SET-LED', score: 4, array: 24, st: 1.7, mt: 40.0, aoi: null, item: null },
    { id: 'smt_m_32', model: 'Isolator(M3II-10)', code: '903-A004S', pcb: 'MAIN(Boottom)', score: 64, array: 2, st: 7.5, mt: 50.0, aoi: null, item: 28 },
    { id: 'smt_m_33', model: 'Isolator(M3II-10)', code: '903-H001S', pcb: 'SUB(TOP)', score: 3, array: 10, st: 4.4, mt: 120.0, aoi: null, item: 2 },
    { id: 'smt_m_34', model: '시각경보기(동조기)', code: '910-A002S', pcb: 'B2MXX30_V1.1', score: 38, array: 8, st: 12.0, mt: 96.0, aoi: null, item: 23 },
    { id: 'smt_m_35', model: '시각경보기(동기식)', code: '910-A001S', pcb: 'B2XLX45_V1.1', score: 29, array: 6, st: 9.0, mt: 50.0, aoi: 24.0, item: 19 },
    { id: 'smt_m_36', model: '중계반T4G', code: '902-A007S', pcb: 'T4G-MAIN-V1.00(중계반)', score: 539, array: 1, st: 75.0, mt: 75.0, aoi: 33.0, item: 58 },
    { id: 'smt_m_37', model: '중계반T4G', code: '902-E006S', pcb: 'T4G-FRONT-V1.00(중계반)', score: 103, array: 2, st: 20.0, mt: 60.0, aoi: 24.0, item: 29 },
    { id: 'smt_m_38', model: '소방전원공급장치', code: '904-A006S', pcb: 'MAIN, P-20A (V1.12)', score: 204, array: 1, st: 35.0, mt: 35.0, aoi: 30.0, item: 73 },
    { id: 'smt_m_39', model: '소방전원공급장치', code: '904-E006S', pcb: 'P1-20-FRONT', score: 48, array: 3, st: null, mt: null, aoi: null, item: null },
    { id: 'smt_m_40', model: '5A 소방전원공급장치', code: '904-A007S', pcb: '5A 전원반 MAIN', score: 168, array: 2, st: 25.0, mt: 50.0, aoi: 30.0, item: null },
    { id: 'smt_m_41', model: '5A 소방전원공급장치', code: '929-A002S', pcb: '5A 전원반 ROUT16', score: 155, array: 2, st: 30.0, mt: 60.0, aoi: null, item: null },
    { id: 'smt_m_42', model: '주소입력기-Main', code: '929-A001S', pcb: 'W3A-MAIN-V1.00', score: 160, array: 1, st: 60.0, mt: 60.0, aoi: 24.0, item: 66 },
    { id: 'smt_m_43', model: '주소입력기-KEY', code: '929-D001S', pcb: 'W3A-KEY-V1.00', score: 28, array: 3, st: 50.0, mt: 50.0, aoi: 15.0, item: 4 },
    { id: 'smt_m_44', model: 'RS-485 Repeater', code: '914-A001S', pcb: 'MAIN (V1.1)', score: 62, array: 2, st: 24.0, mt: 48.0, aoi: null, item: 21 },
    { id: 'smt_m_45', model: 'P형 수신기', code: '901-A007S', pcb: 'F3PCE-MAIN', score: 347, array: 1, st: 50.0, mt: 50.0, aoi: null, item: null },
    { id: 'smt_m_46', model: 'P형 수신기', code: '901-F019S', pcb: 'F3PCE-IO(BOT+TOP)', score: 950, array: 1, st: 100.0, mt: 100.0, aoi: null, item: null },
    { id: 'smt_m_47', model: 'P형 수신기', code: '901-F020S', pcb: 'F3PCE-PUMP', score: 334, array: 1, st: 50.0, mt: 50.0, aoi: null, item: null },
    { id: 'smt_m_48', model: 'P형 수신기', code: '901-D002S', pcb: 'F3PCE-PUMP_CONTROL', score: 145, array: 2, st: 36.0, mt: 36.0, aoi: null, item: null },
    { id: 'smt_m_49', model: 'GT1_R형 수신기', code: '900-A004S', pcb: 'GT1-MAIN-V1.00', score: 582, array: 1, st: 115.0, mt: 100.0, aoi: null, item: null },
    { id: 'smt_m_50', model: 'GT1_R형 수신기', code: '900-C006S', pcb: 'GT1-DLD-V1.00', score: 426, array: 1, st: 65.0, mt: 55.0, aoi: null, item: null },
    { id: 'smt_m_51', model: 'GT1_R형 수신기', code: '900-C007S', pcb: 'GT1-NIM-V1.00', score: 292, array: 1, st: 45.0, mt: 40.0, aoi: null, item: null },
    { id: 'smt_m_52', model: 'GT1_R형 수신기', code: '900-C009S', pcb: 'GT1-PUMP-V1.00', score: 263, array: 1, st: 50.0, mt: 45.0, aoi: null, item: null },
    { id: 'smt_m_53', model: 'GT1_R형 수신기', code: '900-C008S', pcb: 'GT1-ROUT-V1.00', score: 319, array: 1, st: 45.0, mt: 40.0, aoi: null, item: null },
    { id: 'smt_m_54', model: 'GT1_R형 수신기', code: '900-B007S', pcb: 'GT1-POWER-V1.00', score: 288, array: 1, st: 50.0, mt: 40.0, aoi: null, item: null },
    { id: 'smt_m_55', model: 'GT1_R형 수신기', code: '900-E001S', pcb: 'GT1-BUZSW-V1.00', score: 24, array: 2, st: 20.0, mt: 15.0, aoi: null, item: null },
    { id: 'smt_m_56', model: 'GT1_R형 수신기', code: '900-F019S', pcb: 'GT1-PUMP-TERMINAL-V1.00', score: 18, array: 3, st: 15.0, mt: 10.0, aoi: null, item: null },
    { id: 'smt_m_57', model: '무선통신장치(국내용+베트남)', code: '905-A026S', pcb: '무선 정온식(베트남)', score: 50, array: 5, st: 9.2, mt: 46.0, aoi: null, item: null },
    { id: 'smt_m_58', model: '무선통신장치(국내용+베트남)', code: '905-A025S', pcb: '무선 광전식(베트남)', score: 80, array: 5, st: 10.4, mt: 52.0, aoi: null, item: null },
    { id: 'smt_m_59', model: '임시소방시설', code: '915-A001S', pcb: '비상경보장치', score: 241, array: 1, st: 40.0, mt: 35.0, aoi: null, item: null },
    { id: 'smt_m_60', model: '임시소방시설', code: '905-A022S', pcb: '무선중계기-2차 MP', score: 76, array: 3, st: 24.0, mt: null, aoi: null, item: null },
    { id: 'smt_m_61', model: '임시소방시설', code: '901-B008S', pcb: '무선경보표시기-Power', score: 274, array: 1, st: 45.0, mt: null, aoi: null, item: null },
    { id: 'smt_m_62', model: '임시소방시설', code: '900-E002S', pcb: '무선경보표시기-Main', score: 226, array: 1, st: 50.0, mt: null, aoi: null, item: null },
    { id: 'smt_m_63', model: 'R형 RED BOX 수신기', code: '900-A003S', pcb: 'F3RV-Main', score: 367, array: 1, st: 130.0, mt: 130.0, aoi: null, item: null },
    { id: 'smt_m_64', model: 'R형 RED BOX 수신기', code: '900-B006S', pcb: 'F3RV-SPM', score: 516, array: 1, st: 150.0, mt: 150.0, aoi: null, item: null },
    { id: 'smt_m_65', model: 'R형 RED BOX 수신기', code: '900-D007S', pcb: 'F3RV-Switch', score: 56, array: 3, st: 30.0, mt: 90.0, aoi: null, item: null },
    { id: 'smt_m_66', model: '수동조작함(스프링클러)', code: '907-A008S', pcb: 'S3SS(F)E-Main-V1.00', score: 33, array: 2, st: 30.0, mt: 60.0, aoi: null, item: null },
    { id: 'smt_m_67', model: '베트남 무선 통신장치', code: '903-A016S', pcb: '1회로 중계기', score: null, array: 10, st: 6.0, mt: null, item: null },
    { id: 'smt_m_68', model: '베트남 무선 통신장치', code: '905-Z001S', pcb: '주소형 리모트 인디케이터', score: 34, array: 10, st: 4.2, mt: 42.0, aoi: null, item: null },
    { id: 'smt_m_69', model: '베트남 무선 통신장치', code: '900-B008S', pcb: '베트남 무선 수신기(Power)', score: null, array: 1, st: null, mt: null, aoi: null, item: null },
    { id: 'smt_m_70', model: '베트남 무선 통신장치', code: '900-E003S', pcb: '베트남 무선 수신기(Front)', score: null, array: 1, st: null, mt: null, aoi: null, item: null },
    { id: 'smt_m_71', model: '베트남 무선 통신장치', code: '908-A006S', pcb: '베트남 무선 발신기(BOT+TOP)', score: null, array: 8, st: null, mt: null, aoi: null, item: null },
    { id: 'smt_m_72', model: '베트남 무선 통신장치', code: '903-A018S', pcb: '베트남 무선 중계기(단면)', score: null, array: 3, st: null, mt: null, aoi: null, item: null },
    { id: 'smt_m_73', model: '베트남 무선 통신장치', code: '910-A007S', pcb: '베트남 무선 혼&스트로브(BOT+TOP)', score: null, array: 3, st: null, mt: null, aoi: null, item: null }
  ];

  const SMT_INFO_COLS = [
    { key: 'score', label: '점수', width: 42, fmt: m => m.score ?? '' },
    { key: 'array', label: 'Array', width: 42, fmt: m => m.array ?? '' },
    { key: 'st', label: 'ST', width: 42, fmt: m => m.st != null ? Number(m.st).toFixed(1) : '' },
    { key: 'mt', label: 'M/T', width: 46, fmt: m => m.mt != null ? Number(m.mt).toFixed(1) : '' },
    { key: 'aoi', label: 'AOI', width: 44, fmt: m => m.aoi != null ? Number(m.aoi).toFixed(1) : '' },
    { key: 'ea1h', label: 'EA/1h', width: 52, isBold: true, color: '#0369a1', fmt: (m, ea1h) => ea1h > 0 ? Math.round(ea1h).toLocaleString() : '-' },
    { key: 'item', label: 'Item', width: 42, fmt: m => m.item ?? '' }
  ];

  // 열 숨김 그룹: 1.modelInfo, 2.orders, 3.prodCur, 4.prodNext, 5.plan, 6.actual, 7.remain
  const SMT_HIDE_GROUP_KEYS = ['modelInfo', 'orders', 'prodCur', 'prodNext', 'plan', 'actual', 'remain'];
  const SMT_HIDDEN_GROUPS_KEY = 'pms_smt_hidden_groups_v1';

  function loadSmtHiddenGroups() {
    try {
      const raw = localStorage.getItem(SMT_HIDDEN_GROUPS_KEY);
      if (raw !== null) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set(parsed.filter(k => SMT_HIDE_GROUP_KEYS.includes(k)));
        }
      }
    } catch (e) { /* ignore */ }
    return new Set(SMT_HIDE_GROUP_KEYS);
  }

  function saveSmtHiddenGroups() {
    try {
      localStorage.setItem(SMT_HIDDEN_GROUPS_KEY, JSON.stringify(Array.from(smtHiddenGroups)));
    } catch (e) { /* ignore */ }
    if (typeof scheduleUserPrefsSave === 'function') scheduleUserPrefsSave();
  }

  let smtData = null;
  let smtEventsBound = false;
  let smtHiddenGroups = loadSmtHiddenGroups();
  let smtSearchQuery = '';
  let smtCurrentYear = new Date().getFullYear();
  let smtCurrentMonth = new Date().getMonth() + 1;
  let smtEditingModelId = null;
  let smtCtxTarget = null;
  let _smtDbSyncTimer = null;
  let _smtSaveInFlight = null;
  let _smtSaveGen = 0;
  let _smtSavePending = false;
  let _smtBaseModelMap = new Map();
  let _smtBaseMonthlyMap = new Map();

  function escHtml(v) {
    if (typeof escapeHtmlPlan === 'function') return escapeHtmlPlan(v);
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function getTodayYmParts() {
    const t = typeof getTodayDateString === 'function' ? getTodayDateString() : new Date().toISOString().slice(0, 10);
    return { y: Number(t.slice(0, 4)) || 2026, m: Number(t.slice(5, 7)) || 12 };
  }

  function getMonthKey(y, m) {
    return `${y}-${String(m).padStart(2, '0')}`;
  }

  function cloneDefaultSmtMonthly() {
    try { return JSON.parse(JSON.stringify(DEFAULT_SMT_MONTHLY)); } catch (e) { return {}; }
  }

  function applyExcelSeedToSmtData(data) {
    if (!data || data.excelSeedVersion === SMT_EXCEL_SEED_VERSION) return false;
    const defModelsById = new Map(DEFAULT_SMT_MODELS.map(m => [m.id, m]));
    const codeToModelId = new Map();
    (Array.isArray(data.models) ? data.models : []).forEach(m => {
      if (m && m.code && m.id) codeToModelId.set(String(m.code).trim(), String(m.id));
    });
    if (!data.monthly || typeof data.monthly !== 'object') data.monthly = {};
    const allSeeds = cloneDefaultSmtMonthly();
    const targetMonths = data.excelSeedVersion === '202612_v1'
      ? ['2027-01']
      : ['2026-12', '2027-01'];
    targetMonths.forEach(ym => {
      const seedBucket = allSeeds[ym];
      if (!seedBucket) return;
      const mappedRows = {};
      Object.entries(seedBucket.rows || {}).forEach(([defId, row]) => {
        const defM = defModelsById.get(defId);
        const targetId = (defM && codeToModelId.get(String(defM.code).trim())) || defId;
        mappedRows[targetId] = row;
      });
      data.monthly[ym] = {
        availCur: seedBucket.availCur ?? 290,
        availNext: seedBucket.availNext ?? 200,
        rows: mappedRows
      };
    });
    data.excelSeedVersion = SMT_EXCEL_SEED_VERSION;
    return true;
  }

  function getDefaultSmtData() {
    return {
      models: DEFAULT_SMT_MODELS.map(m => ({ ...m })),
      monthly: cloneDefaultSmtMonthly(),
      excelSeedVersion: SMT_EXCEL_SEED_VERSION
    };
  }

  function loadLocalSmtData() {
    try {
      const raw = localStorage.getItem(SMT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.models)) {
          smtData = {
            models: parsed.models,
            monthly: parsed.monthly && typeof parsed.monthly === 'object' ? parsed.monthly : {},
            excelSeedVersion: parsed.excelSeedVersion || ''
          };
          if (applyExcelSeedToSmtData(smtData)) saveLocalSmtData();
          return smtData;
        }
      }
    } catch (e) { /* ignore */ }
    smtData = getDefaultSmtData();
    return smtData;
  }

  function saveLocalSmtData() {
    if (!smtData) return;
    try {
      localStorage.setItem(SMT_STORAGE_KEY, JSON.stringify(smtData));
    } catch (e) { /* ignore */ }
  }

  function syncSmtBaseSnapshot(data) {
    const mMap = new Map();
    const moMap = new Map();
    if (data && Array.isArray(data.models)) {
      data.models.forEach(m => {
        if (m && m.id) {
          try { mMap.set(String(m.id), JSON.stringify(m)); } catch (e) { /* ignore */ }
        }
      });
    }
    if (data && data.monthly && typeof data.monthly === 'object') {
      Object.entries(data.monthly).forEach(([ym, bucket]) => {
        if (!bucket || typeof bucket !== 'object') return;
        try {
          moMap.set(`${ym}::avail`, JSON.stringify({ availCur: bucket.availCur ?? 290, availNext: bucket.availNext ?? 200 }));
        } catch (e) { /* ignore */ }
        if (bucket.rows && typeof bucket.rows === 'object') {
          Object.entries(bucket.rows).forEach(([mId, row]) => {
            try { moMap.set(`${ym}::${mId}`, JSON.stringify(row)); } catch (e) { /* ignore */ }
          });
        }
      });
    }
    _smtBaseModelMap = mMap;
    _smtBaseMonthlyMap = moMap;
  }

  function mergeSmtModelsThreeWay(baseMap, localModels, remoteModels) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const localMap = new Map();
    (Array.isArray(localModels) ? localModels : []).forEach(m => {
      if (m && m.id) localMap.set(String(m.id), m);
    });
    const mergedMap = new Map();
    (Array.isArray(remoteModels) ? remoteModels : []).forEach(m => {
      if (m && m.id) mergedMap.set(String(m.id), m);
    });
    localMap.forEach((m, k) => {
      let lJson = '';
      try { lJson = JSON.stringify(m); } catch (e) { /* ignore */ }
      if (!bMap.has(k) || !lJson || lJson !== bMap.get(k)) {
        mergedMap.set(k, m);
      }
    });
    bMap.forEach((_, k) => {
      if (!localMap.has(k)) mergedMap.delete(k);
    });
    return Array.from(mergedMap.values());
  }

  function mergeSmtMonthlyThreeWay(baseMap, localMonthly, remoteMonthly) {
    const bMap = baseMap instanceof Map ? baseMap : new Map();
    const lMo = (localMonthly && typeof localMonthly === 'object') ? localMonthly : {};
    const rMo = (remoteMonthly && typeof remoteMonthly === 'object') ? remoteMonthly : {};
    const merged = JSON.parse(JSON.stringify(rMo));

    Object.entries(lMo).forEach(([ym, lBucket]) => {
      if (!lBucket || typeof lBucket !== 'object') return;
      if (!merged[ym] || typeof merged[ym] !== 'object') {
        merged[ym] = { availCur: 290, availNext: 200, rows: {} };
      }
      if (!merged[ym].rows || typeof merged[ym].rows !== 'object') {
        merged[ym].rows = {};
      }
      const availKey = `${ym}::avail`;
      const lAvail = { availCur: lBucket.availCur ?? 290, availNext: lBucket.availNext ?? 200 };
      let lAvailJson = '';
      try { lAvailJson = JSON.stringify(lAvail); } catch (e) { /* ignore */ }
      if (!bMap.has(availKey) || !lAvailJson || lAvailJson !== bMap.get(availKey)) {
        merged[ym].availCur = lAvail.availCur;
        merged[ym].availNext = lAvail.availNext;
      }

      const lRows = (lBucket.rows && typeof lBucket.rows === 'object') ? lBucket.rows : {};
      const mergeRowFieldByField = (baseRow, lRow, rRow) => {
        const b = (baseRow && typeof baseRow === 'object') ? baseRow : {};
        const l = (lRow && typeof lRow === 'object') ? lRow : {};
        const r = (rRow && typeof rRow === 'object') ? rRow : {};
        const out = {
          orderCur: r.orderCur ?? '',
          orderNext: r.orderNext ?? '',
          prodCur: r.prodCur ?? '',
          prodNext: r.prodNext ?? '',
          plan: r.plan ?? '',
          actual: r.actual ?? '',
          daily: (r.daily && typeof r.daily === 'object') ? { ...r.daily } : {},
          dailyColors: (r.dailyColors && typeof r.dailyColors === 'object') ? { ...r.dailyColors } : {}
        };
        ['orderCur', 'orderNext', 'prodCur', 'prodNext', 'plan', 'actual'].forEach(f => {
          if ((l[f] ?? '') !== (b[f] ?? '')) out[f] = l[f] ?? '';
        });
        const bDaily = (b.daily && typeof b.daily === 'object') ? b.daily : {};
        const lDaily = (l.daily && typeof l.daily === 'object') ? l.daily : {};
        const allDays = new Set([...Object.keys(bDaily), ...Object.keys(lDaily)]);
        allDays.forEach(d => {
          const lv = lDaily[d];
          const bv = bDaily[d];
          if (lv !== bv) {
            if (lv === undefined || lv === '') delete out.daily[d];
            else out.daily[d] = lv;
          }
        });
        const bColors = (b.dailyColors && typeof b.dailyColors === 'object') ? b.dailyColors : {};
        const lColors = (l.dailyColors && typeof l.dailyColors === 'object') ? l.dailyColors : {};
        const allCDays = new Set([...Object.keys(bColors), ...Object.keys(lColors)]);
        allCDays.forEach(d => {
          const lc = lColors[d];
          const bc = bColors[d];
          if (lc !== bc) {
            if (!lc) delete out.dailyColors[d];
            else out.dailyColors[d] = lc;
          }
        });
        return out;
      };

      Object.entries(lRows).forEach(([mId, lRow]) => {
        const rowKey = `${ym}::${mId}`;
        let lRowJson = '';
        try { lRowJson = JSON.stringify(lRow); } catch (e) { /* ignore */ }
        if (!bMap.has(rowKey)) {
          merged[ym].rows[mId] = lRow;
        } else if (!lRowJson || lRowJson !== bMap.get(rowKey)) {
          let baseRow = null;
          try { baseRow = JSON.parse(bMap.get(rowKey)); } catch (e) { baseRow = null; }
          const rRow = merged[ym].rows[mId];
          merged[ym].rows[mId] = rRow ? mergeRowFieldByField(baseRow, lRow, rRow) : lRow;
        }
      });
    });

    bMap.forEach((_, k) => {
      if (!k.includes('::') || k.endsWith('::avail')) return;
      const [ym, mId] = k.split('::');
      const stillLocal = !!(lMo[ym] && lMo[ym].rows && lMo[ym].rows[mId]);
      if (!stillLocal && merged[ym] && merged[ym].rows) {
        delete merged[ym].rows[mId];
      }
    });

    return merged;
  }

  async function saveSmtToDb(silent = false) {
    if (typeof isGuestReadOnly === 'function' && isGuestReadOnly(!silent)) return false;
    _smtSaveGen += 1;
    if (!smtData) loadLocalSmtData();
    saveLocalSmtData();

    if (_smtSaveInFlight) {
      _smtSavePending = true;
      if (silent) return _smtSaveInFlight;
      try { await _smtSaveInFlight; } catch (e) { /* ignore */ }
    }

    let dbSaved = false;

    if (typeof isFirestoreActive !== 'undefined' && isFirestoreActive && typeof db !== 'undefined' && db) {
      const executeSave = async () => {
        const genAtStart = _smtSaveGen;
        const cleanLocal = JSON.parse(JSON.stringify(smtData));
        const docRef = db.collection('pms_data').doc('smt_plan');
        let finalModels = cleanLocal.models || [];
        let finalMonthly = cleanLocal.monthly || {};

        await db.runTransaction(async (tx) => {
          const snap = await tx.get(docRef);
          const rData = snap.exists ? (snap.data() || {}) : {};
          const rModels = Array.isArray(rData.models) ? rData.models : [];
          const rMonthly = (rData.monthly && typeof rData.monthly === 'object') ? rData.monthly : {};
          finalModels = mergeSmtModelsThreeWay(_smtBaseModelMap, cleanLocal.models || [], rModels);
          finalMonthly = mergeSmtMonthlyThreeWay(_smtBaseMonthlyMap, cleanLocal.monthly || {}, rMonthly);
          const seedVer = smtData.excelSeedVersion || rData.excelSeedVersion || '';
          tx.set(docRef, {
            models: finalModels,
            monthly: finalMonthly,
            excelSeedVersion: seedVer,
            updatedAt: Date.now(),
            updatedBy: (typeof state !== 'undefined' && state.currentUser) ? (state.currentUser.name || state.currentUser.username || '') : ''
          });
        });

        if (_smtSaveGen === genAtStart) {
          smtData = { models: finalModels, monthly: finalMonthly, excelSeedVersion: smtData.excelSeedVersion || '' };
          syncSmtBaseSnapshot(smtData);
          saveLocalSmtData();
        } else {
          syncSmtBaseSnapshot(cleanLocal);
        }
        dbSaved = true;
      };

      _smtSaveInFlight = (async () => {
        await executeSave();
        while (_smtSavePending) {
          _smtSavePending = false;
          await executeSave();
        }
      })();
      try {
        await _smtSaveInFlight;
      } catch (e) {
        console.warn('SMT계획 DB 트랜잭션 저장 오류:', e);
        if (!silent && typeof showToast === 'function') showToast('SMT계획 DB 저장 중 오류가 발생했습니다.');
        return false;
      } finally {
        _smtSaveInFlight = null;
      }
    } else {
      syncSmtBaseSnapshot(smtData);
    }

    if (typeof state !== 'undefined' && state.dirtyTabs instanceof Set && !_smtSavePending) {
      state.dirtyTabs.delete('tab-smt-plan');
      if (state.currentTab === 'tab-smt-plan' && typeof markAsDirty === 'function') {
        markAsDirty(false, 'tab-smt-plan');
      }
    }
    if (!silent && typeof showToast === 'function') {
      showToast(dbSaved ? 'SMT계획이 저장되었습니다.' : 'SMT계획이 로컬에 저장되었습니다.');
    }
    return true;
  }

  function scheduleSaveSmtToDb() {
    _smtSaveGen += 1;
    saveLocalSmtData();
    if (typeof state !== 'undefined' && state.currentTab === 'tab-smt-plan' && typeof markAsDirty === 'function') {
      markAsDirty(true, 'tab-smt-plan');
    }
    if (typeof isFirestoreActive !== 'undefined' && isFirestoreActive && typeof db !== 'undefined' && db) {
      if (typeof isGuestReadOnly === 'function' && isGuestReadOnly(false)) return;
      clearTimeout(_smtDbSyncTimer);
      _smtDbSyncTimer = setTimeout(() => {
        saveSmtToDb(true);
      }, 600);
    }
  }

  function applyRemoteSmtData(d) {
    if (!d || !Array.isArray(d.models) || d.models.length === 0) return false;
    const nextData = {
      models: d.models,
      monthly: (d.monthly && typeof d.monthly === 'object') ? d.monthly : {},
      excelSeedVersion: d.excelSeedVersion || ''
    };
    let nextJson = '', prevJson = '';
    try {
      nextJson = JSON.stringify(nextData);
      prevJson = JSON.stringify(smtData || {});
    } catch (e) { /* ignore */ }
    if (nextJson && nextJson === prevJson) {
      syncSmtBaseSnapshot(nextData);
      return false;
    }
    smtData = nextData;
    syncSmtBaseSnapshot(smtData);
    saveLocalSmtData();
    return true;
  }

  async function loadSmtFromDb() {
    loadLocalSmtData();
    syncSmtBaseSnapshot(smtData);
    if (typeof isFirestoreActive !== 'undefined' && isFirestoreActive && typeof db !== 'undefined' && db) {
      try {
        const doc = await db.collection('pms_data').doc('smt_plan').get();
        if (doc.exists) {
          const rData = doc.data() || {};
          applyRemoteSmtData(rData);
          if (applyExcelSeedToSmtData(smtData)) {
            saveLocalSmtData();
            await saveSmtToDb(true);
          }
        } else if (smtData && Array.isArray(smtData.models) && smtData.models.length > 0) {
          // DB에 아직 문서가 없으면 초기 73개 모델 및 12월 시트 데이터를 DB에 시드
          await saveSmtToDb(true);
        }
      } catch (e) { /* ignore */ }
    }
  }

  function ensureMonthBucket(ymKey) {
    if (!smtData) loadLocalSmtData();
    if (!smtData.monthly[ymKey]) {
      smtData.monthly[ymKey] = { availCur: 290, availNext: 200, rows: {} };
    }
    const b = smtData.monthly[ymKey];
    if (!b.rows || typeof b.rows !== 'object') b.rows = {};
    if (b.availCur === undefined) b.availCur = 290;
    if (b.availNext === undefined) b.availNext = 200;
    return b;
  }

  function ensureRowData(monthBucket, modelId) {
    if (!monthBucket.rows[modelId]) {
      monthBucket.rows[modelId] = {
        orderCur: '',
        orderNext: '',
        prodCur: '',
        prodNext: '',
        plan: '',
        actual: '',
        daily: {},
        dailyColors: {}
      };
    }
    const r = monthBucket.rows[modelId];
    if (!r.daily) r.daily = {};
    if (!r.dailyColors) r.dailyColors = {};
    return r;
  }

  function calcEaPerHour(st) {
    const n = parseFloat(st);
    if (!Number.isFinite(n) || n <= 0) return 0;
    return 3600 / n;
  }

  function parseNum(v) {
    if (v === '' || v === null || v === undefined) return 0;
    const n = Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  }

  function fmtInt(n) {
    return n > 0 ? Math.round(n).toLocaleString('ko-KR') : '';
  }

  function fmtHours(n) {
    return n > 0 ? n.toFixed(2) : '-';
  }

  function renderSmtPlanModule() {
    if (!smtData) loadLocalSmtData();
    const wrap = document.getElementById('smt-grid-wrap');
    if (!wrap) return;

    const yearSel = document.getElementById('smt-year-select');
    const monthSel = document.getElementById('smt-month-select');
    if (yearSel && yearSel.options.length === 0) {
      const { y } = getTodayYmParts();
      smtCurrentYear = y;
      for (let yr = y - 1; yr <= y + 2; yr++) {
        const opt = document.createElement('option');
        opt.value = String(yr);
        opt.textContent = `${yr}년`;
        if (yr === smtCurrentYear) opt.selected = true;
        yearSel.appendChild(opt);
      }
    }
    if (monthSel && monthSel.options.length === 0) {
      const { m } = getTodayYmParts();
      smtCurrentMonth = m;
      for (let mo = 1; mo <= 12; mo++) {
        const opt = document.createElement('option');
        opt.value = String(mo);
        opt.textContent = `${mo}월`;
        if (mo === smtCurrentMonth) opt.selected = true;
        monthSel.appendChild(opt);
      }
    }

    const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
    const monthBucket = ensureMonthBucket(ymKey);
    const daysInMonth = new Date(smtCurrentYear, smtCurrentMonth, 0).getDate();
    const nextMonthNum = smtCurrentMonth === 12 ? 1 : smtCurrentMonth + 1;

    const showInfo = !smtHiddenGroups.has('modelInfo');
    const showOrders = !smtHiddenGroups.has('orders');
    const showProdCur = !smtHiddenGroups.has('prodCur');
    const showProdNext = !smtHiddenGroups.has('prodNext');
    const showPlan = !smtHiddenGroups.has('plan');
    const showActual = !smtHiddenGroups.has('actual');
    const showRemain = !smtHiddenGroups.has('remain');

    // 동적 고정열 left 좌표 계산 (NO~PCB + 표시되는 Model 정보 + 발주~잔량)
    const BASE_LEFT_NO = 0;
    const BASE_LEFT_MODEL = 48;
    const BASE_LEFT_CODE = 213;
    const BASE_LEFT_PCB = 305;
    let curLeft = 460; // 305 + 155

    const infoLefts = [];
    const infoGroupLeft = curLeft;
    if (showInfo) {
      SMT_INFO_COLS.forEach(c => {
        infoLefts.push(curLeft);
        curLeft += c.width;
      });
    }

    const fixedMetrics = {
      orderCur: showOrders ? { left: curLeft, w: 54 } : null
    };
    if (showOrders) curLeft += 54;
    fixedMetrics.orderNext = showOrders ? { left: curLeft, w: 54 } : null;
    if (showOrders) curLeft += 54;
    fixedMetrics.prodCur = showProdCur ? { left: curLeft, w: 60 } : null;
    if (showProdCur) curLeft += 60;
    fixedMetrics.hoursCur = showProdCur ? { left: curLeft, w: 50 } : null;
    if (showProdCur) curLeft += 50;
    fixedMetrics.prodNext = showProdNext ? { left: curLeft, w: 60 } : null;
    if (showProdNext) curLeft += 60;
    fixedMetrics.hoursNext = showProdNext ? { left: curLeft, w: 50 } : null;
    if (showProdNext) curLeft += 50;
    fixedMetrics.plan = showPlan ? { left: curLeft, w: 60 } : null;
    if (showPlan) curLeft += 60;
    fixedMetrics.actual = showActual ? { left: curLeft, w: 58 } : null;
    if (showActual) curLeft += 58;
    fixedMetrics.remain = showRemain ? { left: curLeft, w: 58 } : null;
    if (showRemain) curLeft += 58;

    const lastFixedKey = showRemain ? 'remain'
      : showActual ? 'actual'
      : showPlan ? 'plan'
      : showProdNext ? 'hoursNext'
      : showProdCur ? 'hoursCur'
      : showOrders ? 'orderNext'
      : showInfo ? 'infoLast'
      : 'pcb';

    const stickyStyle = (left, w) => `left:${left}px; width:${w}px; min-width:${w}px; max-width:${w}px;`;

    const q = smtSearchQuery.trim().toLowerCase();
    const filteredModels = (smtData.models || []).filter(m => {
      if (!q) return true;
      return `${m.model || ''} ${m.code || ''} ${m.pcb || ''}`.toLowerCase().includes(q);
    });

    // 같은 Model명끼리 그룹핑 (하나의 NO + 하나의 Model 셀 rowspan)
    const modelGroups = [];
    const modelGroupMap = new Map();
    filteredModels.forEach(m => {
      const mName = String(m.model || '').trim() || '(미지정)';
      if (!modelGroupMap.has(mName)) {
        const g = { model: mName, items: [] };
        modelGroupMap.set(mName, g);
        modelGroups.push(g);
      }
      modelGroupMap.get(mName).items.push(m);
    });

    // 날짜 헤더 및 휴일(토/일/공휴일/회사휴무) 정보 생성
    const dayHeaders = [];
    const dayColClasses = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${smtCurrentYear}-${String(smtCurrentMonth).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dt = new Date(smtCurrentYear, smtCurrentMonth - 1, d);
      const dow = dt.getDay();
      const attDay = (typeof getAttendanceDayStatus === 'function')
        ? getAttendanceDayStatus(iso)
        : { dow, isWeekend: dow === 0 || dow === 6, holidayName: '', closedReason: '', isOffDay: dow === 0 || dow === 6 };
      const holidayLabel = attDay.holidayName || attDay.closedReason || '';
      const isRedDay = dow === 0 || !!holidayLabel;
      const isSat = !isRedDay && dow === 6;
      dayColClasses.push(isRedDay ? 'smt-sun-col' : (isSat ? 'smt-sat-col' : ''));
      const thCls = isRedDay ? 'smt-sun' : (isSat ? 'smt-sat' : '');
      const thTitle = holidayLabel ? `${iso} (${holidayLabel})` : iso;
      dayHeaders.push(`<th class="smt-day-th ${thCls}" title="${escHtml(thTitle)}">${d}</th>`);
    }

    const infoColsHeader1 = showInfo
      ? `<th colspan="${SMT_INFO_COLS.length}" class="smt-sticky-col smt-info-th smt-group-info" style="left:${infoGroupLeft}px; z-index:6;">Model 정보</th>`
      : '';
    const infoColsHeader2 = showInfo
      ? SMT_INFO_COLS.map((c, i) => {
          const lastCls = (lastFixedKey === 'infoLast' && i === SMT_INFO_COLS.length - 1) ? ' smt-fixed-last' : '';
          return `<th class="smt-sticky-col smt-info-th${lastCls}" style="${stickyStyle(infoLefts[i], c.width)} z-index:6;">${c.label}</th>`;
        }).join('')
      : '';

    let sumOrderCur = 0;
    let sumOrderNext = 0;
    let sumProdCur = 0;
    let sumHoursCur = 0;
    let sumProdNext = 0;
    let sumHoursNext = 0;
    let sumPlan = 0;
    let sumActual = 0;
    const daySums = new Array(daysInMonth + 1).fill(0);

    const bodyRowsHtml = modelGroups.map((grp, grpIdx) => {
      const span = grp.items.length;
      return grp.items.map((m, subIdx) => {
        const rd = ensureRowData(monthBucket, m.id);
        const ea1h = calcEaPerHour(m.st);
        const oCur = parseNum(rd.orderCur);
        const oNext = parseNum(rd.orderNext);
        const pCur = parseNum(rd.prodCur);
        const pNext = parseNum(rd.prodNext);
        const planV = parseNum(rd.plan);
        const actV = parseNum(rd.actual);

        const hCur = (ea1h > 0 && pCur > 0) ? (pCur / ea1h) : 0;
        const hNext = (ea1h > 0 && pNext > 0) ? (pNext / ea1h) : 0;
        const remainV = planV - actV;

        sumOrderCur += oCur;
        sumOrderNext += oNext;
        sumProdCur += pCur;
        sumHoursCur += hCur;
        sumProdNext += pNext;
        sumHoursNext += hNext;
        sumPlan += planV;
        sumActual += actV;

        const infoTds = showInfo ? SMT_INFO_COLS.map((c, i) => {
          const lastCls = (lastFixedKey === 'infoLast' && i === SMT_INFO_COLS.length - 1) ? ' smt-fixed-last' : '';
          const cls = `smt-sticky-col num-cell text-center smt-info-td${c.isBold ? ' font-bold' : ''}${lastCls}`;
          const st = `${stickyStyle(infoLefts[i], c.width)}${c.color ? ` color:${c.color};` : ''}`;
          return `<td class="${cls}" style="${st}">${c.fmt(m, ea1h)}</td>`;
        }).join('') : '';

        let dayTds = '';
        for (let d = 1; d <= daysInMonth; d++) {
          const dv = rd.daily[d] ?? '';
          const dn = parseNum(dv);
          if (dn > 0) daySums[d] += dn;
          const cKey = rd.dailyColors[d] || '';
          const dowCls = dayColClasses[d - 1] || '';
          const colorCls = cKey ? `smt-cell-${cKey}` : '';
          dayTds += `<td class="smt-day-td ${dowCls} ${colorCls}" data-model-id="${escHtml(m.id)}" data-day="${d}"><input type="text" class="smt-cell-input text-center smt-daily-input" data-model-id="${escHtml(m.id)}" data-day="${d}" value="${dv !== '' ? escHtml(dv) : ''}" inputmode="numeric"></td>`;
        }

        const fTd = (key, extraCls, html, extraStyle = '') => {
          const mCfg = fixedMetrics[key];
          if (!mCfg) return '';
          const lastCls = lastFixedKey === key ? ' smt-fixed-last' : '';
          return `<td class="smt-sticky-col ${extraCls}${lastCls}" style="${stickyStyle(mCfg.left, mCfg.w)}${extraStyle}">${html}</td>`;
        };

        const leadMergedTds = subIdx === 0 ? `
          <td rowspan="${span}" class="smt-sticky-col smt-col-no text-center" style="vertical-align:middle;">${grpIdx + 1}</td>
          <td rowspan="${span}" class="smt-sticky-col smt-col-model smt-model-edit-trigger text-center" data-model-name="${escHtml(grp.model)}" data-model-id="${escHtml(m.id)}" style="vertical-align:middle;" title="더블클릭하여 모델 및 ASSY CODE 편집">${escHtml(grp.model)}</td>
        ` : '';

        return `
          <tr data-model-id="${escHtml(m.id)}">
            ${leadMergedTds}
            <td class="smt-sticky-col smt-col-code is-mono text-center smt-model-edit-trigger" data-model-name="${escHtml(grp.model)}" data-model-id="${escHtml(m.id)}">${escHtml(m.code)}</td>
            <td class="smt-sticky-col smt-col-pcb text-center smt-model-edit-trigger${lastFixedKey === 'pcb' ? ' smt-fixed-last' : ''}" data-model-name="${escHtml(grp.model)}" data-model-id="${escHtml(m.id)}" title="${escHtml(m.pcb || '')}">${escHtml(m.pcb || '')}</td>
            ${infoTds}
            ${fTd('orderCur', '', `<input type="text" class="smt-cell-input text-center smt-num-input" data-model-id="${escHtml(m.id)}" data-field="orderCur" value="${fmtInt(oCur)}" inputmode="numeric">`)}
            ${fTd('orderNext', '', `<input type="text" class="smt-cell-input text-center smt-num-input" data-model-id="${escHtml(m.id)}" data-field="orderNext" value="${fmtInt(oNext)}" inputmode="numeric">`)}
            ${fTd('prodCur', 'smt-hl-pink', `<input type="text" class="smt-cell-input text-center font-bold smt-num-input" data-model-id="${escHtml(m.id)}" data-field="prodCur" value="${fmtInt(pCur)}" inputmode="numeric">`)}
            ${fTd('hoursCur', 'num-cell text-center smt-hl-pink font-bold smt-calc-hours-cur', fmtHours(hCur))}
            ${fTd('prodNext', 'smt-hl-pink', `<input type="text" class="smt-cell-input text-center smt-num-input" data-model-id="${escHtml(m.id)}" data-field="prodNext" value="${fmtInt(pNext)}" inputmode="numeric">`)}
            ${fTd('hoursNext', 'num-cell text-center smt-hl-pink smt-calc-hours-next', fmtHours(hNext))}
            ${fTd('plan', 'smt-hl-blue', `<input type="text" class="smt-cell-input text-center font-bold smt-num-input" data-model-id="${escHtml(m.id)}" data-field="plan" value="${fmtInt(planV)}" inputmode="numeric">`)}
            ${fTd('actual', 'smt-hl-blue', `<input type="text" class="smt-cell-input text-center font-bold smt-num-input" data-model-id="${escHtml(m.id)}" data-field="actual" value="${fmtInt(actV)}" inputmode="numeric">`)}
            ${fTd('remain', 'num-cell text-center smt-hl-blue font-bold smt-calc-remain', (planV > 0 || actV > 0) ? remainV.toLocaleString('ko-KR') : '-', `color:${remainV > 0 ? '#dc2626' : '#059669'};`)}
            ${dayTds}
          </tr>
        `;
      }).join('');
    }).join('');

    const availCur = parseNum(monthBucket.availCur) || 290;
    const availNext = parseNum(monthBucket.availNext) || 200;
    const utilCurPct = availCur > 0 ? (sumHoursCur / availCur) * 100 : 0;
    const utilNextPct = availNext > 0 ? (sumHoursNext / availNext) * 100 : 0;
    const achvPct = sumPlan > 0 ? (sumActual / sumPlan) * 100 : 0;

    const infoFootCols = showInfo ? SMT_INFO_COLS.map((c, i) => {
      const lastCls = (lastFixedKey === 'infoLast' && i === SMT_INFO_COLS.length - 1) ? ' smt-fixed-last' : '';
      return `<td class="smt-sticky-col smt-info-td${lastCls}" style="${stickyStyle(infoLefts[i], c.width)}"></td>`;
    }).join('') : '';
    const daySumTds = daySums.slice(1).map((s, idx) => `<td class="num-cell text-center font-bold smt-sum-day ${dayColClasses[idx] || ''}" data-day="${idx + 1}">${s > 0 ? Math.round(s).toLocaleString('ko-KR') : ''}</td>`).join('');
    const isAllGroupsHidden = smtHiddenGroups.size === SMT_HIDE_GROUP_KEYS.length;
    const noToggleTitle = '열 표시/숨김 설정';

    const fTh = (key, label) => {
      const mCfg = fixedMetrics[key];
      if (!mCfg) return '';
      const lastCls = lastFixedKey === key ? ' smt-fixed-last' : '';
      return `<th rowspan="2" class="smt-sticky-col${lastCls}" style="${stickyStyle(mCfg.left, mCfg.w)}">${label}</th>`;
    };
    const fFootTd = (key, html, extraStyle = '', idAttr = '') => {
      const mCfg = fixedMetrics[key];
      if (!mCfg) return '';
      const lastCls = lastFixedKey === key ? ' smt-fixed-last' : '';
      const idStr = idAttr ? ` id="${idAttr}"` : '';
      return `<td${idStr} class="smt-sticky-col num-cell text-center font-bold${lastCls}" style="${stickyStyle(mCfg.left, mCfg.w)}${extraStyle}">${html}</td>`;
    };
    const visibleFixedDataCols = Object.values(fixedMetrics).filter(Boolean).length;
    const infoColCount = showInfo ? SMT_INFO_COLS.length : 0;

    wrap.innerHTML = `
      <table class="grid-table smt-grid-table ${showInfo ? 'is-info-open' : ''}">
        <thead>
          <tr class="header-row-primary">
            <th rowspan="2" class="smt-sticky-col smt-col-no"><button type="button" class="plan-fixed-col-toggle-btn${isAllGroupsHidden ? ' is-collapsed' : ''}" id="btn-smt-toggle-info-cols" title="${noToggleTitle}"><svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/></svg><span>NO</span></button></th>
            <th rowspan="2" class="smt-sticky-col smt-col-model">Model</th>
            <th rowspan="2" class="smt-sticky-col smt-col-code">ASSY CODE</th>
            <th rowspan="2" class="smt-sticky-col smt-col-pcb${lastFixedKey === 'pcb' ? ' smt-fixed-last' : ''}">PCB</th>
            ${infoColsHeader1}
            ${fTh('orderCur', `${smtCurrentMonth}월<br>발주`)}
            ${fTh('orderNext', `${nextMonthNum}월<br>발주`)}
            ${fTh('prodCur', `${smtCurrentMonth}월<br>생산`)}
            ${fTh('hoursCur', `${smtCurrentMonth}월<br>가동`)}
            ${fTh('prodNext', `${nextMonthNum}월<br>생산`)}
            ${fTh('hoursNext', `${nextMonthNum}월<br>가동`)}
            ${fTh('plan', `SMT<br>계획`)}
            ${fTh('actual', `실적`)}
            ${fTh('remain', `잔량`)}
            <th colspan="${daysInMonth}" style="text-align:left; padding:0;">
              <div style="position:sticky; left:${curLeft}px; display:inline-flex; align-items:center; gap:10px; padding:0 10px; height:28px; white-space:nowrap;">
                <span>${String(smtCurrentYear).slice(2)}년 ${smtCurrentMonth}월 일별 계획/실적 (우클릭: 상태색 지정)</span>
                <span style="display:inline-flex; align-items:center; gap:4px; font-weight:500;">
                  <span class="smt-legend-chip smt-cell-done">완료(노랑)</span>
                  <span class="smt-legend-chip smt-cell-shift">주/야 교대(빨강)</span>
                  <span class="smt-legend-chip smt-cell-bot">BOT(파랑)</span>
                  <span class="smt-legend-chip smt-cell-top">TOP(보라)</span>
                  <span class="smt-legend-chip smt-cell-clean">코팅기청소(초록)</span>
                </span>
              </div>
            </th>
          </tr>
          <tr class="header-row-secondary">
            ${infoColsHeader2}
            ${dayHeaders.join('')}
          </tr>
        </thead>
        <tbody>
          ${bodyRowsHtml || `<tr><td colspan="${4 + infoColCount + visibleFixedDataCols + daysInMonth}" class="text-center" style="padding:24px; color:#64748b;">등록된 모델이 없습니다. [+ 모델 등록] 버튼으로 추가하세요.</td></tr>`}
        </tbody>
        <tfoot>
          <tr class="smt-foot-total">
            <td colspan="4" class="smt-sticky-col smt-col-no text-center font-bold${lastFixedKey === 'pcb' ? ' smt-fixed-last' : ''}" style="left:0; width:460px; min-width:460px; max-width:460px;">Total</td>
            ${infoFootCols}
            ${fFootTd('orderCur', sumOrderCur.toLocaleString('ko-KR'), '', 'smt-sum-order-cur')}
            ${fFootTd('orderNext', sumOrderNext.toLocaleString('ko-KR'), '', 'smt-sum-order-next')}
            ${fFootTd('prodCur', sumProdCur.toLocaleString('ko-KR'), '', 'smt-sum-prod-cur')}
            ${fFootTd('hoursCur', sumHoursCur.toFixed(1), '', 'smt-sum-hours-cur')}
            ${fFootTd('prodNext', sumProdNext.toLocaleString('ko-KR'), '', 'smt-sum-prod-next')}
            ${fFootTd('hoursNext', sumHoursNext.toFixed(1), '', 'smt-sum-hours-next')}
            ${fFootTd('plan', sumPlan.toLocaleString('ko-KR'), '', 'smt-sum-plan')}
            ${fFootTd('actual', sumActual.toLocaleString('ko-KR'), '', 'smt-sum-actual')}
            ${fFootTd('remain', (sumPlan - sumActual).toLocaleString('ko-KR'), '', 'smt-sum-remain')}
            ${daySumTds}
          </tr>
          <tr class="smt-foot-util">
            <td colspan="4" class="smt-sticky-col smt-col-no text-center font-bold${lastFixedKey === 'pcb' ? ' smt-fixed-last' : ''}" style="left:0; width:460px; min-width:460px; max-width:460px;">설비 가동률</td>
            ${infoFootCols}
            ${fFootTd('orderCur', '<span style="font-size:10.5px; color:#64748b;">기준</span>')}
            ${fFootTd('orderNext', `<input type="number" class="smt-cell-input text-center font-bold" id="smt-avail-cur" value="${availCur}" min="1" step="10" title="당월 기준 가용시간(h)">`)}
            ${fFootTd('prodCur', `${utilCurPct.toFixed(1)}%`, 'background:#fef08a; color:#854d0e; text-align:center;', 'smt-util-cur')}
            ${fFootTd('hoursCur', sumHoursCur.toFixed(1), '', 'smt-util-hours-cur')}
            ${fFootTd('prodNext', `${utilNextPct.toFixed(0)}%`, 'background:#fef08a; color:#854d0e; text-align:center;', 'smt-util-next')}
            ${fFootTd('hoursNext', `<input type="number" class="smt-cell-input text-center font-bold" id="smt-avail-next" value="${availNext}" min="1" step="10" title="익월 기준 가용시간(h)">`)}
            ${fFootTd('plan', '달성률', 'text-align:center;')}
            ${fFootTd('actual', `${achvPct.toFixed(0)}%`, 'background:#fef08a; color:#854d0e; text-align:center;', 'smt-achv-pct')}
            ${fFootTd('remain', '')}
            <td colspan="${daysInMonth}"></td>
          </tr>
        </tfoot>
      </table>
    `;

    bindSmtEvents();
  }

  function syncRowActualFromDone(rd) {
    if (!rd || !rd.daily || !rd.dailyColors) return;
    let sum = 0;
    Object.entries(rd.dailyColors).forEach(([day, cKey]) => {
      if (cKey === 'done') {
        sum += parseNum(rd.daily[day]);
      }
    });
    rd.actual = sum > 0 ? sum : '';
  }

  function createModalAssyRowHtml(item = {}) {
    const ea = calcEaPerHour(item.st);
    const inpSt = 'width:100%; min-width:0; padding:4px 5px; box-sizing:border-box;';
    return `
      <tr data-assy-id="${escHtml(item.id || '')}">
        <td style="padding:4px;"><input type="text" class="form-input form-input-sm is-mono smt-ma-code" style="${inpSt}" value="${escHtml(item.code || '')}" placeholder="905-A008S"></td>
        <td style="padding:4px;"><input type="text" class="form-input form-input-sm smt-ma-pcb" style="${inpSt}" value="${escHtml(item.pcb || '')}" placeholder="PCB명"></td>
        <td style="padding:4px;"><input type="number" class="form-input form-input-sm text-right smt-ma-score" style="${inpSt}" value="${item.score ?? ''}" step="1"></td>
        <td style="padding:4px;"><input type="number" class="form-input form-input-sm text-right smt-ma-array" style="${inpSt}" value="${item.array ?? ''}" step="1"></td>
        <td style="padding:4px;"><input type="number" class="form-input form-input-sm text-right smt-ma-st" style="${inpSt}" value="${item.st ?? ''}" step="0.1"></td>
        <td class="text-right font-bold smt-ma-ea1h" style="color:#0369a1; padding:4px 6px;">${ea > 0 ? Math.round(ea).toLocaleString() : '-'}</td>
        <td style="padding:4px;"><input type="number" class="form-input form-input-sm text-right smt-ma-mt" style="${inpSt}" value="${item.mt ?? ''}" step="0.1"></td>
        <td style="padding:4px;"><input type="number" class="form-input form-input-sm text-right smt-ma-aoi" style="${inpSt}" value="${item.aoi ?? ''}" step="0.1"></td>
        <td style="padding:4px;"><input type="number" class="form-input form-input-sm text-right smt-ma-item" style="${inpSt}" value="${item.item ?? ''}" step="1"></td>
        <td class="text-center" style="padding:4px;"><button type="button" class="btn btn-xs btn-outline text-danger btn-smt-ma-del" title="행 삭제">×</button></td>
      </tr>
    `;
  }

  function openSmtModelModal(modelName = null) {
    const modal = document.getElementById('smt-model-modal');
    const tbody = document.getElementById('smt-m-assy-tbody');
    if (!modal || !tbody) return;
    if (!smtData) loadLocalSmtData();
    const targetName = modelName ? String(modelName).trim() : '';
    smtEditingModelId = targetName || null; // 편집 중인 원본 Model명 저장

    const items = targetName
      ? (smtData.models || []).filter(x => String(x.model || '').trim() === targetName)
      : [];

    document.getElementById('smt-m-title').textContent = targetName ? 'SMT 모델 및 ASSY CODE 수정' : 'SMT 모델 신규 등록';
    document.getElementById('smt-m-model').value = targetName;
    tbody.innerHTML = items.length > 0
      ? items.map(it => createModalAssyRowHtml(it)).join('')
      : createModalAssyRowHtml({});

    const delBtn = document.getElementById('btn-smt-m-delete');
    if (delBtn) delBtn.style.display = targetName ? '' : 'none';
    modal.style.display = 'flex';
  }

  function closeSmtModelModal() {
    const modal = document.getElementById('smt-model-modal');
    if (modal) modal.style.display = 'none';
    smtEditingModelId = null;
  }

  function bindSmtEvents() {
    if (smtEventsBound) return;
    smtEventsBound = true;

    document.getElementById('smt-year-select')?.addEventListener('change', (e) => {
      smtCurrentYear = Number(e.target.value) || 2026;
      renderSmtPlanModule();
    });
    document.getElementById('smt-month-select')?.addEventListener('change', (e) => {
      smtCurrentMonth = Number(e.target.value) || 1;
      renderSmtPlanModule();
    });
    const colHideMenu = document.getElementById('smt-col-hide-menu');
    const getHideGroupDefs = () => {
      const nextM = smtCurrentMonth === 12 ? 1 : smtCurrentMonth + 1;
      return [
        { key: 'modelInfo', label: '1. MODEL 정보' },
        { key: 'orders', label: '2. 발주 (발주열 2개)' },
        { key: 'prodCur', label: `3. 월별 생산+가동 (${smtCurrentMonth}월)` },
        { key: 'prodNext', label: `4. 월별 생산+가동 (${nextM}월)` },
        { key: 'plan', label: '5. SMT 생산계획' },
        { key: 'actual', label: '6. 실적' },
        { key: 'remain', label: '7. 잔량' }
      ];
    };
    const renderSmtColHideMenu = () => {
      if (!colHideMenu) return;
      const defs = getHideGroupDefs();
      const allHidden = defs.every(d => smtHiddenGroups.has(d.key));
      colHideMenu.innerHTML = `
        <label style="display:flex; align-items:center; gap:8px; padding:6px 8px; border-bottom:1px solid var(--border-light); font-weight:700; font-size:12px; cursor:pointer;">
          <input type="checkbox" data-smt-hide-all="1" ${allHidden ? 'checked' : ''}>
          <span>전체 숨김</span>
        </label>
        ${defs.map(d => `
          <label style="display:flex; align-items:center; gap:8px; padding:5px 8px; font-size:12px; cursor:pointer;">
            <input type="checkbox" data-smt-hide-grp="${d.key}" ${smtHiddenGroups.has(d.key) ? 'checked' : ''}>
            <span>${d.label}</span>
          </label>
        `).join('')}
      `;
    };
    if (colHideMenu) {
      colHideMenu.addEventListener('change', (e) => {
        const inp = e.target;
        const defs = getHideGroupDefs();
        if (inp.dataset.smtHideAll) {
          if (inp.checked) smtHiddenGroups = new Set(defs.map(d => d.key));
          else smtHiddenGroups.clear();
          saveSmtHiddenGroups();
          renderSmtColHideMenu();
          renderSmtPlanModule();
        } else if (inp.dataset.smtHideGrp) {
          if (inp.checked) smtHiddenGroups.add(inp.dataset.smtHideGrp);
          else smtHiddenGroups.delete(inp.dataset.smtHideGrp);
          saveSmtHiddenGroups();
          renderSmtColHideMenu();
          renderSmtPlanModule();
        }
      });
      document.addEventListener('click', (e) => {
        if (colHideMenu.style.display === 'block' && !colHideMenu.contains(e.target) && !e.target.closest('#btn-smt-toggle-info-cols')) {
          colHideMenu.style.display = 'none';
        }
      });
    }
    let searchTimer = null;
    document.getElementById('smt-search-input')?.addEventListener('input', (e) => {
      smtSearchQuery = e.target.value || '';
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => renderSmtPlanModule(), 160);
    });
    document.getElementById('btn-smt-add-model')?.addEventListener('click', () => openSmtModelModal(null));
    document.getElementById('btn-smt-save')?.addEventListener('click', async () => {
      clearTimeout(_smtDbSyncTimer);
      await saveSmtToDb(false);
    });

    // 모델 모달 이벤트 (다중 ASSY CODE)
    const assyTbody = document.getElementById('smt-m-assy-tbody');
    document.getElementById('btn-smt-m-add-assy')?.addEventListener('click', () => {
      if (assyTbody) assyTbody.insertAdjacentHTML('beforeend', createModalAssyRowHtml({}));
    });
    if (assyTbody) {
      assyTbody.addEventListener('input', (e) => {
        if (e.target.classList.contains('smt-ma-st')) {
          const tr = e.target.closest('tr');
          const out = tr ? tr.querySelector('.smt-ma-ea1h') : null;
          const ea = calcEaPerHour(e.target.value);
          if (out) out.textContent = ea > 0 ? Math.round(ea).toLocaleString() : '-';
        }
      });
      assyTbody.addEventListener('click', (e) => {
        const delRowBtn = e.target.closest('.btn-smt-ma-del');
        if (delRowBtn) {
          if (assyTbody.querySelectorAll('tr').length <= 1) {
            alert('최소 1개의 ASSY CODE 행이 필요합니다.');
            return;
          }
          delRowBtn.closest('tr')?.remove();
        }
      });
    }
    document.getElementById('btn-smt-m-close')?.addEventListener('click', closeSmtModelModal);
    document.getElementById('btn-smt-m-cancel')?.addEventListener('click', closeSmtModelModal);
    document.getElementById('btn-smt-m-save')?.addEventListener('click', () => {
      const modelName = document.getElementById('smt-m-model').value.trim();
      if (!modelName) {
        alert('Model명을 입력해 주세요.');
        return;
      }
      const trs = Array.from((assyTbody || document).querySelectorAll('#smt-m-assy-tbody tr'));
      const numVal = (tr, cls) => {
        const v = tr.querySelector(`.${cls}`)?.value.trim() || '';
        if (v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
      };
      const newItems = [];
      for (let i = 0; i < trs.length; i++) {
        const tr = trs[i];
        const code = tr.querySelector('.smt-ma-code')?.value.trim() || '';
        if (!code) {
          alert(`${i + 1}번째 행의 ASSY CODE를 입력해 주세요.`);
          return;
        }
        const existingId = tr.dataset.assyId;
        newItems.push({
          id: existingId || `smt_m_${Date.now().toString(36)}_${i}`,
          model: modelName,
          code,
          pcb: tr.querySelector('.smt-ma-pcb')?.value.trim() || '',
          score: numVal(tr, 'smt-ma-score'),
          array: numVal(tr, 'smt-ma-array'),
          st: numVal(tr, 'smt-ma-st'),
          mt: numVal(tr, 'smt-ma-mt'),
          aoi: numVal(tr, 'smt-ma-aoi'),
          item: numVal(tr, 'smt-ma-item')
        });
      }
      if (!smtData) loadLocalSmtData();
      if (smtEditingModelId) {
        // 기존 Model명 항목들을 첫 번째 위치에 새 항목들로 교체
        const firstIdx = smtData.models.findIndex(x => String(x.model || '').trim() === smtEditingModelId);
        const remaining = smtData.models.filter(x => String(x.model || '').trim() !== smtEditingModelId);
        if (firstIdx >= 0) {
          remaining.splice(firstIdx, 0, ...newItems);
          smtData.models = remaining;
        } else {
          smtData.models.push(...newItems);
        }
      } else {
        smtData.models.push(...newItems);
      }
      scheduleSaveSmtToDb();
      closeSmtModelModal();
      renderSmtPlanModule();
      if (typeof showToast === 'function') showToast('SMT 모델이 저장되었습니다.');
    });
    document.getElementById('btn-smt-m-delete')?.addEventListener('click', () => {
      if (!smtEditingModelId) return;
      if (!confirm(`'${smtEditingModelId}' 모델과 소속 ASSY CODE를 모두 삭제하시겠습니까?`)) return;
      smtData.models = (smtData.models || []).filter(x => String(x.model || '').trim() !== smtEditingModelId);
      scheduleSaveSmtToDb();
      closeSmtModelModal();
      renderSmtPlanModule();
    });

    // 그리드 내부 입력/포커스/더블클릭/우클릭 이벤트
    const updateGridCalculationsInPlace = (targetModelId = null) => {
      const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
      const bucket = ensureMonthBucket(ymKey);
      const daysInMonth = new Date(smtCurrentYear, smtCurrentMonth, 0).getDate();
      const q = smtSearchQuery.trim().toLowerCase();
      const filtered = (smtData.models || []).filter(m => !q || `${m.model || ''} ${m.code || ''} ${m.pcb || ''}`.toLowerCase().includes(q));

      let sumOrderCur = 0, sumOrderNext = 0, sumProdCur = 0, sumHoursCur = 0;
      let sumProdNext = 0, sumHoursNext = 0, sumPlan = 0, sumActual = 0;
      const daySums = new Array(daysInMonth + 1).fill(0);

      filtered.forEach(m => {
        const rd = ensureRowData(bucket, m.id);
        const ea1h = calcEaPerHour(m.st);
        const oCur = parseNum(rd.orderCur);
        const oNext = parseNum(rd.orderNext);
        const pCur = parseNum(rd.prodCur);
        const pNext = parseNum(rd.prodNext);
        const planV = parseNum(rd.plan);
        const actV = parseNum(rd.actual);
        const hCur = (ea1h > 0 && pCur > 0) ? (pCur / ea1h) : 0;
        const hNext = (ea1h > 0 && pNext > 0) ? (pNext / ea1h) : 0;
        const remainV = planV - actV;

        sumOrderCur += oCur;
        sumOrderNext += oNext;
        sumProdCur += pCur;
        sumHoursCur += hCur;
        sumProdNext += pNext;
        sumHoursNext += hNext;
        sumPlan += planV;
        sumActual += actV;
        for (let d = 1; d <= daysInMonth; d++) {
          const dn = parseNum(rd.daily[d]);
          if (dn > 0) daySums[d] += dn;
        }

        if (!targetModelId || targetModelId === m.id) {
          const tr = document.querySelector(`#smt-grid-wrap tr[data-model-id="${m.id}"]`);
          if (tr) {
            const hCurEl = tr.querySelector('.smt-calc-hours-cur');
            if (hCurEl) hCurEl.textContent = fmtHours(hCur);
            const hNextEl = tr.querySelector('.smt-calc-hours-next');
            if (hNextEl) hNextEl.textContent = fmtHours(hNext);
            const actInp = tr.querySelector('.smt-num-input[data-field="actual"]');
            if (actInp && document.activeElement !== actInp) actInp.value = fmtInt(actV);
            const remEl = tr.querySelector('.smt-calc-remain');
            if (remEl) {
              remEl.textContent = (planV > 0 || actV > 0) ? remainV.toLocaleString('ko-KR') : '-';
              remEl.style.color = remainV > 0 ? '#dc2626' : '#059669';
            }
          }
        }
      });

      const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
      setTxt('smt-sum-order-cur', sumOrderCur.toLocaleString('ko-KR'));
      setTxt('smt-sum-order-next', sumOrderNext.toLocaleString('ko-KR'));
      setTxt('smt-sum-prod-cur', sumProdCur.toLocaleString('ko-KR'));
      setTxt('smt-sum-hours-cur', sumHoursCur.toFixed(1));
      setTxt('smt-sum-prod-next', sumProdNext.toLocaleString('ko-KR'));
      setTxt('smt-sum-hours-next', sumHoursNext.toFixed(1));
      setTxt('smt-sum-plan', sumPlan.toLocaleString('ko-KR'));
      setTxt('smt-sum-actual', sumActual.toLocaleString('ko-KR'));
      setTxt('smt-sum-remain', (sumPlan - sumActual).toLocaleString('ko-KR'));

      const availCur = parseNum(bucket.availCur) || 290;
      const availNext = parseNum(bucket.availNext) || 200;
      setTxt('smt-util-cur', `${(availCur > 0 ? (sumHoursCur / availCur) * 100 : 0).toFixed(1)}%`);
      setTxt('smt-util-hours-cur', sumHoursCur.toFixed(1));
      setTxt('smt-util-next', `${(availNext > 0 ? (sumHoursNext / availNext) * 100 : 0).toFixed(0)}%`);
      setTxt('smt-achv-pct', `${(sumPlan > 0 ? (sumActual / sumPlan) * 100 : 0).toFixed(0)}%`);

      document.querySelectorAll('#smt-grid-wrap .smt-sum-day').forEach(td => {
        const d = Number(td.dataset.day);
        const s = daySums[d] || 0;
        td.textContent = s > 0 ? Math.round(s).toLocaleString('ko-KR') : '';
      });
    };

    const wrap = document.getElementById('smt-grid-wrap');
    if (wrap) {
      // 클릭 또는 Tab 진입 시 즉시 전체 선택 (타이핑 중 지연 선택 방지)
      wrap.addEventListener('focusin', (e) => {
        const inp = e.target;
        if (inp && inp.classList && inp.classList.contains('smt-cell-input')) {
          try { inp.select(); } catch (err) { /* ignore */ }
        }
      });
      wrap.addEventListener('mouseup', (e) => {
        const inp = e.target;
        if (inp && inp.classList && inp.classList.contains('smt-cell-input')) {
          if (document.activeElement === inp && inp.selectionStart === inp.selectionEnd) {
            try { inp.select(); } catch (err) { /* ignore */ }
          }
        }
      });

      // Enter(아래), 방향키(상하좌우), Tab(우측) 셀 이동
      wrap.addEventListener('keydown', (e) => {
        const inp = e.target;
        if (!inp || !inp.classList || !inp.classList.contains('smt-cell-input')) return;
        const tr = inp.closest('tbody tr');
        if (!tr) return;

        const key = e.key;
        if (key === 'Enter' || key === 'ArrowDown' || key === 'ArrowUp') {
          e.preventDefault();
          const goUp = (key === 'ArrowUp') || (key === 'Enter' && e.shiftKey);
          const targetTr = goUp ? tr.previousElementSibling : tr.nextElementSibling;
          if (!targetTr) return;
          const selector = inp.dataset.day
            ? `.smt-daily-input[data-day="${inp.dataset.day}"]`
            : (inp.dataset.field ? `.smt-num-input[data-field="${inp.dataset.field}"]` : null);
          const nextInp = selector ? targetTr.querySelector(selector) : null;
          if (nextInp) {
            nextInp.focus();
          }
        } else if (key === 'ArrowLeft' || key === 'ArrowRight') {
          e.preventDefault();
          const allInps = Array.from(wrap.querySelectorAll('tbody .smt-cell-input'));
          const idx = allInps.indexOf(inp);
          if (idx >= 0) {
            const nextInp = allInps[key === 'ArrowRight' ? idx + 1 : idx - 1];
            if (nextInp) {
              nextInp.focus();
            }
          }
        }
      });

      // 타이핑 즉시 실시간 반영 + SMT계획 초과 배분 차단
      const validateDailyOverPlan = (rd, day, newVal, dayInp) => {
        const numNew = parseNum(newVal);
        if (numNew <= 0) return true;
        const planQty = parseNum(rd.plan);
        let otherSum = 0;
        Object.entries(rd.daily || {}).forEach(([dKey, dVal]) => {
          if (String(dKey) !== String(day)) otherSum += parseNum(dVal);
        });
        if (otherSum + numNew > planQty) {
          const prevVal = rd.daily[day];
          dayInp.value = (prevVal !== undefined && prevVal !== '') ? String(prevVal) : '';
          const td = dayInp.closest('td');
          if (td) {
            td.classList.add('smt-cell-error');
            setTimeout(() => td.classList.remove('smt-cell-error'), 2200);
          }
          const msg = planQty <= 0
            ? 'SMT 계획 수량을 먼저 입력해 주세요.'
            : `일별 배분 합계(${(otherSum + numNew).toLocaleString()})가 SMT 계획(${planQty.toLocaleString()})을 초과할 수 없습니다.`;
          if (typeof showToast === 'function') showToast(msg);
          else alert(msg);
          return false;
        }
        return true;
      };

      wrap.addEventListener('input', (e) => {
        const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
        const bucket = ensureMonthBucket(ymKey);
        const numInp = e.target.closest('.smt-num-input');
        if (numInp) {
          const mId = numInp.dataset.modelId;
          const fld = numInp.dataset.field;
          const rd = ensureRowData(bucket, mId);
          const clean = parseNum(numInp.value);
          rd[fld] = clean > 0 ? clean : '';
          scheduleSaveSmtToDb();
          updateGridCalculationsInPlace(mId);
          return;
        }
        const dayInp = e.target.closest('.smt-daily-input');
        if (dayInp) {
          const mId = dayInp.dataset.modelId;
          const day = dayInp.dataset.day;
          const rd = ensureRowData(bucket, mId);
          const val = String(dayInp.value || '').replace(/,/g, '').trim();
          if (!validateDailyOverPlan(rd, day, val, dayInp)) return;
          const isDone = rd.dailyColors && rd.dailyColors[day] === 'done';
          // 완료(노랑) 셀은 확정(change) 전까지 빈값 임시 허용하되, 값이 있을 때는 즉시 합산 반영
          if (!isDone) {
            if (val === '') delete rd.daily[day];
            else rd.daily[day] = Number.isFinite(Number(val)) ? Number(val) : val;
            scheduleSaveSmtToDb();
            updateGridCalculationsInPlace(mId);
          } else if (val !== '' && parseNum(val) > 0) {
            rd.daily[day] = Number.isFinite(Number(val)) ? Number(val) : val;
            syncRowActualFromDone(rd);
            scheduleSaveSmtToDb();
            updateGridCalculationsInPlace(mId);
          }
        }
      });

      wrap.addEventListener('change', (e) => {
        const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
        const bucket = ensureMonthBucket(ymKey);
        if (e.target.id === 'smt-avail-cur') {
          bucket.availCur = parseNum(e.target.value) || 290;
          scheduleSaveSmtToDb();
          updateGridCalculationsInPlace();
          return;
        }
        if (e.target.id === 'smt-avail-next') {
          bucket.availNext = parseNum(e.target.value) || 200;
          scheduleSaveSmtToDb();
          updateGridCalculationsInPlace();
          return;
        }
        const numInp = e.target.closest('.smt-num-input');
        if (numInp) {
          const mId = numInp.dataset.modelId;
          const fld = numInp.dataset.field;
          const rd = ensureRowData(bucket, mId);
          const clean = parseNum(numInp.value);
          rd[fld] = clean > 0 ? clean : '';
          numInp.value = fmtInt(clean);
          scheduleSaveSmtToDb();
          updateGridCalculationsInPlace(mId);
          return;
        }
        const dayInp = e.target.closest('.smt-daily-input');
        if (dayInp) {
          const mId = dayInp.dataset.modelId;
          const day = dayInp.dataset.day;
          const rd = ensureRowData(bucket, mId);
          const prevVal = rd.daily[day];
          const val = String(dayInp.value || '').replace(/,/g, '').trim();
          const isDone = rd.dailyColors && rd.dailyColors[day] === 'done';
          if (isDone && prevVal !== undefined && prevVal !== '' && parseNum(prevVal) > 0 && (val === '' || parseNum(val) <= 0)) {
            dayInp.value = String(prevVal);
            const td = dayInp.closest('td');
            if (td) {
              td.classList.add('smt-cell-error');
              setTimeout(() => td.classList.remove('smt-cell-error'), 2200);
            }
            if (typeof showToast === 'function') {
              showToast('완료(노랑) 처리된 셀은 수량을 지울 수 없습니다. 먼저 색상을 취소해 주세요.');
            }
            return;
          }
          if (!validateDailyOverPlan(rd, day, val, dayInp)) return;
          if (val === '') delete rd.daily[day];
          else rd.daily[day] = Number.isFinite(Number(val)) ? Number(val) : val;
          if (isDone) {
            syncRowActualFromDone(rd);
          }
          scheduleSaveSmtToDb();
          updateGridCalculationsInPlace(mId);
        }
      });

      wrap.addEventListener('dblclick', (e) => {
        const trig = e.target.closest('.smt-model-edit-trigger');
        if (trig && trig.dataset.modelName) {
          openSmtModelModal(trig.dataset.modelName);
        }
      });

      wrap.addEventListener('click', (e) => {
        const toggleBtn = e.target.closest('#btn-smt-toggle-info-cols');
        if (toggleBtn && colHideMenu) {
          e.stopPropagation();
          if (colHideMenu.style.display === 'block') {
            colHideMenu.style.display = 'none';
            return;
          }
          renderSmtColHideMenu();
          const rect = toggleBtn.getBoundingClientRect();
          colHideMenu.style.display = 'block';
          colHideMenu.style.left = `${Math.min(window.innerWidth - 200, Math.max(8, rect.left))}px`;
          colHideMenu.style.top = `${rect.bottom + 4}px`;
        }
      });

      wrap.addEventListener('contextmenu', (e) => {
        const toggleBtn = e.target.closest('#btn-smt-toggle-info-cols');
        if (toggleBtn && colHideMenu) {
          e.preventDefault();
          renderSmtColHideMenu();
          const rect = toggleBtn.getBoundingClientRect();
          colHideMenu.style.display = 'block';
          colHideMenu.style.left = `${Math.min(window.innerWidth - 200, Math.max(8, rect.left))}px`;
          colHideMenu.style.top = `${rect.bottom + 4}px`;
          return;
        }
        const td = e.target.closest('.smt-day-td');
        if (!td) return;
        e.preventDefault();
        smtCtxTarget = { modelId: td.dataset.modelId, day: td.dataset.day };
        const menu = document.getElementById('smt-cell-context-menu');
        if (menu) {
          menu.style.display = 'block';
          menu.style.left = `${Math.min(window.innerWidth - 210, e.clientX)}px`;
          menu.style.top = `${Math.min(window.innerHeight - 250, e.clientY)}px`;
          requestAnimationFrame(() => menu.classList.add('is-visible'));
        }
      });
    }

    const ctxMenu = document.getElementById('smt-cell-context-menu');
    if (ctxMenu) {
      ctxMenu.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-smt-color]');
        if (!btn || !smtCtxTarget) return;
        const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
        const bucket = ensureMonthBucket(ymKey);
        const rd = ensureRowData(bucket, smtCtxTarget.modelId);
        const prevColor = rd.dailyColors[smtCtxTarget.day] || '';
        const cKey = btn.dataset.smtColor;
        if (!cKey) delete rd.dailyColors[smtCtxTarget.day];
        else rd.dailyColors[smtCtxTarget.day] = cKey;
        if (prevColor === 'done' || cKey === 'done') {
          syncRowActualFromDone(rd);
        }
        ctxMenu.classList.remove('is-visible');
        ctxMenu.style.display = 'none';
        scheduleSaveSmtToDb();
        renderSmtPlanModule();
      });
      document.addEventListener('click', (e) => {
        if (ctxMenu.classList.contains('is-visible') && !ctxMenu.contains(e.target)) {
          ctxMenu.classList.remove('is-visible');
          ctxMenu.style.display = 'none';
        }
      });
    }
  }

  window.SmtPlanModule = {
    loadLocal: loadLocalSmtData,
    loadFromDb: loadSmtFromDb,
    render: renderSmtPlanModule,
    save: scheduleSaveSmtToDb,
    saveToDb: saveSmtToDb,
    isSaveInFlight: () => !!_smtSaveInFlight,
    applyRemoteData: applyRemoteSmtData,
    getHiddenGroups: () => Array.from(smtHiddenGroups),
    setHiddenGroups: (arr) => {
      if (Array.isArray(arr)) {
        smtHiddenGroups = new Set(arr.filter(k => SMT_HIDE_GROUP_KEYS.includes(k)));
        try { localStorage.setItem(SMT_HIDDEN_GROUPS_KEY, JSON.stringify(Array.from(smtHiddenGroups))); } catch (e) {}
        if (typeof state !== 'undefined' && state.currentTab === 'tab-smt-plan') renderSmtPlanModule();
      }
    }
  };
})();
