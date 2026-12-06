/* 지구 서버 신발 시장 — 도트 신발 그리기
 * 그림 파일이 없으므로 부위별 마스크(밑창/몸체/깔창/끈)를 만들고
 * 재료의 색·질감으로 칠해 신발을 실시간 조합한다.
 */
(function () {
  'use strict';

  var D = window.MH_DATA;
  var W = 56, H = 32;
  var maskCache = {};

  function hash(x, y, salt) {
    var s = String(salt || '');
    var h = 2166136261;
    var str = x + ',' + y + ',' + s;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = (h * 16777619) >>> 0;
    }
    return h;
  }

  function makeGrid() {
    var g = [];
    for (var y = 0; y < H; y++) {
      var row = [];
      for (var x = 0; x < W; x++) row.push('.');
      g.push(row);
    }
    return g;
  }
  function setCell(g, x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    g[y][x] = c;
  }
  function rect(g, x0, y0, x1, y1, c) {
    for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) setCell(g, x, y, c);
  }
  function poly(g, pts, c) {
    var minY = Infinity, maxY = -Infinity;
    pts.forEach(function (p) { if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1]; });
    for (var y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
      var xs = [];
      for (var i = 0; i < pts.length; i++) {
        var a = pts[i], b = pts[(i + 1) % pts.length];
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) {
          xs.push(a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]));
        }
      }
      xs.sort(function (p, q) { return p - q; });
      for (var k = 0; k + 1 < xs.length; k += 2) {
        for (var x = Math.round(xs[k]); x <= Math.round(xs[k + 1]); x++) setCell(g, x, y, c);
      }
    }
  }
  function ellipse(g, cx, cy, rx, ry, c, onlyChar) {
    for (var y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (var x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        var dx = (x - cx) / rx, dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          if (!onlyChar || g[y] && (g[y][x] === onlyChar || onlyChar.indexOf(g[y][x]) >= 0)) setCell(g, x, y, c);
        }
      }
    }
  }
  function paintOnly(g, pts, fromChars, toChar) {
    var tmp = makeGrid();
    poly(tmp, pts, 'X');
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (tmp[y][x] === 'X' && fromChars.indexOf(g[y][x]) >= 0) g[y][x] = toChar;
    }
  }
  function ellipseOnly(g, cx, cy, rx, ry, fromChars, toChar) {
    var tmp = makeGrid();
    ellipse(tmp, cx, cy, rx, ry, 'X');
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (tmp[y][x] === 'X' && fromChars.indexOf(g[y][x]) >= 0) g[y][x] = toChar;
    }
  }

  function buildMask(typeId) {
    if (maskCache[typeId]) return maskCache[typeId];
    var g = makeGrid();

    if (typeId === 'sneakers') {
      /* 밑창 */
      poly(g, [[6, 31], [8, 27], [48, 27], [53, 29], [53, 30], [51, 31], [9, 31], [6, 30]], 'S');
      /* 몸체: 뒤꿈치에서 발끝으로 완만하게 내려간다 */
      poly(g, [[8, 27], [8, 13], [11, 11], [22, 10], [26, 12], [35, 12], [43, 17], [50, 22], [51, 25], [51, 27]], 'B');
      /* 발목 입구를 파낸다 (위쪽이 트인 U자) */
      for (var oy = 0; oy < H; oy++) {
        for (var ox = 0; ox < W; ox++) {
          var dx = (ox - 18) / 8.5, dy = (oy - 8) / 6;
          if (dx * dx + dy * dy <= 1 && g[oy][ox] === 'B') g[oy][ox] = 'O';
        }
      }
      /* 혀 */
      poly(g, [[24, 10], [29, 10], [33, 14], [27, 14]], 'B');
      /* 끈: 발등을 가로지르는 띠 */
      paintOnly(g, [[26, 12], [38, 13], [41, 18], [36, 19], [27, 16]], 'B', 'L');
      /* 뒤꿈치 고리 */
      rect(g, 7, 9, 10, 12, 'B');
    } else if (typeId === 'crocs') {
      poly(g, [[6, 31], [8, 27], [48, 27], [53, 29], [53, 30], [51, 31], [9, 31], [6, 30]], 'S');
      poly(g, [[7, 27], [7, 19], [10, 13], [20, 10], [37, 10], [46, 14], [51, 20], [52, 27]], 'B');
      /* 크록스는 위가 크게 뚫려 깔창이 보인다 */
      ellipseOnly(g, 28, 15, 17, 6, 'B', 'I');
      /* 발등을 가로지르는 스트랩 */
      paintOnly(g, [[17, 17], [39, 17], [39, 20], [17, 20]], 'I', 'B');
      /* 앞쪽 지비츠 자리 */
      ellipseOnly(g, 45, 13.5, 3.4, 3.4, 'BI', 'L');
    } else if (typeId === 'dress_m') {
      poly(g, [[9, 31], [11, 28], [48, 28], [53, 30], [53, 31], [50, 31], [10, 31]], 'S');
      poly(g, [[9, 28], [9, 20], [13, 17], [27, 16], [37, 19], [46, 22], [52, 25], [52, 28]], 'B');
      paintOnly(g, [[23, 16], [31, 16], [34, 19], [29, 20], [24, 18]], 'B', 'L');
      /* 뒤꿈치 솔기 */
      rect(g, 9, 20, 10, 27, 'B');
    } else if (typeId === 'dress_w') {
      poly(g, [[9, 30], [11, 28], [48, 28], [53, 30], [53, 31], [50, 31], [10, 31]], 'S');
      /* 굽 */
      rect(g, 9, 28, 15, 31, 'S');
      poly(g, [[10, 28], [10, 19], [14, 16], [28, 15], [38, 19], [46, 22], [52, 25], [52, 28]], 'B');
      /* 리본 */
      ellipseOnly(g, 34, 18, 4, 3, 'B', 'L');
    } else {
      poly(g, [[6, 31], [8, 27], [48, 27], [53, 29], [53, 30], [51, 31], [9, 31], [6, 30]], 'S');
      poly(g, [[8, 27], [8, 13], [11, 11], [22, 10], [26, 12], [35, 12], [43, 17], [50, 22], [51, 25], [51, 27]], 'B');
      paintOnly(g, [[26, 12], [38, 13], [41, 18], [36, 19], [27, 16]], 'B', 'L');
    }
    maskCache[typeId] = g;
    return g;
  }

  var PART_OF = { S: 'sole', B: 'body', I: 'insole', L: 'lace' };

  function colorFor(material, part, x, y) {
    var p = material.palette;
    var pat = material.pattern;
    var c = p.base;

    if (part === 'sole') {
      if (y >= 27) c = p.dark;
      else if (y <= 24) c = p.light;
    } else if (part === 'body') {
      if (y <= 11) c = p.light;
      else if (y >= 21) c = p.dark;
    } else if (part === 'insole') {
      c = ((x + y) % 3 === 0) ? p.light : p.base;
    } else if (part === 'lace') {
      c = p.light;
    }

    var h = hash(x, y, material.id);
    if (pat === 'flat') {
      if (part !== 'lace' && h % 19 === 0) c = p.accent;
      if (part === 'body' && h % 7 === 0 && y > 15) c = p.dark; /* 싸구려 얼룩 */
    } else if (pat === 'woven') {
      if ((x + y) % 5 === 0) c = p.light;
      else if ((x - y + 200) % 7 === 0) c = p.dark;
    } else if (pat === 'paper') {
      if (y % 3 === 0) c = p.dark;
      else if (h % 23 === 0) c = p.accent;
    } else if (pat === 'speckle') {
      if (h % 9 === 0) c = p.light;
      else if (h % 17 === 0) c = p.accent;
    } else if (pat === 'grain') {
      if ((x * 3 + y * 2) % 17 === 0) c = p.light;
      else if (y >= 22 && part === 'body') c = p.dark;
    } else if (pat === 'cork') {
      if (x % 3 === 0 && y % 3 === 0) c = p.accent;
      else if ((x + y) % 6 === 0) c = p.light;
    }
    return c;
  }

  function renderShoe(canvas, shoe, opts) {
    opts = opts || {};
    var scale = opts.scale || 7;
    var typeId = (shoe && shoe.typeId) || 'sneakers';
    var parts = (shoe && shoe.parts) || D.defaultParts(typeId);
    var g = buildMask(typeId);
    canvas.width = W * scale;
    canvas.height = H * scale;
    canvas.style.width = '100%';
    canvas.style.height = 'auto';
    canvas.style.imageRendering = 'pixelated';
    canvas.className = 'shoe-canvas';
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    /* 바닥 그림자 */
    ctx.fillStyle = 'rgba(3, 10, 24, 0.35)';
    for (var sx = 10; sx <= 46; sx++) {
      ctx.fillRect(sx * scale, 31 * scale, scale, scale * 0.45);
    }

    for (var y = 0; y < H; y++) {
      for (var x = 0; x < W; x++) {
        var ch = g[y][x];
        if (ch === '.') continue;
        if (ch === 'O') {
          ctx.fillStyle = ((x + y) % 5 === 0) ? '#1d2a3d' : '#121c2b';
          ctx.fillRect(x * scale, y * scale, scale, scale);
          continue;
        }
        var part = PART_OF[ch];
        var mat = D.materialById(parts[part]);
        var color = mat ? colorFor(mat, part, x, y) : '#777';
        ctx.fillStyle = color;
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }

    /* 바깥선 */
    ctx.fillStyle = 'rgba(6, 12, 24, 0.92)';
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        if (g[y][x] === '.') continue;
        var edge = scale * 0.42;
        if (y === 0 || g[y - 1][x] === '.') ctx.fillRect(x * scale, y * scale, scale, edge);
        if (y === H - 1 || g[y + 1][x] === '.') ctx.fillRect(x * scale, (y + 1) * scale - edge, scale, edge);
        if (x === 0 || g[y][x - 1] === '.') ctx.fillRect(x * scale, y * scale, edge, scale);
        if (x === W - 1 || g[y][x + 1] === '.') ctx.fillRect((x + 1) * scale - edge, y * scale, edge, scale);
      }
    }

    /* 부위 사이 경계선: 밑창·몸체·깔창·끈이 또렷이 구분된다 */
    ctx.fillStyle = 'rgba(5, 10, 20, 0.55)';
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        var c0 = g[y][x];
        if (c0 === '.') continue;
        var e2 = scale * 0.42;
        if (y > 0 && g[y - 1][x] !== '.' && g[y - 1][x] !== c0) ctx.fillRect(x * scale, y * scale, scale, e2);
        if (y < H - 1 && g[y + 1][x] !== '.' && g[y + 1][x] !== c0) ctx.fillRect(x * scale, (y + 1) * scale - e2, scale, e2);
        if (x > 0 && g[y][x - 1] !== '.' && g[y][x - 1] !== c0) ctx.fillRect(x * scale, y * scale, e2, scale);
        if (x < W - 1 && g[y][x + 1] !== '.' && g[y][x + 1] !== c0) ctx.fillRect((x + 1) * scale - e2, y * scale, e2, scale);
      }
    }

    /* 크록스 구멍 */
    if (typeId === 'crocs') {
      ctx.fillStyle = 'rgba(8, 16, 28, 0.55)';
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        if (g[y][x] !== 'B') continue;
        if (x % 5 === 2 && y % 5 === 2) {
          ctx.fillRect((x + 0.25) * scale, (y + 0.25) * scale, scale * 0.5, scale * 0.5);
        }
      }
      /* 지비츠 중심 */
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(44.7 * scale, 13 * scale, scale * 0.5, scale * 0.5);
    } else if (typeId === 'sneakers' || typeId === 'dress_m') {
      /* 끈 엮임 */
      ctx.fillStyle = 'rgba(8, 16, 28, 0.45)';
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        if (g[y][x] === 'L' && (x + y) % 2 === 0) {
          ctx.fillRect(x * scale, y * scale + scale * 0.35, scale, scale * 0.28);
        }
      }
    } else if (typeId === 'dress_w') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(34 * scale, 18 * scale, scale * 0.5, scale * 0.5);
    }

    /* 밑창 접지 무늬 */
    ctx.fillStyle = 'rgba(4, 8, 16, 0.5)';
    for (x = 11; x < 48; x += 4) {
      for (y = 29; y < 31; y++) {
        if (g[y][x] === 'S') ctx.fillRect(x * scale, y * scale, scale * 0.55, scale * 0.55);
      }
    }

    /* 발끝·뒤꿈치 솔기 */
    ctx.fillStyle = 'rgba(5, 10, 20, 0.35)';
    for (y = 0; y < H; y++) {
      if (g[y][45] === 'B') ctx.fillRect(45 * scale, y * scale, scale * 0.3, scale);
      if (g[y][12] === 'B') ctx.fillRect(12 * scale, y * scale, scale * 0.3, scale);
    }
    if (typeId === 'dress_w' && g[27][15] === 'S') {
      ctx.fillRect(15 * scale, 27 * scale, scale * 0.4, scale * 3);
    }

    /* 박음질 */
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    for (x = 13; x < 45; x += 3) {
      if ((g[25] && g[25][x] === 'B') || (g[26] && g[26][x] === 'B')) {
        ctx.fillRect(x * scale, 25 * scale, scale * 0.6, scale * 0.22);
      }
    }
  }

  function createShoeCanvas(shoe, opts) {
    var c = document.createElement('canvas');
    c.setAttribute('aria-hidden', 'true');
    renderShoe(c, shoe, opts);
    return c;
  }

  function swatchCss(material) {
    if (!material) return '#555';
    var p = material.palette;
    var pat = material.pattern;
    if (pat === 'speckle') {
      return 'radial-gradient(circle at 30% 30%, ' + p.light + ' 0 12%, transparent 13%), radial-gradient(circle at 70% 65%, ' + p.accent + ' 0 10%, transparent 11%), linear-gradient(135deg, ' + p.base + ', ' + p.dark + ')';
    }
    if (pat === 'grain') {
      return 'repeating-linear-gradient(135deg, ' + p.base + ' 0 5px, ' + p.light + ' 5px 6px, ' + p.base + ' 6px 11px)';
    }
    if (pat === 'cork') {
      return 'radial-gradient(circle at 25% 25%, ' + p.accent + ' 0 9%, transparent 10%), radial-gradient(circle at 65% 60%, ' + p.light + ' 0 8%, transparent 9%), linear-gradient(135deg, ' + p.base + ', ' + p.dark + ')';
    }
    if (pat === 'woven') {
      return 'repeating-linear-gradient(45deg, ' + p.base + ' 0 4px, ' + p.dark + ' 4px 5px), repeating-linear-gradient(-45deg, transparent 0 4px, ' + p.light + ' 4px 5px)';
    }
    if (pat === 'paper') {
      return 'repeating-linear-gradient(0deg, ' + p.base + ' 0 3px, ' + p.dark + ' 3px 4px)';
    }
    return 'linear-gradient(135deg, ' + p.light + ', ' + p.base + ' 45%, ' + p.dark + ')';
  }

  function gradeOf(material) { return material ? D.gradeById(material.grade) : null; }

  window.MH_PIXEL = {
    renderShoe: renderShoe,
    createShoeCanvas: createShoeCanvas,
    swatchCss: swatchCss,
    gradeOf: gradeOf,
    width: W,
    height: H
  };
})();
