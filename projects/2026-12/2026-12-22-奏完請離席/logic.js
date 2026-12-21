/* 奏完請離席 — 純邏輯：離席順序、樂句產生、狀態推進。瀏覽器與 node 共用。 */
(function (root) {
  'use strict';

  /* 離席順序照《告別》終樂章慢板。solo＝離開前有獨奏；bars＝按下後再奏幾小節才走 */
  var GROUPS = [
    { id: 'g1', name: '第一雙簧管、第二法國號', parts: ['ob1', 'hn2'], solo: true, bars: 4 },
    { id: 'g2', name: '低音管', parts: ['bn'], solo: false, bars: 2 },
    { id: 'g3', name: '第二雙簧管、第一法國號', parts: ['ob2', 'hn1'], solo: true, bars: 4 },
    { id: 'g4', name: '低音提琴', parts: ['db'], solo: true, bars: 6, modulate: true },
    { id: 'g5', name: '大提琴', parts: ['vc'], solo: false, bars: 2 },
    { id: 'g6', name: '合奏小提琴', parts: ['vt1', 'vt2', 'vt3', 'vt4'], solo: true, bars: 4 },
    { id: 'g7', name: '中提琴', parts: ['va1', 'va2'], solo: false, bars: 2 }
  ];
  var LAST = ['vn1', 'vn2'];
  var ALL = GROUPS.reduce(function (a, g) { return a.concat(g.parts); }, []).concat(LAST);

  /* 走了 n 組之後，台上還剩誰 */
  function remaining(n) {
    var gone = {};
    GROUPS.slice(0, n).forEach(function (g) { g.parts.forEach(function (p) { gone[p] = 1; }); });
    return ALL.filter(function (p) { return !gone[p]; });
  }
  /* 低音提琴走之前是 A 大調，走之後落到升 F 大調（低三個半音） */
  function keyShift(n) { return n >= 4 ? -3 : 0; }

  /* 以下音樂為本頁自寫（八小節、3/8 拍），非海頓原譜 */
  var CH = {
    I:  { db: 45, vc: [45, 52], va: [61, 64], hn: [64, 57], ob: [76, 73], bn: 57 },
    V:  { db: 40, vc: [52, 47], va: [59, 62], hn: [64, 52], ob: [74, 71], bn: 52 },
    IV: { db: 38, vc: [50, 57], va: [62, 66], hn: [62, 57], ob: [78, 74], bn: 50 },
    X:  { db: 37, vc: [49, 56], va: [59, 65], hn: [61, 56], ob: [71, 68], bn: 49 }
  };
  var PROG = ['I', 'I', 'V', 'I', 'IV', 'I', 'V', 'I'];
  var MEL = [
    [[73, 1.5], [74, .5], [76, 1]], [[81, 2], [76, 1]],
    [[74, 1.5], [76, .5], [71, 1]], [[73, 2], [69, 1]],
    [[78, 1.5], [81, .5], [78, 1]], [[76, 2], [73, 1]],
    [[74, 1], [73, 1], [71, 1]], [[69, 3]]
  ];
  var SEC = [
    [[69, 2], [73, 1]], [[73, 2], [73, 1]], [[71, 2], [68, 1]], [[69, 2], [64, 1]],
    [[74, 2], [74, 1]], [[73, 2], [69, 1]], [[71, 1], [69, 1], [68, 1]], [[64, 3]]
  ];
  var MODMEL = [[[68, 1.5], [71, .5], [68, 1]], [[65, 1], [61, 2]]];
  /* 最後兩支小提琴（升 F 大調） */
  var FIN1 = [
    [[73, 1.5], [75, .5], [73, 1]], [[78, 2], [73, 1]], [[75, 1], [78, 1], [75, 1]], [[73, 3]],
    [[71, 1.5], [73, .5], [71, 1]], [[70, 2], [73, 1]], [[68, 3]], [[70, 3]]
  ];
  var FIN2 = [
    [[70, 1.5], [71, .5], [70, 1]], [[70, 2], [70, 1]], [[71, 1], [75, 1], [71, 1]], [[70, 3]],
    [[68, 1.5], [70, .5], [68, 1]], [[66, 2], [70, 1]], [[65, 3]], [[66, 3]]
  ];
  var OCT = { ob1: 0, ob2: 0, hn1: -12, hn2: -12, db: -24, vt1: 0, vt2: 0, vt3: 0, vt4: 0 };

  function line(out, part, notes, shift, vel) {
    var t = 0;
    notes.forEach(function (n) { out.push({ part: part, midi: n[0] + shift, at: t, dur: n[1], vel: vel }); t += n[1]; });
  }

  /* 一小節的音符。s={left, pos, solo:groupIndex|-1, soloBar} → [{part,midi,at,dur,vel}]，時間單位＝八分音符 */
  function bar(s) {
    var on = {}, out = [], k = keyShift(s.left), i = s.pos % 8;
    remaining(s.left).forEach(function (p) { on[p] = 1; });
    var g = s.solo >= 0 ? GROUPS[s.solo] : null;
    var mod = !!(g && g.modulate && s.soloBar >= g.bars - 2);
    var c = CH[mod ? 'X' : PROG[i]];
    var mel = mod ? MODMEL[s.soloBar - (g.bars - 2)] : MEL[i];
    var soloing = g && g.solo ? g.parts : [];
    function acc(p, midi, at, dur, vel) { if (on[p] && soloing.indexOf(p) < 0) out.push({ part: p, midi: midi + k, at: at, dur: dur, vel: vel }); }

    soloing.forEach(function (p) { line(out, p, mel, k + OCT[p], p.slice(0, 2) === 'vt' ? .5 : .95); });
    acc('db', c.db, 0, 1, .6);
    acc('vc', c.vc[0], 0, 1.6, .5); acc('vc', c.vc[1], 2, .9, .35);
    [1, 2].forEach(function (t) { acc('va1', c.va[0], t, .8, .32); acc('va2', c.va[1], t, .8, .3); });
    acc('bn', c.bn, 0, 2.7, .34);
    acc('hn1', c.hn[0], 0, 2.9, .26); acc('hn2', c.hn[1], 0, 2.9, .28);
    acc('ob1', c.ob[0], 0, 2.7, .2); acc('ob2', c.ob[1], 0, 2.7, .2);
    [['vt1', 0], ['vt2', 1], ['vt3', 0], ['vt4', 1]].forEach(function (v) {
      [0, 1, 2].forEach(function (t) { acc(v[0], c.va[v[1]] , t, .7, .16); });
    });
    /* 合奏小提琴獨奏時，兩位首席停弓 */
    if (!(g && g.id === 'g6')) {
      if (!soloing.length) line(out, 'vn1', mel, k, .6);
      if (!mod) line(out, 'vn2', SEC[i], k, soloing.length ? .24 : .36);
    }
    return out;
  }
  function finalBar(i) {
    var out = [], v = .5 - i * .035;
    line(out, 'vn1', FIN1[i], 0, v); line(out, 'vn2', FIN2[i], 0, v * .85);
    return out;
  }

  /* 小節推進：回傳新狀態與事件（leave＝這組此刻吹蠟燭；end＝全曲結束） */
  function init() { return { left: 0, pos: 0, solo: -1, soloBar: 0, final: -1, ended: false }; }
  function press(s) {
    if (s.ended || s.solo >= 0 || s.final >= 0 || s.want) return s;
    return Object.assign({}, s, { want: true });
  }
  function next(s) {
    var n = Object.assign({}, s), ev = null;
    if (n.ended) return { state: n, notes: [], event: null };
    if (n.solo >= 0) {
      n.soloBar++;
      if (n.soloBar >= GROUPS[n.solo].bars) {
        ev = { type: 'leave', group: n.solo };
        if (GROUPS[n.solo].modulate) n.pos = 0;
        n.left = n.solo + 1; n.solo = -1; n.soloBar = 0;
      }
    } else if (n.final >= 0) {
      n.final++;
      if (n.final >= 8) { n.ended = true; return { state: n, notes: [], event: { type: 'end' } }; }
    } else if (n.want) {
      n.want = false;
      if (n.left < GROUPS.length) { n.solo = n.left; n.soloBar = 0; ev = { type: 'solo', group: n.solo }; }
      else { n.final = 0; ev = { type: 'final' }; }
    }
    var notes = n.final >= 0 ? finalBar(n.final) : bar(n);
    n.pos++;
    return { state: n, notes: notes, event: ev };
  }

  var api = { GROUPS: GROUPS, LAST: LAST, ALL: ALL, remaining: remaining, keyShift: keyShift, bar: bar, finalBar: finalBar, init: init, press: press, next: next };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.HOB45 = api;
})(typeof window !== 'undefined' ? window : globalThis);
