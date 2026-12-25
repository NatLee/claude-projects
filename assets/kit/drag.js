/* @component drag 拖曳
 * @group 操作
 * @since 2026-12-25
 * @desc 指標拖曳加鍵盤方向鍵。給的座標已換算成元素內的位置（SVG 會換成 viewBox 座標）；要手繪就用 path，會把整筆軌跡給你。
 * @use PK.drag(el, {start(p,e), move(p,e), end(p,e), key(dx,dy,e), path(點列, 是否結束)})；p={x,y,nx,ny}，start 回傳 false 可拒絕
 * @count PK\.drag\(
 * @demo <svg id="v" viewBox="0 0 300 90" tabindex="0" style="width:100%;display:block;touch-action:none"><line x1="20" y1="45" x2="280" y2="45" stroke="currentColor"/><circle id="k" cx="80" cy="45" r="16" fill="var(--pk-accent)"/></svg>
 * @js var x=80;function s(v){x=PK.clamp(v,20,280);$('k').setAttribute('cx',x);}PK.drag($('v'),{start:function(p){s(p.x);},move:function(p){s(p.x);},key:function(dx){s(x+dx*12);}});
 */
PK.drag = function (el, h) {
  'use strict';
  el = typeof el === 'string' ? document.getElementById(el) : el;
  var id = null, pts = null;
  function at(e) {
    var r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, nx = x / (r.width || 1), ny = y / (r.height || 1);
    var s = el.ownerSVGElement || (el.viewBox && el.viewBox.baseVal && el.viewBox.baseVal.width ? el : null);
    if (s && s.getScreenCTM && s.getScreenCTM()) {
      var q = s.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; q = q.matrixTransform(s.getScreenCTM().inverse()); x = q.x; y = q.y;
    }
    return { x: x, y: y, nx: nx, ny: ny, w: r.width, h: r.height };
  }
  el.style.touchAction = h.touch || 'none';
  el.addEventListener('pointerdown', function (e) {
    if (e.button || id !== null) return;
    var p = at(e);
    if (h.start && h.start(p, e) === false) return;
    id = e.pointerId;
    try { el.setPointerCapture(id); } catch (_) {}
    el.classList.add('is-drag');
    if (h.path) { pts = [[p.x, p.y]]; h.path(pts, false); }
    if (!h.passive) e.preventDefault();
    if (el.tabIndex >= 0) { el.setAttribute('data-ptr', ''); el.focus({ preventScroll: true }); }      /* 用指標拖的不畫焦點框，改按鍵盤才畫 */
  });
  el.addEventListener('pointermove', function (e) {
    if (e.pointerId !== id) { if (id === null && h.hover) h.hover(at(e), e); return; }
    var p = at(e);
    if (pts) { var l = pts[pts.length - 1]; if (Math.hypot(p.x - l[0], p.y - l[1]) >= (h.min || 2)) { pts.push([p.x, p.y]); h.path(pts, false); } }
    if (h.move) h.move(p, e);
  });
  function end(e) {
    if (e.pointerId !== id) return;
    id = null; el.classList.remove('is-drag');
    if (pts) { var q = pts; pts = null; h.path(q, true); }
    if (h.end) h.end(at(e), e);
  }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, end); });
  el.addEventListener('keydown', function () { el.removeAttribute('data-ptr'); });
  el.addEventListener('blur', function () { el.removeAttribute('data-ptr'); });
  if (h.key) el.addEventListener('keydown', function (e) {
    var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    var k = e.shiftKey ? 4 : 1; h.key(d[0] * k, d[1] * k, e);
  });
};
