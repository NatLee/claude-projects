/* @component copy 複製
 * @group 回饋
 * @since 2026-12-25
 * @desc 按下複製文字，按鈕字短暫變成「已複製」。瀏覽器不給剪貼簿權限時退回舊方法。
 * @use PK.copy(btn, '文字' 或 () => 文字, '已複製')
 * @count PK\.copy\(
 * @demo <button class="pk-btn is-ghost is-small" id="k">複製這句</button>
 * @js PK.copy($('k'),'牠一天睡著一萬次');
 */
PK.copy = function (btn, text, ok) {
  'use strict';
  btn.addEventListener('click', function () {
    var s = typeof text === 'function' ? text() : text, was = btn.textContent;
    function done(good) {
      btn.textContent = good ? (ok || '已複製') : '複製失敗，請手動選取';
      PK.announce(btn.textContent);
      clearTimeout(btn._pkc); btn._pkc = setTimeout(function () { btn.textContent = was; }, 1800);
    }
    function old() {
      var a = PK.el('textarea', { style: 'position:fixed;opacity:0' }); a.value = s; document.body.appendChild(a); a.select();
      var good = false; try { good = document.execCommand('copy'); } catch (e) {}
      a.remove(); done(good);
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(s).then(function () { done(true); }, old); else old();
  });
};
