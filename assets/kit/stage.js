/* @component stage 畫布舞台
 * @group 畫面
 * @since 2026-12-25
 * @desc 一行接好 canvas：高解析、改尺寸、離開畫面就停、分頁隱藏就停、減少動態時只畫一張（遊戲這種玩家主動操作、非動不可的畫面給 always:true）。頁面只寫 draw。畫布的高度由 CSS 決定；放在 flex 直欄裡要寫 flex:1 1 0; height:0，不然會被畫布撐高。
 * @use PK.stage(canvas, (g, w, h, t, dt) => {…}, {animate:true, fps:60, always:false}) → {dirty(), play(), stop(), w, h}
 * @count PK\.stage\(
 * @demo <canvas id="c" style="width:100%;height:120px;display:block"></canvas>
 * @js PK.stage($('c'),function(g,w,h,t){g.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--pk-accent');for(var i=0;i<24;i++){g.beginPath();g.arc((i+.5)*w/24,h/2+Math.sin(t*2+i*.45)*h*.32,5,0,7);g.fill();}},{animate:true});
 */
PK.stage = function (cv, draw, opt) {
  'use strict';
  cv = typeof cv === 'string' ? document.getElementById(cv) : cv;
  opt = opt || {};
  var g = cv.getContext('2d'), vis = false, need = true, on = !!opt.animate, t = 0, acc = 0, gap = opt.fps && opt.fps < 55 ? 1 / opt.fps : 0;
  var api = { w: 0, h: 0, ctx: g,
    dirty: function () { need = true; }, play: function () { on = true; }, stop: function () { on = false; need = true; },
    seek: function (v) { t = v; need = true; } };
  function frame(dt) {
    if (!vis) return;
    var live = on && (opt.always || !PK.reduced());
    if (live) { t += dt; acc += dt; }
    if (cv.clientWidth < 2) return;
    var f = PK.fitCanvas(cv, opt.height);
    if (f.w !== api.w || f.h !== api.h) { api.w = f.w; api.h = f.h; need = true; }
    if (!need && !(live && acc >= gap)) return;
    need = false;
    var d = acc; acc = 0;
    g.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    if (opt.clear !== false) g.clearRect(0, 0, f.w, f.h);
    PK.color.at = cv; draw(g, f.w, f.h, t, d); PK.color.at = null;
  }
  PK.seen(cv, function (v) { vis = v; need = true; if (v) PK.tick(frame); else PK.untick(frame); }, '80px');
  PK.onMotionChange(api.dirty);
  return api;
};
