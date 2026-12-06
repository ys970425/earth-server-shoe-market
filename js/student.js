/* 학생 화면 — 입장, 로비, 공방, 다른 모둠 구매 */
(function () {
  'use strict';

  var S = window.MH_STORE, U = window.MH_UI, D = window.MH_DATA, P = window.MH_PIXEL;

  var loginUi = { teamId: 1, studentId: null, gender: 'male', freeName: '' };
  var workUi = { typeId: 'sneakers', parts: null, activePart: 'body', editingShoeId: null };
  var lobbyDrag = null;

  function ensureWork(teamKey) {
    if (!workUi.parts) workUi.parts = D.defaultParts(workUi.typeId);
    if (workUi.teamKey !== teamKey) {
      workUi.teamKey = teamKey;
      workUi.typeId = 'sneakers';
      workUi.parts = D.defaultParts('sneakers');
      workUi.activePart = 'body';
      workUi.editingShoeId = null;
    }
  }

  function requireStudent() {
    var s = S.validateSession();
    if (!s || s.role !== 'student') { location.hash = '#/login'; return null; }
    return s;
  }

  function openShoeModal(shoe) {
    var type = D.shoeTypeById(shoe.typeId);
    var body = U.h('div', { class: 'shoe-modal' });
    var canvas = P.createShoeCanvas(shoe, { scale: 9 });
    body.appendChild(U.h('div', { class: 'shoe-modal-preview' }, canvas));
    body.appendChild(U.h('h2', {}, (type ? type.name : '신발') + ' · ' + U.money(shoe.price)));
    body.appendChild(U.h('p', { class: 'muted' }, type ? type.desc : ''));
    var list = U.h('div', { class: 'material-list' });
    D.PARTS.forEach(function (p) {
      var m = D.materialById(shoe.parts[p.id]);
      if (!m) return;
      var g = D.gradeById(m.grade);
      list.appendChild(U.h('div', { class: 'material-row' },
        U.h('span', { class: 'part-label' }, p.name),
        U.h('span', { class: 'mat-name' }, m.name),
        U.h('span', { class: 'grade-chip grade-' + m.grade }, g ? g.name : ''),
        U.h('span', { class: 'mat-price' }, U.money(m.price) + (S.getState().settings.envPublic ? ' · 환경 ' + m.env : ''))
      ));
      list.appendChild(U.h('p', { class: 'mat-desc' }, m.desc));
    });
    body.appendChild(list);
    if (!shoe.sold) {
      body.appendChild(U.h('p', { class: 'muted' }, '환경점수는 ' + (S.getState().settings.envPublic ? ('공개: ' + shoe.env) : '3차 시장 뒤에 공개돼요. 지금도 기록은 저장하고 있어요.')));
    }
    U.modal(body, { wide: true });
  }

  function shoeCard(shoe, opts) {
    opts = opts || {};
    var type = D.shoeTypeById(shoe.typeId);
    var card = U.h('div', { class: 'shoe-card' + (shoe.sold ? ' sold' : ''), data: { shoeId: shoe.id }, tabindex: '0' });
    card.appendChild(P.createShoeCanvas(shoe, { scale: 6 }));
    var meta = U.h('div', { class: 'shoe-meta' },
      U.h('span', { class: 'shoe-type' }, type ? type.name : '신발'),
      U.h('span', { class: 'shoe-price' }, U.money(shoe.price))
    );
    card.appendChild(meta);
    var tags = U.h('div', { class: 'shoe-tags' });
    D.PARTS.forEach(function (p) {
      var m = D.materialById(shoe.parts[p.id]);
      if (m) tags.appendChild(U.h('span', { class: 'tag grade-' + m.grade }, m.name));
    });
    card.appendChild(tags);
    if (shoe.sold) card.appendChild(U.h('span', { class: 'sold-badge' }, '판매 완료'));

    var pop = U.h('div', { class: 'shoe-pop' });
    pop.appendChild(U.h('div', { class: 'pop-title' }, (type ? type.name : '신발') + ' 재료'));
    D.PARTS.forEach(function (p) {
      var m = D.materialById(shoe.parts[p.id]);
      if (!m) return;
      var g = D.gradeById(m.grade);
      pop.appendChild(U.h('div', { class: 'pop-row' },
        U.h('span', { class: 'pop-part' }, p.name),
        U.h('span', { class: 'pop-mat' }, m.name),
        U.h('span', { class: 'grade-chip grade-' + m.grade }, g ? g.name : '')
      ));
    });
    pop.appendChild(U.h('div', { class: 'pop-desc' }, type ? type.desc : ''));
    if (S.getState().settings.envPublic) {
      pop.appendChild(U.h('div', { class: 'pop-env' }, '환경점수 ' + shoe.env));
    }
    card.appendChild(pop);

    if (opts.cart) {
      if (shoe.sold) {
        card.appendChild(U.h('button', { class: 'btn small', type: 'button', disabled: 'disabled' }, '판매 완료'));
      } else {
        var add = U.h('button', { class: 'btn small accent', type: 'button' }, '장바구니 담기');
        add.addEventListener('click', function (e) {
          e.stopPropagation();
          U.safe(function () {
            S.addToCart(opts.buyerTeamId, shoe.id);
            U.toast('장바구니에 담았어요.', 'ok');
          });
        });
        card.appendChild(add);
      }
    }
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter') openShoeModal(shoe); });
    return card;
  }

  function autoPosition(index) {
    var col = index % 4;
    var row = Math.floor(index / 4);
    return { x: 6 + col * 23, y: 10 + row * 38 };
  }

  function renderStage(container, teamId, opts) {
    opts = opts || {};
    var team = S.getTeam(teamId);
    var shoes = S.getTeamShoes(teamId);
    var stage = U.h('div', { class: 'display-stage' + (opts.visit ? ' visit' : '') });
    stage.appendChild(U.h('div', { class: 'stage-grid' }));
    if (!shoes.length) {
      stage.appendChild(U.h('div', { class: 'empty-stage' },
        U.h('strong', {}, opts.visit ? '아직 전시된 신발이 없어요.' : '아직 만든 신발이 없어요.'),
        U.h('span', {}, opts.visit ? '다른 모둠을 둘러보세요.' : '공방에서 첫 신발을 만들어 보세요.')));
      container.appendChild(stage);
      return stage;
    }
    shoes.forEach(function (shoe, i) {
      var pos = (team.layout && team.layout.items && team.layout.items[shoe.id]) || autoPosition(i);
      var card = shoeCard(shoe, opts);
      card.style.left = pos.x + '%';
      card.style.top = pos.y + '%';
      stage.appendChild(card);
    });

    if (!opts.visit) {
      /* 학생이 전시 칸을 직접 옮길 수 있다 */
      Array.prototype.forEach.call(stage.querySelectorAll('.shoe-card'), function (card) {
        card.classList.add('draggable');
        card.addEventListener('pointerdown', function (e) {
          if (e.target.closest('button')) return;
          var rect = stage.getBoundingClientRect();
          var cr = card.getBoundingClientRect();
          lobbyDrag = {
            card: card, stage: stage, id: card.getAttribute('data-shoe-id'),
            offsetX: e.clientX - cr.left, offsetY: e.clientY - cr.top,
            rect: rect, moved: false, startX: e.clientX, startY: e.clientY
          };
          try { card.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
        });
        card.addEventListener('pointermove', function (e) {
          if (!lobbyDrag || lobbyDrag.card !== card) return;
          var dx = e.clientX - lobbyDrag.startX, dy = e.clientY - lobbyDrag.startY;
          if (Math.abs(dx) + Math.abs(dy) > 5) lobbyDrag.moved = true;
          var left = e.clientX - lobbyDrag.rect.left - lobbyDrag.offsetX;
          var top = e.clientY - lobbyDrag.rect.top - lobbyDrag.offsetY;
          left = Math.max(0, Math.min(lobbyDrag.rect.width - card.offsetWidth, left));
          top = Math.max(0, Math.min(lobbyDrag.rect.height - card.offsetHeight, top));
          card.style.left = left + 'px';
          card.style.top = top + 'px';
        });
        function finish(e) {
          if (!lobbyDrag || lobbyDrag.card !== card) return;
          var moved = lobbyDrag.moved;
          if (moved) {
            var items = {};
            Array.prototype.forEach.call(stage.querySelectorAll('.shoe-card'), function (c) {
              var r = c.getBoundingClientRect();
              items[c.getAttribute('data-shoe-id')] = {
                x: Math.round((r.left - lobbyDrag.rect.left) / lobbyDrag.rect.width * 1000) / 10,
                y: Math.round((r.top - lobbyDrag.rect.top) / lobbyDrag.rect.height * 1000) / 10
              };
            });
            S.saveLobbyLayout(teamId, items);
            U.toast('전시 위치를 저장했어요.', 'ok');
          } else {
            openShoeModal(S.getShoe(card.getAttribute('data-shoe-id')));
          }
          lobbyDrag = null;
        }
        card.addEventListener('pointerup', finish);
        card.addEventListener('pointercancel', finish);
      });
    } else {
      Array.prototype.forEach.call(stage.querySelectorAll('.shoe-card'), function (card) {
        card.addEventListener('click', function (e) {
          if (e.target.closest('button')) return;
          openShoeModal(S.getShoe(card.getAttribute('data-shoe-id')));
        });
      });
    }
    container.appendChild(stage);
    return stage;
  }

  function logoCell(team, editable) {
    var cell = U.h('div', { class: 'logo-cell' });
    if (team.logo) {
      cell.appendChild(U.h('img', { src: team.logo, alt: team.name + ' 로고' }));
    } else {
      cell.appendChild(U.h('div', { class: 'logo-fallback', style: { '--team-color': team.color } },
        U.h('span', { class: 'logo-mark' }, team.name.slice(0, 1)),
        U.h('span', { class: 'logo-text' }, team.name),
        U.h('span', { class: 'logo-sub' }, 'LOGO')));
    }
    if (editable) {
      var tools = U.h('div', { class: 'logo-tools' });
      var input = U.h('input', { type: 'file', accept: 'image/*', class: 'hidden-file' });
      var pick = U.h('button', { class: 'btn tiny', type: 'button' }, team.logo ? '로고 바꾸기' : '로고 올리기');
      pick.addEventListener('click', function () { input.click(); });
      input.addEventListener('change', function () {
        var f = input.files && input.files[0];
        if (!f) return;
        U.fileToDataUrl(f, 960, 540).then(function (url) {
          S.setTeamLogo(team.id, url, f.name);
          U.toast('로고를 저장했어요.', 'ok');
        }).catch(function (e) { U.toast(e.message, 'error'); });
      });
      tools.appendChild(pick);
      tools.appendChild(input);
      if (team.logo) {
        var del = U.h('button', { class: 'btn tiny ghost', type: 'button' }, '지우기');
        del.addEventListener('click', function () { S.setTeamLogo(team.id, null, ''); });
        tools.appendChild(del);
      }
      cell.appendChild(tools);
    }
    return cell;
  }

  function principleCard(team, session) {
    var canEdit = session.role === 'teacher' || session.studentId === team.leaderId;
    var card = U.h('div', { class: 'panel principle-card' },
      U.h('div', { class: 'panel-head' },
        U.h('h3', {}, '기업 경영원칙'),
        canEdit ? U.h('button', { class: 'btn tiny', type: 'button', onclick: function () { openPrincipleEditor(team, session); } }, '수정') : null
      ),
      team.principle
        ? U.h('p', { class: 'principle-text' }, '“' + team.principle + '”')
        : U.h('p', { class: 'muted' }, canEdit ? '모둠장이 경영원칙을 등록해 주세요.' : '아직 등록되지 않았어요. 모둠장이 등록할 수 있어요.'),
      U.h('p', { class: 'principle-by' }, '모둠장: ' + (team.leaderId ? (S.getStudent(team.leaderId) || {}).name || '미정' : '미정'))
    );
    return card;
  }

  function openPrincipleEditor(team, session) {
    var area = U.h('textarea', { class: 'input textarea', maxlength: '200', rows: '4', placeholder: '예: 우리는 버려진 재료를 다시 쓰는 착한 기업이 되겠습니다.' }, team.principle || '');
    var body = U.h('div', {},
      U.h('h2', {}, '기업 경영원칙 등록'),
      U.h('p', { class: 'muted' }, '전자칠판에 그대로 보여요. 200자까지 쓸 수 있어요.'),
      area
    );
    var save = U.h('button', { class: 'btn primary wide', type: 'button' }, '저장');
    save.addEventListener('click', function () {
      S.setTeamPrinciple(team.id, area.value);
      U.toast('경영원칙을 저장했어요.', 'ok');
      m.close();
    });
    body.appendChild(save);
    var m = U.modal(body);
  }

  /* ============================ 입장 화면 ============================ */
  function renderLogin(root) {
    U.clear(root);
    var st = S.getState();
    var total = st.students.length;
    if (!loginUi.teamId || loginUi.teamId > 6) loginUi.teamId = 1;
    var team = S.getTeam(loginUi.teamId);
    var roster = S.getStudentsByTeam(loginUi.teamId);

    if (loginUi.studentId && !roster.some(function (s) { return s.id === loginUi.studentId; })) {
      loginUi.studentId = null;
    }

    var wrap = U.h('div', { class: 'login-screen' });

    var hero = U.h('div', { class: 'login-hero' },
      U.h('div', { class: 'brand-large' },
        U.h('span', { class: 'brand-kicker' }, '6학년 사회 · 경제'),
        U.h('h1', {}, '지구 서버 ', U.h('span', { class: 'accent-text' }, '신발 시장')),
        U.h('p', {}, '우리 모둠은 신발 기업. 재료를 골라 신발을 만들고, 시장에서 겨뤄요. 지구 게이지를 지키는 기업이 살아남습니다.')
      ),
      U.h('button', { class: 'btn teacher-door', type: 'button', onclick: openTeacherModal },
        U.h('span', { class: 'teacher-door-icon', html: U.icon('teacher') }),
        U.h('span', {}, '교사 로그인'),
        U.h('small', {}, '체험 비밀번호 1234')
      )
    );
    wrap.appendChild(hero);

    var steps = U.h('div', { class: 'login-steps' },
      U.h('div', { class: 'step-chip' }, U.h('b', {}, '1'), '모둠 고르기'),
      U.h('div', { class: 'step-chip' }, U.h('b', {}, '2'), '내 이름 고르기'),
      U.h('div', { class: 'step-chip' }, U.h('b', {}, '3'), '남/여 고르고 입장')
    );
    wrap.appendChild(steps);

    var panel = U.h('div', { class: 'panel login-panel' });
    panel.appendChild(U.h('h2', { class: 'panel-title' }, '모둠을 골라 주세요'));
    var teamGrid = U.h('div', { class: 'team-pick-grid' });
    st.teams.forEach(function (t) {
      var count = S.getStudentsByTeam(t.id).length;
      var btn = U.h('button', {
        class: 'team-pick' + (t.id === loginUi.teamId ? ' selected' : ''),
        type: 'button',
        style: { '--team-color': t.color },
        onclick: function () {
          loginUi.teamId = t.id;
          loginUi.studentId = null;
          renderLogin(root);
        }
      },
        U.teamDot(t, 14),
        U.h('span', { class: 'team-pick-name' }, t.name),
        U.h('span', { class: 'team-pick-count' }, count ? count + '명' : '명단 없음'));
      teamGrid.appendChild(btn);
    });
    panel.appendChild(teamGrid);

    panel.appendChild(U.h('h2', { class: 'panel-title' }, '내 이름을 골라 주세요'));
    if (total > 0 && roster.length) {
      var chips = U.h('div', { class: 'name-chips' });
      roster.forEach(function (s) {
        var chip = U.h('button', {
          class: 'name-chip' + (loginUi.studentId === s.id ? ' selected' : ''),
          type: 'button',
          onclick: function () { loginUi.studentId = s.id; loginUi.freeName = ''; renderLogin(root); }
        }, s.name);
        chips.appendChild(chip);
      });
      panel.appendChild(chips);
      panel.appendChild(U.h('p', { class: 'muted small' }, '명단에 없으면 아래에 이름을 직접 써도 돼요. (교사가 나중에 정리할 수 있어요.)'));
    } else if (total > 0) {
      panel.appendChild(U.h('p', { class: 'muted' }, st.teams[loginUi.teamId - 1].name + '에는 아직 등록된 학생이 없어요. 이름을 직접 써 주세요.'));
    } else {
      panel.appendChild(U.h('p', { class: 'muted' }, '교사가 아직 명단을 등록하지 않았어요. 이름을 직접 써서 입장해 주세요.'));
    }

    var nameInput = U.h('input', {
      class: 'input name-input', type: 'text', maxlength: '12',
      placeholder: '내 이름 (예: 김하늘)',
      value: loginUi.freeName,
      oninput: function (e) { loginUi.freeName = e.target.value; loginUi.studentId = null; }
    });
    panel.appendChild(nameInput);

    panel.appendChild(U.h('h2', { class: 'panel-title' }, '성별을 골라 주세요'));
    var genderRow = U.h('div', { class: 'gender-row' });
    [['male', '남학생', 'male'], ['female', '여학생', 'female']].forEach(function (g) {
      var b = U.h('button', {
        class: 'gender-pick ' + g[2] + (loginUi.gender === g[0] ? ' selected' : ''),
        type: 'button',
        onclick: function () { loginUi.gender = g[0]; renderLogin(root); }
      }, U.h('span', { class: 'avatar ' + g[2], 'aria-hidden': 'true' }), U.h('span', {}, g[1]));
      genderRow.appendChild(b);
    });
    panel.appendChild(genderRow);

    var enter = U.h('button', { class: 'btn primary huge wide', type: 'button' }, '입장하기');
    enter.addEventListener('click', function () {
      var payload = { teamId: loginUi.teamId, gender: loginUi.gender };
      if (loginUi.studentId) payload.studentId = loginUi.studentId;
      else payload.name = loginUi.freeName || (roster.length === 1 ? roster[0].name : '');
      if (!payload.studentId && !String(payload.name || '').trim()) {
        U.toast('내 이름을 골라 주세요.', 'error');
        nameInput.focus();
        return;
      }
      var s = U.safe(function () { return S.loginStudent(payload); });
      if (s) { U.toast('입장했어요. 환영합니다!', 'ok'); location.hash = '#/lobby'; }
    });
    panel.appendChild(enter);
    panel.appendChild(U.h('p', { class: 'device-note' }, '이 기기는 입장한 모둠·학생으로 고정돼요. 새로고침해도 그대로예요. 잘못 골랐다면 교사에게 초기화를 부탁하세요.'));

    wrap.appendChild(panel);
    root.appendChild(wrap);
  }

  function openTeacherModal() {
    var input = U.h('input', {
      class: 'input input-pw', type: 'password', placeholder: '비밀번호',
      autocomplete: 'current-password', style: { color: '#0b1220', background: '#ffffff' }
    });
    var body = U.h('div', { class: 'teacher-modal' },
      U.h('h2', {}, '교사 로그인'),
      U.h('p', { class: 'muted' }, '학생 화면과 다른 관제실로 들어갑니다. 비밀번호만 입력하세요.'),
      input,
      U.h('p', { class: 'hint' }, '체험 비밀번호는 1234입니다. 공개 체험용 앱이므로 실제 개인정보나 민감한 자료를 입력하지 마세요.')
    );
    var go = U.h('button', { class: 'btn primary wide', type: 'button' }, '관제실 열기');
    function submit() {
      var ok = U.safe(function () { return S.loginTeacher(input.value); });
      if (ok) { m.close(); U.toast('교사로 입장했어요.', 'ok'); location.hash = '#/teacher'; }
    }
    go.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
    body.appendChild(go);
    body.appendChild(      U.h('p', { class: 'muted small' }, '체험 비밀번호: 1234 · 관제실에서 바꿀 수 있어요.'));
    var m = U.modal(body);
    setTimeout(function () { input.focus(); }, 30);
  }

  /* ============================ 로비 ============================ */
  function renderLobby(root) {
    U.clear(root);
    var s = requireStudent();
    if (!s) return;
    var team = S.getTeam(s.teamId);
    if (!team) { location.hash = '#/login'; return; }
    var stats = S.teamStats(team.id);
    var st = S.getState();

    var wrap = U.h('div', { class: 'lobby-screen' });
    var top = U.h('div', { class: 'lobby-top' },
      U.h('div', { class: 'lobby-team-badge', style: { '--team-color': team.color } },
        U.teamDot(team, 12),
        U.h('strong', {}, team.name),
        U.h('span', { class: 'round-pill' }, U.roundLabel(S.currentRound()))
      ),
      U.h('div', { class: 'lobby-top-actions' },
        U.h('a', { class: 'btn accent', href: '#/workshop' }, U.h('span', { class: 'ico', html: U.icon('workshop') }), '공방 가기'),
        U.h('a', { class: 'btn', href: '#/town' }, U.h('span', { class: 'ico', html: U.icon('town') }), '마을 가기')
      )
    );
    wrap.appendChild(top);

    var main = U.h('div', { class: 'lobby-main' });
    var left = U.h('div', { class: 'lobby-left' });
    var logoHead = U.h('div', { class: 'logo-head' },
      U.h('span', {}, '기업 로고 전시 칸'),
      U.h('span', { class: 'muted small' }, '가로형 16:9'));
    left.appendChild(logoHead);
    left.appendChild(logoCell(team, true));

    var displayHead = U.h('div', { class: 'display-head' },
      U.h('h2', {}, '신발 전시장'),
      U.h('span', { class: 'muted small' }, '신발을 끌어서 원하는 곳에 놓아 보세요. 마우스를 올리면 재료가 보여요.')
    );
    left.appendChild(displayHead);
    renderStage(left, team.id, {});
    main.appendChild(left);

    var right = U.h('div', { class: 'lobby-right' });
    var statCard = U.h('div', { class: 'panel stat-card' },
      U.h('h3', {}, '우리 기업 현황'),
      U.h('div', { class: 'stat-grid' },
        statBox('보유 자금', U.money(team.money), 'money'),
        statBox('누적 이윤', U.money(stats.profit), 'profit'),
        statBox('판매한 신발', stats.sold + '켤레', 'sold'),
        statBox('전시 중', stats.unsold + '켤레', 'unsold'))
    );
    right.appendChild(statCard);
    right.appendChild(principleCard(team, s));

    var cartCard = U.h('div', { class: 'panel cart-card' },
      U.h('div', { class: 'panel-head' }, U.h('h3', {}, '장바구니'), U.h('span', { class: 'badge' }, team.cart.length + '개')),
      team.cart.length
        ? U.h('div', {}, team.cart.map(function (id) {
            var shoe = S.getShoe(id);
            if (!shoe) return null;
            var seller = S.getTeam(shoe.teamId);
            return U.h('div', { class: 'cart-line' },
              U.h('span', {}, (seller ? seller.name : '') + ' · ' + (D.shoeTypeById(shoe.typeId) || {}).name),
              U.h('span', {}, U.money(shoe.price)));
          }))
        : U.h('p', { class: 'muted' }, '아직 담은 신발이 없어요. 마을에서 다른 모둠 신발을 담아 보세요.'),
      U.h('a', { class: 'btn small', href: '#/town' }, '마을에서 결제하기')
    );
    right.appendChild(cartCard);

    main.appendChild(right);
    wrap.appendChild(main);

    var tip = U.h('div', { class: 'lobby-tip' },
      U.h('strong', {}, '이번 차수: ' + U.roundLabel(st.settings.currentRound)),
      U.h('span', {}, st.settings.currentRound === 3 ? '3차 시장에서는 신발 디자인만 바꿀 수 있어요.' : '공방에서 신발을 만들고, 마을에서 다른 모둠 신발을 사 보세요.')
    );
    wrap.appendChild(tip);
    root.appendChild(wrap);
  }

  function statBox(label, value, kind) {
    return U.h('div', { class: 'stat-box ' + (kind || '') },
      U.h('span', { class: 'stat-label' }, label),
      U.h('strong', { class: 'stat-value' }, value));
  }

  /* ============================ 다른 모둠 구매 ============================ */
  function renderVisit(root, teamId) {
    U.clear(root);
    var s = requireStudent();
    if (!s) return;
    var team = S.getTeam(teamId);
    if (!team) { location.hash = '#/town'; return; }
    if (team.id === s.teamId) { location.hash = '#/lobby'; return; }

    var votes = S.votesFor();
    var mine = S.myVote(s.studentId);
    var myTeam = S.getTeam(s.teamId);

    var wrap = U.h('div', { class: 'visit-screen' });
    wrap.appendChild(U.h('div', { class: 'visit-head' },
      U.h('a', { class: 'btn ghost', href: '#/town' }, '← 마을로'),
      U.h('div', { class: 'visit-title' },
        U.teamDot(team, 16),
        U.h('h1', {}, team.name),
        U.h('span', { class: 'round-pill' }, U.roundLabel(S.currentRound()))),
      U.h('div', { class: 'visit-money' },
        U.h('span', { class: 'muted small' }, '우리 자금'),
        U.h('strong', {}, U.money(myTeam.money)))
    ));

    var grid = U.h('div', { class: 'visit-grid' });
    var stageWrap = U.h('div', { class: 'visit-stage-wrap' });
    if (team.principle) {
      stageWrap.appendChild(U.h('div', { class: 'visit-principle' }, '“' + team.principle + '”'));
    } else {
      stageWrap.appendChild(U.h('div', { class: 'visit-principle muted' }, '아직 경영원칙이 등록되지 않았어요.'));
    }
    renderStage(stageWrap, team.id, { visit: true, cart: true, buyerTeamId: s.teamId });
    grid.appendChild(stageWrap);

    var side = U.h('div', { class: 'visit-side' });
    var voteCard = U.h('div', { class: 'panel vote-card' },
      U.h('h3', {}, '이 모둠에 투표'),
      U.h('p', { class: 'vote-count' }, U.h('strong', {}, (votes[team.id] || 0)), '표'),
      mine
        ? U.h('p', { class: 'muted' }, mine.teamId === team.id ? '이 모둠에 투표했어요.' : '이번 차수 투표를 마쳤어요. (다른 모둠)')
        : U.h('button', { class: 'btn primary wide', type: 'button', onclick: function () {
            var r = S.castVote({ voterId: s.studentId, teamId: team.id });
            if (r.ok) U.toast('투표했어요!', 'ok'); else U.toast(r.error, 'error');
          } }, '투표하기')
    );
    side.appendChild(voteCard);

    var cart = myTeam.cart.map(function (id) { return S.getShoe(id); }).filter(Boolean);
    var cartCard = U.h('div', { class: 'panel cart-card' },
      U.h('div', { class: 'panel-head' }, U.h('h3', {}, '장바구니'), U.h('span', { class: 'badge' }, cart.length + '개')),
      cart.length
        ? U.h('div', {}, cart.map(function (shoe) {
            var seller = S.getTeam(shoe.teamId);
            return U.h('div', { class: 'cart-line' },
              U.h('span', {}, (seller ? seller.name : '') + ' · ' + (D.shoeTypeById(shoe.typeId) || {}).name),
              U.h('span', {}, U.money(shoe.price)),
              U.h('button', { class: 'link-btn', type: 'button', onclick: function () { S.removeFromCart(s.teamId, shoe.id); } }, '빼기'));
          }))
        : U.h('p', { class: 'muted' }, '아직 담은 신발이 없어요.'),
      U.h('a', { class: 'btn small accent', href: '#/town' }, '마을에서 결제하기')
    );
    side.appendChild(cartCard);
    grid.appendChild(side);

    wrap.appendChild(grid);
    root.appendChild(wrap);
  }

  /* ============================ 공방 ============================ */
  function gaugeClass(v) { return v < 35 ? 'danger' : (v < 55 ? 'warn' : 'good'); }

  function renderWorkshop(root) {
    U.clear(root);
    var s = requireStudent();
    if (!s) return;
    var team = S.getTeam(s.teamId);
    if (!team) { location.hash = '#/login'; return; }
    ensureWork(team.id);
    var round = S.currentRound();
    var st = S.getState();
    var parts = workUi.parts;
    var type = D.shoeTypeById(workUi.typeId) || D.SHOE_TYPES[0];
    var materialCost = S.materialCostOfParts(parts);
    var totalCost = materialCost + D.RULES.laborCost;
    var price = S.priceOfCost(totalCost);
    var env = S.envScoreOfParts(parts);
    var stats = S.teamStats(team.id);
    var ranking = S.profitRanking();
    var rank = 1;
    ranking.forEach(function (r, i) { if (r.teamId === team.id) rank = i + 1; });
    var expected = S.computeExpectedGauge();

    var wrap = U.h('div', { class: 'workshop-screen' });

    /* 상단: 지구 게이지 + 점수판 */
    var top = U.h('div', { class: 'workshop-top' });
    var earth = U.h('div', { class: 'panel earth-card ' + gaugeClass(st.earth.gauge) },
      U.h('div', { class: 'earth-head' },
        U.h('span', { class: 'earth-label' }, '지구 게이지'),
        U.h('strong', { class: 'earth-number' }, Math.round(st.earth.gauge) + '%')),
      U.h('div', { class: 'gauge-track' }, U.h('div', { class: 'gauge-fill', style: { width: st.earth.gauge + '%' } })),
      U.h('div', { class: 'earth-foot' },
        U.h('span', {}, st.earth.gauge < 35 ? '위기! 지구가 신음하고 있어요.' : (st.earth.gauge < 55 ? '주의. 친환경 재료가 필요해요.' : '회복 중이에요.')),
        U.h('span', { class: 'expected' }, '예상 ' + expected.value + '% (', U.signed(expected.delta), ')'))
    );
    top.appendChild(earth);

    var score = U.h('div', { class: 'panel score-card' },
      U.h('div', { class: 'score-main' },
        U.h('span', { class: 'muted small' }, '이윤 순위'),
        U.h('strong', { class: 'rank-big' }, rank + '위'),
        U.h('span', { class: 'muted small' }, '/ 6모둠')),
      U.h('div', { class: 'score-grid' },
        statBox('보유 자금', U.money(team.money), 'money'),
        statBox('누적 이윤', U.money(stats.profit), 'profit'),
        statBox('판매', stats.sold + '켤레', 'sold'),
        statBox('차수', U.roundLabel(round).replace(' 시장', ''), 'round')));
    top.appendChild(score);
    wrap.appendChild(top);

    /* 본문 */
    var main = U.h('div', { class: 'workshop-main' });
    var left = U.h('div', { class: 'workshop-left panel' });

    var typeTabs = U.h('div', { class: 'type-tabs' });
    D.SHOE_TYPES.forEach(function (t) {
      var b = U.h('button', {
        class: 'type-tab' + (t.id === workUi.typeId ? ' selected' : ''),
        type: 'button',
        onclick: function () { workUi.typeId = t.id; renderWorkshop(root); }
      }, t.name);
      typeTabs.appendChild(b);
    });
    left.appendChild(typeTabs);

    var previewWrap = U.h('div', { class: 'preview-wrap' });
    var previewCanvas = document.createElement('canvas');
    P.renderShoe(previewCanvas, { typeId: workUi.typeId, parts: parts }, { scale: 8 });
    previewCanvas.classList.add('big-shoe');
    previewWrap.appendChild(previewCanvas);
    previewWrap.appendChild(U.h('div', { class: 'preview-glow' }));
    left.appendChild(previewWrap);
    left.appendChild(U.h('p', { class: 'muted small center' }, type.desc));

    var selectedList = U.h('div', { class: 'selected-parts' });
    D.PARTS.forEach(function (p) {
      var m = D.materialById(parts[p.id]);
      var g = m ? D.gradeById(m.grade) : null;
      selectedList.appendChild(U.h('div', { class: 'selected-part' },
        U.h('span', { class: 'selected-part-name' }, p.name),
        U.h('span', { class: 'swatch', style: { background: P.swatchCss(m) } }),
        U.h('span', { class: 'selected-mat' }, m ? m.name : '—'),
        g ? U.h('span', { class: 'grade-chip grade-' + g.id }, g.name) : null,
        U.h('span', { class: 'selected-price' }, m ? U.money(m.price) : '')
      ));
    });
    left.appendChild(selectedList);

    var calc = U.h('div', { class: 'calc-box' },
      calcRow('재료비', U.money(materialCost)),
      calcRow('제작비', U.money(D.RULES.laborCost)),
      calcRow('판매가 (원가×' + D.RULES.markup + ')', U.money(price), 'strong'),
      calcRow('예상 이윤', U.money(price - totalCost), 'profit'),
      calcRow('환경점수', st.settings.envPublic ? String(env) : '3차 시장 뒤 공개', st.settings.envPublic ? 'env' : 'muted')
    );
    left.appendChild(calc);

    var editing = workUi.editingShoeId ? S.getShoe(workUi.editingShoeId) : null;
    var canCraft = round < 3 || !!editing || S.getUnsoldShoes(team.id).length === 0;
    var actionRow = U.h('div', { class: 'craft-actions' });
    var craftLabel = editing ? '디자인 저장'
      : (round === 3
        ? (S.getUnsoldShoes(team.id).length === 0 ? '3차 예외 제작' : '3차는 디자인만 수정')
        : '신발 만들기');
    var craftBtn = U.h('button', { class: 'btn primary huge wide', type: 'button' }, craftLabel);
    craftBtn.disabled = !canCraft;
    craftBtn.addEventListener('click', function () {
      U.safe(function () {
        if (editing) {
          S.editShoeDesign(editing.id, workUi.typeId, parts);
          workUi.editingShoeId = null;
          U.toast('디자인을 저장했어요.', 'ok');
        } else {
          S.craftShoe(team.id, workUi.typeId, parts);
          U.toast('신발을 만들었어요! 전시장에 놓였습니다.', 'ok');
        }
      });
    });
    actionRow.appendChild(craftBtn);
    if (editing) {
      var cancel = U.h('button', { class: 'btn ghost', type: 'button' }, '수정 취소');
      cancel.addEventListener('click', function () { workUi.editingShoeId = null; renderWorkshop(root); });
      actionRow.appendChild(cancel);
    }
    left.appendChild(actionRow);

    if (round === 3) {
      left.appendChild(U.h('p', { class: 'rule-note' }, editing
        ? '3차 시장은 디자인만 바꿔요. 재료 차액만 정산합니다. (제작비는 다시 받지 않아요.)'
        : '3차 시장에서는 새로 만들지 않고 디자인만 바꿀 수 있어요. 아래에서 고칠 신발을 선택하세요.'));
    } else {
      left.appendChild(U.h('p', { class: 'rule-note' }, '재료를 고르면 위 신발 그림이 바로 바뀝니다. 만든 신발은 로비 전시장에 놓입니다.'));
    }

    /* 내 신발 목록 */
    var inv = U.h('div', { class: 'inventory' },
      U.h('div', { class: 'panel-head' }, U.h('h3', {}, '우리 신발 (' + S.getTeamShoes(team.id).length + ')'))
    );
    var shoes = S.getTeamShoes(team.id).slice().sort(function (a, b) { return (a.sold ? 1 : 0) - (b.sold ? 1 : 0) || b.createdAt - a.createdAt; });
    if (!shoes.length) {
      inv.appendChild(U.h('p', { class: 'muted' }, '아직 만든 신발이 없어요.'));
    } else {
      var invGrid = U.h('div', { class: 'inv-grid' });
      shoes.forEach(function (shoe) {
        var t = D.shoeTypeById(shoe.typeId);
        var card = U.h('div', { class: 'inv-card' + (shoe.sold ? ' sold' : '') + (workUi.editingShoeId === shoe.id ? ' editing' : '') });
        card.appendChild(P.createShoeCanvas(shoe, { scale: 4 }));
        card.appendChild(U.h('div', { class: 'inv-meta' },
          U.h('strong', {}, t ? t.name : '신발'),
          U.h('span', {}, U.money(shoe.price)),
          U.h('span', { class: 'muted small' }, shoe.sold ? '판매 완료' : ('환경 ' + (st.settings.envPublic ? shoe.env : '비공개')))
        ));
        if (!shoe.sold && round === 3) {
          var edit = U.h('button', { class: 'btn tiny accent', type: 'button' }, '디자인 수정');
          edit.addEventListener('click', function () {
            workUi.editingShoeId = shoe.id;
            workUi.typeId = shoe.typeId;
            workUi.parts = Object.assign({}, shoe.parts);
            workUi.activePart = 'body';
            renderWorkshop(root);
          });
          card.appendChild(edit);
        }
        invGrid.appendChild(card);
      });
      inv.appendChild(invGrid);
    }
    left.appendChild(inv);
    main.appendChild(left);

    /* 재료 선택 */
    var right = U.h('div', { class: 'workshop-right panel' });
    right.appendChild(U.h('h2', { class: 'panel-title' }, '재료 고르기'));
    var partTabs = U.h('div', { class: 'part-tabs' });
    D.PARTS.forEach(function (p) {
      var m = D.materialById(parts[p.id]);
      var b = U.h('button', {
        class: 'part-tab' + (workUi.activePart === p.id ? ' selected' : ''),
        type: 'button',
        onclick: function () { workUi.activePart = p.id; renderWorkshop(root); }
      },
        U.h('span', { class: 'part-tab-name' }, p.name),
        U.h('span', { class: 'part-tab-mat' }, m ? m.name : ''));
      partTabs.appendChild(b);
    });
    right.appendChild(partTabs);
    right.appendChild(U.h('p', { class: 'part-desc' }, (D.partById(workUi.activePart) || {}).desc || ''));

    D.GRADES.forEach(function (g) {
      var locked = g.unlockRound > round;
      var section = U.h('div', { class: 'grade-section' + (locked ? ' locked' : '') });
      section.appendChild(U.h('div', { class: 'grade-head' },
        U.h('span', { class: 'grade-name grade-' + g.id }, g.name),
        U.h('span', { class: 'muted small' }, locked ? (g.unlockRound + '차 시장 해금') : g.note)));
      var grid = U.h('div', { class: 'material-grid' });
      D.materialsFor(workUi.activePart).filter(function (m) { return m.grade === g.id; }).forEach(function (m) {
        var isLocked = g.unlockRound > round;
        var selected = parts[workUi.activePart] === m.id;
        var btn = U.h('button', {
          class: 'material-card' + (isLocked ? ' locked' : '') + (selected ? ' selected' : ''),
          type: 'button', disabled: isLocked ? 'disabled' : null,
          onclick: function () {
            if (isLocked) return;
            workUi.parts[workUi.activePart] = m.id;
            renderWorkshop(root);
          }
        },
          U.h('span', { class: 'mat-swatch', style: { background: P.swatchCss(m) } }),
          U.h('span', { class: 'mat-info' },
            U.h('strong', {}, m.name),
            U.h('span', { class: 'mat-price' }, U.money(m.price)),
            st.settings.envPublic ? U.h('span', { class: 'mat-env' }, '환경 ' + m.env) : null),
          isLocked ? U.h('span', { class: 'lock-badge' }, g.unlockRound + '차 해금') : null,
          selected ? U.h('span', { class: 'pick-badge' }, '선택') : null
        );
        grid.appendChild(btn);
      });
      section.appendChild(grid);
      right.appendChild(section);
    });

    right.appendChild(U.h('div', { class: 'env-note' },
      U.h('strong', {}, st.settings.envPublic ? '환경점수가 공개됐어요.' : '환경점수는 아직 비공개예요.'),
      U.h('p', {}, st.settings.envPublic
        ? '재료의 환경점수 합계가 그대로 보여요. 지구를 생각한 재료를 고르세요.'
        : '지금도 모든 재료의 환경점수와 판매 기록은 저장하고 있어요. 3차 시장 뒤에 공개됩니다.')));
    main.appendChild(right);
    wrap.appendChild(main);
    root.appendChild(wrap);
  }

  function calcRow(label, value, kind) {
    return U.h('div', { class: 'calc-row ' + (kind || '') },
      U.h('span', {}, label), U.h('strong', {}, value));
  }

  window.MH_SCREENS = window.MH_SCREENS || {};
  window.MH_SCREENS.renderLogin = renderLogin;
  window.MH_SCREENS.renderLobby = renderLobby;
  window.MH_SCREENS.renderVisit = renderVisit;
  window.MH_SCREENS.renderWorkshop = renderWorkshop;
  window.MH_SCREENS.renderLoginReset = function () { loginUi = { teamId: 1, studentId: null, gender: 'male', freeName: '' }; };
})();
