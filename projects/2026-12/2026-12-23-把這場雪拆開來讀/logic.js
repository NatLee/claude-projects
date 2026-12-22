/* 把這場雪拆開來讀 — 純邏輯：雪晶怎麼長、怎麼反過來讀。瀏覽器與 node 共用。
 * 溫度分界照中谷／小林圖的主要習性帶簡化：-1~-4 片、-4~-10 柱、-10~-22 片（-12~-17 且水氣足時為樹枝狀星）。
 * 幾何是示意，不是物理模擬；decode() 只吃形狀，不看溫度紀錄。 */
(function (root) {
  'use strict';
  var T_MIN = -22, T_MAX = -1;
  var FORMS = {
    plate:    { planar: true,  rate: 4,   r: 0,   bands: [[-4, -1], [-22, -10]], vapor: 0 },
    sector:   { planar: true,  rate: 6.5, r: 0,   bands: [[-4, -1], [-22, -10]], vapor: 1 },
    dendrite: { planar: true,  rate: 9,   r: 0,   bands: [[-17, -12]],           vapor: 2 },
    column:   { planar: false, rate: 4,   r: 9,   bands: [[-10, -4]],            vapor: 0 },
    hollow:   { planar: false, rate: 6,   r: 9,   bands: [[-10, -4]],            vapor: 1 },
    needle:   { planar: false, rate: 11,  r: 3.5, bands: [[-6, -4]],             vapor: 2 }
  };

  /* 當下的天氣 → 這一刻會長出哪種形狀。S 為 0..1 的相對水氣量 */
  function classify(T, S) {
    if (T <= -4 && T >= -10) {
      if (S < .4) return 'column';
      return (S > .7 && T >= -6) ? 'needle' : 'hollow';
    }
    if (S < .4) return 'plate';
    return (S > .7 && T <= -12 && T >= -17) ? 'dendrite' : 'sector';
  }

  /* layers 由內而外；cap＝往外攤的片，col＝往上下抽的柱。segs 用 a→b 記範圍（cap 為半徑、col 為半高） */
  function create() { return { layers: [{ kind: 'cap', base: 0, segs: [] }], g: 0, log: [] }; }
  function radius(l) { return l.segs.length ? l.segs[l.segs.length - 1].b : l.base; }
  function halfHeight(c) {
    return c.layers.reduce(function (m, l) { return l.kind === 'col' ? radius(l) : m; }, 0);
  }
  function maxRadius(c) {
    return c.layers.reduce(function (m, l) { return l.kind === 'cap' ? Math.max(m, radius(l)) : Math.max(m, 9); }, 0);
  }
  function step(c, T, S, dt) {
    var form = classify(T, S), F = FORMS[form], last = c.layers[c.layers.length - 1];
    var kind = F.planar ? 'cap' : 'col', d = F.rate * dt;
    if (last.kind !== kind) {
      if (last.kind === 'cap' && !last.segs.length) c.layers.pop();
      last = { kind: kind, base: kind === 'cap' ? 6 : halfHeight(c), segs: [] };
      c.layers.push(last);
    }
    var s = last.segs[last.segs.length - 1];
    if (!s || s.form !== form) { var a = radius(last); s = { form: form, a: a, b: a }; last.segs.push(s); }
    s.b += d; c.g += d;
    c.log.push([c.g, T, S]);
    return form;
  }
  function simulate(trace, dt) { /* trace: [[秒數,T,S]...] */
    var c = create(); dt = dt || .05;
    trace.forEach(function (p) { for (var i = 0, n = Math.round(p[0] / dt); i < n; i++) step(c, p[1], p[2], dt); });
    return c;
  }

  /* 反過來讀：只看 layers 的形狀。太短的筆畫（占比 < minShare）當成雜訊，併進前一句 */
  function decode(layers, minShare) {
    var raw = [], total = 0, pos = 0;
    layers.forEach(function (l) {
      l.segs.forEach(function (s) { var n = s.b - s.a; raw.push({ form: s.form, len: n }); total += n; });
    });
    var out = [];
    raw.forEach(function (r) {
      var a = pos; pos += r.len;
      var prev = out[out.length - 1];
      if (prev && (prev.form === r.form || r.len < total * (minShare || 0))) { prev.g1 = pos; return; }
      out.push({ form: r.form, g0: a, g1: pos, bands: FORMS[r.form].bands, vapor: FORMS[r.form].vapor });
    });
    return out;
  }

  function hash(i) { var x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }
  function hexagon(cx, r) {
    var p = []; for (var k = 0; k < 6; k++) p.push([cx + r * Math.cos(k * Math.PI / 3), r * Math.sin(k * Math.PI / 3)]);
    return p;
  }
  /* 一片 cap 的一支手臂（沿 +x）。六支一模一樣，畫的時候轉六次 */
  function arm(layer) {
    var R = radius(layer), hex = layer.base, polys = [], lines = [], C = .5, S = Math.sqrt(3) / 2;
    layer.segs.forEach(function (s, i) {
      var n = s.b - s.a;
      if (s.form === 'plate') {
        if (i === 0) hex = s.b;
        else { polys.push(hexagon(s.a, n)); if (n > 7) polys.push(hexagon(s.a, n * .55)); }
      } else if (s.form === 'sector') {
        var w = Math.min(n * .5, s.b * .42), inner = Math.min(w * .4, s.a * .4 + 1);
        polys.push([[s.a, -inner], [s.b - w * .577, -w], [s.b, 0], [s.b - w * .577, w], [s.a, inner]]);
        lines.push([s.a * .3, 0, s.b, 0, 1]);
      } else {
        lines.push([s.a * .6, 0, s.b, 0, 2]);
        for (var x = s.a + 5, j = 1; x < s.b - 2; x += 7, j++) {
          var L = Math.min((R - x) * .75, x * .54) * (.62 + .38 * hash(j));
          if (L < 1.5) continue;
          [1, -1].forEach(function (m) {
            lines.push([x, 0, x + L * C, m * L * S, 1.2]);
            for (var t = 9; t < L - 4; t += 7) {
              var q = Math.min((L - t) * .5, 8);
              lines.push([x + t * C, m * t * S, x + t * C + q, m * t * S, .7]);
              lines.push([x + t * C, m * t * S, x + t * C - q * C, m * (t * S + q * S), .7]);
            }
          });
        }
      }
    });
    return { hex: hex, polys: polys, lines: lines, R: R };
  }

  /* 溫度在不在解讀出的候選帶裡 */
  function inBands(T, bands) { return bands.some(function (b) { return T >= b[0] && T <= b[1]; }); }

  /* 0℃ 線的高度（公尺）→ 掉到某高度時還是不是雪（給雪花 300 公尺慢慢化） */
  function meltAt(h, line) { return Math.max(0, Math.min(1, (line - h) / 300)); }

  var api = { FORMS: FORMS, T_MIN: T_MIN, T_MAX: T_MAX, classify: classify, create: create, step: step, simulate: simulate,
    decode: decode, arm: arm, radius: radius, halfHeight: halfHeight, maxRadius: maxRadius, inBands: inBands, meltAt: meltAt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Yuki = api;
})(typeof window !== 'undefined' ? window : globalThis);
