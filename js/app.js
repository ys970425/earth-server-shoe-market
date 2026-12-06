/* 앱 진입점 — 해시 라우터, 상단 바, 화면 갱신 */
(function () {
  'use strict';

  var S = window.MH_STORE, U = window.MH_UI, D = window.MH_DATA;
  var app = null, topbar = null;
  var rendering = false, pending = 0, lastRouteKey = null;

  function parseRoute() {
    var raw = (location.hash || '').replace(/^#\/?/, '');
    if (!raw) return { name: 'login', params: [] };
    var seg = raw.split('/');
    return { name: seg[0] || 'login', params: seg.slice(1) };
  }

  function go(hash) {
    if (location.hash === hash) renderRoute();
    else location.hash = hash;
  }

  function stopLoops() {
    if (window.MH_SCREENS && window.MH_SCREENS.stopTown) window.MH_SCREENS.stopTown();
    if (window.MH_SCREENS && window.MH_SCREENS.stopTeacher) window.MH_SCREENS.stopTeacher();
  }

  function navLink(href, label, icon, active) {
    return U.h('a', { class: 'topnav-link' + (active ? ' active' : ''), href: href },
      icon ? U.h('span', { class: 'ico', html: U.icon(icon) }) : null,
      U.h('span', {}, label));
  }

  function renderTopbar(route, session) {
    if (!topbar) return;
    U.clear(topbar);
    if (route.name === 'board') { topbar.style.display = 'none'; return; }
    topbar.style.display = '';

    var brand = U.h('a', { class: 'topbrand', href: session ? (session.role === 'teacher' ? '#/teacher' : '#/lobby') : '#/login' },
      U.h('span', { class: 'brand-mark' }, 'MY'),
      U.h('span', { class: 'brand-name' }, '지구 서버 신발 시장'));
    topbar.appendChild(brand);

    var nav = U.h('div', { class: 'topnav' });
    if (session && session.role === 'student') {
      var team = S.getTeam(session.teamId);
      nav.appendChild(navLink('#/lobby', '로비', 'lobby', route.name === 'lobby'));
      nav.appendChild(navLink('#/workshop', '공방', 'workshop', route.name === 'workshop'));
      nav.appendChild(navLink('#/town', '마을', 'town', route.name === 'town' || route.name === 'visit'));
      nav.appendChild(navLink('#/result', '결과', null, route.name === 'result'));
    } else if (session && session.role === 'teacher') {
      nav.appendChild(navLink('#/teacher', '관제실', 'teacher', route.name === 'teacher'));
      nav.appendChild(navLink('#/board', '전자칠판', 'board', route.name === 'board'));
      nav.appendChild(navLink('#/result', '결과', null, route.name === 'result'));
    }
    topbar.appendChild(nav);

    var user = U.h('div', { class: 'topuser' });
    if (session && session.role === 'student') {
      var st = S.getState();
      var t = S.getTeam(session.teamId);
      user.appendChild(U.h('div', { class: 'user-chip', style: { '--team-color': t ? t.color : '#888' } },
        U.teamDot(t, 10),
        U.h('span', { class: 'user-name' }, session.name),
        U.h('span', { class: 'user-team' }, t ? t.name : '')));
      user.appendChild(U.h('div', { class: 'hud-chip' }, U.roundLabel(S.currentRound())));
      user.appendChild(U.h('div', { class: 'hud-chip money' }, U.money(t ? t.money : 0)));
      user.appendChild(U.h('div', { class: 'hud-chip earth ' + (st.earth.gauge < 35 ? 'danger' : '') }, '지구 ' + Math.round(st.earth.gauge) + '%'));
    } else if (session && session.role === 'teacher') {
      user.appendChild(U.h('div', { class: 'user-chip teacher' }, '교사'));
      user.appendChild(U.h('div', { class: 'hud-chip' }, U.roundLabel(S.currentRound())));
      user.appendChild(U.h('div', { class: 'hud-chip earth ' + (S.getState().earth.gauge < 35 ? 'danger' : '') }, '지구 ' + Math.round(S.getState().earth.gauge) + '%'));
    }
    if (session) {
      var out = U.h('button', { class: 'btn tiny ghost logout-btn', type: 'button' },
        U.h('span', { class: 'ico', html: U.icon('out') }), '나가기');
      out.addEventListener('click', function () {
        if (window.confirm('나가시겠어요? 이 기기의 로그인이 풀립니다.')) {
          stopLoops();
          S.logout();
          go('#/login');
        }
      });
      user.appendChild(out);
    }
    topbar.appendChild(user);
  }

  function renderError(err) {
    var box = U.h('div', { class: 'fatal-error' },
      U.h('h2', {}, '화면을 그리는 중 문제가 생겼어요.'),
      U.h('p', { class: 'muted' }, String(err && err.message ? err.message : err)),
      U.h('button', { class: 'btn primary', type: 'button', onclick: function () { location.reload(); } }, '새로고침'));
    app.appendChild(box);
  }

  function renderRoute() {
    if (rendering) return;
    rendering = true;
    try {
      stopLoops();
      var route = parseRoute();
      var session = S.validateSession();
      var st = S.getState();
      var routeKey = location.hash || '#/login';
      var keepScroll = (routeKey === lastRouteKey) ? window.scrollY : 0;

      /* 로그인 상태에 따른 길잡이 */
      if (!session && route.name !== 'login') {
        location.hash = '#/login';
        rendering = false;
        return;
      }
      if (session && session.role === 'student' && (route.name === 'teacher' || route.name === 'board')) {
        location.hash = '#/lobby';
        rendering = false;
        return;
      }
      if (session && session.role === 'teacher' && ['lobby', 'workshop', 'town', 'visit'].indexOf(route.name) >= 0) {
        location.hash = '#/teacher';
        rendering = false;
        return;
      }

      document.body.setAttribute('data-route', route.name);
      renderTopbar(route, session);
      U.clear(app);

      if (route.name === 'login') {
        if (session) {
          location.hash = session.role === 'teacher' ? '#/teacher' : '#/lobby';
          rendering = false;
          return;
        }
        window.MH_SCREENS.renderLogin(app);
      } else if (route.name === 'lobby') {
        window.MH_SCREENS.renderLobby(app);
      } else if (route.name === 'workshop') {
        window.MH_SCREENS.renderWorkshop(app);
      } else if (route.name === 'town') {
        window.MH_SCREENS.renderTown(app);
      } else if (route.name === 'visit') {
        var id = Number(route.params[0] || 0);
        window.MH_SCREENS.renderVisit(app, id);
      } else if (route.name === 'teacher') {
        window.MH_SCREENS.renderTeacher(app);
      } else if (route.name === 'board') {
        window.MH_SCREENS.renderBoard(app);
      } else if (route.name === 'result') {
        window.MH_SCREENS.renderResult(app);
      } else {
        location.hash = session.role === 'teacher' ? '#/teacher' : '#/lobby';
      }
      window.scrollTo(0, keepScroll);
      lastRouteKey = routeKey;
    } catch (err) {
      if (window.console && console.error) console.error(err);
      U.clear(app);
      renderError(err);
    } finally {
      rendering = false;
    }
  }

  function scheduleRender(source) {
    if (rendering) return;
    if (source === 'local') {
      /* 내 화면에서 저장한 경우 바로 갱신 */
      if (pending) { clearTimeout(pending); pending = 0; }
      pending = setTimeout(function () { pending = 0; renderRoute(); }, 45);
    } else {
      if (pending) clearTimeout(pending);
      pending = setTimeout(function () { pending = 0; renderRoute(); }, 120);
    }
  }

  function boot() {
    app = document.getElementById('app');
    topbar = document.getElementById('topbar');
    if (!location.hash) location.hash = '#/login';
    window.addEventListener('hashchange', renderRoute);
    S.subscribe(function (state, source) { scheduleRender(source); });
    renderRoute();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
