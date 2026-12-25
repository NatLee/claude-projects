/* @component toast 短訊
 * @group 回饋
 * @since 2026-12-25
 * @desc 畫面下方冒出來兩秒的一句話，會同時唸給螢幕閱讀器。
 * @use PK.toast('已複製', 2400)；要帶標記就給節點 PK.toast(PK.el('span', {html:'…'}))
 * @count PK\.toast\(
 * @demo <button class="pk-btn is-small" id="t">冒一句話</button>
 * @js $('t').onclick=function(){PK.toast('沙面抹平了。');};
 */
PK.toast = function (msg, ms) {
  'use strict';
  var t = PK.toast.el;
  if (!t) { t = PK.toast.el = PK.el('div.pk-toast', { 'aria-hidden': 'true' }); document.body.appendChild(t); void t.offsetWidth; }
  if (msg.nodeType) { t.textContent = ''; t.appendChild(msg); msg = msg.textContent; } else t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(PK.toast.t);
  PK.toast.t = setTimeout(function () { t.classList.remove('is-on'); }, ms || 2400);
  PK.announce(msg);
};
