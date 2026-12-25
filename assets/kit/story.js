/* @component story 分支故事
 * @group 敘事
 * @since 2026-12-26
 * @needs choice burst
 * @desc 選一條路走下去，走到結局、收進結局牆，全部收集完放彩花；底下再接一份「真實的故事」。頁面只要給資料：節點、結局清單、詳解。場景的配色改 .pk-scene 的三個主題色。
 * @use PK.story('main 的 id', {start:'a', nodes:{a:{text:'<p>…</p>', choices:[{t:'往左', to:'z'}]}, z:{end:true, survive:true, icon:'🌊', title:'…', text:'…', note:'…'}}}, {store:'xxx.', endings:['z'], detail:{title, lede, numbers:[{n,u,l}], timeline:[{t,d}], cards:[{icon,title,body}], sources}, good:'生還', bad:'罹難', found:'已發現', unit:'種命運', again:'↻ 再走一次', more:'↓ 深入了解真實的故事', all:'全部收集', steps:true})
 * @count PK\.story\(
 * @demo <div id="m"></div>
 * @js PK.story('m',{start:'a',nodes:{a:{text:'<p>門縫下透出光。</p>',choices:[{t:'敲門',to:'z'},{t:'轉身離開',to:'y'}]},z:{end:true,survive:true,icon:'🚪',title:'門開了',text:'<p>裡面的人等你很久了。</p>',note:'其實門一直沒鎖。'},y:{end:true,icon:'🌙',title:'走回大街',text:'<p>光在你背後熄了。</p>',note:'你沒有回頭。'}}},{store:'kitdemo.',endings:['z','y'],good:'進去了',bad:'錯過了'});
 */
PK.story = function (box, S, o) {
  'use strict';
  box = typeof box === 'string' ? document.getElementById(box) : box;
  var el = PK.el, store = PK.store(o.store), N = S.nodes, E = o.endings, D = o.detail, total = 0, strip = function (h) { return h.replace(/<[^>]+>/g, ' '); };
  var found = new Set([].concat(store.get('found', [])).filter(function (id) { return N[id]; }));
  var scene = el('section.pk-scene.pk-theme', { 'aria-live': 'polite' }), wall = el('ul.pk-wall'), count = el('b'), detail = D && el('section.pk-beat', { 'aria-label': '深入了解' });
  box.append(scene, el('section.pk-beat', { 'aria-label': '結局收集牆' }, el('h2', null, '結局收集牆'),
    el('p', null, (o.found || '已解鎖') + ' ', count, ' / ' + E.length + ' ' + (o.unit || '種結局')), wall));
  if (D) box.appendChild(detail);
  if (o.steps) for (var id = S.start; !N[id].end && total < 60; id = N[id].choices[0].to) total++;      /* 主線有幾關：一路選第一個 */

  function tiles() {
    wall.innerHTML = E.map(function (id) {
      var n = N[id], got = found.has(id);
      return '<li class="' + (got ? (n.survive ? 'is-good' : 'is-bad') : 'is-locked') + '"><span>' + (got ? n.icon : '❔') + '</span>' + (got ? n.title : '？？？') + '</li>';
    }).join('');
    count.textContent = found.size;
  }
  function go(id, depth, quiet) {
    var n = N[id], word = n.survive ? (o.good || '成功') : (o.bad || '失敗');
    scene.textContent = '';
    if (!n.end) {
      var pick = el('div.pk-choice', { role: 'group', 'aria-label': '接下來怎麼做' }, n.choices.map(function (c) { return el('button', { type: 'button' }, c.t); }));
      scene.append(el('div', { html: n.text }));
      if (total) scene.append(el('p.pk-prog', { html: '<span class="pk-meter"><i style="--v:' + depth / total + '"></i></span><span>第 ' + (depth + 1) + ' / ' + total + ' 關</span>' }));
      scene.append(pick);
      PK.choice(pick, function (v, b) { go(n.choices[[].indexOf.call(pick.children, b)].to, depth + 1); });
      if (!quiet) { PK.announce(strip(n.text)); pick.firstChild.focus({ preventScroll: true }); }
      return;
    }
    var fresh = !found.has(id), row = el('div.pk-row'), again;
    if (fresh) { found.add(id); store.set('found', Array.from(found)); }
    tiles();
    scene.append(el(n.survive ? 'div.is-good' : 'div.is-bad', { html: '<span class="pk-tag">' + word + '</span><h2>' + n.icon + ' ' + n.title + '</h2>' + n.text + '<p class="pk-note">' + n.note + '</p>' }), row);
    row.append(again = el('button.pk-btn', { type: 'button', onclick: function () { go(S.start, 0); PK.scrollTo(scene); } }, o.again || '↻ 再走一次'));
    if (D) row.append(el('button.pk-btn.is-ghost', { type: 'button', onclick: function () { PK.scrollTo(detail); } }, o.more || '↓ 深入了解真實的故事'));
    if (found.size >= E.length) { row.append(el('span.pk-tag', null, o.all || '全部結局解鎖')); if (fresh) PK.burst(scene, { n: 90, colors: ['accent', 'ink', 'good'] }); }
    PK.announce(word + '：' + n.title + '。' + strip(n.note));
    again.focus({ preventScroll: true });
  }
  if (D) {
    var list = function (a, f) { return (a || []).map(f).join(''); };
    detail.innerHTML = '<span class="pk-ch">深入了解</span><h2>' + D.title + '</h2><p class="pk-lede">' + D.lede + '</p>' +
      '<h3>關鍵數字</h3><ul class="pk-facts">' + list(D.numbers, function (x) { return '<li><b>' + x.n + (x.u ? '<small>' + x.u + '</small>' : '') + '</b>' + x.l + '</li>'; }) + '</ul>' +
      '<h3>事件時間軸</h3><ol class="pk-timeline">' + list(D.timeline, function (x) { return '<li class="rv"><time>' + x.t + '</time><p>' + x.d + '</p></li>'; }) + '</ol>' +
      '<h3>幾件你該知道的事</h3><div class="pk-cols">' + list(D.cards, function (x) { return '<div class="rv"><h3>' + (x.icon ? x.icon + ' ' : '') + x.title + '</h3><p>' + x.body + '</p></div>'; }) + '</div>' +
      '<p class="pk-note">資料來源：' + D.sources + '</p>';
  }
  tiles(); go(S.start, 0, true); PK.reveal();
  return { go: go, found: found };
};
