/* @component hold 按住按鈕
 * @group 操作
 * @since 2026-12-25
 * @desc 按住才有效、放開就停。滑鼠、觸控、空白鍵、Enter 都通，切走分頁會自動放開。長按不方便的人可切成「按一下切換」。
 * @use PK.hold(btn, (on, 原因) => {…}, {alt: 切換鈕, global: true}) → {off(), press(), toggle(true), on}；原因是 'up' 或 'cancel'；global 讓空白鍵在哪裡按都算；要按滿一段時間才算數：{ms:1500, done: () => {…}}，按鈕會自己填滿
 * @count PK\.hold\(
 * @demo <button class="pk-btn pk-hold" id="x">按住我</button> <button class="pk-hold-alt" id="y">改成按一下切換</button><p class="pk-out" id="o">還沒按。</p>
 * @js var t=0;function f(dt){t+=dt;$('o').textContent='按了 '+t.toFixed(1)+' 秒';}PK.hold($('x'),function(on){if(on){t=0;PK.tick(f);}else PK.untick(f);},{alt:$('y')});
 */
PK.hold = function (btn, set, opt) {
  'use strict';
  opt = opt || {};
  var on = false, tog = false, W = window, D = document;
  var held = 0;
  function fill(dt) {                                       /* {ms, done}：按滿才算數 */
    held += dt * 1000; btn.style.setProperty('--v', Math.min(1, held / opt.ms));
    if (held >= opt.ms) { PK.untick(fill); go(false, 'done'); if (opt.done) opt.done(); }
  }
  if (opt.ms) btn.classList.add('has-fill');
  function go(v, why) {
    v = !!v;
    if (v === on || (v && btn.disabled)) return;
    api.on = on = v;
    btn.classList.toggle('is-down', v);
    if (tog) btn.setAttribute('aria-pressed', v);
    if (opt.ms) { held = 0; if (v) PK.tick(fill); else { PK.untick(fill); if (why !== 'done') btn.style.setProperty('--v', 0); } }
    if (set) set(v, why || (v ? 'down' : 'up'));
  }
  var api = {
    on: false,
    off: function () { go(false, 'cancel'); },
    press: function () { go(true); },
    toggle: function (v) {
      api.off(); tog = !!v;
      if (tog) btn.setAttribute('aria-pressed', 'false'); else btn.removeAttribute('aria-pressed');
      if (opt.alt) { opt.alt.setAttribute('aria-pressed', tog); opt.alt.textContent = tog ? '改回按住' : '改成按一下切換'; }
      if (opt.onmode) opt.onmode(tog);
    }
  };
  btn.addEventListener('pointerdown', function (e) {
    if (e.button || tog) return;
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    go(true);
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    btn.addEventListener(n, function () { if (!tog) go(false); });
  });
  btn.addEventListener('click', function () { if (tog) go(!on); });
  btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  btn.addEventListener('keydown', function (e) {
    if (tog || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault(); if (!e.repeat) go(true);
  });
  btn.addEventListener('keyup', function (e) {
    if (tog || (e.key !== ' ' && e.key !== 'Enter')) return;
    e.preventDefault(); go(false);
  });
  btn.addEventListener('blur', api.off);
  W.addEventListener('blur', api.off);
  D.addEventListener('visibilitychange', function () { if (D.hidden) api.off(); });
  if (opt.global) ['keydown', 'keyup'].forEach(function (n) {
    D.addEventListener(n, function (e) {
      if (e.key !== ' ' || tog || e.repeat || e.target === btn || /^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(e.target.tagName)) return;
      e.preventDefault(); go(n === 'keydown');
    });
  });
  if (opt.alt) opt.alt.addEventListener('click', function () { api.toggle(!tog); });
  return api;
};
