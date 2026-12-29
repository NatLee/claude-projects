/* 魔法書庫：首頁書牆的 3D 版。書目來自 data.js、封面顏色來自 covers.js，新作掛上去就會自己上架。
 * 八角形的房間：七面書牆＝七種玩法，第八面是窗。每面牆讀過一本就點亮一盞燈，七盞全亮，圓頂會打開。 */
'use strict';
(function () {
  const $ = PK.$, el = PK.el, ALL = PROJECTS, RM = () => PK.reduced();
  const fail = why => { $('offP').textContent = why; $('off').hidden = false; };
  if (!window.THREE) return fail('3D 引擎要連網才載得到。');
  const T = THREE, V3 = T.Vector3, TAU = Math.PI * 2;
  let R;
  try { R = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { return fail('這個瀏覽器沒有開啟 3D 繪圖。'); }

  const WINGS = [['史', '讀一段往事', 5], ['懂', '弄懂一件事', 6], ['玩', '玩一下', 7], ['試', '拿自己試', 0], ['畫', '動手畫', 1], ['聽', '戴耳機聽', 2], ['用', '用得到的', 3]];
  const look = p => COVERS[p.dir] || ['#e9e4da', '#1d1c1a', '#b8402c', '', 'corner', '懂'];
  const href = p => p.dir.split('/').map(encodeURIComponent).join('/') + '/index.html';
  const store = PK.store('library.'), read = new Set(store.get('read', [])), byDir = new Map(ALL.map(p => [p.dir, p]));
  const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
  const rnd = PK.rng('魔法書庫'), A = 8, SIDE = 2 * A * Math.tan(Math.PI / 8), W = SIDE - .62, EYE = 1.65;

  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.22;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .05, 120);
  scene.background = new T.Color('#071318'); scene.fog = new T.Fog('#0a1a20', 14, 40);
  cam.rotation.order = 'YXZ'; scene.add(cam);

  /* ── 小工具 ── */
  const canvas = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const mat = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .8, metalness: 0 }, o));
  const box = (w, h, d, m, x, y, z, g) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const SANS = '"Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif', SERIF = '"Noto Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU",serif', EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const face = s => (s === '' || s === 'print' || s === 'scroll' ? '700 {}px ' + SERIF : '900 {}px ' + SANS);
  const font = (s, px) => face(s).replace('{}', px);
  const glowT = canvas(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
  const glow = (c, s, o) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glowT, color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, fog: false })); m.scale.setScalar(s); return m; };

  /* ── 材料 ── */
  const wood = canvas(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(40,20,5,${.03 + rnd() * .1})`; g.lineWidth = 1 + rnd() * 3; const x = rnd() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + rnd() * 14 - 7, h * .3, x + rnd() * 14 - 7, h * .7, x, h); g.stroke(); } }, true);
  const M = { shelf: mat('#2f6a62', { map: wood, roughness: .62 }), back: mat('#12302f'), dark: mat('#1d4744', { map: wood }), brass: mat('#d9a441', { metalness: .75, roughness: .32 }), wall: mat('#1b3a44'), cream: mat('#efe1c2') };

  /* ── 地板與地毯 ── */
  const floorT = canvas(1024, 1024, (g, w) => {
    for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const l = 34 + rnd() * 9; g.fillStyle = `hsl(${24 + rnd() * 6} 38% ${l * .62}%)`; g.fillRect((x + (y % 2) / 2) * 128, y * 64, 128, 64); g.strokeStyle = 'rgba(12,5,0,.65)'; g.lineWidth = 2; g.strokeRect((x + (y % 2) / 2) * 128, y * 64, 128, 64); }
  }, true); floorT.repeat.set(3, 3);
  const floor = new T.Mesh(new T.CircleGeometry(A / Math.cos(Math.PI / 8) + .2, 8, Math.PI / 8), mat('#ffffff', { map: floorT, roughness: .55 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const rug = new T.Mesh(new T.CircleGeometry(3.7, 64), mat('#fff', { roughness: 1, map: canvas(1024, 1024, (g, w) => {
    g.translate(w / 2, w / 2); const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
    ring(512, '#e0b45c'); ring(494, '#7c1f2b'); ring(420, '#e0b45c'); ring(412, '#16343d'); ring(250, '#e0b45c'); ring(243, '#7c1f2b');
    for (let i = 0; i < 28; i++) { g.save(); g.rotate(i / 28 * TAU); g.fillStyle = '#f1dba4'; g.beginPath(); g.moveTo(0, -484); g.lineTo(15, -457); g.lineTo(0, -430); g.lineTo(-15, -457); g.fill(); g.restore(); }
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 262 + rnd() * 138, s = 2 + rnd() * 6; g.fillStyle = '#f6e3b0'; g.beginPath(); for (let k = 0; k < 8; k++) { const q = k % 2 ? s * .38 : s * 1.6, b = k / 8 * TAU; g.lineTo(Math.cos(a) * r + Math.cos(b) * q, Math.sin(a) * r + Math.sin(b) * q); } g.fill(); }
    g.fillStyle = '#e8c06a'; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU); g.beginPath(); g.moveTo(0, -225); g.lineTo(26, -90); g.lineTo(0, -60); g.lineTo(-26, -90); g.fill(); g.restore(); }
  }) })); rug.rotation.x = -Math.PI / 2; rug.position.y = .012; scene.add(rug);

  /* ── 燈光 ── */
  scene.add(new T.HemisphereLight('#a9c9d8', '#7a4f2a', 1.7));
  const moon = new T.DirectionalLight('#a8c8ff', .55); moon.position.set(0, 9, 12); scene.add(moon);
  const heart = new T.PointLight('#ffc27a', 85, 20, 1.6); heart.position.set(0, 4.6, 0); scene.add(heart);

  /* ── 書脊：全部畫在大圖上，一張最多 360 本 ── */
  const PER = 360, CW = phone ? 84 : 126, CH = phone ? 226 : 340, COLS = 32;
  function spine(g, p, x, y) {
    const [bg, ink, ac, skin] = look(p), w = CW, h = CH, u = w / 100;
    g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = ac; g.fillRect(x, y + h * .045, w, h * .022); g.fillRect(x, y + h * .79, w, h * .022);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `${w * .5}px ${EMOJI}`; g.fillText(p.emoji, x + w / 2, y + h * .9);
    const tk = p.title.match(/[A-Za-z0-9.+\-–—…]+|[^\s]/g) || [], len = k => (k.length > 1 ? k.length * .56 : /[，。、：；！？「」『』（）]/.test(k) ? .62 : 1), tot = tk.reduce((s, k) => s + len(k), 0), H = h * .68, two = tot > 9.6;
    let px = Math.min(w * (two ? .4 : .62), H / (two ? tot / 2 + 1 : tot) * .96), cx = x + w / 2 + (two ? w * .24 : 0), cy = y + h * .095, used = 0; g.font = font(skin, px);
    tk.forEach(k => {
      const l = len(k) * px; if (two && used + l > H && cx > x + w / 2) { cx = x + w / 2 - w * .24; used = 0; }
      g.save(); g.translate(cx, cy + used + l / 2);
      if (k.length > 1 || /[「」『』（）—…]/.test(k)) { g.rotate(Math.PI / 2); g.fillText(k, 0, 0); } else if (/[，。、]/.test(k)) g.fillText(k, px * .3, -px * .28); else g.fillText(k, 0, 0);
      g.restore(); used += l;
    });
    const s = g.createLinearGradient(x, 0, x + w, 0); s.addColorStop(0, 'rgba(0,0,0,.3)'); s.addColorStop(.2, 'rgba(255,255,255,.1)'); s.addColorStop(.75, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = s; g.fillRect(x, y, w, h);
  }
  function bookMesh(list) {
    const rows = Math.ceil(list.length / COLS), tex = canvas(COLS * CW, rows * CH, g => list.forEach((b, i) => spine(g, b.p, (i % COLS) * CW, Math.floor(i / COLS) * CH)));
    const geo = new T.BoxGeometry(1, 1, 1), part = new Float32Array(24), rect = new Float32Array(list.length * 4), id = new Float32Array(list.length);
    for (let i = 0; i < 24; i++) part[i] = i >= 16 && i < 20 ? 1 : i >= 8 && i < 16 ? 2 : 0;      /* 前＝書脊、上下＝書頁 */
    list.forEach((b, i) => { rect.set([(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / rows, 1 / COLS, 1 / rows], i * 4); id[i] = i; });
    geo.setAttribute('aPart', new T.BufferAttribute(part, 1)); geo.setAttribute('aRect', new T.InstancedBufferAttribute(rect, 4)); geo.setAttribute('aId', new T.InstancedBufferAttribute(id, 1));
    const m = mat('#fff', { roughness: .7 }), my = { value: -1 };
    m.onBeforeCompile = s => {
      s.uniforms.uA = { value: tex }; s.uniforms.uHot = my;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart,aId; attribute vec4 aRect; uniform float uHot; varying vec2 vR; varying float vP,vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=aRect.xy+uv*aRect.zw; vP=aPart; vH=abs(aId-uHot)<.5?1.:0.;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uA; varying vec2 vR; varying float vP,vH;').replace('#include <color_fragment>', '#include <color_fragment>\nif(vP>1.5) diffuseColor.rgb=vec3(.8,.72,.56); else if(vP>.5) diffuseColor.rgb=texture2D(uA,vR).rgb;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*(.03+vH*.5);');
    };
    const im = new T.InstancedMesh(geo, m, list.length); im.userData.hot = my; im.userData.list = list;
    list.forEach((b, i) => { b.im = im; b.i = i; im.setColorAt(i, new T.Color(look(b.p)[0])); }); scene.add(im); return im;
  }

  /* ── 七面書牆 ── */
  const ROW0 = .34, PITCH = .74, ROWS = 5, TOP = ROW0 + ROWS * PITCH, DEEP = .5, UP = 4.75, UPN = 6, CEIL = UP + UPN * PITCH + .3;
  const books = [], wings = [], dummies = [], q0 = new T.Quaternion(), O3 = new T.Object3D();
  const HUE = ['#5b2a22', '#23433f', '#40331f', '#2a3350', '#4a2438', '#5a4a2c', '#1f3a4a', '#54341c'];
  function dummyRow(g, y, x0, x1, dim) {
    for (let x = x0; x < x1 - .1;) {
      if (rnd() < .06) { x += .12 + rnd() * .3; continue; }
      const t = .08 + rnd() * .11, h = .42 + rnd() * .2; if (x + t > x1) break;
      O3.position.set(x + t / 2, y + h / 2, DEEP * .56); O3.rotation.set(0, 0, rnd() < .05 ? .13 : 0); O3.scale.set(t * .94, h, .32 + rnd() * .06); O3.updateMatrix();
      dummies.push([O3.matrix.clone().premultiply(g.matrixWorld), new T.Color(HUE[Math.floor(rnd() * HUE.length)]).multiplyScalar(dim * (.8 + rnd() * .5))]); x += t;
    }
  }
  function sign(text, n) {
    return canvas(1024, 112, (g, w, h) => { g.fillStyle = '#132c2d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a441'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#ffdf9c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 66px ' + SERIF; g.fillText(text, w / 2, h / 2 + 3); g.font = '700 34px ' + SANS; g.fillStyle = '#d9b978'; g.textAlign = 'right'; g.fillText(n + ' 本', w - 36, h / 2 + 3); });
  }
  const order = [2, 1, 3, 0, 4];
  WINGS.forEach(([key, name, k], wi) => {
    const th = k * Math.PI / 4, g = new T.Group(); g.position.set(A * Math.sin(th), 0, -A * Math.cos(th)); g.rotation.y = -th; scene.add(g); g.updateMatrixWorld(true);
    const list = ALL.filter(p => (look(p)[5] || '懂') === key), used = PK.clamp(Math.ceil(list.length / 27), 1, ROWS), share = Math.ceil(list.length / used);
    box(W, CEIL, .06, M.back, 0, CEIL / 2, .03, g);
    [-1, 1].forEach(s => box(.14, CEIL, DEEP + .1, M.shelf, s * W / 2, CEIL / 2, DEEP / 2, g)); [-1 / 3, 1 / 3].forEach(s => box(.07, UPN * PITCH, DEEP, M.shelf, s * W, UP + UPN * PITCH / 2, DEEP / 2, g));
    box(W, ROW0 - .04, DEEP + .12, M.shelf, 0, (ROW0 - .04) / 2, DEEP / 2 + .02, g); box(W, .03, .02, M.brass, 0, ROW0 - .06, DEEP + .09, g);
    for (let r = 0; r <= ROWS; r++) { box(W, .05, DEEP, M.shelf, 0, ROW0 + r * PITCH - .025, DEEP / 2, g); box(W, .014, .012, M.brass, 0, ROW0 + r * PITCH - .025, DEEP + .004, g); }
    for (let r = 0; r <= UPN; r++) box(W, .05, DEEP, M.shelf, 0, UP + r * PITCH - .025, DEEP / 2, g);
    /* 真的能讀的書：從視線高度那排開始放 */
    for (let r = 0; r < ROWS; r++) {
      const y = ROW0 + order[r] * PITCH, x0 = -W / 2 + .12, x1 = W / 2 - .12;
      if (r >= used) { dummyRow(g, y, x0, x1, .75); continue; }
      const L = list.slice(r * share, (r + 1) * share), th0 = Math.min(.225, (x1 - x0) / Math.max(L.length, 1)), sz = L.map(p => th0 * (.86 + PK.hash(p.dir) * .13)), sum = sz.reduce((a, b) => a + b, 0);
      let x = -sum / 2; dummyRow(g, y, x0, x - .12, .75); 
      L.forEach((p, i) => { const h = .54 + PK.hash(p.title) * .1; books.push({ p, wi, w: sz[i], h, d: .4, home: new T.Matrix4().compose(new V3(x + sz[i] / 2, y + h / 2, .1 + .2), q0, new V3(sz[i] * .96, h, .4)).premultiply(g.matrixWorld), out: new V3(-Math.sin(th), 0, Math.cos(th)), pos: new V3(x + sz[i] / 2, y + h / 2, .3).applyMatrix4(g.matrixWorld), th }); x += sz[i]; });
      dummyRow(g, y, x + .12, x1, .75);
    }
    for (let r = 0; r < UPN; r++) dummyRow(g, UP + r * PITCH, -W / 2 + .1, W / 2 - .1, .9 - r * .07);
    /* 迴廊、招牌、燈 */
    box(SIDE + .5, .16, 1.15, M.dark, 0, UP - .42, .55, g);
    const sg = new T.Mesh(new T.PlaneGeometry(4.1, .448), new T.MeshBasicMaterial({ map: sign(name, list.length), toneMapped: false })); sg.position.set(0, UP - .4, 1.2); sg.userData.wing = wi; g.add(sg); box(SIDE - .3, .44, .05, M.shelf, 0, UP - .4, 1.15, g);
    box(SIDE - .3, .045, .045, M.brass, 0, UP + .55, 1.1, g); for (let i = 0; i <= 16; i++) box(.022, .85, .022, M.brass, (i / 16 - .5) * (SIDE - .4), UP + .13, 1.1, g);
    const cage = new T.Group(); cage.position.set(0, UP - .98, 1.3); g.add(cage);
    const bulbM = new T.MeshBasicMaterial({ color: '#1a1a17' }), bulb = new T.Mesh(new T.OctahedronGeometry(.15), bulbM), hang = box(.018, .3, .018, M.brass, 0, .27, 0, cage); cage.add(bulb); hang.name = 'h';
    const r1 = new T.Mesh(new T.TorusGeometry(.2, .013, 6, 28), M.brass), r2 = r1.clone(); r2.rotation.y = Math.PI / 2; cage.add(r1, r2);
    const halo = glow('#ffb95a', 2.3, 0); cage.add(halo); const li = new T.PointLight('#ffbe70', 0, 7.5, 1.6); li.position.set(0, 2.75, 2.5); g.add(li);
    wings.push({ key, name, k, th, list, g, bulbM, halo, li, v: 0, to: 0 });
  });
  const dm = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), mat('#fff', { roughness: .85 }), dummies.length); dummies.forEach(([m, c], i) => { dm.setMatrixAt(i, m); dm.setColorAt(i, c); }); scene.add(dm);
  const meshes = []; for (let i = 0; i < books.length; i += PER) meshes.push(bookMesh(books.slice(i, i + PER)));
  const bookOf = new Map(books.map(b => [b.p.dir, b])), Z = new T.Matrix4().makeScale(0, 0, 0), mt = new T.Matrix4();
  /* 讀過的書夾一條紅絲帶 */
  const ribbon = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshStandardMaterial({ color: '#e8372c', emissive: '#a01810', emissiveIntensity: .6 }), books.length); ribbon.frustumCulled = false; scene.add(ribbon);
  function place(b, state) {                                     /* state：home／hot／gone */
    b.st = state; b.im.setMatrixAt(b.i, state === 'gone' ? Z : state === 'hot' ? mt.copy(b.home).premultiply(new T.Matrix4().makeTranslation(b.out.x * .13, 0, b.out.z * .13)) : b.home); b.im.instanceMatrix.needsUpdate = true;
    const k = books.indexOf(b);
    if (!read.has(b.p.dir) || state === 'gone') ribbon.setMatrixAt(k, Z); else { O3.rotation.set(0, -b.th, 0); O3.position.copy(b.pos).addScaledVector(b.out, .215 + (state === 'hot' ? .13 : 0)); O3.position.y -= b.h / 2 - .03; O3.scale.set(.028, .13, .012); O3.updateMatrix(); ribbon.setMatrixAt(k, O3.matrix); }
    ribbon.instanceMatrix.needsUpdate = true;
  }
  books.forEach(b => place(b, 'home')); meshes.forEach(m => m.computeBoundingSphere());

  /* ── 窗牆、柱子 ── */
  const win = new T.Group(); win.position.set(0, 0, A); win.rotation.y = Math.PI; scene.add(win);
  box(SIDE + .3, CEIL, .1, M.wall, 0, CEIL / 2, 0, win);
  const night = canvas(768, 1280, (g, w, h) => {
    const arch = i => { g.beginPath(); g.moveTo(i, h - i); g.lineTo(i, w / 2); g.arc(w / 2, w / 2, w / 2 - i, Math.PI, 0); g.lineTo(w - i, h - i); g.closePath(); };
    g.fillStyle = '#c8963c'; arch(0); g.fill(); g.save(); arch(26); g.clip(); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0f2350'); s.addColorStop(.55, '#3b6a9c'); s.addColorStop(1, '#a9c4c9'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(255,250,225,${.3 + rnd() * .7})`; g.fillRect(rnd() * w, rnd() * h * .6, 1 + rnd() * 3, 1 + rnd() * 3); }
    const mg = g.createRadialGradient(500, 330, 60, 500, 330, 300); mg.addColorStop(0, 'rgba(255,245,210,.75)'); mg.addColorStop(1, 'rgba(255,245,210,0)'); g.fillStyle = mg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(500, 330, 82, 0, TAU); g.fill(); g.fillStyle = 'rgba(190,180,140,.35)'; [[470, 310, 20], [525, 350, 14], [510, 290, 10]].forEach(a => { g.beginPath(); g.arc(...a, 0, TAU); g.fill(); });
    [['#51789a', .74, 60], ['#2c506c', .82, 44], ['#14303f', .9, 30]].forEach(([c, y, a], n) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y - Math.sin(x / (88 - n * 14) + n * 2) * a - Math.sin(x / 31 + n) * a * .24); g.lineTo(w, h); g.fill(); });
    g.strokeStyle = '#c8963c'; g.lineWidth = 15; [w / 3, w * 2 / 3].forEach(x => { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }); [.33, .55, .77].forEach(y => { g.beginPath(); g.moveTo(0, h * y); g.lineTo(w, h * y); g.stroke(); }); g.restore();
  });
  const pane = new T.Mesh(new T.PlaneGeometry(4.2, 7), new T.MeshBasicMaterial({ map: night, transparent: true, fog: false })); pane.position.set(0, 4.6, .08); win.add(pane);
  box(4.8, .12, .8, M.shelf, 0, .95, .42, win); box(4.6, .9, .6, M.dark, 0, .45, .34, win); const wg = glow('#8fb8ff', 9, .2); wg.position.set(-.6, 5.4, .5); win.add(wg);
  const beam = new T.Mesh(new T.PlaneGeometry(3.6, 7.6), new T.MeshBasicMaterial({ color: '#9fc2ff', transparent: true, opacity: .1, depthWrite: false, blending: T.AdditiveBlending, map: glowT })); beam.rotation.x = -Math.PI / 2; beam.position.set(0, .03, 3.7); scene.add(beam);
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4, r = A / Math.cos(Math.PI / 8) - .12, c = new T.Mesh(new T.CylinderGeometry(.2, .24, CEIL, 14), M.dark); c.position.set(Math.sin(a) * r, CEIL / 2, Math.cos(a) * r); scene.add(c); [.3, UP - .62, CEIL - .3].forEach(y => { const b = new T.Mesh(new T.CylinderGeometry(.28, .28, .1, 14), M.brass); b.position.set(c.position.x, y, c.position.z); scene.add(b); }); }

  /* ── 圓頂：八片，會打開 ── */
  const DR = A / Math.cos(Math.PI / 8) + .1, petals = [], domeT = canvas(256, 512, (g, w, h) => { g.fillStyle = '#17395a'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a441'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(0, h); g.moveTo(w / 2, 0); g.lineTo(w, h); g.stroke(); for (let i = 0; i < 40; i++) { const y = rnd() * h, x = w / 2 + (rnd() - .5) * w * .8 * y / h; g.fillStyle = '#f0d592'; g.beginPath(); g.arc(x, y, 1 + rnd() * 3, 0, TAU); g.fill(); } });
  for (let i = 0; i < 8; i++) {
    const geo = new T.BufferGeometry(), half = SIDE / 2 + .1; geo.setAttribute('position', new T.Float32BufferAttribute([-half, 0, 0, half, 0, 0, 0, 3.4, A + .08], 3)); geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); geo.setIndex([0, 1, 2, 0, 2, 1]); geo.computeVertexNormals();
    const p = new T.Mesh(geo, new T.MeshStandardMaterial({ map: domeT, emissive: '#17395a', emissiveIntensity: .5, side: T.DoubleSide })), h = new T.Group(), a = i * Math.PI / 4; h.position.set(A * Math.sin(a), CEIL, -A * Math.cos(a)); h.rotation.y = -a; h.add(p); scene.add(h); petals.push(p);
  }
  const starN = 900, sp = new Float32Array(starN * 3); for (let i = 0; i < starN; i++) { const a = rnd() * TAU, e = .25 + rnd() * 1.3, r = 60; sp.set([Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r], i * 3); }
  const pts = (arr, c, s, o, att) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(arr, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: c, size: s, map: glowT, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending, fog: false, sizeAttenuation: att !== false })); p.frustumCulled = false; scene.add(p); return p; };
  const stars = pts(sp, '#fff4d6', 1.15, 1); stars.visible = false;

  /* ── 浮著的蠟燭、書、塵埃 ── */
  const NC = 26, cand = new T.InstancedMesh(new T.CylinderGeometry(.045, .05, .34, 8), mat('#f3e6c8', { emissive: '#7a4a18', emissiveIntensity: .7 }), NC), cs = [], fl = new Float32Array(NC * 3); scene.add(cand);
  for (let i = 0; i < NC; i++) { const a = i / NC * TAU * 2.4, r = 1.7 + rnd() * 3.7; cs.push([Math.cos(a) * r, 5 + rnd() * 3.2, Math.sin(a) * r, rnd() * 9]); }
  const flame = pts(fl, '#ffb84d', .62, .95), dust = new Float32Array(420); for (let i = 0; i < 140; i++) dust.set([(rnd() - .5) * 13, .3 + rnd() * 7, (rnd() - .5) * 13], i * 3); const motes = pts(dust, '#ffdc9a', .055, .7);

  /* ── 封面：拿下來才畫 ── */
  function coverTex(p) {
    const [bg, ink, ac, skin, lk] = look(p);
    return canvas(768, 1056, (g, w, h) => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = ac; let ex = w / 2, ey = h * .34, es = 330, ty = h * .86, al = 'left', tx = 78, tw = w - 150, col = ink;
      if (lk === 'center') { g.beginPath(); g.arc(w / 2, h * .34, 230, 0, TAU); g.fill(); al = 'center'; tx = w / 2; } else if (lk === 'full') g.fillRect(0, 0, w, h * .54), ey = h * .28; else if (lk === 'mast') { g.fillRect(0, h * .46, w, h); ey = h * .72; ex = w * .62; ty = h * .4; } else if (lk === 'corner') { g.beginPath(); g.arc(w * .8, h * .22, 270, 0, TAU); g.fill(); ex = w * .72; ey = h * .27; } else if (lk === 'tate') { g.beginPath(); g.ellipse(w * .3, h, w * .9, h * .26, 0, 0, TAU); g.fill(); ex = w * .34; ey = h * .8; } else { g.fillRect(0, 0, w * .26, h); ex = w * .36; ey = h * .27; tx = w * .33; tw = w * .61; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; g.font = `${es}px ${EMOJI}`; g.fillText(p.emoji, ex, ey); g.fillStyle = col;
      const n = [...p.title].length;
      if (lk === 'tate') { const px = Math.min(104, h * .62 / Math.min(n, 9)); g.font = font(skin, px); [...p.title].forEach((c, i) => g.fillText(c, w - 120 - Math.floor(i / 9) * px * 1.35, 110 + (i % 9) * px * 1.12)); } else {
        const px = n <= 5 ? 118 : n <= 9 ? 98 : n <= 14 ? 82 : 66, L = ['']; g.font = font(skin, px); (p.title.match(/[A-Za-z0-9.+\-]+|\s|[^\s]/g) || []).forEach(k => { const t = L[L.length - 1]; if (g.measureText(t + k).width > tw && !/^[，。、！？：」』）]/.test(k)) L.push(k.trim()); else L[L.length - 1] = t + k; });
        g.textAlign = al; L.forEach((t, i) => g.fillText(t, tx, ty + (i - L.length + 1) * px * 1.26)); }
      const s = g.createLinearGradient(0, 0, 60, 0); s.addColorStop(0, 'rgba(0,0,0,.32)'); s.addColorStop(.55, 'rgba(0,0,0,.05)'); s.addColorStop(.7, 'rgba(0,0,0,.2)'); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.fillRect(0, 0, 60, h);
    });
  }
  const paperT = canvas(512, 704, (g, w, h) => { g.fillStyle = '#f7eeda'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(70,50,25,.3)'; for (let i = 0; i < 20; i++) g.fillRect(56, 86 + i * 27, (i % 6 === 5 ? .4 : .72 + rnd() * .06) * w, 7); });
  function makeBook() {                                          /* 原點在書背中線，正面朝 +Z，寬 .92 高 1.26 厚 .14 */
    const g = new T.Group(), bw = .92, bh = 1.26, bd = .13, cM = new T.MeshStandardMaterial({ roughness: .6 }), eM = new T.MeshStandardMaterial({ roughness: .7 }), pM = new T.MeshStandardMaterial({ map: paperT, roughness: 1, emissive: '#ffe9bd', emissiveIntensity: .12 }), in_ = new T.Group();
    const back = box(bw, bh, .018, eM, bw / 2, 0, -bd / 2, g); back.name = 'b'; box(.02, bh, bd + .018, eM, 0, 0, 0, g); const pg = new T.Mesh(new T.BoxGeometry(bw - .05, bh - .06, bd - .02), [M.cream, M.cream, M.cream, M.cream, pM, M.cream]); pg.position.set(bw / 2 - .012, 0, 0); g.add(pg);
    in_.position.set(0, 0, bd / 2); const front = new T.Mesh(new T.BoxGeometry(bw, bh, .018), [eM, eM, eM, eM, cM, pM]); front.position.x = bw / 2; in_.add(front); g.add(in_); g.userData = { cM, eM, hinge: in_, bw };
    const inner = new T.Group(); g.position.x = -bw / 2; inner.add(g); inner.userData = { cM, eM, hinge: in_, g, set(p) { if (cM.map) cM.map.dispose(); cM.map = coverTex(p); cM.needsUpdate = true; eM.color.set(look(p)[0]); this.p = p; }, open(k) { in_.rotation.y = -k * 2.9; g.position.x = -bw / 2 + k * bw / 2; } };
    inner.visible = false; scene.add(inner); return inner;
  }
  const held = makeBook(), runaway = makeBook(), feature = makeBook(); runaway.scale.setScalar(.46); feature.scale.setScalar(.62);
  const hl = new T.PointLight('#fff0d0', 0, 4, 1.4); cam.add(hl); hl.position.set(-.3, .5, .1);

  /* ── 中央：最新的一本 ── */
  const ped = new T.Group(); scene.add(ped); [[.62, .72, .14, .07, M.dark], [.2, .34, .78, .5, M.shelf], [.56, .3, .12, .94, M.dark], [.58, .58, .03, 1.02, M.brass]].forEach(([a, b, h, y, m]) => { const c = new T.Mesh(new T.CylinderGeometry(a, b, h, 24), m); c.position.y = y; ped.add(c); });
  feature.userData.set(ALL[0]); feature.visible = true; const fg = glow('#ffcf7d', 2.6, .5); fg.position.set(0, 1.55, 0); scene.add(fg);

  /* ── 鏡頭：拖曳看、點地板走、按鈕到書牆 ── */
  const S = { x: 0, z: 5.6, yaw: 0, pitch: .06, go: null, vx: 0, vz: 0 }, keys = new Set();
  function keep() { const lim = A - 1.75; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = S.x * Math.sin(a) - S.z * Math.cos(a) - lim; if (d > 0) { S.x -= Math.sin(a) * d; S.z += Math.cos(a) * d; } } const r = Math.hypot(S.x, S.z); if (r < 1.35) { if (r < .01) S.z = 1.35; else { S.x *= 1.35 / r; S.z *= 1.35 / r; } } }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function go(x, z, yaw, pitch, then) {
    const s = { x: S.x, z: S.z, yaw: S.yaw, pitch: S.pitch }, dy = yaw == null ? 0 : wrap(yaw - S.yaw), dist = Math.hypot(x - s.x, z - s.z), t = PK.clamp(((s.x - 0) * (s.x - x) + s.z * (s.z - z)) / (dist * dist || 1), 0, 1), near = Math.hypot(s.x + (x - s.x) * t, s.z + (z - s.z) * t), side = near < 1.8 ? 1.9 - near : 0, nx = -(z - s.z) / (dist || 1), nz = (x - s.x) / (dist || 1);
    S.go = { k: 0, ms: RM() ? 1 : PK.clamp(500 + dist * 170 + Math.abs(dy) * 180, 500, 1900), f(k) { const e = k * k * (3 - 2 * k), b = Math.sin(e * Math.PI) * side; S.x = s.x + (x - s.x) * e + nx * b; S.z = s.z + (z - s.z) * e + nz * b; if (yaw != null) { S.yaw = s.yaw + dy * e; S.pitch = s.pitch + ((pitch || 0) - s.pitch) * e; } }, then };
  }
  let here = -1;
  function toWing(i, b) {
    const w = wings[i], d = innerWidth < innerHeight ? 3.15 : 4.05, r = A - d, off = b ? PK.clamp((b.pos.x - w.g.position.x) * Math.cos(w.th) + (b.pos.z - w.g.position.z) * Math.sin(w.th), -1.9, 1.9) : 0;
    here = i; marks(); go(Math.sin(w.th) * r + Math.cos(w.th) * off, -Math.cos(w.th) * r + Math.sin(w.th) * off, -w.th, b ? Math.atan2(b.pos.y - EYE, d) * .7 : .1);
  }

  /* ── 燈與提示 ── */
  const lit = i => wings[i].list.some(p => read.has(p.dir)), count = () => wings.filter((_, i) => lit(i)).length;
  const btn = wings.map((w, i) => { const b = el('button', { type: 'button', onclick: () => { if (held.visible) putBack(); toWing(i); } }, w.name); $('wings').append(b); return b; });
  function marks() { btn.forEach((b, i) => { b.classList.toggle('lit', lit(i)); b.setAttribute('aria-label', `${wings[i].name}，${wings[i].list.length} 本，燈${lit(i) ? '亮著' : '還沒亮'}`); if (i === here) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
  function hint(t, ms) { $('hint').textContent = t; $('hint').style.opacity = 1; clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => { $('hint').style.opacity = 0; }, ms); }
  let dome = 0, domeTo = 0;
  function lamps(first) { wings.forEach((w, i) => { w.to = lit(i) ? 1 : 0; if (first) w.v = w.to; }); domeTo = count() === 7 ? 1 : 0; if (first) dome = domeTo; marks(); }
  function markRead(p) {
    if (read.has(p.dir)) return; const n = count(); read.add(p.dir); store.set('read', [...read]); const b = bookOf.get(p.dir); if (b) place(b, b.st);
    markRead.news = count() > n ? wings[b.wi].name : markRead.news;
  }

  /* ── 拿書、翻開、放回 ── */
  let cur = null, anim = null;
  const from = new V3(), fromQ = new T.Quaternion(), want = new V3(), wantQ = new T.Quaternion(), tmpE = new T.Euler();
  function pick(b, src) {
    if (reading) return; if (held.visible && cur) { place(cur, 'home'); } else $('tip').classList.remove('on');
    hover(null); cur = b; place(b, 'gone'); const u = held.userData; u.set(b.p); u.open(0); held.visible = true;
    if (src) { held.position.copy(src.position); held.quaternion.copy(src.quaternion); held.scale.copy(src.scale); } else { held.position.copy(b.pos).addScaledVector(b.out, .3); held.quaternion.setFromEuler(tmpE.set(0, -b.th + Math.PI / 2, 0)); held.scale.setScalar(.5); }
    from.copy(held.position); fromQ.copy(held.quaternion); anim = { k: 0, ms: RM() ? 1 : 850, s0: held.scale.x, mode: 'in' };
    const w = wings[b.wi]; $('cM').textContent = `${+b.p.date.slice(5, 7)} 月 ${+b.p.date.slice(8)} 日，${w.name}` + (read.has(b.p.dir) ? '，讀過了' : ''); $('cT').textContent = b.p.title; $('cD').textContent = b.p.desc;
    document.body.classList.add('is-hold'); $('hint').style.opacity = 0; setTimeout(() => { if (cur === b) { $('card').classList.add('on'); $('cT').focus({ preventScroll: true }); } }, RM() ? 0 : 420);
  }
  function putBack() { if (!cur) return; $('card').classList.remove('on'); document.body.classList.remove('is-hold'); const b = cur; from.copy(held.position); fromQ.copy(held.quaternion); anim = { k: 0, ms: RM() ? 1 : 620, s0: held.scale.x, mode: 'out', b, o0: anim && anim.o || 0 }; cur = null; $('view').focus({ preventScroll: true }); }
  let reading = false, frame = null;
  function openBook() {
    if (!cur || reading) return; reading = true; $('card').classList.remove('on'); const p = cur.p, F = $('fade'); F.style.background = '#f7eeda'; from.copy(held.position); fromQ.copy(held.quaternion); anim = { k: 0, ms: RM() ? 1 : 1100, s0: held.scale.x, mode: 'open' };
    anim.then = () => {
      F.style.opacity = 1; frame = el('iframe', { name: 'library', title: p.title, src: href(p), allow: 'autoplay; fullscreen; clipboard-write' }); $('rT').textContent = p.title; $('rA').href = href(p); $('read').append(frame); $('read').hidden = false; markRead(p); $('shut').focus();
      frame.onload = () => { F.style.transition = 'opacity .35s'; F.style.opacity = 0; frame && frame.focus(); }; setTimeout(() => { F.style.opacity = 0; }, 2500);
    };
  }
  function shut() {
    if (!frame) return; frame.remove(); frame = null; $('read').hidden = true; $('fade').style.transition = ''; $('fade').style.opacity = 0; reading = false; held.userData.open(1); anim = { o: 1 }; putBack(); last = 0; lamps();
    if (domeTo && !store.get('dome', false)) { store.set('dome', true); go(0, 3, 0, 1.05); hint('七盞燈都亮了。抬頭看。', 9000); } else if (markRead.news) hint(`〈${markRead.news}〉的燈亮了，還差 ${7 - count()} 盞。`, 6000); markRead.news = '';
  }
  addEventListener('message', e => {
    if (!frame || e.source !== frame.contentWindow || !e.data || e.data.library !== 'page') return;
    const dir = [...byDir.keys()].find(d => decodeURIComponent(String(e.data.href)).includes('/' + d + '/')); if (!dir) return shut();   /* 在書裡點了別的書也算讀到；回首頁就是合上 */
    $('rT').textContent = byDir.get(dir).title; $('rA').href = href(byDir.get(dir)); markRead(byDir.get(dir));
  });
  $('open').onclick = openBook; $('back').onclick = putBack; $('shut').onclick = shut;

  /* ── 逃走的書 ── */
  let esc = null, nextEsc = 9;
  function escape() { const L = books.filter(b => !read.has(b.p.dir) && b.st === 'home' && b.p !== ALL[0]); if (!L.length) return; esc = L[Math.floor(Math.random() * L.length)]; place(esc, 'gone'); runaway.userData.set(esc.p); runaway.visible = true; runaway.position.copy(esc.pos); esc.t = Math.random() * 20; if (!held.visible && !reading) hint('有一本書自己飛走了。點牠，把牠抓回來。', 6500); }
  function fly(t, dt) {
    if (!esc) { nextEsc -= dt; if (nextEsc < 0 && !RM()) escape(); return; }
    esc.t += dt; const a = esc.t * .36, r = 3.6 + Math.sin(esc.t * .5) * .9; want.set(Math.cos(a) * r, 2.35 + Math.sin(esc.t * .9) * .55, Math.sin(a) * r); const d = want.clone().sub(runaway.position); runaway.position.addScaledVector(d, Math.min(1, dt * 1.7));
    runaway.rotation.set(-1.05 + Math.sin(esc.t * 9) * .08, -a - Math.PI, Math.sin(esc.t * 2) * .2, 'YXZ'); runaway.userData.hinge.rotation.y = -1.45 - Math.sin(esc.t * 9) * .75; runaway.userData.g.position.x = 0;
  }

  /* ── 點選 ── */
  const ray = new T.Raycaster(), nd = new T.Vector2(); let hov = null;
  function aim(e) {
    nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, cam); let best = null; const near = (h, v) => { if (h && (!best || h.distance < best.d)) best = Object.assign({ d: h.distance }, v); };
    if (runaway.visible) { const s = new T.Sphere(runaway.position, .52), h = ray.ray.intersectSphere(s, new V3()); if (h) return { esc: true }; }
    if (held.visible && ray.intersectObject(held, true)[0]) return { held: true };
    near(ray.intersectObject(feature, true)[0], { feat: true }); meshes.forEach(m => { const h = ray.intersectObject(m)[0]; near(h, h && { b: m.userData.list[h.instanceId] }); }); wings.forEach((w, i) => near(ray.intersectObject(w.g.children.find(c => c.userData.wing === i))[0], { wing: i })); near(ray.intersectObject(ped, true)[0], {}); const f = ray.intersectObject(floor)[0]; near(f, f && { floor: f.point }); return best || {};
  }
  function hover(b) { if (hov === b) return; if (hov && hov.st === 'hot') { place(hov, 'home'); hov.im.userData.hot.value = -1; } hov = b; if (b && b.st === 'home') { place(b, 'hot'); b.im.userData.hot.value = b.i; } }
  const view = $('view'), tip = $('tip'); let down = null;
  function show(e) { const h = reading ? {} : aim(e); hover(h.b || null); view.classList.toggle('is-hit', !!(h.b || h.esc || h.feat || h.held || h.wing != null)); const t = h.b ? h.b.p.title : h.feat ? '最新的一本：' + ALL[0].title : h.esc ? '抓住牠' : ''; tip.classList.toggle('on', !!t); if (t) { tip.textContent = t; tip.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 270)}px,${e.clientY + 18}px)`; } }
  view.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, x0: S.x, z0: S.z, id: e.pointerId, far: 0 }; view.setPointerCapture(e.pointerId); $('hits').replaceChildren(); });
  view.addEventListener('pointermove', e => {
    if (!down) { if (e.pointerType === 'mouse') show(e); return; } if (e.pointerId !== down.id) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(dx, dy)); if (down.far < 7) return;
    S.go = null; const k = (e.pointerType === 'mouse' ? .0036 : .0052); if (here >= 0 && cam.aspect < .9) {                                            /* 直式螢幕站在書牆前：左右滑是沿著牆平移 */
      const w = wings[here], c = Math.cos(w.th), n = Math.sin(w.th), at = (down.x0 - w.g.position.x) * c + (down.z0 - w.g.position.z) * n, to = PK.clamp(at - dx * .0072, -2.25, 2.25); S.x = down.x0 + (to - at) * c; S.z = down.z0 + (to - at) * n;
    } else S.yaw = down.yaw + dx * k;
    S.pitch = PK.clamp(down.pitch + dy * k, -1.1, 1.35); view.classList.add('is-look'); tip.classList.remove('on'); hover(null);
  });
  const up = e => { if (!down || e.pointerId !== down.id) return; const tap = down.far < 7 && e.type === 'pointerup'; down = null; view.classList.remove('is-look'); if (tap && !reading) tapAt(aim(e)); };
  view.addEventListener('pointerup', up); view.addEventListener('pointercancel', up); view.addEventListener('pointerleave', () => { tip.classList.remove('on'); hover(null); });
  function tapAt(h) {
    if (h.held) return openBook();
    if (h.esc) { const b = esc; esc = null; nextEsc = 45; runaway.visible = false; if (held.visible) { place(cur, 'home'); held.visible = false; } pick(b, runaway); return; }
    if (h.feat) return pick(bookOf.get(ALL[0].dir), feature); if (h.b) return pick(h.b); if (cur) return putBack(); if (h.wing != null) return toWing(h.wing);
    if (h.floor) { here = -1; marks(); const s = { x: S.x, z: S.z }; S.x = h.floor.x; S.z = h.floor.z; keep(); const x = S.x, z = S.z; S.x = s.x; S.z = s.z; go(x, z); $('hint').style.opacity = 0; }
  }
  const MOVE = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', a: 'l', A: 'l', d: 'r', D: 'r', ArrowLeft: 'L', ArrowRight: 'R' };
  view.addEventListener('keydown', e => { if (MOVE[e.key] && !e.ctrlKey && !e.metaKey) { keys.add(MOVE[e.key]); S.go = null; here = -1; $('hint').style.opacity = 0; e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(MOVE[e.key])); view.addEventListener('blur', () => keys.clear());
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (reading) shut(); else if (cur) putBack(); else { $('hits').replaceChildren(); $('q').value = ''; } } if (e.key === '/' && document.activeElement !== $('q') && !reading) { e.preventDefault(); $('q').focus(); } });

  /* ── 找書 ── */
  $('q').oninput = () => { const v = $('q').value.trim().toLowerCase(); $('hits').replaceChildren(...(v ? ALL.filter(p => (p.title + p.desc + p.emoji + p.date + p.category).toLowerCase().includes(v)).sort((a, b) => b.title.toLowerCase().includes(v) - a.title.toLowerCase().includes(v)).slice(0, 12).map(p => el('li', null, el('button', { type: 'button', onclick: () => { const b = bookOf.get(p.dir); $('hits').replaceChildren(); $('q').value = ''; if (cur) putBack(); toWing(b.wi, b); setTimeout(() => { if (esc === b) { esc = null; runaway.visible = false; nextEsc = 45; } if (!cur && !reading) pick(b); }, RM() ? 0 : (S.go ? S.go.ms : 0) + 120); } }, p.emoji + ' ' + p.title, el('small', null, wings[bookOf.get(p.dir).wi].name)))) : [])); if (v && !$('hits').children.length) $('hits').append(el('li', null, el('button', { type: 'button', disabled: true }, '架上沒有這本'))); };
  $('q').onkeydown = e => { if (e.key === 'Enter' && $('hits').firstElementChild) $('hits').querySelector('button').click(); };

  /* ── 每一幀 ── */
  let last = 0, slow = 0, dpr = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
  function size() { R.setPixelRatio(dpr); R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < .8 ? 74 : cam.aspect < 1.2 ? 66 : 58; cam.updateProjectionMatrix(); }
  addEventListener('resize', size); size(); lamps(true);
  const ease = k => 1 - Math.pow(1 - k, 3), wide = () => innerWidth > 760;
  function heldPose(open) {                                      /* 手上那本書相對鏡頭的位置 */
    const f = Math.tan(cam.fov * Math.PI / 360); want.set(wide() && !open ? -.52 * cam.aspect * f * 1.02 : 0, wide() || open ? -.02 : .3, -1.55); if (open) want.z = -1.0; want.applyMatrix4(cam.matrixWorld); wantQ.setFromEuler(tmpE.set(0, open ? 0 : .28, 0)).premultiply(cam.quaternion); return open ? 1 : wide() ? .82 : .62;
  }
  function tick(now) {
    requestAnimationFrame(tick); if (reading && frame) return; const t = now / 1000, dt = last ? Math.min(.05, t - last) : .016; if (last) slow = slow * .96 + (t - last) * .04; last = t;
    if (slow > .034 && dpr > .8 && t > 5) { dpr = Math.max(.8, dpr * .8); slow = .016; size(); }
    if (S.go) { const g = S.go; g.k = Math.min(1, g.k + dt * 1000 / g.ms); g.f(g.k); if (g.k >= 1 && S.go === g) { S.go = null; g.then && g.then(); } }
    const turn = (keys.has('L') ? 1 : 0) - (keys.has('R') ? 1 : 0), mf = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), mr = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); S.yaw += turn * dt * 1.7;
    const sn = Math.sin(S.yaw), cn = Math.cos(S.yaw), e = 1 - Math.exp(-dt * 9); S.vx += ((-sn * mf + cn * mr) * 3.1 - S.vx) * e; S.vz += ((-cn * mf - sn * mr) * 3.1 - S.vz) * e; if (!S.go) { S.x += S.vx * dt; S.z += S.vz * dt; keep(); }
    cam.position.set(S.x, EYE + (RM() ? 0 : Math.sin(t * 7) * .012 * Math.min(1, Math.hypot(S.vx, S.vz))), S.z); cam.rotation.set(S.pitch, S.yaw, 0); cam.updateMatrixWorld();
    const still = RM() ? 0 : t;
    for (let i = 0; i < NC; i++) { const c = cs[i], y = c[1] + Math.sin(still * .7 + c[3]) * .13; O3.position.set(c[0], y, c[2]); O3.rotation.set(0, 0, 0); O3.scale.setScalar(1); O3.updateMatrix(); cand.setMatrixAt(i, O3.matrix); fl[i * 3] = c[0]; fl[i * 3 + 1] = y + .25; fl[i * 3 + 2] = c[2]; } cand.instanceMatrix.needsUpdate = true; flame.geometry.attributes.position.needsUpdate = true; flame.material.size = .6 + Math.sin(still * 11) * .03;
    motes.rotation.y = still * .012; feature.visible = !(cur && cur.p === ALL[0]); feature.position.set(0, 1.62 + Math.sin(still * 1.1) * .05, 0); feature.rotation.y = Math.atan2(cam.position.x, cam.position.z) + Math.sin(still * .5) * .22; heart.intensity = 85 + Math.sin(still * 8) * 1.2;
    wings.forEach(w => { w.v += (w.to - w.v) * Math.min(1, dt * 1.6); w.bulbM.color.setRGB(.1 + w.v * 3.4, .1 + w.v * 2.2, .09 + w.v * .8); w.halo.material.opacity = w.v * .85; w.li.intensity = w.v * 8; });
    dome += (domeTo - dome) * Math.min(1, dt * .7); if (dome > .002) { stars.visible = true; const k = dome * dome * (3 - 2 * dome); petals.forEach(p => { p.rotation.x = -k * 1.75; }); }
    if (!reading) fly(t, dt);
    if (held.visible && anim) {
      const s1 = heldPose(anim.mode === 'open'); hl.intensity += ((anim.mode === 'out' ? 0 : 1.1) - hl.intensity) * Math.min(1, dt * 5);
      if (anim.mode === 'out') { const b = anim.b; anim.k = Math.min(1, anim.k + dt * 1000 / anim.ms); const k = ease(anim.k); want.copy(b.pos).addScaledVector(b.out, .3); wantQ.setFromEuler(tmpE.set(0, -b.th + Math.PI / 2, 0)); held.position.lerpVectors(from, want, k); held.quaternion.slerpQuaternions(fromQ, wantQ, k); held.scale.setScalar(anim.s0 + (.5 - anim.s0) * k); held.userData.open((anim.o0 || 0) * (1 - Math.min(1, k * 1.6))); if (anim.k >= 1) { held.visible = false; anim = null; place(b, 'home'); hl.intensity = 0; } }
      else { anim.k = Math.min(1, anim.k + dt * 1000 / anim.ms); const k = ease(anim.k); held.position.lerpVectors(from, want, k); if (!RM() && anim.mode === 'in') held.position.y += Math.sin(t * 1.4) * .008 * k; held.quaternion.slerpQuaternions(fromQ, wantQ, k); held.scale.setScalar(anim.s0 + (s1 - anim.s0) * k); if (anim.mode === 'open') { held.userData.open(anim.o = k); $('fade').style.opacity = Math.max(0, anim.k * 3 - 2); if (anim.k >= 1 && anim.then) { const f = anim.then; anim.then = null; f(); } } }
    }
    R.render(scene, cam);
  }
  requestAnimationFrame(tick);
  hint(read.size ? `歡迎回來。你讀過 ${read.size} 本，點亮了 ${count()} 盞燈。` : '點書拿下來，點地板走過去，拖曳看四周。每面牆讀一本，就點亮一盞燈。', 11000);
  if (location.hash === '#test') window.LIB = { S, books, wings, toWing, pick, openBook, shut, putBack, tapAt, escape, get cur() { return cur; }, get esc() { return esc; }, get dome() { return dome; }, bookOf, R, cam, runaway, markRead, lamps };
})();
