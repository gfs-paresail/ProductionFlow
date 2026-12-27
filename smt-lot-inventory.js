/**
 * SMT 생산제품 LOT관리 & 재고현황 서브뷰 모듈 (tab-smt-plan 내부)
 * - sub-view: 'plan' (월간 생산계획), 'lot' (생산제품 LOT관리), 'inventory' (재고현황)
 * - Firestore: pms_data/smt_lot_v1, pms_data/smt_inventory_v1
 */
(function () {
  'use strict';

  const SMT_SUBVIEW_STORAGE_KEY = 'pms_smt_subview_v1';
  const SMT_LOT_STORAGE_KEY = 'pms_smt_lot_v1';
  const SMT_INV_STORAGE_KEY = 'pms_smt_inventory_v1';
  const SMT_LOT_SEED_VERSION = '2026_v2_settlement';
  const SMT_INV_SEED_VERSION = '2026_v1';

  function applyDefaultSettlementMarks(items) {
    if (!Array.isArray(items) || items.length === 0) return false;
    let changed = false;
    for (let i = 0; i < items.length - 1; i++) {
      const cur = items[i];
      const next = items[i + 1];
      if (!cur || !next) continue;
      if (String(next.no || '').trim() === '1' && String(cur.no || '').trim() !== '') {
        if (!cur.settlementAfter) {
          cur.settlementAfter = true;
          changed = true;
        }
      }
    }
    return changed;
  }

  const DEFAULT_SMT_LOT_ITEMS = [
    { id: 'lot_2026_001', no: '1', prodDate: '1/6~7', model: '유도등(피천중)-F', lotNo: '26-001', qty: 2800, score: 97, note: '', erpDate: '2026-01-08', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_002', no: '2', prodDate: '2026-01-07', model: '유도등(피벽중)', lotNo: '26-001', qty: 550, score: 93, note: '', erpDate: '2026-01-08', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_003', no: '3', prodDate: '2026-01-07', model: '유도등(거벽중)', lotNo: '26-001', qty: 550, score: 102, note: '', erpDate: '2026-01-08', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_004', no: '4', prodDate: '1/7~8', model: '유도등(계벽소)', lotNo: '26-001', qty: 500, score: 95, note: '', erpDate: '2026-01-08', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_005', no: '5', prodDate: '2026-01-08', model: '유도등(피벽소)', lotNo: '26-001', qty: 500, score: 90, note: '', erpDate: '2026-01-08', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_006', no: '6', prodDate: '2026-01-08', model: '유도등(복벽소)', lotNo: '26-001', qty: 1000, score: 92, note: '', erpDate: '2026-01-08', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_007', no: '7', prodDate: '2026-01-09', model: 'Isolator(Base)-DBI', lotNo: '26-001', qty: 2004, score: 53, note: '', erpDate: '2026-01-12', mes: '', vendor: '화은', assyCode: '905-A009S', subCode: '' },
    { id: 'lot_2026_008', no: '8', prodDate: '2026-01-09', model: '일반 차동식(방수형)', lotNo: '26-001', qty: 3000, score: 24, note: '', erpDate: '2026-01-12', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_009', no: '9', prodDate: '2026-01-09', model: '일반 정온식(방수형)', lotNo: '26-001', qty: 3000, score: 24, note: '', erpDate: '2026-01-12', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_010', no: '10', prodDate: '1/9~12', model: '일반감지기 정온식', lotNo: '26-001', qty: 6000, score: 25, note: '', erpDate: '2026-01-12', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_011', no: '11', prodDate: '2026-01-12', model: '일반감지기 차동식', lotNo: '26-001', qty: 9000, score: 25, note: 'Rewriting', erpDate: '2026-01-12', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_012', no: '12', prodDate: '2026-01-12', model: '일반감지기 광전식', lotNo: '26-001', qty: 12000, score: 32, note: '', erpDate: '2026-01-12', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_013', no: '13', prodDate: '1/13~14', model: 'AN광전식(S/W X)', lotNo: '26-001', qty: 21600, score: 56, note: '', erpDate: '2026-01-16', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_014', no: '14', prodDate: '2026-01-14', model: 'AN정온식(S/W X)', lotNo: '26-001', qty: 9600, score: 40, note: '', erpDate: '2026-01-16', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_015', no: '15', prodDate: '1/14~15', model: 'AN정온식(방수형)', lotNo: '26-001', qty: 3000, score: 40, note: '', erpDate: '2026-01-16', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_016', no: '16', prodDate: '1/15~16', model: '중계기 4회로', lotNo: '26-001', qty: 6000, score: 207, note: '', erpDate: '2026-01-19', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_017', no: '17', prodDate: '2026-01-16', model: '중계기 2회로', lotNo: '26-001', qty: 3000, score: 131, note: '', erpDate: '2026-01-19', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_018', no: '18', prodDate: '2026-01-16', model: '와이드유도등(Main)', lotNo: '26-001', qty: 1000, score: 77, note: '', erpDate: '2026-01-19', mes: '', vendor: '내작', assyCode: '906-A022S', subCode: '' },
    { id: 'lot_2026_019', no: '19', prodDate: '2026-01-19', model: '유도등(피벽중)', lotNo: '26-002', qty: 2000, score: 93, note: '', erpDate: '2026-01-22', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_020', no: '20', prodDate: '1/19~20', model: '유도등(계벽소)', lotNo: '26-002', qty: 2000, score: 95, note: '', erpDate: '2026-01-22', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_021', no: '21', prodDate: '2026-01-20', model: '음성(벽부 중형)-Main', lotNo: '26-001', qty: 700, score: 162, note: '', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_022', no: '22', prodDate: '1/20~21', model: 'F3PCE-IO(BOT+TOP)', lotNo: '26-001', qty: 400, score: 950, note: 'TOP면 AOI PG 신규작성(변경사항 적용)', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '901-F019S', subCode: '' },
    { id: 'lot_2026_023', no: '23', prodDate: '2026-01-21', model: 'F3PCE-PUMP', lotNo: '26-001', qty: 100, score: 334, note: 'TOP면 AOI PG 신규작성(변경사항 적용)', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '901-F020S', subCode: '' },
    { id: 'lot_2026_024', no: '24', prodDate: '2026-01-21', model: 'F3PCE-MAIN', lotNo: '26-001', qty: 101, score: 347, note: 'MCU MASK 개구부 막을 것. MCU수리용 3개 차감', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '901-A007S', subCode: '' },
    { id: 'lot_2026_025', no: '25', prodDate: '2026-01-21', model: 'F3PCE-PUMP_CONTROL', lotNo: '26-001', qty: 100, score: 145, note: '', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '901-D002S', subCode: '' },
    { id: 'lot_2026_026', no: '26', prodDate: '2026-01-22', model: '일반 정온식(방수형)', lotNo: '26-002', qty: 3000, score: 24, note: '', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_027', no: '27', prodDate: '2026-01-22', model: '일반감지기 정온식', lotNo: '26-002', qty: 9000, score: 25, note: '', erpDate: '2026-01-22', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_028', no: '28', prodDate: '2026-01-22', model: '일반감지기 차동식', lotNo: '26-002', qty: 16800, score: 25, note: '', erpDate: '2026-01-26', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_029', no: '29', prodDate: '1/22~23', model: '일반감지기 광전식', lotNo: '26-002', qty: 12000, score: 32, note: '', erpDate: '2026-01-26', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_030', no: '30', prodDate: '1/23~26', model: 'AN정온식(S/W X)', lotNo: '26-002', qty: 8400, score: 40, note: '', erpDate: '2026-01-29', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_031', no: '31', prodDate: '1/26~28', model: '중계기 4회로', lotNo: '26-002', qty: 2000, score: 207, note: '', erpDate: '2026-01-29', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_032', no: '32', prodDate: '1/26~28', model: '중계기 2회로', lotNo: '26-002', qty: 1000, score: 131, note: '', erpDate: '2026-01-29', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_033', no: '33', prodDate: '1/28~29', model: '비상경보장치', lotNo: '26-001', qty: 1000, score: 241, note: '', erpDate: '2026-01-29', mes: '', vendor: '화은', assyCode: '915-A001S', subCode: '' },
    { id: 'lot_2026_034', no: '34', prodDate: '2026-01-29', model: '베트남 무선&유선 Horn Strobe', lotNo: 'DV', qty: 10, score: 191, note: '', erpDate: '2026-01-29', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_035', no: '35', prodDate: '2026-01-29', model: '베트남 무선 감지기(DV 2차)', lotNo: 'DV', qty: 10, score: 83, note: 'METAL MASK 2EA(각 5EA 씩 생산)', erpDate: '2026-01-29', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_036', no: '36', prodDate: '2026-01-29', model: '베트남 무선 중계기(PR 1차)', lotNo: 'PR', qty: 10, score: 94, note: '', erpDate: '2026-01-29', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_037', no: '37', prodDate: '2026-01-30', model: 'GSI2000', lotNo: 'PR', qty: 20, score: 267, note: '', erpDate: '2026-01-30', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_038', no: '38', prodDate: '2026-01-30', model: 'P1-20-FRONT', lotNo: 'PR', qty: 21, score: 44, note: '', erpDate: '2026-01-30', mes: '', vendor: '내작', assyCode: '', subCode: '8183453' },
    { id: 'lot_2026_039', no: '1', prodDate: '2026-02-02', model: 'AN광전식(S/W X)', lotNo: '26-002', qty: 9000, score: 56, note: '', erpDate: '2026-02-04', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_040', no: '2', prodDate: '2/2~3', model: '유도등(피천중)-F', lotNo: '26-002', qty: 1800, score: 97, note: '', erpDate: '2026-02-04', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_041', no: '3', prodDate: '2/3~4', model: '음성(벽부 중형)-Main', lotNo: '26-002', qty: 1000, score: 162, note: '', erpDate: '2026-02-04', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_042', no: '4', prodDate: '2026-02-04', model: '유도등(피벽중)', lotNo: '26-003', qty: 1500, score: 93, note: '', erpDate: '2026-02-09', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_043', no: '5', prodDate: '2/4~5', model: '유도등(거벽중)', lotNo: '26-002', qty: 1500, score: 102, note: '', erpDate: '2026-02-09', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_044', no: '6', prodDate: '2/5~6', model: '유도등(계벽소)', lotNo: '26-003', qty: 2000, score: 95, note: '', erpDate: '2026-02-09', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_045', no: '7', prodDate: '2026-02-09', model: '유도등(복벽소)', lotNo: '26-002', qty: 500, score: 92, note: '', erpDate: '2026-02-09', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_046', no: '8', prodDate: '2026-02-09', model: '유도등(피천중)-F', lotNo: '26-003', qty: 1500, score: 97, note: '', erpDate: '2026-02-10', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_047', no: '9', prodDate: '2026-02-09', model: '일반 차동식(방수형)', lotNo: '26-002', qty: 3000, score: 24, note: '', erpDate: '2026-02-10', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_048', no: '10', prodDate: '2/9~10', model: '일반 정온식(방수형)', lotNo: '26-003', qty: 6000, score: 24, note: '', erpDate: '2026-02-10', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_049', no: '11', prodDate: '2026-02-10', model: '일반감지기 차동식', lotNo: '26-003', qty: 10800, score: 25, note: '', erpDate: '2026-02-11', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_050', no: '12', prodDate: '2026-02-10', model: '일반감지기 광전식', lotNo: '26-003', qty: 12000, score: 32, note: '', erpDate: '2026-02-11', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_051', no: '13', prodDate: '2026-02-11', model: 'AN정온식(방수형)', lotNo: '26-002', qty: 3000, score: 40, note: '', erpDate: '2026-02-11', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_052', no: '14', prodDate: '2026-02-11', model: '무선중계기(MP2)', lotNo: '26-001', qty: 50, score: 76, note: '신규P/G , MCU 빼고 실적 등록 할것', erpDate: '2026-02-11', mes: '', vendor: '내작', assyCode: '905-A022S', subCode: '905-A022U' },
    { id: 'lot_2026_053', no: '15', prodDate: '2/11~13', model: '중계기 4회로', lotNo: '26-003', qty: 5600, score: 207, note: '', erpDate: '2026-02-13', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_054', no: '16', prodDate: '2/11~13', model: '중계기 2회로', lotNo: '26-003', qty: 1200, score: 131, note: '', erpDate: '2026-02-13', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_055', no: '17', prodDate: '2026-02-13', model: 'GT1-POWER-V1.00', lotNo: '26-001', qty: 300, score: 288, note: '', erpDate: '2026-02-13', mes: '', vendor: '화은', assyCode: '900-B007S', subCode: '' },
    { id: 'lot_2026_056', no: '18', prodDate: '2026-02-13', model: 'GT1-PUMP-TERMINAL-V1.00', lotNo: '26-001', qty: 200, score: 18, note: '', erpDate: '2026-02-13', mes: '', vendor: '화은', assyCode: '900-F019S', subCode: '' },
    { id: 'lot_2026_057', no: '19', prodDate: '2026-02-13', model: 'GT1-PUMP-V1.00', lotNo: '26-001', qty: 100, score: 263, note: 'Reflow 온도 확인(일부 냉땜)', erpDate: '2026-02-13', mes: '', vendor: '화은', assyCode: '900-C009S', subCode: '' },
    { id: 'lot_2026_058', no: '20', prodDate: '2026-02-13', model: 'GT1-ROUT-V1.00', lotNo: '26-001', qty: 100, score: 319, note: '', erpDate: '2026-02-13', mes: '', vendor: '화은', assyCode: '900-C008S', subCode: '' },
    { id: 'lot_2026_059', no: '21', prodDate: '2026-02-19', model: 'GT1-NIM-V1.00', lotNo: '26-001', qty: 200, score: 292, note: '330uF-50V 전량 냉땜 / REFLOW온도 확인', erpDate: '2026-02-20', mes: '', vendor: '화은', assyCode: '900-C007S', subCode: '' },
    { id: 'lot_2026_060', no: '22', prodDate: '2026-02-19', model: 'GT1-DLD-V1.00', lotNo: '26-001', qty: 200, score: 426, note: '', erpDate: '2026-02-20', mes: '', vendor: '화은', assyCode: '900-C006S', subCode: '' },
    { id: 'lot_2026_061', no: '23', prodDate: '2026-02-20', model: 'GT1-MAIN-V1.00', lotNo: '26-001', qty: 100, score: 582, note: '', erpDate: '2026-02-20', mes: '', vendor: '화은', assyCode: '900-A004S', subCode: '' },
    { id: 'lot_2026_062', no: '24', prodDate: '2026-02-20', model: 'GT1-BUZSW-V1.00', lotNo: '26-001', qty: 100, score: 24, note: '', erpDate: '2026-02-20', mes: '', vendor: '화은', assyCode: '900-E001S', subCode: '' },
    { id: 'lot_2026_063', no: '25', prodDate: '2026-02-20', model: 'F3RV-Switch', lotNo: '26-001', qty: 150, score: 56, note: '', erpDate: '2026-02-20', mes: '', vendor: '엔타 출고', assyCode: '900-D007S', subCode: '' },
    { id: 'lot_2026_064', no: '26', prodDate: '2026-02-23', model: 'F3RV-SPM', lotNo: '26-001', qty: 200, score: 516, note: '', erpDate: '2026-02-24', mes: '', vendor: '엔타 출고', assyCode: '900-B006S', subCode: '' },
    { id: 'lot_2026_065', no: '27', prodDate: '2026-02-23', model: 'F2PP(PH2)-Power', lotNo: '26-001', qty: 120, score: 202, note: '', erpDate: '2026-02-24', mes: '', vendor: '화은', assyCode: '901-B007S', subCode: '' },
    { id: 'lot_2026_066', no: '28', prodDate: '2026-02-23', model: 'F2PP(PH2)-Front', lotNo: '26-001', qty: 120, score: 210, note: '', erpDate: '2026-02-24', mes: '', vendor: '화은', assyCode: '901-E003S', subCode: '' },
    { id: 'lot_2026_067', no: '29', prodDate: '2026-02-24', model: 'F3RV-Main', lotNo: '26-001', qty: 200, score: 367, note: '', erpDate: '2026-02-24', mes: '', vendor: '엔타 출고', assyCode: '900-A003S', subCode: '' },
    { id: 'lot_2026_068', no: '30', prodDate: '2026-02-24', model: '소방전원공급장치-5A', lotNo: '26-001', qty: 300, score: 168, note: '', erpDate: '2026-02-25', mes: '', vendor: '화은', assyCode: '904-A007S', subCode: '' },
    { id: 'lot_2026_069', no: '31', prodDate: '2/24~25', model: '소방전원공급장치-20A', lotNo: '26-001', qty: 1000, score: 204, note: '', erpDate: '2026-02-25', mes: '', vendor: '화은', assyCode: '904-A006S', subCode: '' },
    { id: 'lot_2026_070', no: '32', prodDate: '2026-02-25', model: 'F2P-LINE8', lotNo: '26-001', qty: 80, score: 119, note: '', erpDate: '2026-02-25', mes: '', vendor: '화은', assyCode: '901-F014S', subCode: '' },
    { id: 'lot_2026_071', no: '33', prodDate: '2026-02-25', model: 'F2P-P8OUT', lotNo: '26-001', qty: 120, score: 62, note: '', erpDate: '2026-02-25', mes: '', vendor: '화은', assyCode: '901-F017S', subCode: '' },
    { id: 'lot_2026_072', no: '34', prodDate: '2026-02-26', model: 'AN정온식(방수형)', lotNo: '26-003', qty: 6000, score: 40, note: '', erpDate: '2026-03-03', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '4923000' },
    { id: 'lot_2026_073', no: '1', prodDate: '2/27~3/3', model: 'AN광전식(S/W X)', lotNo: '26-003', qty: 12000, score: 56, note: '', erpDate: '2026-03-03', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_074', no: '2', prodDate: '2026-03-03', model: '일반감지기 광전식', lotNo: '26-004', qty: 6000, score: 32, note: '', erpDate: '2026-03-05', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_075', no: '3', prodDate: '2026-03-04', model: '일반감지기 차동식', lotNo: '26-004', qty: 4200, score: 25, note: '', erpDate: '2026-03-05', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_076', no: '4', prodDate: '2026-03-04', model: '일반 차동식(방수형)', lotNo: '26-003', qty: 3000, score: 24, note: '', erpDate: '2026-03-05', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_077', no: '5', prodDate: '3/4~5', model: '일반 정온식(방수형)', lotNo: '26-004', qty: 15000, score: 24, note: '', erpDate: '2026-03-05', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_078', no: '6', prodDate: '3/5~9', model: '일반감지기 차동식', lotNo: '26-005', qty: 25200, score: 25, note: '정온식IC 사용 / 재라이팅 사내 진행(10,200EA 정온식IC로 ERP차감)', erpDate: '2026-03-11', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_079', no: '7', prodDate: '2026-03-09', model: 'AN광전식(S/W X)', lotNo: '26-004', qty: 6000, score: 56, note: '', erpDate: '2026-03-11', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_080', no: '8', prodDate: '3/9~11', model: '일반감지기 광전식', lotNo: '26-005', qty: 25800, score: 32, note: '', erpDate: '2026-03-11', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_081', no: '9', prodDate: '2026-03-11', model: '베트남 무선 감지기 PR1차', lotNo: 'SPL', qty: 100, score: 80, note: '', erpDate: '2026-03-11', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_082', no: '10', prodDate: '2026-03-11', model: '베트남 무선 수신기 Front', lotNo: 'SPL', qty: 10, score: 253, note: '', erpDate: '2026-03-11', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_083', no: '11', prodDate: '2026-03-11', model: '베트남 무선 수신기 Power', lotNo: 'SPL', qty: 10, score: 122, note: '', erpDate: '2026-03-11', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_084', no: '12', prodDate: '2026-03-12', model: '20A전원반 Front', lotNo: 'SPL', qty: 30, score: 48, note: '', erpDate: '2026-03-12', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_085', no: '13', prodDate: '2026-03-12', model: 'GSI2000 호환보드', lotNo: 'SPL', qty: 20, score: 266, note: '기존 P/G에서 수정', erpDate: '2026-03-12', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_086', no: '14', prodDate: '2026-03-12', model: '단락단선 중계기-4회로', lotNo: 'SPL', qty: 16, score: 246, note: '', erpDate: '2026-03-12', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_087', no: '15', prodDate: '2026-03-12', model: '단락단선 중계기-2회로', lotNo: 'SPL', qty: 16, score: 160, note: '', erpDate: '2026-03-12', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_088', no: '16', prodDate: '3/12~17', model: '중계기 4회로', lotNo: '26-004', qty: 6000, score: 207, note: '', erpDate: '2026-03-19', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_089', no: '17', prodDate: '3/17~18', model: '중계기 2회로', lotNo: '26-004', qty: 3000, score: 131, note: '', erpDate: '2026-03-19', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_090', no: '18', prodDate: '3/18~19', model: '음성(벽부 중형)-Main', lotNo: '26-003', qty: 1500, score: 162, note: 'Rank3 사용', erpDate: '2026-03-23', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_091', no: '19', prodDate: '2026-03-20', model: '유도등(피벽중)', lotNo: '26-004', qty: 1550, score: 93, note: 'Rank3 사용', erpDate: '2026-03-23', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_092', no: '20', prodDate: '2026-03-23', model: '유도등(거벽중)', lotNo: '26-003', qty: 500, score: 102, note: 'Rank3 사용', erpDate: '2026-03-23', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_093', no: '21', prodDate: '2026-03-23', model: '유도등(복벽소)', lotNo: '26-003', qty: 1050, score: 92, note: 'Rank3 사용', erpDate: '2026-03-23', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_094', no: '22', prodDate: '3/23~24', model: '유도등(계벽소)', lotNo: '26-004', qty: 2050, score: 95, note: 'Rank3 사용', erpDate: '2026-03-24', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_095', no: '23', prodDate: '3/24~25', model: '유도등(피천중)-F', lotNo: '26-004', qty: 2300, score: 97, note: 'Rank2 사용', erpDate: '2026-03-25', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_096', no: '24', prodDate: '2026-03-25', model: 'B-유도등(피천중)-F', lotNo: '26-001', qty: 200, score: 97, note: 'R20 : 3.6KF → 3.3KF', erpDate: '2026-03-25', mes: '', vendor: '화은', assyCode: '906-A041S', subCode: '' },
    { id: 'lot_2026_097', no: '25', prodDate: '3/25~3/31', model: '중계기 4회로', lotNo: '26-005', qty: 10200, score: 207, note: '', erpDate: '2026-04-02', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_098', no: '26', prodDate: '3/25~4/1', model: '중계기 2회로', lotNo: '26-005', qty: 2000, score: 131, note: '', erpDate: '2026-04-02', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_099', no: '27', prodDate: '2026-04-01', model: '시각경보기(동조기)', lotNo: '26-001', qty: 500, score: 38, note: '', erpDate: '2026-04-02', mes: '', vendor: '엔타 출고', assyCode: '910-A002S', subCode: '' },
    { id: 'lot_2026_100', no: '28', prodDate: '2026-04-01', model: '1회로 중계기', lotNo: '26-001', qty: 300, score: 83, note: '', erpDate: '2026-04-02', mes: '', vendor: '화은', assyCode: '903-A016S', subCode: '' },
    { id: 'lot_2026_101', no: '29', prodDate: '2026-04-01', model: '혼&스트로브', lotNo: '26-001', qty: 500, score: 54, note: '', erpDate: '2026-04-02', mes: '', vendor: '화은', assyCode: '910-A005S', subCode: '' },
    { id: 'lot_2026_102', no: '30', prodDate: '2026-04-01', model: '베트남용 무선 중계기 PR2차', lotNo: 'PR2차', qty: 30, score: 93, note: '', erpDate: '2026-04-02', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_103', no: '31', prodDate: '2026-04-01', model: '베트남용 무선 발신기', lotNo: 'PR', qty: 40, score: 50, note: '', erpDate: '2026-04-02', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_104', no: '32', prodDate: '2026-04-02', model: '베트남용 무선 Horn_Strobe', lotNo: 'PR', qty: 40, score: 135, note: '', erpDate: '2026-04-02', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_105', no: '33', prodDate: '2026-04-02', model: '유도등(피천소)', lotNo: '26-001', qty: 500, score: 86, note: 'Rank2 사용', erpDate: '2026-04-02', mes: '', vendor: '내작', assyCode: '906-A031S', subCode: '' },
    { id: 'lot_2026_106', no: '34', prodDate: '4/2~3', model: '음성(벽부 중형)-Main', lotNo: '26-004', qty: 1200, score: 162, note: 'Rank3 사용', erpDate: '2026-04-02', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '8516496' },
    { id: 'lot_2026_107', no: '1', prodDate: '2026-04-03', model: 'B-유도등(거벽중)', lotNo: '26-001', qty: 250, score: 102, note: 'Rank3 사용', erpDate: '2026-04-07', mes: '', vendor: '내작', assyCode: '906-A034S', subCode: '' },
    { id: 'lot_2026_108', no: '2', prodDate: '2026-04-06', model: 'B-유도등(피벽중)', lotNo: '26-001', qty: 400, score: 93, note: 'Rank3 사용', erpDate: '2026-04-07', mes: '', vendor: '내작', assyCode: '906-A032S', subCode: '' },
    { id: 'lot_2026_109', no: '3', prodDate: '2026-04-06', model: '유도등(피벽중)', lotNo: '26-005', qty: 1500, score: 93, note: 'Rank3 사용', erpDate: '2026-04-07', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_110', no: '4', prodDate: '2026-04-06', model: 'B-유도등(복벽소)', lotNo: '26-001', qty: 50, score: 92, note: 'Rank3 사용', erpDate: '2026-04-07', mes: '', vendor: '내작', assyCode: '906-A035S', subCode: '' },
    { id: 'lot_2026_111', no: '5', prodDate: '2026-04-06', model: '유도등(피벽소)', lotNo: '26-002', qty: 400, score: 90, note: 'Rank3 사용', erpDate: '2026-04-07', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_112', no: '6', prodDate: '2026-04-07', model: '유도등(계벽소)', lotNo: '26-005', qty: 2000, score: 95, note: 'Rank3 사용', erpDate: '2026-04-07', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_113', no: '7', prodDate: '2026-04-07', model: 'B-유도등(피천중)-F', lotNo: '26-002', qty: 60, score: 97, note: 'R20 : 3.6KF → 3.3KF', erpDate: '2026-04-07', mes: '', vendor: '화은', assyCode: '906-A041S', subCode: '' },
    { id: 'lot_2026_114', no: '8', prodDate: '2026-04-07', model: '유도등(피천중)-F', lotNo: '26-005', qty: 1500, score: 97, note: 'Rank2 사용(60EA Rank3사용)', erpDate: '2026-04-08', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_115', no: '9', prodDate: '2026-04-07', model: '음성(벽부중형)-LED', lotNo: '26-001', qty: 4800, score: 10, note: 'Rank3 사용', erpDate: '2026-04-08', mes: '', vendor: '내작', assyCode: '906-G017S', subCode: '906-G017U' },
    { id: 'lot_2026_116', no: '10', prodDate: '2026-04-07', model: 'Isolator(Base)-DBI', lotNo: '26-002', qty: 2004, score: 53, note: '', erpDate: '2026-04-08', mes: '', vendor: '화은', assyCode: '905-A009S', subCode: '' },
    { id: 'lot_2026_117', no: '11', prodDate: '2026-04-08', model: 'AN정온식(방수형)', lotNo: '26-004', qty: 3000, score: 40, note: '', erpDate: '2026-04-13', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_118', no: '12', prodDate: '2026-04-08', model: 'AN정온식(S/W X)', lotNo: '26-003', qty: 13200, score: 40, note: '', erpDate: '2026-04-13', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_119', no: '13', prodDate: '4/9~10', model: 'AN광전식(S/W X)', lotNo: '26-005', qty: 27000, score: 56, note: '', erpDate: '2026-04-13', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_120', no: '14', prodDate: '4/10~13', model: '일반감지기 광전식', lotNo: '26-006', qty: 24000, score: 32, note: '', erpDate: '2026-04-16', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_121', no: '15', prodDate: '2026-04-13', model: '일반 차동식(방수형)', lotNo: '26-004', qty: 2400, score: 24, note: '', erpDate: '2026-04-16', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_122', no: '16', prodDate: '4/13~14', model: '일반 정온식(방수형)', lotNo: '26-005', qty: 12000, score: 24, note: '', erpDate: '2026-04-16', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_123', no: '17', prodDate: '2026-04-14', model: '일반감지기 정온식', lotNo: '26-003', qty: 9000, score: 25, note: '', erpDate: '2026-04-16', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_124', no: '18', prodDate: '2026-04-14', model: '일반감지기 차동식', lotNo: '26-006', qty: 15000, score: 25, note: '', erpDate: '2026-04-16', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_125', no: '19', prodDate: '4/14~16', model: '중계기 4회로', lotNo: '26-006', qty: 8000, score: 207, note: '', erpDate: '2026-04-20', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_126', no: '20', prodDate: '4/14~16', model: '중계기 2회로', lotNo: '26-006', qty: 2000, score: 131, note: '', erpDate: '2026-04-20', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_127', no: '21', prodDate: '2026-04-17', model: '시각경보기(동기식)', lotNo: '26-001', qty: 6000, score: 29, note: '', erpDate: '2026-04-20', mes: '', vendor: '화은', assyCode: '910-A001S', subCode: '' },
    { id: 'lot_2026_128', no: '22', prodDate: '2026-04-20', model: 'F3PP_MAIN-V0.00', lotNo: 'DV', qty: 10, score: 302, note: '', erpDate: '2026-04-21', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_129', no: '23', prodDate: '2026-04-20', model: 'F3PP_LINE-V0.00', lotNo: 'DV', qty: 20, score: 236, note: '', erpDate: '2026-04-21', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_130', no: '24', prodDate: '2026-04-20', model: 'F3PP_CONTROL-V1.00', lotNo: 'DV', qty: 10, score: 58, note: '', erpDate: '2026-04-21', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_131', no: '25', prodDate: '2026-04-20', model: 'F3PP_POWER-V1_00', lotNo: 'DV', qty: 10, score: 288, note: '', erpDate: '2026-04-21', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_132', no: '26', prodDate: '4/20~21', model: '23.X2-POWER', lotNo: '26-001', qty: 300, score: 228, note: '24년 7월 4일 생산', erpDate: '2026-04-23', mes: '', vendor: '화은', assyCode: '900-B002S', subCode: '' },
    { id: 'lot_2026_133', no: '27', prodDate: '2026-04-21', model: 'F3G-DLD4', lotNo: '26-001', qty: 300, score: 377, note: '25년 8월 26일 생산', erpDate: '2026-04-23', mes: '', vendor: '화은', assyCode: '900-C004S', subCode: '' },
    { id: 'lot_2026_134', no: '28', prodDate: '2026-04-22', model: '21.X2-PCM', lotNo: '26-001', qty: 300, score: 70, note: '25년 9월 18일 생산', erpDate: '2026-04-23', mes: '', vendor: '내작', assyCode: '900-H001S', subCode: '900-H001U' },
    { id: 'lot_2026_135', no: '29', prodDate: '2026-04-22', model: '16.XPM MAIN-V1-No2', lotNo: '', qty: 30, score: 193, note: 'ERP X(23년 11월 7일 생산) / ECO변경있음', erpDate: '2026-04-22', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_136', no: '30', prodDate: '2026-04-22', model: '베트남 무선 수신기 Front', lotNo: 'SPL', qty: 10, score: 253, note: '', erpDate: '2026-04-23', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_137', no: '31', prodDate: '2026-04-22', model: '베트남 무선 수신기 Power', lotNo: 'SPL', qty: 10, score: 112, note: '', erpDate: '2026-04-23', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_138', no: '32', prodDate: '2026-04-23', model: '유도등(계벽소)', lotNo: '26-006', qty: 1300, score: 95, note: '', erpDate: '2026-04-29', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_139', no: '33', prodDate: '4/24~27', model: '유도등(피벽중)', lotNo: '26-006', qty: 2000, score: 93, note: '', erpDate: '2026-04-29', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_140', no: '34', prodDate: '4/27~28', model: '유도등(거벽중)', lotNo: '26-004', qty: 500, score: 102, note: '', erpDate: '2026-04-29', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_141', no: '35', prodDate: '2026-04-28', model: '유도등(피천중)-F', lotNo: '26-006', qty: 800, score: 97, note: 'Rank2 사용', erpDate: '2026-04-29', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_142', no: '36', prodDate: '4/28~29', model: '음성(벽부 중형)-Main', lotNo: '26-005', qty: 1550, score: 162, note: '', erpDate: '2026-04-30', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_143', no: '37', prodDate: '2026-04-30', model: '유도등(복벽소)', lotNo: '26-004', qty: 400, score: 92, note: '', erpDate: '2026-04-30', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_144', no: '38', prodDate: '2026-04-30', model: '유도등(계벽소)', lotNo: '26-007', qty: 700, score: 95, note: '', erpDate: '2026-04-30', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_145', no: '39', prodDate: '2026-04-30', model: 'GT1-PUMP-TERMINAL-V1.00', lotNo: '26-002', qty: 200, score: 18, note: '', erpDate: '2026-04-30', mes: '', vendor: '화은', assyCode: '900-F019S', subCode: '7727922' },
    { id: 'lot_2026_146', no: '1', prodDate: '2026-05-06', model: '일반 정온식(방수형)', lotNo: '26-006', qty: 3000, score: 24, note: '', erpDate: '2026-05-12', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_147', no: '2', prodDate: '2026-05-06', model: '일반감지기 정온식', lotNo: '26-004', qty: 6000, score: 25, note: '', erpDate: '2026-05-12', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_148', no: '3', prodDate: '5/6~7', model: '일반감지기 차동식', lotNo: '26-007', qty: 15000, score: 25, note: '', erpDate: '2026-05-12', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_149', no: '4', prodDate: '5/7~11', model: '일반감지기 광전식', lotNo: '26-007', qty: 27000, score: 32, note: '', erpDate: '2026-05-12', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_150', no: '5', prodDate: '2026-05-11', model: '베트남 무선 감지기-광전식', lotNo: 'PR2차', qty: 150, score: 79, note: '', erpDate: '2026-05-12', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_151', no: '6', prodDate: '2026-05-11', model: '베트남 무선 감지기-정온식', lotNo: 'PR2차', qty: 150, score: 52, note: '', erpDate: '2026-05-12', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_152', no: '7', prodDate: '5/11~12', model: 'AN광전식(S/W X)', lotNo: '26-006', qty: 18000, score: 56, note: '', erpDate: '2026-05-14', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_153', no: '8', prodDate: '2026-05-12', model: 'AN정온식(방수형)', lotNo: '26-005', qty: 6000, score: 40, note: '', erpDate: '2026-05-14', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_154', no: '9', prodDate: '5/12~13', model: 'AN정온식(S/W X)', lotNo: '26-004', qty: 20400, score: 40, note: '', erpDate: '2026-05-14', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_155', no: '10', prodDate: '5/13~15', model: '중계기 4회로', lotNo: '26-007', qty: 7000, score: 207, note: '', erpDate: '2026-05-18', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_156', no: '11', prodDate: '5/14~18', model: '중계기 2회로', lotNo: '26-007', qty: 4000, score: 131, note: '', erpDate: '2026-05-18', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_157', no: '12', prodDate: '2026-05-18', model: '유도등(피천중)-F', lotNo: '26-007', qty: 2100, score: 97, note: 'Rank2 사용', erpDate: '2026-05-18', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_158', no: '13', prodDate: '2026-05-18', model: 'B-유도등(피천중)-F', lotNo: '26-003', qty: 400, score: 97, note: 'R20 : 3.6KF → 3.3KF', erpDate: '2026-05-18', mes: '', vendor: '화은', assyCode: '906-A041S', subCode: '' },
    { id: 'lot_2026_159', no: '14', prodDate: '2026-05-18', model: '주소형 광전식', lotNo: '26-001', qty: 600, score: 56, note: '', erpDate: '2026-05-18', mes: '', vendor: '엔타 출고', assyCode: '905-A016S', subCode: '' },
    { id: 'lot_2026_160', no: '15', prodDate: '5/18~19', model: '음성(벽부 중형)-Main', lotNo: '26-006', qty: 1650, score: 162, note: '', erpDate: '2026-05-20', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_161', no: '16', prodDate: '2026-05-20', model: '와이드유도등(음성점멸)', lotNo: '26-001', qty: 1000, score: 76, note: '', erpDate: '2026-05-20', mes: '', vendor: '화은', assyCode: '906-A030S', subCode: '' },
    { id: 'lot_2026_162', no: '17', prodDate: '2026-05-20', model: 'B-유도등(피벽중)', lotNo: '26-002', qty: 200, score: 93, note: '', erpDate: '2026-05-20', mes: '', vendor: '내작', assyCode: '906-A032S', subCode: '' },
    { id: 'lot_2026_163', no: '18', prodDate: '2026-05-20', model: 'B-유도등(거벽중)', lotNo: '26-002', qty: 200, score: 102, note: '', erpDate: '2026-05-20', mes: '', vendor: '내작', assyCode: '906-A034S', subCode: '' },
    { id: 'lot_2026_164', no: '19', prodDate: '5/20~21', model: '유도등(거벽중)', lotNo: '26-005', qty: 1500, score: 102, note: '', erpDate: '2026-05-21', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_165', no: '20', prodDate: '2026-05-21', model: 'PL-SET-LED', lotNo: '26-001', qty: 2040, score: 4, note: '', erpDate: '2026-05-21', mes: '', vendor: '화은', assyCode: '908-G001S', subCode: '' },
    { id: 'lot_2026_166', no: '21', prodDate: '5/21~22', model: '일반 차동식(방수형)', lotNo: '26-005', qty: 9600, score: 24, note: '', erpDate: '2026-05-26', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_167', no: '22', prodDate: '2026-05-22', model: 'Isolator(중계기)-SUS', lotNo: '26-001', qty: 1500, score: 3, note: '', erpDate: '2026-05-26', mes: '', vendor: '엔타 출고', assyCode: '903-H001S', subCode: '' },
    { id: 'lot_2026_168', no: '23', prodDate: '2026-05-22', model: 'Isolator(중계기)-MAIN', lotNo: '26-001', qty: 1500, score: 64, note: '', erpDate: '2026-05-26', mes: '', vendor: '엔타 출고', assyCode: '903-A004S', subCode: '' },
    { id: 'lot_2026_169', no: '24', prodDate: '2026-05-26', model: 'F3G_NIMQ-V1.01-190107', lotNo: '26-001', qty: 50, score: 287, note: '', erpDate: '2026-05-26', mes: '', vendor: '화은', assyCode: '900-C005S', subCode: '' },
    { id: 'lot_2026_170', no: '25', prodDate: '2026-05-26', model: 'GT1-PUMP-V1.00', lotNo: '26-002', qty: 100, score: 263, note: 'Reflow 온도 확인 완료', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-C009S', subCode: '' },
    { id: 'lot_2026_171', no: '26', prodDate: '2026-05-26', model: 'GT1-DLD-V1.00', lotNo: '26-002', qty: 200, score: 426, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-C006S', subCode: '' },
    { id: 'lot_2026_172', no: '27', prodDate: '5/26~27', model: 'GT1-MAIN-V1.00', lotNo: '26-002', qty: 112, score: 582, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-A004S', subCode: '' },
    { id: 'lot_2026_173', no: '28', prodDate: '2026-05-27', model: 'GT1-BUZSW-V1.00', lotNo: '26-002', qty: 100, score: 24, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-E001S', subCode: '' },
    { id: 'lot_2026_174', no: '29', prodDate: '5/27~28', model: 'GT1-POWER-V1.00', lotNo: '26-002', qty: 200, score: 288, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-B007S', subCode: '' },
    { id: 'lot_2026_175', no: '30', prodDate: '2026-05-28', model: 'X2-PUMP', lotNo: '26-001', qty: 30, score: 98, note: '23년 12월 생산', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-F006S', subCode: '900-F006U' },
    { id: 'lot_2026_176', no: '31', prodDate: '2026-05-28', model: 'F3PCE-IO(BOT+TOP)', lotNo: '26-002', qty: 200, score: 950, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '901-F019S', subCode: '' },
    { id: 'lot_2026_177', no: '32', prodDate: '2026-05-28', model: 'F3PCE-PUMP', lotNo: '26-002', qty: 100, score: 334, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '901-F020S', subCode: '' },
    { id: 'lot_2026_178', no: '33', prodDate: '2026-05-28', model: 'F3PCE-MAIN', lotNo: '26-002', qty: 100, score: 347, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '901-A007S', subCode: '' },
    { id: 'lot_2026_179', no: '34', prodDate: '2026-05-28', model: 'F3PCE-PUMP_CONTROL', lotNo: '26-002', qty: 100, score: 145, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '901-D002S', subCode: '' },
    { id: 'lot_2026_180', no: '35', prodDate: '2026-05-28', model: 'T4G-FRONT-V1.00(중계반)', lotNo: '26-001', qty: 500, score: 103, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '902-E006S', subCode: '' },
    { id: 'lot_2026_181', no: '36', prodDate: '2026-05-29', model: 'F3G_ROUT16(BOT+TOP)', lotNo: '26-001', qty: 70, score: 81, note: '', erpDate: '2026-05-29', mes: '', vendor: '화은', assyCode: '900-F012S', subCode: '7251854' },
    { id: 'lot_2026_182', no: '1', prodDate: '2026-06-01', model: 'T4G-MAIN-V1.00(중계반)', lotNo: '26-001', qty: 499, score: 539, note: '', erpDate: '2026-06-04', mes: '', vendor: '화은', assyCode: '902-A007S', subCode: '' },
    { id: 'lot_2026_183', no: '2', prodDate: '2026-06-01', model: 'Isolator(Base)-DBI', lotNo: '26-003', qty: 2004, score: 53, note: '', erpDate: '2026-06-04', mes: '', vendor: '화은', assyCode: '905-A009S', subCode: '' },
    { id: 'lot_2026_184', no: '3', prodDate: '2026-06-01', model: 'F3G_KEY1', lotNo: '26-001', qty: 21, score: 64, note: '', erpDate: '2026-06-04', mes: '', vendor: '화은', assyCode: '900-D004S', subCode: '' },
    { id: 'lot_2026_185', no: '4', prodDate: '2026-06-01', model: 'F3G_KEY2', lotNo: '26-001', qty: 21, score: 84, note: '', erpDate: '2026-06-04', mes: '', vendor: '화은', assyCode: '900-D005S', subCode: '' },
    { id: 'lot_2026_186', no: '5', prodDate: '2026-06-01', model: 'F3G_KEY3', lotNo: '26-001', qty: 21, score: 94, note: '', erpDate: '2026-06-04', mes: '', vendor: '화은', assyCode: '900-D006S', subCode: '' },
    { id: 'lot_2026_187', no: '6', prodDate: '2026-06-02', model: 'AN광전식(S/W X)', lotNo: '26-007', qty: 12000, score: 56, note: '실 생산은 12.6K생산', erpDate: '2026-06-04', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_188', no: '7', prodDate: '2026-06-02', model: 'AN정온식(방수형)', lotNo: '26-006', qty: 3000, score: 40, note: '', erpDate: '2026-06-04', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_189', no: '8', prodDate: '6/2~4', model: 'AN정온식(S/W X)', lotNo: '26-005', qty: 12600, score: 40, note: '', erpDate: '2026-06-05', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_190', no: '9', prodDate: '2026-06-04', model: 'AN정온식(방수형)', lotNo: '26-007', qty: 3000, score: 40, note: '', erpDate: '2026-06-05', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_191', no: '10', prodDate: '6/4~5', model: '일반감지기 광전식', lotNo: '26-008', qty: 18000, score: 32, note: '', erpDate: '2026-06-05', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_192', no: '11', prodDate: '6/5~8', model: '일반감지기 차동식', lotNo: '26-008', qty: 24000, score: 25, note: '', erpDate: '2026-06-09', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_193', no: '12', prodDate: '2026-06-08', model: '일반 차동식(방수형)', lotNo: '26-006', qty: 3000, score: 24, note: '', erpDate: '2026-06-09', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_194', no: '13', prodDate: '2026-06-08', model: '일반 정온식(방수형)', lotNo: '26-007', qty: 8400, score: 24, note: '', erpDate: '2026-06-09', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_195', no: '14', prodDate: '2026-06-08', model: '시각경보기(동조기)', lotNo: '26-002', qty: 500, score: 38, note: '', erpDate: '2026-06-09', mes: '', vendor: '엔타 출고', assyCode: '910-A002S', subCode: '' },
    { id: 'lot_2026_196', no: '15', prodDate: '2026-06-08', model: '혼&스트로브', lotNo: '26-002', qty: 550, score: 54, note: '', erpDate: '2026-06-09', mes: '', vendor: '화은', assyCode: '910-A005S', subCode: '' },
    { id: 'lot_2026_197', no: '16', prodDate: '2026-06-09', model: '1회로 중계기', lotNo: '26-002', qty: 2470, score: 83, note: '', erpDate: '2026-06-11', mes: '', vendor: '화은', assyCode: '903-A016S', subCode: '' },
    { id: 'lot_2026_198', no: '17', prodDate: '2026-06-09', model: '중계기 2회로(단선단락)', lotNo: '26-001', qty: 130, score: 160, note: '', erpDate: '2026-06-11', mes: '', vendor: '엔타 출고', assyCode: '903-A019S', subCode: '' },
    { id: 'lot_2026_199', no: '18', prodDate: '2026-06-09', model: '중계기 4회로(단선단락)', lotNo: '26-001', qty: 170, score: 246, note: '', erpDate: '2026-06-11', mes: '', vendor: '엔타 출고', assyCode: '903-A020S', subCode: '' },
    { id: 'lot_2026_200', no: '19', prodDate: '6/9~11', model: '중계기 4회로', lotNo: '26-008', qty: 6400, score: 207, note: '', erpDate: '2026-06-15', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_201', no: '20', prodDate: '6/9~11', model: '중계기 2회로', lotNo: '26-008', qty: 5400, score: 131, note: '', erpDate: '2026-06-15', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_202', no: '21', prodDate: '2026-06-11', model: '와이드유도등(Main)', lotNo: '26-002', qty: 1000, score: 77, note: '', erpDate: '2026-06-15', mes: '', vendor: '내작', assyCode: '906-A022S', subCode: '' },
    { id: 'lot_2026_203', no: '22', prodDate: '2026-06-12', model: '음성(벽부 중형)-Main', lotNo: '26-007', qty: 600, score: 162, note: '', erpDate: '2026-06-15', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_204', no: '23', prodDate: '2026-06-15', model: '유도등(피천중)-F', lotNo: '26-008', qty: 1200, score: 97, note: '', erpDate: '2026-06-17', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_205', no: '24', prodDate: '6/15~16', model: '유도등(계벽소)', lotNo: '26-008', qty: 2000, score: 95, note: '', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_206', no: '25', prodDate: '2026-06-16', model: '유도등(복벽소)', lotNo: '26-005', qty: 250, score: 92, note: '', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_207', no: '26', prodDate: '2026-06-16', model: '유도등(피벽소)', lotNo: '26-003', qty: 500, score: 90, note: '', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_208', no: '27', prodDate: '2026-06-17', model: '유도등(피천소)', lotNo: '26-002', qty: 1000, score: 86, note: '', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '906-A031S', subCode: '' },
    { id: 'lot_2026_209', no: '28', prodDate: '2026-06-17', model: 'F3PP_MAIN-V0.00', lotNo: 'PR', qty: 15, score: 323, note: '단면 1연배(160*186)', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_210', no: '29', prodDate: '2026-06-17', model: 'F3PP_LINE-V0.00', lotNo: 'PR', qty: 15, score: 234, note: '단면 2연배(245*113)', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_211', no: '30', prodDate: '2026-06-17', model: 'F3PP_CONTROL-V1.00', lotNo: 'PR', qty: 15, score: 56, note: '단면 2연배(210*84)', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_212', no: '31', prodDate: '2026-06-18', model: 'F3PP_POWER-V1_00', lotNo: 'PR', qty: 15, score: 288, note: '', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_213', no: '32', prodDate: '2026-06-18', model: 'F3G_POWER', lotNo: '26-001', qty: 40, score: 190, note: '', erpDate: '2026-06-18', mes: '', vendor: '화은', assyCode: '900-B004S', subCode: '' },
    { id: 'lot_2026_214', no: '33', prodDate: '2026-06-18', model: 'GSI2000-V0.5 호환보드', lotNo: 'SAMPLE', qty: 20, score: 269, note: '', erpDate: '2026-06-17', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_215', no: '34', prodDate: '6/18~22', model: 'AN광전식(S/W X)', lotNo: '26-008', qty: 18000, score: 56, note: '', erpDate: '2026-06-22', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_216', no: '35', prodDate: '6/22~23', model: '일반감지기 광전식', lotNo: '26-009', qty: 21600, score: 32, note: '', erpDate: '2026-06-24', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_217', no: '36', prodDate: '6/23~24', model: '일반감지기 차동식', lotNo: '26-009', qty: 24000, score: 25, note: '', erpDate: '2026-06-24', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_218', no: '37', prodDate: '2026-06-24', model: '일반감지기 정온식', lotNo: '26-005', qty: 6000, score: 25, note: '', erpDate: '2026-06-24', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_219', no: '38', prodDate: '2026-06-24', model: '유도등(피천중)-F', lotNo: '26-009', qty: 1500, score: 97, note: 'Rank2', erpDate: '2026-06-25', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_220', no: '39', prodDate: '6/24~25', model: '음성(벽부 중형)-Main', lotNo: '26-008', qty: 1300, score: 162, note: 'Rank3', erpDate: '2026-06-25', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_221', no: '40', prodDate: '2026-06-25', model: '유도등(거벽중)', lotNo: '26-006', qty: 1050, score: 102, note: 'Rank3', erpDate: '2026-06-26', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_222', no: '41', prodDate: '2026-06-25', model: '유도등(피벽중)', lotNo: '26-007', qty: 2050, score: 93, note: 'Rank3', erpDate: '2026-06-26', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_223', no: '42', prodDate: '2026-06-26', model: '유도등(계벽소)', lotNo: '26-009', qty: 2000, score: 95, note: 'Rank3', erpDate: '2026-06-26', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_224', no: '43', prodDate: '2026-06-26', model: '무선중계기(MP2)', lotNo: '26-002', qty: 200, score: 76, note: '905-A022U(40EA 실적 처리)', erpDate: '2026-06-30', mes: '', vendor: '내작', assyCode: '905-A022S', subCode: '160EA 외작(화은)' },
    { id: 'lot_2026_225', no: '44', prodDate: '6/26~29', model: '중계기 4회로', lotNo: '26-009', qty: 4000, score: 207, note: '', erpDate: '2026-06-30', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_226', no: '45', prodDate: '2026-06-30', model: 'Isolator(Base)-DBI', lotNo: '26-004', qty: 2004, score: 53, note: '', erpDate: '2026-06-30', mes: '', vendor: '화은', assyCode: '905-A009S', subCode: '' },
    { id: 'lot_2026_227', no: '46', prodDate: '6/30~7/1', model: '시각경보기(동기식)', lotNo: '26-002', qty: 6000, score: 29, note: '', erpDate: '2026-07-02', mes: '', vendor: '화은', assyCode: '910-A001S', subCode: '' },
    { id: 'lot_2026_228', no: '47', prodDate: '2026-07-01', model: 'Isolator(중계기)-SUS', lotNo: '26-002', qty: 1000, score: 3, note: '', erpDate: '2026-07-02', mes: '', vendor: '엔타 출고', assyCode: '903-H001S', subCode: '' },
    { id: 'lot_2026_229', no: '48', prodDate: '2026-07-01', model: 'Isolator(중계기)-MAIN', lotNo: '26-002', qty: 1000, score: 64, note: '', erpDate: '2026-07-02', mes: '', vendor: '엔타 출고', assyCode: '903-A004S', subCode: '' },
    { id: 'lot_2026_230', no: '49', prodDate: '2026-07-02', model: '일반 차동식(방수형)', lotNo: '26-007', qty: 6000, score: 24, note: '', erpDate: '2026-07-02', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_231', no: '50', prodDate: '7/2~3', model: '일반 정온식(방수형)', lotNo: '26-008', qty: 18600, score: 24, note: '', erpDate: '2026-07-03', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_232', no: '51', prodDate: '2026-07-04', model: '무선 신호 측정용 LEVEL METER', lotNo: 'SAMPLE', qty: 40, score: 120, note: '', erpDate: '2026-07-03', mes: '', vendor: '내작', assyCode: '', subCode: '11325142' },
    { id: 'lot_2026_233', no: '1', prodDate: '2026-07-06', model: '일반감지기 정온식', lotNo: '26-006', qty: 9600, score: 25, note: '', erpDate: '2026-07-07', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_234', no: '2', prodDate: '2026-07-06', model: '일반감지기 차동식', lotNo: '26-010', qty: 15600, score: 25, note: '', erpDate: '2026-07-07', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_235', no: '3', prodDate: '7/7~8', model: '일반감지기 광전식', lotNo: '26-010', qty: 36000, score: 32, note: '', erpDate: '2026-07-08', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_236', no: '4', prodDate: '7/8~9', model: 'AN광전식(S/W X)', lotNo: '26-009', qty: 15600, score: 56, note: '', erpDate: '2026-07-13', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_237', no: '5', prodDate: '2026-07-09', model: 'AN정온식(방수형)', lotNo: '26-008', qty: 6000, score: 40, note: '', erpDate: '2026-07-13', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_238', no: '6', prodDate: '7/9~10', model: 'AN정온식(S/W X)', lotNo: '26-006', qty: 12000, score: 40, note: '', erpDate: '2026-07-13', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_239', no: '7', prodDate: '7/10~13', model: '중계기 4회로', lotNo: '26-010', qty: 6000, score: 207, note: '', erpDate: '2026-07-14', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_240', no: '8', prodDate: '7/10~13', model: '중계기 2회로', lotNo: '26-009', qty: 2000, score: 131, note: '', erpDate: '2026-07-14', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_241', no: '9', prodDate: '2026-07-13', model: 'GT1-PUMP-TERMINAL-V1.00', lotNo: '26-003', qty: 300, score: 18, note: '', erpDate: '2026-07-14', mes: '', vendor: '화은', assyCode: '900-F019S', subCode: '' },
    { id: 'lot_2026_242', no: '10', prodDate: '2026-07-13', model: '유도등(피벽소)', lotNo: '26-004', qty: 100, score: 90, note: 'Rank3', erpDate: '2026-07-14', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_243', no: '11', prodDate: '2026-07-13', model: '유도등(복벽소)', lotNo: '26-006', qty: 1000, score: 92, note: 'Rank3', erpDate: '2026-07-14', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_244', no: '12', prodDate: '7/13~14', model: '유도등(계벽소)', lotNo: '26-010', qty: 1000, score: 95, note: 'Rank3', erpDate: '2026-07-15', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_245', no: '13', prodDate: '2026-07-14', model: '유도등(피벽중)', lotNo: '26-008', qty: 1000, score: 93, note: 'Rank3', erpDate: '2026-07-15', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_246', no: '14', prodDate: '2026-07-14', model: '유도등(거벽중)', lotNo: '26-007', qty: 2000, score: 102, note: 'Rank3', erpDate: '2026-07-15', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_247', no: '15', prodDate: '2026-07-15', model: '유도등(피천중)-F', lotNo: '26-010', qty: 2400, score: 97, note: 'Rank2', erpDate: '2026-07-16', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_248', no: '16', prodDate: '2026-07-15', model: '음성(벽부 중형)-Main', lotNo: '26-009', qty: 1050, score: 162, note: 'Rank3', erpDate: '2026-07-16', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_249', no: '17', prodDate: '2026-07-16', model: 'T4G-FRONT-V1.00(중계반)', lotNo: '26-002', qty: 500, score: 103, note: '', erpDate: '2026-07-16', mes: '', vendor: '화은', assyCode: '902-E006S', subCode: '' },
    { id: 'lot_2026_250', no: '18', prodDate: '2026-07-16', model: 'T4G-MAIN-V1.00(중계반)', lotNo: '26-002', qty: 501, score: 539, note: '', erpDate: '2026-07-21', mes: '', vendor: '화은', assyCode: '902-A007S', subCode: '' },
    { id: 'lot_2026_251', no: '19', prodDate: '2026-07-20', model: 'GT1-MAIN-V1.00', lotNo: '26-003', qty: 224, score: 582, note: '', erpDate: '2026-07-21', mes: '', vendor: '화은', assyCode: '900-A004S', subCode: '' },
    { id: 'lot_2026_252', no: '20', prodDate: '2026-07-20', model: 'GT1-NIM-V1.00', lotNo: '26-002', qty: 200, score: 292, note: '', erpDate: '2026-07-21', mes: '', vendor: '화은', assyCode: '900-C007S', subCode: '' },
    { id: 'lot_2026_253', no: '21', prodDate: '7/20~21', model: 'GT1-ROUT-V1.00', lotNo: '26-002', qty: 200, score: 319, note: '', erpDate: '2026-07-21', mes: '', vendor: '화은', assyCode: '900-C008S', subCode: '' },
    { id: 'lot_2026_254', no: '22', prodDate: '2026-07-21', model: 'GT1-PUMP-V1.00', lotNo: '26-003', qty: 200, score: 263, note: '', erpDate: '2026-07-24', mes: '', vendor: '화은', assyCode: '900-C009S', subCode: '' },
    { id: 'lot_2026_255', no: '23', prodDate: '2026-07-21', model: '주소입력기-Main', lotNo: '26-001', qty: 200, score: 160, note: '', erpDate: '2026-07-24', mes: '', vendor: '화은', assyCode: '929-A001S', subCode: '' },
    { id: 'lot_2026_256', no: '24', prodDate: '2026-07-21', model: '주소입력기-KEY', lotNo: '26-001', qty: 200, score: 28, note: '', erpDate: '2026-07-24', mes: '', vendor: '화은', assyCode: '929-D001S', subCode: '' },
    { id: 'lot_2026_257', no: '25', prodDate: '2026-07-21', model: 'RS-485 Repeater', lotNo: '26-001', qty: 500, score: 62, note: '', erpDate: '2026-07-24', mes: '', vendor: '엔타 출고', assyCode: '914-A001S', subCode: '' },
    { id: 'lot_2026_258', no: '26', prodDate: '2026-07-22', model: '시각경보기(동조기)', lotNo: '26-003', qty: 500, score: 38, note: '', erpDate: '2026-07-24', mes: '', vendor: '엔타 출고', assyCode: '910-A002S', subCode: '' },
    { id: 'lot_2026_259', no: '27', prodDate: '7/22~23', model: 'AN정온식(방수형)', lotNo: '26-009', qty: 12000, score: 40, note: '', erpDate: '2026-07-24', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_260', no: '28', prodDate: '2026-07-23', model: 'AN정온식(S/W X)', lotNo: '26-007', qty: 6000, score: 40, note: '', erpDate: '2026-07-24', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_261', no: '29', prodDate: '2026-07-24', model: 'AN광전식(S/W X)', lotNo: '26-010', qty: 7800, score: 56, note: '', erpDate: '2026-07-27', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_262', no: '30', prodDate: '2026-07-27', model: '일반감지기 광전식', lotNo: '26-011', qty: 19800, score: 32, note: '', erpDate: '2026-07-29', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_263', no: '31', prodDate: '2026-07-28', model: '일반 차동식(방수형)', lotNo: '26-008', qty: 3000, score: 24, note: '', erpDate: '2026-07-29', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_264', no: '32', prodDate: '2026-07-28', model: '일반감지기 정온식', lotNo: '26-007', qty: 4800, score: 25, note: '', erpDate: '2026-07-29', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_265', no: '33', prodDate: '2026-07-28', model: '일반감지기 차동식', lotNo: '26-011', qty: 14400, score: 25, note: '', erpDate: '2026-07-29', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_266', no: '34', prodDate: '2026-07-28', model: 'P1-20-FRONT', lotNo: '26-001', qty: 100, score: 48, note: 'AOI PG등록(티칭만하면됨)', erpDate: '2026-07-29', mes: '', vendor: '화은', assyCode: '904-E006S', subCode: 'ERP CODE 등록 완료' },
    { id: 'lot_2026_267', no: '35', prodDate: '2026-07-28', model: 'EST-수동조작함', lotNo: '26-001', qty: 100, score: 33, note: 'R1,R2 220R / AOI PG등록(티칭만하면됨)', erpDate: '2026-07-29', mes: '', vendor: '화은', assyCode: '907-A008S', subCode: '' },
    { id: 'lot_2026_268', no: '36', prodDate: '2026-07-28', model: '와이드유도등(LED)', lotNo: '26-001', qty: 1600, score: 24, note: 'Rank3', erpDate: '2026-07-29', mes: '', vendor: '내작', assyCode: '906-G016S', subCode: '' },
    { id: 'lot_2026_269', no: '37', prodDate: '2026-07-28', model: '음성(벽부중형)-LED', lotNo: '26-002', qty: 6816, score: 10, note: 'Rank3 / 105-A0160 커넥터 부족', erpDate: '2026-07-29', mes: '', vendor: '내작', assyCode: '906-G017S', subCode: '906-G017U' },
    { id: 'lot_2026_270', no: '38', prodDate: '7/29~30', model: '중계기 4회로', lotNo: '26-011', qty: 5000, score: 207, note: '', erpDate: '2026-07-31', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_271', no: '39', prodDate: '7/29~30', model: '중계기 2회로', lotNo: '26-010', qty: 4000, score: 131, note: '', erpDate: '2026-07-31', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_272', no: '40', prodDate: '2026-07-30', model: 'PL-SET-LED', lotNo: '26-002', qty: 4008, score: 4, note: '', erpDate: '2026-07-31', mes: '', vendor: '화은', assyCode: '908-G001S', subCode: '' },
    { id: 'lot_2026_273', no: '41', prodDate: '2026-07-31', model: '유도등(피벽소)', lotNo: '26-005', qty: 300, score: 90, note: 'Rank3', erpDate: '2026-07-31', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_274', no: '42', prodDate: '2026-07-31', model: '유도등(복벽소)', lotNo: '26-007', qty: 1000, score: 92, note: 'Rank3', erpDate: '2026-07-31', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_275', no: '43', prodDate: '2026-07-31', model: '유도등(계벽소)', lotNo: '26-011', qty: 1500, score: 95, note: 'Rank3', erpDate: '2026-07-31', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '10824799' },
    { id: 'lot_2026_276', no: '1', prodDate: '2026-08-03', model: '음성(벽부 중형)-Main', lotNo: '26-010', qty: 1000, score: 162, note: 'Rank3', erpDate: '2026-08-04', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_277', no: '2', prodDate: '2026-08-03', model: '유도등(피천중)-F', lotNo: '26-011', qty: 1646, score: 97, note: 'Rank2 / SAMPLE 4MODEL 각 12EA', erpDate: '2026-08-04', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_278', no: '3', prodDate: '2026-08-03', model: 'AN정온식(방수형)', lotNo: '26-010', qty: 3000, score: 40, note: '', erpDate: '2026-08-05', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_279', no: '4', prodDate: '8/3~4', model: 'AN정온식(S/W X)', lotNo: '26-008', qty: 12000, score: 40, note: '', erpDate: '2026-08-05', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_280', no: '5', prodDate: '2026-08-04', model: 'AN광전식(S/W X)', lotNo: '26-011', qty: 9600, score: 56, note: '', erpDate: '2026-08-05', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_281', no: '6', prodDate: '8/4~5', model: '일반감지기 광전식', lotNo: '26-012', qty: 15000, score: 32, note: '', erpDate: '2026-08-06', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_282', no: '7', prodDate: '2026-08-05', model: '일반감지기 정온식', lotNo: '26-008', qty: 6600, score: 25, note: '', erpDate: '2026-08-06', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_283', no: '8', prodDate: '8/5~6', model: '일반감지기 차동식', lotNo: '26-012', qty: 12000, score: 25, note: '', erpDate: '2026-08-06', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_284', no: '9', prodDate: '2026-08-06', model: 'M4AIO-TEST-JIG', lotNo: 'SPL', qty: 400, score: 16, note: '', erpDate: '2026-08-06', mes: '', vendor: '화은', assyCode: '', subCode: '' },
    { id: 'lot_2026_285', no: '10', prodDate: '8/6~7', model: '시각경보기(동기식)', lotNo: '26-003', qty: 6000, score: 29, note: '', erpDate: '2026-08-07', mes: '', vendor: '화은', assyCode: '910-A001S', subCode: '' },
    { id: 'lot_2026_286', no: '11', prodDate: '2026-08-07', model: 'F3PCE_IO(P형 수신기 반불개선)', lotNo: 'SPL', qty: 20, score: 770, note: '', erpDate: '2026-08-07', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_287', no: '12', prodDate: '8/10~18', model: '중계기 4회로', lotNo: '26-012', qty: 6000, score: 207, note: '', erpDate: '2026-08-19', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_288', no: '13', prodDate: '8/18~19', model: '유도등(피벽중)', lotNo: '26-009', qty: 1550, score: 93, note: 'Rank3', erpDate: '2026-08-19', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_289', no: '14', prodDate: '8/19~20', model: '음성(벽부 중형)-Main', lotNo: '26-011', qty: 1200, score: 162, note: 'Rank3', erpDate: '2026-08-20', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_290', no: '15', prodDate: '2026-08-20', model: '유도등(피벽소)', lotNo: '26-006', qty: 50, score: 90, note: 'Rank3', erpDate: '2026-08-20', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_291', no: '16', prodDate: '2026-08-20', model: '유도등(복벽소)', lotNo: '26-008', qty: 50, score: 92, note: 'Rank3', erpDate: '2026-08-20', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_292', no: '17', prodDate: '8/20~24', model: '유도등(계벽소)', lotNo: '26-012', qty: 2000, score: 95, note: 'Rank3', erpDate: '2026-08-24', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_293', no: '18', prodDate: '2026-08-24', model: '와이드유도등(Main)', lotNo: '26-003', qty: 1000, score: 77, note: 'Rank3', erpDate: '2026-08-24', mes: '', vendor: '내작', assyCode: '906-A022S', subCode: '' },
    { id: 'lot_2026_294', no: '19', prodDate: '8/24~25', model: '소방전원공급장치-20A', lotNo: '26-002', qty: 1000, score: 204, note: '', erpDate: '2026-08-26', mes: '', vendor: '화은', assyCode: '904-A006S', subCode: '' },
    { id: 'lot_2026_295', no: '20', prodDate: '2026-08-25', model: 'GSI2000-V0.5 호환보드', lotNo: '26-001', qty: 100, score: 269, note: '6/18생산과 동일', erpDate: '2026-08-26', mes: '', vendor: '화은', assyCode: '900-C010S', subCode: '' },
    { id: 'lot_2026_296', no: '21', prodDate: '8/25~28', model: '중계기 4회로', lotNo: '26-013', qty: 4000, score: 207, note: '', erpDate: '2026-08-31', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_297', no: '22', prodDate: '8/25~28', model: '중계기 2회로', lotNo: '26-011', qty: 3000, score: 131, note: '', erpDate: '2026-08-31', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_298', no: '23', prodDate: '2026-08-31', model: 'APLC-RPT-V0.2', lotNo: 'SPL', qty: 272, score: 173, note: '신규', erpDate: '2026-08-31', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_299', no: '24', prodDate: '2026-08-31', model: 'F3PP_MAIN(약재수신기)-전자파개선', lotNo: 'SPL', qty: 10, score: 315, note: '기존 P/G에서 수정(6/17)', erpDate: '2026-08-31', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_300', no: '25', prodDate: '2026-08-31', model: 'F3PP_Power(약재수신기)-전자파개선', lotNo: 'SPL', qty: 10, score: 318, note: '신규', erpDate: '2026-08-31', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_301', no: '26', prodDate: '8/31~9/1', model: 'F3G_MAIN-V1.02', lotNo: '26-001', qty: 360, score: 301, note: '', erpDate: '2026-09-01', mes: '', vendor: '화은', assyCode: '900-A002S', subCode: '' },
    { id: 'lot_2026_302', no: '27', prodDate: '9/1~5', model: 'AN광전식(S/W X)', lotNo: '26-012', qty: 32400, score: 56, note: '', erpDate: '2026-09-07', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '7916258' },
    { id: 'lot_2026_303', no: '1', prodDate: '2026-09-07', model: 'AN정온식(방수형)', lotNo: '26-011', qty: 12000, score: 40, note: '', erpDate: '2026-09-08', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_304', no: '2', prodDate: '2026-09-08', model: 'AN정온식(S/W X)', lotNo: '26-009', qty: 15000, score: 40, note: '', erpDate: '2026-09-09', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_305', no: '3', prodDate: '9/9~10', model: '일반 정온식(방수형)', lotNo: '26-009', qty: 15000, score: 24, note: '', erpDate: '2026-09-11', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_306', no: '4', prodDate: '2026-09-10', model: '일반 차동식(방수형)', lotNo: '26-009', qty: 6000, score: 24, note: 'FDS21S 원자재 문제', erpDate: '2026-09-11', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_307', no: '5', prodDate: '9/10~11', model: '일반감지기 차동식', lotNo: '26-013', qty: 18000, score: 25, note: 'FDS21S 원자재 문제', erpDate: '2026-09-11', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_308', no: '6', prodDate: '9/11~14', model: '일반감지기 광전식', lotNo: '26-013', qty: 30000, score: 32, note: 'FDS21S 원자재 문제', erpDate: '2026-09-15', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_309', no: '7', prodDate: '2026-09-15', model: '일반감지기 차동식', lotNo: '26-014', qty: 6000, score: 25, note: 'FDS21S 원자재 문제', erpDate: '2026-09-15', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_310', no: '8', prodDate: '2026-09-15', model: 'Isolator(Base)-DBI', lotNo: '26-005', qty: 2700, score: 53, note: '', erpDate: '2026-09-16', mes: '', vendor: '화은', assyCode: '905-A009S', subCode: '' },
    { id: 'lot_2026_311', no: '9', prodDate: '9/15~16', model: 'PL-SET-LED', lotNo: '26-003', qty: 3960, score: 4, note: '10~11월 물량', erpDate: '2026-09-16', mes: '', vendor: '화은', assyCode: '908-G001S', subCode: '' },
    { id: 'lot_2026_312', no: '10', prodDate: '9/16~17', model: '음성(벽부 중형)-Main', lotNo: '26-012', qty: 2000, score: 162, note: 'Rank3', erpDate: '2026-09-18', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_313', no: '11', prodDate: '9/17~18', model: '유도등(피천중)-F', lotNo: '26-012', qty: 2100, score: 97, note: 'Rank2', erpDate: '2026-09-18', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_314', no: '12', prodDate: '2026-09-18', model: '유도등(피벽중)', lotNo: '26-010', qty: 500, score: 93, note: 'Rank3', erpDate: '2026-09-19', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_315', no: '13', prodDate: '2026-09-18', model: '유도등(거벽중)', lotNo: '26-008', qty: 550, score: 102, note: 'Rank3', erpDate: '2026-09-19', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_316', no: '14', prodDate: '2026-09-19', model: '유도등(계벽소)', lotNo: '26-013', qty: 1050, score: 95, note: 'Rank3', erpDate: '2026-09-19', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_317', no: '15', prodDate: '9/21~29', model: '중계기 4회로', lotNo: '26-014', qty: 6000, score: 207, note: '', erpDate: '2026-09-30', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_318', no: '16', prodDate: '9/21~29', model: '중계기 2회로', lotNo: '26-012', qty: 4000, score: 131, note: '', erpDate: '2026-09-30', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_319', no: '17', prodDate: '2026-09-29', model: 'GT1-PUMP-TERMINAL-V1.00', lotNo: '26-004', qty: 200, score: 18, note: '', erpDate: '2026-09-30', mes: '', vendor: '화은', assyCode: '900-F019S', subCode: '' },
    { id: 'lot_2026_320', no: '18', prodDate: '2026-09-29', model: 'GT1-BUZSW-V1.00', lotNo: '26-003', qty: 100, score: 24, note: '', erpDate: '2026-09-30', mes: '', vendor: '화은', assyCode: '900-E001S', subCode: '' },
    { id: 'lot_2026_321', no: '19', prodDate: '9/29~30', model: '중계기 4회로(단선단락)', lotNo: '26-002', qty: 504, score: 246, note: '', erpDate: '2026-09-30', mes: '', vendor: '엔타 출고', assyCode: '903-A020S', subCode: '' },
    { id: 'lot_2026_322', no: '20', prodDate: '9/29~30', model: '중계기 2회로(단선단락)', lotNo: '26-002', qty: 504, score: 160, note: '', erpDate: '2026-09-30', mes: '', vendor: '엔타 출고', assyCode: '903-A019S', subCode: '' },
    { id: 'lot_2026_323', no: '21', prodDate: '2026-09-30', model: 'RedBox2', lotNo: 'SPL', qty: 15, score: 718, note: '신규', erpDate: '2026-09-30', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_324', no: '22', prodDate: '2026-10-01', model: 'GT1-DLD-V1.00', lotNo: '26-003', qty: 300, score: 426, note: '', erpDate: '2026-10-02', mes: '', vendor: '화은', assyCode: '900-C006S', subCode: '' },
    { id: 'lot_2026_325', no: '23', prodDate: '10/1~2', model: 'AN정온식(방수형)', lotNo: '26-012', qty: 15000, score: 40, note: '', erpDate: '2026-10-02', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '6748184' },
    { id: 'lot_2026_326', no: '1', prodDate: '2026-10-06', model: 'AN정온식(S/W X)', lotNo: '26-010', qty: 8400, score: 40, note: '코팅 내작', erpDate: '2026-10-08', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_327', no: '2', prodDate: '10/6~7', model: '일반 차동식(방수형)', lotNo: '26-010', qty: 6000, score: 24, note: '', erpDate: '2026-10-08', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_328', no: '3', prodDate: '2026-10-07', model: '일반 정온식(방수형)', lotNo: '26-010', qty: 12000, score: 24, note: '', erpDate: '2026-10-08', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_329', no: '4', prodDate: '2026-10-08', model: '일반감지기 정온식', lotNo: '26-009', qty: 7200, score: 25, note: '', erpDate: '2026-10-08', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_330', no: '5', prodDate: '10/8~12', model: '일반감지기 차동식', lotNo: '26-015', qty: 9600, score: 25, note: '', erpDate: '2026-10-13', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_331', no: '6', prodDate: '10/12~13', model: '일반감지기 광전식', lotNo: '26-014', qty: 15600, score: 32, note: '', erpDate: '2026-10-13', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_332', no: '7', prodDate: '10/13~15', model: 'AN광전식(S/W X)', lotNo: '26-013', qty: 18000, score: 56, note: '코팅 내작', erpDate: '2026-10-15', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_333', no: '8', prodDate: '2026-10-15', model: '무선 광전식', lotNo: '26-001', qty: 500, score: 80, note: '베트남용 PR2차에서 수정(마운터 점수 확인)', erpDate: '2026-10-15', mes: '', vendor: '내작', assyCode: '905-A025S', subCode: '905-A025U' },
    { id: 'lot_2026_334', no: '9', prodDate: '2026-10-15', model: '무선 정온식', lotNo: '26-001', qty: 100, score: 50, note: '베트남용 PR2차에서 수정(마운터 점수 확인)', erpDate: '2026-10-15', mes: '', vendor: '내작', assyCode: '905-A026S', subCode: '905-A026U' },
    { id: 'lot_2026_335', no: '10', prodDate: '2026-10-15', model: '주소형 리모트 인디케이터', lotNo: '26-001', qty: 370, score: 34, note: '', erpDate: '2026-10-16', mes: '', vendor: '내작', assyCode: '905-Z001S', subCode: '905-Z001U' },
    { id: 'lot_2026_336', no: '11', prodDate: '2026-10-15', model: '와이드유도등(음성점멸)', lotNo: '26-002', qty: 1000, score: 76, note: '', erpDate: '2026-10-16', mes: '', vendor: '화은', assyCode: '906-A030S', subCode: '' },
    { id: 'lot_2026_337', no: '12', prodDate: '2026-10-16', model: '음성(벽부 중형)-Main', lotNo: '26-013', qty: 700, score: 162, note: '', erpDate: '2026-10-19', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_338', no: '13', prodDate: '2026-10-16', model: '유도등(피천중)-F', lotNo: '26-013', qty: 900, score: 97, note: '', erpDate: '2026-10-19', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_339', no: '14', prodDate: '2026-10-19', model: '유도등(피벽중)', lotNo: '26-011', qty: 550, score: 93, note: '', erpDate: '2026-10-19', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_340', no: '15', prodDate: '2026-10-19', model: '유도등(계벽소)', lotNo: '26-014', qty: 500, score: 95, note: '', erpDate: '2026-10-19', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_341', no: '16', prodDate: '2026-10-19', model: '유도등(피벽소)', lotNo: '26-007', qty: 600, score: 90, note: '', erpDate: '2026-10-19', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_342', no: '17', prodDate: '2026-10-20', model: '1회로 중계기', lotNo: '26-003', qty: 3000, score: 83, note: '', erpDate: '2026-10-21', mes: '', vendor: '화은', assyCode: '903-A016S', subCode: '' },
    { id: 'lot_2026_343', no: '18', prodDate: '10/20~22', model: '중계기 4회로', lotNo: '26-015', qty: 4000, score: 207, note: '', erpDate: '2026-10-23', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_344', no: '19', prodDate: '2026-10-22', model: 'T4G-FRONT-V1.00(중계반)', lotNo: '26-003', qty: 500, score: 103, note: '', erpDate: '2026-10-23', mes: '', vendor: '화은', assyCode: '902-E006S', subCode: '' },
    { id: 'lot_2026_345', no: '20', prodDate: '10/22~23', model: 'T4G-MAIN-V1.00(중계반)', lotNo: '26-003', qty: 500, score: 539, note: '', erpDate: '2026-10-23', mes: '', vendor: '화은', assyCode: '902-A007S', subCode: '' },
    { id: 'lot_2026_346', no: '21', prodDate: '2026-10-26', model: '일반 차동식(방수형)', lotNo: '26-011', qty: 6000, score: 24, note: '', erpDate: '2026-10-26', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_347', no: '22', prodDate: '2026-10-26', model: 'AN정온식(방수형)', lotNo: '26-013', qty: 3000, score: 40, note: '', erpDate: '2026-10-28', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_348', no: '23', prodDate: '10/26~28', model: 'AN정온식(S/W X)', lotNo: '26-011', qty: 19200, score: 40, note: '', erpDate: '2026-10-28', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_349', no: '24', prodDate: '2026-10-28', model: 'AN광전식(S/W X)', lotNo: '26-014', qty: 3096, score: 56, note: '신규 F/W 적용 / 코팅 내작', erpDate: '2026-10-29', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_350', no: '25', prodDate: '2026-10-29', model: 'AN광전식(S/W X)', lotNo: '26-015', qty: 6600, score: 56, note: '', erpDate: '2026-10-29', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_351', no: '26', prodDate: '10/29~30', model: '일반감지기 광전식', lotNo: '26-015', qty: 21000, score: 32, note: '코팅 내작', erpDate: '2026-10-30', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '6809106' },
    { id: 'lot_2026_352', no: '1', prodDate: '2026-11-02', model: '일반감지기 광전식', lotNo: '26-016', qty: 6000, score: 32, note: '', erpDate: '2026-11-02', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_353', no: '2', prodDate: '2026-11-02', model: '일반감지기 정온식', lotNo: '26-010', qty: 2400, score: 25, note: '', erpDate: '2026-11-02', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_354', no: '3', prodDate: '11/2~3', model: '일반감지기 차동식', lotNo: '26-016', qty: 12000, score: 25, note: '', erpDate: '2026-11-05', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_355', no: '4', prodDate: '2026-11-03', model: '유도등(거벽중)', lotNo: '26-009', qty: 1000, score: 102, note: '', erpDate: '2026-11-05', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_356', no: '5', prodDate: '2026-11-04', model: '유도등(피벽중)', lotNo: '26-012', qty: 1000, score: 93, note: '', erpDate: '2026-11-05', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_357', no: '6', prodDate: '11/4~5', model: '유도등(피천중)-F', lotNo: '26-014', qty: 1300, score: 97, note: '1.1K Y2 Rank 실장', erpDate: '2026-11-06', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_358', no: '7', prodDate: '2026-11-05', model: '일반감지기 정온식', lotNo: '26-011', qty: 2400, score: 25, note: '', erpDate: '2026-11-06', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_359', no: '8', prodDate: '11/5~6', model: '일반 정온식(방수형)', lotNo: '26-011', qty: 6000, score: 24, note: '', erpDate: '2026-11-06', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_360', no: '9', prodDate: '2026-11-06', model: '일반 차동식(방수형)', lotNo: '26-012', qty: 3000, score: 24, note: '', erpDate: '2026-11-06', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_361', no: '10', prodDate: '11/7~9', model: 'AN정온식(방수형)', lotNo: '26-014', qty: 12000, score: 40, note: '', erpDate: '2026-11-10', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_362', no: '11', prodDate: '2026-11-09', model: 'AN정온식(S/W X)', lotNo: '26-012', qty: 6000, score: 40, note: '', erpDate: '2026-11-10', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_363', no: '12', prodDate: '11/9~12', model: 'AN광전식(S/W X)', lotNo: '26-016', qty: 21000, score: 56, note: '', erpDate: '2026-11-12', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_364', no: '13', prodDate: '2026-11-12', model: 'AN광전식(S/W X)', lotNo: '26-017', qty: 3000, score: 56, note: '', erpDate: '2026-11-12', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_365', no: '14', prodDate: '2026-11-12', model: '무선 광전식', lotNo: '26-002', qty: 500, score: 80, note: '', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '905-A025S', subCode: '' },
    { id: 'lot_2026_366', no: '15', prodDate: '2026-11-12', model: '무선 정온식', lotNo: '26-002', qty: 300, score: 50, note: '', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '905-A026S', subCode: '' },
    { id: 'lot_2026_367', no: '16', prodDate: '2026-11-13', model: '베트남 무선 발신기', lotNo: '26-001', qty: 50, score: 50, note: '수정', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '908-A006S', subCode: '' },
    { id: 'lot_2026_368', no: '17', prodDate: '2026-11-13', model: '베트남 무선 혼&스트로브', lotNo: '26-001', qty: 50, score: 128, note: '수정', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '910-A007S', subCode: '' },
    { id: 'lot_2026_369', no: '18', prodDate: '2026-11-13', model: '베트남 무선 중계기', lotNo: '26-001', qty: 50, score: 90, note: '수정', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '903-A018S', subCode: '' },
    { id: 'lot_2026_370', no: '19', prodDate: '2026-11-13', model: '베트남 무선 수신기-Front', lotNo: '26-001', qty: 10, score: 253, note: '수정', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '900-E003S', subCode: '' },
    { id: 'lot_2026_371', no: '20', prodDate: '2026-11-13', model: '베트남 무선 수신기-Power', lotNo: '26-001', qty: 10, score: 112, note: '수정(METAL MASK 2점 상이함->수땜)', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '900-B008S', subCode: '' },
    { id: 'lot_2026_372', no: '21', prodDate: '2026-11-13', model: 'NMS-ERCE-DC POWER SUPPLY', lotNo: 'SPL', qty: 10, score: 50, note: '단면(182*176)-2연배', erpDate: '2026-11-16', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_373', no: '22', prodDate: '2026-11-13', model: 'NMS-ERCE-COMBINER', lotNo: 'SPL', qty: 3, score: 34, note: '단면(200*157)', erpDate: '2026-11-16', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_374', no: '23', prodDate: '2026-11-13', model: 'NMS-ERCE-GATEWAY', lotNo: 'SPL', qty: 3, score: 139, note: '단면(200*157)', erpDate: '2026-11-16', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_375', no: '24', prodDate: '2026-11-14', model: 'NMS-ERCE-LINEAMP', lotNo: 'SPL', qty: 3, score: 391, note: '단면(200*157)', erpDate: '2026-11-16', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_376', no: '25', prodDate: '2026-11-14', model: 'NMS-ERCE-WLCOMMREPEATER', lotNo: 'SPL', qty: 3, score: 275, note: '단면(200*157)', erpDate: '2026-11-16', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_377', no: '26', prodDate: '11/14~16', model: '음성(벽부 중형)-Main', lotNo: '26-014', qty: 1400, score: 162, note: '', erpDate: '2026-11-16', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_378', no: '27', prodDate: '11/16~17', model: '유도등(피천중)-F', lotNo: '26-015', qty: 2552, score: 97, note: '', erpDate: '2026-11-18', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_379', no: '28', prodDate: '11/17~18', model: '유도등(거벽중)', lotNo: '26-010', qty: 1000, score: 102, note: '', erpDate: '2026-11-18', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_380', no: '29', prodDate: '2026-11-18', model: '유도등(피벽중)', lotNo: '26-013', qty: 500, score: 93, note: '', erpDate: '2026-11-18', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_381', no: '30', prodDate: '2026-11-18', model: '유도등(피벽소)', lotNo: '26-008', qty: 300, score: 90, note: '', erpDate: '2026-11-18', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_382', no: '31', prodDate: '2026-11-18', model: 'B-유도등(피벽소)', lotNo: '26-001', qty: 20, score: 94, note: '', erpDate: '2026-11-18', mes: '', vendor: '내작', assyCode: '906-A033S', subCode: '' },
    { id: 'lot_2026_383', no: '32', prodDate: '11/18~20', model: '유도등(계벽소)', lotNo: '26-015', qty: 3500, score: 95, note: '', erpDate: '2026-11-20', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_384', no: '33', prodDate: '11/20~21', model: '소방전원공급장치-20A', lotNo: '26-003', qty: 1500, score: 204, note: '', erpDate: '2026-11-23', mes: '', vendor: '화은', assyCode: '904-A006S', subCode: '' },
    { id: 'lot_2026_385', no: '34', prodDate: '2026-11-21', model: '무선경보표시기(F3PVE_05-POWER)', lotNo: '26-001', qty: 200, score: 274, note: 'AOI 신규(5회로 수신기POWER동일) / 24년 7월', erpDate: '2026-11-23', mes: '', vendor: '화은', assyCode: '901-B008S', subCode: '' },
    { id: 'lot_2026_386', no: '35', prodDate: '2026-11-21', model: 'REDBOX2_POWER', lotNo: 'PR', qty: 10, score: 431, note: 'M/M PCB 가로 방향을 제작 할 것', erpDate: '2026-11-23', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_387', no: '36', prodDate: '2026-11-23', model: 'REDBOX2_PUMP', lotNo: 'PR', qty: 15, score: 315, note: '', erpDate: '2026-11-23', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_388', no: '37', prodDate: '11/23~28', model: '중계기 4회로', lotNo: '26-016', qty: 10000, score: 207, note: '', erpDate: '2026-11-30', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_389', no: '38', prodDate: '11/23~28', model: '중계기 2회로', lotNo: '26-013', qty: 3000, score: 131, note: '', erpDate: '2026-11-30', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_390', no: '39', prodDate: '2026-11-28', model: '무선중계기(MP2)', lotNo: '26-003', qty: 200, score: 76, note: '6월 26일 생산', erpDate: '2026-11-30', mes: '', vendor: '화은', assyCode: '905-A022S', subCode: '' },
    { id: 'lot_2026_391', no: '40', prodDate: '2026-11-28', model: 'F3PCE-PUMP_CONTROL', lotNo: '26-003', qty: 200, score: 145, note: '', erpDate: '2026-11-30', mes: '', vendor: '화은', assyCode: '901-D002S', subCode: '' },
    { id: 'lot_2026_392', no: '41', prodDate: '2026-11-28', model: '무선경보표시기-Main', lotNo: '26-001', qty: 200, score: 226, note: 'AOI : WI-Less-FRONT', erpDate: '2026-11-30', mes: '', vendor: '화은', assyCode: '900-E002S', subCode: '' },
    { id: 'lot_2026_393', no: '44', prodDate: '2026-11-28', model: 'F3PCE-PUMP', lotNo: '26-003', qty: 200, score: 334, note: '', erpDate: '2026-11-30', mes: '', vendor: '화은', assyCode: '901-F020S', subCode: '' },
    { id: 'lot_2026_394', no: '42', prodDate: '2026-11-30', model: 'F3PCE-MAIN', lotNo: '26-003', qty: 200, score: 347, note: '', erpDate: '2026-11-30', mes: '', vendor: '화은', assyCode: '901-A007S', subCode: '' },
    { id: 'lot_2026_395', no: '43', prodDate: '11/30~12/1', model: 'F3PCE-IO(BOT+TOP)', lotNo: '26-003', qty: 400, score: 950, note: '', erpDate: '2026-12-03', mes: '', vendor: '화은', assyCode: '901-F019S', subCode: '' },
    { id: 'lot_2026_396', no: '44', prodDate: '12/1~3', model: 'AN정온식(방수형)', lotNo: '26-015', qty: 24000, score: 40, note: '단자 Ni 도금 사용(약 1.2K)', erpDate: '2026-12-07', mes: '', vendor: '엔타 출고', assyCode: '905-A019S', subCode: '' },
    { id: 'lot_2026_397', no: '45', prodDate: '12/3~5', model: 'AN정온식(S/W X)', lotNo: '26-013', qty: 15000, score: 40, note: '', erpDate: '2026-12-07', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '9270826' },
    { id: 'lot_2026_398', no: '1', prodDate: '12/5~7', model: 'AN광전식(S/W X)', lotNo: '26-018', qty: 16800, score: 56, note: 'Metal Mask 신규 적용(단자 오픈)', erpDate: '2026-12-08', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_399', no: '2', prodDate: '2026-12-07', model: '일반 차동식(방수형)', lotNo: '26-013', qty: 3000, score: 24, note: '', erpDate: '2026-12-08', mes: '', vendor: '화은', assyCode: '905-A008S', subCode: '' },
    { id: 'lot_2026_400', no: '3', prodDate: '2026-12-07', model: '일반 정온식(방수형)', lotNo: '26-012', qty: 9000, score: 24, note: '', erpDate: '2026-12-08', mes: '', vendor: '화은', assyCode: '905-A010S', subCode: '' },
    { id: 'lot_2026_401', no: '4', prodDate: '2026-12-08', model: '일반감지기 정온식', lotNo: '26-012', qty: 6000, score: 25, note: '', erpDate: '2026-12-08', mes: '', vendor: '화은', assyCode: '905-A006S', subCode: '' },
    { id: 'lot_2026_402', no: '5', prodDate: '2026-12-08', model: '일반감지기 차동식', lotNo: '26-017', qty: 18000, score: 25, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' },
    { id: 'lot_2026_403', no: '6', prodDate: '12/8~9', model: '일반감지기 광전식', lotNo: '26-017', qty: 18000, score: 32, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_404', no: '7', prodDate: '', model: '중계기 4회로', lotNo: '26-017', qty: 6000, score: 207, note: '', erpDate: '', mes: '', vendor: '엔타 출고', assyCode: '903-A015S', subCode: '' },
    { id: 'lot_2026_405', no: '8', prodDate: '', model: '중계기 2회로', lotNo: '26-014', qty: 5000, score: 131, note: '', erpDate: '', mes: '', vendor: '엔타 출고', assyCode: '903-A014S', subCode: '' },
    { id: 'lot_2026_406', no: '9', prodDate: '', model: 'Isolator Base Sample', lotNo: 'SPL', qty: 20, score: 53, note: 'D7,8 좌표 변경(양산과 동일)', erpDate: '', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_407', no: '10', prodDate: '', model: 'Isolator 중계기 Sample', lotNo: 'SPL', qty: 20, score: 64, note: 'D7,8 좌표 변경(양산과 동일)', erpDate: '', mes: '', vendor: '내작', assyCode: '', subCode: '' },
    { id: 'lot_2026_408', no: '11', prodDate: '', model: '음성(벽부 중형)-Main', lotNo: '26-015', qty: 1500, score: 162, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '906-A038S', subCode: '' },
    { id: 'lot_2026_409', no: '12', prodDate: '', model: '유도등(피천중)-F', lotNo: '26-016', qty: 2700, score: 97, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '906-A040S', subCode: '' },
    { id: 'lot_2026_410', no: '13', prodDate: '', model: '유도등(거벽중)', lotNo: '26-011', qty: 1000, score: 102, note: '', erpDate: '', mes: '', vendor: '내작', assyCode: '906-A025S', subCode: '' },
    { id: 'lot_2026_411', no: '14', prodDate: '', model: '유도등(피벽중)', lotNo: '26-014', qty: 1500, score: 93, note: '', erpDate: '', mes: '', vendor: '내작', assyCode: '906-A023S', subCode: '' },
    { id: 'lot_2026_412', no: '15', prodDate: '', model: '유도등(피벽소)', lotNo: '26-009', qty: 600, score: 90, note: '', erpDate: '', mes: '', vendor: '내작', assyCode: '906-A026S', subCode: '' },
    { id: 'lot_2026_413', no: '16', prodDate: '', model: '유도등(복벽소)', lotNo: '26-009', qty: 500, score: 92, note: '', erpDate: '', mes: '', vendor: '내작', assyCode: '906-A027S', subCode: '' },
    { id: 'lot_2026_414', no: '17', prodDate: '', model: '유도등(계벽소)', lotNo: '26-016', qty: 2500, score: 95, note: '', erpDate: '', mes: '', vendor: '내작', assyCode: '906-A024S', subCode: '' },
    { id: 'lot_2026_415', no: '18', prodDate: '', model: '음성(벽부중형)-LED', lotNo: '29-003', qty: 4800, score: 10, note: '', erpDate: '', mes: '', vendor: '내작', assyCode: '906-G017S', subCode: '' },
    { id: 'lot_2026_416', no: '19', prodDate: '', model: 'T4G-FRONT-V1.00(중계반)', lotNo: '26-004', qty: 500, score: 103, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '902-E006S', subCode: '' },
    { id: 'lot_2026_417', no: '20', prodDate: '', model: 'T4G-MAIN-V1.00(중계반)', lotNo: '26-004', qty: 500, score: 539, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '902-A007S', subCode: '' },
    { id: 'lot_2026_418', no: '21', prodDate: '', model: 'GT1-PUMP-V1.00', lotNo: '26-004', qty: 300, score: 263, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '900-C009S', subCode: '' },
    { id: 'lot_2026_419', no: '22', prodDate: '', model: 'GT1-NIM-V1.00', lotNo: '26-003', qty: 200, score: 292, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '900-C007S', subCode: '' },
    { id: 'lot_2026_420', no: '23', prodDate: '', model: 'GT1-ROUT-V1.00', lotNo: '26-003', qty: 200, score: 319, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '900-C008S', subCode: '' },
    { id: 'lot_2026_421', no: '24', prodDate: '', model: 'GT1-DLD-V1.00', lotNo: '26-004', qty: 200, score: 426, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '900-C006S', subCode: '' },
    { id: 'lot_2026_422', no: '25', prodDate: '', model: 'GT1-PUMP-TERMINAL-V1.00', lotNo: '26-005', qty: 200, score: 18, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '900-F019S', subCode: '' },
    { id: 'lot_2026_423', no: '26', prodDate: '', model: 'GT1-BUZSW-V1.00', lotNo: '26-004', qty: 200, score: 24, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '900-E001S', subCode: '' },
    { id: 'lot_2026_424', no: '27', prodDate: '', model: '시각경보기(동기식)', lotNo: '26-004', qty: 6000, score: 29, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '910-A001S', subCode: '' },
    { id: 'lot_2026_425', no: '28', prodDate: '', model: 'AN광전식(S/W X)', lotNo: '26-019', qty: 16800, score: 56, note: '', erpDate: '', mes: '', vendor: '엔타 출고', assyCode: '905-A018S', subCode: '' },
    { id: 'lot_2026_426', no: '29', prodDate: '', model: 'AN정온식(S/W X)', lotNo: '26-014', qty: 12000, score: 40, note: '', erpDate: '', mes: '', vendor: '엔타 출고', assyCode: '905-A017S', subCode: '' },
    { id: 'lot_2026_427', no: '30', prodDate: '', model: '일반감지기 광전식', lotNo: '26-018', qty: 6000, score: 32, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '905-A005S', subCode: '' },
    { id: 'lot_2026_428', no: '31', prodDate: '', model: '일반감지기 차동식', lotNo: '26-018', qty: 12000, score: 25, note: '', erpDate: '', mes: '', vendor: '화은', assyCode: '905-A007S', subCode: '' }
  ];

  const DEFAULT_SMT_INVENTORY_ITEMS = [
    { id: 'inv_2026_01', no: '1', modelName: '일반 차동식(방수형)', assyCode: '905-A008S', baseStock: 9332, irregular: '', plan: {'2026-01':9000,'2026-02':6000,'2026-03':2600,'2026-04':2900,'2026-06':12600,'2026-07':3000,'2026-08':3000,'2026-09':3000,'2026-10':9050,'2026-11':12000,'2027-01':3000}, smtProd: {'2026-01':3000,'2026-02':3000,'2026-03':3000,'2026-04':2400,'2026-05':9600,'2026-06':9000,'2026-07':3000,'2026-09':6000,'2026-10':12000,'2026-11':3000,'2026-12':3000}, ship: {'2026-01':9000,'2026-02':6000,'2026-03':2600,'2026-04':2900,'2026-06':12600,'2026-07':3000,'2026-08':3000,'2026-09':3000,'2026-10':9050,'2026-11':12000} },
    { id: 'inv_2026_02', no: '2', modelName: '일반 정온식(방수형)', assyCode: '905-A010S', baseStock: 6046, irregular: '', plan: {'2026-02':12000,'2026-03':9000,'2026-04':9000,'2026-05':9000,'2026-06':8428,'2026-07':15000,'2026-08':9000,'2026-09':6000,'2026-10':9050,'2026-11':15000,'2026-12':9000,'2027-01':6000}, smtProd: {'2026-01':6000,'2026-02':6000,'2026-03':15000,'2026-04':12000,'2026-05':3000,'2026-06':27000,'2026-09':15000,'2026-10':12000,'2026-11':6000,'2026-12':9000}, ship: {'2026-02':12000,'2026-03':9000,'2026-04':9000,'2026-05':9000,'2026-06':8428,'2026-07':15000,'2026-08':9000,'2026-09':6000,'2026-10':9050,'2026-11':15000} },
    { id: 'inv_2026_03', no: '3', modelName: '일반 차동식', assyCode: '905-A007S', baseStock: 24504, irregular: '', plan: {'2026-01':24000,'2026-02':24000,'2026-03':12000,'2026-04':27000,'2026-05':15000,'2026-06':36000,'2026-07':30000,'2026-08':21000,'2026-09':21000,'2026-10':24100,'2026-11':12000,'2026-12':15000,'2027-01':24000}, smtProd: {'2026-01':25800,'2026-02':10800,'2026-03':29400,'2026-04':15000,'2026-05':15000,'2026-06':48000,'2026-07':30000,'2026-08':12000,'2026-09':24000,'2026-10':9600,'2026-11':12000,'2026-12':18000,'2027-01':12000}, ship: {'2026-01':24000,'2026-02':24000,'2026-03':12000,'2026-04':27000,'2026-05':15000,'2026-06':36000,'2026-07':30000,'2026-08':21000,'2026-09':21000,'2026-10':24100,'2026-11':12000} },
    { id: 'inv_2026_04', no: '4', modelName: '일반 정온식', assyCode: '905-A006S', baseStock: 15656, irregular: '', plan: {'2026-01':12000,'2026-02':9000,'2026-03':6000,'2026-04':3000,'2026-05':9000,'2026-06':6000,'2026-07':9000,'2026-08':6000,'2026-09':6000,'2026-10':6100,'2026-11':9000,'2026-12':3000,'2027-01':6000}, smtProd: {'2026-01':15000,'2026-04':9000,'2026-05':6000,'2026-06':6000,'2026-07':14400,'2026-08':6600,'2026-10':7200,'2026-11':4800,'2026-12':6000}, ship: {'2026-01':12000,'2026-02':9000,'2026-03':6000,'2026-04':3000,'2026-05':9000,'2026-06':6000,'2026-07':9000,'2026-08':6000,'2026-09':6000,'2026-10':6100,'2026-11':9000} },
    { id: 'inv_2026_05', no: '5', modelName: '일반 광전식', assyCode: '905-A005S', baseStock: 27411, irregular: '', plan: {'2026-01':24000,'2026-02':11000,'2026-03':27100,'2026-04':27000,'2026-05':27000,'2026-06':41150,'2026-07':42000,'2026-08':27000,'2026-09':27000,'2026-10':27100,'2026-11':36000,'2026-12':18000,'2027-01':18000}, smtProd: {'2026-01':24000,'2026-02':12000,'2026-03':31800,'2026-04':24000,'2026-05':27000,'2026-06':39600,'2026-07':55800,'2026-08':15000,'2026-09':30000,'2026-10':36600,'2026-11':6000,'2026-12':18000,'2027-01':6000}, ship: {'2026-01':24000,'2026-02':11000,'2026-03':27100,'2026-04':27000,'2026-05':27000,'2026-06':41150,'2026-07':42000,'2026-08':27000,'2026-09':27000,'2026-10':27100,'2026-11':36000} },
    { id: 'inv_2026_06', no: '6', modelName: 'AN정온식(방수형)', assyCode: '905-A019S', baseStock: 9095, irregular: '', plan: {'2026-01':3000,'2026-02':3000,'2026-03':9000,'2026-04':3000,'2026-05':6000,'2026-06':6000,'2026-07':9000,'2026-08':12000,'2026-09':9000,'2026-10':12000,'2026-11':15000,'2026-12':21000,'2027-01':6000}, smtProd: {'2026-01':3000,'2026-02':9000,'2026-04':3000,'2026-05':6000,'2026-06':6000,'2026-07':18000,'2026-08':3000,'2026-09':27000,'2026-10':3000,'2026-11':36000}, ship: {'2026-01':3000,'2026-02':3000,'2026-03':9000,'2026-04':3000,'2026-05':6000,'2026-06':6000,'2026-07':9000,'2026-08':12000,'2026-09':9000,'2026-10':12000,'2026-11':15000} },
    { id: 'inv_2026_07', no: '7', modelName: 'AN정온식(S/W X)', assyCode: '905-A017S', baseStock: 14608, irregular: '', plan: {'2026-01':12000,'2026-02':9000,'2026-03':650,'2026-04':11000,'2026-05':15000,'2026-06':15800,'2026-07':12000,'2026-08':18000,'2026-09':12000,'2026-10':15100,'2026-11':18000,'2026-12':15000,'2027-01':30000}, smtProd: {'2026-01':18000,'2026-04':13200,'2026-05':20400,'2026-06':12600,'2026-07':18000,'2026-08':12000,'2026-09':15000,'2026-10':27600,'2026-11':21000,'2026-12':12000}, ship: {'2026-01':12000,'2026-02':9000,'2026-03':650,'2026-04':11000,'2026-05':15000,'2026-06':15800,'2026-07':12000,'2026-08':18000,'2026-09':12000,'2026-10':15100,'2026-11':18000} },
    { id: 'inv_2026_08', no: '8', modelName: 'AN광전식(S/W X)', assyCode: '905-A018S', baseStock: 17740, irregular: '', plan: {'2026-01':18000,'2026-02':5000,'2026-03':24000,'2026-04':25100,'2026-05':24000,'2026-06':18050,'2026-07':21000,'2026-08':24000,'2026-09':30000,'2026-10':18000,'2026-11':24000,'2026-12':30000,'2027-01':30000}, smtProd: {'2026-01':21600,'2026-02':9000,'2026-03':18000,'2026-04':27000,'2026-05':18600,'2026-06':30000,'2026-07':23400,'2026-08':42000,'2026-10':27696,'2026-11':24000,'2026-12':16800,'2027-01':16800}, ship: {'2026-01':18000,'2026-02':5000,'2026-03':24000,'2026-04':25100,'2026-05':24000,'2026-06':18050,'2026-07':21000,'2026-08':24000,'2026-09':30000,'2026-10':18000,'2026-11':24000} },
    { id: 'inv_2026_09', no: '9', modelName: 'Isolator(Base)', assyCode: '905-A009S', baseStock: 2124, irregular: '', plan: {'2026-05':1420,'2026-06':1800,'2026-07':1000,'2026-08':1500,'2026-10':450,'2026-11':1900,'2027-01':500}, smtProd: {'2026-06':4008,'2026-09':2700}, ship: {'2026-05':1420,'2026-06':1800,'2026-07':1000,'2026-08':1500,'2026-10':450,'2026-11':1900} },
    { id: 'inv_2026_10', no: '10', modelName: '피벽중', assyCode: '906-A023S', baseStock: 1500, irregular: '', plan: {'2026-01':2050,'2026-02':1500,'2026-03':2500,'2026-04':1000,'2026-05':2500,'2026-06':1250,'2026-07':2000,'2026-08':1050,'2026-09':1000,'2026-10':550,'2026-11':1000,'2026-12':2500,'2027-01':500}, smtProd: {'2026-01':2550,'2026-02':1500,'2026-03':1500,'2026-04':3500,'2026-05':200,'2026-06':2050,'2026-07':1000,'2026-08':1550,'2026-09':500,'2026-10':550,'2026-11':1500,'2026-12':1500}, ship: {'2026-01':2050,'2026-03':2500,'2026-04':1000,'2026-05':2500,'2026-06':1250,'2026-07':2000,'2026-08':1050,'2026-09':1000,'2026-10':550,'2026-11':1000} },
    { id: 'inv_2026_11', no: '11', modelName: '피천중-F', assyCode: '906-A040S', baseStock: 760, irregular: '', plan: {'2026-01':2552,'2026-02':1200,'2026-03':3300,'2026-04':2000,'2026-05':2650,'2026-06':2500,'2026-07':2450,'2026-08':2400,'2026-09':1252,'2026-10':2100,'2026-11':2400,'2026-12':3900,'2027-01':2400}, smtProd: {'2026-01':2800,'2026-02':3300,'2026-03':2300,'2026-04':2300,'2026-05':2500,'2026-06':2700,'2026-07':2400,'2026-08':1646,'2026-09':2100,'2026-10':900,'2026-11':3852,'2026-12':2700,'2027-01':1000}, ship: {'2026-01':2552,'2026-02':1200,'2026-03':3300,'2026-04':2000,'2026-05':2650,'2026-06':2500,'2026-07':2450,'2026-08':2400,'2026-09':1252,'2026-10':2100,'2026-11':2400} },
    { id: 'inv_2026_12', no: '12', modelName: '피벽소', assyCode: '906-A026S', baseStock: 500, irregular: '', plan: {'2026-01':1000,'2026-04':300,'2026-05':100,'2026-06':500,'2026-08':150,'2026-09':300,'2026-11':600,'2026-12':300,'2027-01':600}, smtProd: {'2026-01':500,'2026-04':400,'2026-06':500,'2026-07':400,'2026-08':50,'2026-10':600,'2026-11':300,'2026-12':600}, ship: {'2026-01':1000,'2026-04':300,'2026-05':100,'2026-06':500,'2026-08':150,'2026-09':300,'2026-11':600} },
    { id: 'inv_2026_13', no: '13', modelName: '피천소', assyCode: '906-A031S', baseStock: 264, irregular: '', plan: {'2026-02':250,'2026-04':400,'2026-05':100,'2026-07':500,'2026-08':100,'2026-11':400}, smtProd: {'2026-03':500,'2026-06':1000}, ship: {'2026-02':250,'2026-04':400,'2026-05':100,'2026-07':500,'2026-08':100,'2026-11':400} },
    { id: 'inv_2026_14', no: '14', modelName: '복벽소', assyCode: '906-A027S', baseStock: 0, irregular: '', plan: {'2026-01':500,'2026-02':1000,'2026-03':500,'2026-05':100,'2026-06':550,'2026-07':1000,'2026-08':1050,'2026-09':500,'2027-01':500}, smtProd: {'2026-01':1000,'2026-02':500,'2026-03':1000,'2026-04':400,'2026-06':250,'2026-07':2000,'2026-08':50,'2026-12':500}, ship: {'2026-01':500,'2026-02':1000,'2026-03':500,'2026-05':100,'2026-06':550,'2026-07':1000,'2026-08':1050,'2026-09':500} },
    { id: 'inv_2026_15', no: '15', modelName: '계벽소', assyCode: '906-A024S', baseStock: 1000, irregular: '', plan: {'2026-01':1500,'2026-02':2000,'2026-03':2000,'2026-04':3000,'2026-05':2000,'2026-06':2000,'2026-07':3000,'2026-08':2550,'2026-09':1500,'2026-10':500,'2026-11':3500,'2026-12':1500,'2027-01':2500}, smtProd: {'2026-01':2500,'2026-02':2000,'2026-03':2000,'2026-04':4000,'2026-06':4000,'2026-07':2500,'2026-08':2000,'2026-09':1050,'2026-10':500,'2026-11':3500,'2026-12':1500,'2027-01':1000}, ship: {'2026-01':1500,'2026-02':2000,'2026-03':2000,'2026-04':3000,'2026-05':2000,'2026-06':2000,'2026-07':3000,'2026-08':2550,'2026-09':1500,'2026-10':500,'2026-11':3500} },
    { id: 'inv_2026_16', no: '16', modelName: '거벽중', assyCode: '906-A025S', baseStock: 500, irregular: '', plan: {'2026-01':550,'2026-02':1000,'2026-03':1000,'2026-04':500,'2026-05':500,'2026-06':1750,'2026-07':1000,'2026-08':1050,'2026-09':500,'2026-10':1000,'2026-11':1000,'2026-12':1000,'2027-01':1000}, smtProd: {'2026-01':550,'2026-02':1500,'2026-03':500,'2026-04':500,'2026-05':1700,'2026-06':1050,'2026-07':2000,'2026-09':550,'2026-11':2000,'2026-12':1000,'2027-01':1000}, ship: {'2026-01':550,'2026-02':1000,'2026-03':1000,'2026-04':500,'2026-05':500,'2026-06':1750,'2026-07':1000,'2026-08':1050,'2026-09':500,'2026-10':1000,'2026-11':1000} },
    { id: 'inv_2026_17', no: '17', modelName: '음성(벽부중형)-MAIN', assyCode: '906-A038S', baseStock: 1050, irregular: '', plan: {'2026-01':500,'2026-02':1200,'2026-03':1500,'2026-04':1500,'2026-05':2300,'2026-06':1900,'2026-07':1650,'2026-08':1700,'2026-09':1500,'2026-10':1100,'2026-11':1919,'2026-12':1500,'2027-01':2500}, smtProd: {'2026-01':700,'2026-02':1000,'2026-03':2700,'2026-04':1550,'2026-05':1650,'2026-06':1900,'2026-07':1050,'2026-08':2200,'2026-09':2000,'2026-10':700,'2026-11':1400,'2026-12':1500,'2027-01':1500}, ship: {'2026-01':500,'2026-02':1200,'2026-03':1500,'2026-04':1500,'2026-05':2300,'2026-06':1900,'2026-07':1650,'2026-08':1700,'2026-09':1500,'2026-10':1100,'2026-11':1919} },
    { id: 'inv_2026_18', no: '18', modelName: '음성(벽부중형)-LED', assyCode: '906-G017S', baseStock: 6408, irregular: '', plan: {'2026-01':500,'2026-02':1200,'2026-03':1500,'2026-04':1500,'2026-05':2300,'2026-06':1900,'2026-07':1600,'2026-08':1700,'2026-09':1500,'2026-10':1100,'2026-11':1919,'2026-12':1500,'2027-01':2000}, smtProd: {'2026-04':4800,'2026-07':6816,'2026-12':4800}, ship: {'2026-01':500,'2026-02':1200,'2026-03':1500,'2026-04':1500,'2026-05':2300,'2026-06':1900,'2026-07':1600,'2026-08':1700,'2026-09':1500,'2026-10':1100,'2026-11':1919} },
    { id: 'inv_2026_19', no: '19', modelName: '와이드 유도등(음성점멸)', assyCode: '906-A030S', baseStock: 848, irregular: '', plan: {'2026-01':200,'2026-02':300,'2026-05':150,'2026-06':400,'2026-08':600,'2026-10':300,'2026-11':300}, smtProd: {'2026-05':1000,'2026-10':1000}, ship: {'2026-01':200,'2026-02':300,'2026-05':150,'2026-06':400,'2026-08':600,'2026-10':300,'2026-11':300} },
    { id: 'inv_2026_20', no: '20', modelName: '와이드 유도등(Main)', assyCode: '906-A022S', baseStock: 398, irregular: '', plan: {'2026-01':400,'2026-02':600,'2026-04':100,'2026-05':100,'2026-06':450,'2026-08':600,'2026-09':200,'2026-10':300,'2026-11':300}, smtProd: {'2026-01':1000,'2026-06':1000,'2026-08':1000}, ship: {'2026-01':400,'2026-02':600,'2026-04':100,'2026-05':100,'2026-06':450,'2026-09':200,'2026-10':300,'2026-11':300} },
    { id: 'inv_2026_21', no: '21', modelName: '와이드 유도등(LED)', assyCode: '906-G016S', baseStock: 1856, irregular: '', plan: {'2026-01':400,'2026-02':600,'2026-04':100,'2026-05':100,'2026-06':400,'2026-08':600,'2026-09':200,'2026-10':300,'2026-11':300}, smtProd: {'2026-07':1600}, ship: {'2026-01':400,'2026-02':600,'2026-04':100,'2026-05':100,'2026-06':400,'2026-08':600,'2026-09':200,'2026-10':300,'2026-11':300} },
    { id: 'inv_2026_22', no: '22', modelName: '중계기 2회로-V5', assyCode: '903-A014S', baseStock: 6546, irregular: '', plan: {'2026-01':5000,'2026-02':2500,'2026-03':4000,'2026-04':5150,'2026-05':2000,'2026-06':6350,'2026-07':2000,'2026-08':5000,'2026-09':3000,'2026-10':3000,'2026-11':3000,'2026-12':4000,'2027-01':5000}, smtProd: {'2026-01':4000,'2026-02':1200,'2026-03':5000,'2026-04':2000,'2026-05':4000,'2026-06':5400,'2026-07':6000,'2026-08':3000,'2026-09':4000,'2026-11':3000,'2026-12':3000,'2027-01':3000}, ship: {'2026-01':5000,'2026-02':2500,'2026-03':4000,'2026-04':5150,'2026-05':2000,'2026-06':6350,'2026-07':2000,'2026-08':5000,'2026-09':3000,'2026-10':3000,'2026-11':3000} },
    { id: 'inv_2026_23', no: '23', modelName: '중계기 4회로-V5', assyCode: '903-A015S', baseStock: 8207, irregular: '', plan: {'2026-01':6000,'2026-02':5500,'2026-03':13000,'2026-04':13400,'2026-05':7000,'2026-06':10200,'2026-07':8000,'2026-08':9000,'2026-09':8000,'2026-10':5000,'2026-11':9000,'2026-12':11000,'2027-01':10000}, smtProd: {'2026-01':8000,'2026-02':5600,'2026-03':16200,'2026-04':8000,'2026-05':7000,'2026-06':10400,'2026-07':11000,'2026-08':10000,'2026-09':6000,'2026-10':4000,'2026-11':10000,'2026-12':8000,'2027-01':3000}, ship: {'2026-01':6000,'2026-02':5500,'2026-03':13000,'2026-04':13400,'2026-05':7000,'2026-06':10200,'2026-07':8000,'2026-08':9000,'2026-09':8000,'2026-11':9000} },
    { id: 'inv_2026_24', no: '24', modelName: '시각경보기(동기식)', assyCode: '910-A001S', baseStock: 6902, irregular: '', plan: {'2026-01':1000,'2026-02':500,'2026-03':2000,'2026-04':2120,'2026-05':2500,'2026-06':4000,'2026-07':3500,'2026-08':2500,'2026-09':1500,'2026-10':360,'2026-11':2500,'2026-12':2000}, smtProd: {'2026-04':6000,'2026-06':6000,'2026-08':6000}, ship: {'2026-01':1000,'2026-02':500,'2026-03':2000,'2026-04':2120,'2026-05':2500,'2026-06':4000,'2026-07':3500,'2026-08':2500,'2026-09':1500,'2026-10':360,'2026-11':2500} },
    { id: 'inv_2026_25', no: '25', modelName: '중계반(GT1)-MAIN', assyCode: '902-A007S', baseStock: 647, irregular: '', plan: {'2026-01':100,'2026-02':50,'2026-03':100,'2026-04':50,'2026-05':150,'2026-06':250,'2026-07':200,'2026-08':230,'2026-09':50,'2026-10':250,'2026-11':300,'2026-12':350,'2027-01':400}, smtProd: {'2026-06':499,'2026-07':501,'2026-10':500,'2026-12':500}, ship: {'2026-02':50,'2026-03':100,'2026-04':50,'2026-05':150,'2026-06':250,'2026-07':200,'2026-08':230,'2026-09':50,'2026-10':250,'2026-11':300} },
    { id: 'inv_2026_26', no: '26', modelName: '중계반(GT1)-FRONT', assyCode: '902-E006S', baseStock: 665, irregular: '', plan: {'2026-01':100,'2026-02':50,'2026-03':100,'2026-04':50,'2026-05':150,'2026-06':250,'2026-07':200,'2026-08':230,'2026-09':50,'2026-10':250,'2026-11':300,'2026-12':350,'2027-01':400}, smtProd: {'2026-05':500,'2026-07':500,'2026-10':500,'2026-12':500}, ship: {'2026-02':50,'2026-03':100,'2026-04':50,'2026-05':150,'2026-06':250,'2026-07':200,'2026-08':230,'2026-09':50,'2026-10':250,'2026-11':300} },
    { id: 'inv_2026_27', no: '27', modelName: '소방전원(20A)', assyCode: '904-A006S', baseStock: 997, irregular: '', plan: {'2026-01':500,'2026-02':400,'2026-04':120,'2026-05':350,'2026-06':100,'2026-07':200,'2026-08':200,'2026-09':550,'2026-10':200,'2026-11':250,'2026-12':150,'2027-01':300}, smtProd: {'2026-02':1000,'2026-08':1000,'2026-11':1500}, ship: {'2026-01':500,'2026-02':400,'2026-04':120,'2026-05':350,'2026-06':100,'2026-07':200,'2026-08':200,'2026-09':550,'2026-10':200,'2026-11':250} },
    { id: 'inv_2026_28', no: '28', modelName: '소방전원(5A)', assyCode: '904-A007S', baseStock: 142, irregular: '', plan: {'2026-01':100,'2026-02':40,'2026-03':150,'2026-04':50,'2026-05':50,'2026-07':50}, smtProd: {'2026-02':300}, ship: {'2026-01':100,'2026-02':40,'2026-03':150,'2026-04':50,'2026-05':50,'2026-07':50} },
    { id: 'inv_2026_29', no: '29', modelName: '무선경보표시기(F)', assyCode: '900-E002S', baseStock: 75, irregular: '', plan: {'2026-04':20,'2026-05':30,'2026-08':25,'2026-12':50}, smtProd: {'2026-11':200}, ship: {'2026-04':20,'2026-05':30,'2026-08':25} },
    { id: 'inv_2026_30', no: '30', modelName: '비상경보장치', assyCode: '915-A001S', baseStock: 200, irregular: '', plan: {'2026-01':200,'2026-02':300,'2026-07':100,'2026-08':100,'2026-09':150,'2026-11':118,'2026-12':100,'2027-01':100}, smtProd: {'2026-01':1000}, ship: {'2026-01':200,'2026-02':300,'2026-07':100,'2026-08':100,'2026-09':150,'2026-11':118} }
  ];

  const INV_MONTH_KEYS = [
    '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06',
    '2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'
  ];

  let activeSubView = loadActiveSubView();
  let lotData = null;
  let invData = null;
  let lotShowAllDates = false;
  let lotVendorFilter = 'all';
  let invAutoSyncLot = true;
  let invShowPlanForecast = true;
  let eventsBound = false;
  let _lotSaveTimer = null;
  let _invSaveTimer = null;
  let _lotSaveInFlight = false;
  let _invSaveInFlight = false;
  let _lotLoadedFromDb = false;
  let _invLoadedFromDb = false;

  function loadActiveSubView() {
    try {
      const v = localStorage.getItem(SMT_SUBVIEW_STORAGE_KEY);
      if (v === 'plan' || v === 'lot' || v === 'inventory') return v;
    } catch (e) { /* ignore */ }
    return 'plan';
  }

  function saveActiveSubView(v) {
    try { localStorage.setItem(SMT_SUBVIEW_STORAGE_KEY, v); } catch (e) { /* ignore */ }
  }

  function escHtml(v) {
    if (typeof escapeHtmlPlan === 'function') return escapeHtmlPlan(v);
    return String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toNum(v) {
    if (v === null || v === undefined || v === '') return 0;
    const n = Number(String(v).replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : 0;
  }

  function fmtNum(v) {
    const n = toNum(v);
    return n === 0 && (v === '' || v === null || v === undefined) ? '' : Math.round(n).toLocaleString();
  }

  function getSmtModelByCode(code) {
    const c = String(code || '').trim();
    if (!c) return null;
    const models = (window.SmtPlanModule && typeof window.SmtPlanModule.getModels === 'function')
      ? window.SmtPlanModule.getModels()
      : [];
    return models.find(m => m && String(m.code || '').trim() === c) || null;
  }

  const DEFAULT_LOT_VENDORS = ['화은', '엔타 출고', '내작'];

  function getLotVendors() {
    loadLocalLotData();
    const base = Array.isArray(lotData.vendors) && lotData.vendors.length > 0
      ? lotData.vendors
      : DEFAULT_LOT_VENDORS;
    const set = new Set(base.map(v => String(v || '').trim()).filter(Boolean));
    (lotData.items || []).forEach(it => {
      const v = String(it.vendor || '').trim();
      if (v) set.add(v);
    });
    return Array.from(set);
  }

  function loadLocalLotData() {
    if (lotData) return lotData;
    try {
      const raw = localStorage.getItem(SMT_LOT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) {
          const needMigrate = parsed.seedVersion !== SMT_LOT_SEED_VERSION && !parsed.items.some(x => x && x.settlementAfter);
          if (needMigrate) applyDefaultSettlementMarks(parsed.items);
          lotData = {
            items: parsed.items,
            vendors: Array.isArray(parsed.vendors) ? parsed.vendors : DEFAULT_LOT_VENDORS.slice(),
            seedVersion: SMT_LOT_SEED_VERSION
          };
          if (needMigrate) saveLocalLotData();
          return lotData;
        }
      }
    } catch (e) { /* ignore */ }
    const initItems = DEFAULT_SMT_LOT_ITEMS.map(x => ({ ...x }));
    applyDefaultSettlementMarks(initItems);
    lotData = {
      items: initItems,
      vendors: DEFAULT_LOT_VENDORS.slice(),
      seedVersion: SMT_LOT_SEED_VERSION
    };
    saveLocalLotData();
    return lotData;
  }

  function saveLocalLotData() {
    if (!lotData) return;
    try { localStorage.setItem(SMT_LOT_STORAGE_KEY, JSON.stringify(lotData)); } catch (e) { /* ignore */ }
  }

  function loadLocalInvData() {
    if (invData) return invData;
    try {
      const raw = localStorage.getItem(SMT_INV_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.items)) {
          invData = {
            items: parsed.items,
            seedVersion: parsed.seedVersion || SMT_INV_SEED_VERSION
          };
          return invData;
        }
      }
    } catch (e) { /* ignore */ }
    invData = {
      items: DEFAULT_SMT_INVENTORY_ITEMS.map(x => ({
        ...x,
        plan: { ...(x.plan || {}) },
        smtProd: { ...(x.smtProd || {}) },
        ship: { ...(x.ship || {}) }
      })),
      seedVersion: SMT_INV_SEED_VERSION
    };
    saveLocalInvData();
    return invData;
  }

  function saveLocalInvData() {
    if (!invData) return;
    try { localStorage.setItem(SMT_INV_STORAGE_KEY, JSON.stringify(invData)); } catch (e) { /* ignore */ }
  }

  function updateAutoSaveChip(status) {
    const btn = document.getElementById('btn-smt-save');
    if (!btn) return;
    const textEl = btn.querySelector('.auto-save-text');
    if (!textEl) return;
    if (status === 'saving') textEl.textContent = '저장 중...';
    else if (status === 'error') textEl.textContent = '저장 실패';
    else textEl.textContent = '자동저장';
  }

  async function loadLotFromDb(force) {
    loadLocalLotData();
    if (_lotLoadedFromDb && !force) return lotData;
    if (typeof db === 'undefined' || !db) return lotData;
    try {
      const snap = await db.collection('pms_data').doc('smt_lot_v1').get();
      if (snap.exists) {
        const d = snap.data() || {};
        if (Array.isArray(d.items) && d.items.length > 0) {
          const needMigrate = d.seedVersion !== SMT_LOT_SEED_VERSION && !d.items.some(x => x && x.settlementAfter);
          if (needMigrate) applyDefaultSettlementMarks(d.items);
          lotData = {
            items: d.items,
            vendors: Array.isArray(d.vendors) && d.vendors.length > 0 ? d.vendors : (lotData.vendors || DEFAULT_LOT_VENDORS.slice()),
            seedVersion: SMT_LOT_SEED_VERSION
          };
          saveLocalLotData();
        }
      } else {
        await saveLotToDb(true);
      }
      _lotLoadedFromDb = true;
    } catch (e) {
      console.warn('LOT관리 DB 로드 오류:', e);
    }
    return lotData;
  }

  async function saveLotToDb(silent) {
    loadLocalLotData();
    saveLocalLotData();
    if (typeof db === 'undefined' || !db) return;
    if (typeof isDbWriteAllowed === 'function' && !isDbWriteAllowed()) return;
    _lotSaveInFlight = true;
    if (!silent) updateAutoSaveChip('saving');
    try {
      await db.collection('pms_data').doc('smt_lot_v1').set({
        items: lotData.items,
        vendors: Array.isArray(lotData.vendors) ? lotData.vendors : getLotVendors(),
        seedVersion: lotData.seedVersion || SMT_LOT_SEED_VERSION,
        updatedAt: new Date().toISOString()
      });
      if (!silent) updateAutoSaveChip('saved');
    } catch (e) {
      console.warn('LOT관리 DB 저장 오류:', e);
      if (!silent) updateAutoSaveChip('error');
    } finally {
      _lotSaveInFlight = false;
    }
  }

  function scheduleSaveLot() {
    saveLocalLotData();
    updateAutoSaveChip('saving');
    if (_lotSaveTimer) clearTimeout(_lotSaveTimer);
    _lotSaveTimer = setTimeout(() => { saveLotToDb(false); }, 700);
  }

  async function loadInvFromDb(force) {
    loadLocalInvData();
    if (_invLoadedFromDb && !force) return invData;
    if (typeof db === 'undefined' || !db) return invData;
    try {
      const snap = await db.collection('pms_data').doc('smt_inventory_v1').get();
      if (snap.exists) {
        const d = snap.data() || {};
        if (Array.isArray(d.items) && d.items.length > 0) {
          invData = { items: d.items, seedVersion: d.seedVersion || SMT_INV_SEED_VERSION };
          saveLocalInvData();
        }
      } else {
        await saveInvToDb(true);
      }
      _invLoadedFromDb = true;
    } catch (e) {
      console.warn('재고현황 DB 로드 오류:', e);
    }
    return invData;
  }

  async function saveInvToDb(silent) {
    loadLocalInvData();
    saveLocalInvData();
    if (typeof db === 'undefined' || !db) return;
    if (typeof isDbWriteAllowed === 'function' && !isDbWriteAllowed()) return;
    _invSaveInFlight = true;
    if (!silent) updateAutoSaveChip('saving');
    try {
      await db.collection('pms_data').doc('smt_inventory_v1').set({
        items: invData.items,
        seedVersion: invData.seedVersion || SMT_INV_SEED_VERSION,
        updatedAt: new Date().toISOString()
      });
      if (!silent) updateAutoSaveChip('saved');
    } catch (e) {
      console.warn('재고현황 DB 저장 오류:', e);
      if (!silent) updateAutoSaveChip('error');
    } finally {
      _invSaveInFlight = false;
    }
  }

  function scheduleSaveInv() {
    saveLocalInvData();
    updateAutoSaveChip('saving');
    if (_invSaveTimer) clearTimeout(_invSaveTimer);
    _invSaveTimer = setTimeout(() => { saveInvToDb(false); }, 700);
  }

  function parseProdDateRange(item) {
    if (!item) return { start: '', end: '' };
    const sDirect = String(item.prodStart || '').trim();
    const eDirect = String(item.prodEnd || '').trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(sDirect)) {
      return { start: sDirect, end: /^\d{4}-\d{2}-\d{2}$/.test(eDirect) ? eDirect : sDirect };
    }
    const raw = String(item.prodDate || '').trim();
    if (!raw) return { start: '', end: '' };
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { start: raw, end: raw };
    const isoRange = raw.match(/^(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})$/);
    if (isoRange) return { start: isoRange[1], end: isoRange[2] };

    const lotNo = String(item.lotNo || '').trim();
    const erp = String(item.erpDate || '').trim();
    const baseYear = /^\d{4}-/.test(erp) ? Number(erp.slice(0, 4)) : (lotNo.startsWith('27-') ? 2027 : 2026);
    const pad2 = n => String(n).padStart(2, '0');

    // M/D~M2/D2 (e.g. 3/25~4/1)
    const mdmd = raw.match(/^(\d{1,2})\/(\d{1,2})\s*~\s*(\d{1,2})\/(\d{1,2})$/);
    if (mdmd) {
      const m1 = Number(mdmd[1]);
      const d1 = Number(mdmd[2]);
      const m2 = Number(mdmd[3]);
      const d2 = Number(mdmd[4]);
      const y2 = m2 < m1 ? baseYear + 1 : baseYear;
      return {
        start: `${baseYear}-${pad2(m1)}-${pad2(d1)}`,
        end: `${y2}-${pad2(m2)}-${pad2(d2)}`
      };
    }

    // M/D~D2 (e.g. 1/6~7, 1/13~14)
    const mdd = raw.match(/^(\d{1,2})\/(\d{1,2})\s*~\s*(\d{1,2})$/);
    if (mdd) {
      const m1 = Number(mdd[1]);
      const d1 = Number(mdd[2]);
      const d2 = Number(mdd[3]);
      let m2 = m1;
      let y2 = baseYear;
      if (d2 < d1) {
        m2 = m1 + 1;
        if (m2 > 12) { m2 = 1; y2 += 1; }
      }
      return {
        start: `${baseYear}-${pad2(m1)}-${pad2(d1)}`,
        end: `${y2}-${pad2(m2)}-${pad2(d2)}`
      };
    }

    // M/D
    const md = raw.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (md) {
      const s = `${baseYear}-${pad2(Number(md[1]))}-${pad2(Number(md[2]))}`;
      return { start: s, end: s };
    }
    return { start: '', end: '' };
  }

  function extractLotYm(item) {
    if (!item) return '';
    const erp = String(item.erpDate || '').trim();
    if (/^\d{4}-\d{2}/.test(erp)) return erp.slice(0, 7);
    const range = parseProdDateRange(item);
    if (range.start && /^\d{4}-\d{2}/.test(range.start)) return range.start.slice(0, 7);
    return '';
  }

  function syncToolbarForSubView() {
    const tabsWrap = document.getElementById('smt-subview-tabs');
    if (tabsWrap) {
      tabsWrap.querySelectorAll('[data-smt-view]').forEach(btn => {
        btn.classList.toggle('is-active', btn.dataset.smtView === activeSubView);
      });
    }
    const yearSel = document.getElementById('smt-year-select');
    const monthSel = document.getElementById('smt-month-select');
    const addModelBtn = document.getElementById('btn-smt-add-model');
    const plannedOnlyBtn = document.getElementById('btn-smt-planned-only');
    const addLotBtn = document.getElementById('btn-smt-add-lot');
    const addInvBtn = document.getElementById('btn-smt-add-inv');
    const vendorSel = document.getElementById('smt-lot-vendor-filter');

    const getCustomSelectWrap = (sel) => {
      if (!sel) return null;
      const next = sel.nextElementSibling;
      return (next && next.classList && next.classList.contains('ui-custom-select-wrap')) ? next : null;
    };
    const yearWrap = getCustomSelectWrap(yearSel);
    const monthWrap = getCustomSelectWrap(monthSel);
    const vendorWrap = getCustomSelectWrap(vendorSel);
    const showYear = (activeSubView === 'plan' || activeSubView === 'lot' || activeSubView === 'inventory');
    const showMonth = (activeSubView === 'plan' || activeSubView === 'lot');
    if (yearWrap) {
      yearSel.style.display = 'none';
      yearWrap.style.display = showYear ? '' : 'none';
    } else if (yearSel) {
      yearSel.style.display = showYear ? '' : 'none';
    }
    if (monthWrap) {
      monthSel.style.display = 'none';
      monthWrap.style.display = showMonth ? '' : 'none';
    } else if (monthSel) {
      monthSel.style.display = showMonth ? '' : 'none';
    }
    if (vendorWrap) {
      vendorSel.style.display = 'none';
      vendorWrap.style.display = activeSubView === 'lot' ? '' : 'none';
    } else if (vendorSel) {
      vendorSel.style.display = activeSubView === 'lot' ? '' : 'none';
    }
    if (plannedOnlyBtn) plannedOnlyBtn.style.display = activeSubView === 'plan' ? '' : 'none';
    if (addModelBtn) addModelBtn.style.display = activeSubView === 'plan' ? '' : 'none';
    if (addLotBtn) addLotBtn.style.display = activeSubView === 'lot' ? '' : 'none';
    if (addInvBtn) addInvBtn.style.display = activeSubView === 'inventory' ? '' : 'none';
  }

  function getSearchQuery() {
    const inp = document.getElementById('smt-search-input');
    return inp ? String(inp.value || '').trim().toLowerCase() : '';
  }

  function renderLotSubView(wrap) {
    loadLocalLotData();
    const q = getSearchQuery();
    const items = lotData.items || [];

    // 1. 모델별(ASSY CODE 우선, 없으면 Model명) 누적 수량 및 점수 누계 계산 + 정산(마감) 구간 합계
    const modelRunningQty = new Map();
    const modelRunningScore = new Map();
    let periodQty = 0;
    let periodScore = 0;
    let periodCount = 0;
    const enriched = items.map((it, idx) => {
      const qty = toNum(it.qty);
      const linked = getSmtModelByCode(it.assyCode);
      const unitScore = toNum(it.score) || (linked ? toNum(linked.score) : 0);
      const rowScore = qty * unitScore;
      const key = String(it.assyCode || '').trim() || String(it.model || '').trim() || `row_${idx}`;
      const cumQty = (modelRunningQty.get(key) || 0) + qty;
      const cumScore = (modelRunningScore.get(key) || 0) + rowScore;
      modelRunningQty.set(key, cumQty);
      modelRunningScore.set(key, cumScore);
      periodQty += qty;
      periodScore += rowScore;
      periodCount += 1;
      const displayNo = periodCount;
      let settlementSummary = null;
      if (it.settlementAfter) {
        settlementSummary = { qty: periodQty, score: periodScore, count: periodCount };
        periodQty = 0;
        periodScore = 0;
        periodCount = 0;
      }
      const dr = parseProdDateRange(it);
      const startYm = (dr.start && /^\d{4}-\d{2}/.test(dr.start)) ? dr.start.slice(0, 7) : '';
      return { it, idx, qty, unitScore, rowScore, cumQty, cumScore, startYm, displayNo, settlementSummary };
    });

    // 2. 필터 적용 (상단 연도/월 드롭다운의 시작일 기준)
    const ySel = document.getElementById('smt-year-select');
    const mSel = document.getElementById('smt-month-select');
    const targetYear = ySel && ySel.value ? String(ySel.value) : String(new Date().getFullYear());
    const rawMonthVal = mSel ? String(mSel.value || '') : '';
    const isAllMonths = rawMonthVal === 'all';
    const targetMonth = (!isAllMonths && rawMonthVal) ? rawMonthVal.padStart(2, '0') : String(new Date().getMonth() + 1).padStart(2, '0');
    const targetYm = `${targetYear}-${targetMonth}`;

    const filtered = enriched.filter(({ it, startYm, displayNo }) => {
      if (!lotShowAllDates) {
        if (isAllMonths) {
          if (startYm && !startYm.startsWith(`${targetYear}-`)) return false;
        } else {
          if (startYm !== targetYm) return false;
        }
      }
      if (lotVendorFilter !== 'all' && String(it.vendor || '').trim() !== lotVendorFilter) {
        return false;
      }
      if (q) {
        const hay = `${displayNo} ${it.no} ${it.prodDate} ${it.model} ${it.assyCode} ${it.lotNo} ${it.note} ${it.vendor} ${it.erpDate}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    // 3. KPI 집계
    let totalQty = 0;
    let totalScoreSum = 0;
    const vendorMap = new Map();
    filtered.forEach(({ qty, rowScore, it }) => {
      totalQty += qty;
      totalScoreSum += rowScore;
      const v = String(it.vendor || '미지정').trim() || '미지정';
      vendorMap.set(v, (vendorMap.get(v) || 0) + qty);
    });

    const vendors = getLotVendors();
    const topVendorSel = document.getElementById('smt-lot-vendor-filter');
    if (topVendorSel) {
      const nextHtml = `<option value="all">전체 협력사</option>` +
        vendors.map(v => `<option value="${escHtml(v)}" ${lotVendorFilter === v ? 'selected' : ''}>${escHtml(v)}</option>`).join('');
      if (topVendorSel.dataset.vendorsSig !== vendors.join('|')) {
        topVendorSel.innerHTML = nextHtml;
        topVendorSel.dataset.vendorsSig = vendors.join('|');
      }
      topVendorSel.value = lotVendorFilter;
    }

    const kpiHtml = `
      <div class="smt-sub-toolbar-bar">
        <div class="smt-sub-kpi-pills">
          <span class="smt-kpi-pill">표시 <strong>${filtered.length.toLocaleString()}</strong>건</span>
          <span class="smt-kpi-pill is-blue">생산수량 합계 <strong>${totalQty.toLocaleString()}</strong> EA</span>
          <span class="smt-kpi-pill is-purple">점수 합계 <strong>${totalScoreSum.toLocaleString()}</strong> pts</span>
          ${Array.from(vendorMap.entries()).slice(0, 3).map(([v, qv]) =>
            `<span class="smt-kpi-pill">${escHtml(v)} <strong>${qv.toLocaleString()}</strong></span>`
          ).join('')}
        </div>
      </div>
    `;

    const rowsHtml = filtered.map(({ it, idx, unitScore, cumQty, cumScore, displayNo, settlementSummary }) => {
      const dr = parseProdDateRange(it);
      const isRange = !!(dr.start && dr.end && dr.start !== dr.end);
      const curVendor = String(it.vendor || '').trim();
      const vendorOptsHtml = [
        `<option value="">선택</option>`,
        ...vendors.map(v => `<option value="${escHtml(v)}" ${curVendor === v ? 'selected' : ''}>${escHtml(v)}</option>`),
        `<option value="__edit_vendors__">✎ 협력사 수정/추가...</option>`
      ].join('');
      const mainRow = `
      <tr data-lot-idx="${idx}">
        <td class="smt-lot-c-no">${displayNo}</td>
        <td class="smt-lot-date-td">
          <div class="smt-lot-date-range ${isRange ? 'is-range' : ''}" title="${isRange ? `기간: ${dr.start} ~ ${dr.end}` : (dr.start || '')}">
            <input type="date" class="smt-cell-inp smt-lot-inp smt-lot-date-inp" data-lot-field="prodStart" value="${escHtml(dr.start)}">
            <span class="smt-lot-date-tilde">~</span>
            <input type="date" class="smt-cell-inp smt-lot-inp smt-lot-date-inp" data-lot-field="prodEnd" value="${escHtml(dr.end)}">
          </div>
        </td>
        <td><input type="text" class="smt-cell-inp smt-lot-inp text-left" data-lot-field="model" value="${escHtml(it.model)}" placeholder="Model 명"></td>
        <td><input type="text" class="smt-cell-inp smt-lot-inp" data-lot-field="assyCode" value="${escHtml(it.assyCode)}" placeholder="ASSY CODE" autocomplete="off"></td>
        <td><input type="text" class="smt-cell-inp smt-lot-inp" data-lot-field="lotNo" value="${escHtml(it.lotNo)}" placeholder="26-001"></td>
        <td><input type="text" class="smt-cell-inp smt-lot-inp text-right font-bold" data-lot-field="qty" value="${fmtNum(it.qty)}" placeholder="0"></td>
        <td class="smt-lot-ro text-right">${cumQty.toLocaleString()}</td>
        <td><input type="text" class="smt-cell-inp smt-lot-inp text-right" data-lot-field="score" value="${unitScore || ''}" placeholder="0"></td>
        <td class="smt-lot-ro text-right font-bold">${cumScore.toLocaleString()}</td>
        <td><input type="text" class="smt-cell-inp smt-lot-inp text-left" data-lot-field="note" value="${escHtml(it.note)}" placeholder="비고"></td>
        <td><input type="date" class="smt-cell-inp smt-lot-inp smt-lot-erp-date-inp" data-lot-field="erpDate" value="${/^\d{4}-\d{2}-\d{2}$/.test(String(it.erpDate || '').trim()) ? escHtml(String(it.erpDate).trim()) : ''}"></td>
        <td><select class="smt-cell-inp smt-lot-inp smt-lot-vendor-select" data-lot-field="vendor">${vendorOptsHtml}</select></td>
        <td class="text-center"><button type="button" class="smt-row-del-btn" data-lot-del="${idx}" title="삭제">&times;</button></td>
      </tr>
    `;
      if (!settlementSummary) return mainRow;
      return mainRow + `
      <tr class="smt-lot-settlement-row" data-lot-settlement-idx="${idx}">
        <td class="smt-lot-c-no">마감</td>
        <td colspan="4" class="text-left" style="padding-left:10px;">
          <span class="smt-lot-settlement-badge">정산(마감)</span>
          <span class="smt-lot-settlement-meta">구간 ${settlementSummary.count.toLocaleString()}건 합계 (No.${displayNo} 기준)</span>
        </td>
        <td class="text-right font-bold">${settlementSummary.qty.toLocaleString()}</td>
        <td></td>
        <td></td>
        <td class="text-right font-bold smt-lot-settlement-score">${settlementSummary.score.toLocaleString()}</td>
        <td colspan="3"></td>
        <td class="text-center"><button type="button" class="smt-row-del-btn" data-lot-settlement-del="${idx}" title="정산(마감) 해제">&times;</button></td>
      </tr>
    `;
    }).join('');

    wrap.innerHTML = `
      ${kpiHtml}
      <div class="smt-sub-table-scroll">
        <table class="smt-sub-table smt-lot-table">
          <thead>
            <tr>
              <th style="width:46px;">No</th>
              <th style="width:194px;">생산 일자 (시작 ~ 종료)</th>
              <th style="min-width:170px;">Model 명</th>
              <th style="width:98px;">ASSY CODE</th>
              <th style="width:78px;">LOT No.</th>
              <th style="width:86px;">생산 수량</th>
              <th style="width:88px;">누계</th>
              <th style="width:68px;">삽입점수</th>
              <th style="width:98px;">점수누계</th>
              <th style="min-width:120px;">비고</th>
              <th style="width:116px;">ERP 등록</th>
              <th style="width:108px;">협력사</th>
              <th style="width:42px;">삭제</th>
            </tr>
          </thead>
          <tbody>${rowsHtml || '<tr><td colspan="13" class="text-center" style="padding:24px;color:var(--text-muted);">표시할 LOT 데이터가 없습니다.</td></tr>'}</tbody>
        </table>
      </div>
    `;
  }

  function buildLotMonthlySumMap() {
    loadLocalLotData();
    const map = new Map(); // key: `${assyCode}::${ym}` -> sumQty
    (lotData.items || []).forEach(it => {
      const code = String(it.assyCode || '').trim();
      const ym = extractLotYm(it);
      if (!code || !ym) return;
      const k = `${code}::${ym}`;
      map.set(k, (map.get(k) || 0) + toNum(it.qty));
    });
    return map;
  }

  function computeYearInventoryStats(it, yearNum, lotSumMap, nextPlanMap) {
    const code = String(it.assyCode || '').trim();
    const baseStock = yearNum <= 2026
      ? toNum(it.baseStock)
      : computeYearInventoryStats(it, yearNum - 1, lotSumMap, nextPlanMap).endStock;

    let prodTtl = 0;
    let shipTtl = 0;
    const prodValues = {};
    for (let m = 1; m <= 12; m++) {
      const ym = `${yearNum}-${String(m).padStart(2, '0')}`;
      let pVal = toNum((it.smtProd || {})[ym]);
      if (invAutoSyncLot && code && lotSumMap) {
        const lotSum = lotSumMap.get(`${code}::${ym}`);
        if (lotSum !== undefined) pVal = lotSum;
      }
      prodValues[ym] = pVal;
      prodTtl += pVal;
      shipTtl += toNum((it.ship || {})[ym]);
    }
    const endStock = baseStock + prodTtl - shipTtl;
    const nextJanYm = `${yearNum + 1}-01`;
    const nextJanPlan = (invShowPlanForecast && code && nextPlanMap)
      ? (nextPlanMap.get(`${code}::${nextJanYm}`) || 0)
      : toNum((it.plan || {})[nextJanYm]);
    const diffStock = endStock - nextJanPlan;
    return { baseStock, prodValues, prodTtl, shipTtl, endStock, diffStock };
  }

  function buildPlanForecastMapForYear(yearNum) {
    const map = new Map(); // `${assyCode}::${ym}` -> sumQty
    try {
      const bridge = window.DashBridge || null;
      const st = (typeof state !== 'undefined' && state) ? state : (bridge && bridge.getState ? bridge.getState() : null);
      const pd = st ? st.planData : null;
      if (!pd) return map;

      const yrStr = String(yearNum);
      const rowsMap = String(pd.year) === yrStr
        ? (pd.rowsByCode || {})
        : ((pd.rowsByYear && pd.rowsByYear[yrStr]) || {});
      const genWeeks = (typeof generateYearWeeks === 'function')
        ? generateYearWeeks
        : (bridge && typeof bridge.generateYearWeeks === 'function' ? bridge.generateYearWeeks : null);
      const weeks = (String(pd.year) === yrStr && Array.isArray(pd.weeks) && pd.weeks.length > 0)
        ? pd.weeks
        : (genWeeks ? genWeeks(yrStr) : []);
      if (!weeks.length) return map;

      const monthWeekIds = new Map(); // monthNum(1..12) -> Set<weekId>
      weeks.forEach(w => {
        const m = Number(w && w.month);
        if (!m || m < 1 || m > 12) return;
        if (!monthWeekIds.has(m)) monthWeekIds.set(m, new Set());
        monthWeekIds.get(m).add(w.id);
      });

      const smtModels = (window.SmtPlanModule && typeof window.SmtPlanModule.getModels === 'function')
        ? window.SmtPlanModule.getModels()
        : [];
      const assyToProdCodes = new Map();
      smtModels.forEach(m => {
        const assy = String(m && m.code || '').trim();
        const pcRaw = String(m && m.productCode || '').trim();
        if (!assy || !pcRaw) return;
        const codes = pcRaw.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
        if (!codes.length) return;
        if (!assyToProdCodes.has(assy)) assyToProdCodes.set(assy, new Set());
        const set = assyToProdCodes.get(assy);
        codes.forEach(c => set.add(c));
      });

      const parseProd = (typeof parsePlanNum === 'function')
        ? parsePlanNum
        : (bridge && typeof bridge.parsePlanNum === 'function' ? bridge.parsePlanNum : (v) => toNum(v));

      assyToProdCodes.forEach((prodCodeSet, assy) => {
        for (let m = 1; m <= 12; m++) {
          const wSet = monthWeekIds.get(m);
          if (!wSet) continue;
          let sum = 0;
          prodCodeSet.forEach(pc => {
            const rowObj = rowsMap[pc];
            if (!rowObj || !rowObj.weeks) return;
            wSet.forEach(wId => {
              sum += parseProd(rowObj.weeks[wId]?.prod);
            });
          });
          if (sum > 0) {
            const ym = `${yrStr}-${String(m).padStart(2, '0')}`;
            map.set(`${assy}::${ym}`, sum);
          }
        }
      });
    } catch (e) { /* ignore */ }
    return map;
  }

  function renderInventorySubView(wrap) {
    loadLocalInvData();
    const q = getSearchQuery();
    const items = invData.items || [];
    const lotSumMap = invAutoSyncLot ? buildLotMonthlySumMap() : null;

    const ySel = document.getElementById('smt-year-select');
    const targetYear = ySel && ySel.value ? Number(ySel.value) : 2026;
    const planForecastMap = invShowPlanForecast ? buildPlanForecastMapForYear(targetYear) : null;
    const nextPlanForecastMap = invShowPlanForecast ? buildPlanForecastMapForYear(targetYear + 1) : null;
    const yearMonthKeys = Array.from({ length: 12 }, (_, i) => `${targetYear}-${String(i + 1).padStart(2, '0')}`);

    const filtered = items.map((it, idx) => ({ it, idx })).filter(({ it }) => {
      if (!q) return true;
      const hay = `${it.no} ${it.modelName} ${it.assyCode}`.toLowerCase();
      return hay.includes(q);
    });

    let totalCurStock = 0;
    let shortageCount = 0;

    const monthHeaders = yearMonthKeys.map((ym, idx) => `<th style="width:70px;">${idx + 1}월</th>`).join('');

    const tbodyRows = filtered.map(({ it, idx }) => {
      const code = String(it.assyCode || '').trim();
      const stats = computeYearInventoryStats(it, targetYear, lotSumMap, nextPlanForecastMap);
      const { baseStock, prodValues, prodTtl, endStock, diffStock } = stats;
      totalCurStock += endStock;
      if (diffStock < 0) shortageCount++;

      const planCells = yearMonthKeys.map(ym => {
        if (invShowPlanForecast && code) {
          const pv = (planForecastMap && planForecastMap.get(`${code}::${ym}`)) || 0;
          return `<td class="smt-inv-ro text-right ${pv > 0 ? 'is-plan-linked' : ''}" title="생산계획 자동연동">${pv ? pv.toLocaleString() : ''}</td>`;
        }
        const v = (it.plan || {})[ym];
        return `<td><input type="text" class="smt-cell-inp smt-inv-inp text-right" data-inv-idx="${idx}" data-inv-row="plan" data-inv-ym="${ym}" value="${fmtNum(v)}"></td>`;
      }).join('');

      const prodCells = yearMonthKeys.map(ym => {
        const v = prodValues[ym];
        if (invAutoSyncLot && code) {
          return `<td class="smt-inv-ro text-right ${v > 0 ? 'is-lot-linked' : ''}" title="LOT관리 자동집계">${v ? v.toLocaleString() : ''}</td>`;
        }
        return `<td><input type="text" class="smt-cell-inp smt-inv-inp text-right" data-inv-idx="${idx}" data-inv-row="smtProd" data-inv-ym="${ym}" value="${fmtNum(v)}"></td>`;
      }).join('');

      const shipCells = yearMonthKeys.map(ym => {
        const v = (it.ship || {})[ym];
        return `<td><input type="text" class="smt-cell-inp smt-inv-inp text-right" data-inv-idx="${idx}" data-inv-row="ship" data-inv-ym="${ym}" value="${fmtNum(v)}"></td>`;
      }).join('');

      const diffCls = diffStock < 0 ? 'is-shortage' : (diffStock > 0 ? 'is-surplus' : '');
      const isCarryOver = targetYear > 2026;
      const baseCellHtml = isCarryOver
        ? `<td rowspan="3" class="smt-inv-sticky-base smt-inv-ro text-right font-bold" title="${targetYear - 1}년 기말재고 자동 이월">${baseStock.toLocaleString()}</td>`
        : `<td rowspan="3" class="smt-inv-sticky-base"><input type="text" class="smt-cell-inp smt-inv-inp text-right font-bold" data-inv-idx="${idx}" data-inv-field="baseStock" value="${baseStock.toLocaleString()}"></td>`;

      return `
        <tr class="smt-inv-group-start" data-inv-idx="${idx}">
          <td rowspan="3" class="smt-inv-sticky-no">${escHtml(it.no || (idx + 1))}</td>
          <td rowspan="3" class="smt-inv-sticky-model">
            <div class="smt-inv-model-name">${escHtml(it.modelName)}</div>
            <div class="smt-inv-model-code">${code ? escHtml(code) : '<span style="opacity:.5;">코드 미연결</span>'}</div>
          </td>
          ${baseCellHtml}
          <td rowspan="3" class="smt-inv-sticky-cur text-right font-bold">${endStock.toLocaleString()}</td>
          <td rowspan="3" class="smt-inv-sticky-diff text-right font-bold ${diffCls}">${diffStock.toLocaleString()}</td>
          <td class="smt-inv-sticky-proc is-plan ${invShowPlanForecast ? 'is-plan-linked' : ''}">생산계획</td>
          ${planCells}
          <td rowspan="3" class="smt-inv-ttl text-right font-bold">${prodTtl.toLocaleString()}</td>
          <td rowspan="3" class="smt-inv-irreg"><input type="text" class="smt-cell-inp smt-inv-inp text-right" data-inv-idx="${idx}" data-inv-field="irregular" value="${escHtml(it.irregular)}"></td>
        </tr>
        <tr data-inv-idx="${idx}">
          <td class="smt-inv-sticky-proc is-prod">SMT생산</td>
          ${prodCells}
        </tr>
        <tr class="smt-inv-group-end" data-inv-idx="${idx}">
          <td class="smt-inv-sticky-proc is-ship">출하</td>
          ${shipCells}
        </tr>
      `;
    }).join('');

    wrap.innerHTML = `
      <div class="smt-sub-toolbar-bar">
        <div class="smt-sub-filters">
          <label class="smt-inv-toggle-lbl">
            <input type="checkbox" id="smt-inv-autosync-chk" ${invAutoSyncLot ? 'checked' : ''}>
            <span>LOT 실적 자동집계 (SMT생산 연동)</span>
          </label>
          <label class="smt-inv-toggle-lbl">
            <input type="checkbox" id="smt-inv-plan-forecast-chk" ${invShowPlanForecast ? 'checked' : ''}>
            <span>생산계획 예정수량 표시 (생산계획 연동)</span>
          </label>
          ${targetYear > 2026 ? `<span class="smt-kpi-pill is-blue">${targetYear - 1}년 기말재고 → ${targetYear}년 기초재고 자동 이월</span>` : ''}
        </div>
        <div class="smt-sub-kpi-pills">
          <span class="smt-kpi-pill">${targetYear}년 · 관리 모델 <strong>${filtered.length}</strong>종</span>
          <span class="smt-kpi-pill is-blue">총 기말(현재)재고 <strong>${totalCurStock.toLocaleString()}</strong> EA</span>
          <span class="smt-kpi-pill ${shortageCount > 0 ? 'is-red' : 'is-green'}">익년 1월 과부족 부족 <strong>${shortageCount}</strong>종</span>
        </div>
      </div>
      <div class="smt-sub-table-scroll">
        <table class="smt-sub-table smt-inv-table">
          <thead>
            <tr>
              <th class="smt-inv-sticky-no" style="width:42px;">No.</th>
              <th class="smt-inv-sticky-model" style="width:165px;">모델명</th>
              <th class="smt-inv-sticky-base" style="width:82px;">기초재고</th>
              <th class="smt-inv-sticky-cur" style="width:82px;">현재고(기말)</th>
              <th class="smt-inv-sticky-diff" style="width:82px;">과부족</th>
              <th class="smt-inv-sticky-proc" style="width:74px;">공정</th>
              ${monthHeaders}
              <th style="width:84px;">생산TTL</th>
              <th style="width:72px;">부정기</th>
            </tr>
          </thead>
          <tbody>${tbodyRows || '<tr><td colspan="20" class="text-center" style="padding:24px;color:var(--text-muted);">표시할 재고 모델이 없습니다.</td></tr>'}</tbody>
        </table>
      </div>
    `;
  }

  function renderSubView() {
    syncToolbarForSubView();
    const wrap = document.getElementById('smt-grid-wrap');
    if (wrap) wrap.classList.toggle('is-subview', activeSubView !== 'plan');
    if (activeSubView === 'plan') return;
    if (!wrap) return;
    if (activeSubView === 'lot') {
      renderLotSubView(wrap);
      loadLotFromDb(false).then(() => {
        if (activeSubView === 'lot') renderLotSubView(wrap);
      });
    } else if (activeSubView === 'inventory') {
      renderInventorySubView(wrap);
      Promise.all([loadLotFromDb(false), loadInvFromDb(false)]).then(() => {
        if (activeSubView === 'inventory') renderInventorySubView(wrap);
      });
    }
  }

  function openVendorManageModal() {
    let modal = document.getElementById('smt-vendor-modal');
    if (modal) modal.remove();

    const vendors = getLotVendors().map(v => ({ orig: v, val: v }));
    modal = document.createElement('div');
    modal.id = 'smt-vendor-modal';
    modal.className = 'modal-overlay';
    modal.style.cssText = 'position:fixed;inset:0;z-index:9900;background:rgba(15,23,42,0.45);display:flex;align-items:center;justify-content:center;';
    modal.innerHTML = `
      <div class="smt-vendor-modal-box">
        <div class="smt-vendor-modal-hdr">
          <strong>협력사 목록 관리</strong>
          <button type="button" class="smt-vendor-close-btn" aria-label="닫기">&times;</button>
        </div>
        <div class="smt-vendor-modal-body">
          <div id="smt-vendor-list-wrap" class="smt-vendor-list"></div>
          <div class="smt-vendor-add-row">
            <input type="text" id="smt-vendor-new-inp" class="form-input form-input-sm" placeholder="새 협력사명 입력" autocomplete="off">
            <button type="button" id="smt-vendor-add-btn" class="btn btn-sm btn-outline">+ 추가</button>
          </div>
        </div>
        <div class="smt-vendor-modal-ftr">
          <button type="button" class="btn btn-sm btn-outline smt-vendor-cancel-btn">취소</button>
          <button type="button" id="smt-vendor-save-btn" class="btn btn-sm btn-primary">저장</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const listWrap = modal.querySelector('#smt-vendor-list-wrap');
    const renderList = () => {
      listWrap.innerHTML = vendors.map((v, i) => `
        <div class="smt-vendor-item" data-v-idx="${i}">
          <input type="text" class="form-input form-input-sm smt-vendor-edit-inp" data-v-idx="${i}" value="${escHtml(v.val)}">
          <button type="button" class="smt-row-del-btn smt-vendor-del-btn" data-v-idx="${i}" title="삭제">&times;</button>
        </div>
      `).join('') || '<div style="font-size:12px;color:#94a3b8;padding:8px 0;">등록된 협력사가 없습니다.</div>';
    };
    renderList();

    listWrap.addEventListener('input', (e) => {
      const inp = e.target.closest('.smt-vendor-edit-inp');
      if (inp) vendors[Number(inp.dataset.vIdx)].val = inp.value;
    });
    listWrap.addEventListener('click', (e) => {
      const del = e.target.closest('.smt-vendor-del-btn');
      if (del) {
        vendors.splice(Number(del.dataset.vIdx), 1);
        renderList();
      }
    });

    const addNew = () => {
      const inp = modal.querySelector('#smt-vendor-new-inp');
      const v = String(inp.value || '').trim();
      if (!v) return;
      if (!vendors.some(x => x.val.trim() === v)) {
        vendors.push({ orig: '', val: v });
        renderList();
      }
      inp.value = '';
      inp.focus();
    };
    modal.querySelector('#smt-vendor-add-btn').addEventListener('click', addNew);
    modal.querySelector('#smt-vendor-new-inp').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addNew(); }
    });

    const closeModal = () => modal.remove();
    modal.querySelector('.smt-vendor-close-btn').addEventListener('click', closeModal);
    modal.querySelector('.smt-vendor-cancel-btn').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    modal.querySelector('#smt-vendor-save-btn').addEventListener('click', () => {
      const renameMap = new Map();
      const nextVendors = [];
      vendors.forEach(v => {
        const nv = String(v.val || '').trim();
        if (!nv) return;
        if (!nextVendors.includes(nv)) nextVendors.push(nv);
        if (v.orig && v.orig !== nv) renameMap.set(v.orig, nv);
      });
      loadLocalLotData();
      lotData.vendors = nextVendors;
      if (renameMap.size > 0) {
        (lotData.items || []).forEach(it => {
          const cur = String(it.vendor || '').trim();
          if (renameMap.has(cur)) it.vendor = renameMap.get(cur);
        });
      }
      scheduleSaveLot();
      closeModal();
      renderSubView();
    });
  }

  function bindEvents() {
    if (eventsBound) return;
    eventsBound = true;

    const tabsWrap = document.getElementById('smt-subview-tabs');
    if (tabsWrap) {
      tabsWrap.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-smt-view]');
        if (!btn) return;
        const nextView = btn.dataset.smtView;
        if (nextView === activeSubView) return;
        activeSubView = nextView;
        saveActiveSubView(activeSubView);
        if (window.SmtPlanModule && typeof window.SmtPlanModule.render === 'function') {
          window.SmtPlanModule.render();
        } else {
          renderSubView();
        }
      });
    }

    const addLotBtn = document.getElementById('btn-smt-add-lot');
    if (addLotBtn) {
      addLotBtn.addEventListener('click', () => {
        loadLocalLotData();
        const today = (typeof getTodayDateString === 'function') ? getTodayDateString() : new Date().toISOString().slice(0, 10);
        const nextNo = String((lotData.items || []).length + 1);
        lotData.items.unshift({
          id: `lot_${Date.now()}`,
          no: nextNo,
          prodDate: today,
          model: '',
          lotNo: '26-001',
          qty: 0,
          score: 0,
          note: '',
          erpDate: today,
          mes: '',
          vendor: '화은',
          assyCode: '',
          subCode: ''
        });
        scheduleSaveLot();
        renderSubView();
      });
    }

    const addInvBtn = document.getElementById('btn-smt-add-inv');
    if (addInvBtn) {
      addInvBtn.addEventListener('click', () => {
        const modelName = prompt('추가할 재고 모델명을 입력하세요:');
        if (!modelName || !modelName.trim()) return;
        const assyCode = prompt('연결할 ASSY CODE를 입력하세요 (선택, 예: 905-A008S):') || '';
        loadLocalInvData();
        const nextNo = String((invData.items || []).length + 1);
        invData.items.push({
          id: `inv_${Date.now()}`,
          no: nextNo,
          modelName: modelName.trim(),
          assyCode: assyCode.trim(),
          baseStock: 0,
          irregular: '',
          plan: {},
          smtProd: {},
          ship: {}
        });
        scheduleSaveInv();
        renderSubView();
      });
    }

    const saveBtn = document.getElementById('btn-smt-save');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        if (activeSubView === 'lot') saveLotToDb(false);
        else if (activeSubView === 'inventory') saveInvToDb(false);
      });
    }

    const searchInp = document.getElementById('smt-search-input');
    if (searchInp) {
      searchInp.addEventListener('input', () => {
        if (activeSubView !== 'plan') renderSubView();
      });
    }

    const topYearSel = document.getElementById('smt-year-select');
    if (topYearSel) {
      topYearSel.addEventListener('change', () => {
        if (activeSubView !== 'plan') renderSubView();
      });
    }
    const topMonthSel = document.getElementById('smt-month-select');
    if (topMonthSel) {
      topMonthSel.addEventListener('change', () => {
        if (activeSubView === 'lot') renderSubView();
      });
    }

    const topVendorSel = document.getElementById('smt-lot-vendor-filter');
    if (topVendorSel) {
      topVendorSel.addEventListener('change', (e) => {
        lotVendorFilter = e.target.value || 'all';
        if (activeSubView === 'lot') renderSubView();
      });
    }

    const normModelStr = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, '');

    const getMatchingSmtModelsForRow = (rowModel, typedCode) => {
      const models = (window.SmtPlanModule && typeof window.SmtPlanModule.getModels === 'function')
        ? window.SmtPlanModule.getModels()
        : [];
      const rmNorm = normModelStr(rowModel);
      const tc = String(typedCode || '').trim().toLowerCase();
      let matched = [];
      if (rmNorm) {
        matched = models.filter(m => normModelStr(m.model) === rmNorm);
        if (matched.length === 0) {
          matched = models.filter(m => {
            const mm = normModelStr(m.model);
            return mm && (mm.includes(rmNorm) || rmNorm.includes(mm));
          });
        }
        if (tc) {
          matched = matched.filter(m => String(m.code || '').toLowerCase().includes(tc));
        }
      } else if (tc.length >= 2) {
        matched = models.filter(m =>
          String(m.code || '').toLowerCase().includes(tc) ||
          String(m.model || '').toLowerCase().includes(tc)
        );
      }
      return matched;
    };

    let activeAssyPopoverCleanup = null;
    const closeLotAssyPopover = () => {
      const pop = document.getElementById('smt-lot-assy-popover');
      if (pop) pop.remove();
      if (activeAssyPopoverCleanup) {
        activeAssyPopoverCleanup();
        activeAssyPopoverCleanup = null;
      }
    };

    const openLotAssyPopover = (inp, idx, isTyping = false) => {
      if (activeSubView !== 'lot' || !lotData || !lotData.items[idx]) {
        closeLotAssyPopover();
        return;
      }
      const item = lotData.items[idx];
      const typedCode = String(inp.value || '').trim();
      const models = (window.SmtPlanModule && typeof window.SmtPlanModule.getModels === 'function')
        ? window.SmtPlanModule.getModels()
        : [];
      if (!isTyping && typedCode && models.some(m => String(m.code || '').trim() === typedCode)) {
        closeLotAssyPopover();
        return;
      }

      const rowModel = String(item.model || '').trim();
      const matches = getMatchingSmtModelsForRow(rowModel, typedCode);
      if (!rowModel && !typedCode && matches.length === 0) {
        closeLotAssyPopover();
        return;
      }

      closeLotAssyPopover();
      const pop = document.createElement('div');
      pop.id = 'smt-lot-assy-popover';
      pop.className = 'smt-lot-assy-popover';

      if (matches.length > 0) {
        pop.innerHTML = matches.slice(0, 12).map(m => `
          <button type="button" class="smt-lot-assy-pop-item" data-pick-code="${escHtml(m.code)}">
            <span class="smt-lot-assy-pop-code">${escHtml(m.code)}</span>
            <span class="smt-lot-assy-pop-meta">${escHtml(m.model)}${m.pcb ? ` (${escHtml(m.pcb)})` : ''}</span>
          </button>
        `).join('') + `
          <button type="button" class="smt-lot-assy-pop-reg-btn" data-reg-new="1">
            + 새 ASSY CODE 등록하기
          </button>
        `;
      } else {
        const label = rowModel ? `"${escHtml(rowModel)}" 미등록 품목` : '미등록 ASSY CODE';
        pop.innerHTML = `
          <div class="smt-lot-assy-pop-empty">${label}</div>
          <button type="button" class="smt-lot-assy-pop-reg-btn" data-reg-new="1">
            + SMT 기준정보에 코드 등록하기
          </button>
        `;
      }

      document.body.appendChild(pop);
      const rect = inp.getBoundingClientRect();
      const popW = Math.max(240, rect.width);
      const left = Math.min(rect.left, window.innerWidth - popW - 12);
      pop.style.left = `${Math.max(8, left)}px`;
      pop.style.minWidth = `${popW}px`;
      const spaceBelow = window.innerHeight - rect.bottom - 12;
      if (spaceBelow < 160 && rect.top > 180) {
        pop.style.bottom = `${window.innerHeight - rect.top + 4}px`;
      } else {
        pop.style.top = `${rect.bottom + 4}px`;
      }

      pop.addEventListener('mousedown', (ev) => {
        const pickBtn = ev.target.closest('[data-pick-code]');
        if (pickBtn) {
          ev.preventDefault();
          const code = pickBtn.getAttribute('data-pick-code') || '';
          item.assyCode = code;
          const linked = getSmtModelByCode(code);
          if (linked) {
            if (!item.model) item.model = linked.model;
            if (!toNum(item.score) && linked.score) item.score = toNum(linked.score);
          }
          closeLotAssyPopover();
          scheduleSaveLot();
          renderSubView();
          return;
        }
        const regBtn = ev.target.closest('[data-reg-new]');
        if (regBtn) {
          ev.preventDefault();
          closeLotAssyPopover();
          if (window.SmtPlanModule && typeof window.SmtPlanModule.openModelRegisterModal === 'function') {
            window.SmtPlanModule.openModelRegisterModal(rowModel, typedCode, (savedModelName, newItems) => {
              if (!lotData || !lotData.items[idx]) return;
              const target = lotData.items[idx];
              const first = Array.isArray(newItems) && newItems.length > 0 ? newItems[0] : null;
              if (first && first.code) {
                target.assyCode = first.code;
                if (!target.model && savedModelName) target.model = savedModelName;
                if (!toNum(target.score) && first.score) target.score = toNum(first.score);
                scheduleSaveLot();
                renderSubView();
              }
            });
          } else {
            alert('SMT 모델 등록 화면을 열 수 없습니다.');
          }
        }
      });

      const onDocMouseDown = (ev) => {
        if (ev.target === inp || pop.contains(ev.target)) return;
        closeLotAssyPopover();
      };
      const onKeyDown = (ev) => {
        if (ev.key === 'Escape' || ev.key === 'Tab') closeLotAssyPopover();
      };
      const scrollBox = wrap ? wrap.querySelector('.smt-sub-table-scroll') : null;
      const onScroll = () => closeLotAssyPopover();
      document.addEventListener('mousedown', onDocMouseDown);
      document.addEventListener('keydown', onKeyDown);
      if (scrollBox) scrollBox.addEventListener('scroll', onScroll, { passive: true });
      activeAssyPopoverCleanup = () => {
        document.removeEventListener('mousedown', onDocMouseDown);
        document.removeEventListener('keydown', onKeyDown);
        if (scrollBox) scrollBox.removeEventListener('scroll', onScroll);
      };
    };

    const wrap = document.getElementById('smt-grid-wrap');
    if (wrap) {
      wrap.addEventListener('focusin', (e) => {
        if (activeSubView !== 'lot') return;
        const inp = e.target.closest('input[data-lot-field="assyCode"]');
        if (!inp) return;
        const tr = inp.closest('tr[data-lot-idx]');
        const idx = tr ? Number(tr.dataset.lotIdx) : -1;
        if (idx >= 0) openLotAssyPopover(inp, idx, false);
      });
      wrap.addEventListener('input', (e) => {
        if (activeSubView !== 'lot') return;
        const inp = e.target.closest('input[data-lot-field="assyCode"]');
        if (!inp) return;
        const tr = inp.closest('tr[data-lot-idx]');
        const idx = tr ? Number(tr.dataset.lotIdx) : -1;
        if (idx >= 0) openLotAssyPopover(inp, idx, true);
      });
      wrap.addEventListener('change', (e) => {
        if (activeSubView === 'lot') {
          if (e.target.id === 'smt-lot-show-all-chk') {
            lotShowAllDates = e.target.checked;
            renderSubView();
            return;
          }
          if (e.target.id === 'smt-lot-vendor-filter') {
            lotVendorFilter = e.target.value;
            renderSubView();
            return;
          }
          const lotInp = e.target.closest('.smt-lot-inp');
          if (lotInp) {
            const tr = lotInp.closest('tr[data-lot-idx]');
            const idx = tr ? Number(tr.dataset.lotIdx) : -1;
            const field = lotInp.dataset.lotField;
            if (idx >= 0 && lotData && lotData.items[idx] && field) {
              const item = lotData.items[idx];
              if (field === 'prodStart') {
                const v = String(lotInp.value || '').trim();
                item.prodStart = v;
                item.prodEnd = v;
                item.prodDate = v;
              } else if (field === 'prodEnd') {
                const cur = parseProdDateRange(item);
                const sVal = item.prodStart || cur.start || String(lotInp.value || '').trim();
                let eVal = String(lotInp.value || '').trim();
                if (sVal && eVal && eVal < sVal) eVal = sVal;
                item.prodStart = sVal;
                item.prodEnd = eVal;
                item.prodDate = (sVal && eVal && sVal !== eVal) ? `${sVal}~${eVal}` : (sVal || eVal || '');
              } else if (field === 'qty' || field === 'score') {
                item[field] = toNum(lotInp.value);
              } else if (field === 'vendor' && lotInp.value === '__edit_vendors__') {
                lotInp.value = item.vendor || '';
                openVendorManageModal();
                return;
              } else {
                item[field] = String(lotInp.value || '').trim();
                if (field === 'assyCode') {
                  const linked = getSmtModelByCode(item.assyCode);
                  if (linked) {
                    if (!item.model) item.model = linked.model;
                    if (!toNum(item.score) && linked.score) item.score = toNum(linked.score);
                  }
                }
              }
              scheduleSaveLot();
              renderSubView();
            }
          }
        } else if (activeSubView === 'inventory') {
          if (e.target.id === 'smt-inv-autosync-chk') {
            invAutoSyncLot = e.target.checked;
            renderSubView();
            return;
          }
          if (e.target.id === 'smt-inv-plan-forecast-chk') {
            invShowPlanForecast = e.target.checked;
            renderSubView();
            return;
          }
          const invInp = e.target.closest('.smt-inv-inp');
          if (invInp) {
            const idx = Number(invInp.dataset.invIdx);
            const item = invData && invData.items[idx];
            if (!item) return;
            const field = invInp.dataset.invField;
            const rowType = invInp.dataset.invRow;
            const ym = invInp.dataset.invYm;
            if (field) {
              item[field] = field === 'baseStock' ? toNum(invInp.value) : String(invInp.value || '').trim();
            } else if (rowType && ym) {
              if (!item[rowType] || typeof item[rowType] !== 'object') item[rowType] = {};
              const val = toNum(invInp.value);
              if (val === 0 && String(invInp.value || '').trim() === '') delete item[rowType][ym];
              else item[rowType][ym] = val;
            }
            scheduleSaveInv();
            renderSubView();
          }
        }
      });

      let activeLotCtxMenuCleanup = null;
      const closeLotContextMenu = () => {
        if (activeLotCtxMenuCleanup) {
          activeLotCtxMenuCleanup();
          activeLotCtxMenuCleanup = null;
        }
        document.querySelectorAll('.smt-lot-context-menu').forEach(el => el.remove());
      };

      wrap.addEventListener('contextmenu', (e) => {
        if (activeSubView !== 'lot') return;
        const tr = e.target.closest('tr[data-lot-idx], tr[data-lot-settlement-idx]');
        if (!tr) return;
        const idx = tr.dataset.lotIdx !== undefined ? Number(tr.dataset.lotIdx) : Number(tr.dataset.lotSettlementIdx);
        if (idx < 0 || !lotData || !lotData.items[idx]) return;
        e.preventDefault();
        closeLotContextMenu();

        const item = lotData.items[idx];
        const isSettled = !!item.settlementAfter;
        const menu = document.createElement('div');
        menu.className = 'smt-lot-context-menu';
        menu.innerHTML = `
          <button type="button" class="smt-lot-ctx-item" data-action="toggle-settlement">
            <span>${isSettled ? '정산(마감) 해제' : '정산(마감)'}</span>
          </button>
        `;
        document.body.appendChild(menu);

        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const mw = menu.offsetWidth || 150;
        const mh = menu.offsetHeight || 40;
        const left = Math.min(e.clientX, vw - mw - 8);
        const top = Math.min(e.clientY, vh - mh - 8);
        menu.style.left = `${Math.max(8, left)}px`;
        menu.style.top = `${Math.max(8, top)}px`;

        menu.addEventListener('click', (ev) => {
          const btn = ev.target.closest('[data-action="toggle-settlement"]');
          if (!btn) return;
          item.settlementAfter = !isSettled;
          closeLotContextMenu();
          scheduleSaveLot();
          renderSubView();
        });

        const onDocDown = (ev) => {
          if (!menu.contains(ev.target)) closeLotContextMenu();
        };
        const onKey = (ev) => {
          if (ev.key === 'Escape') closeLotContextMenu();
        };
        const scrollBox = wrap.querySelector('.smt-sub-table-scroll');
        document.addEventListener('mousedown', onDocDown);
        document.addEventListener('keydown', onKey);
        if (scrollBox) scrollBox.addEventListener('scroll', closeLotContextMenu, { passive: true });
        activeLotCtxMenuCleanup = () => {
          document.removeEventListener('mousedown', onDocDown);
          document.removeEventListener('keydown', onKey);
          if (scrollBox) scrollBox.removeEventListener('scroll', closeLotContextMenu);
        };
      });

      wrap.addEventListener('click', (e) => {
        if (activeSubView !== 'lot') return;
        const setDelBtn = e.target.closest('[data-lot-settlement-del]');
        if (setDelBtn) {
          const idx = Number(setDelBtn.dataset.lotSettlementDel);
          if (idx >= 0 && lotData && lotData.items[idx]) {
            lotData.items[idx].settlementAfter = false;
            scheduleSaveLot();
            renderSubView();
          }
          return;
        }
        const delBtn = e.target.closest('[data-lot-del]');
        if (!delBtn) return;
        const idx = Number(delBtn.dataset.lotDel);
        if (idx >= 0 && lotData && lotData.items[idx]) {
          if (!confirm('이 LOT 행을 삭제하시겠습니까?')) return;
          lotData.items.splice(idx, 1);
          scheduleSaveLot();
          renderSubView();
        }
      });
    }
  }

  window.SmtSubViewModule = {
    getActiveView: () => activeSubView,
    getLotItems: () => (loadLocalLotData().items || []),
    getInvItems: () => (loadLocalInvData().items || []),
    extractLotYm,
    setActiveView: (v) => {
      if (v === 'plan' || v === 'lot' || v === 'inventory') {
        activeSubView = v;
        saveActiveSubView(v);
      }
    },
    syncToolbar: syncToolbarForSubView,
    render: renderSubView,
    bindEvents,
    loadAllFromDb: () => Promise.all([loadLotFromDb(false), loadInvFromDb(false)]),
    isSaveInFlight: () => _lotSaveInFlight || _invSaveInFlight
  };
})();
