/* 도트 마을 — 키보드로 캐릭터를 움직여 다른 모둠 로비로 들어간다. */
(function () {
  'use strict';

  var S = window.MH_STORE, U = window.MH_UI, D = window.MH_DATA;
  var W = 960, H = 620;

  var town = {
    x: 480, y: 400, dir: 'down', moving: false,
    keys: {}, nearTeamId: null, running: false, raf: 0,
    last: 0, step: 0, handlers: null, canvas: null, ctx: null,
    prompt: null, transition: null, session: null
  };

  var HOUSES = [
    { teamId: 1, x: 150, y: 120 }, { teamId: 2, x: 430, y: 84 }, { teamId: 3, x: 710, y: 120 },
    { teamId: 4, x: 170, y: 430 }, { teamId: 5, x: 430, y: 470 }, { teamId: 6, x: 700, y: 430 }
  ];
  var HOUSE_W = 150, HOUSE_H = 96;

  function stop() {
    if (town.raf) cancelAnimationFrame(town.raf);
    town.raf = 0;
    town.running = false;
    if (town.handlers) {
      window.removeEventListener('keydown', town.handlers.down);
      window.removeEventListener('keyup', town.handlers.up);
      town.handlers = null;
    }
  }

  function doorPoint(house) {
    return { x: house.x + HOUSE_W / 2, y: house.y + HOUSE_H + 8 };
  }

  function nearestHouse(px, py) {
    var best = null, bestD = 9999;
    HOUSES.forEach(function (h) {
      var d = doorPoint(h);
      var dist = Math.hypot(px - d.x, py - (d.y - 6));
      if (dist < bestD) { bestD = dist; best = h; }
    });
    return { house: best, dist: bestD };
  }

  function playerBounds() { return { x: 34, y: 34, w: 26, h: 34 }; }

  function enterTeam(teamId) {
    var team = S.getTeam(teamId);
    if (!team) return;
    if (town.transition) {
      town.transition.textContent = team.name + ' 로비로 들어가는 중…';
      town.transition.classList.add('on');
    }
    setTimeout(function () { location.hash = '#/visit/' + teamId; }, 620);
  }

  function enterOwnLobby() {
    if (town.transition) {
      town.transition.textContent = '우리 로비로 돌아가는 중…';
      town.transition.classList.add('on');
    }
    setTimeout(function () { location.hash = '#/lobby'; }, 500);
  }

  function goWorkshop() {
    location.hash = '#/workshop';
  }

  function checkout() {
    var s = town.session;
    var team = S.getTeam(s.teamId);
    var ids = team.cart.slice();
    if (!ids.length) { U.toast('장바구니가 비어 있어요.', 'error'); return; }
    var ok = 0, errors = {};
    ids.forEach(function (id) {
      var r = S.purchase({ shoeId: id, buyerId: s.studentId });
      if (r.ok) ok += 1;
      else errors[r.error] = true;
    });
    var failList = Object.keys(errors);
    if (ok) U.toast(ok + '켤레를 구매했어요! 판매 모둠에 돈이 들어갑니다.', 'ok');
    if (failList.length) U.toast(failList.join(' / '), 'error');
  }

  function draw(ctx) {
    var st = S.getState();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);

    /* 잔디 */
    for (var ty = 0; ty < H; ty += 32) {
      for (var tx = 0; tx < W; tx += 32) {
        var odd = ((tx / 32) + (ty / 32)) % 2 === 0;
        ctx.fillStyle = odd ? '#1d3b3a' : '#193433';
        ctx.fillRect(tx, ty, 32, 32);
        if (((tx * 7 + ty * 13) % 97) === 0) {
          ctx.fillStyle = '#2b5a4d';
          ctx.fillRect(tx + 8, ty + 10, 6, 6);
          ctx.fillRect(tx + 14, ty + 16, 6, 6);
        }
      }
    }

    /* 길 */
    ctx.fillStyle = '#2e4d55';
    drawPath(ctx, 480, 400, 480, 90);
    drawPath(ctx, 480, 400, 150, 180);
    drawPath(ctx, 480, 400, 710, 180);
    drawPath(ctx, 480, 400, 170, 480);
    drawPath(ctx, 480, 400, 700, 480);
    drawPath(ctx, 480, 400, 480, 500);
    ctx.fillStyle = '#3a606a';
    ctx.beginPath();
    ctx.arc(480, 400, 54, 0, Math.PI * 2);
    ctx.fill();

    /* 광장 표시 */
    ctx.strokeStyle = 'rgba(120, 220, 220, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(480, 400, 40, 0, Math.PI * 2);
    ctx.stroke();

    /* 건물 (외관은 모두 같다) */
    HOUSES.forEach(function (house) {
      var team = S.getTeam(house.teamId);
      drawHouse(ctx, house, team);
    });

    /* 나무 */
    [[70, 90], [330, 50], [600, 48], [870, 80], [70, 560], [880, 550], [320, 570], [620, 570]].forEach(function (p) {
      drawTree(ctx, p[0], p[1]);
    });

    /* 캐릭터 */
    drawPlayer(ctx, town.x, town.y, town.dir, town.moving, st);

    /* 가까운 건물 표시 */
    var near = nearestHouse(town.x, town.y);
    if (near.dist < 78) {
      var dp = doorPoint(near.house);
      ctx.strokeStyle = '#8ff5e0';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(near.house.x - 4, near.house.y - 4, HOUSE_W + 8, HOUSE_H + 22);
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(6, 16, 28, 0.85)';
      ctx.fillRect(dp.x - 46, dp.y + 16, 92, 22);
      ctx.fillStyle = '#bffcff';
      ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Enter: 입장', dp.x, dp.y + 32);
    }
  }

  function drawPath(ctx, x1, y1, x2, y2) {
    var w = 46;
    ctx.save();
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = w;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHouse(ctx, house, team) {
    var x = house.x, y = house.y;
    /* 그림자 */
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x + 8, y + HOUSE_H + 6, HOUSE_W, 12);
    /* 벽 */
    ctx.fillStyle = '#d6c7a4';
    ctx.fillRect(x, y + 34, HOUSE_W, HOUSE_H - 34);
    ctx.fillStyle = '#c2b28c';
    ctx.fillRect(x, y + 34, HOUSE_W, 8);
    /* 지붕 (모두 같은 색/모양) */
    ctx.fillStyle = '#8b4a3b';
    for (var i = 0; i < 5; i++) {
      ctx.fillRect(x + i * 9, y + i * 7, HOUSE_W - i * 18, 9);
    }
    ctx.fillStyle = '#a95c49';
    ctx.fillRect(x + 10, y + 30, HOUSE_W - 20, 6);
    /* 창문 */
    ctx.fillStyle = '#79d6e8';
    ctx.fillRect(x + 18, y + 52, 30, 24);
    ctx.fillRect(x + HOUSE_W - 48, y + 52, 30, 24);
    ctx.fillStyle = '#2b5a67';
    ctx.fillRect(x + 32, y + 52, 3, 24);
    ctx.fillRect(x + HOUSE_W - 34, y + 52, 3, 24);
    ctx.fillRect(x + 18, y + 62, 30, 3);
    ctx.fillRect(x + HOUSE_W - 48, y + 62, 30, 3);
    /* 문 */
    ctx.fillStyle = '#5a3527';
    ctx.fillRect(x + HOUSE_W / 2 - 17, y + HOUSE_H - 38, 34, 38);
    ctx.fillStyle = '#3d231a';
    ctx.fillRect(x + HOUSE_W / 2 - 14, y + HOUSE_H - 35, 28, 35);
    ctx.fillStyle = '#ffd76e';
    ctx.fillRect(x + HOUSE_W / 2 + 6, y + HOUSE_H - 20, 4, 4);
    /* 간판 (건물 외관은 같고 이름만 다르다) */
    ctx.fillStyle = '#101b2b';
    ctx.fillRect(x + HOUSE_W / 2 - 42, y + HOUSE_H + 6, 84, 24);
    ctx.strokeStyle = team ? team.color : '#888';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + HOUSE_W / 2 - 42, y + HOUSE_H + 6, 84, 24);
    ctx.fillStyle = team ? team.color : '#ddd';
    ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(team ? team.name : '모둠', x + HOUSE_W / 2, y + HOUSE_H + 18);
    ctx.textBaseline = 'alphabetic';
  }

  function drawTree(ctx, x, y) {
    ctx.fillStyle = '#4a3223';
    ctx.fillRect(x - 5, y, 10, 28);
    ctx.fillStyle = '#2f6b4a';
    ctx.fillRect(x - 20, y - 18, 40, 26);
    ctx.fillRect(x - 14, y - 30, 28, 16);
    ctx.fillStyle = '#3d8a5d';
    ctx.fillRect(x - 16, y - 22, 12, 10);
    ctx.fillRect(x + 6, y - 12, 10, 8);
    ctx.fillStyle = '#24523a';
    ctx.fillRect(x - 20, y + 4, 40, 6);
  }

  function drawPlayer(ctx, x, y, dir, moving, st) {
    var s = town.session;
    var female = s && s.gender === 'female';
    var bob = moving ? Math.round(Math.sin(town.step / 3) * 2) : 0;
    var px = Math.round(x), py = Math.round(y + bob);
    /* 그림자 */
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(px, py + 20, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    /* 다리 */
    ctx.fillStyle = female ? '#4b3b70' : '#243a63';
    ctx.fillRect(px - 8, py + 8, 6, 12);
    ctx.fillRect(px + 2, py + 8, 6, 12);
    /* 몸 */
    ctx.fillStyle = female ? '#e274a8' : '#3f7fd6';
    ctx.fillRect(px - 10, py - 6, 20, 16);
    ctx.fillStyle = female ? '#f493c0' : '#63a4f2';
    ctx.fillRect(px - 10, py - 6, 20, 4);
    /* 팔 */
    ctx.fillStyle = female ? '#e274a8' : '#3f7fd6';
    ctx.fillRect(px - 13, py - 4, 4, 12);
    ctx.fillRect(px + 9, py - 4, 4, 12);
    /* 머리 */
    ctx.fillStyle = '#f1c9a5';
    ctx.fillRect(px - 9, py - 22, 18, 17);
    if (female) {
      ctx.fillStyle = '#6b3f2a';
      ctx.fillRect(px - 11, py - 24, 22, 9);
      ctx.fillRect(px - 11, py - 24, 5, 20);
      ctx.fillRect(px + 6, py - 24, 5, 20);
    } else {
      ctx.fillStyle = '#2a2018';
      ctx.fillRect(px - 10, py - 24, 20, 8);
      ctx.fillRect(px - 10, py - 24, 4, 12);
    }
    /* 눈 */
    ctx.fillStyle = '#1a1a1a';
    if (dir === 'left') {
      ctx.fillRect(px - 5, py - 15, 3, 3);
    } else if (dir === 'right') {
      ctx.fillRect(px + 3, py - 15, 3, 3);
    } else {
      ctx.fillRect(px - 5, py - 15, 3, 3);
      ctx.fillRect(px + 3, py - 15, 3, 3);
    }
    /* 이름 */
    var name = s ? s.name : '';
    if (name) {
      ctx.font = 'bold 14px "Malgun Gothic", sans-serif';
      ctx.textAlign = 'center';
      var tw = ctx.measureText(name).width;
      ctx.fillStyle = 'rgba(5, 12, 24, 0.8)';
      ctx.fillRect(px - tw / 2 - 6, py - 48, tw + 12, 20);
      ctx.fillStyle = '#eafcff';
      ctx.fillText(name, px, py - 33);
    }
  }

  function tick(ts) {
    if (!town.running) return;
    var dt = Math.min(0.05, (ts - (town.last || ts)) / 1000);
    town.last = ts;
    var k = town.keys;
    var dx = 0, dy = 0;
    if (k['arrowleft'] || k['a']) dx -= 1;
    if (k['arrowright'] || k['d']) dx += 1;
    if (k['arrowup'] || k['w']) dy -= 1;
    if (k['arrowdown'] || k['s']) dy += 1;
    town.moving = !!(dx || dy);
    if (town.moving) {
      var len = Math.hypot(dx, dy);
      var speed = 190;
      town.x += (dx / len) * speed * dt;
      town.y += (dy / len) * speed * dt;
      if (Math.abs(dx) > Math.abs(dy)) town.dir = dx > 0 ? 'right' : 'left';
      else if (dy !== 0) town.dir = dy > 0 ? 'down' : 'up';
      town.step += speed * dt / 12;
    }
    town.x = Math.max(30, Math.min(W - 30, town.x));
    town.y = Math.max(40, Math.min(H - 30, town.y));

    if (town.prompt) {
      var near = nearestHouse(town.x, town.y);
      town.nearTeamId = near.dist < 78 ? near.house.teamId : null;
      if (town.nearTeamId) {
        var t = S.getTeam(town.nearTeamId);
        town.prompt.textContent = (t ? t.name : '') + ' · Enter 키로 입장';
        town.prompt.classList.add('on');
      } else {
        town.prompt.classList.remove('on');
      }
    }

    draw(town.ctx);
    town.raf = requestAnimationFrame(tick);
  }

  function bindKeys() {
    var down = function (e) {
      var key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].indexOf(key) >= 0) e.preventDefault();
      town.keys[key] = true;
      if ((key === 'enter' || key === 'e') && town.nearTeamId) {
        e.preventDefault();
        enterTeam(town.nearTeamId);
      }
    };
    var up = function (e) { town.keys[e.key.toLowerCase()] = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    town.handlers = { down: down, up: up };
  }

  function renderSide(s, team) {
    var side = U.h('div', { class: 'town-side' });
    side.appendChild(U.h('div', { class: 'panel town-panel' },
      U.h('h3', {}, '빠른 이동'),
      U.h('div', { class: 'fast-grid' }, S.getState().teams.map(function (t) {
        if (t.id === s.teamId) {
          return U.h('button', { class: 'fast-btn mine', type: 'button', onclick: enterOwnLobby, style: { '--team-color': t.color } },
            U.teamDot(t, 10), U.h('span', {}, '내 로비'), U.h('small', {}, t.name));
        }
        return U.h('button', { class: 'fast-btn', type: 'button', onclick: function () { enterTeam(t.id); }, style: { '--team-color': t.color } },
          U.teamDot(t, 10), U.h('span', {}, t.name), U.h('small', {}, '구매하러 가기'));
      })),
      U.h('button', { class: 'btn wide accent', type: 'button', onclick: goWorkshop }, '공방으로 가기')
    ));

    var cart = team.cart.map(function (id) { return S.getShoe(id); }).filter(Boolean);
    var usedMovement = S.hasCitizenMovement();
    var moveCard = U.h('div', { class: 'panel town-panel movement-panel' },
      U.h('h3', {}, '시민운동'),
      U.h('p', { class: 'muted small' }, '이번 차수에 한 번, 시민들이 환경을 위해 목소리를 냅니다. 정산할 때 지구 게이지 예상이 +' + D.RULES.movementBonus + ' 올라가요.'),
      U.h('button', {
        class: 'btn wide' + (usedMovement ? '' : ' accent'),
        type: 'button',
        disabled: usedMovement ? 'disabled' : null,
        onclick: function () {
          U.safe(function () {
            S.useCitizenMovement();
            U.toast('시민운동이 일어났어요! 정산 때 지구 게이지가 +' + D.RULES.movementBonus + ' 됩니다.', 'ok');
          });
        }
      }, usedMovement ? '이번 차수 시민운동 완료' : '시민운동 일으키기'));
    side.appendChild(moveCard);

    var total = cart.reduce(function (sum, sh) { return sum + sh.price; }, 0);
    var cartCard = U.h('div', { class: 'panel town-panel cart-panel' },
      U.h('div', { class: 'panel-head' },
        U.h('h3', {}, '장바구니'),
        U.h('span', { class: 'badge' }, cart.length + '개')),
      cart.length ? U.h('div', {}, cart.map(function (shoe) {
        var seller = S.getTeam(shoe.teamId);
        return U.h('div', { class: 'cart-line' },
          U.h('span', {}, (seller ? seller.name : '') + ' · ' + ((D.shoeTypeById(shoe.typeId) || {}).name || '')),
          U.h('span', {}, U.money(shoe.price)),
          U.h('button', { class: 'link-btn', type: 'button', onclick: function () { S.removeFromCart(s.teamId, shoe.id); } }, '빼기'));
      })) : U.h('p', { class: 'muted' }, '건물에 들어가 마음에 드는 신발을 담아 보세요.'),
      U.h('div', { class: 'cart-total' },
        U.h('span', {}, '합계'), U.h('strong', {}, U.money(total))),
      U.h('button', { class: 'btn primary wide', type: 'button', disabled: cart.length ? null : 'disabled', onclick: checkout }, '한 번에 결제하기')
    );
    side.appendChild(cartCard);

    side.appendChild(U.h('div', { class: 'panel town-panel help-panel' },
      U.h('h3', {}, '조작 방법'),
      U.h('ul', { class: 'key-help' },
        U.h('li', {}, U.h('kbd', {}, 'W A S D'), ' 또는 ', U.h('kbd', {}, '방향키'), ' 로 이동'),
        U.h('li', {}, U.h('kbd', {}, 'Enter'), ' 로 건물 입장'),
        U.h('li', {}, '화면의 건물은 모두 같은 외관이에요. 간판으로 구분해요.'))
    ));
    return side;
  }

  function renderTown(root) {
    U.clear(root);
    var s = S.validateSession();
    if (!s || s.role !== 'student') { location.hash = '#/login'; return; }
    var team = S.getTeam(s.teamId);
    if (!team) { location.hash = '#/login'; return; }
    town.session = s;
    stop();

    var wrap = U.h('div', { class: 'town-screen' });
    wrap.appendChild(U.h('div', { class: 'town-head' },
      U.h('div', { class: 'town-title' },
        U.teamDot(team, 16),
        U.h('h1', {}, '신발 마을'),
        U.h('span', { class: 'round-pill' }, U.roundLabel(S.currentRound()))),
      U.h('div', { class: 'town-stats' },
        U.h('span', {}, '우리 자금 ', U.h('strong', {}, U.money(team.money))),
        U.h('span', {}, '장바구니 ', U.h('strong', {}, team.cart.length + '개')))
    ));

    var layout = U.h('div', { class: 'town-layout' });
    var stageWrap = U.h('div', { class: 'town-stage-wrap' });
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.className = 'town-canvas';
    stageWrap.appendChild(canvas);
    var prompt = U.h('div', { class: 'town-prompt' }, '');
    stageWrap.appendChild(prompt);
    var transition = U.h('div', { class: 'town-transition' }, '');
    stageWrap.appendChild(transition);
    layout.appendChild(stageWrap);
    layout.appendChild(renderSide(s, team));
    wrap.appendChild(layout);
    wrap.appendChild(U.h('p', { class: 'town-hint' }, '웨일북 키보드로 움직여요. 화면 화살표 버튼은 없어요. 건물 외관은 모두 같고, 간판으로 모둠을 구분해요.'));

    root.appendChild(wrap);

    town.canvas = canvas;
    town.ctx = canvas.getContext('2d');
    town.ctx.imageSmoothingEnabled = false;
    town.prompt = prompt;
    town.transition = transition;
    town.keys = {};
    town.running = true;
    town.last = 0;
    bindKeys();
    town.raf = requestAnimationFrame(tick);
  }

  window.MH_SCREENS = window.MH_SCREENS || {};
  window.MH_SCREENS.renderTown = renderTown;
  window.MH_SCREENS.stopTown = stop;
})();
