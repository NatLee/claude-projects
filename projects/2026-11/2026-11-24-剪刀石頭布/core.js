/* 剪刀石頭布 · 預言機核心（純函式，瀏覽器與 node 共用；不碰 DOM） */
(function (root) {
  'use strict';
  /* 0=石頭 1=布 2=剪刀；順時針 R→P→S，剛好「下一個」就是能打敗自己的那一拳 */
  var NAMES = ['石頭', '布', '剪刀'];
  function counter(m) { return (m + 1) % 3; }
  /* 從玩家角度：1 贏、-1 輸、0 平 */
  function result(u, c) { if (u === c) return 0; return u === counter(c) ? 1 : -1; }
  function shiftOf(prev, next) { return (next - prev + 3) % 3; } /* 0 留、1 順時針、2 逆時針 */
  function argmax(a) { var b = 0; for (var i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; }
  function key(r) { return r === 1 ? 'W' : r === -1 ? 'L' : 'T'; }

  /* 先驗：2014 浙大實驗的「贏留、輸了順時針換」 */
  function newState(mem) {
    var cond = { W: [3, 1, 1], L: [1, 3, 1], T: [2, 1, 1] };
    if (mem && mem.W && mem.L && mem.T) cond = { W: mem.W.slice(), L: mem.L.slice(), T: mem.T.slice() };
    return { hist: [], cond: cond, scores: [0, .2, 0, 0], preds: null };
  }

  /* 四本帳：各自猜玩家下一拳 */
  var BOOKS = ['最愛哪一拳', '贏留輸走', '上兩拳的接法', '出能打贏我上一拳的'];
  function predictAll(s) {
    var h = s.hist, n = h.length, p = [0, 0, 0, 0];
    var f = [0, 0, 0];
    for (var i = 0; i < n; i++) f[h[i].u]++;
    p[0] = n ? argmax(f) : 0;
    if (n) { var l = h[n - 1]; p[1] = (l.u + argmax(s.cond[key(l.r)])) % 3; } else p[1] = 0;
    p[2] = p[1];
    if (n >= 2) {
      var t = [0, 0, 0], a = h[n - 2].u, b = h[n - 1].u, seen = 0;
      for (var j = 2; j < n; j++) if (h[j - 2].u === a && h[j - 1].u === b) { t[h[j].u]++; seen++; }
      if (seen) p[2] = argmax(t);
    }
    p[3] = n ? counter(h[n - 1].c) : 0;
    return p;
  }
  function choose(s, preds) { return preds[argmax(s.scores)]; }

  /* 一回合：先封預測 → 玩家出拳 → 結算 */
  function seal(s) { s.preds = predictAll(s); var g = choose(s, s.preds); return { guess: g, machine: counter(g), book: argmax(s.scores) }; }
  function play(s, sealed, u) {
    var c = sealed.machine, r = result(u, c), n = s.hist.length;
    for (var i = 0; i < 4; i++) s.scores[i] = s.scores[i] * 0.8 + (s.preds[i] === u ? 1 : 0);
    if (n) { var l = s.hist[n - 1]; s.cond[key(l.r)][shiftOf(l.u, u)]++; }
    var rec = { u: u, c: c, r: r, guess: sealed.guess, hit: sealed.guess === u, book: sealed.book };
    s.hist.push(rec);
    return rec;
  }

  /* 你的鏡子：贏後留原拳、輸後改出剛才打敗你的那一拳 */
  function mirror(h) {
    var w = 0, ws = 0, l = 0, lc = 0, hit = 0;
    for (var i = 0; i < h.length; i++) {
      if (h[i].hit) hit++;
      if (i === 0) continue;
      var p = h[i - 1], sh = shiftOf(p.u, h[i].u);
      if (p.r === 1) { w++; if (sh === 0) ws++; }
      if (p.r === -1) { l++; if (sh === 1) lc++; }
    }
    return { wins: w, winStay: ws, losses: l, loseCopy: lc, hits: hit };
  }
  /* 記憶：縮放避免無限長大 */
  function memOf(s) {
    var o = {};
    ['W', 'L', 'T'].forEach(function (k) {
      var a = s.cond[k], sum = a[0] + a[1] + a[2], f = sum > 60 ? 60 / sum : 1;
      o[k] = a.map(function (v) { return Math.round(v * f * 10) / 10; });
    });
    return o;
  }
  function sealCode(round, guess, salt, hash) { return Math.floor(hash(round + ':' + guess + ':' + salt) * 0xffffff).toString(16).toUpperCase().padStart(6, '0'); }

  root.RPS = { NAMES: NAMES, BOOKS: BOOKS, counter: counter, result: result, shiftOf: shiftOf, newState: newState,
    predictAll: predictAll, seal: seal, play: play, mirror: mirror, memOf: memOf, sealCode: sealCode };
})(typeof window !== 'undefined' ? window : globalThis);
