/* @component dialog 彈窗
 * @group 回饋
 * @since 2026-12-26
 * @desc 蓋在頁面上的一張卡。用瀏覽器原生的 dialog：焦點會自己鎖在裡面，Esc、點外面、按裡面任何 data-close 的鈕都會關。
 * @use <dialog class="pk-dialog" id="d"><h2>…</h2><button class="pk-btn" data-close>好</button></dialog>；const d = PK.dialog('d', {onclose(){…}}); d.open(); d.close()
 * @count .pk-dialog PK\.dialog\(
 * @demo <button class="pk-btn is-small" id="b">打開</button><dialog class="pk-dialog" id="d"><h3>末班車開走了</h3><p>月台只剩你一個人。</p><button class="pk-btn is-small" data-close>走出車站</button></dialog>
 * @js var d=PK.dialog($('d'));$('b').onclick=function(){d.open();};
 */
PK.dialog = function (el, opt) {
  'use strict';
  el = typeof el === 'string' ? document.getElementById(el) : el;
  opt = opt || {};
  el.addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) { el.close(); return; }
    if (e.target !== el) return;                             /* 點到 dialog 本身：可能是內距，也可能是外面的遮罩 */
    var r = el.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) el.close();
  });
  el.addEventListener('close', function () { if (opt.onclose) opt.onclose(el.returnValue); });
  return { el: el, open: function () { if (!el.open) el.showModal(); el.scrollTop = 0; }, close: function (v) { if (el.open) el.close(v); } };
};
