/* @component plot 折線圖
 * @group 資料
 * @since 2026-12-25
 * @needs stage
 * @desc 格線、刻度、基準線和一條或多條線，畫在 canvas 上，顏色跟著主題。要加料就用 after 自己接著畫。
 * @use var p = PK.plot(cv, {x:[0,50], y:[0,100], xt:[[0,'剛下課'],[50,'50 年']], yt:4, unit:'分', base:{y:50,label:'及格'}, lines:[{pts:[[0,100],[6,40]], color:'accent', dots:true, dash:false, upto:.5, label:'A'}], after:(g,X,Y)=>{…}})；p.set({lines:…})
 * @count PK\.plot\(
 * @demo <canvas id="c" style="width:100%;height:170px;display:block"></canvas>
 * @js var L=[];for(var i=0;i<=50;i++)L.push([i,30+70*Math.exp(-i/4)]);PK.plot($('c'),{x:[0,50],y:[0,100],xt:[[0,'剛下課'],[50,'50 年後']],yt:2,base:{y:30,label:'不再掉'},lines:[{pts:L,color:'accent'}]});
 */
PK.plot = function (cv, o) {
  'use strict';
  function C(c, a) { return /^(#|rgb|hsl)/.test(c) && a === undefined ? c : PK.color(c, a); }
  var st = PK.stage(cv, function (g, w, h) {
    var L = o.left || 46, R = w - (o.right || 18), T = o.unit ? 30 : 14, B = h - (o.xt ? 32 : 12), nx = o.x[1] - o.x[0] || 1, ny = o.y[1] - o.y[0] || 1;
    var X = function (v) { return L + (v - o.x[0]) / nx * (R - L); }, Y = function (v) { return B - (v - o.y[0]) / ny * (B - T); };
    function seg(x1, y1, x2, y2) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    function txt(t, x, y, al, c) { g.textAlign = al; g.fillStyle = c || C('dim'); g.fillText(t, x, y); }
    g.font = '600 13px ' + getComputedStyle(document.body).fontFamily; g.lineWidth = 1; g.strokeStyle = C('ink', .18);
    var yt = Array.isArray(o.yt) ? o.yt : [];
    if (!yt.length) for (var i = 0, n = o.yt || 4; i <= n; i++) { var v = o.y[0] + ny * i / n; yt.push([v, o.yfmt ? o.yfmt(v) : PK.fmt(v, ny < 5 ? 1 : 0)]); }
    yt.forEach(function (t) { seg(L, Y(t[0]), R, Y(t[0])); txt(t[1], L - 8, Y(t[0]) + 4.5, 'right'); });
    if (o.unit) txt(o.unit, L - 8, 14, 'right');
    (o.xt || []).forEach(function (t, i, A) { txt(t[1], X(t[0]), h - 9, i === 0 && t[0] <= o.x[0] ? 'left' : i === A.length - 1 && t[0] >= o.x[1] ? 'right' : 'center'); });
    if (o.base) { g.strokeStyle = C('ink'); g.lineWidth = 1.5; g.setLineDash([6, 5]); seg(L, Y(o.base.y), R, Y(o.base.y)); g.setLineDash([]); if (o.base.label) txt(o.base.label, R, Y(o.base.y) - 7, 'right', C('ink')); }
    g.lineCap = g.lineJoin = 'round';
    g.save(); g.beginPath(); g.rect(L - 8, T - 8, R - L + 16 + (o.right || 0), B - T + 16); g.clip();
    (o.lines || []).forEach(function (l) {
      var P = l.pts, end = l.upto === undefined ? P.length - 1 : (P.length - 1) * l.upto, c = C(l.color || 'ink');
      if (!P.length) return;
      g.strokeStyle = c; g.lineWidth = l.width || 3.5; if (l.dash) g.setLineDash([2, 7]);
      g.beginPath(); g.moveTo(X(P[0][0]), Y(P[0][1]));
      for (var k = 1; k <= Math.ceil(end) && k < P.length; k++) { var f = Math.min(1, end - k + 1); g.lineTo(X(PK.lerp(P[k - 1][0], P[k][0], f)), Y(PK.lerp(P[k - 1][1], P[k][1], f))); }
      g.stroke(); g.setLineDash([]);
      if (l.dots) P.forEach(function (p, k) { if (k > end + .02) return; g.fillStyle = c; g.beginPath(); g.arc(X(p[0]), Y(p[1]), l.r || 5, 0, 7); g.fill(); });
      if (l.label) { var q = P[Math.min(P.length - 1, Math.round(end))]; txt(l.label, X(q[0]) - 4, Y(q[1]) - 10, 'right', c); }
    });
    g.restore();
    if (o.after) o.after(g, X, Y, w, h);
  }, { height: o.height });
  return { set: function (n) { for (var k in n) o[k] = n[k]; st.dirty(); }, dirty: st.dirty };
};
