/* 공통 UI 도우미 */
(function () {
  'use strict';

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'style' && typeof v === 'object') {
          Object.keys(v).forEach(function (s) { el.style[s] = v[s]; });
        } else if (k.slice(0, 2) === 'on' && typeof v === 'function') {
          el.addEventListener(k.slice(2).toLowerCase(), v);
        } else if (k === 'data') {
          Object.keys(v).forEach(function (d) { el.setAttribute('data-' + d, v[d]); });
        } else {
          el.setAttribute(k, v);
        }
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      if (Array.isArray(c)) {
        c.forEach(function (cc) { if (cc) el.appendChild(typeof cc === 'string' ? document.createTextNode(cc) : cc); });
      } else if (typeof c === 'string' || typeof c === 'number') {
        el.appendChild(document.createTextNode(String(c)));
      } else {
        el.appendChild(c);
      }
    }
    return el;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function money(n) {
    n = Math.round(Number(n) || 0);
    return n.toLocaleString('ko-KR') + 'M';
  }
  function signed(n) {
    n = Math.round(Number(n) || 0);
    return (n > 0 ? '+' : '') + n.toLocaleString('ko-KR');
  }

  var toastWrap = null;
  function toast(message, kind) {
    if (!toastWrap) {
      toastWrap = document.getElementById('toast-wrap');
      if (!toastWrap) {
        toastWrap = h('div', { id: 'toast-wrap' });
        document.body.appendChild(toastWrap);
      }
    }
    var t = h('div', { class: 'toast ' + (kind || 'info') }, message);
    toastWrap.appendChild(t);
    setTimeout(function () {
      t.classList.add('out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 350);
    }, kind === 'error' ? 3600 : 2400);
  }

  function teamDot(team, size) {
    return h('span', {
      class: 'team-dot',
      style: { background: team ? team.color : '#888', width: (size || 12) + 'px', height: (size || 12) + 'px' }
    });
  }

  function teamName(teamId) {
    if (!window.MH_STORE) return '';
    var t = window.MH_STORE.getTeam(teamId);
    return t ? t.name : teamId + '모둠';
  }

  function pct(v) { return Math.max(0, Math.min(100, Math.round(v))) + '%'; }

  function safe(fn, fallbackMessage) {
    try { return fn(); }
    catch (e) {
      toast(e && e.message ? e.message : (fallbackMessage || '문제가 생겼어요.'), 'error');
      return null;
    }
  }

  function roundLabel(round) {
    return ['', '1차 시장', '2차 시장', '3차 시장'][round] || (round + '차 시장');
  }

  function genderLabel(g) { return g === 'female' ? '여' : '남'; }

  function svgIcon(name) {
    var paths = {
      workshop: '<path d="M4 20l6-6 4 4 6-8 4 4v6H4z" fill="currentColor"/><circle cx="7" cy="7" r="2" fill="currentColor"/>',
      town: '<path d="M3 21h18v-2H3v2zM5 17V9l5-3v11h2V9l5 3v5h2v-5l-7-5-7 5v5h2z" fill="currentColor"/>',
      lobby: '<path d="M12 3l9 8h-3v9h-4v-6H10v6H6v-9H3l9-8z" fill="currentColor"/>',
      teacher: '<path d="M12 3l9 4v5c0 5-3.8 8-9 9-5.2-1-9-4-9-9V7l9-4z" fill="currentColor"/>',
      board: '<rect x="3" y="4" width="18" height="13" rx="2" fill="currentColor"/><rect x="7" y="19" width="10" height="2" rx="1" fill="currentColor"/>',
      out: '<path d="M10 4H5v16h5v-2H7V6h3V4zm4 3l5 5-5 5v-3H9v-4h5V7z" fill="currentColor"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (paths[name] || '') + '</svg>';
  }

  function spriteClass(gender) { return gender === 'female' ? 'avatar female' : 'avatar male'; }

  function modal(content, opts) {
    opts = opts || {};
    var overlay = h('div', { class: 'modal-overlay' });
    var card = h('div', { class: 'modal-card ' + (opts.wide ? 'wide' : '') });
    var closeBtn = h('button', { class: 'modal-close', type: 'button', 'aria-label': '닫기' }, '×');
    closeBtn.addEventListener('click', function () { close(); });
    overlay.addEventListener('click', function (e) { if (e.target === overlay && !opts.sticky) close(); });
    card.appendChild(closeBtn);
    card.appendChild(content);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    function close() { if (overlay.parentNode) overlay.parentNode.removeChild(overlay); if (opts.onClose) opts.onClose(); }
    return { root: card, close: close };
  }

  function fileToDataUrl(file, maxW, maxH) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error('그림을 읽지 못했어요.')); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { reject(new Error('그림 파일이 아니에요.')); };
        img.onload = function () {
          var w = img.width, hgt = img.height;
          var ratio = Math.min(1, (maxW || 960) / w, (maxH || 540) / hgt);
          var c = document.createElement('canvas');
          c.width = Math.round(w * ratio);
          c.height = Math.round(hgt * ratio);
          var ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          try { resolve(c.toDataURL('image/png')); }
          catch (e) { resolve(reader.result); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  window.MH_UI = {
    h: h,
    clear: clear,
    esc: escapeHtml,
    money: money,
    signed: signed,
    toast: toast,
    teamDot: teamDot,
    teamName: teamName,
    pct: pct,
    safe: safe,
    roundLabel: roundLabel,
    genderLabel: genderLabel,
    icon: svgIcon,
    spriteClass: spriteClass,
    modal: modal,
    fileToDataUrl: fileToDataUrl
  };
})();
