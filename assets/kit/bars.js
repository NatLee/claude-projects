/* @component bars 長條比較
 * @group 資料
 * @since 2026-12-25
 * @desc 一列一條的橫向比較。再餵一次資料會從舊長度滑到新長度。
 * @use PK.bars(el, [{label, v, text, color}], {max})
 * @count PK\.bars\(
 * @demo <div id="b"></div>
 * @js PK.bars($('b'),[{label:'QWERTY',v:4.35,text:'4.35 公尺'},{label:'Dvorak',v:2.47,text:'2.47 公尺'},{label:'Colemak',v:2.2,text:'2.20 公尺'}]);
 */
PK.bars = function (box, rows, opt) {
  'use strict';
  box = typeof box === 'string' ? document.getElementById(box) : box;
  var max = (opt && opt.max) || Math.max.apply(null, rows.map(function (r) { return r.v; })) || 1;
  if (!box.classList.contains('pk-bars') || box.children.length !== rows.length) {
    box.classList.add('pk-bars');
    box.textContent = '';
    rows.forEach(function () { box.appendChild(PK.el('div', null, PK.el('span'), PK.el('i'), PK.el('b.pk-num'))); });
    void box.offsetWidth;
  }
  rows.forEach(function (r, i) {
    var c = box.children[i].children;
    if (c[0].textContent !== r.label) c[0].textContent = r.label;       /* 字沒變就不動，頁面自己加的標記會留著 */
    c[1].style.setProperty('--v', PK.clamp(r.v / max, 0, 1));
    if (r.color) c[1].style.setProperty('--c', r.color);
    c[2].textContent = r.text === undefined ? PK.fmt(r.v) : r.text;
  });
};
