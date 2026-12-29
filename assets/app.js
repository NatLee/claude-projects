/* 首頁：封面書牆。資料來自 data.js（作品清單）與 covers.js（由 tools/kit.js 從每頁主題長出來） */
'use strict';
(function () {
  const $ = PK.$, el = PK.el, ALL = PROJECTS;
  const MODES = [['史', '讀一段往事'], ['懂', '弄懂一件事'], ['玩', '玩一下'], ['試', '拿自己試'], ['畫', '動手畫'], ['聽', '戴耳機聽'], ['用', '用得到的']];
  const CATS = ['網路趣聞・冷知識', '奇聞軼事', '科學趣聞', '學習新知', '生活痛點小工具', '創意・娛樂'];
  const look = p => COVERS[p.dir] || ['#e9e4da', '#1d1c1a', '#b8402c', '', 'corner', '懂'];
  const href = p => p.dir.split('/').map(encodeURIComponent).join('/') + '/index.html';
  const day = d => `${+d.slice(5, 7)} 月 ${+d.slice(8)} 日`;
  const store = PK.store('index.');
  const S = { q: '', mode: '', cat: '', view: store.get('view', 'wall') };

  /* ── 展示位：今天這本，或剛抽到的那本 ── */
  function show(p, when, fresh) {
    const s = $('slot');
    s.classList.toggle('is-new', !!fresh);
    s.replaceChildren(PK.cover(p, look(p)), el('div', null, el('p.when', null, when), el('h2', null, p.title), el('p', null, p.desc),
      el('a.pk-btn', { href: href(p) }, '打開這本')));
  }
  $('flatNote').hidden = location.hash !== '#no3d';
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });
  show(ALL[0], (ALL[0].date === today ? '今天，' : '最新一本，') + day(ALL[0].date));
  $('rand').onclick = () => {
    const pool = ALL.filter(hit), p = (pool.length ? pool : ALL)[Math.floor(Math.random() * (pool.length || ALL.length))];
    show(p, `抽到 ${day(p.date)}的這本`, true);
    scrollTo({ top: 0, behavior: PK.reduced() ? 'auto' : 'smooth' });
  };

  /* ── 篩選 ── */
  function hit(p) {
    if (S.mode && look(p)[5] !== S.mode) return false;
    if (S.cat && p.category !== S.cat) return false;
    return !S.q || (p._h = p._h || (p.title + p.desc + p.category + p.date + p.emoji).toLowerCase()).includes(S.q.toLowerCase());
  }
  function toggles(box, list, key) {
    list.forEach(([v, node]) => box.append(el('button', { type: 'button', value: v, 'aria-pressed': 'false', onclick: () => { S[key] = S[key] === v ? '' : v; draw(); if (key === 'mode') PK.scrollTo($('shelf')); } }, node)));
  }
  toggles($('want'), MODES.map(([k, name]) => {
    const L = ALL.filter(p => look(p)[5] === k);
    return [k, [el('span', null, name), el('span.sp', { 'aria-hidden': 'true' }, L.map(p => el('i', { style: '--c:' + look(p)[0] }))), el('span.n', null, L.length)]];
  }), 'mode');
  toggles($('cats'), CATS.map(c => [c, c]), 'cat');

  /* ── 書牆與清單 ── */
  function wall(L) {
    const rack = el('div.rack');
    let ym = '';
    L.forEach(p => {
      const m = p.date.slice(0, 7);
      if (m !== ym) { ym = m; rack.append(el('div.cell', null, el('div.mo', null, el('b', null, +m.slice(5)), el('span', null, `${m.slice(0, 4)} 年`, el('br'), `${L.filter(x => x.date.startsWith(m)).length} 本`)))); }
      const c = PK.cover(p, look(p));
      c.title = p.desc;
      rack.append(el('div.cell', { style: '--k:' + [1, .95, .9][Math.floor(PK.hash(p.dir) * 3)] }, c));
    });
    return rack;
  }
  const list = L => el('ul.rows', null, L.map(p => el('li', null, el('a', { href: href(p) },
    el('span.chip', { 'aria-hidden': 'true', style: `background:${look(p)[0]}` }, p.emoji), el('b', null, p.title), el('time', null, p.date), el('small', null, p.desc)))));

  function draw() {
    const L = ALL.filter(hit), name = (MODES.find(m => m[0] === S.mode) || [])[1];
    PK.$$('#want button').forEach(b => b.setAttribute('aria-pressed', b.value === S.mode));
    PK.$$('#cats button').forEach(b => b.setAttribute('aria-pressed', b.value === S.cat));
    $('count').textContent = L.length === ALL.length ? `全部 ${ALL.length} 本` : `${[name, S.cat, S.q && `「${S.q}」`].filter(Boolean).join('、')}：${L.length} 本`;
    $('wall').replaceChildren(L.length ? (S.view === 'list' ? list : wall)(L) : '');
    $('none').hidden = !!L.length;
  }
  const view = PK.seg('view', v => { S.view = v; store.set('view', v); draw(); });
  view.set(S.view, true);
  $('reset').onclick = () => { S.q = S.mode = S.cat = $('q').value = ''; draw(); };

  /* ── 搜尋：/ 聚焦、Esc 清空 ── */
  let wait = 0;
  $('q').placeholder = `找一本：${ALL.length} 本裡搜尋`;
  function find(v) { S.q = v.trim(); draw(); if (S.q) PK.scrollTo($('shelf')); }
  $('q').oninput = e => { clearTimeout(wait); wait = setTimeout(find, 160, e.target.value); };
  addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('q').focus(); }
    if (e.key === 'Escape' && document.activeElement === $('q')) { $('q').value = ''; find(''); }
  });

  /* ── 每日產量：深淺＝當天幾本，點了就看那天 ── */
  const by = {};
  ALL.forEach(p => { by[p.date] = (by[p.date] || 0) + 1; });
  const months = [...new Set(ALL.map(p => p.date.slice(0, 7)))].reverse(), n = Object.keys(by).length;
  $('daysSum').textContent = `${months.length} 個月裡有 ${n} 天做了東西，平均那天做 ${(ALL.length / n).toFixed(1)} 本。點一格看那天的書。`;
  months.forEach(m => {
    const [y, mo] = m.split('-').map(Number), last = new Date(y, mo, 0).getDate();
    $('cal').append(el('div', null, el('span', null, el('span.y', null, y + '.'), mo), Array.from({ length: 31 }, (_, i) => {
      const d = `${m}-${String(i + 1).padStart(2, '0')}`, k = by[d];
      return k ? el('button', { type: 'button', style: `--d:${Math.min(100, 28 + Math.sqrt(k) * 17)}%`, title: `${d}：${k} 本`, 'aria-label': `${day(d)}，${k} 本`, onclick: () => { $('q').value = d; find(d); } })
        : el('i', { style: i >= last ? 'visibility:hidden' : null });
    }), el('b', null, ALL.filter(p => p.date.startsWith(m)).length)));
  });
  draw();
})();
