/* 五秒規則｜轉移率模型（純函式，供頁面與 node 斷言共用）
 * 端點取自 Miranda & Schaffner (2016) 正文報告的區間（TSB 為主，缺值見 說明.md），
 * 假設最小值落在 <1 秒、最大值落在 300 秒，中間以 log(時間) 對 log(轉移率) 線性內插。 */
(function (root) {
  'use strict';
  var T_MIN = 0.5, T_MAX = 300, INOCULUM = 1e7;
  var DATA = {
    watermelon: { tile: [95, 97],   steel: [91, 93],   carpet: [0.2, 1] },
    bread:      { tile: [0.1, 92],  steel: [0.3, 93],  carpet: [0.1, 4] },
    butter:     { tile: [0.08, 65], steel: [0.02, 82], carpet: [0.07, 8] },
    gummy:      { tile: [0.1, 2],   steel: [0.1, 63],  carpet: [0.03, 0.3] }
  };
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function frac(t) {
    var tt = clamp(+t || 0, T_MIN, T_MAX);
    return (Math.log10(tt) - Math.log10(T_MIN)) / (Math.log10(T_MAX) - Math.log10(T_MIN));
  }
  /* 回傳百分比（0–100） */
  function transferPct(food, floor, t) {
    var r = DATA[food] && DATA[food][floor];
    if (!r) return NaN;
    var f = frac(t), a = Math.log10(r[0]), b = Math.log10(r[1]);
    return Math.pow(10, a + (b - a) * f);
  }
  /* 對數刻度 0.01%→0、100%→1 */
  function logPos(p) { return clamp((Math.log10(Math.max(p, 1e-6)) + 2) / 4, 0, 1); }
  function dotsFor(p, n) { return Math.round(n * logPos(p)); }
  function fmtPct(p) {
    if (p >= 10) return p.toFixed(0) + '%';
    if (p >= 1) return p.toFixed(1) + '%';
    if (p >= 0.1) return p.toFixed(2) + '%';
    return p.toFixed(3) + '%';
  }
  function fmtCount(p) {
    var n = p / 100 * INOCULUM;
    if (n >= 1e5) return Math.round(n / 1e4) + '萬';
    if (n >= 1e4) return (n / 1e4).toFixed(1) + '萬';
    return String(Math.round(n));
  }
  function fmtSec(t) { return t < 10 ? t.toFixed(2) : t.toFixed(1); }
  /* 倍數文字：≥10 取整，否則一位小數 */
  function times(x) { return x >= 10 ? String(Math.round(x)) : x.toFixed(1); }
  var M = { DATA: DATA, T_MIN: T_MIN, T_MAX: T_MAX, transferPct: transferPct, logPos: logPos,
            dotsFor: dotsFor, fmtPct: fmtPct, fmtCount: fmtCount, fmtSec: fmtSec, times: times };
  if (typeof module !== 'undefined' && module.exports) module.exports = M; else root.M5 = M;
})(this);
