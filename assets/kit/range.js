/* @component range 滑桿
 * @group 操作
 * @since 2026-12-25
 * @desc 把 <input type="range"> 包進 .pk-range 就有統一的軌道、填色和大拇指。裡面放 <output data-unit="…"> 會自動顯示目前的值；要自己排格式就給 fmt。
 * @use <label class="pk-range">人數 <output data-unit=" 人"></output><input type="range" …></label>；PK.range(input, v => {…}, {fmt}) → {set(v)}
 * @count .pk-range PK\.range\(
 * @demo <label class="pk-range">橋上人數 <output data-unit=" 人"></output><input type="range" min="0" max="400" step="10" value="160"></label>
 */
(function () {
  'use strict';
  function paint(i) {
    var a = +i.min || 0, b = i.max === '' ? 100 : +i.max;
    i.style.setProperty('--v', b > a ? (i.value - a) / (b - a) : 0);
    var box = i.closest('.pk-range'), o = box && box.querySelector('output');
    if (o && i._pkfmt) o.textContent = i._pkfmt(+i.value);
    else if (o && (o.hasAttribute('data-unit') || (!o.id && !o.children.length))) o.textContent = i.value + (o.getAttribute('data-unit') || '');
  }
  /* 程式直接改 input.value 也會跟著重畫填色 */
  var V = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function wire(i) {
    if (i._pkw) return; i._pkw = 1;
    Object.defineProperty(i, 'value', { configurable: true, get: function () { return V.get.call(this); }, set: function (v) { V.set.call(this, v); paint(this); } });
  }
  PK.range = function (i, fn, opt) {
    i = typeof i === 'string' ? document.getElementById(i) : i;
    if (opt && opt.fmt) i._pkfmt = opt.fmt;
    wire(i); paint(i);
    if (fn) i.addEventListener('input', function () { fn(+i.value, i); });
    return { el: i, set: function (v, quiet) { i.value = v; paint(i); if (fn && !quiet) fn(+i.value, i); } };
  };
  PK.range.paint = paint;
  document.addEventListener('input', function (e) { if (e.target.type === 'range' && e.target.closest('.pk-range')) paint(e.target); });
  document.addEventListener('DOMContentLoaded', function () { PK.$$('.pk-range input[type=range]').forEach(function (i) { wire(i); paint(i); }); });
})();
