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
  const SMT_EXCEL_SEED_VERSION = '202701_v3';

  // 엑셀 '12월' 시트 5~77행 기준 2026년 12월 기본 계획·실적·일별 수량
  const DEFAULT_SMT_MONTHLY = {
    '2026-01': {
      availCur: 290,
      availNext: 200,
      rows: {
        'smt_m_01': { orderCur:9000, orderNext:6000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{9:3000}, dailyColors:{9:'done'} },
        'smt_m_02': { orderCur:'', orderNext:12000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{9:3000,21:3000}, dailyColors:{9:'done',21:'done'} },
        'smt_m_03': { orderCur:24000, orderNext:26000, prodCur:25800, prodNext:'', plan:25800, actual:25800, daily:{12:9000,22:16800}, dailyColors:{12:'done',22:'done'} },
        'smt_m_04': { orderCur:12000, orderNext:9000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{9:4200,12:1800,21:5700,22:3300}, dailyColors:{9:'done',12:'done',21:'done',22:'done'} },
        'smt_m_05': { orderCur:24000, orderNext:17000, prodCur:24000, prodNext:'', plan:24000, actual:24000, daily:{12:12000,22:6000,23:6000}, dailyColors:{12:'done',22:'done',23:'done'} },
        'smt_m_10': { orderCur:3000, orderNext:6000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{14:3000}, dailyColors:{14:'done'} },
        'smt_m_12': { orderCur:12000, orderNext:9000, prodCur:18000, prodNext:'', plan:18000, actual:18000, daily:{14:9600,23:2400,26:6000}, dailyColors:{14:'done',23:'done',26:'done'} },
        'smt_m_13': { orderCur:18000, orderNext:8000, prodCur:21600, prodNext:'', plan:21600, actual:21600, daily:{12:2400,13:18180,14:1020}, dailyColors:{12:'done',13:'done',14:'done'} },
        'smt_m_14': { orderCur:180, orderNext:1000, prodCur:2004, prodNext:'', plan:2004, actual:2004, daily:{8:1530,9:474}, dailyColors:{8:'done',9:'done'} },
        'smt_m_16': { orderCur:2000, orderNext:2500, prodCur:2550, prodNext:'', plan:2550, actual:2550, daily:{7:550,16:100,19:1900}, dailyColors:{7:'done',16:'done',19:'done'} },
        'smt_m_17': { orderCur:2500, orderNext:1200, prodCur:2800, prodNext:'', plan:2800, actual:2800, daily:{6:2080,7:720}, dailyColors:{6:'done',7:'done'} },
        'smt_m_15': { orderCur:1000, orderNext:'', prodCur:500, prodNext:'', plan:500, actual:500, daily:{8:500}, dailyColors:{8:'done'} },
        'smt_m_19': { orderCur:500, orderNext:1000, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{8:1000}, dailyColors:{8:'done'} },
        'smt_m_20': { orderCur:1500, orderNext:2000, prodCur:2500, prodNext:'', plan:2500, actual:2500, daily:{7:300,8:200,19:1000,20:1000}, dailyColors:{7:'done',8:'done',19:'done',20:'done'} },
        'smt_m_21': { orderCur:500, orderNext:1000, prodCur:550, prodNext:'', plan:550, actual:550, daily:{7:550}, dailyColors:{7:'done'} },
        'smt_m_22': { orderCur:500, orderNext:1200, prodCur:700, prodNext:'', plan:700, actual:700, daily:{20:700}, dailyColors:{20:'done'} },
        'smt_m_23': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:200, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:400, orderNext:600, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{16:1000}, dailyColors:{16:'done'} },
        'smt_m_26': { orderCur:400, orderNext:600, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:6000, orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{14:3000,16:3000,27:1000,28:800,29:200}, dailyColors:{14:'done',16:'done',27:'done',28:'done',29:'done'} },
        'smt_m_28': { orderCur:8000, orderNext:6000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{14:6000,15:3000,16:3000,26:800,27:1200,28:2000}, dailyColors:{14:'done',15:'done',16:'done',26:'done',27:'done',28:'done'} },
        'smt_m_32': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_33': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:1000, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:100, orderNext:50, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:100, orderNext:50, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:500, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_40': { orderCur:50, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_59': { orderCur:200, orderNext:300, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{29:700,30:300}, dailyColors:{29:'done',30:'done'} },
        'smt_m_42': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_43': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_45': { orderCur:'', orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{21:100}, dailyColors:{21:'done'} },
        'smt_m_49': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_50': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_53': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_56': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} }
      }
    },
    '2026-02': {
      availCur: 200,
      availNext: 274,
      rows: {
        'smt_m_01': { orderCur:6000, orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{9:3000}, dailyColors:{9:'done'} },
        'smt_m_02': { orderCur:12000, orderNext:9000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{9:5400,10:600}, dailyColors:{9:'done',10:'done'} },
        'smt_m_03': { orderCur:24000, orderNext:12000, prodCur:10800, prodNext:'', plan:10800, actual:10800, daily:{10:10800}, dailyColors:{10:'done'} },
        'smt_m_04': { orderCur:9000, orderNext:6000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_05': { orderCur:11000, orderNext:27000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{10:12000}, dailyColors:{10:'done'} },
        'smt_m_10': { orderCur:3000, orderNext:9000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{10:600,11:2400,26:6000}, dailyColors:{10:'done',11:'done',26:'done'} },
        'smt_m_12': { orderCur:9000, orderNext:5000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_13': { orderCur:5000, orderNext:15000, prodCur:9000, prodNext:'', plan:9000, actual:9000, daily:{2:9000,26:3000,27:7000}, dailyColors:{2:'done',26:'done',27:'done'} },
        'smt_m_14': { orderCur:500, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_16': { orderCur:1500, orderNext:2500, prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{4:500,9:1000}, dailyColors:{4:'done',9:'done'} },
        'smt_m_17': { orderCur:1200, orderNext:3300, prodCur:3300, prodNext:'', plan:3300, actual:3300, daily:{2:340,3:1460,9:1500}, dailyColors:{2:'done',3:'done',9:'done'} },
        'smt_m_19': { orderCur:1000, orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{6:500}, dailyColors:{6:'done'} },
        'smt_m_20': { orderCur:2000, orderNext:2000, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{5:2000}, dailyColors:{5:'done'} },
        'smt_m_21': { orderCur:1000, orderNext:1000, prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{4:100,5:358,6:1042}, dailyColors:{4:'done',5:'done',6:'done'} },
        'smt_m_22': { orderCur:1200, orderNext:1500, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{3:360,4:640}, dailyColors:{3:'done',4:'done'} },
        'smt_m_23': { orderCur:1200, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:300, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:600, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:600, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:2500, orderNext:4000, prodCur:1200, prodNext:'', plan:1200, actual:1200, daily:{11:1200}, dailyColors:{11:'done'} },
        'smt_m_28': { orderCur:5500, orderNext:10000, prodCur:5600, prodNext:'', plan:5600, actual:5600, daily:{11:1600,12:4000}, dailyColors:{11:'done',12:'done'} },
        'smt_m_32': { orderCur:'', orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_33': { orderCur:'', orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:500, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:50, orderNext:50, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:50, orderNext:50, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:400, orderNext:'', prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{24:170,25:830}, dailyColors:{24:'done',25:'done'} },
        'smt_m_40': { orderCur:40, orderNext:50, prodCur:300, prodNext:'', plan:300, actual:300, daily:{24:300}, dailyColors:{24:'done'} },
        'smt_m_59': { orderCur:300, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_42': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_43': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_49': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{20:100}, dailyColors:{20:'done'} },
        'smt_m_50': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{19:200}, dailyColors:{19:'done'} },
        'smt_m_51': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{13:20,19:180}, dailyColors:{13:'done',19:'done'} },
        'smt_m_52': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{13:100}, dailyColors:{13:'done'} },
        'smt_m_53': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{13:100}, dailyColors:{13:'done'} },
        'smt_m_54': { orderCur:300, orderNext:'', prodCur:300, prodNext:'', plan:300, actual:300, daily:{12:300}, dailyColors:{12:'done'} },
        'smt_m_55': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{20:100}, dailyColors:{20:'done'} },
        'smt_m_56': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{12:200}, dailyColors:{12:'done'} },
        'smt_m_60': { orderCur:'', orderNext:'', prodCur:50, prodNext:'', plan:50, actual:50, daily:{11:50}, dailyColors:{11:'done'} },
        'smt_m_63': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{23:200,24:200}, dailyColors:{23:'done',24:'done'} },
        'smt_m_64': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{20:100,23:100}, dailyColors:{20:'done',23:'done'} },
        'smt_m_65': { orderCur:150, orderNext:'', prodCur:150, prodNext:'', plan:150, actual:150, daily:{20:150}, dailyColors:{20:'done'} }
      }
    },
    '2026-03': {
      availCur: 274,
      availNext: 290,
      rows: {
        'smt_m_01': { orderCur:3000, orderNext:2300, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{3:1500,4:1500}, dailyColors:{3:'done',4:'done'} },
        'smt_m_02': { orderCur:9000, orderNext:12000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{4:11544,5:3456}, dailyColors:{4:'done',5:'done'} },
        'smt_m_03': { orderCur:12000, orderNext:30000, prodCur:29400, prodNext:'', plan:29400, actual:29400, daily:{3:4200,5:10920,6:13080,9:1200}, dailyColors:{3:'done',5:'done',6:'done',9:'done'} },
        'smt_m_04': { orderCur:6000, orderNext:3000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_05': { orderCur:27000, orderNext:33000, prodCur:31800, prodNext:'', plan:31800, actual:31800, daily:{3:6000,9:2400,10:16200,11:7200}, dailyColors:{3:'done',9:'done',10:'done',11:'done'} },
        'smt_m_10': { orderCur:9000, orderNext:3000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_12': { orderCur:'', orderNext:12000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_13': { orderCur:24000, orderNext:18000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{9:6000}, dailyColors:{9:'done'} },
        'smt_m_14': { orderCur:500, orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:'', orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_16': { orderCur:2500, orderNext:1000, prodCur:1550, prodNext:'', plan:1550, actual:1550, daily:{20:1550}, dailyColors:{20:'done'} },
        'smt_m_17': { orderCur:3300, orderNext:2000, prodCur:2500, prodNext:'', plan:2500, actual:2500, daily:{24:1760,25:740}, dailyColors:{24:'done',25:'done'} },
        'smt_m_18': { orderCur:'', orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{}, dailyColors:{} },
        'smt_m_19': { orderCur:500, orderNext:500, prodCur:1050, prodNext:'', plan:1050, actual:1050, daily:{23:1050}, dailyColors:{23:'done'} },
        'smt_m_20': { orderCur:2000, orderNext:2000, prodCur:2050, prodNext:'', plan:2050, actual:2050, daily:{23:850,24:1200}, dailyColors:{23:'done',24:'done'} },
        'smt_m_21': { orderCur:1000, orderNext:500, prodCur:750, prodNext:'', plan:750, actual:750, daily:{23:500}, dailyColors:{23:'done'} },
        'smt_m_22': { orderCur:1500, orderNext:1800, prodCur:2700, prodNext:'', plan:2700, actual:2700, daily:{18:150,19:1300,20:50}, dailyColors:{18:'done',19:'done',20:'done'} },
        'smt_m_23': { orderCur:1500, orderNext:1800, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:4000, orderNext:5000, prodCur:5000, prodNext:'', plan:5000, actual:5000, daily:{16:3000,18:3000,27:2000,31:2000}, dailyColors:{16:'done',18:'done',27:'done',31:'done'} },
        'smt_m_28': { orderCur:13000, orderNext:11000, prodCur:16200, prodNext:'', plan:16200, actual:16200, daily:{12:960,13:4160,16:880,17:5240,18:760,25:2840,26:4560,27:2800,30:6000,31:4200}, dailyColors:{12:'done',13:'done',16:'done',17:'done',18:'done',25:'done',26:'done',27:'done',30:'done',31:'done'} },
        'smt_m_32': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_33': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_34': { orderCur:'', orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:2000, orderNext:2000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:100, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:100, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_40': { orderCur:150, orderNext:50, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_67': { orderCur:'', orderNext:'', prodCur:300, prodNext:'', plan:300, actual:300, daily:{}, dailyColors:{} }
      }
    },
    '2026-04': {
      availCur: 290,
      availNext: 260,
      rows: {
        'smt_m_01': { orderCur:2900, orderNext:'', prodCur:2400, prodNext:'', plan:2400, actual:2400, daily:{8:2400}, dailyColors:{8:'done'} },
        'smt_m_02': { orderCur:9000, orderNext:9000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{8:12000}, dailyColors:{8:'done'} },
        'smt_m_03': { orderCur:27000, orderNext:21000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{9:15000}, dailyColors:{9:'done'} },
        'smt_m_04': { orderCur:3000, orderNext:9000, prodCur:9000, prodNext:'', plan:9000, actual:9000, daily:{9:9000}, dailyColors:{9:'done'} },
        'smt_m_05': { orderCur:27000, orderNext:30000, prodCur:24000, prodNext:'', plan:24000, actual:24000, daily:{5:12000,8:12000}, dailyColors:{5:'done',8:'done'} },
        'smt_m_10': { orderCur:3000, orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{3:3000}, dailyColors:{3:'done'} },
        'smt_m_12': { orderCur:18000, orderNext:12000, prodCur:13200, prodNext:'', plan:13200, actual:13200, daily:{3:13200}, dailyColors:{3:'done'} },
        'smt_m_13': { orderCur:18000, orderNext:24000, prodCur:27000, prodNext:'', plan:27000, actual:27000, daily:{3:3720,4:18180,5:5100}, dailyColors:{3:'done',4:'done',5:'done'} },
        'smt_m_14': { orderCur:1000, orderNext:'', prodCur:2004, prodNext:'', plan:2004, actual:2004, daily:{2:2004}, dailyColors:{2:'done'} },
        'smt_m_15': { orderCur:300, orderNext:100, prodCur:400, prodNext:'', plan:400, actual:400, daily:{1:400}, dailyColors:{1:'done'} },
        'smt_m_16': { orderCur:1000, orderNext:2500, prodCur:3900, prodNext:'', plan:3900, actual:3900, daily:{1:1900,18:300,22:1700}, dailyColors:{1:'done',18:'done',22:'done'} },
        'smt_m_17': { orderCur:2000, orderNext:2300, prodCur:2360, prodNext:'', plan:2360, actual:2360, daily:{2:1560,23:800}, dailyColors:{2:'done',23:'done'} },
        'smt_m_18': { orderCur:400, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_19': { orderCur:'', orderNext:100, prodCur:450, prodNext:'', plan:450, actual:450, daily:{1:50,25:400}, dailyColors:{1:'done',25:'done'} },
        'smt_m_20': { orderCur:3000, orderNext:2000, prodCur:4000, prodNext:'', plan:4000, actual:4000, daily:{1:1000,2:1000,18:1300,25:700}, dailyColors:{1:'done',2:'done',18:'done',25:'done'} },
        'smt_m_21': { orderCur:500, orderNext:500, prodCur:750, prodNext:'', plan:750, actual:750, daily:{1:250,22:300,23:200}, dailyColors:{1:'done',22:'done',23:'done'} },
        'smt_m_22': { orderCur:1500, orderNext:2300, prodCur:1600, prodNext:'', plan:1600, actual:1600, daily:{23:500,24:1100}, dailyColors:{23:'done',24:'done'} },
        'smt_m_23': { orderCur:1500, orderNext:2500, prodCur:4800, prodNext:'', plan:4800, actual:4800, daily:{2:4800}, dailyColors:{2:'done'} },
        'smt_m_24': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:100, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:100, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:5000, orderNext:2000, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{10:2000,11:2000}, dailyColors:{10:'done',11:'done'} },
        'smt_m_28': { orderCur:13000, orderNext:5000, prodCur:8000, prodNext:'', plan:8000, actual:8000, daily:{10:8000,11:8000}, dailyColors:{10:'done',11:'done'} },
        'smt_m_34': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:2000, orderNext:2500, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{12:6000}, dailyColors:{12:'done'} },
        'smt_m_36': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:120, orderNext:350, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_40': { orderCur:50, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_56': { orderCur:'', orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{25:200}, dailyColors:{25:'done'} }
      }
    },
    '2026-05': {
      availCur: 260,
      availNext: 420,
      rows: {
        'smt_m_01': { orderCur:'', orderNext:6600, prodCur:9600, prodNext:'', plan:9600, actual:9600, daily:{18:6600,19:3000}, dailyColors:{18:'done',19:'done'} },
        'smt_m_02': { orderCur:9000, orderNext:8428, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{}, dailyColors:{} },
        'smt_m_03': { orderCur:15000, orderNext:33000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{3:6600,4:8400}, dailyColors:{3:'done',4:'done'} },
        'smt_m_04': { orderCur:9000, orderNext:9000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{3:6000}, dailyColors:{3:'done'} },
        'smt_m_05': { orderCur:27000, orderNext:35150, prodCur:27000, prodNext:'', plan:27000, actual:27000, daily:{4:4800,5:12660,8:9540}, dailyColors:{4:'done',5:'done',8:'done'} },
        'smt_m_10': { orderCur:6000, orderNext:6000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{9:6000}, dailyColors:{9:'done'} },
        'smt_m_12': { orderCur:15000, orderNext:15800, prodCur:20400, prodNext:'', plan:20400, actual:20400, daily:{9:6000,10:14400}, dailyColors:{9:'done',10:'done'} },
        'smt_m_13': { orderCur:24000, orderNext:30050, prodCur:18000, prodNext:'', plan:18000, actual:18000, daily:{8:9300,9:8700}, dailyColors:{8:'done',9:'done'} },
        'smt_m_14': { orderCur:1500, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:100, orderNext:500, prodCur:500, prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_16': { orderCur:2500, orderNext:1000, prodCur:200, prodNext:'', plan:200, actual:200, daily:{17:200}, dailyColors:{17:'done'} },
        'smt_m_17': { orderCur:2600, orderNext:1800, prodCur:2500, prodNext:'', plan:2500, actual:2500, daily:{15:2500}, dailyColors:{15:'done'} },
        'smt_m_18': { orderCur:100, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_19': { orderCur:100, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_20': { orderCur:2000, orderNext:2000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_21': { orderCur:500, orderNext:1500, prodCur:1700, prodNext:'', plan:1700, actual:1700, daily:{17:800,18:900}, dailyColors:{17:'done',18:'done'} },
        'smt_m_22': { orderCur:2300, orderNext:1600, prodCur:1650, prodNext:'', plan:1650, actual:1650, daily:{15:200,16:1450}, dailyColors:{15:'done',16:'done'} },
        'smt_m_23': { orderCur:2300, orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:100, orderNext:400, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{17:1000}, dailyColors:{17:'done'} },
        'smt_m_25': { orderCur:100, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:100, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:2000, orderNext:4000, prodCur:4000, prodNext:'', plan:4000, actual:4000, daily:{11:4000,12:4000}, dailyColors:{11:'done',12:'done'} },
        'smt_m_28': { orderCur:7000, orderNext:8000, prodCur:7000, prodNext:'', plan:7000, actual:7000, daily:{10:2600,11:4400,12:7000}, dailyColors:{10:'done',11:'done',12:'done'} },
        'smt_m_29': { orderCur:'', orderNext:130, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_30': { orderCur:'', orderNext:170, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_31': { orderCur:'', orderNext:1000, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{18:2000}, dailyColors:{18:'done'} },
        'smt_m_32': { orderCur:'', orderNext:'', prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{19:1500}, dailyColors:{19:'done'} },
        'smt_m_33': { orderCur:'', orderNext:'', prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{19:1500}, dailyColors:{19:'done'} },
        'smt_m_34': { orderCur:'', orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:2500, orderNext:2000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:150, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:150, orderNext:300, prodCur:500, prodNext:'', plan:500, actual:500, daily:{25:40,26:460}, dailyColors:{25:'done',26:'done'} },
        'smt_m_38': { orderCur:350, orderNext:250, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_45': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{25:100}, dailyColors:{25:'done'} },
        'smt_m_49': { orderCur:112, orderNext:'', prodCur:112, prodNext:'', plan:112, actual:112, daily:{23:90,24:22}, dailyColors:{23:'done',24:'done'} },
        'smt_m_50': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{23:200}, dailyColors:{23:'done'} },
        'smt_m_52': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{23:100}, dailyColors:{23:'done'} },
        'smt_m_54': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{24:200}, dailyColors:{24:'done'} },
        'smt_m_55': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{23:100}, dailyColors:{23:'done'} },
        'smt_m_56': { orderCur:200, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_62': { orderCur:30, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} }
      }
    },
    '2026-06': {
      availCur: 420,
      availNext: 320,
      rows: {
        'smt_m_01': { orderCur:12600, orderNext:3000, prodCur:9000, prodNext:'', plan:9000, actual:9000, daily:{8:3000}, dailyColors:{8:'done'} },
        'smt_m_02': { orderCur:8428, orderNext:15000, prodCur:27000, prodNext:'', plan:27000, actual:27000, daily:{8:8400}, dailyColors:{8:'done'} },
        'smt_m_03': { orderCur:36000, orderNext:39000, prodCur:48000, prodNext:'', plan:48000, actual:48000, daily:{5:16200,8:7800,23:24000}, dailyColors:{5:'done',8:'done',23:'done'} },
        'smt_m_04': { orderCur:6000, orderNext:6000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{23:3300,24:2700}, dailyColors:{23:'done',24:'done'} },
        'smt_m_05': { orderCur:41150, orderNext:39000, prodCur:39600, prodNext:'', plan:39600, actual:39600, daily:{4:10200,5:7800,22:18900,23:2700}, dailyColors:{4:'done',5:'done',22:'done',23:'done'} },
        'smt_m_10': { orderCur:6000, orderNext:3000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{2:3000,4:3000}, dailyColors:{2:'done',4:'done'} },
        'smt_m_12': { orderCur:15800, orderNext:12000, prodCur:12600, prodNext:'', plan:12600, actual:12600, daily:{2:1800,4:10800}, dailyColors:{2:'done',4:'done'} },
        'smt_m_13': { orderCur:18050, orderNext:18000, prodCur:30000, prodNext:'', plan:30000, actual:30000, daily:{1:2400,2:9600,18:5280,19:6720,22:6000}, dailyColors:{1:'done',2:'done',18:'done',19:'done',22:'done'} },
        'smt_m_14': { orderCur:1800, orderNext:1500, prodCur:4008, prodNext:'', plan:4008, actual:4008, daily:{1:2004,30:2004}, dailyColors:{1:'done',30:'done'} },
        'smt_m_15': { orderCur:500, orderNext:'', prodCur:500, prodNext:'', plan:500, actual:500, daily:{16:500}, dailyColors:{16:'done'} },
        'smt_m_16': { orderCur:1000, orderNext:2000, prodCur:2050, prodNext:'', plan:2050, actual:2050, daily:{25:2050}, dailyColors:{25:'done'} },
        'smt_m_17': { orderCur:2100, orderNext:2400, prodCur:2700, prodNext:'', plan:2700, actual:2700, daily:{12:200,15:1000,24:1500}, dailyColors:{12:'done',15:'done',24:'done'} },
        'smt_m_18': { orderCur:'', orderNext:500, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{17:1000}, dailyColors:{17:'done'} },
        'smt_m_19': { orderCur:500, orderNext:500, prodCur:250, prodNext:'', plan:250, actual:250, daily:{16:250}, dailyColors:{16:'done'} },
        'smt_m_20': { orderCur:2000, orderNext:3000, prodCur:4000, prodNext:'', plan:4000, actual:4000, daily:{15:1000,16:1000,25:250,26:1750}, dailyColors:{15:'done',16:'done',25:'done',26:'done'} },
        'smt_m_21': { orderCur:1500, orderNext:1000, prodCur:1050, prodNext:'', plan:1050, actual:1050, daily:{25:1050}, dailyColors:{25:'done'} },
        'smt_m_22': { orderCur:1900, orderNext:1600, prodCur:1900, prodNext:'', plan:1900, actual:1900, daily:{12:600,24:1300}, dailyColors:{12:'done',24:'done'} },
        'smt_m_23': { orderCur:1900, orderNext:1600, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:400, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:400, orderNext:'', prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{11:1000}, dailyColors:{11:'done'} },
        'smt_m_26': { orderCur:400, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:5000, orderNext:2000, prodCur:5400, prodNext:'', plan:5400, actual:5400, daily:{10:5400,11:5400}, dailyColors:{10:'done',11:'done'} },
        'smt_m_28': { orderCur:10000, orderNext:8000, prodCur:10400, prodNext:'', plan:10400, actual:10400, daily:{9:4800,10:5600,11:2400,26:4000,29:4000}, dailyColors:{9:'done',10:'done',11:'done',26:'done',29:'done'} },
        'smt_m_29': { orderCur:130, orderNext:'', prodCur:130, prodNext:'', plan:130, actual:130, daily:{9:130}, dailyColors:{9:'done'} },
        'smt_m_30': { orderCur:170, orderNext:'', prodCur:170, prodNext:'', plan:170, actual:170, daily:{9:170}, dailyColors:{9:'done'} },
        'smt_m_31': { orderCur:1000, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_32': { orderCur:1000, orderNext:500, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{}, dailyColors:{} },
        'smt_m_33': { orderCur:1000, orderNext:500, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{}, dailyColors:{} },
        'smt_m_34': { orderCur:500, orderNext:'', prodCur:500, prodNext:'', plan:500, actual:500, daily:{8:500}, dailyColors:{8:'done'} },
        'smt_m_35': { orderCur:4000, orderNext:2500, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{30:1320}, dailyColors:{30:'done'} },
        'smt_m_36': { orderCur:250, orderNext:400, prodCur:500, prodNext:'', plan:500, actual:500, daily:{1:500}, dailyColors:{1:'done'} },
        'smt_m_37': { orderCur:250, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:100, orderNext:250, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_42': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_43': { orderCur:'', orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_60': { orderCur:'', orderNext:200, prodCur:200, prodNext:'', plan:200, actual:200, daily:{26:200}, dailyColors:{26:'done'} },
        'smt_m_63': { orderCur:'', orderNext:30, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_64': { orderCur:'', orderNext:30, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_65': { orderCur:'', orderNext:30, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_67': { orderCur:2470, orderNext:'', prodCur:2470, prodNext:'', plan:2470, actual:2470, daily:{9:2470}, dailyColors:{9:'done'} }
      }
    },
    '2026-07': {
      availCur: 320,
      availNext: 310,
      rows: {
        'smt_m_01': { orderCur:3000, orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{22:3000}, dailyColors:{22:'done'} },
        'smt_m_02': { orderCur:15000, orderNext:9000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_03': { orderCur:30000, orderNext:24000, prodCur:30000, prodNext:'', plan:30000, actual:30000, daily:{1:15600,22:600,23:13800}, dailyColors:{1:'done',22:'done',23:'done'} },
        'smt_m_04': { orderCur:9000, orderNext:6000, prodCur:14400, prodNext:'', plan:14400, actual:14400, daily:{1:9600,22:4800}, dailyColors:{1:'done',22:'done'} },
        'smt_m_05': { orderCur:42000, orderNext:27000, prodCur:55800, prodNext:'', plan:55800, actual:55800, daily:{1:6300,2:29100,3:600,19:1200,22:18600}, dailyColors:{1:'done',2:'done',3:'done',19:'done',22:'done'} },
        'smt_m_10': { orderCur:9000, orderNext:12000, prodCur:18000, prodNext:'', plan:18000, actual:18000, daily:{3:2100,4:3900,17:7800,18:4200}, dailyColors:{3:'done',4:'done',17:'done',18:'done'} },
        'smt_m_12': { orderCur:12000, orderNext:15000, prodCur:18000, prodNext:'', plan:18000, actual:18000, daily:{4:12000,18:6000}, dailyColors:{4:'done',18:'done'} },
        'smt_m_13': { orderCur:21000, orderNext:24000, prodCur:20400, prodNext:'', plan:23400, actual:23400, daily:{3:15600,19:7800}, dailyColors:{3:'done',19:'done'} },
        'smt_m_14': { orderCur:1000, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:'', orderNext:100, prodCur:400, prodNext:'', plan:400, actual:400, daily:{8:100,25:300}, dailyColors:{8:'done',25:'done'} },
        'smt_m_16': { orderCur:2000, orderNext:1000, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{9:1000}, dailyColors:{9:'done'} },
        'smt_m_17': { orderCur:2400, orderNext:2400, prodCur:2400, prodNext:'', plan:2400, actual:2400, daily:{10:2400}, dailyColors:{10:'done'} },
        'smt_m_18': { orderCur:500, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_19': { orderCur:1000, orderNext:1000, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{8:1000,25:550,26:450}, dailyColors:{8:'done',25:'done',26:'done'} },
        'smt_m_20': { orderCur:3000, orderNext:2500, prodCur:1000, prodNext:'', plan:2500, actual:2500, daily:{8:300,9:700,26:1500}, dailyColors:{8:'done',9:'done',26:'done'} },
        'smt_m_21': { orderCur:1000, orderNext:1000, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{9:1900,10:100}, dailyColors:{9:'done',10:'done'} },
        'smt_m_22': { orderCur:1600, orderNext:1700, prodCur:1050, prodNext:'', plan:1050, actual:1050, daily:{10:1050}, dailyColors:{10:'done'} },
        'smt_m_23': { orderCur:1600, orderNext:1700, prodCur:6816, prodNext:'', plan:6816, actual:6816, daily:{23:6816}, dailyColors:{23:'done'} },
        'smt_m_24': { orderCur:'', orderNext:600, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:'', orderNext:600, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:'', orderNext:600, prodCur:1600, prodNext:'', plan:1600, actual:1600, daily:{23:1600}, dailyColors:{23:'done'} },
        'smt_m_27': { orderCur:2000, orderNext:5000, prodCur:4000, prodNext:'', plan:6000, actual:6000, daily:{8:2000,25:4000}, dailyColors:{8:'done',25:'done'} },
        'smt_m_28': { orderCur:8000, orderNext:7000, prodCur:7000, prodNext:'', plan:11000, actual:11000, daily:{5:4000,8:2000,23:500,24:4500}, dailyColors:{5:'done',8:'done',23:'done',24:'done'} },
        'smt_m_31': { orderCur:'', orderNext:1000, prodCur:4008, prodNext:'', plan:4008, actual:4008, daily:{25:4008}, dailyColors:{25:'done'} },
        'smt_m_32': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_33': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_34': { orderCur:'', orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{17:500}, dailyColors:{17:'done'} },
        'smt_m_35': { orderCur:2500, orderNext:2500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:200, orderNext:200, prodCur:501, prodNext:'', plan:501, actual:501, daily:{11:501}, dailyColors:{11:'done'} },
        'smt_m_37': { orderCur:200, orderNext:200, prodCur:500, prodNext:'', plan:500, actual:500, daily:{11:500}, dailyColors:{11:'done'} },
        'smt_m_38': { orderCur:200, orderNext:200, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_39': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{23:100}, dailyColors:{23:'done'} },
        'smt_m_40': { orderCur:50, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_42': { orderCur:100, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{16:200}, dailyColors:{16:'done'} },
        'smt_m_43': { orderCur:100, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{16:200}, dailyColors:{16:'done'} },
        'smt_m_49': { orderCur:224, orderNext:'', prodCur:224, prodNext:'', plan:224, actual:224, daily:{15:224}, dailyColors:{15:'done'} },
        'smt_m_51': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{15:200}, dailyColors:{15:'done'} },
        'smt_m_52': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{16:200}, dailyColors:{16:'done'} },
        'smt_m_53': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{15:50,16:150}, dailyColors:{15:'done',16:'done'} },
        'smt_m_56': { orderCur:300, orderNext:'', prodCur:300, prodNext:'', plan:300, actual:300, daily:{8:300}, dailyColors:{8:'done'} },
        'smt_m_60': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_62': { orderCur:'', orderNext:25, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_59': { orderCur:250, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_63': { orderCur:30, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_64': { orderCur:30, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_65': { orderCur:30, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_44': { orderCur:500, orderNext:'', prodCur:500, prodNext:'', plan:500, actual:500, daily:{16:500}, dailyColors:{16:'done'} },
        'smt_m_66': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{23:100}, dailyColors:{23:'done'} }
      }
    },
    '2026-08': {
      availCur: 310,
      availNext: 235,
      rows: {
        'smt_m_01': { orderCur:3000, orderNext:3000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_02': { orderCur:9000, orderNext:6000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_03': { orderCur:21000, orderNext:21000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{3:9600,4:2400}, dailyColors:{3:'done',4:'done'} },
        'smt_m_04': { orderCur:6000, orderNext:6000, prodCur:6600, prodNext:'', plan:6600, actual:6600, daily:{3:6600}, dailyColors:{3:'done'} },
        'smt_m_05': { orderCur:27000, orderNext:30000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{2:4200,3:10800}, dailyColors:{2:'done',3:'done'} },
        'smt_m_10': { orderCur:12000, orderNext:6000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{1:3000}, dailyColors:{1:'done'} },
        'smt_m_12': { orderCur:18000, orderNext:15000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{1:7500,2:4500}, dailyColors:{1:'done',2:'done'} },
        'smt_m_13': { orderCur:24000, orderNext:27000, prodCur:42000, prodNext:'', plan:42000, actual:42000, daily:{2:9600,30:4000,31:8000}, dailyColors:{2:'done',30:'done',31:'done'} },
        'smt_m_14': { orderCur:1500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:100, orderNext:300, prodCur:50, prodNext:'', plan:50, actual:50, daily:{18:50}, dailyColors:{18:'done'} },
        'smt_m_16': { orderCur:1000, orderNext:1000, prodCur:1550, prodNext:'', plan:1550, actual:1550, daily:{16:360,17:1190}, dailyColors:{16:'done',17:'done'} },
        'smt_m_17': { orderCur:2400, orderNext:1500, prodCur:1646, prodNext:'', plan:1646, actual:1646, daily:{1:1646}, dailyColors:{1:'done'} },
        'smt_m_18': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_19': { orderCur:1000, orderNext:500, prodCur:50, prodNext:'', plan:50, actual:50, daily:{18:50}, dailyColors:{18:'done'} },
        'smt_m_20': { orderCur:2500, orderNext:1500, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{18:250,19:1750}, dailyColors:{18:'done',19:'done'} },
        'smt_m_21': { orderCur:1000, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_22': { orderCur:1700, orderNext:1500, prodCur:2200, prodNext:'', plan:2200, actual:2200, daily:{1:1000,17:370,18:830}, dailyColors:{1:'done',17:'done',18:'done'} },
        'smt_m_23': { orderCur:1700, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:600, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:600, orderNext:200, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{22:1000}, dailyColors:{22:'done'} },
        'smt_m_26': { orderCur:600, orderNext:200, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:5000, orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{24:2500,25:500}, dailyColors:{24:'done',25:'done'} },
        'smt_m_28': { orderCur:9000, orderNext:8000, prodCur:10000, prodNext:'', plan:10000, actual:10000, daily:{8:2200,9:2200,16:1600,25:2200,26:1800}, dailyColors:{8:'done',9:'done',16:'done',25:'done',26:'done'} },
        'smt_m_31': { orderCur:1000, orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_34': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:2500, orderNext:1500, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{4:4000,5:2000}, dailyColors:{4:'done',5:'done'} },
        'smt_m_36': { orderCur:200, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:200, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:200, orderNext:450, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{22:475,23:525}, dailyColors:{22:'done',23:'done'} },
        'smt_m_39': { orderCur:100, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_60': { orderCur:70, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_62': { orderCur:25, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_59': { orderCur:250, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} }
      }
    },
    '2026-09': {
      availCur: 235,
      availNext: 220,
      rows: {
        'smt_m_01': { orderCur:3000, orderNext:6000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{4:6000}, dailyColors:{4:'done'} },
        'smt_m_02': { orderCur:6000, orderNext:9000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{3:13800,4:1200}, dailyColors:{3:'done',4:'done'} },
        'smt_m_03': { orderCur:21000, orderNext:24000, prodCur:24000, prodNext:'', plan:24000, actual:24000, daily:{4:6000,5:12000,9:6000}, dailyColors:{4:'done',5:'done',9:'done'} },
        'smt_m_04': { orderCur:6000, orderNext:6000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_05': { orderCur:27000, orderNext:30000, prodCur:30000, prodNext:'', plan:30000, actual:30000, daily:{5:3900,6:10500,8:15600}, dailyColors:{5:'done',6:'done',8:'done'} },
        'smt_m_10': { orderCur:9000, orderNext:12000, prodCur:27000, prodNext:'', plan:27000, actual:27000, daily:{1:12000,25:7000,26:8000}, dailyColors:{1:'done',25:'done',26:'done'} },
        'smt_m_12': { orderCur:12000, orderNext:15000, prodCur:15000, prodNext:'', plan:15000, actual:15000, daily:{1:1200,2:13800}, dailyColors:{1:'done',2:'done'} },
        'smt_m_13': { orderCur:30000, orderNext:18000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_14': { orderCur:'', orderNext:1850, prodCur:2700, prodNext:'', plan:2700, actual:2700, daily:{9:2700}, dailyColors:{9:'done'} },
        'smt_m_15': { orderCur:300, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_16': { orderCur:1000, orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{12:500}, dailyColors:{12:'done'} },
        'smt_m_17': { orderCur:1200, orderNext:1800, prodCur:2100, prodNext:'', plan:2100, actual:2100, daily:{11:1160,12:940}, dailyColors:{11:'done',12:'done'} },
        'smt_m_19': { orderCur:500, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_20': { orderCur:1500, orderNext:500, prodCur:1050, prodNext:'', plan:1050, actual:1050, daily:{13:1050}, dailyColors:{13:'done'} },
        'smt_m_21': { orderCur:500, orderNext:1000, prodCur:550, prodNext:'', plan:550, actual:550, daily:{12:550}, dailyColors:{12:'done'} },
        'smt_m_22': { orderCur:1500, orderNext:1100, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{10:1100,11:900}, dailyColors:{10:'done',11:'done'} },
        'smt_m_23': { orderCur:1500, orderNext:1100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:'', orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:200, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:200, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:3000, orderNext:3000, prodCur:4000, prodNext:'', plan:4000, actual:4000, daily:{15:2500,16:1500}, dailyColors:{15:'done',16:'done'} },
        'smt_m_28': { orderCur:8000, orderNext:5000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{16:1000,17:1500,22:2000,23:1500}, dailyColors:{16:'done',17:'done',22:'done',23:'done'} },
        'smt_m_29': { orderCur:'', orderNext:504, prodCur:504, prodNext:'', plan:504, actual:504, daily:{23:504}, dailyColors:{23:'done'} },
        'smt_m_30': { orderCur:'', orderNext:504, prodCur:504, prodNext:'', plan:504, actual:504, daily:{24:504}, dailyColors:{24:'done'} },
        'smt_m_31': { orderCur:1000, orderNext:'', prodCur:3960, prodNext:'', plan:3960, actual:3960, daily:{9:3960}, dailyColors:{9:'done'} },
        'smt_m_35': { orderCur:1500, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:100, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:100, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:550, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_50': { orderCur:300, orderNext:'', prodCur:300, prodNext:'', plan:300, actual:300, daily:{25:300}, dailyColors:{25:'done'} },
        'smt_m_55': { orderCur:100, orderNext:'', prodCur:100, prodNext:'', plan:100, actual:100, daily:{23:100}, dailyColors:{23:'done'} },
        'smt_m_56': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{23:200}, dailyColors:{23:'done'} }
      }
    },
    '2026-10': {
      availCur: 220,
      availNext: 320,
      rows: {
        'smt_m_01': { orderCur:9000, orderNext:12000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{2:6000,22:6000}, dailyColors:{2:'done',22:'done'} },
        'smt_m_02': { orderCur:9000, orderNext:15000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{3:12000}, dailyColors:{3:'done'} },
        'smt_m_03': { orderCur:24000, orderNext:9000, prodCur:9600, prodNext:'', plan:9600, actual:9600, daily:{4:6600,8:3000}, dailyColors:{4:'done',8:'done'} },
        'smt_m_04': { orderCur:6000, orderNext:9000, prodCur:7200, prodNext:'', plan:7200, actual:7200, daily:{4:7200}, dailyColors:{4:'done'} },
        'smt_m_05': { orderCur:27000, orderNext:27000, prodCur:36600, prodNext:'', plan:36600, actual:36600, daily:{8:12000,9:3600,25:8400,26:12600}, dailyColors:{8:'done',9:'done',25:'done',26:'done'} },
        'smt_m_10': { orderCur:12000, orderNext:15000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{22:3000}, dailyColors:{22:'done'} },
        'smt_m_12': { orderCur:15000, orderNext:18000, prodCur:27600, prodNext:'', plan:27600, actual:27600, daily:{2:8400,22:3900,23:12300,24:3000}, dailyColors:{2:'done',22:'done',23:'done',24:'done'} },
        'smt_m_13': { orderCur:18000, orderNext:27000, prodCur:27696, prodNext:'', plan:27696, actual:27696, daily:{9:6600,10:10800,11:600,24:6696,25:3000}, dailyColors:{9:'done',10:'done',11:'done',24:'done',25:'done'} },
        'smt_m_14': { orderCur:1850, orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:'', orderNext:600, prodCur:600, prodNext:'', plan:600, actual:600, daily:{15:600}, dailyColors:{15:'done'} },
        'smt_m_16': { orderCur:500, orderNext:1000, prodCur:550, prodNext:'', plan:550, actual:550, daily:{15:550}, dailyColors:{15:'done'} },
        'smt_m_17': { orderCur:2100, orderNext:1500, prodCur:900, prodNext:'', plan:900, actual:900, daily:{12:900}, dailyColors:{12:'done'} },
        'smt_m_20': { orderCur:500, orderNext:1500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{15:500}, dailyColors:{15:'done'} },
        'smt_m_21': { orderCur:1000, orderNext:500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_22': { orderCur:1100, orderNext:1500, prodCur:700, prodNext:'', plan:700, actual:700, daily:{12:700}, dailyColors:{12:'done'} },
        'smt_m_23': { orderCur:1100, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:300, orderNext:300, prodCur:1000, prodNext:'', plan:1000, actual:1000, daily:{11:1000}, dailyColors:{11:'done'} },
        'smt_m_25': { orderCur:300, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:300, orderNext:300, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:3000, orderNext:2000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_28': { orderCur:5000, orderNext:6000, prodCur:4000, prodNext:'', plan:4000, actual:4000, daily:{16:500,17:2000,18:1500}, dailyColors:{16:'done',17:'done',18:'done'} },
        'smt_m_29': { orderCur:504, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_30': { orderCur:504, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_31': { orderCur:'', orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:360, orderNext:1500, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:250, orderNext:300, prodCur:500, prodNext:'', plan:500, actual:500, daily:{18:80,19:420}, dailyColors:{18:'done',19:'done'} },
        'smt_m_37': { orderCur:250, orderNext:300, prodCur:500, prodNext:'', plan:500, actual:500, daily:{18:500}, dailyColors:{18:'done'} },
        'smt_m_38': { orderCur:200, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_45': { orderCur:'', orderNext:200, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_57': { orderCur:100, orderNext:300, prodCur:100, prodNext:'', plan:100, actual:100, daily:{11:100}, dailyColors:{11:'done'} },
        'smt_m_58': { orderCur:500, orderNext:500, prodCur:500, prodNext:'', plan:500, actual:500, daily:{11:500}, dailyColors:{11:'done'} },
        'smt_m_67': { orderCur:'', orderNext:'', prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{16:3000}, dailyColors:{16:'done'} },
        'smt_m_68': { orderCur:'', orderNext:'', prodCur:370, prodNext:'', plan:370, actual:370, daily:{11:370}, dailyColors:{11:'done'} }
      }
    },
    '2026-11': {
      availCur: 320,
      availNext: 290,
      rows: {
        'smt_m_01': { orderCur:12000, orderNext:'', prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{5:3000}, dailyColors:{5:'done'} },
        'smt_m_02': { orderCur:15000, orderNext:9000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{4:4800,5:1200}, dailyColors:{4:'done',5:'done'} },
        'smt_m_03': { orderCur:12000, orderNext:15000, prodCur:12000, prodNext:'', plan:12000, actual:12000, daily:{1:4800,2:7200}, dailyColors:{1:'done',2:'done'} },
        'smt_m_04': { orderCur:9000, orderNext:3000, prodCur:4800, prodNext:'', plan:4800, actual:4800, daily:{1:2400,4:2400}, dailyColors:{1:'done',4:'done'} },
        'smt_m_05': { orderCur:36000, orderNext:18000, prodCur:6000, prodNext:'', plan:6000, actual:6000, daily:{1:6000}, dailyColors:{1:'done'} },
        'smt_m_10': { orderCur:15000, orderNext:21000, prodCur:21000, prodNext:'', plan:36000, actual:36000, daily:{6:9000,8:3000,30:7200}, dailyColors:{6:'done',8:'done',30:'done'} },
        'smt_m_12': { orderCur:18000, orderNext:18000, prodCur:21000, prodNext:'', plan:21000, actual:21000, daily:{8:6000}, dailyColors:{8:'done'} },
        'smt_m_13': { orderCur:24000, orderNext:33000, prodCur:24000, prodNext:'', plan:24000, actual:24000, daily:{8:2280,9:10920,10:10800}, dailyColors:{8:'done',9:'done',10:'done'} },
        'smt_m_14': { orderCur:2400, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_15': { orderCur:600, orderNext:300, prodCur:300, prodNext:'', plan:300, actual:300, daily:{17:300}, dailyColors:{17:'done'} },
        'smt_m_16': { orderCur:1000, orderNext:1500, prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{3:1000,17:500}, dailyColors:{3:'done',17:'done'} },
        'smt_m_17': { orderCur:2400, orderNext:3900, prodCur:3852, prodNext:'', plan:3852, actual:3852, daily:{3:400,4:900,15:1140,16:1412}, dailyColors:{3:'done',4:'done',15:'done',16:'done'} },
        'smt_m_20': { orderCur:3500, orderNext:1500, prodCur:3500, prodNext:'', plan:3500, actual:3500, daily:{17:1100,18:2400}, dailyColors:{17:'done',18:'done'} },
        'smt_m_21': { orderCur:1000, orderNext:1000, prodCur:2000, prodNext:'', plan:2000, actual:2000, daily:{2:1000,16:600,17:400}, dailyColors:{2:'done',16:'done',17:'done'} },
        'smt_m_22': { orderCur:1919, orderNext:1000, prodCur:1400, prodNext:'', plan:1400, actual:1400, daily:{13:550,15:850}, dailyColors:{13:'done',15:'done'} },
        'smt_m_23': { orderCur:1919, orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_24': { orderCur:300, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_25': { orderCur:300, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_26': { orderCur:300, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_27': { orderCur:3000, orderNext:3000, prodCur:3000, prodNext:'', plan:3000, actual:3000, daily:{24:3000,26:3000}, dailyColors:{24:'done',26:'done'} },
        'smt_m_28': { orderCur:9000, orderNext:10000, prodCur:10000, prodNext:'', plan:10000, actual:10000, daily:{22:4240,23:5040,24:1120,25:6160,26:3440}, dailyColors:{22:'done',23:'done',24:'done',25:'done',26:'done'} },
        'smt_m_31': { orderCur:1000, orderNext:'', prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_35': { orderCur:2500, orderNext:1000, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_36': { orderCur:300, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_37': { orderCur:300, orderNext:400, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_38': { orderCur:150, orderNext:350, prodCur:1500, prodNext:'', plan:1500, actual:1500, daily:{18:30,19:1320,20:150}, dailyColors:{18:'done',19:'done',20:'done'} },
        'smt_m_45': { orderCur:200, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{29:200}, dailyColors:{29:'done'} },
        'smt_m_57': { orderCur:300, orderNext:'', prodCur:300, prodNext:'', plan:300, actual:300, daily:{11:300}, dailyColors:{11:'done'} },
        'smt_m_58': { orderCur:500, orderNext:'', prodCur:500, prodNext:'', plan:500, actual:500, daily:{11:500}, dailyColors:{11:'done'} },
        'smt_m_59': { orderCur:100, orderNext:100, prodCur:'', prodNext:'', plan:'', actual:'', daily:{}, dailyColors:{} },
        'smt_m_60': { orderCur:50, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{27:200}, dailyColors:{27:'done'} },
        'smt_m_61': { orderCur:50, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{20:200}, dailyColors:{20:'done'} },
        'smt_m_62': { orderCur:50, orderNext:'', prodCur:200, prodNext:'', plan:200, actual:200, daily:{27:200}, dailyColors:{27:'done'} },
        'smt_m_69': { orderCur:10, orderNext:'', prodCur:10, prodNext:'', plan:10, actual:10, daily:{12:10}, dailyColors:{12:'done'} },
        'smt_m_70': { orderCur:10, orderNext:'', prodCur:10, prodNext:'', plan:10, actual:10, daily:{12:10}, dailyColors:{12:'done'} },
        'smt_m_71': { orderCur:50, orderNext:'', prodCur:50, prodNext:'', plan:50, actual:50, daily:{11:50}, dailyColors:{11:'done'} },
        'smt_m_72': { orderCur:50, orderNext:'', prodCur:50, prodNext:'', plan:50, actual:50, daily:{11:50}, dailyColors:{11:'done'} },
        'smt_m_73': { orderCur:50, orderNext:'', prodCur:50, prodNext:'', plan:50, actual:50, daily:{11:50}, dailyColors:{11:'done'} }
      }
    },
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

  // 열 숨김 그룹: 1.modelInfo, 2.orders, 3.prodCur, 4.prodNext (SMT 계획/실적/잔량은 항상 표시)
  const SMT_HIDE_GROUP_KEYS = ['modelInfo', 'orders', 'prodCur', 'prodNext'];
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

  const SMT_PLANNED_ONLY_KEY = 'pms_smt_planned_only_v1';
  let smtPlannedOnly = (() => {
    try { return localStorage.getItem(SMT_PLANNED_ONLY_KEY) === '1'; } catch (e) { return false; }
  })();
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

  function getPrevMonthKey(ymKey) {
    const [yStr, mStr] = String(ymKey || '').split('-');
    let y = Number(yStr) || 2026;
    let m = Number(mStr) || 1;
    m -= 1;
    if (m < 1) { m = 12; y -= 1; }
    return getMonthKey(y, m);
  }

  function isModelActiveInYm(m, ymKey) {
    if (!m) return false;
    const s = String(m.startYm || '').trim();
    const e = String(m.endYm || '').trim();
    if (s && ymKey < s) return false;
    if (e && ymKey > e) return false;
    return true;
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
    const months2026_01_11 = ['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'];
    let targetMonths;
    if (data.excelSeedVersion === '202701_v2') {
      targetMonths = months2026_01_11;
    } else if (data.excelSeedVersion === '202612_v1') {
      targetMonths = months2026_01_11.concat(['2027-01']);
    } else {
      targetMonths = months2026_01_11.concat(['2026-12', '2027-01']);
    }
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

  const DEFAULT_PRODUCT_CODE_BY_ASSY = {
    '905-A008S': 'PDCRW-0001',
    '905-A010S': 'PDCFW-0701',
    '905-A007S': 'PDCRS-1003',
    '905-A006S': 'PDCFS-1702',
    '905-A005S': 'PDCPS-1002',
    '905-A019S': 'PDAFW-0003',
    '905-A017S': 'PDIFS-4702',
    '905-A018S': 'PDIPS-4002',
    '905-A009S': 'PDBIX-0001',
    '906-A026S': 'PLESW-2100',
    '906-A023S': 'PLEMW-2101',
    '906-A040S': 'PLEMC-3100, PLEMC-3200, PLEMC-3202',
    '906-A031S': 'PLESC-2101, PLESC-2201',
    '906-A027S': 'PLCSW-2102',
    '906-A024S': 'PLSSW-2101',
    '906-A025S': 'PLHMW-2102',
    '906-A038S': 'PLEMW-2122',
    '906-G017S': 'PLEMW-2122',
    '906-A030S': 'PLEWW-2132',
    '906-A022S': 'PLEWW-1101',
    '906-G016S': 'PLEWW-1101',
    '903-A014S': 'PMGIO-2231',
    '903-A015S': 'PMGIO-2452',
    '903-A019S': 'PMAIO-4220',
    '903-A020S': 'PMAIO-4440',
    '908-G001S': 'PACBR-0048',
    '903-A004S': 'PMIIX-3100',
    '903-H001S': 'PMIIX-3100',
    '910-A002S': 'PBMXX-2007',
    '910-A001S': 'PBSLR-2004, PBSLW-2004',
    '902-A007S': 'PTGXX-4400',
    '902-E006S': 'PTGXX-4400',
    '904-A006S': 'PPXXX-1201, PPXXX-1203, PPXXX-1206',
    '904-E006S': 'PPXXX-1201, PPXXX-1203, PPXXX-1206',
    '905-A026S': 'PDWFS-1000',
    '905-A025S': 'PDWPS-1000',
    '907-A008S': 'PSSSX-3001, PSSFX-3001, PSSSE-3001, PSSFE-3001',
    '900-A003S': 'PFRVE-3020',
    '900-B006S': 'PFRVE-3020',
    '900-D007S': 'PFRVE-3020'
  };

  function applyDefaultProductCodesToModels(models) {
    if (!Array.isArray(models)) return false;
    let changed = false;
    models.forEach(m => {
      if (!m || !m.code) return;
      if (String(m.productCode || '').trim()) return;
      const mapped = DEFAULT_PRODUCT_CODE_BY_ASSY[String(m.code).trim()];
      if (mapped) {
        m.productCode = mapped;
        changed = true;
      }
    });
    return changed;
  }

  function getDefaultSmtData() {
    const models = DEFAULT_SMT_MODELS.map(m => ({ ...m }));
    applyDefaultProductCodesToModels(models);
    return {
      models,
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
          const c1 = applyExcelSeedToSmtData(smtData);
          const c2 = applyDefaultProductCodesToModels(smtData.models);
          if (c1 || c2) saveLocalSmtData();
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
      const allOpt = document.createElement('option');
      allOpt.value = 'all';
      allOpt.textContent = '전체';
      monthSel.appendChild(allOpt);
      for (let mo = 1; mo <= 12; mo++) {
        const opt = document.createElement('option');
        opt.value = String(mo);
        opt.textContent = `${mo}월`;
        if (mo === smtCurrentMonth) opt.selected = true;
        monthSel.appendChild(opt);
      }
    }

    bindSmtEvents();

    if (window.SmtSubViewModule) {
      window.SmtSubViewModule.bindEvents();
      window.SmtSubViewModule.syncToolbar();
      wrap.classList.toggle('is-subview', window.SmtSubViewModule.getActiveView() !== 'plan');
      if (window.SmtSubViewModule.getActiveView() !== 'plan') {
        window.SmtSubViewModule.render();
        return;
      }
    }
    if (monthSel && monthSel.value === 'all') {
      monthSel.value = String(smtCurrentMonth);
    }

    const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
    const monthBucket = ensureMonthBucket(ymKey);
    const daysInMonth = new Date(smtCurrentYear, smtCurrentMonth, 0).getDate();
    const nextMonthNum = smtCurrentMonth === 12 ? 1 : smtCurrentMonth + 1;

    const showInfo = !smtHiddenGroups.has('modelInfo');
    const showOrders = !smtHiddenGroups.has('orders');
    const showProdCur = !smtHiddenGroups.has('prodCur');
    const showProdNext = !smtHiddenGroups.has('prodNext');
    const showPlan = true;
    const showActual = true;
    const showRemain = true;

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

    const hasRowPlanOrSchedule = (rd) => {
      if (!rd) return false;
      if (parseNum(rd.plan) > 0 || parseNum(rd.actual) > 0) {
        return true;
      }
      if (rd.daily && typeof rd.daily === 'object') {
        return Object.values(rd.daily).some(v => parseNum(v) > 0);
      }
      return false;
    };

    const plannedOnlyBtn = document.getElementById('btn-smt-planned-only');
    if (plannedOnlyBtn) {
      plannedOnlyBtn.classList.toggle('is-active', smtPlannedOnly);
    }

    const q = smtSearchQuery.trim().toLowerCase();
    const filteredModels = (smtData.models || []).filter(m => {
      if (!isModelActiveInYm(m, ymKey)) return false;
      if (smtPlannedOnly) {
        const rd = monthBucket && monthBucket.rows ? monthBucket.rows[m.id] : null;
        if (!hasRowPlanOrSchedule(rd)) return false;
      }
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

  function openSmtMasterModal() {
    let modal = document.getElementById('smt-master-modal');
    if (modal) modal.remove();
    if (!smtData) loadLocalSmtData();

    const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
    const rawCertItems = (typeof window.getCertMasterItems === 'function') ? window.getCertMasterItems() : [];
    const certItems = rawCertItems.filter(it => it && (it.useYn || '사용') === '사용');

    modal = document.createElement('div');
    modal.id = 'smt-master-modal';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;z-index:9750;background:rgba(15,23,42,0.5);display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `
      <div class="smt-master-modal-box">
        <div class="cert-modal-head">
          <h3 class="cert-modal-title" id="smt-master-title">SMT 모델 마스터 관리</h3>
          <button type="button" class="btn-close-modal" id="btn-smt-master-close" title="닫기">&times;</button>
        </div>
        <div class="smt-master-toolbar">
          <input type="text" id="smt-master-search" class="form-input form-input-sm" placeholder="Model명 / 제품코드 / ASSY CODE / PCB 검색" style="width:280px;" autocomplete="off">
          <label class="smt-inv-toggle-lbl">
            <input type="checkbox" id="smt-master-show-disc" checked>
            <span>단종 모델 포함</span>
          </label>
          <span id="smt-master-count-badge" class="smt-kpi-pill"></span>
          <button type="button" class="btn btn-sm btn-primary" id="btn-smt-master-add" style="margin-left:auto;">+ 모델 추가</button>
        </div>
        <div class="smt-master-scroll">
          <table class="smt-sub-table smt-master-table">
            <thead>
              <tr>
                <th style="width:40px;">No</th>
                <th style="min-width:165px;">Model명 *</th>
                <th style="width:120px;">제품코드</th>
                <th style="width:105px;">ASSY CODE *</th>
                <th style="min-width:165px;">PCB</th>
                <th style="width:56px;">점수</th>
                <th style="width:52px;">Array</th>
                <th style="width:58px;">ST(초)</th>
                <th style="width:60px;">EA/1h</th>
                <th style="width:54px;">M/T</th>
                <th style="width:52px;">AOI</th>
                <th style="width:48px;">Item</th>
                <th style="width:118px;">적용 시작 월</th>
                <th style="width:118px;">단종(종료) 월</th>
                <th style="width:132px;">관리</th>
              </tr>
            </thead>
            <tbody id="smt-master-tbody"></tbody>
          </table>
        </div>
        <div class="cert-modal-foot" style="display:flex;justify-content:space-between;align-items:center;padding:10px 16px;border-top:1px solid var(--border-light);background:var(--bg-subtle,#f8fafc);">
          <span style="font-size:12px;color:var(--text-muted);">* 수정 내용은 입력 즉시 자동 저장되며, 단종/개정 시 이전 월 실적은 그대로 보존됩니다.</span>
          <button type="button" class="btn btn-sm btn-primary" id="btn-smt-master-done">완료</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const tbody = modal.querySelector('#smt-master-tbody');
    const searchInp = modal.querySelector('#smt-master-search');
    const showDiscChk = modal.querySelector('#smt-master-show-disc');
    const countBadge = modal.querySelector('#smt-master-count-badge');

    const renderMasterRows = () => {
      const q = String(searchInp.value || '').trim().toLowerCase();
      const showDisc = !!showDiscChk.checked;
      const list = (smtData.models || []).map((m, idx) => ({ m, idx })).filter(({ m }) => {
        const isDisc = !!(m.endYm && ymKey > m.endYm);
        if (!showDisc && isDisc) return false;
        if (!q) return true;
        return `${m.model || ''} ${m.productCode || ''} ${m.code || ''} ${m.pcb || ''}`.toLowerCase().includes(q);
      });
      if (countBadge) countBadge.innerHTML = `표시 <strong>${list.length}</strong> / 전체 ${(smtData.models || []).length}건`;

      // 동일 Model명 기준으로 그룹핑 (빈 Model명은 개별 그룹)
      const groups = [];
      const groupByKey = new Map();
      list.forEach(entry => {
        const mName = String(entry.m.model || '').trim();
        const gKey = mName ? `M::${mName}` : `RAW::${entry.idx}`;
        let grp = groupByKey.get(gKey);
        if (!grp) {
          grp = { modelName: mName, rows: [] };
          groupByKey.set(gKey, grp);
          groups.push(grp);
        }
        grp.rows.push(entry);
      });

      tbody.innerHTML = groups.map((grp, grpNo) => {
        const span = grp.rows.length;
        const idxListAttr = grp.rows.map(r => r.idx).join(',');
        const firstM = grp.rows[0].m;
        const firstIdx = grp.rows[0].idx;
        const lastIdx = grp.rows[span - 1].idx;
        const pcCodes = String(firstM.productCode || '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
        const pcMain = pcCodes[0] || '';
        const pcExtra = pcCodes.length > 1 ? pcCodes.length - 1 : 0;
        return grp.rows.map(({ m, idx }, subIdx) => {
          const isDisc = !!(m.endYm && ymKey > m.endYm);
          const ea1h = calcEaPerHour(m.st);
          const mergedCells = subIdx === 0 ? `
            <td rowspan="${span}" class="text-center" style="color:#64748b;font-weight:600;vertical-align:middle;">${grpNo + 1}</td>
            <td rowspan="${span}" style="vertical-align:middle;">
              <div style="display:flex;align-items:center;gap:4px;">
                <input type="text" class="smt-cell-inp smt-mm-inp text-left font-bold" data-mm-field="model" data-mm-group="${idxListAttr}" value="${escHtml(firstM.model || '')}" placeholder="Model명" style="flex:1;min-width:0;">
                <button type="button" class="btn btn-xs btn-outline" data-mm-add-assy="${lastIdx}" data-mm-src-idx="${firstIdx}" title="이 품명에 ASSY CODE 추가" style="padding:1px 6px;font-size:11px;white-space:nowrap;flex-shrink:0;">+ ASSY</button>
              </div>
            </td>
            <td rowspan="${span}" class="smt-mm-prodcode-cell" data-mm-group="${idxListAttr}" data-mm-src-idx="${firstIdx}" style="vertical-align:middle;">
              <div class="smt-mm-pc-wrap" style="display:flex;align-items:center;gap:4px;">
                <input type="text" class="smt-cell-inp smt-mm-inp" data-mm-field="productCode" data-mm-group="${idxListAttr}" value="${escHtml(pcMain)}" placeholder="제품코드 (클릭/수기)" autocomplete="off" style="flex:1;min-width:0;">
                ${pcExtra > 0 ? `<span class="smt-mm-pc-badge">+${pcExtra}</span>` : ''}
              </div>
            </td>
          ` : '';
          return `
            <tr data-m-idx="${idx}" class="${isDisc ? 'is-discontinued' : ''}">
              ${mergedCells}
              <td><input type="text" class="smt-cell-inp smt-mm-inp" data-mm-field="code" value="${escHtml(m.code || '')}" placeholder="ASSY CODE"></td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-left" data-mm-field="pcb" value="${escHtml(m.pcb || '')}"></td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-right" data-mm-field="score" value="${m.score ?? ''}"></td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-right" data-mm-field="array" value="${m.array ?? ''}"></td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-right" data-mm-field="st" value="${m.st ?? ''}"></td>
              <td class="text-right smt-mm-ea1h" style="color:#0369a1;font-weight:700;padding-right:6px;">${ea1h > 0 ? Math.round(ea1h).toLocaleString() : '-'}</td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-right" data-mm-field="mt" value="${m.mt ?? ''}"></td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-right" data-mm-field="aoi" value="${m.aoi ?? ''}"></td>
              <td><input type="text" class="smt-cell-inp smt-mm-inp text-right" data-mm-field="item" value="${m.item ?? ''}"></td>
              <td><input type="month" class="smt-cell-inp smt-mm-inp" data-mm-field="startYm" value="${escHtml(m.startYm || '')}"></td>
              <td><input type="month" class="smt-cell-inp smt-mm-inp" data-mm-field="endYm" value="${escHtml(m.endYm || '')}"></td>
              <td class="text-center" style="white-space:nowrap;">
                <button type="button" class="smt-mm-act-btn ${m.endYm ? 'is-restore' : 'is-disc'}" data-mm-act="toggleDisc" title="${m.endYm ? '단종 해제(복구)' : `${ymKey}부터 단종`}">${m.endYm ? '복구' : '단종'}</button>
                <button type="button" class="smt-mm-act-btn is-rev" data-mm-act="revise" title="${ymKey}부터 새 버전으로 개정">개정</button>
                <button type="button" class="smt-mm-act-btn is-del" data-mm-act="delete" title="완전 삭제">&times;</button>
              </td>
            </tr>
          `;
        }).join('');
      }).join('') || '<tr><td colspan="15" class="text-center" style="padding:24px;color:var(--text-muted);">표시할 모델이 없습니다.</td></tr>';
    };

    renderMasterRows();

    searchInp.addEventListener('input', renderMasterRows);
    showDiscChk.addEventListener('change', renderMasterRows);

    modal.querySelector('#btn-smt-master-add').addEventListener('click', () => {
      smtData.models.unshift({
        id: `smt_m_${Date.now().toString(36)}`,
        model: '',
        productCode: '',
        code: '',
        pcb: '',
        score: null,
        array: null,
        st: null,
        mt: null,
        aoi: null,
        item: null,
        startYm: ymKey,
        endYm: ''
      });
      scheduleSaveSmtToDb();
      renderMasterRows();
      tbody.querySelector('tr[data-m-idx="0"] input[data-mm-field="model"]')?.focus();
    });

    let activeProdCodePopCleanup = null;
    const closeProdCodePopover = () => {
      if (activeProdCodePopCleanup) {
        activeProdCodePopCleanup();
        activeProdCodePopCleanup = null;
      }
      document.querySelectorAll('.smt-mm-prodcode-popover').forEach(el => el.remove());
    };

    const parseCodeList = (str) => String(str || '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);

    const certNameMap = new Map();
    certItems.forEach(ci => {
      const c = String(ci?.code || '').trim();
      if (c && !certNameMap.has(c)) {
        certNameMap.set(c, String(ci.altName || ci.name || ci.modelName || '').trim());
      }
    });

    const updateProdCodeCellBadge = (cell, fullStr) => {
      if (!cell) return;
      const wrapDiv = cell.querySelector('.smt-mm-pc-wrap');
      if (!wrapDiv) return;
      const codes = parseCodeList(fullStr);
      let badge = wrapDiv.querySelector('.smt-mm-pc-badge');
      if (codes.length > 1) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'smt-mm-pc-badge';
          wrapDiv.appendChild(badge);
        }
        badge.textContent = `+${codes.length - 1}`;
      } else if (badge) {
        badge.remove();
      }
    };

    const closeProdCodeTooltip = () => {
      document.querySelectorAll('.smt-mm-note-tooltip').forEach(el => el.remove());
    };

    const openProdCodeTooltip = (cell, item) => {
      closeProdCodeTooltip();
      if (document.querySelector('.smt-mm-prodcode-popover')) return;
      const codes = parseCodeList(item && item.productCode);
      if (codes.length === 0) return;

      const tip = document.createElement('div');
      tip.className = 'smt-mm-note-tooltip';
      tip.innerHTML = `
        <div class="smt-mm-note-hdr">등록 제품코드 (${codes.length}건)</div>
        <div class="smt-mm-note-body">
          ${codes.map((c, i) => {
            const nm = certNameMap.get(c) || '수기 등록 품목';
            return `<div class="smt-mm-note-line"><span class="smt-mm-note-no">${i + 1}.</span><span class="smt-mm-note-code">${escHtml(c)}</span><span class="smt-mm-note-name">${escHtml(nm)}</span></div>`;
          }).join('')}
        </div>
      `;
      document.body.appendChild(tip);

      const rect = cell.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const tw = tip.offsetWidth || 280;
      const th = tip.offsetHeight || 120;
      const left = Math.min(rect.left, vw - tw - 12);
      const top = (rect.bottom + th + 10 <= vh) ? rect.bottom + 6 : Math.max(8, rect.top - th - 6);
      tip.style.left = `${Math.max(8, left)}px`;
      tip.style.top = `${top}px`;
    };

    const getRelatedCertItems = (item) => {
      const presetCodes = new Set(parseCodeList(DEFAULT_PRODUCT_CODE_BY_ASSY[String(item.code || '').trim()] || ''));
      const curCodes = new Set(parseCodeList(item.productCode || ''));
      const modelStr = String(item.model || '').toLowerCase();
      const pcbStr = String(item.pcb || '').toLowerCase();
      const tokens = `${modelStr} ${pcbStr}`
        .replace(/[()_,\-\/]+/g, ' ')
        .split(/\s+/)
        .map(t => t.trim())
        .filter(t => t.length >= 2 && !['main', 'sub', 'top', 'bot', '유도등', '수신기', '감지기'].includes(t));

      const matched = [];
      const seen = new Set();
      certItems.forEach(ci => {
        const c = String(ci?.code || '').trim();
        if (!c || seen.has(c)) return;
        const hay = `${c} ${ci.altName || ''} ${ci.name || ''} ${ci.spec || ''} ${ci.modelName || ''}`.toLowerCase();
        const isPreset = presetCodes.has(c) || curCodes.has(c);
        let isKw = false;
        if (!isPreset) {
          if (modelStr.includes('gt1') && hay.includes('gt1')) isKw = true;
          else if (modelStr.includes('p형 수신기') && hay.includes('f3p')) isKw = true;
          else if (modelStr.includes('red box') && (hay.includes('redbox') || hay.includes('red box'))) isKw = true;
          else if (modelStr.includes('t4g') && hay.includes('t4g')) isKw = true;
          else if (modelStr.includes('소방전원') && hay.includes('소방전원')) isKw = true;
          else if (modelStr.includes('수동조작함') && modelStr.includes('스프링클러') && hay.includes('스프링클러')) isKw = true;
          else if (modelStr.includes('시각경보기') && modelStr.includes('동기식') && hay.includes('시각경보기 동기식')) isKw = true;
          else if (modelStr.includes('시각경보기') && modelStr.includes('동조기') && hay.includes('동조기')) isKw = true;
          else if (tokens.some(tk => hay.includes(tk))) isKw = true;
        }
        if (isPreset || isKw) {
          seen.add(c);
          matched.push({
            code: c,
            name: String(ci.altName || ci.name || '').trim(),
            spec: String(ci.modelName || '').trim()
          });
        }
      });

      // 수기로 입력된 코드 중 품목정보에 없는 코드도 목록 상단에 표시
      curCodes.forEach(c => {
        if (!seen.has(c)) {
          seen.add(c);
          matched.unshift({ code: c, name: '수기 등록 품목', spec: '' });
        }
      });
      return matched;
    };

    const openProdCodePopover = (inp, idx) => {
      closeProdCodeTooltip();
      closeProdCodePopover();
      const item = smtData.models[idx];
      if (!item) return;

      const pop = document.createElement('div');
      pop.className = 'smt-lot-assy-popover smt-mm-prodcode-popover';
      pop.style.zIndex = '9850';
      pop.style.width = '290px';
      pop.style.maxHeight = 'none';
      pop.style.overflow = 'visible';

      const renderPopBody = () => {
        const prevListEl = pop.querySelector('.smt-mm-pop-list');
        const prevScrollTop = prevListEl ? prevListEl.scrollTop : 0;
        const curList = parseCodeList(item.productCode || '');
        const curSet = new Set(curList);
        const related = getRelatedCertItems(item);

        const listHtml = related.length > 0
          ? related.map(r => {
              const checked = curSet.has(r.code);
              return `
                <button type="button" class="smt-lot-assy-pop-item" data-pc-toggle="${escHtml(r.code)}" style="display:flex;flex-direction:row;align-items:center;gap:8px;">
                  <input type="checkbox" ${checked ? 'checked' : ''} style="margin:0;pointer-events:none;">
                  <div style="min-width:0;flex:1;">
                    <div class="smt-lot-assy-pop-code">${escHtml(r.code)}</div>
                    <div class="smt-lot-assy-pop-meta">${escHtml(r.name)}${r.spec ? ` · ${escHtml(r.spec)}` : ''}</div>
                  </div>
                </button>
              `;
            }).join('')
          : `<div class="smt-lot-assy-pop-empty">연결 가능한 품목정보가 없습니다.<br>직접 수기 입력하거나 아래에서 추가하세요.</div>`;

        pop.innerHTML = `
          <div class="smt-mm-pop-list" style="max-height:220px;overflow-y:auto;">${listHtml}</div>
          <div style="border-top:1px solid var(--border-light,#e2e8f0);padding:6px 8px;display:flex;gap:4px;background:var(--bg-subtle,#f8fafc);">
            <input type="text" class="form-input form-input-sm smt-mm-manual-pc-inp" placeholder="제품코드 직접 입력" style="flex:1;min-width:0;height:26px;font-size:11.5px;">
            <button type="button" class="btn btn-xs btn-primary" data-pc-add="1" style="white-space:nowrap;">+ 품목추가</button>
          </div>
        `;
        const nextListEl = pop.querySelector('.smt-mm-pop-list');
        if (nextListEl && prevScrollTop > 0) nextListEl.scrollTop = prevScrollTop;
      };

      renderPopBody();
      document.body.appendChild(pop);

      const rect = inp.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pw = pop.offsetWidth || 290;
      const ph = pop.offsetHeight || 240;
      const left = Math.min(rect.left, vw - pw - 10);
      const top = (rect.bottom + ph + 8 <= vh) ? rect.bottom + 4 : Math.max(8, rect.top - ph - 4);
      pop.style.left = `${Math.max(8, left)}px`;
      pop.style.top = `${top}px`;

      const groupIndices = String(inp.dataset.mmGroup || '')
        .split(',')
        .map(s => Number(s.trim()))
        .filter(n => Number.isFinite(n) && n >= 0);
      const syncProductCodeToGroup = (val) => {
        const targets = groupIndices.length > 0 ? groupIndices : [idx];
        targets.forEach(gIdx => {
          if (smtData.models[gIdx]) smtData.models[gIdx].productCode = val;
        });
        updateProdCodeCellBadge(inp.closest('.smt-mm-prodcode-cell'), val);
      };

      const applyManualAdd = () => {
        const addInp = pop.querySelector('.smt-mm-manual-pc-inp');
        const newCodes = parseCodeList(addInp ? addInp.value : '');
        if (!newCodes.length) {
          if (addInp) addInp.focus();
          return;
        }
        const curSet = new Set(parseCodeList(item.productCode || ''));
        newCodes.forEach(c => curSet.add(c));
        const nextVal = Array.from(curSet).join(', ');
        syncProductCodeToGroup(nextVal);
        inp.value = nextVal;
        scheduleSaveSmtToDb();
        renderPopBody();
      };

      pop.addEventListener('click', (ev) => {
        const toggleBtn = ev.target.closest('[data-pc-toggle]');
        if (toggleBtn) {
          ev.preventDefault();
          const code = toggleBtn.dataset.pcToggle;
          const curSet = new Set(parseCodeList(item.productCode || ''));
          if (curSet.has(code)) curSet.delete(code);
          else curSet.add(code);
          const nextVal = Array.from(curSet).join(', ');
          syncProductCodeToGroup(nextVal);
          inp.value = nextVal;
          const chk = toggleBtn.querySelector('input[type="checkbox"]');
          if (chk) chk.checked = curSet.has(code);
          scheduleSaveSmtToDb();
          return;
        }
        const addBtn = ev.target.closest('[data-pc-add]');
        if (addBtn) {
          ev.preventDefault();
          applyManualAdd();
        }
      });

      pop.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' && ev.target.classList.contains('smt-mm-manual-pc-inp')) {
          ev.preventDefault();
          applyManualAdd();
        }
      });

      const onDocDown = (ev) => {
        if (ev.target === inp || pop.contains(ev.target)) return;
        closeProdCodePopover();
      };
      const onKey = (ev) => {
        if (ev.key === 'Escape') closeProdCodePopover();
      };
      const scrollBox = modal.querySelector('.smt-master-scroll');
      document.addEventListener('mousedown', onDocDown);
      document.addEventListener('keydown', onKey);
      if (scrollBox) scrollBox.addEventListener('scroll', closeProdCodePopover, { passive: true });
      activeProdCodePopCleanup = () => {
        document.removeEventListener('mousedown', onDocDown);
        document.removeEventListener('keydown', onKey);
        if (scrollBox) scrollBox.removeEventListener('scroll', closeProdCodePopover);
      };
    };

    tbody.addEventListener('focusin', (e) => {
      const inp = e.target.closest('input[data-mm-field="productCode"]');
      if (!inp) return;
      const tr = inp.closest('tr[data-m-idx]');
      const idx = tr ? Number(tr.dataset.mIdx) : -1;
      if (idx >= 0 && smtData.models[idx]) {
        inp.value = smtData.models[idx].productCode || '';
        openProdCodePopover(inp, idx);
      }
    });

    tbody.addEventListener('focusout', (e) => {
      const inp = e.target.closest('input[data-mm-field="productCode"]');
      if (!inp) return;
      const tr = inp.closest('tr[data-m-idx]');
      const idx = tr ? Number(tr.dataset.mIdx) : -1;
      if (idx >= 0 && smtData.models[idx]) {
        setTimeout(() => {
          if (document.activeElement !== inp) {
            const full = smtData.models[idx]?.productCode || '';
            const codes = parseCodeList(full);
            inp.value = codes[0] || '';
            updateProdCodeCellBadge(inp.closest('.smt-mm-prodcode-cell'), full);
          }
        }, 120);
      }
    });

    tbody.addEventListener('mouseover', (e) => {
      const cell = e.target.closest('.smt-mm-prodcode-cell');
      if (!cell) return;
      if (e.relatedTarget && cell.contains(e.relatedTarget)) return;
      const srcIdx = Number(cell.dataset.mmSrcIdx);
      const item = Number.isFinite(srcIdx) ? smtData.models[srcIdx] : null;
      if (item) openProdCodeTooltip(cell, item);
    });

    tbody.addEventListener('mouseout', (e) => {
      const cell = e.target.closest('.smt-mm-prodcode-cell');
      if (!cell) return;
      if (e.relatedTarget && cell.contains(e.relatedTarget)) return;
      closeProdCodeTooltip();
    });

    tbody.addEventListener('change', (e) => {
      const inp = e.target.closest('.smt-mm-inp');
      if (!inp) return;
      const tr = inp.closest('tr[data-m-idx]');
      const idx = tr ? Number(tr.dataset.mIdx) : -1;
      const field = inp.dataset.mmField;
      const item = idx >= 0 ? smtData.models[idx] : null;
      if (!item || !field) return;

      if (['score', 'array', 'st', 'mt', 'aoi', 'item'].includes(field)) {
        const raw = String(inp.value || '').trim();
        item[field] = raw === '' ? null : (Number.isFinite(Number(raw)) ? Number(raw) : null);
        if (field === 'st') {
          const ea1h = calcEaPerHour(item.st);
          const eaCell = tr.querySelector('.smt-mm-ea1h');
          if (eaCell) eaCell.textContent = ea1h > 0 ? Math.round(ea1h).toLocaleString() : '-';
        }
      } else if (field === 'model' || field === 'productCode') {
        const nextVal = String(inp.value || '').trim();
        const groupIndices = String(inp.dataset.mmGroup || '')
          .split(',')
          .map(s => Number(s.trim()))
          .filter(n => Number.isFinite(n) && n >= 0);
        const targets = groupIndices.length > 0 ? groupIndices : [idx];
        targets.forEach(gIdx => {
          if (smtData.models[gIdx]) smtData.models[gIdx][field] = nextVal;
        });
      } else {
        item[field] = String(inp.value || '').trim();
      }
      scheduleSaveSmtToDb();
    });

    tbody.addEventListener('click', (e) => {
      const addAssyBtn = e.target.closest('[data-mm-add-assy]');
      if (addAssyBtn) {
        const insertAfterIdx = Number(addAssyBtn.dataset.mmAddAssy);
        const srcIdx = Number(addAssyBtn.dataset.mmSrcIdx);
        const src = smtData.models[srcIdx];
        if (!src) return;
        const newRow = {
          id: `smt_m_${Date.now().toString(36)}`,
          model: src.model || '',
          productCode: src.productCode || '',
          code: '',
          pcb: '',
          score: null,
          array: null,
          st: null,
          mt: null,
          aoi: null,
          item: null,
          startYm: ymKey,
          endYm: ''
        };
        const targetPos = Number.isFinite(insertAfterIdx) ? insertAfterIdx + 1 : smtData.models.length;
        smtData.models.splice(targetPos, 0, newRow);
        scheduleSaveSmtToDb();
        renderMasterRows();
        tbody.querySelector(`tr[data-m-idx="${targetPos}"] input[data-mm-field="code"]`)?.focus();
        return;
      }
      const btn = e.target.closest('[data-mm-act]');
      if (!btn) return;
      const tr = btn.closest('tr[data-m-idx]');
      const idx = tr ? Number(tr.dataset.mIdx) : -1;
      const item = idx >= 0 ? smtData.models[idx] : null;
      if (!item) return;

      const act = btn.dataset.mmAct;
      const prevYm = getPrevMonthKey(ymKey);
      if (act === 'toggleDisc') {
        if (item.endYm) {
          item.endYm = '';
        } else {
          if (!confirm(`'${item.model || item.code}' 항목을 ${ymKey}부터 단종(제외)하시겠습니까?`)) return;
          item.endYm = prevYm;
        }
        scheduleSaveSmtToDb();
        renderMasterRows();
      } else if (act === 'revise') {
        if (!confirm(`'${item.model || item.code}'의 ${prevYm}까지 스펙은 보존하고,\n${ymKey}부터 적용되는 새 개정 행을 아래에 추가하시겠습니까?`)) return;
        item.endYm = prevYm;
        const copy = {
          ...item,
          id: `smt_m_${Date.now().toString(36)}`,
          startYm: ymKey,
          endYm: ''
        };
        smtData.models.splice(idx + 1, 0, copy);
        scheduleSaveSmtToDb();
        renderMasterRows();
      } else if (act === 'delete') {
        if (!confirm(`'${item.model || item.code}' 항목을 모든 월에서 완전 삭제하시겠습니까?`)) return;
        smtData.models.splice(idx, 1);
        scheduleSaveSmtToDb();
        renderMasterRows();
      }
    });

    const closeMaster = () => {
      modal.remove();
      renderSmtPlanModule();
    };
    modal.querySelector('#btn-smt-master-close').addEventListener('click', closeMaster);
    modal.querySelector('#btn-smt-master-done').addEventListener('click', closeMaster);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeMaster(); });
  }

  let _onModelModalSaved = null;

  function openSmtModelModal(modelName = null) {
    const modal = document.getElementById('smt-model-modal');
    const tbody = document.getElementById('smt-m-assy-tbody');
    if (!modal || !tbody) return;
    if (!smtData) loadLocalSmtData();
    const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
    const targetName = modelName ? String(modelName).trim() : '';
    smtEditingModelId = targetName || null; // 편집 중인 원본 Model명 저장

    const allMatching = targetName
      ? (smtData.models || []).filter(x => String(x.model || '').trim() === targetName)
      : [];
    const activeMatching = allMatching.filter(x => isModelActiveInYm(x, ymKey));
    const items = activeMatching.length > 0 ? activeMatching : allMatching;

    document.getElementById('smt-m-title').textContent = targetName ? 'SMT 모델 및 ASSY CODE 수정' : 'SMT 모델 신규 등록';
    document.getElementById('smt-m-model').value = targetName;
    const prodCodeInp = document.getElementById('smt-m-product-code');
    const startInp = document.getElementById('smt-m-start-ym');
    const endInp = document.getElementById('smt-m-end-ym');
    if (prodCodeInp) prodCodeInp.value = targetName ? String((items[0] && items[0].productCode) || '') : '';
    if (startInp) startInp.value = targetName ? String((items[0] && items[0].startYm) || '') : ymKey;
    if (endInp) endInp.value = targetName ? String((items[0] && items[0].endYm) || '') : '';

    tbody.innerHTML = items.length > 0
      ? items.map(it => createModalAssyRowHtml(it)).join('')
      : createModalAssyRowHtml({});

    const disBtn = document.getElementById('btn-smt-m-discontinue');
    const revBtn = document.getElementById('btn-smt-m-revise');
    const delBtn = document.getElementById('btn-smt-m-delete');
    if (disBtn) disBtn.style.display = targetName ? '' : 'none';
    if (revBtn) revBtn.style.display = targetName ? '' : 'none';
    if (delBtn) delBtn.style.display = targetName ? '' : 'none';
    modal.style.display = 'flex';
  }

  function openModelRegisterModal(prefillModel = '', prefillAssyCode = '', onSaved = null) {
    if (!smtData) loadLocalSmtData();
    const targetName = String(prefillModel || '').trim();
    const preAssy = String(prefillAssyCode || '').trim();
    const existsExact = targetName
      ? (smtData.models || []).some(x => String(x.model || '').trim() === targetName)
      : false;
    openSmtModelModal(existsExact ? targetName : null);
    _onModelModalSaved = typeof onSaved === 'function' ? onSaved : null;
    if (!existsExact && targetName) {
      const mInp = document.getElementById('smt-m-model');
      if (mInp) mInp.value = targetName;
    }
    if (preAssy) {
      const tbody = document.getElementById('smt-m-assy-tbody');
      if (tbody) {
        const codeInputs = Array.from(tbody.querySelectorAll('.smt-ma-code'));
        const emptyCodeInp = codeInputs.find(inp => !String(inp.value || '').trim());
        if (emptyCodeInp) {
          emptyCodeInp.value = preAssy;
        } else if (existsExact) {
          tbody.insertAdjacentHTML('beforeend', createModalAssyRowHtml({ code: preAssy }));
        }
      }
    }
  }

  function closeSmtModelModal() {
    const modal = document.getElementById('smt-model-modal');
    if (modal) modal.style.display = 'none';
    smtEditingModelId = null;
    _onModelModalSaved = null;
  }

  function bindSmtEvents() {
    if (smtEventsBound) return;
    smtEventsBound = true;

    document.getElementById('smt-year-select')?.addEventListener('change', (e) => {
      smtCurrentYear = Number(e.target.value) || 2026;
      renderSmtPlanModule();
    });
    document.getElementById('smt-month-select')?.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'all') {
        if (window.SmtSubViewModule && window.SmtSubViewModule.getActiveView() !== 'plan') {
          renderSmtPlanModule();
          return;
        }
        e.target.value = String(smtCurrentMonth);
        if (typeof showToast === 'function') showToast('월별 계획표에서는 특정 월을 선택해 주세요.');
        return;
      }
      smtCurrentMonth = Number(val) || 1;
      renderSmtPlanModule();
    });
    const colHideMenu = document.getElementById('smt-col-hide-menu');
    const getHideGroupDefs = () => {
      const nextM = smtCurrentMonth === 12 ? 1 : smtCurrentMonth + 1;
      return [
        { key: 'modelInfo', label: '1. MODEL 정보' },
        { key: 'orders', label: '2. 발주 (발주열 2개)' },
        { key: 'prodCur', label: `3. 월별 생산+가동 (${smtCurrentMonth}월)` },
        { key: 'prodNext', label: `4. 월별 생산+가동 (${nextM}월)` }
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
    document.getElementById('btn-smt-planned-only')?.addEventListener('click', () => {
      smtPlannedOnly = !smtPlannedOnly;
      try { localStorage.setItem(SMT_PLANNED_ONLY_KEY, smtPlannedOnly ? '1' : '0'); } catch (e) {}
      renderSmtPlanModule();
    });
    document.getElementById('btn-smt-add-model')?.addEventListener('click', () => openSmtMasterModal());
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
    const collectModalAssyItems = (modelName, startYm, endYm, forceNewIds = false) => {
      const productCode = String(document.getElementById('smt-m-product-code')?.value || '').trim();
      const trs = Array.from((assyTbody || document).querySelectorAll('#smt-m-assy-tbody tr'));
      const numVal = (tr, cls) => {
        const v = tr.querySelector(`.${cls}`)?.value.trim() || '';
        if (v === '') return null;
        const n = Number(v);
        return Number.isFinite(n) ? n : null;
      };
      const list = [];
      for (let i = 0; i < trs.length; i++) {
        const tr = trs[i];
        const code = tr.querySelector('.smt-ma-code')?.value.trim() || '';
        if (!code) {
          alert(`${i + 1}번째 행의 ASSY CODE를 입력해 주세요.`);
          return null;
        }
        const existingId = forceNewIds ? '' : tr.dataset.assyId;
        list.push({
          id: existingId || `smt_m_${Date.now().toString(36)}_${i}`,
          model: modelName,
          productCode,
          code,
          pcb: tr.querySelector('.smt-ma-pcb')?.value.trim() || '',
          score: numVal(tr, 'smt-ma-score'),
          array: numVal(tr, 'smt-ma-array'),
          st: numVal(tr, 'smt-ma-st'),
          mt: numVal(tr, 'smt-ma-mt'),
          aoi: numVal(tr, 'smt-ma-aoi'),
          item: numVal(tr, 'smt-ma-item'),
          startYm: startYm || '',
          endYm: endYm || ''
        });
      }
      return list;
    };

    document.getElementById('btn-smt-m-cancel')?.addEventListener('click', closeSmtModelModal);
    document.getElementById('btn-smt-m-save')?.addEventListener('click', () => {
      const modelName = document.getElementById('smt-m-model').value.trim();
      if (!modelName) {
        alert('Model명을 입력해 주세요.');
        return;
      }
      const startYm = String(document.getElementById('smt-m-start-ym')?.value || '').trim();
      const endYm = String(document.getElementById('smt-m-end-ym')?.value || '').trim();
      if (startYm && endYm && endYm < startYm) {
        alert('단종(종료) 월은 적용 시작 월보다 빠를 수 없습니다.');
        return;
      }
      const newItems = collectModalAssyItems(modelName, startYm, endYm, false);
      if (!newItems) return;

      if (!smtData) loadLocalSmtData();
      const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
      if (smtEditingModelId) {
        const targetIds = new Set(newItems.map(x => x.id));
        const isTargetRow = (x) => String(x.model || '').trim() === smtEditingModelId && (isModelActiveInYm(x, ymKey) || targetIds.has(x.id));
        const firstIdx = smtData.models.findIndex(isTargetRow);
        const remaining = smtData.models.filter(x => !isTargetRow(x));
        if (firstIdx >= 0) {
          remaining.splice(firstIdx, 0, ...newItems);
          smtData.models = remaining;
        } else {
          smtData.models.push(...newItems);
        }
      } else {
        smtData.models.push(...newItems);
      }
      const savedCb = _onModelModalSaved;
      scheduleSaveSmtToDb();
      closeSmtModelModal();
      renderSmtPlanModule();
      if (typeof showToast === 'function') showToast('SMT 모델이 저장되었습니다.');
      if (typeof savedCb === 'function') {
        try { savedCb(modelName, newItems); } catch (err) { console.error(err); }
      }
      window.dispatchEvent(new CustomEvent('smt-models-updated', { detail: { modelName, items: newItems } }));
    });

    document.getElementById('btn-smt-m-discontinue')?.addEventListener('click', () => {
      if (!smtEditingModelId) return;
      const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
      const prevYm = getPrevMonthKey(ymKey);
      if (!confirm(`'${smtEditingModelId}' 모델을 ${ymKey}부터 단종(제외)하시겠습니까?\n(${prevYm}까지의 과거 실적/계획은 유지됩니다.)`)) return;
      if (!smtData) loadLocalSmtData();
      (smtData.models || []).forEach(x => {
        if (String(x.model || '').trim() === smtEditingModelId && isModelActiveInYm(x, ymKey)) {
          x.endYm = prevYm;
        }
      });
      scheduleSaveSmtToDb();
      closeSmtModelModal();
      renderSmtPlanModule();
      if (typeof showToast === 'function') showToast(`${ymKey}부터 단종 처리되었습니다.`);
    });

    document.getElementById('btn-smt-m-revise')?.addEventListener('click', () => {
      if (!smtEditingModelId) return;
      const modelName = document.getElementById('smt-m-model').value.trim();
      if (!modelName) {
        alert('Model명을 입력해 주세요.');
        return;
      }
      const ymKey = getMonthKey(smtCurrentYear, smtCurrentMonth);
      const prevYm = getPrevMonthKey(ymKey);
      if (!confirm(`이전 월(${prevYm}까지)의 스펙은 그대로 보존하고,\n${ymKey}부터 변경된 내용으로 새 버전을 적용하시겠습니까?`)) return;
      const newItems = collectModalAssyItems(modelName, ymKey, '', true);
      if (!newItems) return;

      if (!smtData) loadLocalSmtData();
      let insertIdx = -1;
      (smtData.models || []).forEach((x, idx) => {
        if (String(x.model || '').trim() === smtEditingModelId && isModelActiveInYm(x, ymKey)) {
          x.endYm = prevYm;
          insertIdx = idx + 1;
        }
      });
      if (insertIdx >= 0) {
        smtData.models.splice(insertIdx, 0, ...newItems);
      } else {
        smtData.models.push(...newItems);
      }
      scheduleSaveSmtToDb();
      closeSmtModelModal();
      renderSmtPlanModule();
      if (typeof showToast === 'function') showToast(`${ymKey}부터 변경(개정) 적용되었습니다.`);
    });

    document.getElementById('btn-smt-m-delete')?.addEventListener('click', () => {
      if (!smtEditingModelId) return;
      if (!confirm(`'${smtEditingModelId}' 모델을 모든 월에서 완전 삭제하시겠습니까?\n(과거 월에서도 사라집니다. 단종은 '이 월부터 단종'을 이용해 주세요.)`)) return;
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
      const filtered = (smtData.models || []).filter(m => isModelActiveInYm(m, ymKey) && (!q || `${m.model || ''} ${m.code || ''} ${m.pcb || ''}`.toLowerCase().includes(q)));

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
    getModels: () => (smtData && Array.isArray(smtData.models) ? smtData.models : DEFAULT_SMT_MODELS),
    getData: () => (smtData || loadLocalSmtData()),
    loadLocal: loadLocalSmtData,
    loadFromDb: loadSmtFromDb,
    render: renderSmtPlanModule,
    openModelRegisterModal,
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
