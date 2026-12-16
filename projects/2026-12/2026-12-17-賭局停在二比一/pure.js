/* 賭局停在二比一 — 純函式（瀏覽器掛在 window.PTS，node 可 require 驗證） */
(function (root) {
  'use strict';
  function choose(n, k) {
    if (k < 0 || k > n) return 0;
    var r = 1;
    for (var i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return Math.round(r);
  }
  /* 甲還差 p 局、乙還差 q 局，每局五五波：甲最後贏的機率（費馬：補滿 p+q-1 局來數） */
  function winProb(p, q) {
    if (p <= 0) return 1;
    if (q <= 0) return 0;
    var n = p + q - 1, s = 0;
    for (var k = p; k <= n; k++) s += choose(n, k);
    return s / Math.pow(2, n);
  }
  /* 巴斯卡的遞迴：往後看一局，取兩個未來的平均 */
  function pascal(p, q) {
    if (p <= 0) return 1;
    if (q <= 0) return 0;
    return (pascal(p - 1, q) + pascal(p, q - 1)) / 2;
  }
  /* 列出費馬的所有「假想未來」：每條長度 p+q-1，'A'＝甲贏該局 */
  function futures(p, q) {
    var n = p + q - 1, out = [];
    if (p <= 0 || q <= 0) return out;
    for (var m = 0; m < (1 << n); m++) {
      var seq = '', a = 0;
      for (var i = n - 1; i >= 0; i--) {
        var isA = !((m >> i) & 1);
        seq += isA ? 'A' : 'B';
        if (isA) a++;
      }
      out.push({ seq: seq, winner: a >= p ? 'A' : 'B' });
    }
    return out;
  }
  /* 各種分法：回傳甲拿到的枚數（pot 枚） */
  function split(rule, a, b, target, pot) {
    if (rule === 'half') return pot / 2;
    if (rule === 'prop') return (a + b) === 0 ? pot / 2 : pot * a / (a + b);
    if (rule === 'all') return a > b ? pot : a < b ? 0 : pot / 2;
    if (rule === 'pascal') return pot * winProb(target - a, target - b);
    throw new Error('unknown rule ' + rule);
  }
  /* 把甲的份額切成：左盤整枚、中間碎枚、右盤整枚 */
  function coinLayout(aShare, pot) {
    var left = Math.floor(aShare + 1e-9);
    var mid = (aShare - left) > 1e-9 ? 1 : 0;
    return { left: left, mid: mid, right: pot - left - mid };
  }
  /* 漂亮的中文分數字串：42.666 → 四十二又三分之二 用阿拉伯數字表示 "42⅔" */
  function fmt(x) {
    var w = Math.floor(x + 1e-9), f = x - w;
    if (f < 1e-9) return String(w);
    var fr = [[1/3,'⅓'],[2/3,'⅔'],[1/2,'½'],[1/4,'¼'],[3/4,'¾']];
    for (var i = 0; i < fr.length; i++) if (Math.abs(f - fr[i][0]) < 1e-6) return w + fr[i][1];
    return x.toFixed(2);
  }
  var api = { choose: choose, winProb: winProb, pascal: pascal, futures: futures, split: split, coinLayout: coinLayout, fmt: fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PTS = api;
})(typeof window !== 'undefined' ? window : globalThis);
