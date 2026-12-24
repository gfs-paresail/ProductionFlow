/**
 * 2026년 12월 ~ 2027년 1월 Google Sheets 불출달력(감지기반·유도등반·PBL류) & 코팅일정 일괄 이관 모듈
 * - app.js IIFE 내부 컨텍스트(state, saveCalIssueCustomToDb 등)를 직접 전달받아 안전하게 병합
 */
(function () {
  'use strict';

  const MIG_DONE_KEY = 'pms_sheet_mig_2612_2701_v6';

  const MIGRATED_ISSUE_ITEMS = [
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-01",
        "name":  "AN정방",
        "qty":  6000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-02",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000011",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-03",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000012",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-04",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000009",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-01",
        "name":  "정온식방수",
        "qty":  3000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-02",
        "name":  "광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000011",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-03",
        "name":  "광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000012",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-04",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000009",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-03",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261117000012",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-03",
        "name":  "발신기4단자",
        "qty":  2000,
        "inspectDate":  "2026-12-08",
        "lotNo":  "MV20261117000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-03",
        "name":  "경종",
        "qty":  1000,
        "inspectDate":  "2026-12-08",
        "lotNo":  "MV20261117000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-03",
        "name":  "시각비동기적",
        "qty":  500,
        "inspectDate":  "2026-12-08",
        "lotNo":  "MV20261117000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-03",
        "name":  "표시등",
        "qty":  2000,
        "inspectDate":  "2026-12-08",
        "lotNo":  "MV20261117000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-03",
        "name":  "시각동기백색",
        "qty":  500,
        "inspectDate":  "2026-12-08",
        "lotNo":  "MV20261117000006",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-07",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-08",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000011",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-09",
        "name":  "광전식",
        "qty":  6000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000013",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-10",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000006",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-07",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-08",
        "name":  "AN정방",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000011",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-09",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000013",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-10",
        "name":  "AN정방",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000006",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-11",
        "name":  "중계기",
        "qty":  5,
        "inspectDate":  "",
        "lotNo":  "MV20261125000017",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-07",
        "name":  "AN정방",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-09",
        "name":  "정온식",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261125000013",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-10",
        "name":  "발신기4단자",
        "qty":  1000,
        "inspectDate":  "2026-12-15",
        "lotNo":  "MV20261125000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-11",
        "name":  "혼앤스트로브",
        "qty":  10,
        "inspectDate":  "",
        "lotNo":  "MV20261125000018",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-07",
        "name":  "중계기 2L",
        "qty":  1000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261209000017",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-10",
        "name":  "경종",
        "qty":  1000,
        "inspectDate":  "2026-12-15",
        "lotNo":  "MV20261125000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-07",
        "name":  "중계기 4L",
        "qty":  4000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "MV20261209000017",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-10",
        "name":  "시각비동기흰",
        "qty":  500,
        "inspectDate":  "2026-12-15",
        "lotNo":  "MV20261125000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-11",
        "name":  "발신기",
        "qty":  10,
        "inspectDate":  "",
        "lotNo":  "MV20261125000019",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-10",
        "name":  "표시등",
        "qty":  2000,
        "inspectDate":  "2026-12-15",
        "lotNo":  "MV20261125000006",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-10",
        "name":  "시각비동기백색",
        "qty":  500,
        "inspectDate":  "2026-12-15",
        "lotNo":  "MV20261125000006",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-14",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000007",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-15",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000008",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-16",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000009",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-17",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-18",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000009",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-14",
        "name":  "AN정방",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000007",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-15",
        "name":  "광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000008",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-16",
        "name":  "광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000009",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-17",
        "name":  "정온식방수",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261126000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-18",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000009",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-14",
        "name":  "중계기 2L",
        "qty":  1000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261117000007",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-14",
        "name":  "중계기 4L",
        "qty":  3000,
        "inspectDate":  "2026-12-18",
        "lotNo":  "MV20261117000007",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-21",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-22",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000011",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-23",
        "name":  "AN정방",
        "qty":  3000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "MV20261223000001",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-24",
        "name":  "AN광전식",
        "qty":  6000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "MV20261217000005",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-21",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000010",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2026-12-23",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "MV20261223000001",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-21",
        "name":  "중계기 2L",
        "qty":  1000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261125000004",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-21",
        "name":  "중계기 4L",
        "qty":  3000,
        "inspectDate":  "2026-12-24",
        "lotNo":  "MV20261125000004",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-28",
        "name":  "중계기 2L",
        "qty":  1000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000012",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-28",
        "name":  "중계기 4L",
        "qty":  1000,
        "inspectDate":  "2026-12-30",
        "lotNo":  "MV20261207000012",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-04",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000005",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-05",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000006",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-06",
        "name":  "AN정온식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000008",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-07",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000009",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-08",
        "name":  "정온식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000010",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-04",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000005",
        "done":  true
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-05",
        "name":  "AN광전식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000006",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-06",
        "name":  "차동식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000008",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-07",
        "name":  "광전식",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000009",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-08",
        "name":  "정온식방수",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000010",
        "done":  false
    },
    {
        "lineName":  "감지기반",
        "dateStr":  "2027-01-06",
        "name":  "AN정방",
        "qty":  3000,
        "inspectDate":  "2027-01-15",
        "lotNo":  "MV20261218000008",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-04",
        "name":  "중계기 2L",
        "qty":  2000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "MV20261218000007",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-07",
        "name":  "발신기",
        "qty":  1000,
        "inspectDate":  "2027-01-12",
        "lotNo":  "MV20261218000011",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-08",
        "name":  "동조기",
        "qty":  500,
        "inspectDate":  "2027-01-12",
        "lotNo":  "MV20261218000012",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-04",
        "name":  "중계기 4L",
        "qty":  2000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "MV20261218000007",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-07",
        "name":  "태극발신기",
        "qty":  1000,
        "inspectDate":  "2027-01-12",
        "lotNo":  "MV20261218000011",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-07",
        "name":  "경종",
        "qty":  1000,
        "inspectDate":  "2027-01-12",
        "lotNo":  "MV20261218000011",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-07",
        "name":  "시각동기식흰",
        "qty":  500,
        "inspectDate":  "2027-01-12",
        "lotNo":  "MV20261218000011",
        "done":  false
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2027-01-07",
        "name":  "표시등",
        "qty":  2000,
        "inspectDate":  "2027-01-12",
        "lotNo":  "MV20261218000011",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-01",
        "name":  "피벽중",
        "qty":  1000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-02",
        "name":  "거벽중",
        "qty":  1000,
        "inspectDate":  "2026-12-11",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-04",
        "name":  "피벽대",
        "qty":  300,
        "inspectDate":  "2026-12-18",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-04",
        "name":  "피벽소",
        "qty":  300,
        "inspectDate":  "2026-12-18",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-03",
        "name":  "신형비콘(외작)",
        "qty":  500,
        "inspectDate":  "",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-07",
        "name":  "거천중양 한뱡향",
        "qty":  600,
        "inspectDate":  "2026-12-18",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-08",
        "name":  "피천중단",
        "qty":  300,
        "inspectDate":  "2026-12-18",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-09",
        "name":  "계벽소",
        "qty":  1500,
        "inspectDate":  "2026-12-18",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-11",
        "name":  "피벽중",
        "qty":  500,
        "inspectDate":  "2026-12-24",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "PBL류",
        "dateStr":  "2026-12-10",
        "name":  "신형비콘(외작)",
        "qty":  1000,
        "inspectDate":  "2026-12-15",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-15",
        "name":  "중형음성가로",
        "qty":  500,
        "inspectDate":  "2026-12-24",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-16",
        "name":  "중형음성가로",
        "qty":  500,
        "inspectDate":  "2026-12-24",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-18",
        "name":  "피천중단",
        "qty":  300,
        "inspectDate":  "2026-12-29",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-22",
        "name":  "거천중양 한뱡향",
        "qty":  400,
        "inspectDate":  "2026-12-29",
        "lotNo":  "",
        "done":  true
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-23",
        "name":  "피벽중",
        "qty":  1000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-29",
        "name":  "계벽소",
        "qty":  1000,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-30",
        "name":  "피벽소 정방향",
        "qty":  600,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-30",
        "name":  "중형음성가로 역방향",
        "qty":  200,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2026-12-30",
        "name":  "중형음성가로 정방향",
        "qty":  100,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-04",
        "name":  "거벽중  좌방향",
        "qty":  200,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-05",
        "name":  "거천중양 한방향",
        "qty":  850,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-06",
        "name":  "피벽중 정방향",
        "qty":  900,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-07",
        "name":  "거벽중  좌방향",
        "qty":  250,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-08",
        "name":  "복벽소 좌방향",
        "qty":  200,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-04",
        "name":  "거벽중 우방향",
        "qty":  250,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-05",
        "name":  "거천중양 양방향",
        "qty":  50,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-06",
        "name":  "피벽중 역방향",
        "qty":  100,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-07",
        "name":  "거벽중 우방향",
        "qty":  250,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-08",
        "name":  "복벽소우방향",
        "qty":  200,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-04",
        "name":  "거벽중 양방향",
        "qty":  50,
        "inspectDate":  "2027-01-08",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-08",
        "name":  "복벽소 양방향",
        "qty":  100,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-08",
        "name":  "피천중양(사+화) 한방향",
        "qty":  300,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-11",
        "name":  "거천중단 좌방향",
        "qty":  200,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-12",
        "name":  "거천중양 한방향",
        "qty":  600,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-11",
        "name":  "좌방향 표시면 요청",
        "qty":  177,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    },
    {
        "lineName":  "유도등반",
        "dateStr":  "2027-01-11",
        "name":  "거천중단 우뱡향",
        "qty":  100,
        "inspectDate":  "2027-01-15",
        "lotNo":  "",
        "done":  false
    }
]
;

  const MIGRATED_COATING_2701 = [
    { id: 'coat_2701_01', date: '2027-01-04', line: '유도등반', name: '복벽소', side: '', qty: 500, inspectDate: '1/8', done: false, doneDate: '', note: '', requestId: '' }
  ];

  function normKey(lineName, dateStr, name, qty) {
    const l = String(lineName || '').trim();
    const d = String(dateStr || '').trim();
    const n = String(name || '').replace(/\s+/g, '').trim().toLowerCase();
    const q = Number(qty) || 0;
    return l + '|' + d + '|' + n + '|' + q;
  }

  function runMigration(ctx) {
    const c = ctx || {};
    const appState = c.state || (typeof state !== 'undefined' ? state : null);
    const guestCheck = c.isGuestReadOnly || (typeof isGuestReadOnly === 'function' ? isGuestReadOnly : null);
    const saveIssueFn = c.saveCalIssueCustomToDb || (typeof saveCalIssueCustomToDb === 'function' ? saveCalIssueCustomToDb : null);
    const renderAttFn = c.renderAttendanceModule || (typeof renderAttendanceModule === 'function' ? renderAttendanceModule : null);
    const toastFn = c.showToast || (typeof showToast === 'function' ? showToast : null);

    if (guestCheck && guestCheck(false)) return 0;
    if (!appState) return 0;
    if (!Array.isArray(appState.calIssueCustomItems)) appState.calIssueCustomItems = [];
    try {
      if (localStorage.getItem(MIG_DONE_KEY) === '1' && appState.calIssueCustomItems.length > 0) return 0;
    } catch (e) { /* ignore */ }

    const existingMap = new Map();
    appState.calIssueCustomItems.forEach(it => {
      if (!it) return;
      existingMap.set(normKey(it.lineName || it.line, it.dateStr || it.date, it.name, it.qty), it);
    });

    let addedIssue = 0;
    let fixedLine = 0;
    const pblPattern = /중계기|발신기|경종|동조기|시각동기|시각비동기|표시등|혼앤스트로브|외작|표시면/;
    appState.calIssueCustomItems.forEach(it => {
      if (!it) return;
      if ((it.lineName === '감지기반' || it.lineName === '유도등반') && pblPattern.test(String(it.name || ''))) {
        it.lineName = 'PBL류';
        fixedLine += 1;
      }
    });
    const doneKeySet = new Map();
    const baseTs = 1798076000000;
    MIGRATED_ISSUE_ITEMS.forEach((src, idx) => {
      const k = normKey(src.lineName, src.dateStr, src.name, src.qty);
      if (src.done) doneKeySet.set(k, src.dateStr || '');
      if (existingMap.has(k)) return;
      const newObj = {
        id: 'cissue_mig2612_' + String(idx + 1).padStart(3, '0'),
        batchId: 'cbatch_mig2612_' + String(src.dateStr || '').replace(/-/g, ''),
        lineName: src.lineName,
        inspectDate: src.inspectDate || '',
        lotNo: src.lotNo || '',
        name: src.name,
        qty: Number(src.qty) || 0,
        dateStr: src.dateStr,
        sourceDate: src.dateStr,
        createdAt: baseTs + idx
      };
      existingMap.set(k, newObj);
      appState.calIssueCustomItems.push(newObj);
      addedIssue += 1;
    });

    if (addedIssue > 0 || fixedLine > 0) {
      try {
        localStorage.setItem('pms_cal_issue_custom_v1', JSON.stringify(appState.calIssueCustomItems));
      } catch (e) { /* ignore */ }
      if (saveIssueFn) {
        saveIssueFn();
      }
    }

    let addedCoat = 0;
    let updatedDone = 0;
    if (window.CoatingPlanModule) {
      if (typeof window.CoatingPlanModule.syncFromIssueItems === 'function') {
        window.CoatingPlanModule.syncFromIssueItems(appState.calIssueCustomItems || []);
      }
      const coatItems = window.CoatingPlanModule.getItems ? window.CoatingPlanModule.getItems() : [];
      MIGRATED_COATING_2701.forEach(cItem => {
        if (!coatItems.some(x => x && x.id === cItem.id)) {
          coatItems.push({ ...cItem });
          addedCoat += 1;
        }
      });

      const reqIdToDoneDate = new Map();
      appState.calIssueCustomItems.forEach(it => {
        if (!it || !it.id) return;
        const k = normKey(it.lineName || it.line, it.dateStr || it.date, it.name, it.qty);
        if (doneKeySet.has(k)) {
          reqIdToDoneDate.set(String(it.id), doneKeySet.get(k));
        }
      });

      coatItems.forEach(cItem => {
        if (!cItem || cItem.done) return;
        const matchDoneDate = (cItem.requestId && reqIdToDoneDate.has(String(cItem.requestId)))
          ? reqIdToDoneDate.get(String(cItem.requestId))
          : null;
        if (matchDoneDate !== null) {
          cItem.pbaDone = true;
          cItem.botDone = true;
          if (cItem.sideMode === '양면') cItem.topDone = true;
          cItem.done = true;
          cItem.doneDate = cItem.doneDate || matchDoneDate || cItem.date || '';
          updatedDone += 1;
        }
      });

      if ((addedIssue > 0 || fixedLine > 0 || addedCoat > 0 || updatedDone > 0) && typeof window.CoatingPlanModule.saveToDb === 'function') {
        window.CoatingPlanModule.saveToDb(true);
      }
      if (typeof window.CoatingPlanModule.render === 'function' && document.getElementById('tab-coating-plan')?.classList.contains('active')) {
        window.CoatingPlanModule.render();
      }
    }

    if (renderAttFn && appState.currentTab === 'tab-attendance' && appState.calendarMode === 'issue') {
      renderAttFn();
    }

    if (c.isFirestoreActive) {
      try {
        localStorage.setItem(MIG_DONE_KEY, '1');
      } catch (e) { /* ignore */ }
    }

    if ((addedIssue > 0 || fixedLine > 0 || addedCoat > 0 || updatedDone > 0) && toastFn) {
      toastFn('12월~27년 1월 데이터(' + appState.calIssueCustomItems.length + '건)가 반영되었습니다.');
    }
    return addedIssue + fixedLine + addedCoat + updatedDone;
  }

  window.runSheetMigration2612 = runMigration;
})();