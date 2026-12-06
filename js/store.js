/* 지구 서버 신발 시장 — 데이터 읽기·쓰기 단일 창구
 * 지금은 브라우저 저장소(localStorage) 시험용 모드.
 * 나중에 Supabase로 바꿀 때는 이 파일의 backend.mode 와 callServer()만 고치면 된다.
 */
(function () {
  'use strict';

  var D = window.MH_DATA;
  var R = D.RULES;
  var STORAGE_KEY = 'mh_state_v1';
  var DEVICE_KEY = 'mh_device_v1';
  var SESSION_KEY = 'mh_session_v1';
  var CHANNEL_NAME = 'mh_market_channel';

  var listeners = [];
  var channel = null;
  try { if ('BroadcastChannel' in window) channel = new BroadcastChannel(CHANNEL_NAME); } catch (e) { channel = null; }

  /* ------------------------------------------------------------------ *
   * Supabase 연결부 (지금은 실제 연결하지 않음)
   * supabase/schema.sql 의 mh_market_action(...) 함수 하나가
   * 돈·재고·투표를 한 트랜잭션으로 처리하도록 설계되어 있다.
   * ------------------------------------------------------------------ */
  var backend = {
    mode: 'local', /* 'local' → 'supabase' 로 바꾸면 서버 호출 경로를 탄다 */
    supabase: { url: '', anonKey: '' },
    callServer: function (action, payload) {
      /* 실제 연결 예시:
       * return window.supabase
       *   .createClient(backend.supabase.url, backend.supabase.anonKey)
       *   .rpc('mh_market_action', { p_action: action, p_payload: payload });
       */
      return Promise.resolve({ ok: false, offline: true, action: action, payload: payload });
    }
  };

  function uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }
  function now() { return Date.now(); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function won(n) { return Math.round(n); }

  function getDeviceId() {
    var id = null;
    try { id = localStorage.getItem(DEVICE_KEY); } catch (e) { id = null; }
    if (!id) {
      id = uid('dev');
      try { localStorage.setItem(DEVICE_KEY, id); } catch (e) { /* 저장 못 해도 진행 */ }
    }
    return id;
  }

  function defaultState() {
    var teams = [];
    for (var i = 0; i < R.teamCount; i++) {
      teams.push({
        id: i + 1,
        name: D.defaultTeamName(i),
        color: D.TEAM_COLORS[i],
        logo: null,
        logoName: '',
        leaderId: null,
        principle: '',
        layout: { items: {} },
        cart: [],
        money: R.initialCapital,
        createdAt: now()
      });
    }
    return {
      version: 1,
      createdAt: now(),
      settings: {
        teacherPassword: R.defaultPassword,
        currentRound: 1,
        roundPhase: 'craft',
        envPublic: false,
        timer: { seconds: R.timerDefault, running: false, endsAt: 0, remaining: R.timerDefault },
        lastSaved: now()
      },
      teams: teams,
      students: [],
      devices: {},
      shoes: [],
      transactions: [],
      votes: [],
      rounds: [],
      movements: [],
      interventions: [],
      earth: { gauge: R.startGauge, expected: R.startGauge, history: [] }
    };
  }

  var state = null;

  function mergeDefaults(loaded) {
    var base = defaultState();
    if (!loaded || typeof loaded !== 'object') return base;
    /* 빠진 최상위 키 보충 */
    Object.keys(base).forEach(function (k) {
      if (loaded[k] === undefined) loaded[k] = base[k];
    });
    Object.keys(base.settings).forEach(function (k) {
      if (loaded.settings[k] === undefined) loaded.settings[k] = base.settings[k];
    });
    if (!Array.isArray(loaded.teams) || loaded.teams.length !== R.teamCount) {
      loaded.teams = base.teams;
    } else {
      loaded.teams.forEach(function (t, i) {
        if (t.money === undefined) t.money = R.initialCapital;
        if (!t.layout) t.layout = { items: {} };
        if (!t.cart) t.cart = [];
        if (t.color === undefined) t.color = D.TEAM_COLORS[i];
      });
    }
    if (!loaded.earth) loaded.earth = base.earth;
    return loaded;
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) {
      state = defaultState();
      persist(false);
    } else {
      try { state = mergeDefaults(JSON.parse(raw)); }
      catch (e) { state = defaultState(); persist(false); }
    }
    return state;
  }

  function persist(broadcast) {
    if (!state) return;
    state.settings.lastSaved = now();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* 용량 초과 등 */ }
    if (broadcast !== false) {
      notify('local');
      if (channel) {
        try { channel.postMessage({ type: 'changed', at: now() }); } catch (e) { /* 무시 */ }
      }
    }
  }

  function notify(source) {
    for (var i = 0; i < listeners.length; i++) {
      try { listeners[i](state, source); } catch (e) { /* 화면 하나가 죽어도 나머지는 유지 */ }
    }
  }

  function reloadFromStorage(source) {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (!raw) return;
    try { state = mergeDefaults(JSON.parse(raw)); } catch (e) { return; }
    notify(source);
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      var idx = listeners.indexOf(fn);
      if (idx >= 0) listeners.splice(idx, 1);
    };
  }

  window.addEventListener('storage', function (e) {
    if (e.key === STORAGE_KEY) reloadFromStorage('storage');
  });
  if (channel) {
    channel.addEventListener('message', function (e) {
      if (e.data && e.data.type === 'changed') reloadFromStorage('channel');
    });
  }

  /* ---------------- 세션 ---------------- */
  function getSession() {
    try {
      var raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (e) { return null; }
  }
  function setSession(s) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) { /* 무시 */ }
  }
  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* 무시 */ }
  }

  function validateSession() {
    var s = getSession();
    if (!s) return null;
    if (s.role === 'teacher') return s;
    var st = getStudent(s.studentId);
    if (!st) { clearSession(); return null; }
    s.teamId = st.teamId;
    s.name = st.name;
    s.gender = st.gender || s.gender;
    setSession(s);
    return s;
  }

  /* ---------------- 기본 조회 ---------------- */
  function getState() { return state; }
  function getTeam(id) {
    id = Number(id);
    for (var i = 0; i < state.teams.length; i++) if (state.teams[i].id === id) return state.teams[i];
    return null;
  }
  function getStudent(id) {
    for (var i = 0; i < state.students.length; i++) if (state.students[i].id === id) return state.students[i];
    return null;
  }
  function getStudentsByTeam(teamId) {
    return state.students.filter(function (s) { return s.teamId === Number(teamId); });
  }
  function getShoe(id) {
    for (var i = 0; i < state.shoes.length; i++) if (state.shoes[i].id === id) return state.shoes[i];
    return null;
  }
  function getTeamShoes(teamId) {
    return state.shoes.filter(function (s) { return s.teamId === Number(teamId); });
  }
  function getUnsoldShoes(teamId) {
    return state.shoes.filter(function (s) { return s.teamId === Number(teamId) && !s.sold; });
  }
  function currentRound() { return state.settings.currentRound; }
  function isTeacher() {
    var s = getSession();
    return !!(s && s.role === 'teacher');
  }
  function isMaterialUnlocked(material) {
    if (!material) return false;
    var g = D.gradeById(material.grade);
    return !!(g && g.unlockRound <= currentRound());
  }
  function envScoreOfParts(parts) {
    var total = 0;
    D.PARTS.forEach(function (p) {
      var m = D.materialById(parts[p.id]);
      if (m) total += m.env;
    });
    return total;
  }
  function materialCostOfParts(parts) {
    var total = 0;
    D.PARTS.forEach(function (p) {
      var m = D.materialById(parts[p.id]);
      if (m) total += m.price;
    });
    return total;
  }
  function priceOfCost(cost) {
    return won(cost * R.markup);
  }

  /* ---------------- 로그인 / 명단 ---------------- */
  function loginStudent(opts) {
    var teamId = Number(opts.teamId);
    var team = getTeam(teamId);
    if (!team) throw new Error('모둠을 찾을 수 없어요.');
    var gender = opts.gender === 'female' ? 'female' : 'male';
    var student = null;

    if (opts.studentId) student = getStudent(opts.studentId);
    if (!student && opts.name) {
      var name = String(opts.name).trim();
      if (!name) throw new Error('이름을 입력해 주세요.');
      /* 같은 모둠에 같은 이름이 이미 있으면 그 학생으로 들어간다 */
      for (var i = 0; i < state.students.length; i++) {
        if (state.students[i].teamId === teamId && state.students[i].name === name) {
          student = state.students[i];
          break;
        }
      }
      if (!student) {
        student = { id: uid('stu'), name: name, teamId: teamId, gender: gender, createdAt: now() };
        state.students.push(student);
      }
    }
    if (!student) throw new Error('이름을 골라 주세요.');

    student.gender = gender;
    student.lastLoginAt = now();

    var deviceId = getDeviceId();
    state.devices[deviceId] = { studentId: student.id, teamId: teamId, at: now() };

    if (!team.leaderId || !getStudent(team.leaderId)) team.leaderId = student.id;

    var session = {
      role: 'student', studentId: student.id, teamId: teamId,
      name: student.name, gender: gender, deviceId: deviceId, at: now()
    };
    setSession(session);
    persist();
    return session;
  }

  function loginTeacher(password) {
    if (String(password) !== String(state.settings.teacherPassword)) {
      throw new Error('비밀번호가 맞지 않아요.');
    }
    var session = { role: 'teacher', at: now(), deviceId: getDeviceId() };
    setSession(session);
    return session;
  }

  function logout() {
    var s = getSession();
    if (s && s.deviceId && state.devices[s.deviceId]) delete state.devices[s.deviceId];
    clearSession();
    persist();
  }

  function registerRoster(teamId, names) {
    teamId = Number(teamId);
    var list = names.map(function (n) { return String(n).trim(); }).filter(Boolean);
    var existing = getStudentsByTeam(teamId);
    var kept = [];
    list.forEach(function (name) {
      var found = null;
      for (var i = 0; i < existing.length; i++) {
        if (existing[i].name === name) { found = existing[i]; break; }
      }
      if (!found) {
        found = { id: uid('stu'), name: name, teamId: teamId, gender: null, createdAt: now() };
        state.students.push(found);
      }
      kept.push(found);
    });
    /* 목록에서 빠진 학생과 그 기기 연결 제거 */
    existing.forEach(function (s) {
      if (kept.indexOf(s) < 0) removeStudentInternal(s.id);
    });
    var team = getTeam(teamId);
    if (team.leaderId && !getStudent(team.leaderId)) team.leaderId = kept[0] ? kept[0].id : null;
    if (!team.leaderId && kept[0]) team.leaderId = kept[0].id;
    persist();
  }

  function removeStudentInternal(studentId) {
    state.students = state.students.filter(function (s) { return s.id !== studentId; });
    Object.keys(state.devices).forEach(function (dev) {
      if (state.devices[dev].studentId === studentId) delete state.devices[dev];
    });
    state.teams.forEach(function (t) {
      if (t.leaderId === studentId) t.leaderId = null;
    });
    state.votes = state.votes.filter(function (v) { return v.voterId !== studentId; });
    var sess = getSession();
    if (sess && sess.studentId === studentId) clearSession();
  }

  function deleteStudent(studentId) {
    removeStudentInternal(studentId);
    persist();
  }

  function resetStudent(studentId) {
    Object.keys(state.devices).forEach(function (dev) {
      if (state.devices[dev].studentId === studentId) delete state.devices[dev];
    });
    var sess = getSession();
    if (sess && sess.studentId === studentId) clearSession();
    var st = getStudent(studentId);
    if (st) st.lastLoginAt = null;
    persist();
  }

  function resetAllDevices() {
    state.devices = {};
    var sess = getSession();
    if (sess && sess.role === 'student') clearSession();
    persist();
  }

  function resetAllDevices() {
    state.devices = {};
    var sess = getSession();
    if (sess && sess.role === 'student') clearSession();
    persist();
  }

  function setStudentGender(studentId, gender) {
    var st = getStudent(studentId);
    if (st) { st.gender = gender; persist(); }
  }

  function setTeamName(teamId, name) {
    var team = getTeam(teamId);
    if (!team) return;
    team.name = String(name).trim() || D.defaultTeamName(teamId - 1);
    persist();
  }
  function setTeamLogo(teamId, dataUrl, fileName) {
    var team = getTeam(teamId);
    if (!team) return;
    team.logo = dataUrl || null;
    team.logoName = fileName || '';
    persist();
  }
  function setTeamPrinciple(teamId, text) {
    var team = getTeam(teamId);
    if (!team) return;
    team.principle = String(text).slice(0, 200);
    persist();
  }
  function setTeamLeader(teamId, studentId) {
    var team = getTeam(teamId);
    if (!team) return;
    if (studentId && getStudent(studentId)) team.leaderId = studentId;
    else team.leaderId = null;
    persist();
  }
  function setTeacherPassword(pw) {
    pw = String(pw || '').trim();
    if (pw.length < 4) throw new Error('비밀번호는 4글자 이상으로 해 주세요.');
    state.settings.teacherPassword = pw;
    persist();
  }

  /* ---------------- 공방 / 신발 ---------------- */
  function normalizeParts(parts) {
    var out = {};
    D.PARTS.forEach(function (p) { out[p.id] = parts && parts[p.id]; });
    return out;
  }
  function validateParts(parts, typeId) {
    if (!D.shoeTypeById(typeId)) throw new Error('신발 종류를 골라 주세요.');
    var normalized = {};
    for (var i = 0; i < D.PARTS.length; i++) {
      var p = D.PARTS[i];
      var m = D.materialById(parts && parts[p.id]);
      if (!m || m.part !== p.id) throw new Error(p.name + ' 재료를 골라 주세요.');
      if (!isMaterialUnlocked(m)) throw new Error(m.name + '은(는) 아직 잠겨 있어요.');
      normalized[p.id] = m.id;
    }
    return normalized;
  }

  function notifyServer(action, payload) {
    if (backend.mode === 'supabase') {
      var p = backend.callServer(action, payload);
      if (p && typeof p.catch === 'function') p.catch(function () { /* 실제 연결 시 오류 처리 */ });
    }
  }

  function craftShoe(teamId, typeId, parts) {
    teamId = Number(teamId);
    var team = getTeam(teamId);
    if (!team) throw new Error('모둠을 찾을 수 없어요.');
    var normalized = validateParts(parts, typeId);
    var materialCost = materialCostOfParts(normalized);
    var cost = materialCost + R.laborCost;
    if (team.money < cost) throw new Error('잔액이 부족해요. 필요한 금액: ' + cost + 'M');
    notifyServer('craft', { team_id: teamId, type_id: typeId, parts: normalized });
    team.money = won(team.money - cost);
    var shoe = {
      id: uid('shoe'),
      teamId: teamId,
      typeId: typeId,
      parts: normalized,
      materialCost: materialCost,
      cost: cost,
      price: priceOfCost(cost),
      env: envScoreOfParts(normalized),
      round: currentRound(),
      sold: false,
      soldRound: null,
      buyerId: null,
      createdAt: now()
    };
    state.shoes.push(shoe);
    persist();
    return shoe;
  }

  function editShoeDesign(shoeId, typeId, parts) {
    var shoe = getShoe(shoeId);
    if (!shoe) throw new Error('신발을 찾을 수 없어요.');
    if (shoe.sold) throw new Error('이미 팔린 신발은 고칠 수 없어요.');
    if (currentRound() !== R.maxRounds) throw new Error('디자인 수정은 3차 시장에서만 할 수 있어요.');
    var normalized = validateParts(parts, typeId);
    var team = getTeam(shoe.teamId);
    var materialCost = materialCostOfParts(normalized);
    var cost = materialCost + R.laborCost;
    var diff = cost - shoe.cost;
    if (diff > 0 && team.money < diff) throw new Error('재료 차액이 부족해요. 필요한 금액: ' + diff + 'M');
    notifyServer('design_edit', { shoe_id: shoe.id, type_id: typeId, parts: normalized });
    team.money = won(team.money - diff);
    shoe.typeId = typeId;
    shoe.parts = normalized;
    shoe.materialCost = materialCost;
    shoe.cost = cost;
    shoe.price = priceOfCost(cost);
    shoe.env = envScoreOfParts(normalized);
    shoe.editedRound = currentRound();
    persist();
    return shoe;
  }

  function saveLobbyLayout(teamId, items) {
    var team = getTeam(teamId);
    if (!team) return;
    team.layout = { items: items || {} };
    persist();
  }

  /* ---------------- 장바구니 ---------------- */
  function addToCart(teamId, shoeId) {
    var team = getTeam(teamId);
    var shoe = getShoe(shoeId);
    if (!team || !shoe) throw new Error('신발을 찾을 수 없어요.');
    if (shoe.sold) throw new Error('이미 팔린 신발이에요.');
    if (shoe.teamId === Number(teamId)) throw new Error('우리 모둠 신발은 살 수 없어요.');
    if (team.cart.indexOf(shoeId) >= 0) return;
    team.cart.push(shoeId);
    persist();
  }
  function removeFromCart(teamId, shoeId) {
    var team = getTeam(teamId);
    if (!team) return;
    team.cart = team.cart.filter(function (id) { return id !== shoeId; });
    persist();
  }
  function clearCart(teamId) {
    var team = getTeam(teamId);
    if (!team) return;
    team.cart = [];
    persist();
  }

  /* ---------------- 구매 / 투표 (동시성 방어) ---------------- */
  function localPurchase(payload) {
    var shoeId = payload.shoeId;
    var buyerId = payload.buyerId;
    var round = currentRound();
    var shoe = getShoe(shoeId);
    var buyer = getStudent(buyerId);
    if (!shoe) return { ok: false, error: '신발을 찾을 수 없어요.' };
    if (!buyer) return { ok: false, error: '구매자를 찾을 수 없어요.' };
    if (shoe.sold) return { ok: false, error: '방금 팔린 신발이에요. 새로고침해 주세요.' };
    if (shoe.teamId === buyer.teamId) return { ok: false, error: '우리 모둠 신발은 살 수 없어요.' };
    var seller = getTeam(shoe.teamId);
    if (!seller) return { ok: false, error: '판매 모둠을 찾을 수 없어요.' };
    shoe.sold = true;
    shoe.soldRound = round;
    shoe.buyerId = buyerId;
    shoe.soldAt = now();
    var tx = {
      id: uid('tx'), round: round, shoeId: shoe.id,
      sellerTeamId: shoe.teamId, buyerTeamId: buyer.teamId, buyerId: buyerId,
      price: shoe.price, cost: shoe.cost, profit: won(shoe.price - shoe.cost),
      env: shoe.env, at: now()
    };
    state.transactions.push(tx);
    seller.money = won(seller.money + shoe.price);
    /* 팔린 신발은 모든 장바구니에서 제거 */
    state.teams.forEach(function (t) {
      t.cart = t.cart.filter(function (id) { return id !== shoe.id; });
    });
    persist();
    return { ok: true, transaction: tx };
  }

  function localVote(payload) {
    var round = payload.round || currentRound();
    var voter = getStudent(payload.voterId);
    var target = getTeam(payload.teamId);
    if (!voter) return { ok: false, error: '학생을 찾을 수 없어요.' };
    if (!target) return { ok: false, error: '모둠을 찾을 수 없어요.' };
    if (voter.teamId === target.id) return { ok: false, error: '우리 모둠에는 투표할 수 없어요.' };
    var already = state.votes.some(function (v) {
      return v.round === round && v.voterId === voter.id;
    });
    if (already) return { ok: false, error: '이번 차수에는 이미 투표했어요.' };
    state.votes.push({
      id: uid('vote'), round: round, voterId: voter.id,
      voterTeamId: voter.teamId, teamId: target.id, at: now()
    });
    persist();
    return { ok: true };
  }

  function serverOrLocal(action, payload, localFn) {
    if (backend.mode === 'supabase') {
      /* 실제 연결 시에는 이 호출의 결과를 쓴다.
       * 지금은 연결하지 않았으므로 서버 호출부만 거쳐 로컬 시험 동작으로 넘어간다. */
      var p = backend.callServer(action, payload);
      if (p && typeof p.catch === 'function') p.catch(function () { /* 실제 연결 시 오류 처리 */ });
    }
    return localFn(payload);
  }

  function purchase(payload) {
    return serverOrLocal('purchase', payload, localPurchase);
  }
  function castVote(payload) {
    return serverOrLocal('vote', payload, localVote);
  }
  function hasVoted(studentId, round) {
    round = round || currentRound();
    return state.votes.some(function (v) { return v.round === round && v.voterId === studentId; });
  }
  function votesFor(round) {
    round = round || currentRound();
    var map = {};
    state.teams.forEach(function (t) { map[t.id] = 0; });
    state.votes.forEach(function (v) { if (v.round === round) map[v.teamId] = (map[v.teamId] || 0) + 1; });
    return map;
  }
  function myVote(studentId, round) {
    round = round || currentRound();
    for (var i = 0; i < state.votes.length; i++) {
      if (state.votes[i].round === round && state.votes[i].voterId === studentId) return state.votes[i];
    }
    return null;
  }

  /* ---------------- 교사 시장 개입 / 시민운동 ---------------- */
  function addSubsidy(teamId, amount, note) {
    var team = getTeam(teamId);
    if (!team) throw new Error('모둠을 찾을 수 없어요.');
    amount = won(Number(amount) || 0);
    if (!amount || amount <= 0) throw new Error('금액은 0보다 커야 해요.');
    notifyServer('subsidy', { team_id: team.id, amount: amount, note: note || '' });
    team.money = won(team.money + amount);
    state.interventions.push({ id: uid('help'), teamId: team.id, amount: amount, note: note || '', at: now() });
    persist();
    return team.money;
  }
  function useCitizenMovement() {
    var round = currentRound();
    if (state.movements.some(function (m) { return m.round === round; })) {
      throw new Error('이번 차수의 시민운동은 이미 일어났어요.');
    }
    notifyServer('citizen_movement', { round: round });
    state.movements.push({ round: round, at: now() });
    persist();
  }
  function hasCitizenMovement(round) {
    round = round || currentRound();
    return state.movements.some(function (m) { return m.round === round; });
  }

  /* ---------------- 정산 / 차수 ---------------- */
  function roundSales(round) {
    return state.transactions.filter(function (t) { return t.round === round; });
  }
  function roundShoes(round) {
    return state.shoes.filter(function (s) { return s.round === round; });
  }
  function avgEnvForRound(round) {
    var sales = roundSales(round);
    var list = sales.length ? sales : state.shoes.filter(function (s) {
      return s.round === round || s.editedRound === round;
    });
    if (!list.length) return null;
    var sum = 0;
    list.forEach(function (x) { sum += x.env; });
    return sum / list.length;
  }
  function computeGaugeDelta(round) {
    var avg = avgEnvForRound(round);
    if (avg === null) return { delta: 0, avgEnv: null, movement: hasCitizenMovement(round) };
    var delta = Math.round((avg - R.gaugeBase) / R.gaugeDivisor);
    if (hasCitizenMovement(round)) delta += R.movementBonus;
    return { delta: delta, avgEnv: avg, movement: hasCitizenMovement(round) };
  }
  function computeExpectedGauge() {
    var round = currentRound();
    var calc = computeGaugeDelta(round);
    return {
      value: clamp(won(state.earth.gauge + calc.delta), 0, 100),
      delta: calc.delta,
      avgEnv: calc.avgEnv,
      movement: calc.movement,
      basis: roundSales(round).length ? '이번 차수 판매 기록' : (roundShoes(round).length ? '이번 차수 제작 기록' : '기록 없음')
    };
  }
  function refreshExpected() {
    state.earth.expected = computeExpectedGauge().value;
  }

  function teamRoundSummary(round) {
    var byTeam = {};
    state.teams.forEach(function (t) {
      byTeam[t.id] = { teamId: t.id, sales: 0, revenue: 0, profit: 0, env: 0 };
    });
    roundSales(round).forEach(function (tx) {
      var s = byTeam[tx.sellerTeamId];
      if (!s) return;
      s.sales += 1;
      s.revenue += tx.price;
      s.profit += tx.profit;
      s.env += tx.env;
    });
    return byTeam;
  }

  function settleRound() {
    var round = currentRound();
    var calc = computeGaugeDelta(round);
    var before = state.earth.gauge;
    state.earth.gauge = clamp(won(before + calc.delta), 0, 100);
    state.earth.expected = state.earth.gauge;
    var summary = teamRoundSummary(round);
    var votes = votesFor(round);
    var record = {
      round: round,
      endedAt: now(),
      avgEnv: calc.avgEnv,
      gaugeBefore: before,
      gaugeDelta: calc.delta,
      gaugeAfter: state.earth.gauge,
      movement: calc.movement,
      salesByTeam: summary,
      votesByTeam: votes,
      totalSales: roundSales(round).length
    };
    state.rounds = state.rounds.filter(function (r) { return r.round !== round; });
    state.rounds.push(record);
    state.earth.history.push({ round: round, gauge: state.earth.gauge, at: now() });
    return record;
  }

  function advanceRound() {
    if (state.settings.roundPhase === 'result') return { ok: false, error: '이미 끝난 게임이에요.' };
    notifyServer('advance_round', { round: currentRound() });
    settleRound();
    if (currentRound() >= R.maxRounds) {
      state.settings.roundPhase = 'result';
      state.settings.envPublic = true;
      state.settings.timer.running = false;
      persist();
      return { ok: true, finished: true, round: currentRound() };
    }
    state.settings.currentRound = currentRound() + 1;
    state.settings.roundPhase = 'craft';
    state.settings.timer.running = false;
    state.settings.timer.endsAt = 0;
    state.settings.timer.remaining = state.settings.timer.seconds;
    /* 새 차수 자동 지원금 (원문 73번: 500) */
    state.teams.forEach(function (t) {
      t.money = won(t.money + R.subsidy);
      state.interventions.push({ id: uid('auto'), teamId: t.id, amount: R.subsidy, note: '자동 지원금', at: now(), auto: true });
    });
    persist();
    return { ok: true, finished: false, round: state.settings.currentRound };
  }

  function setEnvPublic(v) {
    state.settings.envPublic = !!v;
    persist();
  }
  function setRoundPhase(phase) {
    if (['craft', 'market', 'result'].indexOf(phase) < 0) return;
    state.settings.roundPhase = phase;
    persist();
  }

  /* ---------------- 타이머 ---------------- */
  function timerRemaining() {
    var t = state.settings.timer;
    if (t.running && t.endsAt) return Math.max(0, Math.ceil((t.endsAt - now()) / 1000));
    return Math.max(0, Math.round(t.remaining || 0));
  }
  function startTimer(seconds) {
    var t = state.settings.timer;
    if (seconds) { t.seconds = seconds; t.remaining = seconds; }
    if (t.remaining <= 0) t.remaining = t.seconds;
    t.running = true;
    t.endsAt = now() + t.remaining * 1000;
    persist();
  }
  function pauseTimer() {
    var t = state.settings.timer;
    t.remaining = timerRemaining();
    t.running = false;
    t.endsAt = 0;
    persist();
  }
  function resetTimer(seconds) {
    var t = state.settings.timer;
    if (seconds) t.seconds = seconds;
    t.remaining = t.seconds;
    t.running = false;
    t.endsAt = 0;
    persist();
  }

  /* ---------------- 순위 / 통계 ---------------- */
  function teamStats(teamId) {
    teamId = Number(teamId);
    var team = getTeam(teamId);
    if (!team) return null;
    var sold = state.transactions.filter(function (t) { return t.sellerTeamId === teamId; });
    var made = state.shoes.filter(function (s) { return s.teamId === teamId; });
    var revenue = 0, cost = 0, profit = 0, env = 0;
    sold.forEach(function (t) { revenue += t.price; cost += t.cost; profit += t.profit; env += t.env; });
    var votes = 0;
    state.votes.forEach(function (v) { if (v.teamId === teamId) votes += 1; });
    return {
      teamId: teamId,
      money: team.money,
      made: made.length,
      unsold: made.filter(function (s) { return !s.sold; }).length,
      sold: sold.length,
      revenue: revenue,
      cost: cost,
      profit: profit,
      env: env,
      votes: votes,
      principle: team.principle,
      leader: team.leaderId ? (getStudent(team.leaderId) || {}).name || null : null,
      cart: team.cart.slice()
    };
  }
  function profitRanking() {
    var rows = state.teams.map(function (t) {
      var st = teamStats(t.id);
      var allProfit = 0, allSales = 0, allEnv = 0;
      state.transactions.forEach(function (tx) {
        if (tx.sellerTeamId === t.id) { allProfit += tx.profit; allSales += 1; allEnv += tx.env; }
      });
      return {
        teamId: t.id, name: t.name, color: t.color, money: t.money,
        profit: allProfit, sales: allSales, env: allEnv,
        votes: st.votes, unsold: st.unsold, made: st.made
      };
    });
    rows.sort(function (a, b) { return b.profit - a.profit || b.money - a.money || a.teamId - b.teamId; });
    return rows;
  }
  function envRanking() {
    var rows = state.teams.map(function (t) {
      var env = 0, sales = 0;
      state.transactions.forEach(function (tx) {
        if (tx.sellerTeamId === t.id) { env += tx.env; sales += 1; }
      });
      return { teamId: t.id, name: t.name, color: t.color, env: env, sales: sales };
    });
    rows.sort(function (a, b) { return b.env - a.env || a.teamId - b.teamId; });
    return rows;
  }
  function expectedProfitForShoe(shoe) {
    return won(shoe.price - shoe.cost);
  }

  /* ---------------- 기타 ---------------- */
  function resetAll() {
    var pw = state ? state.settings.teacherPassword : R.defaultPassword;
    state = defaultState();
    state.settings.teacherPassword = pw;
    state.students = [];
    persist();
  }
  function exportState() {
    return JSON.stringify(state, null, 2);
  }
  function importState(json) {
    var parsed = JSON.parse(json);
    if (!parsed || !parsed.teams) throw new Error('게임 저장 파일이 아니에요.');
    state = mergeDefaults(parsed);
    persist();
  }
  function revealAllForTest() {
    /* 디자인 확인용: 지금 차수에서 안 잠긴 것처럼 보이게만 하는 값 (데이터 변경 없음) */
    return true;
  }

  load();

  window.MH_STORE = {
    /* 공통 */
    getState: getState,
    subscribe: subscribe,
    getDeviceId: getDeviceId,
    backend: backend,
    /* 세션 */
    getSession: getSession,
    validateSession: validateSession,
    isTeacher: isTeacher,
    loginStudent: loginStudent,
    loginTeacher: loginTeacher,
    logout: logout,
    /* 명단·모둠 */
    registerRoster: registerRoster,
    deleteStudent: deleteStudent,
    resetStudent: resetStudent,
    resetAllDevices: resetAllDevices,
    setStudentGender: setStudentGender,
    setTeamName: setTeamName,
    setTeamLogo: setTeamLogo,
    setTeamPrinciple: setTeamPrinciple,
    setTeamLeader: setTeamLeader,
    setTeacherPassword: setTeacherPassword,
    /* 조회 */
    getTeam: getTeam,
    getStudent: getStudent,
    getStudentsByTeam: getStudentsByTeam,
    getShoe: getShoe,
    getTeamShoes: getTeamShoes,
    getUnsoldShoes: getUnsoldShoes,
    currentRound: currentRound,
    isMaterialUnlocked: isMaterialUnlocked,
    envScoreOfParts: envScoreOfParts,
    materialCostOfParts: materialCostOfParts,
    priceOfCost: priceOfCost,
    /* 공방 */
    craftShoe: craftShoe,
    editShoeDesign: editShoeDesign,
    saveLobbyLayout: saveLobbyLayout,
    /* 장바구니·구매·투표 */
    addToCart: addToCart,
    removeFromCart: removeFromCart,
    clearCart: clearCart,
    purchase: purchase,
    castVote: castVote,
    hasVoted: hasVoted,
    myVote: myVote,
    votesFor: votesFor,
    /* 교사 */
    addSubsidy: addSubsidy,
    useCitizenMovement: useCitizenMovement,
    hasCitizenMovement: hasCitizenMovement,
    advanceRound: advanceRound,
    setEnvPublic: setEnvPublic,
    setRoundPhase: setRoundPhase,
    timerRemaining: timerRemaining,
    startTimer: startTimer,
    pauseTimer: pauseTimer,
    resetTimer: resetTimer,
    /* 통계 */
    teamStats: teamStats,
    profitRanking: profitRanking,
    envRanking: envRanking,
    teamRoundSummary: teamRoundSummary,
    computeExpectedGauge: computeExpectedGauge,
    expectedProfitForShoe: expectedProfitForShoe,
    roundSales: roundSales,
    roundShoes: roundShoes,
    /* 관리 */
    resetAll: resetAll,
    exportState: exportState,
    importState: importState,
    refreshExpected: refreshExpected
  };
})();
