/* @component choice 選一個
 * @group 操作
 * @since 2026-12-25
 * @desc 直排的選項，用來先猜、投票或決定故事走向。選完可標對錯，也能鎖住不給改。
 * @use <div class="pk-choice" role="group"><button value="a">平分<small>各拿回 32 枚</small></button>…</div>；PK.choice(el, (值, 鈕) => {…}, {once:true}) → {mark(值,'right'), reset()}
 * @count .pk-choice
 * @demo <div class="pk-choice" role="group" aria-label="猜猜看" id="c"><button value="23">23 人<small>比你想的少</small></button><button value="183">183 人<small>一年的一半</small></button></div>
 * @js var c=PK.choice($('c'),function(v){c.mark('23','right');if(v!=='23')c.mark(v,'wrong');},{once:true});
 */
PK.choice = function (box, fn, opt) {
  'use strict';
  box = typeof box === 'string' ? document.getElementById(box) : box;
  opt = opt || {};
  function btns() { return PK.$$('button', box); }
  function val(b) { return b.value || b.getAttribute('data-v') || String(btns().indexOf(b)); }
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b || !box.contains(b) || b.disabled) return;
    btns().forEach(function (x) { x.setAttribute('aria-pressed', x === b); if (opt.once) x.disabled = true; });
    if (fn) fn(val(b), b);
  });
  return {
    mark: function (v, how) { btns().forEach(function (b) { if (val(b) === String(v)) b.classList.add('is-' + how); }); },
    reset: function () { btns().forEach(function (b) { b.disabled = false; b.setAttribute('aria-pressed', 'false'); b.classList.remove('is-right', 'is-wrong'); }); }
  };
};
