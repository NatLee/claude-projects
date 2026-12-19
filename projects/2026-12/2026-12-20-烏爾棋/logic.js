/* 烏爾王家遊戲：純邏輯（瀏覽器掛在 window.UR；node 可 require 做斷言） */
(function (root) {
  'use strict';
  var PATH_LEN = 14;          /* 場上 1..14，0＝未上場，15＝已下場 */
  var OFF = 15;
  var ROSETTES = [4, 8, 14];  /* 花格：再擲一次；8 號（中路）為安全格 */
  var SHARED_MIN = 5, SHARED_MAX = 12;

  /* 四顆四面體骰子：每顆兩個尖角有白點，各 1/2 機率朝上 */
  function rollFromBits(bits) { var n = 0; for (var i = 0; i < bits.length; i++) n += bits[i] ? 1 : 0; return n; }
  function rollDice(rand) { rand = rand || Math.random; var b = []; for (var i = 0; i < 4; i++) b.push(rand() < 0.5); return { bits: b, n: rollFromBits(b) }; }

  /* 路徑位置 → 棋盤格（row 0＝對手列、1＝中路、2＝你的列；col 0..7） */
  function cellOf(player, pos) {
    if (pos < 1 || pos > PATH_LEN) return null;
    var ownRow = player === 0 ? 2 : 0;
    if (pos <= 4) return { r: ownRow, c: 4 - pos };          /* 3,2,1,0 */
    if (pos <= 12) return { r: 1, c: pos - 5 };              /* 0..7 */
    return { r: ownRow, c: 20 - pos };                       /* 13→7, 14→6 */
  }
  function isRosette(pos) { return ROSETTES.indexOf(pos) >= 0; }
  function isShared(pos) { return pos >= SHARED_MIN && pos <= SHARED_MAX; }

  function newGame(nPieces) {
    var a = [], b = []; for (var i = 0; i < nPieces; i++) { a.push(0); b.push(0); }
    return { pieces: [a, b], turn: 0, winner: -1 };
  }
  function clone(s) { return { pieces: [s.pieces[0].slice(), s.pieces[1].slice()], turn: s.turn, winner: s.winner }; }

  /* 某玩家擲出 roll 時，第 i 顆棋子的目標；不合法回 -1 */
  function targetOf(s, player, i, roll) {
    if (roll <= 0) return -1;
    var p = s.pieces[player][i];
    if (p === OFF) return -1;
    var t = p + roll;
    if (t > OFF) return -1;                                  /* 下場要剛剛好 */
    if (t !== OFF && s.pieces[player].indexOf(t) >= 0) return -1;   /* 不疊自己 */
    if (t === 8 && s.pieces[1 - player].indexOf(8) >= 0) return -1; /* 中路花格安全 */
    return t;
  }
  function legalMoves(s, player, roll) {
    var out = [], seen = {};
    for (var i = 0; i < s.pieces[player].length; i++) {
      var t = targetOf(s, player, i, roll);
      if (t < 0) continue;
      var key = s.pieces[player][i];                         /* 場外同位置的棋子只算一種走法 */
      if (key === 0 && seen[0]) continue;
      seen[key] = 1; out.push({ piece: i, from: key, to: t });
    }
    return out;
  }
  function applyMove(s, player, i, roll) {
    var t = targetOf(s, player, i, roll);
    if (t < 0) throw new Error('illegal move');
    var n = clone(s), captured = false;
    n.pieces[player][i] = t;
    if (isShared(t)) {
      var j = n.pieces[1 - player].indexOf(t);
      if (j >= 0) { n.pieces[1 - player][j] = 0; captured = true; }
    }
    var extra = isRosette(t);
    if (n.pieces[player].every(function (x) { return x === OFF; })) n.winner = player;
    if (n.winner < 0 && !extra) n.turn = 1 - player;
    return { state: n, to: t, captured: captured, extra: extra };
  }
  function pass(s) { var n = clone(s); n.turn = 1 - s.turn; return n; }

  /* 抄寫者（電腦）的簡單判斷：下場＞吃子＞花格＞離開危險區＞走最前面 */
  function danger(s, player, pos) {
    if (!isShared(pos) || pos === 8) return 0;
    var opp = s.pieces[1 - player], d = 0;
    for (var k = 0; k < opp.length; k++) { var gap = pos - opp[k]; if (opp[k] !== OFF && opp[k] <= SHARED_MAX && gap >= 1 && gap <= 4) d++; }
    return d;
  }
  function scoreMove(s, player, m, roll) {
    var r = applyMove(s, player, m.piece, roll), sc = 0;
    if (m.to === OFF) sc += 60;
    if (r.captured) sc += 50;
    if (r.extra) sc += 40;
    if (m.to === 8) sc += 15;
    sc += 12 * danger(s, player, m.from) - 14 * danger(r.state, player, m.to);
    sc += m.to * 0.5;
    return sc;
  }
  function aiChoose(s, player, roll) {
    var ms = legalMoves(s, player, roll); if (!ms.length) return null;
    var best = ms[0], bs = -1e9;
    for (var i = 0; i < ms.length; i++) { var v = scoreMove(s, player, ms[i], roll); if (v > bs) { bs = v; best = ms[i]; } }
    return best;
  }

  /* 終局：按這局的走法替你挑一句泥板上的預言（句子出自泥板；對應方式是本頁的安排） */
  var OMENS = [
    { key: 'lion', text: '你會像獅子一樣強大。' },
    { key: 'beer', text: '你會汲到上好的啤酒。' },
    { key: 'friend', text: '你會找到一位朋友。' }
  ];
  function pickOmen(stats) {
    if (stats.captures >= 2 || (stats.captures >= 1 && stats.captures >= stats.rosettes)) return OMENS[0];
    if (stats.rosettes >= 2) return OMENS[1];
    return OMENS[2];
  }

  var UR = { PATH_LEN: PATH_LEN, OFF: OFF, ROSETTES: ROSETTES, rollFromBits: rollFromBits, rollDice: rollDice,
    cellOf: cellOf, isRosette: isRosette, isShared: isShared, newGame: newGame, targetOf: targetOf,
    legalMoves: legalMoves, applyMove: applyMove, pass: pass, aiChoose: aiChoose, pickOmen: pickOmen, OMENS: OMENS };
  if (typeof module !== 'undefined' && module.exports) module.exports = UR; else root.UR = UR;
})(this);
