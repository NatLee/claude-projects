/* @component seg 分段切換
 * @group 操作
 * @since 2026-12-25
 * @desc 幾個選項裡只能亮一個的切換鈕（模式、難度、單位）。方向鍵可移動；頁面已有自己的點擊邏輯時，只用樣式也行。外層寫 role="tablist" 或 "radiogroup" 會自動換成分頁／單選的標示。選項多到換行時加 is-wrap。
 * @use <div class="pk-seg" role="group" aria-label="…"><button aria-pressed="true" value="a">A</button>…</div>；PK.seg(el, (值, 鈕) => {…}) → {set(值, 安靜)}；set 預設會呼叫你的函式，只想改亮哪一顆就給第二個參數 true
 * @count .pk-seg
 * @demo <div class="pk-seg" role="group" aria-label="難度" id="s"><button aria-pressed="true" value="寬">寬</button><button aria-pressed="false" value="中">中</button><button aria-pressed="false" value="窄">窄</button></div><p class="pk-out" id="o">目前：寬</p>
 * @js PK.seg($('s'),function(v){$('o').textContent='目前：'+v;});
 */
PK.seg = function (box, fn) {
  'use strict';
  box = typeof box === 'string' ? document.getElementById(box) : box;
  var A = { tablist: 'aria-selected', radiogroup: 'aria-checked' }[box.getAttribute('role')] || 'aria-pressed';
  function btns() { return PK.$$('button', box); }
  function val(b) { return b.value || b.getAttribute('data-v') || b.textContent.trim(); }
  function pick(b, quiet) {
    btns().forEach(function (x) { x.setAttribute(A, x === b); });
    if (!quiet && fn) fn(val(b), b);
  }
  box.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && box.contains(b) && !b.disabled) pick(b); });
  box.addEventListener('keydown', function (e) {
    var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!d) return;
    var L = btns(), i = L.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    var b = L[(i + d + L.length) % L.length]; b.focus(); pick(b);
  });
  return { set: function (v, quiet) { btns().forEach(function (b) { if (val(b) === String(v)) pick(b, quiet); }); } };
};
