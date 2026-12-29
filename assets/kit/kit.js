/* ==========================================================================
 * kit.js — 全站共用元件的入口。頁面只要在 <head> 放一行：
 *
 *   <script src="../../../assets/kit/kit.js" data-use="hold range"></script>
 *
 * 它會自己把 kit.css 和 data-use 點名的元件載進來（同步，body 解析前就緒）。
 * 新增元件＝在 assets/kit/ 丟 名字.js／名字.css，跑 node tools/kit.js 登記。
 * 全站必須 file:// 雙擊可開，所以刻意不用 ES module、不用 fetch。
 * 紀律：這裡的 API 被全站使用——只能加，不能改既有行為。
 * ========================================================================== */
(function (win) {
  'use strict';
  var doc = win.document, me = doc.currentScript, PK = win.PK = win.PK || {};
  var BASE = PK.base = me ? me.src.replace(/kit\.js(?:[?#].*)?$/, '') : '';

  /* 元件 → 有哪些檔（j=js, c=css）。由 tools/kit.js 產生，別手改 */
  var PARTS = PK.parts = /*<parts>*/{"audio":"j","bars":"cj","burst":"j","choice":"cj","cloudnet":"cj:stage,drag","copy":"j","cover":"cj","dialog":"cj","drag":"j","field":"c","hold":"cj","ics":"j","library":"j","paper":"c","plot":"j:stage","range":"cj","seg":"cj","stage":"j","stamp":"c","steps":"cj","story":"cj:choice,burst","table":"c","toast":"cj","yearmap":"cj"}/*</parts>*/;

  /* ── 載入 ─────────────────────────────────────────── */
  function tag(name, kind) {
    return kind === 'c' ? '<link rel="stylesheet" href="' + BASE + name + '.css">'
                        : '<script src="' + BASE + name + '.js"><\/script>';
  }
  var html = tag('kit', 'c'), got = {};
  function take(name) {                                     /* 'j:stage'＝有 js、需要先載 stage */
    var p = PARTS[name];
    if (got[name]) return;
    if (!p) { win.console && console.error('kit：沒有「' + name + '」這個元件'); return; }
    got[name] = 1; p = p.split(':');
    if (p[1]) p[1].split(',').forEach(take);
    for (var k = 0; k < p[0].length; k++) html += tag(name, p[0].charAt(k));
  }
  if (me) {
    var names = (me.getAttribute('data-use') || '').split(/\s+/);
    if (names[0] === '*') names = Object.keys(PARTS);        /* 元件館用：全部載入 */
    for (var n = 0; n < names.length; n++) {
      if (!names[n]) continue;
      take(names[n]);
    }
    doc.write(html);
  }

  /* ── DOM 小工具 ───────────────────────────────────── */
  var $ = PK.$ = function (id) { return doc.getElementById(id) || (/[.#[ >:]/.test(id) ? doc.querySelector(id) : null); };   /* 給 id 或選擇器都行 */
  PK.$$ = function (sel, root) { return [].slice.call((root || doc).querySelectorAll(sel)); };
  PK.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  /* PK.el('p.note', {id:'x', onclick:fn}, '文字' 或節點…) */
  PK.el = function (spec, props) {
    var m = spec.split('.'), e = doc.createElement(m[0] || 'div');
    if (m.length > 1) e.className = m.slice(1).join(' ');
    fill(e, props); add(e, [].slice.call(arguments, 2));
    return e;
  };
  PK.svg = function (name, props, parent) {
    var e = doc.createElementNS('http://www.w3.org/2000/svg', name);
    for (var k in props || {}) if (k === 'text') e.textContent = props[k]; else e.setAttribute(k, props[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  function fill(e, props) {
    for (var k in props || {}) {
      var v = props[k];
      if (/^aria-/.test(k) && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; }
      if (v === null || v === undefined || v === false) continue;
      if (k.slice(0, 2) === 'on' && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'html') e.innerHTML = v;
      else if (k === 'text') e.textContent = v;
      else e.setAttribute(k, v === true ? '' : v);
    }
  }
  function add(e, kids) {
    kids.forEach(function (c) {
      if (Array.isArray(c)) add(e, c);
      else if (c !== null && c !== undefined && c !== false) e.appendChild(c.nodeType ? c : doc.createTextNode(c));
    });
  }

  /* ── 減少動態 ─────────────────────────────────────── */
  var mq = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  PK.reduced = function () { return !!mq.matches; };
  PK.onMotionChange = function (fn) {
    if (mq.addEventListener) mq.addEventListener('change', function () { fn(mq.matches); });
    else if (mq.addListener) mq.addListener(function () { fn(mq.matches); });
  };

  /* ── 畫布用的顏色：跟著頁面主題走 ─────────────────
     PK.color('ink', .2) → rgba 字串；名字可以是 bg ink accent dim line panel good bad，或頁面自訂的變數名（'river' → --river） */
  var pal = {}, px = null, seq = 0;
  function host() { var h = PK.color.at; h = h && h.closest ? h.closest('.pk-theme') : null; return h || doc.documentElement; }
  PK.color = function (name, a) {
    var h = host(), id = h._pkid || (h._pkid = ++seq), set = pal[id] || (pal[id] = {}), key = name + '|' + (a === undefined ? 1 : a);
    if (set[key]) return set[key];
    if (!set[name]) {
      if (!px) { px = doc.createElement('canvas'); px.width = px.height = 1; px = px.getContext('2d', { willReadFrequently: true }); }
      var p = h._pkp;
      if (!p || !p.isConnected) { p = h._pkp = doc.createElement('i'); p.style.display = 'none'; h.appendChild(p); }
      p.style.color = ''; p.style.color = /^(#|rgb|hsl|okl|color)/.test(name) ? name : 'var(--pk-' + name + ',var(--' + name + '))';
      px.clearRect(0, 0, 1, 1); px.fillStyle = '#000'; px.fillStyle = win.getComputedStyle(p).color; px.fillRect(0, 0, 1, 1);
      var d = px.getImageData(0, 0, 1, 1).data;
      if (d[3] < 3 && name !== 'bg') { PK.color('bg'); set[name] = set.bg; }          /* 印刷材質的面板是透明的：拿底色 */
      else set[name] = [d[0], d[1], d[2]];
    }
    return (set[key] = 'rgba(' + set[name].join(',') + ',' + (a === undefined ? 1 : a) + ')');
  };
  PK.color.at = null;                                       /* PK.stage 畫圖時會指到那張畫布 */
  PK.recolor = function () { pal = {}; };                   /* 換了主題色之後叫一次 */

  /* ── 共用 rAF 迴圈：分頁隱藏自動停，dt 有上限 ─────── */
  var ticks = [], rafId = 0, lastT = 0, running = false;
  function loop(t) {
    if (!running) return;
    var dt = lastT ? Math.min((t - lastT) / 1000, .05) : 0, list = ticks.slice();
    lastT = t;
    for (var i = 0; i < list.length; i++) list[i](dt, t);
    rafId = win.requestAnimationFrame(loop);
  }
  function sync() {
    var want = ticks.length > 0 && !doc.hidden;
    if (want && !running) { running = true; lastT = 0; rafId = win.requestAnimationFrame(loop); }
    else if (!want && running) { running = false; win.cancelAnimationFrame(rafId); }
  }
  PK.tick = function (fn) { if (ticks.indexOf(fn) < 0) ticks.push(fn); sync(); };
  PK.untick = function (fn) { var i = ticks.indexOf(fn); if (i >= 0) ticks.splice(i, 1); sync(); };
  doc.addEventListener('visibilitychange', sync);

  /* ── 補間：ms 毫秒內把 k 從 0 送到 1（已加緩動），回傳 stop()；減少動態時直接到底 ── */
  PK.tween = function (ms, fn, done, ease) {
    var t = 0, e = ease || PK.ease;
    function f(dt) { t += dt * 1000; var k = Math.min(1, t / ms); fn(k < 1 ? e(k) : 1, k); if (k >= 1) { PK.untick(f); if (done) done(); } }
    if (PK.reduced() || ms <= 0) { fn(1, 1); if (done) done(); return function () {}; }
    fn(0, 0); PK.tick(f);
    return function () { PK.untick(f); };
  };
  /* 重播 CSS 動畫：拿掉類名、強制重排、再加回去 */
  PK.replay = function (el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* ── 看得到才做：fn(true/false) ───────────────────── */
  PK.seen = function (el, fn, margin) {
    if (!('IntersectionObserver' in win)) { fn(true); return { disconnect: function () {} }; }
    var io = new win.IntersectionObserver(function (es) { fn(es[es.length - 1].isIntersecting); }, { rootMargin: margin || '40px' });
    io.observe(el);
    return io;
  };

  PK.once = function (el, fn, margin) { var io = PK.seen(el, function (v) { if (v) { io && io.disconnect(); fn(); } }, margin); return io; };

  /* ── 依序做：PK.seq([fn, fn…], 間隔毫秒) → {skip(), stop()}；減少動態時一次做完 ── */
  PK.seq = function (list, ms, done) {
    var i = 0, t = 0;
    function next() { if (i >= list.length) { if (done) done(); done = null; return; } list[i++](); t = win.setTimeout(next, ms); }
    function skip() { win.clearTimeout(t); while (i < list.length) list[i++](); if (done) done(); done = null; }
    if (PK.reduced()) skip(); else next();
    return { skip: skip, stop: function () { win.clearTimeout(t); i = list.length; done = null; } };
  };

  /* ── 進場：.rv 進視窗加 .in（kit 會自動跑一次） ───── */
  PK.reveal = function (sel) {
    var els = doc.querySelectorAll(sel || '.rv:not(.in)'), i;
    if (PK.reduced() || !('IntersectionObserver' in win)) { for (i = 0; i < els.length; i++) els[i].classList.add('in'); return; }
    var io = new win.IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '60px 0px' });
    for (i = 0; i < els.length; i++) io.observe(els[i]);
  };

  /* ── 解鎖下一段：拿掉 hidden、重跑進場、捲過去 ────── */
  PK.open = function (id, opt) {
    var e = typeof id === 'string' ? $(id) : id;
    if (!e) return false;
    var was = e.hidden;
    e.hidden = false;
    PK.reveal();
    if (was && !(opt && opt.stay)) win.setTimeout(function () { PK.scrollTo(e); }, 60);
    return was;
  };

  /* ── canvas 尺寸（dpr 上限 2；先比相等才重設） ────── */
  PK.fitCanvas = function (cv, cssH) {
    var dpr = Math.min(win.devicePixelRatio || 1, 2);
    var w = cv.clientWidth || (cv.parentNode && cv.parentNode.clientWidth) || 300;
    var h = cssH || cv.clientHeight || w;
    var W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    return { w: w, h: h, dpr: dpr };
  };

  /* ── dasharray 重播：none→隱藏→reflow→下一幀才開 ──── */
  PK.replayDash = function (el, ms) {
    var len = el.getTotalLength ? el.getTotalLength() : parseFloat(el.getAttribute('data-len') || 0);
    if (win.getComputedStyle(el).vectorEffect === 'non-scaling-stroke' && el.getScreenCTM) {      /* 這種描邊的虛線以螢幕像素計 */
      var M = el.getScreenCTM(); if (M) len *= Math.max(Math.hypot(M.a, M.b), Math.hypot(M.c, M.d));
    }
    el.style.transition = 'none';
    el.style.strokeDasharray = len;
    el.style.strokeDashoffset = len;
    void el.getBoundingClientRect();
    win.requestAnimationFrame(function () {
      el.style.transition = 'stroke-dashoffset ' + (PK.reduced() ? 1 : (ms || 900)) + 'ms ease';
      el.style.strokeDashoffset = 0;
    });
  };

  /* ── 打字機、數字滾動 ─────────────────────────────── */
  PK.type = function (el, text, msPerChar, done) {
    if (PK.reduced()) { el.textContent = text; if (done) done(); return function () {}; }
    var i = 0, acc = 0;
    function f(dt) {
      acc += dt * 1000;
      while (acc >= msPerChar && i < text.length) { acc -= msPerChar; i++; }
      el.textContent = text.slice(0, i);
      if (i >= text.length) { PK.untick(f); if (done) done(); }
    }
    PK.tick(f);
    return function () { PK.untick(f); };                   /* 呼叫回傳值可中止 */
  };
  /* PK.roll(el, 到, {from, ms, fmt, done})；同一個 el 再叫一次會從目前值接著滾 */
  PK.roll = function (el, to, o) {
    o = o || {};
    var fmt = o.fmt || PK.fmt, from = o.from !== undefined ? o.from : (el._pkv || 0), t = 0, ms = o.ms || 700;
    if (el._pkr) PK.untick(el._pkr);
    function put(v) { el._pkv = v; el.textContent = fmt(v); }
    if (PK.reduced() || from === to) { put(to); if (o.done) o.done(); return; }
    el._pkr = function (dt) {
      t += dt * 1000;
      var k = Math.min(1, t / ms);
      put(k < 1 ? from + (to - from) * PK.ease(k) : to);
      if (k >= 1) { PK.untick(el._pkr); el._pkr = null; if (o.done) o.done(); }
    };
    PK.tick(el._pkr);
  };

  PK.roll.stop = function (el) { if (el._pkr) { PK.untick(el._pkr); el._pkr = null; } };      /* 要直接改字之前先停 */

  /* ── localStorage（prefix 用頁面自己的 LS 常數） ──── */
  PK.store = function (prefix) {
    return {
      get: function (k, d) {
        var v = null;
        try { v = win.localStorage.getItem(prefix + k); return v === null ? d : JSON.parse(v); }
        catch (e) { return v !== null && typeof d === 'string' ? v : d; }      /* 舊頁存過沒包 JSON 的字串 */
      },
      set: function (k, v) { try { win.localStorage.setItem(prefix + k, JSON.stringify(v)); } catch (e) {} },
      del: function (k) { try { win.localStorage.removeItem(prefix + k); } catch (e) {} }
    };
  };

  /* ── 唸給螢幕閱讀器聽 ─────────────────────────────── */
  var live = null;
  PK.announce = function (msg) {
    if (!live) {
      live = PK.el('span.pk-sr', { role: 'status', 'aria-live': 'polite' });
      doc.body.appendChild(live);
    }
    live.textContent = '';
    win.setTimeout(function () { live.textContent = msg; }, 40);
  };

  /* ── 數學與雜項 ───────────────────────────────────── */
  PK.scrollTo = function (el) { el.scrollIntoView({ behavior: PK.reduced() ? 'auto' : 'smooth', block: 'start' }); };
  PK.clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  PK.lerp = function (a, b, k) { return a + (b - a) * k; };
  PK.ease = function (k) { return 1 - Math.pow(1 - k, 3); };
  PK.fmt = function (v, d) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  PK.hash32 = function (s) {                                 /* FNV-1a → 32 位元整數 */
    var h = 2166136261 >>> 0; s = String(s);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h;
  };
  PK.hash = function (s) { return PK.hash32(s) / 4294967295; };                 /* 同上 → 0..1 */
  PK.rng = function (seed) {                                 /* mulberry32：同種子（數字或字串）同結果 */
    var a = (typeof seed === 'string' ? PK.hash32(seed) : seed) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  PK.gauss = function (r) { r = r || Math.random; var u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185307179586 * r()); };
  PK.shuffle = function (a, r) { r = r || Math.random; for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  /* ── 頁面就緒：進場、接著看 ───────────────────────── */
  function lazy(src, ok) { var s = doc.createElement('script'); s.src = src; s.onload = ok; doc.head.appendChild(s); }
  function more() {
    var foot = doc.querySelector('.pk-foot');
    if (!foot || doc.documentElement.getAttribute('data-more') === 'off' || !/\/projects\//.test(win.location.pathname)) return;
    var vis = false, wait = 0, io;
    function check() {                                      /* 還有沒打開的下一段：先別推薦別本。三分鐘後就不等了（有些區塊本來就不是每個人都看得到） */
      wait = 0;
      if (!vis) return;
      if (win.performance.now() < 180000 && doc.querySelector('main > section[hidden]:not([role=tabpanel])')) { wait = win.setTimeout(check, 1500); return; }
      io.disconnect();
      lazy(BASE + 'more.js', function () { PK.more(foot); });
    }
    io = PK.seen(foot, function (v) { vis = v; if (v && !wait) win.setTimeout(check, 0); }, '500px');
  }
  /* 中間調的底色會讓 --pk-dim 太淡：量一次，不到 4.6 就往字色靠 */
  function lum(c) { var v = c.match(/[\d.]+/g).slice(0, 3).map(function (x) { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }
  function ratio(a, b) { return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }
  function legible() {
    var css = doc.documentElement.style, b = lum(PK.color('bg')), n = lum(PK.color('ink')), k = 68;
    if (ratio(lum(PK.color('panel')), n) < Math.min(5, ratio(b, n) * .8)) {              /* 深底配上會加白的材質：面板改用字色調 */
      css.setProperty('--pk-panel', 'color-mix(in oklab, var(--pk-ink) 10%, var(--pk-bg))'); PK.recolor();
    }
    var p = lum(PK.color('panel'));
    function low() { var d = lum(PK.color('dim')); return Math.min(ratio(b, d), ratio(p, d)) < 4.6; }
    while (low() && k < 100) { k += 8; css.setProperty('--pk-dim', 'color-mix(in oklab, var(--pk-ink) ' + Math.min(100, k) + '%, var(--pk-bg))'); PK.recolor(); }
  }
  /* 標題只在標點斷行（keep-all）。某一段比欄寬還長時，瀏覽器會硬斷、把句號甩到下一行開頭：
     差一點就縮一點字級（最多縮到 78%）讓整段留在同一行；差太多才改回一般斷行 */
  function heads() {
    function check(e) {
      var c = win.getComputedStyle(e), st = e.style, tate = c.writingMode !== 'horizontal-tb', w = tate ? e.clientHeight : e.clientWidth;
      if (!w || e._pkw === w || (e._pkn = (e._pkn || 0) + 1) > 6) return;
      st.wordBreak = st.fontSize = st.textWrap = '';
      parts(e).forEach(function (n) { n.style.wordBreak = ''; });
      e._pkw = tate ? e.clientHeight : e.clientWidth;
      if (c.wordBreak !== 'keep-all') return;
      w = e._pkw - (tate ? parseFloat(c.paddingTop) + parseFloat(c.paddingBottom) : parseFloat(c.paddingLeft) + parseFloat(c.paddingRight));
      function room() {                                     /* 「不准硬斷」時最長的一行有多寬。欄寬會被撐開，所以分子用原本的內容寬 */
        var g = doc.createRange(), r; g.selectNodeContents(e);
        st.overflowWrap = 'normal'; r = g.getBoundingClientRect(); st.overflowWrap = '';
        return w / ((tate ? r.height : r.width) || 1);
      }
      var k = room();
      if (k > .998) return;
      if (k > .78) { st.fontSize = parseFloat(c.fontSize) * k * .985 + 'px'; if (room() > .998) return; st.fontSize = ''; }
      if (!tate) split(e);
      var P = parts(e);
      if (P.length) {                                         /* 只有放不下的那一段才准在字中間斷 */
        st.overflowWrap = 'normal';
        P = P.filter(function (n) { var g = doc.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect().width > w * 1.002; });
        st.overflowWrap = '';
        P.forEach(function (n) { n.style.wordBreak = 'normal'; });
      } else st.wordBreak = 'normal';
      if (e.querySelector('br')) st.textWrap = 'pretty';
    }
    function parts(e) { return [].filter.call(e.children, function (n) { return n.nodeName === 'PK-LN'; }); }
    /* 有 <br> 時瀏覽器不做平均分行，會剩下兩三個字自己一行：把每一段各包成一塊，讓它們各自平均 */
    function split(e) {
      var N = [].slice.call(e.childNodes), B = N.filter(function (n) { return n.nodeName === 'BR'; }), o = null;
      if (!B.length || B.some(function (n) { return win.getComputedStyle(n).display === 'none'; })) return;
      N.forEach(function (n) {
        if (n.nodeName === 'BR') { o = null; e.removeChild(n); return; }
        if (!o) { if (n.nodeType === 3 && !n.data.trim()) return; o = e.insertBefore(doc.createElement('pk-ln'), n); }
        o.appendChild(n);
      });
    }
    var L = PK.$$('h1,h2,h3,.pk-pull'), ro = 'ResizeObserver' in win ? new win.ResizeObserver(function (es) { es.forEach(function (x) { check(x.target); }); }) : null;
    L.forEach(function (e) { if (ro) ro.observe(e); else check(e); });
    function again() { L.forEach(function (e) { e._pkw = e._pkn = 0; check(e); }); }
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(again);
    win.addEventListener('resize', function () { L.forEach(function (e) { e._pkn = 0; }); });
  }
  /* 左上角的回首頁：往下捲收起來，往上捲或回到頂端就出現 */
  function home() {
    var a = doc.querySelector('.pk-home'), y0 = win.scrollY, t = 0;
    if (win.name === 'library' && win.parent !== win) {      /* 在魔法書庫裡被翻開：回首頁由書庫的「合上書」負責 */
      if (a) a.style.display = 'none';
      win.parent.postMessage({ library: 'page', href: win.location.href, title: doc.title }, '*');
      return;
    }
    if (!a) return;
    win.addEventListener('scroll', function () {
      if (t) return;
      t = win.requestAnimationFrame(function () {
        t = 0; var y = win.scrollY;
        if (y < 80) a.classList.remove('is-away'); else if (Math.abs(y - y0) > 8) a.classList.toggle('is-away', y > y0);
        if (Math.abs(y - y0) > 8) y0 = y;
      });
    }, { passive: true });
  }
  function ready() { legible(); heads(); home(); PK.reveal(); more(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', ready); else ready();
})(window);

/* ── 說明：核心功能（每頁都有，不用點名） ─────────────
 * @component tick 動畫迴圈
 * @group 畫面
 * @since 2026-09-01
 * @core
 * @desc 全頁共用一個 requestAnimationFrame。分頁隱藏自動停，切回來不會暴衝。
 * @use PK.tick((dt, t) => {…})；PK.untick(fn)
 * @count PK\.tick\(
 *
 * @component color 主題色
 * @group 畫面
 * @since 2026-12-25
 * @core
 * @desc 畫布和 SVG 裡要用的顏色，從頁面主題拿，換色時不用改圖。
 * @use PK.color('accent')；PK.color('ink', .2)；PK.color('river') 讀頁面自訂的 --river；在 PK.stage 裡會自動用畫布所在 pk-theme 的顏色
 * @count PK\.color\(
 *
 * @component reveal 進場
 * @group 敘事
 * @since 2026-09-01
 * @core
 * @desc 有 class="rv" 的元素捲到才浮出來；減少動態時直接出現。
 * @use <p class="rv">…</p>
 * @count .rv
 *
 * @component gate 解鎖下一段
 * @group 敘事
 * @since 2026-12-25
 * @core
 * @desc 做完一件事，藏著的下一段才打開並捲過去。
 * @use <section id="turn" hidden>…</section>；PK.open('turn')
 * @count PK\.open\(
 *
 * @component seq 依序揭曉
 * @group 敘事
 * @since 2026-12-25
 * @core
 * @desc 一件接一件發生，中途可以跳過。減少動態時一次做完。
 * @use PK.seq([() => 翻第一張(), () => 翻第二張()], 400, 做完) → {skip(), stop()}
 * @count PK\.seq\(
 *
 * @component tween 補間
 * @group 畫面
 * @since 2026-12-26
 * @core
 * @desc 一段時間內把 k 從 0 送到 1，拿去算位置、角度、透明度。PK.replay 則是重播一個 CSS 動畫類名。減少動態時直接到底。
 * @use PK.tween(700, k => {…}, 做完) → stop()；PK.replay(el, 'shake')
 * @count PK\.(?:tween|replay)\(
 * @demo <div style="height:26px"><i id="d" style="display:block;width:26px;height:26px;border-radius:50%;background:var(--pk-accent)"></i></div><button class="pk-btn is-small" id="b" style="margin-top:12px">再滾一次</button>
 * @js var w=$('d').parentNode;function go(){PK.tween(900,function(k){$('d').style.transform='translateX('+k*(w.clientWidth-26)+'px)';});}go();$('b').onclick=go;
 *
 * @component once 看到才開始
 * @group 畫面
 * @since 2026-12-25
 * @core
 * @desc 元素第一次進到畫面時做一件事；PK.seen 則是進出都通知。
 * @use PK.once(el, () => {…})；PK.seen(el, 看得到 => {…})
 * @count PK\.(?:once|seen)\(
 *
 * @component roll 數字滾動
 * @group 資料
 * @since 2026-12-25
 * @core
 * @desc 數字從舊值滾到新值，連續呼叫會接著滾。
 * @use PK.roll(el, 10332, {ms:900})；直接改字之前先 PK.roll.stop(el)
 * @count PK\.roll\(
 * @demo <p class="pk-num" style="font-size:34px;margin:0;font-weight:800" id="n">0</p><button class="pk-btn is-small" id="b">再滾一次</button>
 * @js function r(){PK.roll($('n'),Math.round(Math.random()*20000));}r();$('b').onclick=r;
 *
 * @component type 打字機
 * @group 敘事
 * @since 2026-09-01
 * @core
 * @desc 一個字一個字打出來。
 * @use PK.type(el, '文字', 40, () => {…})
 * @count PK\.type\(
 * @demo <p id="t" style="margin:0;min-height:1.9em"></p>
 * @js PK.type($('t'),'您所謂的發現，是不可能的。',70);
 *
 * @component dash 畫線
 * @group 畫面
 * @since 2026-09-01
 * @core
 * @desc 讓 SVG 路徑從頭畫到尾，可重播。
 * @use PK.replayDash(path, 900)
 * @count PK\.replayDash\(
 *
 * @component store 存檔
 * @group 回饋
 * @since 2026-09-01
 * @core
 * @desc 存在瀏覽器裡的小資料，每頁用自己的前綴。瀏覽器不給存也不會壞。
 * @use const store = PK.store('xxx.'); store.set('best', 3); store.get('best', 0)
 * @count PK\.store\(
 *
 * @component announce 報讀
 * @group 回饋
 * @since 2026-09-01
 * @core
 * @desc 畫面變了，唸給螢幕閱讀器聽。
 * @use PK.announce('第三滴落下了')
 * @count PK\.announce\(
 *
 * @component random 固定亂數
 * @group 資料
 * @since 2026-12-25
 * @core
 * @desc 給種子就會得到同一串亂數，圖每次打開都一樣；另有常態分布和洗牌。
 * @use var r = PK.rng(62); r()；種子也可以是字串 PK.rng('2026-12-25')；PK.gauss(r)；PK.shuffle(arr, r)；PK.hash('字') → 0..1
 * @count PK\.(?:rng|gauss|shuffle|hash32|hash)\(
 *
 * @component more 接著看
 * @group 敘事
 * @since 2026-12-25
 * @core
 * @desc 每頁最後自動出現的四本封面。不用寫任何東西；不要的頁面在 <html> 加 data-more="off"。
 * @use （自動）
 * @count .pk-foot
 */
