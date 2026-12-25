/* 接著看：kit.js 在頁尾快進畫面時才載入這支。挑四件——前一天、同樣玩法、同類別、隨機 */
PK.more = function (foot) {
  'use strict';
  var A = PK.base.replace(/kit\/$/, ''), d = document;
  function load(src, ok) { var s = d.createElement('script'); s.src = src; s.onload = ok; d.head.appendChild(s); }
  d.head.appendChild(PK.el('link', { rel: 'stylesheet', href: PK.base + 'cover.css' }));
  load(A + 'data.js', function () { load(A + 'covers.js', function () { load(PK.base + 'cover.js', build); }); });
  function build() {
    /* data.js、covers.js 是一般 script 的 const，同頁其他 script 直接讀得到 */
    var all = PROJECTS, looks = COVERS, here = decodeURIComponent(location.pathname), at = -1;
    all.forEach(function (p, i) { if (here.indexOf(p.dir) >= 0) at = i; });
    if (at < 0) return;
    var me = all[at], mode = (looks[me.dir] || [])[5], used = {}, out = [], r = PK.rng(at * 977 + new Date().getDate());
    used[me.dir] = 1;
    function add(list, far) {
      list = list.filter(function (p) { return !used[p.dir] && (!far || Math.abs(all.indexOf(p) - at) > 8); });
      if (!list.length) return;
      var p = list[Math.floor(r() * list.length)]; used[p.dir] = 1; out.push(p);
    }
    if (all[at + 1]) { used[all[at + 1].dir] = 1; out.push(all[at + 1]); }
    add(all.filter(function (p) { return (looks[p.dir] || [])[5] === mode; }), true);
    add(all.filter(function (p) { return p.category === me.category; }), true);
    while (out.length < 4) add(all, false);
    foot.insertAdjacentElement('afterend', PK.el('nav.pk-more', { 'aria-label': '接著看' }, PK.el('h2', null, '接著看'),
      PK.el('ul', null, out.map(function (p) { return PK.el('li', null, PK.cover(p, looks[p.dir], A.replace(/assets\/$/, ''))); }))));
  }
};
