/* @component audio 聲音
 * @group 畫面
 * @since 2026-12-25
 * @desc 全頁共用一個 AudioContext：第一次操作才建立、切走分頁自動暫停、統一音量和靜音鈕。附純音、噪音兩種小工具，其餘自己接到 a.out。
 * @use var a = PK.audio({vol:.4, mute:btn})；a.start() → ctx 或 null；a.tone({f:440, dur:.3, type:'sine', vol:.5, at:0})；a.noise({dur:.2})；a.out
 * @count PK\.audio\(
 * @demo <button class="pk-btn is-small" id="p">叮</button> <button class="pk-btn is-ghost is-small" id="m">聲音：開</button>
 * @js var a=PK.audio({mute:$('m')});$('p').onclick=function(){a.tone({f:660,dur:.5});a.tone({f:990,dur:.7,at:.08,vol:.3});};
 */
PK.audio = function (opt) {
  'use strict';
  opt = opt || {};
  var vol = opt.vol === undefined ? .45 : opt.vol, muted = !!opt.muted;
  var a = { ctx: null, out: null, ok: true,
    start: function () {
      if (a.ctx) { if (a.ctx.state === 'suspended') a.ctx.resume(); return a.ctx; }
      var C = window.AudioContext || window.webkitAudioContext;
      try { a.ctx = new C(); } catch (e) { a.ok = false; return null; }
      a.out = a.ctx.createGain(); a.out.gain.value = muted ? 0 : vol; a.out.connect(a.ctx.destination);
      if (opt.ready) opt.ready(a.ctx, a.out);
      return a.ctx;
    },
    vol: function (v) { vol = v; if (a.out) a.out.gain.setTargetAtTime(muted ? 0 : vol, a.ctx.currentTime, .015); },
    mute: function (m) { muted = m === undefined ? !muted : !!m; a.vol(vol); label(); return muted; },
    muted: function () { return muted; },
    env: function (node, at, dur, peak) {
      var g = a.ctx.createGain(), t = a.ctx.currentTime + (at || 0);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(peak || .5, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      node.connect(g); g.connect(a.out); node.start(t); node.stop(t + dur + .03);
      return g;
    },
    tone: function (o) {
      if (!a.start()) return null;
      var n = a.ctx.createOscillator(); n.type = o.type || 'sine'; n.frequency.value = o.f || 440;
      a.env(n, o.at, o.dur || .3, o.vol || .5); return n;
    },
    noise: function (o) {
      if (!a.start()) return null;
      o = o || {}; var len = Math.max(1, Math.floor(a.ctx.sampleRate * (o.dur || .2))), b = a.ctx.createBuffer(1, len, a.ctx.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      var n = a.ctx.createBufferSource(); n.buffer = b; a.env(n, o.at, o.dur || .2, o.vol || .3); return n;
    }
  };
  function label() { if (opt.mute) { opt.mute.textContent = muted ? '聲音：關' : '聲音：開'; opt.mute.setAttribute('aria-pressed', !muted); } }
  if (opt.mute) { opt.mute.addEventListener('click', function () { a.mute(); }); label(); }
  document.addEventListener('visibilitychange', function () { if (a.ctx) document.hidden ? a.ctx.suspend() : a.ctx.resume(); });
  return a;
};
