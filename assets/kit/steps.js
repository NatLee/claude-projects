/* @component steps 捲動敘事
 * @group 敘事
 * @since 2026-12-25
 * @desc 畫面黏住不動、旁邊的段落一段段往上走；走到哪一段就告訴你。用 IntersectionObserver，不綁 scroll。
 * @use <section class="pk-scrolly"><div class="pk-stick">畫面</div><div class="pk-steps"><div class="pk-step">…</div>…</div></section>；PK.steps(el, (第幾段, 元素) => {…})
 * @count .pk-scrolly PK\.steps\(
 */
PK.steps = function (root, fn) {
  'use strict';
  root = typeof root === 'string' ? document.getElementById(root) || document.querySelector(root) : root;
  var list = PK.$$('.pk-step', root), now = -1;
  function go(i) { if (i === now) return; now = i; list.forEach(function (s, k) { s.classList.toggle('is-now', k === i); }); fn(i, list[i]); }
  if (!('IntersectionObserver' in window)) { list.forEach(function (s, i) { fn(i, s); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) go(list.indexOf(e.target)); });
  }, { rootMargin: '-48% 0px -48% 0px' });
  list.forEach(function (s) { io.observe(s); });
  return { again: function () { now = -1; } };      /* 外面動過畫面後叫一次，回到同一段也會再通知 */
};
