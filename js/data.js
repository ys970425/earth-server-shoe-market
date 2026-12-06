/* 지구 서버 신발 시장 — 정적 게임 데이터
 * 자료(PRD/재료표)가 없어서 가격·환경점수는 [임시값]이다. docs/plan.md, docs/report.md 참고.
 */
(function () {
  'use strict';

  var PARTS = [
    { id: 'sole', name: '밑창', desc: '신발의 바닥. 마모와 접지력을 맡아요.' },
    { id: 'body', name: '몸체', desc: '신발의 얼굴. 색과 질감이 가장 크게 보여요.' },
    { id: 'insole', name: '깔창', desc: '발이 닿는 안쪽. 크록스에서는 밖으로 보여요.' },
    { id: 'lace', name: '끈', desc: '운동화끈. 크록스에서는 지비츠·리본으로 달려요.' }
  ];

  var GRADES = [
    { id: 'basic', name: '일반', unlockRound: 1, color: '#a9b0ba', note: '싸고 흔한 재료' },
    { id: 'recycle', name: '재활용', unlockRound: 2, color: '#49c2a0', note: '버려진 것을 다시 쓴 재료' },
    { id: 'eco', name: '친환경', unlockRound: 3, color: '#9bdc63', note: '지구를 생각한 재료' }
  ];

  var MATERIALS = [
    /* ---------- 일반 (1차 해금) ---------- */
    { id: 'sole_rubber', part: 'sole', grade: 'basic', name: '고무밑창', price: 25, env: 5, pattern: 'flat',
      palette: { base: '#6f6f6f', dark: '#4b4b4b', light: '#8d8d8d', accent: '#383838' },
      desc: '흔하고 튼튼하지만, 새 고무를 만들어야 해요.' },
    { id: 'sole_plastic', part: 'sole', grade: 'basic', name: '플라스틱밑창', price: 18, env: 3, pattern: 'flat',
      palette: { base: '#7d7f86', dark: '#55575d', light: '#a0a2a8', accent: '#45474c' },
      desc: '가장 싼 밑창. 가볍지만 잘 닳아요.' },
    { id: 'body_cotton', part: 'body', grade: 'basic', name: '면직물', price: 35, env: 8, pattern: 'woven',
      palette: { base: '#b6a58a', dark: '#8c7d66', light: '#d2c3a8', accent: '#6f6250' },
      desc: '무난한 천. 값이 싸고 익숙한 질감이에요.' },
    { id: 'body_syn', part: 'body', grade: 'basic', name: '합성가죽', price: 30, env: 4, pattern: 'flat',
      palette: { base: '#8d7f7a', dark: '#665b57', light: '#a99b95', accent: '#4f4643' },
      desc: '번들거리는 합성 소재. 싸게 보이는 광택이 있어요.' },
    { id: 'insole_sponge', part: 'insole', grade: 'basic', name: '스펀지깔창', price: 15, env: 4, pattern: 'flat',
      palette: { base: '#c9b98f', dark: '#a3946f', light: '#e0d2ab', accent: '#8a7c5b' },
      desc: '푹신하지만 금방 눌러붙는 스펀지예요.' },
    { id: 'insole_paper', part: 'insole', grade: 'basic', name: '종이깔창', price: 12, env: 6, pattern: 'paper',
      palette: { base: '#cbbd9b', dark: '#a49574', light: '#e2d6b5', accent: '#8a7c5e' },
      desc: '종이를 눌러 만든 깔창. 땀에 약해요.' },
    { id: 'lace_cotton', part: 'lace', grade: 'basic', name: '면끈', price: 10, env: 6, pattern: 'woven',
      palette: { base: '#aebbc9', dark: '#8594a4', light: '#d3dde7', accent: '#6b7a8b' },
      desc: '어디서나 볼 수 있는 평범한 면끈이에요.' },
    { id: 'lace_poly', part: 'lace', grade: 'basic', name: '폴리에스터끈', price: 8, env: 3, pattern: 'flat',
      palette: { base: '#b9c0c9', dark: '#8c939c', light: '#d5dbe2', accent: '#6d747c' },
      desc: '가장 싼 끈. 반짝이지 않는 회색빛이에요.' },

    /* ---------- 재활용 (2차 해금) ---------- */
    { id: 'sole_regum', part: 'sole', grade: 'recycle', name: '재생고무밑창', price: 50, env: 18, pattern: 'speckle',
      palette: { base: '#4f8a78', dark: '#356455', light: '#6fae99', accent: '#284f43' },
      desc: '버려진 고무를 다시 굳혀 만든 밑창이에요.' },
    { id: 'sole_tire', part: 'sole', grade: 'recycle', name: '폐타이어밑창', price: 60, env: 22, pattern: 'speckle',
      palette: { base: '#5a5f66', dark: '#3c4045', light: '#7b8189', accent: '#2c2f33' },
      desc: '폐타이어를 잘라 쓴 밑창. 튼튼하고 무늬가 살아 있어요.' },
    { id: 'body_canvas', part: 'body', grade: 'recycle', name: '재활용캔버스', price: 55, env: 20, pattern: 'speckle',
      palette: { base: '#6b9aa0', dark: '#4b7277', light: '#8bbcc0', accent: '#36575b' },
      desc: '쓰던 천을 씻어 다시 짠 캔버스예요.' },
    { id: 'body_pet', part: 'body', grade: 'recycle', name: '폐페트병원단', price: 58, env: 22, pattern: 'speckle',
      palette: { base: '#5f8fb5', dark: '#436b8a', light: '#82b3d6', accent: '#325268' },
      desc: '페트병을 녹여 실로 만든 원단. 파란 알갱이가 보여요.' },
    { id: 'insole_refoam', part: 'insole', grade: 'recycle', name: '재활용스펀지', price: 35, env: 15, pattern: 'speckle',
      palette: { base: '#8fae93', dark: '#6a8a6e', light: '#aecdb1', accent: '#527056' },
      desc: '버린 스펀지를 모아 만든 깔창이에요.' },
    { id: 'insole_wastepaper', part: 'insole', grade: 'recycle', name: '폐지압축깔창', price: 30, env: 18, pattern: 'speckle',
      palette: { base: '#a89b7a', dark: '#82775c', light: '#c7bb98', accent: '#655c46' },
      desc: '폐지를 꾹 눌러 단단하게 만든 깔창이에요.' },
    { id: 'lace_recycle', part: 'lace', grade: 'recycle', name: '재활용면끈', price: 28, env: 16, pattern: 'speckle',
      palette: { base: '#7fa89a', dark: '#5b8275', light: '#a3c9bb', accent: '#446357' },
      desc: '남은 실을 이어 짠 끈. 색이 조금씩 달라요.' },
    { id: 'lace_net', part: 'lace', grade: 'recycle', name: '폐그물끈', price: 32, env: 20, pattern: 'speckle',
      palette: { base: '#5f8f9c', dark: '#436a75', light: '#83b3c0', accent: '#325159' },
      desc: '버려진 어망을 다시 엮은 끈이에요.' },

    /* ---------- 친환경 (3차 해금) ---------- */
    { id: 'sole_natural', part: 'sole', grade: 'eco', name: '천연고무밑창', price: 90, env: 32, pattern: 'grain',
      palette: { base: '#b98d5a', dark: '#8f6a40', light: '#d6ac79', accent: '#6f5232' },
      desc: '나무에서 난 천연 고무. 자연으로 돌아가요.' },
    { id: 'sole_cork', part: 'sole', grade: 'eco', name: '코르크밑창', price: 100, env: 36, pattern: 'cork',
      palette: { base: '#c9a56d', dark: '#9c7c4b', light: '#e0c493', accent: '#7a5f38' },
      desc: '코르크 나무 껍질을 눌러 만든 가볍고 따뜻한 밑창이에요.' },
    { id: 'body_organic', part: 'body', grade: 'eco', name: '유기농면', price: 95, env: 34, pattern: 'grain',
      palette: { base: '#e0cfa8', dark: '#b6a47d', light: '#f2e4c4', accent: '#8f7f5e' },
      desc: '농약 없이 기른 면. 색이 은은하고 고와요.' },
    { id: 'body_vegan', part: 'body', grade: 'eco', name: '식물성가죽', price: 110, env: 38, pattern: 'grain',
      palette: { base: '#a8795a', dark: '#7d563e', light: '#c69a7b', accent: '#60402c' },
      desc: '식물에서 얻은 가죽. 동물을 해치지 않아요.' },
    { id: 'insole_cork', part: 'insole', grade: 'eco', name: '코르크깔창', price: 70, env: 35, pattern: 'cork',
      palette: { base: '#d3b07a', dark: '#a58555', light: '#e8cd9d', accent: '#81663e' },
      desc: '코르크 알갱이가 발을 편안하게 받쳐 줘요.' },
    { id: 'insole_latex', part: 'insole', grade: 'eco', name: '천연라텍스깔창', price: 75, env: 33, pattern: 'grain',
      palette: { base: '#cdbd8e', dark: '#a3936b', light: '#e6d9b2', accent: '#7f7150' },
      desc: '고무나무 수액으로 만든 말랑한 깔창이에요.' },
    { id: 'lace_bamboo', part: 'lace', grade: 'eco', name: '대나무섬유끈', price: 55, env: 30, pattern: 'grain',
      palette: { base: '#c2b184', dark: '#97885f', light: '#ddcfa6', accent: '#756a49' },
      desc: '빨리 자라는 대나무로 만든 끈이에요.' },
    { id: 'lace_organic', part: 'lace', grade: 'eco', name: '유기농면끈', price: 60, env: 34, pattern: 'grain',
      palette: { base: '#e3d6b7', dark: '#b8a98a', light: '#f4e9cf', accent: '#918367' },
      desc: '유기농 면을 꼬아 만든 부드러운 끈이에요.' }
  ];

  var SHOE_TYPES = [
    { id: 'sneakers', name: '운동화', short: '운동화', cols: 3,
      desc: '가장 익숙한 신발. 끈이 또렷하게 보여요.' },
    { id: 'crocs', name: '크록스', short: '크록스', cols: 3,
      desc: '구멍 사이로 깔창이 보이고, 끈은 지비츠처럼 달려요.' },
    { id: 'dress_m', name: '남성 구두', short: '남성 구두', cols: 3,
      desc: '낮고 각진 구두. 몸체 질감이 크게 보여요.' },
    { id: 'dress_w', name: '여성 구두', short: '여성 구두', cols: 3,
      desc: '굽이 있는 구두. 끈은 리본처럼 달려요.' }
  ];

  var RULES = {
    teamCount: 6,
    initialCapital: 600,      /* [임시값] */
    laborCost: 60,            /* [임시값] */
    markup: 1.5,              /* [임시값] 판매가 = (재료비+제작비) × 1.5 */
    subsidy: 500,             /* 원문 73번 */
    startGauge: 28,           /* 원문 67번 */
    movementBonus: 4,         /* [임시값] */
    gaugeBase: 50,            /* [임시값] */
    gaugeDivisor: 15,         /* [임시값] */
    timerDefault: 300,        /* [임시값] 5분 */
    defaultPassword: '1234',  /* [임시값] 원문은 비밀번호 가림 */
    maxRounds: 3
  };

  var TEAM_COLORS = ['#67e8f9', '#a78bfa', '#fbbf24', '#fb7185', '#4ade80', '#f97316'];

  function materialById(id) {
    for (var i = 0; i < MATERIALS.length; i++) if (MATERIALS[i].id === id) return MATERIALS[i];
    return null;
  }
  function materialsFor(part) {
    return MATERIALS.filter(function (m) { return m.part === part; });
  }
  function gradeById(id) {
    for (var i = 0; i < GRADES.length; i++) if (GRADES[i].id === id) return GRADES[i];
    return null;
  }
  function partById(id) {
    for (var i = 0; i < PARTS.length; i++) if (PARTS[i].id === id) return PARTS[i];
    return null;
  }
  function shoeTypeById(id) {
    for (var i = 0; i < SHOE_TYPES.length; i++) if (SHOE_TYPES[i].id === id) return SHOE_TYPES[i];
    return null;
  }
  function defaultParts(typeId) {
    var t = typeId || 'sneakers';
    var base = 'basic';
    return {
      sole: 'sole_rubber',
      body: t === 'dress_w' ? 'body_syn' : 'body_cotton',
      insole: 'insole_sponge',
      lace: 'lace_cotton'
    };
  }
  function defaultTeamName(i) { return (i + 1) + '모둠'; }

  window.MH_DATA = {
    PARTS: PARTS,
    GRADES: GRADES,
    MATERIALS: MATERIALS,
    SHOE_TYPES: SHOE_TYPES,
    RULES: RULES,
    TEAM_COLORS: TEAM_COLORS,
    materialById: materialById,
    materialsFor: materialsFor,
    gradeById: gradeById,
    partById: partById,
    shoeTypeById: shoeTypeById,
    defaultParts: defaultParts,
    defaultTeamName: defaultTeamName
  };
})();
