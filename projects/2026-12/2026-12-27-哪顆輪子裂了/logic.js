/* 輪子的聲音：純函式，頁面和 node 共用。
 * 四個共振頻率取自 FRA/OR&D 76-290 的實測輪（7A）：415、1051、1883、2417 Hz。
 * 餘音長度是為了聽得出差別而調的，不是量測值。 */
var WHEEL = (function () {
  'use strict';
  var F = [415, 1051, 1883, 2417], AMP = [.4, .32, .2, .13], LONG = [3.2, 2.5, 1.7, 1.2], FLOOR = 1e-4;
  /* kind：good 好輪、crack 裂輪、grease 沾油、hammer 鎚子自己裂了。回傳 [{f 頻率, a 起始音量, T 掉到聽不見要幾秒}] */
  function partials(kind, tune) {
    var k = tune || 1, out = [];
    if (kind === 'good') F.forEach(function (f, i) { out.push({ f: f * k, a: AMP[i], T: LONG[i] }); });
    else if (kind === 'crack') {                       /* 裂縫讓同一個音分成兩個、互相打架，而且很快就沒了 */
      F.slice(0, 3).forEach(function (f, i) { out.push({ f: f * k * .94, a: AMP[i] * .6, T: LONG[i] * .13 }, { f: f * k * .985, a: AMP[i] * .6, T: LONG[i] * .12 }); });
      out.push({ f: 148, a: .4, T: .22 });
    } else if (kind === 'grease') {                    /* 高音整片被油吃掉 */
      out.push({ f: F[0] * k, a: .34, T: .42 }, { f: F[1] * k, a: .08, T: .2 }, { f: 130, a: .36, T: .2 });
    } else out.push({ f: 212, a: .42, T: .2 }, { f: 331, a: .3, T: .15 }, { f: 97, a: .3, T: .18 });
    return out;
  }
  function level(ps, t) {                              /* 某一刻的總音量（能量相加） */
    var s = 0;
    ps.forEach(function (p) { if (t < p.T) { var v = p.a * Math.pow(FLOOR / p.a, t / p.T); s += v * v; } });
    return Math.sqrt(s);
  }
  var REF = level(partials('good'), 0);
  function heard(ps, t) { return Math.max(0, 1 + 20 * Math.log10(Math.max(level(ps, t), 1e-9) / REF) / 60); }   /* 1＝剛敲下，0＝小了 60 分貝 */
  function curve(ps, end, n) { var L = []; for (var i = 0; i <= n; i++) L.push([end * i / n, heard(ps, end * i / n)]); return L; }
  function ring(ps) { for (var t = 0; t < 5; t += .02) if (heard(ps, t) <= 0) return t; return 5; }             /* 餘音幾秒 */
  /* 交班檢查：kinds 真實狀況、marks 粉筆記號 → {miss 漏掉的, wrong 冤枉的} */
  function judge(kinds, marks) {
    var r = { miss: [], wrong: [] };
    kinds.forEach(function (k, i) { var bad = k.crack; if (bad && !marks[i]) r.miss.push(i); if (!bad && marks[i]) r.wrong.push(i); });
    return r;
  }
  /* 排一列車：n 顆輪子、幾顆沾油；greased 裡混一顆真的裂（沒有油就隨便一顆裂） */
  function deal(n, greased, rnd) {
    var ix = [], L = [], i, j, t;
    for (i = 0; i < n; i++) { ix.push(i); L.push({ crack: false, grease: false, tune: .97 + rnd() * .06 }); }
    for (i = n - 1; i > 0; i--) { j = Math.floor(rnd() * (i + 1)); t = ix[i]; ix[i] = ix[j]; ix[j] = t; }
    for (i = 0; i < greased; i++) L[ix[i]].grease = true;
    L[ix[0]].crack = true;
    return L;
  }
  function kindOf(w, badHammer) { return badHammer ? 'hammer' : w.grease ? 'grease' : w.crack ? 'crack' : 'good'; }
  return { partials: partials, level: level, heard: heard, curve: curve, ring: ring, judge: judge, deal: deal, kindOf: kindOf };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = WHEEL;
