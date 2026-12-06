/* 교사 관제실 · 전자칠판 · 결과 화면 */
(function () {
  'use strict';

  var S = window.MH_STORE, U = window.MH_UI, D = window.MH_DATA, P = window.MH_PIXEL;
  var teacherUi = { tab: 1, drafts: {}, nameDrafts: {} };
  var tickTimer = 0;

  function requireTeacher() {
    var s = S.validateSession();
    if (!s || s.role !== 'teacher') { location.hash = '#/login'; return null; }
    return s;
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    var m = Math.floor(sec / 60), ss = sec % 60;
    return m + ':' + (ss < 10 ? '0' : '') + ss;
  }

  function statBox(label, value, kind) {
    return U.h('div', { class: 'stat-box ' + (kind || '') },
      U.h('span', { class: 'stat-label' }, label),
      U.h('strong', { class: 'stat-value' }, value));
  }

  function gaugeClass(v) { return v < 35 ? 'danger' : (v < 55 ? 'warn' : 'good'); }

  /* ============================ 관제실 ============================ */
  function renderTeacher(root) {
    U.clear(root);
    var s = requireTeacher();
    if (!s) return;
    var st = S.getState();
    var round = S.currentRound();
    var votes = S.votesFor();
    var ranking = S.profitRanking();
    var expected = S.computeExpectedGauge();
    var allStudents = st.students;
    var votedCount = st.votes.filter(function (v) { return v.round === round; }).length;

    var wrap = U.h('div', { class: 'teacher-screen' });

    /* 상단 바 */
    var head = U.h('div', { class: 'teacher-head' },
      U.h('div', { class: 'teacher-title' },
        U.h('span', { class: 'brand-kicker' }, '교사 관제실'),
        U.h('h1', {}, '지구 서버 신발 시장'),
        U.h('span', { class: 'round-pill big' }, U.roundLabel(round) + (round === D.RULES.maxRounds ? ' · 마지막' : ''))),
      U.h('div', { class: 'teacher-actions' },
        U.h('button', { class: 'btn', type: 'button', onclick: function () { location.hash = '#/board'; } },
          U.h('span', { class: 'ico', html: U.icon('board') }), '전자칠판 모드'),
        U.h('button', { class: 'btn accent', type: 'button', onclick: function () { location.hash = '#/result'; } }, '결과 보기'),
        U.h('button', { class: 'btn ghost', type: 'button', onclick: function () { S.logout(); location.hash = '#/login'; } },
          U.h('span', { class: 'ico', html: U.icon('out') }), '나가기'))
    );
    wrap.appendChild(head);

    /* 요약 */
    var top = U.h('div', { class: 'teacher-top' });
    top.appendChild(U.h('div', { class: 'panel earth-card ' + gaugeClass(st.earth.gauge) },
      U.h('div', { class: 'earth-head' },
        U.h('span', { class: 'earth-label' }, '지구 게이지'),
        U.h('strong', { class: 'earth-number' }, Math.round(st.earth.gauge) + '%')),
      U.h('div', { class: 'gauge-track' }, U.h('div', { class: 'gauge-fill', style: { width: st.earth.gauge + '%' } })),
      U.h('div', { class: 'earth-foot' },
        U.h('span', {}, st.earth.gauge < 35 ? '위기 알림이 켜졌어요.' : '환경 알림 기준 35%'),
        U.h('span', { class: 'expected' }, '다음 예상 ' + expected.value + '%'))
    ));

    var roundCard = U.h('div', { class: 'panel round-card' },
      U.h('h3', {}, '시장 차수 · 타이머'),
      U.h('div', { class: 'round-actions' },
        U.h('div', { class: 'timer-display' }, U.h('span', { id: 'teacher-timer' }, fmtTime(S.timerRemaining()))),
        U.h('div', { class: 'timer-btns' },
          U.h('button', { class: 'btn small', type: 'button', onclick: function () { S.startTimer(); } }, '시작'),
          U.h('button', { class: 'btn small', type: 'button', onclick: function () { S.pauseTimer(); } }, '일시정지'),
          U.h('button', { class: 'btn small ghost', type: 'button', onclick: function () { S.resetTimer(); } }, '초기화'))),
      U.h('div', { class: 'round-actions' },
        st.settings.roundPhase === 'result'
          ? U.h('button', { class: 'btn primary', type: 'button', onclick: function () { location.hash = '#/result'; } }, '결과 화면 보기')
          : U.h('button', { class: 'btn primary', type: 'button', onclick: nextRound }, round >= D.RULES.maxRounds ? '마지막 정산' : (round + '차 정산하고 다음 차수로')),
        U.h('label', { class: 'switch-row' },
          U.h('input', { type: 'checkbox', checked: st.settings.envPublic ? 'checked' : null, onchange: function (e) { S.setEnvPublic(e.target.checked); } }),
          U.h('span', {}, '환경점수 공개'))),
      U.h('p', { class: 'muted small' }, st.settings.envPublic ? '환경점수가 학생 화면에도 보입니다.' : '환경점수는 숨겨져 있고, 모든 기록은 저장 중입니다.')
    );
    top.appendChild(roundCard);

    top.appendChild(U.h('div', { class: 'panel vote-summary' },
      U.h('h3', {}, '실시간 투표'),
      U.h('p', { class: 'vote-total' }, U.h('strong', {}, votedCount + ' / ' + allStudents.length), '명 투표'),
      U.h('div', { class: 'vote-bars' }, st.teams.map(function (t) {
        var v = votes[t.id] || 0;
        var pct = votedCount ? (v / votedCount * 100) : 0;
        return U.h('div', { class: 'vote-bar-row' },
          U.teamDot(t, 10),
          U.h('span', { class: 'vote-bar-name' }, t.name),
          U.h('div', { class: 'vote-bar-track' }, U.h('div', { class: 'vote-bar-fill', style: { width: pct + '%', background: t.color } })),
          U.h('strong', { class: 'vote-bar-num' }, v));
      }))
    ));
    wrap.appendChild(top);

    /* 모둠 현황 + 몰래 지원 */
    var teamsSection = U.h('div', { class: 'teacher-section' },
      U.h('div', { class: 'section-head' },
        U.h('h2', {}, '모둠 현황 · 제작 · 판매'),
        U.h('span', { class: 'muted small' }, '카드의 +지원은 학생 화면에 알림 없이 자금을 넣습니다.')));
    var teamGrid = U.h('div', { class: 'teacher-team-grid' });
    st.teams.forEach(function (team) {
      var stats = S.teamStats(team.id);
      var shoes = S.getTeamShoes(team.id).slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 6);
      var card = U.h('div', { class: 'panel teacher-team-card', style: { '--team-color': team.color } });
      card.appendChild(U.h('div', { class: 'team-card-head' },
        U.h('div', { class: 'team-card-name' }, U.teamDot(team, 14), U.h('strong', {}, team.name)),
        U.h('span', { class: 'badge' }, U.money(team.money)),
        U.h('button', { class: 'btn tiny ghost', type: 'button', onclick: function () { openTeamLobbyPreview(team); } }, '로비 보기')));
      card.appendChild(U.h('div', { class: 'mini-stats' },
        U.h('span', {}, '제작 ', U.h('b', {}, stats.made)),
        U.h('span', {}, '판매 ', U.h('b', {}, stats.sold)),
        U.h('span', {}, '이윤 ', U.h('b', {}, U.money(stats.profit))),
        U.h('span', {}, '투표 ', U.h('b', {}, votes[team.id] || 0))));
      if (shoes.length) {
        var strip = U.h('div', { class: 'mini-shoe-strip' });
        shoes.forEach(function (shoe) {
          var c = P.createShoeCanvas(shoe, { scale: 3 });
          c.style.width = '46px';
          c.style.height = 'auto';
          c.title = (D.shoeTypeById(shoe.typeId) || {}).name + ' · ' + U.money(shoe.price) + (shoe.sold ? ' · 판매됨' : '');
          strip.appendChild(c);
        });
        card.appendChild(strip);
      } else {
        card.appendChild(U.h('p', { class: 'muted small' }, '아직 만든 신발이 없어요.'));
      }
      card.appendChild(U.h('p', { class: 'principle-mini' },
        U.h('b', {}, '경영원칙 '),
        team.principle ? '“' + team.principle + '”' : '아직 등록되지 않았습니다.'));
      var helpRow = U.h('div', { class: 'help-row' },
        U.h('input', { class: 'input tiny-input', type: 'number', value: '500', min: '1', step: '50', id: 'help-' + team.id }),
        U.h('button', { class: 'btn small accent', type: 'button', onclick: function () {
          var input = document.getElementById('help-' + team.id);
          U.safe(function () {
            S.addSubsidy(team.id, Number(input.value), '교사 몰래 지원');
            U.toast(team.name + '에 ' + U.money(Number(input.value)) + '을 몰래 넣었어요.', 'ok');
          });
        } }, '+지원'));
      card.appendChild(helpRow);
      teamGrid.appendChild(card);
    });
    teamsSection.appendChild(teamGrid);
    wrap.appendChild(teamsSection);

    /* 명단 관리 */
    var roster = U.h('div', { class: 'teacher-section' },
      U.h('div', { class: 'section-head' },
        U.h('h2', {}, '모둠 이름 · 학생 명단'),
        U.h('span', { class: 'muted small' }, '이름을 한 줄에 하나씩 적고 저장하세요. 학생은 이 목록에서 자기 이름을 고릅니다.')));
    var tabs = U.h('div', { class: 'roster-tabs' });
    st.teams.forEach(function (team) {
      tabs.appendChild(U.h('button', {
        class: 'roster-tab' + (teacherUi.tab === team.id ? ' selected' : ''),
        type: 'button', style: { '--team-color': team.color },
        onclick: function () { teacherUi.tab = team.id; renderTeacher(root); }
      }, team.name, U.h('span', { class: 'tab-count' }, String(S.getStudentsByTeam(team.id).length))));
    });
    roster.appendChild(tabs);

    var active = S.getTeam(teacherUi.tab) || st.teams[0];
    var rosterBody = U.h('div', { class: 'roster-body' });

    var nameDraft = teacherUi.nameDrafts[active.id] !== undefined ? teacherUi.nameDrafts[active.id] : active.name;
    var nameInput = U.h('input', {
      class: 'input team-name-input', type: 'text', value: nameDraft, maxlength: '12',
      oninput: function (e) { teacherUi.nameDrafts[active.id] = e.target.value; }
    });
    var nameSave = U.h('button', { class: 'btn small', type: 'button', onclick: function () {
      U.safe(function () {
        S.setTeamName(active.id, nameInput.value);
        delete teacherUi.nameDrafts[active.id];
        U.toast('모둠 이름을 저장했어요.', 'ok');
      });
    } }, '이름 저장');
    rosterBody.appendChild(U.h('div', { class: 'name-edit-row' }, U.h('label', {}, '모둠 이름'), nameInput, nameSave));

    var rosterDraft = teacherUi.drafts[active.id] !== undefined
      ? teacherUi.drafts[active.id]
      : S.getStudentsByTeam(active.id).map(function (x) { return x.name; }).join('\n');
    var area = U.h('textarea', {
      class: 'input textarea roster-area', rows: '10', placeholder: '학생 이름을 한 줄에 하나씩',
      oninput: function (e) { teacherUi.drafts[active.id] = e.target.value; }
    }, rosterDraft);
    rosterBody.appendChild(area);
    rosterBody.appendChild(U.h('div', { class: 'row-actions' },
      U.h('button', { class: 'btn primary', type: 'button', onclick: function () {
        U.safe(function () {
          var names = area.value.split(/\n|,/).map(function (x) { return x.trim(); }).filter(Boolean);
          S.registerRoster(active.id, names);
          delete teacherUi.drafts[active.id];
          U.toast(active.name + ' 명단을 저장했어요. (' + names.length + '명)', 'ok');
        });
      } }, '명단 저장'),
      U.h('span', { class: 'muted small' }, '줄바꿈 또는 쉼표로 구분해도 됩니다.')));

    var studentList = S.getStudentsByTeam(active.id);
    var list = U.h('div', { class: 'student-list' });
    if (!studentList.length) {
      list.appendChild(U.h('p', { class: 'muted' }, '등록된 학생이 없어요.'));
    } else {
      studentList.forEach(function (student) {
        var locked = Object.keys(st.devices).some(function (dev) { return st.devices[dev].studentId === student.id; });
        var row = U.h('div', { class: 'student-row' },
          U.h('span', { class: 'student-name' }, student.name),
          U.h('span', { class: 'student-meta' },
            student.gender ? (student.gender === 'female' ? '여' : '남') : '성별 미선택',
            locked ? U.h('span', { class: 'login-dot on' }, '접속') : U.h('span', { class: 'login-dot' }, '대기')),
          U.h('button', { class: 'btn tiny', type: 'button', onclick: function () {
            S.resetStudent(student.id);
            U.toast(student.name + '의 기기 고정을 풀었어요.', 'ok');
          } }, '초기화'),
          U.h('button', { class: 'btn tiny ghost', type: 'button', onclick: function () {
            if (window.confirm(student.name + '을(를) 명단에서 지울까요?')) {
              S.deleteStudent(student.id);
              U.toast('명단에서 지웠어요.', 'ok');
            }
          } }, '삭제'));
        list.appendChild(row);
      });
    }
    rosterBody.appendChild(U.h('h4', { class: 'sub-title' }, '등록된 학생'));
    rosterBody.appendChild(list);
    roster.appendChild(rosterBody);
    wrap.appendChild(roster);

    /* 경영원칙 확인 + 개입 기록 */
    var sideSection = U.h('div', { class: 'teacher-two-col' });
    var principles = U.h('div', { class: 'panel' },
      U.h('h2', { class: 'panel-title' }, '모둠장 경영원칙'),
      U.h('div', { class: 'principle-list' }, st.teams.map(function (t) {
        return U.h('div', { class: 'principle-list-row' },
          U.teamDot(t, 12),
          U.h('strong', {}, t.name),
          U.h('span', {}, t.principle ? '“' + t.principle + '”' : '아직 등록되지 않았습니다.'),
          U.h('span', { class: 'muted small' }, '모둠장: ' + (t.leaderId ? ((S.getStudent(t.leaderId) || {}).name || '미정') : '미정')));
      })));
    sideSection.appendChild(principles);

    var helps = st.interventions.slice().reverse().slice(0, 12);
    var helpCard = U.h('div', { class: 'panel' },
      U.h('h2', { class: 'panel-title' }, '자금 지원 기록'),
      helps.length ? U.h('div', { class: 'help-log' }, helps.map(function (x) {
        var t = S.getTeam(x.teamId);
        return U.h('div', { class: 'help-log-row' },
          U.h('span', {}, (t ? t.name : '') + (x.auto ? ' · 자동 지원금' : ' · 몰래 지원')),
          U.h('strong', {}, U.money(x.amount)));
      })) : U.h('p', { class: 'muted' }, '아직 지원 기록이 없어요.'));
    sideSection.appendChild(helpCard);
    wrap.appendChild(sideSection);

    /* 위험 구역 */
    var danger = U.h('div', { class: 'panel danger-zone' },
      U.h('h2', { class: 'panel-title' }, '관리 도구'),
      U.h('div', { class: 'admin-grid' },
        U.h('button', { class: 'btn small', type: 'button', onclick: resetAllDevices }, '모든 기기 고정 풀기'),
        U.h('button', { class: 'btn small', type: 'button', onclick: exportGame }, '게임 저장 내보내기'),
        (function () {
          var file = U.h('input', { type: 'file', accept: 'application/json', class: 'hidden-file' });
          file.addEventListener('change', function () {
            var f = file.files && file.files[0];
            if (!f) return;
            var reader = new FileReader();
            reader.onload = function () {
              U.safe(function () { S.importState(reader.result); U.toast('게임 저장을 불러왔어요.', 'ok'); });
            };
            reader.readAsText(f);
          });
          return U.h('span', {}, U.h('button', { class: 'btn small', type: 'button', onclick: function () { file.click(); } }, '게임 저장 불러오기'), file);
        })(),
        (function () {
          var pw = U.h('input', { class: 'input tiny-input wide-input', type: 'password', placeholder: '새 비밀번호(4자 이상)' });
          return U.h('span', { class: 'inline-form' }, pw, U.h('button', { class: 'btn small', type: 'button', onclick: function () {
            U.safe(function () { S.setTeacherPassword(pw.value); pw.value = ''; U.toast('비밀번호를 바꿨어요.', 'ok'); });
          } }, '비밀번호 변경'));
        })()
      ),
      U.h('button', { class: 'btn danger', type: 'button', onclick: function () {
        if (window.confirm('정말 모든 게임 데이터를 지울까요? (학생 명단, 신발, 판매 기록 전부)')) {
          S.resetAll();
          U.toast('모든 데이터를 지웠어요.', 'ok');
        }
      } }, '게임 전체 초기화'));
    wrap.appendChild(danger);

    root.appendChild(wrap);

    /* 타이머 표시만 갱신 */
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      var el = document.getElementById('teacher-timer');
      if (!el) { clearInterval(tickTimer); tickTimer = 0; return; }
      el.textContent = fmtTime(S.timerRemaining());
    }, 250);
  }

  function openTeamLobbyPreview(team) {
    var body = U.h('div', { class: 'lobby-preview' });
    body.appendChild(U.h('h2', {}, team.name + ' 로비 미리보기'));
    var logoBox = U.h('div', { class: 'preview-logo' });
    if (team.logo) logoBox.appendChild(U.h('img', { src: team.logo, alt: team.name + ' 로고' }));
    else {
      logoBox.appendChild(U.h('div', { class: 'logo-fallback', style: { '--team-color': team.color } },
        U.h('span', { class: 'logo-mark' }, team.name.slice(0, 1)),
        U.h('span', { class: 'logo-text' }, team.name),
        U.h('span', { class: 'logo-sub' }, 'LOGO')));
    }
    body.appendChild(logoBox);
    body.appendChild(U.h('p', { class: 'preview-principle' }, team.principle ? '“' + team.principle + '”' : '아직 경영원칙이 등록되지 않았습니다.'));
    var stage = U.h('div', { class: 'preview-stage' });
    var shoes = S.getTeamShoes(team.id);
    if (!shoes.length) {
      stage.appendChild(U.h('div', { class: 'empty-stage' }, U.h('strong', {}, '아직 전시된 신발이 없어요.')));
    } else {
      shoes.forEach(function (shoe, i) {
        var pos = (team.layout && team.layout.items && team.layout.items[shoe.id]) || { x: 6 + (i % 4) * 23, y: 10 + Math.floor(i / 4) * 38 };
        var card = U.h('div', { class: 'preview-shoe' + (shoe.sold ? ' sold' : ''), style: { left: pos.x + '%', top: pos.y + '%' } });
        var c = P.createShoeCanvas(shoe, { scale: 4 });
        c.style.width = '100%';
        card.appendChild(c);
        card.appendChild(U.h('span', {}, (D.shoeTypeById(shoe.typeId) || {}).name + ' · ' + U.money(shoe.price) + (shoe.sold ? ' · 판매됨' : '')));
        stage.appendChild(card);
      });
    }
    body.appendChild(stage);
    body.appendChild(U.h('p', { class: 'muted small' }, '학생 화면과 같은 전시 배치입니다.'));
    U.modal(body, { wide: true });
  }

  function nextRound() {
    var round = S.currentRound();
    var msg = round >= D.RULES.maxRounds
      ? '마지막 차수를 정산하고 결과를 낼까요?'
      : (round + '차 시장을 정산하고 ' + (round + 1) + '차로 넘어갈까요?\n(모둠마다 지원금 ' + D.RULES.subsidy + 'M이 자동 지급됩니다.)');
    if (!window.confirm(msg)) return;
    var r = U.safe(function () { return S.advanceRound(); });
    if (!r) return;
    if (!r.ok) {
      U.toast(r.error || '지금은 차수를 넘길 수 없어요.', 'error');
      return;
    }
    if (r.finished) {
      U.toast('마지막 정산을 마쳤어요. 결과 화면으로 이동합니다.', 'ok');
      location.hash = '#/result';
    } else {
      U.toast(r.round + '차 시장이 시작됐어요. 지원금이 지급되었습니다.', 'ok');
    }
  }

  function resetAllDevices() {
    if (!window.confirm('모든 학생의 기기 고정을 풀까요? 학생은 다시 입장해야 합니다.')) return;
    S.resetAllDevices();
    U.toast('모든 기기 고정을 풀었어요.', 'ok');
  }

  function exportGame() {
    try {
      var blob = new Blob([S.exportState()], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '지구서버_신발시장_저장.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); document.body.removeChild(a); }, 500);
      U.toast('게임 저장 파일을 내려받았어요.', 'ok');
    } catch (e) { U.toast('내보내기에 실패했어요.', 'error'); }
  }

  /* ============================ 전자칠판 ============================ */
  function renderBoard(root) {
    U.clear(root);
    var s = S.validateSession();
    if (!s || s.role !== 'teacher') { location.hash = '#/login'; return; }
    var st = S.getState();
    var round = S.currentRound();
    var ranking = S.profitRanking();
    var envRank = S.envRanking();
    var votes = S.votesFor();
    var expected = S.computeExpectedGauge();

    var wrap = U.h('div', { class: 'board-screen ' + gaugeClass(st.earth.gauge) });

    var head = U.h('div', { class: 'board-head' },
      U.h('div', {},
        U.h('span', { class: 'brand-kicker' }, '전자칠판 모드'),
        U.h('h1', {}, '지구 서버 신발 시장')),
      U.h('div', { class: 'board-round' },
        U.h('span', {}, U.roundLabel(round)),
        U.h('div', { class: 'board-timer' }, U.h('span', { id: 'board-timer' }, fmtTime(S.timerRemaining()))),
        U.h('div', { class: 'board-head-actions' },
          U.h('button', { class: 'btn small', type: 'button', onclick: function () { location.hash = '#/teacher'; } }, '관제실'),
          U.h('button', { class: 'btn small ghost', type: 'button', onclick: function () { S.logout(); location.hash = '#/login'; } }, '나가기')))
    );
    wrap.appendChild(head);

    var top = U.h('div', { class: 'board-top' });
    var earth = U.h('div', { class: 'board-earth ' + gaugeClass(st.earth.gauge) },
      U.h('span', { class: 'board-earth-label' }, '지구 게이지'),
      U.h('strong', { class: 'board-earth-number' }, Math.round(st.earth.gauge) + '%'),
      U.h('div', { class: 'gauge-track big' }, U.h('div', { class: 'gauge-fill', style: { width: st.earth.gauge + '%' } })),
      U.h('div', { class: 'board-earth-foot' },
        U.h('span', { class: 'alert-text' }, st.earth.gauge < 35
          ? '환경 알림: 지구가 위험해요! 친환경 재료가 필요합니다.'
          : '환경 알림: 지구를 생각하는 기업이 오래갑니다.'),
        U.h('span', {}, '다음 예상 ' + expected.value + '% (' + U.signed(expected.delta) + ')')));
    top.appendChild(earth);

    var voteList = U.h('div', { class: 'board-votes' },
      U.h('h2', {}, '현재 투표'),
      U.h('div', { class: 'board-vote-grid' }, st.teams.map(function (t) {
        return U.h('div', { class: 'board-vote-chip', style: { '--team-color': t.color } },
          U.teamDot(t, 12), U.h('span', {}, t.name), U.h('strong', {}, votes[t.id] || 0));
      })));
    top.appendChild(voteList);
    wrap.appendChild(top);

    var main = U.h('div', { class: 'board-main' });

    /* 경영원칙 */
    var principles = U.h('div', { class: 'board-card' },
      U.h('h2', {}, '모둠장 경영원칙'),
      U.h('div', { class: 'board-principles' }, st.teams.map(function (t) {
        return U.h('div', { class: 'board-principle', style: { '--team-color': t.color } },
          U.h('div', { class: 'board-principle-head' }, U.teamDot(t, 12), U.h('strong', {}, t.name)),
          U.h('p', {}, t.principle ? '“' + t.principle + '”' : '아직 등록되지 않았습니다.'),
          U.h('span', { class: 'board-principle-by' }, '모둠장 ' + (t.leaderId ? ((S.getStudent(t.leaderId) || {}).name || '미정') : '미정')));
      })));
    /* 순위 */
    var profitCard = U.h('div', { class: 'board-card' },
      U.h('h2', {}, '이윤 순위'),
      U.h('table', { class: 'board-table' },
        U.h('thead', {}, U.h('tr', {}, U.h('th', {}, '순위'), U.h('th', {}, '모둠'), U.h('th', {}, '이윤'), U.h('th', {}, '판매'), U.h('th', {}, '자금'))),
        U.h('tbody', {}, ranking.map(function (r, i) {
          return U.h('tr', { class: i === 0 ? 'first' : '' },
            U.h('td', {}, (i + 1) + '위'),
            U.h('td', {}, U.h('span', { class: 'rank-team' }, U.teamDot({ color: r.color }, 10), r.name)),
            U.h('td', {}, U.money(r.profit)),
            U.h('td', {}, r.sales + '켤레'),
            U.h('td', {}, U.money(r.money)));
        }))));

    var envCard = U.h('div', { class: 'board-card env-rank-card' });
    envCard.appendChild(U.h('h2', {}, '환경점수 순위'));
    if (st.settings.envPublic) {
      envCard.appendChild(U.h('table', { class: 'board-table' },
        U.h('thead', {}, U.h('tr', {}, U.h('th', {}, '순위'), U.h('th', {}, '모둠'), U.h('th', {}, '환경점수'), U.h('th', {}, '판매'))),
        U.h('tbody', {}, envRank.map(function (r, i) {
          return U.h('tr', { class: i === 0 ? 'first' : '' },
            U.h('td', {}, (i + 1) + '위'),
            U.h('td', {}, U.h('span', { class: 'rank-team' }, U.teamDot({ color: r.color }, 10), r.name)),
            U.h('td', {}, String(r.env)),
            U.h('td', {}, r.sales + '켤레'));
        }))));
    } else {
      envCard.appendChild(U.h('div', { class: 'env-private-notice' },
        U.h('strong', {}, '환경점수는 3차 시장 뒤에 공개됩니다.'),
        U.h('p', {}, '지금도 모든 재료의 환경점수와 차수별 판매 기록을 저장하고 있어요. 교사 관제실에서 미리 공개할 수 있습니다.'),
        U.h('div', { class: 'private-bars' }, st.teams.map(function (t) {
          return U.h('div', { class: 'private-team', style: { '--team-color': t.color } },
            U.teamDot(t, 10), U.h('span', {}, t.name), U.h('span', { class: 'lock-word' }, '기록 중'));
        }))));
    }

    main.appendChild(principles);
    main.appendChild(profitCard);
    main.appendChild(envCard);
    wrap.appendChild(main);

    wrap.appendChild(U.h('div', { class: 'board-foot' },
      U.h('span', {}, 'myoLab(산쌤)'),
      U.h('span', { class: 'muted' }, st.settings.envPublic ? '환경점수 공개 중' : '환경점수 비공개 · 기록 저장 중')));

    root.appendChild(wrap);

    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      var el = document.getElementById('board-timer');
      if (!el) { clearInterval(tickTimer); tickTimer = 0; return; }
      el.textContent = fmtTime(S.timerRemaining());
    }, 250);
  }

  /* ============================ 결과 ============================ */
  function renderResult(root) {
    U.clear(root);
    var s = S.validateSession();
    if (!s) { location.hash = '#/login'; return; }
    var st = S.getState();
    var final = st.settings.roundPhase === 'result';
    var ranking = S.profitRanking();
    var envRank = S.envRanking();
    var rounds = st.rounds.slice().sort(function (a, b) { return a.round - b.round; });

    var wrap = U.h('div', { class: 'result-screen' });
    wrap.appendChild(U.h('div', { class: 'result-head' },
      U.h('span', { class: 'brand-kicker' }, final ? '최종 결과' : '중간 현황'),
      U.h('h1', {}, '지구 서버 신발 시장'),
      U.h('p', { class: 'muted' }, final
        ? '세 번의 시장을 마쳤습니다. 이윤과 환경, 두 가지를 함께 봅시다.'
        : '아직 게임이 끝나지 않았어요. 지금까지의 순위입니다.'),
      U.h('div', { class: 'result-actions' },
        s.role === 'teacher' ? U.h('a', { class: 'btn', href: '#/board' }, '전자칠판') : null,
        U.h('a', { class: 'btn accent', href: s.role === 'teacher' ? '#/teacher' : '#/lobby' }, s.role === 'teacher' ? '관제실로' : '로비로'))
    ));

    var hero = U.h('div', { class: 'result-hero' });
    var winner = ranking[0];
    var envWinner = envRank[0];
    hero.appendChild(U.h('div', { class: 'winner-card', style: { '--team-color': winner.color } },
      U.h('span', { class: 'winner-label' }, '이윤 순위 1위'),
      U.h('strong', { class: 'winner-name' }, winner.name),
      U.h('span', { class: 'winner-value' }, U.money(winner.profit))));
    hero.appendChild(U.h('div', { class: 'winner-card env', style: { '--team-color': envWinner.color } },
      U.h('span', { class: 'winner-label' }, '환경점수 1위'),
      U.h('strong', { class: 'winner-name' }, envWinner.name),
      U.h('span', { class: 'winner-value' }, (st.settings.envPublic ? envWinner.env : '기록 저장됨'))));
    hero.appendChild(U.h('div', { class: 'winner-card earth' },
      U.h('span', { class: 'winner-label' }, '최종 지구 게이지'),
      U.h('strong', { class: 'winner-name' }, Math.round(st.earth.gauge) + '%'),
      U.h('span', { class: 'winner-value' }, st.earth.gauge < 35 ? '위기' : (st.earth.gauge < 55 ? '주의' : '회복'))));
    wrap.appendChild(hero);

    var tables = U.h('div', { class: 'result-tables' });
    tables.appendChild(rankTable('이윤 순위', ranking, function (r) { return U.money(r.profit); }, '판매 ' + (winner.sales || 0) + '켤레'));
    /* 환경 순위: 공개 전에는 순위 대신 기록 저장 안내 */
    var envCard = U.h('div', { class: 'panel result-table-card' }, U.h('h2', {}, '환경점수 순위'));
    if (st.settings.envPublic || final) {
      envCard.appendChild(U.h('table', { class: 'board-table' },
        U.h('thead', {}, U.h('tr', {}, U.h('th', {}, '순위'), U.h('th', {}, '모둠'), U.h('th', {}, '환경점수'), U.h('th', {}, '판매'))),
        U.h('tbody', {}, envRank.map(function (r, i) {
          return U.h('tr', { class: i === 0 ? 'first' : '' },
            U.h('td', {}, (i + 1) + '위'),
            U.h('td', {}, U.h('span', { class: 'rank-team' }, U.teamDot({ color: r.color }, 10), r.name)),
            U.h('td', {}, String(r.env)),
            U.h('td', {}, r.sales + '켤레'));
        }))));
    } else {
      envCard.appendChild(U.h('p', { class: 'muted' }, '환경점수는 3차 시장 정산 뒤에 공개됩니다. 지금도 모든 기록은 저장 중입니다.'));
    }
    tables.appendChild(envCard);
    wrap.appendChild(tables);

    var history = U.h('div', { class: 'panel result-history' },
      U.h('h2', {}, '차수별 기록'),
      rounds.length ? U.h('div', { class: 'history-grid' }, rounds.map(function (r) {
        return U.h('div', { class: 'history-card' },
          U.h('strong', {}, U.roundLabel(r.round)),
          U.h('span', {}, '판매 ' + r.totalSales + '켤레'),
          U.h('span', {}, '평균 환경 ' + (r.avgEnv == null ? '기록 없음' : Math.round(r.avgEnv))),
          U.h('span', { class: 'gauge-change' }, '게이지 ' + r.gaugeBefore + '% → ' + r.gaugeAfter + '%'),
          U.h('span', { class: 'muted small' }, r.movement ? '시민운동 있었음' : '시민운동 없음'));
      })) : U.h('p', { class: 'muted' }, '아직 정산된 차수가 없어요.'));
    wrap.appendChild(history);

    var feedback = U.h('div', { class: 'result-feedback' },
      U.h('h2', {}, '우리가 배운 것'),
      U.h('div', { class: 'feedback-grid' },
        U.h('div', {}, U.h('h3', {}, '기업은 사회적 책임을 져야 해요'),
          U.h('p', {}, '싼 재료만 고르면 당장 이윤은 남을 수 있어요. 하지만 지구 게이지가 내려가고, 결국 모두가 위험해집니다.')),
        U.h('div', {}, U.h('h3', {}, '특히 환경 책임이 중요해요'),
          U.h('p', {}, '재활용과 친환경 재료는 값이 비싸지만, 지구 게이지를 올리고 오래 살아남는 기업을 만듭니다.')),
        U.h('div', {}, U.h('h3', {}, '숫자로 확인해요'),
          U.h('p', {}, '이윤 순위와 환경점수 순위를 함께 보세요. 두 순위가 모두 높은 모둠이 진짜 좋은 기업입니다.'))));
    wrap.appendChild(feedback);
    wrap.appendChild(U.h('p', { class: 'result-sign' }, 'myoLab(산쌤)'));
    root.appendChild(wrap);
  }

  function rankTable(title, rows, valueFn) {
    return U.h('div', { class: 'panel result-table-card' },
      U.h('h2', {}, title),
      U.h('table', { class: 'board-table' },
        U.h('thead', {}, U.h('tr', {}, U.h('th', {}, '순위'), U.h('th', {}, '모둠'), U.h('th', {}, '값'), U.h('th', {}, '비고'))),
        U.h('tbody', {}, rows.map(function (r, i) {
          return U.h('tr', { class: i === 0 ? 'first' : '' },
            U.h('td', {}, (i + 1) + '위'),
            U.h('td', {}, U.h('span', { class: 'rank-team' }, U.teamDot({ color: r.color }, 10), r.name)),
            U.h('td', {}, valueFn(r)),
            U.h('td', {}, '판매 ' + (r.sales || 0) + '켤레'));
        }))));
  }

  window.MH_SCREENS = window.MH_SCREENS || {};
  window.MH_SCREENS.renderTeacher = renderTeacher;
  window.MH_SCREENS.renderBoard = renderBoard;
  window.MH_SCREENS.renderResult = renderResult;
  window.MH_SCREENS.stopTeacher = function () { if (tickTimer) { clearInterval(tickTimer); tickTimer = 0; } };
})();
