/* @component library 書庫互動
 * @group 敘事
 * @since 2026-12-30
 * @desc 這一頁在魔法書庫裡被翻開時，可以跟書庫說話：讀到書庫的進度、在窗台留下一件紀念品、合上書時施一個法術或留一句話。單獨打開這一頁時全部安靜地沒作用，所以故事本身要能獨立成立。書在架上的樣子另外寫在 <html>：data-book="glow"（發光）或 "shiver"（會抖），data-whisper="一句話"（拿起來時的低語）。
 * @use PK.library.here；PK.library.on(s => {…})，s＝{read 讀過幾本, total, lamps 亮幾盞, first 第一次讀這本, kept 紀念品已在窗台}；PK.library.leave({emoji:'🧭', name:'壞掉的羅盤', say:'它指著你剛剛走過的方向。'})；PK.library.cast('wind')（wind 起風、float 書堆浮起、swing 吊燈搖、sparks 火花、dim 燈暗一下）；PK.library.say('…')；PK.library.close()
 * @count PK\.library\.
 * @demo <button class="pk-btn is-small" id="t">留下一個羅盤</button> <span id="o" style="margin-left:12px"></span>
 * @js $('t').onclick=function(){PK.library.leave({emoji:'🧭',name:'壞掉的羅盤',say:'它指著你剛剛走過的方向。'});$('o').textContent=PK.library.here?'放到窗台上了':'在書庫裡打開才會放上去';};
 */
(function () {
  'use strict';
  var here = window.name === 'library' && window.parent !== window, state = null, wait = [];
  function send(k, v) { if (here) window.parent.postMessage({ library: k, v: v }, '*'); return here; }
  if (here) {
    window.addEventListener('message', function (e) {
      if (e.source !== window.parent || !e.data || e.data.library !== 'state') return;
      state = e.data.v; wait.splice(0).forEach(function (f) { f(state); });
    });
    send('hello');
  }
  PK.library = {
    here: here,
    on: function (f) { if (state) f(state); else if (here) wait.push(f); },
    leave: function (o) { return send('leave', { emoji: o.emoji, name: o.name, say: o.say || '' }); },
    cast: function (name) { return send('cast', name); },
    say: function (text) { return send('say', text); },
    close: function () { return send('close'); }
  };
})();
