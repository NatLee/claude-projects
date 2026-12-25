/* @component burst 彩花
 * @group 回饋
 * @since 2026-12-26
 * @desc 從某個元素炸開一把小紙片，慶祝用。顏色跟著那個元素所在的主題；減少動態時什麼都不做。
 * @use PK.burst(el, {n:80, r:180, colors:['accent','ink'], round:false 方紙片, fall:200 往下飄, chars:['✦','★'] 改灑符號, y:.5 從元素的哪個高度})
 * @count PK\.burst\(
 * @demo <button class="pk-btn" id="b">全部收集完了</button>
 * @js $('b').onclick=function(){PK.burst(this);};
 */
PK.burst = function (from, opt) {
  'use strict';
  if (PK.reduced()) return;
  opt = opt || {};
  from = typeof from === 'string' ? document.getElementById(from) : from;
  var r = from.getBoundingClientRect(), n = opt.n || 80, R = opt.r || 180, at = PK.color.at, box, cols;
  PK.color.at = from; cols = (opt.colors || ['accent', 'ink']).map(function (c) { return PK.color(c); }); PK.color.at = at;
  box = document.body.appendChild(PK.el('div', { 'aria-hidden': 'true', style: 'position:fixed;inset:0;z-index:70;pointer-events:none;overflow:hidden' }));
  for (var i = 0; i < n; i++) {
    var a = Math.random() * 6.283, d = R * (.35 + Math.random() * .9), s = 5 + Math.random() * 6, p = box.appendChild(document.createElement('i')), sq = opt.round === false, ch = opt.chars, c = cols[i % cols.length];
    p.style.cssText = 'position:absolute;left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + (opt.y === undefined ? Math.min(r.height / 2, 120) : r.height * opt.y)) + 'px;opacity:0;' +
      (ch ? 'font:400 ' + (12 + s) + 'px/1 var(--pk-font);color:' + c : 'width:' + s + 'px;height:' + s * (sq ? 1.5 : 1) + 'px;border-radius:' + (sq ? 1 : 99) + 'px;background:' + c);
    if (ch) p.textContent = ch[i % ch.length];
    p.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(' + Math.cos(a) * d + 'px,' + (Math.sin(a) * d + (opt.fall === undefined ? 40 : opt.fall)) + 'px) rotate(' + Math.random() * 540 + 'deg) scale(.3)' }],
      { duration: 700 + Math.random() * 600, delay: Math.random() * 260, easing: 'cubic-bezier(.15,.7,.4,1)', fill: 'backwards' });
  }
  setTimeout(function () { box.remove(); }, 1700);
};
