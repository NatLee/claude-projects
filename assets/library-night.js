/* 魔法書庫的夜班：書成群逃走，天亮前抓進懷裡（一次最多三本），走到牠的書牆前送回去。
 * L 是 library.js 交過來的一組工具；這裡只管規則、計時和畫面上的文字。 */
'use strict';
window.LibraryNight = function (L) {
  const $ = PK.$, el = PK.el, { store, clamp } = L, save = Object.assign({ n: 1, best: {}, saved: 0 }, store.get('night', {})), CARRY = 3;
  const N = { on: false, bag: [] }; let t = 0, total = 0, done = 0, T = 0, wait = 0, queue = [], combo = 0, comboT = 0, clue = null, clueT = 0, sec = -1, drawn = '';
  const plan = n => ({ count: Math.min(L.phone ? 10 : 14, 5 + Math.floor((n - 1) * 1.5)), shy: clamp((n - 1) * .14, 0, .55), fast: clamp((n - 2) * .12, 0, .4) });
  const best = () => Object.values(save.best).reduce((a, b) => a + b, 0), clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  function start() {
    if (N.on) return; L.clear(); const p = plan(save.n), pool = L.books.filter(b => b.st === 'home').sort(() => Math.random() - .5), pick = [], per = {};
    for (const b of pool) { if (pick.length >= p.count) break; if ((per[b.wi] || 0) >= Math.ceil(p.count / 4)) continue; per[b.wi] = (per[b.wi] || 0) + 1; pick.push(b); }
    queue = pick; total = pick.length; done = combo = 0; T = t = Math.round((40 + total * 9) * Math.max(.72, 1 - (save.n - 1) * .035)); wait = .8; clue = null; clueT = 3.5; sec = -1; drawn = ''; N.on = true; N.p = p; document.body.classList.add('is-night'); $('shift').hidden = false; $('result').hidden = true; $('nightBtn').hidden = true;
    L.go(0, 2.6, 0, .16); L.dim(1.6); L.sfx.bell(); L.hint(`第 ${save.n} 夜：${total} 本書要逃走了。`, 3500); if (save.n === 1) L.after(4, () => N.on && L.hint('點飛走的書抓進懷裡，再走到牠的書牆前，牠會自己飛回去。', 9000)); draw();
  }
  function hatch() { const b = queue.shift(), r = Math.random(), kind = r < N.p.fast ? 'fast' : r < N.p.fast + N.p.shy ? 'shy' : 'calm'; L.release(b, kind); L.sfx.flap(); }
  function grab(f) {
    if (N.bag.length >= CARRY) { L.hint('懷裡滿了，先送幾本回去。', 2500); L.sfx.no(); return; }
    L.swarm.splice(L.swarm.indexOf(f), 1); L.snatch(f.g); N.bag.push({ g: f.g, b: f.b, v: f.v.clone() }); combo = comboT > 0 ? combo + 1 : 1; comboT = 6; L.sfx.catch(combo); L.burst(f.g.position, 60, [.6, .85, 1.5]);
    if (clue === f.b) { t += 12; T = Math.max(T, t); L.sfx.chime(); L.hint(`就是這本！多 12 秒。`, 3000); clue = null; clueT = 3; } else if (combo > 1) L.hint(`連抓 ${combo} 本`, 1400);
    draw();
  }
  function shelve(i) { const o = N.bag.splice(i, 1)[0]; if (clue === o.b) clue = null; L.home(o.g, o.b, true); done++; t += 1.5; L.wings[o.b.wi].fl = Math.max(L.wings[o.b.wi].fl, .6); draw(); if (done >= total) L.after(1.5, () => N.on && end(true)); }
  function end(win) {
    N.on = false; const left = Math.max(0, t), stars = !win ? 0 : left / T > .33 ? 3 : left / T > .14 ? 2 : 1, n = save.n; N.bag.splice(0).forEach(o => L.home(o.g, o.b)); L.swarm.splice(0).forEach(f => L.home(f.g, f.b)); save.saved += done; if (win) { save.best[n] = Math.max(save.best[n] || 0, stars); save.n = n + 1; } store.set('night', save); L.flies(save.saved);
    document.body.classList.remove('is-night'); $('shift').hidden = true; $('nightBtn').hidden = false; L.need([]); label(); win ? L.sfx.win() : L.sfx.lose(); if (win) L.party();
    $('rTitle').textContent = win ? `第 ${n} 夜，全部回家了` : `天亮了，還有 ${total - done} 本在外面`; $('rStars').textContent = win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ''; $('rStars').setAttribute('aria-label', win ? `三顆星得 ${stars} 顆` : ''); $('rText').textContent = win ? `剩下 ${clock(left)}。你送回去的書，每一本都留下一隻螢火蟲，現在有 ${save.saved} 隻。` : `送回 ${done} 本。沒趕上的書自己認路回去了，今晚可以再來一次。`; $('rNext').textContent = win ? `開始第 ${save.n} 夜` : '再試一次'; $('result').hidden = false; $('rNext').focus({ preventScroll: true });
  }
  function quit() { if (!N.on) return; N.on = false; N.bag.splice(0).forEach(o => L.home(o.g, o.b)); L.swarm.splice(0).forEach(f => L.home(f.g, f.b)); save.saved += done; store.set('night', save); L.flies(save.saved); document.body.classList.remove('is-night'); $('shift').hidden = true; $('nightBtn').hidden = false; L.need([]); L.hint('提早下班。', 2000); }
  function draw() {
    $('nCount').textContent = `送回 ${done}／${total}`; const k = N.bag.map(o => o.b.p.dir).join(); if (k !== drawn) { drawn = k; $('nBag').replaceChildren(...N.bag.map(o => el('button', { type: 'button', title: o.b.p.title, 'aria-label': `〈${o.b.p.title}〉，送到${L.wings[o.b.wi].name}`, onclick: () => L.toWing(o.b.wi) }, o.b.p.emoji + ' ' + L.wings[o.b.wi].name)), ...Array.from({ length: CARRY - N.bag.length }, () => el('i', { 'aria-hidden': 'true' }))); L.need(N.bag.map(o => o.b.wi)); }
    $('nClue').textContent = clue ? '有人在等這本：「' + clue.say + '」' : ''; $('nClue').hidden = !clue;
  }
  function step(dt) {
    if (!N.on) return; t -= dt; comboT -= dt; if (queue.length && L.swarm.length < (L.phone ? 5 : 7)) { wait -= dt; if (wait <= 0) { hatch(); wait = done || total - queue.length > 4 ? 1.2 : .38; } }
    const f = Math.tan(L.cam.fov * Math.PI / 360) * 1.25; N.bag.forEach((o, i) => L.carry(o, [(L.wide() ? .86 - i * .24 : .78 - i * .4) * Math.min(L.cam.aspect, 1.9) * f * .92, -(L.wide() ? .56 : .42) * f, -1.25], dt, i));
    wait2 -= dt; if (wait2 <= 0) for (let i = 0; i < N.bag.length; i++) { const w = L.wings[N.bag[i].b.wi], s = Math.sin(w.th), c = Math.cos(w.th), d = L.A - (L.S.x * s - L.S.z * c), side = Math.abs(L.S.x * c + L.S.z * s); if (d < 4.6 && side < 3.1) { wait2 = .32; shelve(i); break; } }
    if (!clue) { clueT -= dt; if (clueT <= 0 && L.swarm.length > 1) { const b = L.swarm[Math.floor(Math.random() * L.swarm.length)].b, d = b.p.desc.split(b.p.title).join('＿＿'); b.say = [...d].length > 44 ? [...d].slice(0, 43).join('') + '…' : d; clue = b; draw(); } }
    const s = Math.ceil(Math.max(0, t)); if (s !== sec) { sec = s; $('nTime').textContent = clock(s); $('shift').classList.toggle('is-late', s <= 12); if (s <= 10 && s > 0) L.sfx.tick(); } if (t <= 0) end(false);
  }
  let wait2 = 0; function label() { $('nightBtn').textContent = save.n > 1 ? `夜班：第 ${save.n} 夜` : '開始夜班'; }
  $('nightBtn').onclick = start; $('nQuit').onclick = quit; $('rNext').onclick = start; $('rBack').onclick = () => { $('result').hidden = true; L.view.focus({ preventScroll: true }); }; label(); L.flies(save.saved);
  return Object.assign(N, { start, grab, step, quit, save, best, state: () => ({ t, total, done, bag: N.bag.length, queue: queue.length, clue: clue && clue.p.title }), setTime(v) { t = v; } });
};
