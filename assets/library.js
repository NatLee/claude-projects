/* 魔法書庫：首頁書牆的 3D 版。書目來自 data.js、封面顏色來自 covers.js，新作掛上去就會自己上架。
 * 八角形的房間：七面書牆＝七種玩法，第八面是窗。每面牆讀過一本就點亮一盞燈，七盞全亮，圓頂會打開。
 * 材質、後製、粒子與魔法著色器在 library-fx.js；物理用 cannon.js（載不到就只是少了丟書和書堆）。 */
'use strict';
(function () {
  const $ = PK.$, el = PK.el, ALL = PROJECTS, RM = () => PK.reduced(), TEST = location.hash.startsWith('#test');
  if (window.name === 'library' && window.parent !== window) return;   /* 書裡按了回首頁：外面那座書庫會把書合上 */
  const fail = () => location.replace('wall.html#no3d');
  $('flat').onclick = () => PK.store('library.').set('flat', true);
  if (!window.THREE) return fail();
  const T = THREE, C = window.CANNON, V3 = T.Vector3, TAU = Math.PI * 2, clamp = PK.clamp;
  let R;
  try { R = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); } catch (e) { return fail(); }
  $('hint').textContent = '正在點燈……'; $('hint').style.opacity = 1;
  setTimeout(start, 40);

  function start() {
  const WINGS = [['史', '讀一段往事', 5], ['懂', '弄懂一件事', 6], ['玩', '玩一下', 7], ['試', '拿自己試', 0], ['畫', '動手畫', 1], ['聽', '戴耳機聽', 2], ['用', '用得到的', 3]];
  const look = p => COVERS[p.dir] || ['#e9e4da', '#1d1c1a', '#b8402c', '', 'corner', '懂'];
  const href = p => p.dir.split('/').map(encodeURIComponent).join('/') + '/index.html';
  const store = PK.store('library.'), read = new Set(store.get('read', [])), byDir = new Map(ALL.map(p => [p.dir, p]));
  const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
  const rnd = PK.rng('魔法書庫'), A = 8, SIDE = 2 * A * Math.tan(Math.PI / 8), W = SIDE - .62, EYE = 1.65;
  const FX = window.LibraryFX(T, R, { phone });
  R.outputColorSpace = T.SRGBColorSpace; R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(60, 1, .08, 120); scene.background = new T.Color('#04090c'); cam.rotation.order = 'YXZ'; scene.add(cam);

  /* ── 小工具 ── */
  const canvas = (w, h, fn, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const bake = [];                                               /* 只在開門時投一次影子的東西 */
  function box(w, h, d, m, x, y, z, g, o) {                       /* 貼圖照實際公尺數鋪，木紋順著長邊 */
    const q = new T.BoxGeometry(w, h, d), u = q.attributes.uv, D = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], ou = rnd() * 9, ov = rnd() * 9, sc = (o && o.scale) || .9;
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i, a = u.getX(k) * D[f][0] * sc, b = u.getY(k) * D[f][1] * sc; if (D[f][0] > D[f][1]) u.setXY(k, b + ou, a + ov); else u.setXY(k, a + ou, b + ov); }
    if (g.userData.pile) { q.translate(x, y, z); const P = g.userData.pile; (P.get(m) || P.set(m, []).get(m)).push(q); return null; }   /* 同一面牆、同一種材質的木板併成一塊 */
    const b = new T.Mesh(q, m); b.position.set(x, y, z); b.receiveShadow = true; g.add(b); if (!o || !o.noBake) bake.push(b); return b;
  }
  function merge(L) {                                             /* 併幾何：少畫幾次 */
    let nv = 0, ni = 0; L.forEach(q => { nv += q.attributes.position.count; ni += q.index.count; }); const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = new Uint32Array(ni); let v = 0, i = 0;
    L.forEach(q => { P.set(q.attributes.position.array, v * 3); N.set(q.attributes.normal.array, v * 3); U.set(q.attributes.uv.array, v * 2); const a = q.index.array; for (let k = 0; k < a.length; k++) I[i++] = a[k] + v; v += q.attributes.position.count; q.dispose(); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
  }
  const SANS = '"Noto Sans TC","Noto Sans CJK TC","PingFang TC","Microsoft JhengHei",sans-serif', SERIF = '"Noto Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU",serif', EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  const font = (s, px) => (s === '' || s === 'print' || s === 'scroll' ? `700 ${px}px ${SERIF}` : `900 ${px}px ${SANS}`);

  /* ── 材料 ── */
  const M = { shelf: FX.std(FX.walnut, { normalScale: new T.Vector2(.55, .55) }), dark: FX.std(FX.walnut, { color: '#8d7a70', normalScale: new T.Vector2(.55, .55) }), back: FX.std(FX.plaster, { color: '#7d9a92' }), brass: FX.std(FX.metal, { metalness: 1, envMapIntensity: 1.25 }), wall: FX.std(FX.plaster), marble: FX.std(FX.marble, { envMapIntensity: 1.1 }), cream: new T.MeshStandardMaterial({ color: '#cdb98f', roughness: 1 }) };

  /* ── 地板與地毯 ── */
  Object.values(FX.floorS).forEach(t => t.repeat.set(3.2, 3.2));
  const floor = new T.Mesh(new T.CircleGeometry(A / Math.cos(Math.PI / 8) + .2, 8, Math.PI / 8), FX.std(FX.floorS, { envMapIntensity: .9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const weave = FX.cloth.normalMap.clone(); weave.repeat.set(9, 9);
  const rug = new T.Mesh(new T.CylinderGeometry(3.7, 3.72, .024, 72), [M.cream, new T.MeshStandardMaterial({ roughness: .96, normalMap: weave, normalScale: new T.Vector2(1.6, 1.6), envMapIntensity: .4, map: canvas(1024, 1024, (g, w) => {
    g.translate(w / 2, w / 2); const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); };
    ring(512, '#e0b45c'); ring(494, '#7c1f2b'); ring(420, '#e0b45c'); ring(412, '#16343d'); ring(250, '#e0b45c'); ring(243, '#7c1f2b');
    for (let i = 0; i < 28; i++) { g.save(); g.rotate(i / 28 * TAU); g.fillStyle = '#f1dba4'; g.beginPath(); g.moveTo(0, -484); g.lineTo(15, -457); g.lineTo(0, -430); g.lineTo(-15, -457); g.fill(); g.restore(); }
    for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = 262 + rnd() * 138, s = 2 + rnd() * 6; g.fillStyle = '#f6e3b0'; g.beginPath(); for (let k = 0; k < 8; k++) { const q = k % 2 ? s * .38 : s * 1.6, b = k / 8 * TAU; g.lineTo(Math.cos(a) * r + Math.cos(b) * q, Math.sin(a) * r + Math.sin(b) * q); } g.fill(); }
    g.fillStyle = '#e8c06a'; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i / 8 * TAU); g.beginPath(); g.moveTo(0, -225); g.lineTo(26, -90); g.lineTo(0, -60); g.lineTo(-26, -90); g.fill(); g.restore(); }
  }) }), M.cream]); rug.position.y = .012; rug.receiveShadow = true; scene.add(rug);

  /* ── 光：中央的燭光（影子烤一次）、窗外的月光（影子每幀算）、最近的三盞燈 ── */
  scene.add(new T.HemisphereLight('#8fb0cc', '#6b4526', .85));
  const heart = new T.PointLight('#ffc384', 165, 26, 1.75); heart.position.set(0, 5.2, 0); scene.add(heart); if (!phone) { heart.castShadow = true; heart.shadow.mapSize.set(1024, 1024); heart.shadow.camera.near = .4; heart.shadow.camera.far = 16; heart.shadow.bias = -.004; heart.shadow.normalBias = .03; heart.shadow.radius = 5; heart.shadow.autoUpdate = false; heart.shadow.needsUpdate = true; }
  const MD = new V3(-.16, -.74, -.68).normalize(), moon = new T.SpotLight('#a9c6ff', 4.4, 0, .42, .3, 0); moon.position.set(-MD.x * 17.5, -MD.y * 17.5, 1.6 - MD.z * 17.5); moon.target.position.set(0, 0, 1.6); scene.add(moon, moon.target); moon.castShadow = true; moon.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); moon.shadow.camera.near = 4; moon.shadow.camera.far = 32; moon.shadow.bias = -.0006; moon.shadow.normalBias = .02; moon.shadow.radius = 3;
  const pool = [0, 1, 2].map(() => { const l = new T.PointLight('#ffb55e', 0, 9, 1.8); scene.add(l); return { l, w: null, v: 0 }; });
  const hl = new T.PointLight('#ffe6bf', 0, 5, 1.6); cam.add(hl); hl.position.set(-.35, .55, .05);

  /* ── 架上真的能讀的書：書背畫在大圖上，一張最多 360 本 ── */
  const PER = 360, CW = phone ? 92 : 148, CH = phone ? 248 : 400, COLS = 27, geoBook = FX.shelfBook(), geoFar = FX.shelfBook(true), foil = FX.tooling();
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
  }

  function instanced(list, mat, rects, cast, geo, ids) {
    const g = (geo || geoBook).clone(), n = list.length, id = new Float32Array(n), r = new Float32Array(n * 4); for (let i = 0; i < n; i++) { id[i] = ids ? ids(i) : i; r.set(rects(i), i * 4); }
    g.setAttribute('aRect', new T.InstancedBufferAttribute(r, 4)); g.setAttribute('aId', new T.InstancedBufferAttribute(id, 1)); const m = new T.InstancedMesh(g, mat, n); m.receiveShadow = true; scene.add(m); if (cast) bake.push(m); return m;
  }
  function bookMesh(list) {
    const rows = Math.ceil(list.length / COLS), tex = canvas(COLS * CW, rows * CH, g => list.forEach((b, i) => spine(g, b.p, (i % COLS) * CW, Math.floor(i / COLS) * CH)));
    const mat = FX.bookMat({ tex, normal: FX.cloth.normalMap, bump: .7 }); mat.userData.uT = FX.clock; list.forEach((b, i) => { b.ai = i; });
    return WINGS.map((_, w) => list.filter(b => b.wi === w)).filter(L => L.length).map(L => {   /* 一面牆一塊，背後的牆才不用畫 */
      const im = instanced(L, mat, k => { const i = L[k].ai; return [(i % COLS) / COLS, 1 - (Math.floor(i / COLS) + 1) / rows, 1 / COLS, 1 / rows]; }, true, null, k => L[k].ai);
      im.userData.hot = mat.userData.uHot; im.userData.list = L; L.forEach((b, i) => { b.im = im; b.i = i; im.setColorAt(i, new T.Color(look(b.p)[0])); }); FX.detail(im, tex, true); return im;
    });
  }

  /* ── 七面書牆 ── */
  const ROW0 = .34, PITCH = .74, ROWS = 5, DEEP = .5, UP = 4.75, UPN = 6, CEIL = UP + UPN * PITCH + .3;
  const books = [], wings = [], q0 = new T.Quaternion(), O3 = new T.Object3D();
  const HUE = ['#6a2018', '#173f38', '#4b2f16', '#1b2850', '#4a1a34', '#5f4720', '#143647', '#2c1610', '#6e3a1c', '#22301c'];
  function dummyRow(g, y, x0, x1, dim, far) {
    let hue = HUE[Math.floor(rnd() * HUE.length)], des = Math.floor(rnd() * 15), run = 0, hh = .5;
    for (let x = x0; x < x1 - .1;) {
      if (rnd() < .05) { x += .1 + rnd() * .22; run = 0; continue; }
      if (run-- <= 0) { run = Math.floor(rnd() * rnd() * 9); hue = HUE[Math.floor(rnd() * HUE.length)]; des = Math.floor(rnd() * 15); hh = .42 + rnd() * .22; }
      const t = .075 + rnd() * .085, h = hh + rnd() * .012; if (x + t > x1) break; const lean = run < 1 && rnd() < .16 ? .09 + rnd() * .09 : 0;
      O3.position.set(x + t / 2 + lean * h / 2, y + h / 2 * Math.cos(lean) + t * lean * .4, DEEP * .52 + rnd() * .03); O3.rotation.set(0, 0, -lean); O3.scale.set(t * .97, h, .34 + rnd() * .05); O3.updateMatrix();
      g.userData[far ? 'far' : 'near'].push({ m: O3.matrix.clone().premultiply(g.matrixWorld), c: new T.Color(hue).multiplyScalar(dim * (.85 + rnd() * .3)), d: des }); x += t + lean * h;
    }
  }
  function sign(text, n) {
    return canvas(1024, 112, (g, w, h) => { g.fillStyle = '#132c2d'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a441'; g.lineWidth = 5; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = '#ffdf9c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 66px ' + SERIF; g.fillText(text, w / 2, h / 2 + 3); g.font = '700 34px ' + SANS; g.fillStyle = '#d9b978'; g.textAlign = 'right'; g.fillText(n + ' 本', w - 36, h / 2 + 3); });
  }
  const order = [2, 1, 3, 0, 4];
  WINGS.forEach(([key, name, k], wi) => {
    const th = k * Math.PI / 4, g = new T.Group(); g.position.set(A * Math.sin(th), 0, -A * Math.cos(th)); g.rotation.y = -th; scene.add(g); g.updateMatrixWorld(true); Object.assign(g.userData, { pile: new Map(), near: [], far: [] });
    const list = ALL.filter(p => (look(p)[5] || '懂') === key), used = clamp(Math.ceil(list.length / 27), 1, ROWS), share = Math.ceil(list.length / used);
    box(W, CEIL, .06, M.back, 0, CEIL / 2, .03, g);
    [-1, 1].forEach(s => { box(.16, CEIL, DEEP + .1, M.shelf, s * W / 2, CEIL / 2, DEEP / 2, g); [.05, -.05].forEach(o => box(.02, CEIL - .1, .03, M.dark, s * W / 2 + o, CEIL / 2, DEEP + .06, g)); });[-1 / 3, 1 / 3].forEach(s => box(.07, UPN * PITCH, DEEP, M.shelf, s * W, UP + UPN * PITCH / 2, DEEP / 2, g));
    box(W, ROW0 - .04, DEEP + .12, M.shelf, 0, (ROW0 - .04) / 2, DEEP / 2 + .02, g); box(W + .1, .05, .07, M.dark, 0, .05, DEEP + .1, g); box(W, .026, .02, M.brass, 0, ROW0 - .06, DEEP + .09, g);
    for (let r = 0; r <= ROWS; r++) { box(W, .05, DEEP, M.shelf, 0, ROW0 + r * PITCH - .025, DEEP / 2, g); box(W, .016, .012, M.brass, 0, ROW0 + r * PITCH - .025, DEEP + .004, g); }
    for (let r = 0; r <= UPN; r++) box(W, .05, DEEP, M.shelf, 0, UP + r * PITCH - .025, DEEP / 2, g);
    for (let r = 0; r < ROWS; r++) {                              /* 真的能讀的書：從視線高度那排開始放 */
      const y = ROW0 + order[r] * PITCH, x0 = -W / 2 + .12, x1 = W / 2 - .12; if (r >= used) { dummyRow(g, y, x0, x1, .8); continue; }
      const L = list.slice(r * share, (r + 1) * share), th0 = Math.min(.225, (x1 - x0) / Math.max(L.length, 1)), sz = L.map(p => th0 * (.86 + PK.hash(p.dir) * .13)), sum = sz.reduce((a, b) => a + b, 0); let x = -sum / 2; dummyRow(g, y, x0, x - .12, .8);
      L.forEach((p, i) => { const h = .54 + PK.hash(p.title) * .1, dz = PK.hash(p.date + p.title) * .03; books.push({ p, wi, w: sz[i], h, home: new T.Matrix4().compose(new V3(x + sz[i] / 2, y + h / 2, .28 + dz), q0, new V3(sz[i] * .97, h, .4)).premultiply(g.matrixWorld), out: new V3(-Math.sin(th), 0, Math.cos(th)), pos: new V3(x + sz[i] / 2, y + h / 2, .28 + dz).applyMatrix4(g.matrixWorld), th }); x += sz[i]; }); dummyRow(g, y, x + .12, x1, .8);
    }
    for (let r = 0; r < UPN; r++) dummyRow(g, UP + r * PITCH, -W / 2 + .1, W / 2 - .1, 1 - r * .05, r > 0);
    /* 迴廊、招牌 */
    box(SIDE + .5, .16, 1.15, M.shelf, 0, UP - .42, .55, g); box(SIDE - .2, .05, .1, M.dark, 0, UP - .15, 1.16, g); box(SIDE - .2, .05, .1, M.dark, 0, UP - .64, 1.16, g);
    const sg = new T.Mesh(new T.PlaneGeometry(4.1, .448), new T.MeshStandardMaterial({ map: sign(name, list.length), roughness: .35, emissive: '#ffffff', emissiveMap: null, emissiveIntensity: 0 })); sg.material.roughness = .8; sg.material.emissiveMap = sg.material.map; sg.material.emissiveIntensity = .28; sg.position.set(0, UP - .4, 1.2); sg.userData.wing = wi; sg.userData.face = sg.geometry; FX.detail(sg, sg.material.map); g.add(sg); box(SIDE - .3, .44, .05, M.shelf, 0, UP - .4, 1.15, g);
    const rail = new T.Mesh(new T.CylinderGeometry(.03, .03, SIDE - .3, 10), M.brass); rail.rotation.z = Math.PI / 2; rail.position.set(0, UP + .55, 1.1); g.add(rail); bake.push(rail);
    const bal = new T.InstancedMesh(new T.LatheGeometry([[.014, -.42], [.03, -.4], [.014, -.34], [.012, -.1], [.03, 0], [.012, .1], [.014, .34], [.028, .4], [.014, .42]].map(a => new T.Vector2(...a)), 8), M.brass, 25); for (let i = 0; i < 25; i++) { O3.position.set((i / 24 - .5) * (SIDE - .4), UP + .12, 1.1); O3.rotation.set(0, 0, 0); O3.scale.setScalar(1); O3.updateMatrix(); bal.setMatrixAt(i, O3.matrix); } g.add(bal); bake.push(bal);
    g.userData.pile.forEach((L, m) => { const b = new T.Mesh(merge(L), m); b.receiveShadow = true; g.add(b); bake.push(b); }); g.userData.pile = null;
    /* 吊燈：真的擺 */
    const cage = new T.Group(); cage.position.set(0, UP - .5, 1.3); g.add(cage); cage.add(new T.Mesh(merge([new T.CylinderGeometry(.008, .008, .3, 6).translate(0, -.15, 0), ...[0, 1, 2].map(i => new T.TorusGeometry(.21, .009, 6, 32).rotateY(i * Math.PI / 3).translate(0, -.5, 0)), new T.ConeGeometry(.06, .07, 12).translate(0, -.28, 0), new T.ConeGeometry(.06, .07, 12).rotateX(Math.PI).translate(0, -.72, 0)]), M.brass));
    const glass = new T.Mesh(new T.SphereGeometry(.15, 24, 16), new T.MeshPhysicalMaterial({ color: '#fff', roughness: .05, metalness: 0, transparent: true, opacity: .16, envMapIntensity: 2 })); glass.position.y = -.5; cage.add(glass); const orb = FX.orb(); orb.position.y = -.5; cage.add(orb);
    wings.push({ key, name, k, th, list, g, cage, orb, v: 0, to: 0, ax: rnd() * .02, az: rnd() * .03, vx: 0, vz: 0, fl: 0, at: new V3(0, UP - 1, 1.3).applyMatrix4(g.matrixWorld), lp: new V3(0, 3.35, 2.1).applyMatrix4(g.matrixWorld) });
  });
  const dmM = FX.bookMat({ tex: foil.foil, normal: foil.normal, foil: true, bump: 1.1 });
  wings.forEach(w => ['near', 'far'].forEach(k => { const L = w.g.userData[k], m = instanced(L, dmM, i => [L[i].d / FX.DN, 0, 1 / FX.DN, 1], true, k === 'far' ? geoFar : null, () => -9); L.forEach((d, i) => { m.setMatrixAt(i, d.m); m.setColorAt(i, d.c); }); }));
  const meshes = []; for (let i = 0; i < books.length; i += PER) meshes.push(...bookMesh(books.slice(i, i + PER)));
  const bookOf = new Map(books.map(b => [b.p.dir, b])), Z = new T.Matrix4().makeScale(0, 0, 0), mt = new T.Matrix4(), m2 = new T.Matrix4();
  const odd = books.filter(b => look(b.p)[6]);                   /* 頁面用 data-book 指定了特別樣子的書 */
  /* 讀過的書夾一條紅緞帶 */
  const ribbon = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshPhysicalMaterial({ color: '#c4141c', roughness: .4, sheen: 1, sheenColor: '#ff8a70' }), books.length); ribbon.frustumCulled = false; scene.add(ribbon); books.forEach((b, i) => { b.n = i; });
  function place(b, state) {                                     /* state：home／hot／gone */
    b.st = state; b.im.setMatrixAt(b.i, state === 'gone' ? Z : state === 'hot' ? mt.copy(b.home).premultiply(m2.makeTranslation(b.out.x * .1, 0, b.out.z * .1)) : b.home); b.im.instanceMatrix.needsUpdate = true;
    if (!read.has(b.p.dir) || state === 'gone') ribbon.setMatrixAt(b.n, Z); else { O3.rotation.set(0, -b.th, 0); O3.position.copy(b.pos).addScaledVector(b.out, .215 + (state === 'hot' ? .1 : 0)); O3.position.y -= b.h / 2 - .03; O3.scale.set(.026, .13, .004); O3.updateMatrix(); ribbon.setMatrixAt(b.n, O3.matrix); } ribbon.instanceMatrix.needsUpdate = true;
  }
  books.forEach(b => place(b, 'home')); meshes.forEach(m => m.computeBoundingSphere());

  /* ── 窗牆：牆上真的挖一個拱窗，月光從那裡進來 ── */
  const win = new T.Group(); win.position.set(0, 0, A); win.rotation.y = Math.PI; scene.add(win); const WW = 4.2, WB = 1.1, WT = 8.1, arch = (s, o) => { const w = WW / 2 - o, top = WT - WW / 2; s.moveTo(-w, WB + o); s.lineTo(w, WB + o); s.lineTo(w, top); s.absarc(0, top, w, 0, Math.PI, false); s.lineTo(-w, WB + o); return s; };
  const ws = new T.Shape(); ws.moveTo(-SIDE / 2 - .15, 0); ws.lineTo(SIDE / 2 + .15, 0); ws.lineTo(SIDE / 2 + .15, CEIL); ws.lineTo(-SIDE / 2 - .15, CEIL); ws.closePath(); ws.holes.push(arch(new T.Path(), 0));
  const wg = new T.ExtrudeGeometry(ws, { depth: .22, bevelEnabled: false, curveSegments: 24 }); { const u = wg.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .3, u.getY(i) * .3); } const wm = new T.Mesh(wg, M.wall); wm.position.z = -.12; wm.castShadow = wm.receiveShadow = true; win.add(wm);
  const fs = arch(new T.Shape(), -.14); fs.holes.push(arch(new T.Path(), .03)); const fr = new T.Mesh(new T.ExtrudeGeometry(fs, { depth: .1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2, curveSegments: 24 }), M.brass); fr.position.z = .08; fr.castShadow = true; win.add(fr);
  const bar = (w, h, x, y) => { const b = box(w, h, .06, M.brass, x, y, .02, win, { noBake: true }); b.castShadow = true; };[-WW / 6, WW / 6].forEach(x => bar(.055, WT - WB - .32, x, (WT + WB) / 2 - .16));[2.7, 4.35, 6].forEach(y => bar(WW, .055, 0, y));
  const nightSky = canvas(768, 1280, (g, w, h) => {
    const arch = i => { g.beginPath(); g.moveTo(i, h - i); g.lineTo(i, w / 2); g.arc(w / 2, w / 2, w / 2 - i, Math.PI, 0); g.lineTo(w - i, h - i); g.closePath(); };
    g.fillStyle = '#c8963c'; arch(0); g.fill(); g.save(); arch(26); g.clip(); const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0f2350'); s.addColorStop(.55, '#3b6a9c'); s.addColorStop(1, '#a9c4c9'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 130; i++) { g.fillStyle = `rgba(255,250,225,${.3 + rnd() * .7})`; g.fillRect(rnd() * w, rnd() * h * .6, 1 + rnd() * 3, 1 + rnd() * 3); }
    const mg = g.createRadialGradient(500, 330, 60, 500, 330, 300); mg.addColorStop(0, 'rgba(255,245,210,.75)'); mg.addColorStop(1, 'rgba(255,245,210,0)'); g.fillStyle = mg; g.fillRect(0, 0, w, h); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(500, 330, 82, 0, TAU); g.fill(); g.fillStyle = 'rgba(190,180,140,.35)'; [[470, 310, 20], [525, 350, 14], [510, 290, 10]].forEach(a => { g.beginPath(); g.arc(...a, 0, TAU); g.fill(); });
    [['#51789a', .74, 60], ['#2c506c', .82, 44], ['#14303f', .9, 30]].forEach(([c, y, a], n) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * y - Math.sin(x / (88 - n * 14) + n * 2) * a - Math.sin(x / 31 + n) * a * .24); g.lineTo(w, h); g.fill(); });
    g.restore();
  });
  const pane = new T.Mesh(new T.PlaneGeometry(WW, WT - WB), new T.MeshBasicMaterial({ map: nightSky, transparent: true, color: new T.Color(1.5, 1.5, 1.6) })); pane.position.set(0, (WT + WB) / 2, -.1); win.add(pane);
  box(4.8, .1, .8, M.marble, 0, .97, .5, win, { noBake: true, scale: .4 }).castShadow = true; box(4.6, .92, .6, M.shelf, 0, .46, .42, win);
  const shaft = FX.shaft(WW - .3, WB + .1, WT - .5, A - .1, MD); scene.add(shaft);
  const rings = [];
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4, r = A / Math.cos(Math.PI / 8) - .16, g = new T.CylinderGeometry(.21, .24, CEIL, 28, 1); { const u = g.attributes.uv; for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) + i * .3, u.getY(j) * 6.4); } const c = new T.Mesh(g, M.marble); c.position.set(Math.sin(a) * r, CEIL / 2, Math.cos(a) * r); c.receiveShadow = true; scene.add(c); bake.push(c);[[.16, .32], [UP - .62, .29], [CEIL - .3, .32]].forEach(([y, q]) => { rings.push(new T.LatheGeometry([[.2, -.13], [q, -.1], [q, -.05], [q - .05, 0], [q, .05], [q, .1], [.2, .13]].map(v => new T.Vector2(...v)), 24).translate(c.position.x, y, c.position.z)); }); } scene.add(new T.Mesh(merge(rings), M.brass));

  /* ── 圓頂：八片，會打開；外面是銀河 ── */
  const petals = [], domeT = canvas(512, 1024, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0a1c3c'); s.addColorStop(1, '#12385a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.strokeStyle = '#d9a441'; g.lineWidth = 16; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(0, h); g.moveTo(w / 2, 0); g.lineTo(w, h); g.stroke(); const P = []; for (let i = 0; i < 46; i++) { const y = h * (.12 + rnd() * .84), x = w / 2 + (rnd() - .5) * w * .78 * y / h; P.push([x, y]); g.fillStyle = '#f0d592'; g.beginPath(); for (let k = 0; k < 8; k++) { const r = (k % 2 ? .35 : 1) * (3 + rnd() * 8); g.lineTo(x + Math.cos(k / 8 * TAU) * r, y + Math.sin(k / 8 * TAU) * r); } g.fill(); } g.lineWidth = 1.5; g.globalAlpha = .55; P.forEach((p, i) => { const q = P[(i * 7 + 3) % P.length]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 190) { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); } }); });
  for (let i = 0; i < 8; i++) { const geo = new T.BufferGeometry(), half = SIDE / 2 + .1; geo.setAttribute('position', new T.Float32BufferAttribute([-half, 0, 0, half, 0, 0, 0, 3.4, A + .08], 3)); geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); geo.setIndex([0, 1, 2]); geo.computeVertexNormals(); const p = new T.Mesh(geo, new T.MeshStandardMaterial({ map: domeT, emissiveMap: domeT, emissive: '#ffffff', emissiveIntensity: .35, roughness: .6, side: T.DoubleSide })), h = new T.Group(), a = i * Math.PI / 4; h.position.set(A * Math.sin(a), CEIL, -A * Math.cos(a)); h.rotation.y = -a; h.add(p); scene.add(h); petals.push(p); }
  const sky = FX.sky(); scene.add(sky);

  /* ── 浮著的蠟燭：各自綁在一條看不見的彈簧上，有風就晃 ── */
  const NC = phone ? 16 : 28, candG = new T.LatheGeometry([[0, -.19], [.046, -.19], [.05, -.1], [.046, .12], [.05, .165], [.036, .175], [.02, .155], [0, .15]].map(v => new T.Vector2(...v)), 14), cand = new T.InstancedMesh(candG, new T.MeshPhysicalMaterial({ color: '#efdfbd', roughness: .55, emissive: '#ff8a30', emissiveIntensity: .16, clearcoat: .3 }), NC), cs = []; cand.frustumCulled = false; scene.add(cand);
  for (let i = 0; i < NC; i++) { const a = i / NC * TAU * 2.4, r = 1.9 + rnd() * 3.6; cs.push({ x: Math.cos(a) * r, y: 3.5 + rnd() * 4.4, z: Math.sin(a) * r, s: rnd() * 9, o: new V3(), v: new V3() }); }
  const fire = FX.flames(NC); scene.add(fire, FX.parts, FX.glyphs);

  /* ── 手上的書：硬殼、圓背、會彎的書頁 ── */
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
      g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(40, 0, 7, h);
    });
  }
  const paperT = canvas(512, 704, (g, w, h) => { g.fillStyle = '#f1e5c8'; g.fillRect(0, 0, w, h); const s = g.createLinearGradient(0, 0, 90, 0); s.addColorStop(0, 'rgba(70,40,10,.4)'); s.addColorStop(1, 'rgba(70,40,10,0)'); g.fillStyle = s; g.fillRect(0, 0, 90, h); g.fillStyle = 'rgba(60,42,22,.42)'; for (let i = 0; i < 24; i++) g.fillRect(62, 84 + i * 23, (i % 7 === 6 ? .35 : .72 + rnd() * .06) * w, 5); });
  const edgeT = canvas(64, 256, (g, w, h) => { for (let x = 0; x < w; x++) { const l = 60 + rnd() * 24; g.fillStyle = `hsl(40 40% ${l}%)`; g.fillRect(x, 0, 1, h); } }, true), edgeM = new T.MeshStandardMaterial({ map: edgeT, roughness: 1 }), pageM = new T.MeshStandardMaterial({ map: paperT, roughness: .95, side: T.DoubleSide, emissive: '#ffd98e', emissiveIntensity: 0 });
  const BW = .92, BH = 1.26, BD = .13, fine = FX.cloth.normalMap.clone(); fine.repeat.set(4, 5.5);
  function makeBook(nS) {                                         /* 原點在書中心，正面朝 +Z，書背朝 -X */
    const g = new T.Group(), inn = new T.Group(), hinge = new T.Group(), cM = new T.MeshPhysicalMaterial({ normalMap: fine, normalScale: new T.Vector2(.3, .3), roughness: .5, clearcoat: .35, clearcoatRoughness: .3, emissive: '#ffffff', emissiveIntensity: .16 }), eM = new T.MeshPhysicalMaterial({ normalMap: fine, normalScale: new T.Vector2(.6, .6), roughness: .62, clearcoat: .15 }), add = (geo, m, x, y, z, p) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; }; g.add(inn); inn.position.x = -BW / 2;
    add(new T.BoxGeometry(BW + .02, BH + .04, .02), eM, BW / 2 + .01, 0, -BD / 2 - .01, inn); const sp = add(new T.CylinderGeometry(BD / 2 + .02, BD / 2 + .02, BH + .04, 18, 1, true, Math.PI, Math.PI), eM.clone(), .004, 0, 0, inn); sp.material.side = T.DoubleSide; sp.scale.x = .75;
    add(new T.BoxGeometry(BW - .035, BH - .03, BD - .006), [edgeM, edgeM, edgeM, edgeM, pageM, edgeM], BW / 2 - .012, 0, 0, inn); hinge.position.set(0, 0, BD / 2 + .01); inn.add(hinge); const fm = add(new T.BoxGeometry(BW + .02, BH + .04, .02), [eM, eM, eM, eM, cM, new T.MeshStandardMaterial({ color: '#d8c79d', roughness: 1 })], BW / 2 + .01, 0, 0, hinge); fm.userData.face = new T.PlaneGeometry(BW + .02, BH + .04); fm.userData.faceZ = .0105; const dt_ = FX.detail(fm, null); const left = add(new T.BoxGeometry(BW - .035, BH - .03, .05), [edgeM, edgeM, edgeM, edgeM, edgeM, pageM], BW / 2 - .012, 0, -.036, hinge); left.visible = false;
    const sheets = []; for (let i = 0; i < nS; i++) { const q = new T.PlaneGeometry(1, BH - .035, 12, 1), s = new T.Mesh(q, pageM); s.raycast = () => { }; s.castShadow = true; s.frustumCulled = false; s.position.set(0, 0, BD / 2 - i * .0018); inn.add(s); sheets.push({ m: s, th: 0, v: 0 }); }
    const bend = (s, th, b) => { const P = s.m.geometry.attributes.position, N = s.m.geometry.attributes.normal; let x = 0, z = 0; const d = (BW - .05) / 12; for (let j = 0; j <= 12; j++) { const u = j / 12, a = th + b * (u * u - .12); for (let r = 0; r < 2; r++) { const k = r * 13 + j; P.setX(k, x); P.setZ(k, z); N.setXYZ(k, -Math.sin(a), 0, Math.cos(a)); } x += Math.cos(a) * d; z += Math.sin(a) * d; } P.needsUpdate = N.needsUpdate = true; };
    const step = (s, want, dt, k, c) => { const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { s.v += ((want - s.th) * k - s.v * c) * h; s.th += s.v * h; } };
    const u = { cM, eM, g, sheets, k: 0, glow: 0, set(p) { if (this.p === p) return; if (cM.map) cM.map.dispose(); cM.map = cM.emissiveMap = dt_.value = coverTex(p); cM.needsUpdate = true; eM.color.set(look(p)[0]); sp.material.color.set(look(p)[0]); this.p = p; },
      open(k, dt) { this.k = k; hinge.rotation.y = -k * 3.02; inn.position.x = -BW / 2 * (1 - k); inn.rotation.y = 0; left.visible = k > .97; sheets.forEach((s, i) => { s.m.visible = k > .02; const d = clamp((k * 1.55 - .12 - i * .05) * 1.25, 0, 1), w = d * d * (3 - 2 * d) * (3.06 - i * .012); if (dt) step(s, w, dt, 260, 21); else { s.th = w; s.v = 0; } s.th = clamp(s.th, 0, 3.12); bend(s, s.th, clamp(-s.v * .16, -1.5, 1.5) - Math.sin(s.th) * .25); }); },
      flap(f, vf, dt) { hinge.rotation.y = -(Math.PI - 2 * f); inn.rotation.y = -f; inn.position.x = 0; left.visible = false; sheets.forEach((s, i) => { s.m.visible = true; const q = (i + 1) / (nS + 1), w = q * (Math.PI - 2 * f); step(s, w, dt, 420, 16); bend(s, s.th, clamp(-s.v * .1 + (q < .5 ? -vf : vf) * .05, -1.3, 1.3)); }); } };
    g.visible = false; g.userData = u; scene.add(g); u.open(0); return g;
  }
  /* 一池書：手上拿的、在飛的、丟出去的、正要回架上的，都從這裡借，用完還回來 */
  const rack = [], homing = [], airborne = [], swarm = [], feature = makeBook(0); feature.scale.setScalar(.62);
  function take() { let g = rack.find(x => !x.userData.busy); if (!g && (rack.length < (phone ? 12 : 20) || !homing.length)) rack.push(g = makeBook(phone ? 4 : 7)); if (!g) { const o = homing.shift(); o.B.forEach(unband); place(o.b, 'home'); g = o.g; } g.userData.busy = true; g.visible = true; g.userData.open(0); return g; }
  const free = g => { g.userData.busy = false; g.visible = false; };
  for (let i = 0; i < 3; i++) take(); rack.forEach(free); let held = rack[0];

  /* ── 中央：最新的一本，浮在法陣上 ── */
  const ped = new T.Group(); scene.add(ped); { const pmt = FX.std(FX.marble, { envMapIntensity: .9, roughness: 1.6 }), c = new T.Mesh(new T.LatheGeometry([[0, 0], [.72, 0], [.72, .06], [.64, .1], [.6, .16], [.34, .22], [.24, .34], [.2, .6], [.23, .78], [.4, .88], [.56, .92], [.6, .96], [.6, 1], [0, 1]].map(v => new T.Vector2(...v)), 48), pmt), t = new T.Mesh(new T.TorusGeometry(.6, .022, 10, 60), M.brass), b = new T.Mesh(new T.TorusGeometry(.655, .02, 10, 60), M.brass); { const u = c.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 3, u.getY(i) * 1.1); } t.rotation.x = b.rotation.x = Math.PI / 2; t.position.y = .98; b.position.y = .1; [c, t, b].forEach(o => { o.castShadow = o.receiveShadow = true; ped.add(o); }); }
  feature.userData.set(ALL[0]); feature.visible = true; const cP = FX.circle(1.5), cF = FX.circle(5.2, [.5, .27, .09]), cH = FX.circle(2.5, null, true), cS = FX.circle(1.1), cD = FX.circle(13); cP.rotation.x = cF.rotation.x = -Math.PI / 2; cP.position.y = 1.03; cF.position.y = .03; cP.userData.k.value = cF.userData.k.value = 1; cD.rotation.x = Math.PI / 2; cD.position.y = CEIL - .5; scene.add(cP, cF, cH, cS, cD); let cHto = 0, cSt = 0, cDk = 0;

  /* ── 物理：地板、牆、台座、四堆書、一顆天球 ── */
  const bodies = []; let world = null, loose = null, globe = null;
  if (C) {
    world = new C.World(); world.gravity.set(0, -9.82, 0); world.allowSleep = true; world.solver.iterations = 14; world.defaultContactMaterial.friction = .42; world.defaultContactMaterial.restitution = .22; world.defaultContactMaterial.contactEquationStiffness = 3e7;
    const st = (s, x, y, z, q) => { const b = new C.Body({ mass: 0 }); b.addShape(s); b.position.set(x, y, z); if (q) b.quaternion.set(q.x, q.y, q.z, q.w); world.addBody(b); return b; }, qn = n => new T.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n);
    st(new C.Plane(), 0, 0, 0, qn(new V3(0, 1, 0))); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, n = new V3(-Math.sin(a), 0, Math.cos(a)); st(new C.Plane(), -n.x * (A - .6), 0, -n.z * (A - .6), qn(n)); } st(new C.Box(new C.Vec3(.24, .5, .24)), 0, .5, 0); st(new C.Box(new C.Vec3(.52, .05, .52)), 0, .95, 0); st(new C.Box(new C.Vec3(.52, .09, .52)), 0, .09, 0); st(new C.Box(new C.Vec3(2.4, .5, .5)), 0, .5, A - .5);
    const L = [];[[1, 5], [3, 4], [6, 5], [7, 3]].forEach(([i, n]) => { const a = Math.PI / 8 + i * Math.PI / 4, r = 6.7; let y = .026; for (let j = 0; j < n; j++) { const t = .085 + rnd() * .07, h = .44 + rnd() * .16, d = .33 + rnd() * .06, b = new C.Body({ mass: .7, sleepSpeedLimit: .25, sleepTimeLimit: .5, linearDamping: .05, angularDamping: .12 }); b.addShape(new C.Box(new C.Vec3(t / 2, h / 2, d / 2))); y += t / 2; b.position.set(Math.sin(a) * r + rnd() * .05, y, Math.cos(a) * r + rnd() * .05); const q = new T.Quaternion().setFromEuler(new T.Euler(0, a + (rnd() - .5) * .7, Math.PI / 2, 'YXZ')); b.quaternion.set(q.x, q.y, q.z, q.w); y += t / 2 + .002; world.addBody(b); L.push({ b, s: new V3(t, h, d), d: Math.floor(rnd() * 15), c: HUE[Math.floor(rnd() * HUE.length)] }); } });
    loose = instanced(L, dmM, i => [L[i].d / FX.DN, 0, 1 / FX.DN, 1]); loose.castShadow = true; loose.frustumCulled = false; L.forEach((o, i) => { loose.setColorAt(i, new T.Color(o.c)); o.i = i; bodies.push(o); });
    const gt = canvas(1024, 512, (g, w, h) => { g.fillStyle = '#0c2742'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#d9a94e'; g.lineWidth = 2; for (let i = 1; i < 6; i++) { g.globalAlpha = i === 3 ? 1 : .4; g.beginPath(); g.moveTo(0, h * i / 6); g.lineTo(w, h * i / 6); g.stroke(); } for (let i = 0; i < 12; i++) { g.beginPath(); g.moveTo(w * i / 12, 0); g.lineTo(w * i / 12, h); g.stroke(); } g.globalAlpha = 1; let px = 90, py = 200; for (let i = 0; i < 90; i++) { const x = rnd() * w, y = 60 + rnd() * (h - 120), r = 2 + rnd() * 6; g.beginPath(); for (let k = 0; k < 10; k++) g.lineTo(x + Math.cos(k / 10 * TAU) * (k % 2 ? r * .4 : r), y + Math.sin(k / 10 * TAU) * (k % 2 ? r * .4 : r)); g.fill(); if (Math.hypot(x - px, y - py) < 150) { g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke(); } px = x; py = y; } });
    const gm = new T.Mesh(new T.SphereGeometry(.3, 40, 24), new T.MeshPhysicalMaterial({ map: gt, roughness: .35, clearcoat: 1, clearcoatRoughness: .08 })), gb = new C.Body({ mass: 1.6, linearDamping: .22, angularDamping: .25, sleepSpeedLimit: .1 }); gm.castShadow = gm.receiveShadow = true; scene.add(gm); gb.addShape(new C.Sphere(.3)); gb.position.set(-1.7, .33, 5.5); world.addBody(gb); globe = { b: gb, m: gm }; bodies.push(globe);
  }
  const sync = o => { if (o.m) { o.m.position.copy(o.b.position); o.m.quaternion.copy(o.b.quaternion); } else { mt.compose(O3.position.copy(o.b.position), O3.quaternion.copy(o.b.quaternion), o.s); loose.setMatrixAt(o.i, mt); loose.instanceMatrix.needsUpdate = true; loose.boundingSphere = null; } }; bodies.forEach(sync);
  function lift(o) { if (o.up) return; o.up = 2.6; o.y0 = 1.15 + Math.random() * .5; o.b.wakeUp(); o.b.angularVelocity.set((Math.random() - .5) * 3, 2 + Math.random() * 2, (Math.random() - .5) * 3); FX.emit(50, { x: o.b.position.x, y: .1, z: o.b.position.z, spread: .7, sy: .1, vy: 1.4, speed: .3, life: 1.3, size: .045, color: [.45, .75, 1.3] }); cS.position.set(o.b.position.x, .035, o.b.position.z); cS.rotation.set(-Math.PI / 2, 0, 0); cSt = 2.6; }

  /* ── 窗台：故事留下來的紀念品，罩在玻璃鐘裡（最多 12 件，新的在前） ── */
  const gifts = store.get('gifts', []), shelfG = new T.Group(), gProp = []; win.add(shelfG); const domeG = new T.LatheGeometry([[.125, 0], [.127, .17], [.115, .23], [.08, .275], [.03, .295], [0, .298]].map(v => new T.Vector2(...v)), 28), domeM = new T.MeshPhysicalMaterial({ color: '#fff', roughness: .03, transparent: true, opacity: .07, envMapIntensity: 2.6, side: T.DoubleSide, depthWrite: false });
  function setGifts() {
    gProp.splice(0).forEach(p => { shelfG.remove(p.g); p.sp.material.map.dispose(); p.sp.material.dispose(); });
    gifts.slice(0, 12).forEach((o, i) => { const g = new T.Group(), n = Math.min(gifts.length, 12); g.position.set((i - (n - 1) / 2) * -.37, 1.02, .52); const f = new T.Mesh(new T.CylinderGeometry(.14, .15, .04, 28), M.shelf), r = new T.Mesh(new T.TorusGeometry(.13, .008, 8, 36), M.brass); f.position.y = .02; r.position.y = .043; r.rotation.x = Math.PI / 2; f.castShadow = true;
      const sp = new T.Sprite(new T.SpriteMaterial({ map: canvas(128, 128, c => { c.font = `96px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.emoji, 64, 70); }), color: new T.Color(1.35, 1.25, 1.1), alphaTest: .35 })); sp.scale.setScalar(.17); sp.position.y = .15; sp.renderOrder = 1; const d = new T.Mesh(domeG, domeM), k = new T.Mesh(new T.SphereGeometry(.014, 12, 8), M.brass); d.position.y = k.position.y = .04; k.position.y += .305; d.renderOrder = 2; g.add(f, r, sp, d, k); shelfG.add(g); g.updateWorldMatrix(true, true); gProp.push({ g, sp, o, at: g.localToWorld(new V3(0, .17, 0)) }); });
  }
  setGifts();

  /* ── 聲音：全部即時合成；第一次操作之後才出聲 ── */
  const snd = PK.audio({ vol: .32, muted: !!store.get('mute', false) }); let awake = false;['pointerdown', 'keydown'].forEach(n => addEventListener(n, () => { awake = true; }, { capture: true, once: true }));
  function puff(f, q, dur, vol, at, to) { const c = snd.start(), n = c.createBufferSource(), b = puff.b || (puff.b = c.createBuffer(1, c.sampleRate, c.sampleRate)), d = b.getChannelData(0), k = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + (at || 0); if (!puff.k) { puff.k = 1; for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } n.buffer = b; k.type = 'bandpass'; k.frequency.setValueAtTime(f, t); if (to) k.frequency.exponentialRampToValueAtTime(to, t + dur); k.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .25)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); n.connect(k); k.connect(g); g.connect(snd.out); n.start(t, Math.random() * .5); n.stop(t + dur + .02); }
  const note = (f, at, dur, vol, type) => snd.tone({ f, at, dur, vol, type: type || 'sine' }), SC = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const SFX = {
    summon(d) { [0, 1, 2, 3, 4].forEach(i => note(SC[i] * 1.5, i * d / 6, .5, .07)); puff(300, 1.4, d, .35, 0, 2600); note(98, 0, d, .12); },
    pull() { puff(900, .8, .16, .5, 0, 2400); }, page() { for (let i = 0; i < 5; i++) puff(2600 + i * 200, 1.2, .1, .28, .25 + i * .13); }, whoosh() { puff(500, .7, .38, .7, 0, 1700); }, flap() { puff(420, 1.1, .12, .45, 0, 200); puff(480, 1.1, .12, .3, .14, 220); },
    thud(v) { note(92, 0, .16, .55 * v); puff(260, .8, .1, .8 * v); }, slot() { note(130, 0, .12, .4); puff(700, 1, .07, .6); note(784, .05, .5, .07); note(1175, .1, .6, .05); }, catch(n) { const f = SC[Math.min(n - 1, 7)]; note(f, 0, .22, .3, 'triangle'); note(f * 1.5, .07, .35, .16); puff(1800, 1, .1, .3); },
    chime() { [1, 2.01, 2.99, 4.2].forEach((m, i) => note(523 * m, i * .012, 1.6 - i * .3, .22 / (i + 1))); note(784, .16, 1.4, .14); }, bell() { [1, 2.4, 3.9, 5.4].forEach((m, i) => note(196 * m, 0, 2.6 - i * .5, .4 / (i + 1))); }, tick() { note(1568, 0, .05, .12, 'square'); }, no() { note(196, 0, .12, .2, 'triangle'); note(165, .1, .16, .2, 'triangle'); },
    win() { [0, 2, 3, 5, 7].forEach((k, i) => { note(SC[k], i * .11, .7, .22, 'triangle'); note(SC[k] / 2, i * .11, .7, .1); }); }, lose() { [392, 349, 311, 262].forEach((f, i) => note(f, i * .2, .5, .18, 'triangle')); }
  };
  const sfx = {}; Object.keys(SFX).forEach(k => { sfx[k] = v => { if (awake && !snd.muted() && !TEST) try { SFX[k](v === undefined ? 1 : v); } catch (e) { /* 沒有聲音不影響玩 */ } }; });

  /* 風：會動的東西帶起來的氣流，推蠟燭、推吊燈 */
  const winds = []; const gust = (p, v, r) => { if (winds.length < 6) winds.push({ p, v, r }); };

  /* ── 鏡頭 ── */
  const S = { x: 0, z: 5.6, yaw: 0, pitch: .06, go: null, vx: 0, vz: 0 }, keys = new Set();
  function keep() { const lim = A - 1.75; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, d = S.x * Math.sin(a) - S.z * Math.cos(a) - lim; if (d > 0) { S.x -= Math.sin(a) * d; S.z += Math.cos(a) * d; } } const r = Math.hypot(S.x, S.z); if (r < 1.35) { if (r < .01) S.z = 1.35; else { S.x *= 1.35 / r; S.z *= 1.35 / r; } } }
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  function go(x, z, yaw, pitch, then) {
    const s = { x: S.x, z: S.z, yaw: S.yaw, pitch: S.pitch }, dy = yaw == null ? 0 : wrap(yaw - S.yaw), dist = Math.hypot(x - s.x, z - s.z), t = PK.clamp(((s.x - 0) * (s.x - x) + s.z * (s.z - z)) / (dist * dist || 1), 0, 1), near = Math.hypot(s.x + (x - s.x) * t, s.z + (z - s.z) * t), side = near < 1.8 ? 1.9 - near : 0, nx = -(z - s.z) / (dist || 1), nz = (x - s.x) / (dist || 1);
    S.go = { k: 0, ms: RM() ? 1 : PK.clamp(500 + dist * 170 + Math.abs(dy) * 180, 500, 1900), f(k) { const e = k * k * (3 - 2 * k), b = Math.sin(e * Math.PI) * side; S.x = s.x + (x - s.x) * e + nx * b; S.z = s.z + (z - s.z) * e + nz * b; if (yaw != null) { S.yaw = s.yaw + dy * e; S.pitch = s.pitch + ((pitch || 0) - s.pitch) * e; } }, then };
  }
  let here = -1;
  function toWing(i, b) { S.zt = 1; const w = wings[i], d = innerWidth < innerHeight ? 3.15 : 4.05, r = A - d, off = b ? clamp((b.pos.x - w.g.position.x) * Math.cos(w.th) + (b.pos.z - w.g.position.z) * Math.sin(w.th), -1.9, 1.9) : 0; here = i; marks(); go(Math.sin(w.th) * r + Math.cos(w.th) * off, -Math.cos(w.th) * r + Math.sin(w.th) * off, -w.th, b ? Math.atan2(b.pos.y - EYE, d) * .7 : .1); }

  /* ── 燈與提示 ── */
  const lit = i => wings[i].list.some(p => read.has(p.dir)), count = () => wings.filter((_, i) => lit(i)).length;
  const btn = wings.map((w, i) => { const b = el('button', { type: 'button', onclick: () => { if (cur) putBack(); toWing(i); } }, w.name); $('wings').append(b); return b; });
  function marks() { btn.forEach((b, i) => { b.classList.toggle('lit', lit(i)); b.setAttribute('aria-label', `${wings[i].name}，${wings[i].list.length} 本，燈${lit(i) ? '亮著' : '還沒亮'}`); if (i === here) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); }
  function hint(t, ms) { $('hint').textContent = t; $('hint').style.opacity = 1; clearTimeout(hint.t); if (ms) hint.t = setTimeout(() => { $('hint').style.opacity = 0; }, ms); }
  let dome = 0, domeTo = 0, finale = 0; const later = []; const after = (s, f) => later.push({ s: RM() ? 0 : s, f });
  function lamps(first) { wings.forEach((w, i) => { const on = lit(i) ? 1 : 0; if (first) { w.to = w.v = on; } else if (on && !w.to && !w.busy) ignite(w); }); if (first) dome = domeTo = count() === 7 ? 1 : 0; marks(); }
  function ignite(w) {                                            /* 書裡的光飛上去，燈才亮 */
    w.busy = true; const a = new V3(S.x - Math.sin(S.yaw) * 1.1, EYE - .1, S.z - Math.cos(S.yaw) * 1.1); if (!RM()) for (let i = 0; i < 6; i++) after(i * .09, () => FX.emit(phone ? 26 : 60, { x: a.x, y: a.y, z: a.z, spread: .5, speed: 1.2, vy: .7, life: 2, size: .06, to: w.at }));
    after(1.25, () => { w.to = 1; w.busy = false; w.fl = 1; sfx.chime(); w.vz += 1.6; w.vx += .7; FX.post.pulse = 1; FX.emit(phone ? 60 : 170, { x: w.at.x, y: w.at.y, z: w.at.z, spread: .2, speed: 2.8, life: 1.7, size: .055 }); if (count() === 7 && !domeTo) after(1.2, openDome); else if (q > 2) after(1.4, bakeEnv); });
  }
  function openDome() { go(0, 3, 0, 1.0); hint('七盞燈都亮了。抬頭看。', 9000); cDk = 1; for (let i = 0; i < 7; i++) after(.3 + i * .16, () => { const w = wings[i]; w.fl = 1; FX.emit(phone ? 24 : 60, { x: w.at.x, y: w.at.y, z: w.at.z, spread: .3, speed: .8, life: 2.4, size: .07, to: new V3(0, CEIL - .5, 0) }); }); after(2.6, () => { domeTo = 1; FX.post.pulse = 1; }); after(6, () => { cDk = 0; bakeEnv(); }); }
  let news = '';
  function markRead(p) { if (read.has(p.dir)) return; const n = count(); read.add(p.dir); store.set('read', [...read]); const b = bookOf.get(p.dir); if (b) place(b, b.st); if (count() > n) news = b.wi; }

  /* ── 書裡傳來的話：合上書之後才兌現（讀的時候 3D 是停著的） ── */
  let inside = '', wasNew = false, wish = { cast: [], say: '', gift: null }, storm = 0, dark = 0;
  const SPELL = {
    wind() { storm = 2.6; }, float() { bodies.forEach((o, i) => after(i * .05, () => lift(o))); }, dim() { dark = 3; },
    swing() { wings.forEach(w => { w.vz += 2.6; w.vx += .9; if (w.to) w.fl = 1; }); },
    sparks() { wings.forEach((w, i) => after(i * .12, () => FX.emit(phone ? 24 : 70, { x: w.at.x, y: w.at.y, z: w.at.z, spread: .3, speed: 2.2, life: 1.8, size: .05 }))); }
  };
  const words = (s, n) => [...String(s == null ? '' : s)].slice(0, n).join('');
  function hear(d, v) {
    if (d === 'hello') return frame.contentWindow.postMessage({ library: 'state', v: { read: read.size, total: ALL.length, lamps: count(), first: wasNew, kept: gifts.some(g => g.dir === inside) } }, '*');
    if (d === 'cast') { if (Object.hasOwn(SPELL, v) && !wish.cast.includes(v)) wish.cast.push(v); } else if (d === 'say') wish.say = words(v, 60); else if (d === 'close') shut();
    else if (d === 'leave' && v && byDir.has(inside)) wish.gift = { dir: inside, emoji: words(v.emoji, 4) || '🎁', name: words(v.name, 16), say: words(v.say, 60) };
  }
  function grant() {
    const w = wish; wish = { cast: [], say: '', gift: null }; w.cast.forEach((k, i) => after(.9 + i * .8, SPELL[k]));
    if (w.gift) { const old = gifts.findIndex(g => g.dir === w.gift.dir), fresh = old < 0; if (!fresh) gifts.splice(old, 1, w.gift); else gifts.unshift(w.gift); store.set('gifts', gifts); setGifts(); if (fresh) { const p = gProp[0].at; after(.5, () => FX.emit(phone ? 40 : 120, { x: S.x, y: EYE, z: S.z, spread: .5, speed: .8, life: 2, size: .05, to: p, color: [.55, .85, 1.5] })); if (!w.say) w.say = `你把「${w.gift.name}」留在窗台上了。`; } }
    return w.say;
  }

  /* ── 拿書、翻開、放回、丟出去 ── */
  let cur = null, mode = '', mt0 = 0, opening = null, reading = false, frame = null, target = null; const V = new V3(), want = new V3(), wantQ = new T.Quaternion(), shelfQ = new T.Quaternion(), tE = new T.Euler(), tQ = new T.Quaternion(), grab = { on: false, x: 0, y: 0 };
  const slot = (b, d) => want.copy(b.pos).addScaledVector(b.out, d), qShelf = b => shelfQ.setFromEuler(tE.set(0, -b.th + Math.PI / 2, 0));
  /* 書回家：打個轉、劃一道弧線、對準空格推進去。每本各自走，不會因為拿了別本就瞬間消失 */
  function home(g, b, quick) {
    const front = b.pos.clone().addScaledVector(b.out, .55), d = g.position.distanceTo(front), i = homing.findIndex(o => o.g === g); if (i >= 0) homing.splice(i, 1)[0].B.forEach(unband);
    homing.push({ g, b, t: 0, dur: RM() ? .01 : clamp(.75 + d * .1, .85, 1.7) * (quick ? .8 : 1), p: [g.position.clone(), g.position.clone().add(new V3(b.out.x * .3, .45 + d * .13, b.out.z * .3)), front.clone().addScaledVector(b.out, .9 + d * .1).add(new V3(0, .3, 0)), front], q: g.quaternion.clone(), s0: g.scale.x, ring: false, B: RM() ? [] : [band(), quick ? null : band()].filter(Boolean) });
  }
  function homeStep(dt) {
    for (let i = homing.length - 1; i >= 0; i--) {
      const o = homing[i], b = o.b, g = o.g, u = g.userData; o.t += dt; if (u.k > 0) u.open(Math.max(0, u.k - dt * 2.8), dt); else if (u.fl) { u.fl = 0; u.open(0); } const k = clamp(o.t / o.dur, 0, 1), e = k * k * (3 - 2 * k), m = 1 - e, s1 = b.h / (BH + .04);
      if (k < 1) {
        g.position.set(0, 0, 0).addScaledVector(o.p[0], m * m * m).addScaledVector(o.p[1], 3 * m * m * e).addScaledVector(o.p[2], 3 * m * e * e).addScaledVector(o.p[3], e * e * e); g.quaternion.copy(o.q).slerp(qShelf(b), Math.min(1, e * 1.15)); g.quaternion.premultiply(tQ.setFromAxisAngle(up3, Math.sin(e * Math.PI) * 1.2 + (1 - e) * e * 6)); g.scale.setScalar(o.s0 + (s1 - o.s0) * Math.min(1, e * 1.4)); braid(o.B, o.p, e, .5, .3, Math.min(1, k * 5) * 1.9);
        if (Math.random() < dt * (phone ? 30 : 70)) FX.emit(1, { x: g.position.x, y: g.position.y, z: g.position.z, spread: .28, speed: .18, life: 1, size: .042 }); if (!o.ring && k > .5) { o.ring = true; cS.scale.setScalar(1 + Math.min(8, g.position.distanceTo(cam.position)) * .06); cS.position.copy(b.pos).addScaledVector(b.out, .24); cS.rotation.set(0, -b.th, 0); cSt = .9; }
      } else {
        const j = clamp((o.t - o.dur) / .24, 0, 1); braid(o.B, o.p, 1, .5 * (1 - j) + .01, .3, (1 - j) * 1.9); g.quaternion.copy(qShelf(b)); g.scale.setScalar(s1); g.position.copy(slot(b, .55 * (1 - j * j)));
        if (j >= 1) { homing.splice(i, 1); o.B.forEach(unband); free(g); place(b, 'home'); sfx.slot(); if (!RM()) { FX.emit(22, { x: b.pos.x + b.out.x * .26, y: b.pos.y, z: b.pos.z + b.out.z * .26, spread: .3, speed: .6, life: .8, size: .035 }); const h = b.im.userData.hot; h.value = b.ai; after(.4, () => { if (h.value === b.ai && hov !== b) h.value = -1; }); } }
      }
    }
  }
  /* ── 召喚：伸手拿不到的書用叫的。一條光線甩過去纏住牠，牠在架上掙一下、背後開出法陣，再拖著兩股光帶繞進手裡 ── */
  const bands = Array.from({ length: phone ? 4 : 8 }, () => { const m = FX.ribbon(.085); scene.add(m); return m; }), band = () => { const m = bands.find(b => !b.userData.used); if (m) { m.userData.used = true; m.userData.tail.value = 1; m.userData.k.value = 0; m.visible = true; } return m; }, unband = m => { if (m) { m.userData.used = false; m.visible = false; } };
  const lashes = [], bez = (P, e, o) => { const m = 1 - e; return o.set(0, 0, 0).addScaledVector(P[0], m * m * m).addScaledVector(P[1], 3 * m * m * e).addScaledVector(P[2], 3 * m * e * e).addScaledVector(P[3], e * e * e); }, palm = new V3(), sA = new V3(), sB = new V3(), sC = new V3();
  const hand = () => { const f = Math.tan(cam.fov * Math.PI / 360); return palm.set((innerWidth > 760 ? -.3 : .1) * cam.aspect * f, -1.06 * f, -1).applyMatrix4(cam.matrixWorld); };
  /* 兩股光帶繞著路徑打轉；e 是頭的位置，len 是尾巴多長 */
  function braid(B, P, e, len, rad, k) { B.forEach((m, i) => { if (!m) return; m.userData.k.value = k; m.userData.draw((u, o) => { const x = Math.max(0, e - len * (1 - u)); bez(P, x, o); bez(P, Math.min(1, x + .02), sA); sA.sub(o); if (sA.lengthSq() < 1e-8) sA.set(0, 0, 1); sA.normalize(); sB.crossVectors(sA, up3).normalize(); sC.crossVectors(sB, sA); const a = x * 15 + i * Math.PI - time * 3, r = rad * (.35 + .65 * Math.sin(Math.min(1, x * 1.1) * Math.PI)) * (1.25 - u * .6); o.addScaledVector(sB, Math.cos(a) * r).addScaledVector(sC, Math.sin(a) * r); }, cam); }); }
  /* 手到書之間的光線；k 是伸出去多少 */
  function lash(m, to, k, v) { const h = hand(), d = h.distanceTo(to); m.userData.tail.value = 0; m.userData.k.value = v; m.userData.draw((u, o) => { const x = u * k, w = Math.sin(x * Math.PI) * (.06 + d * .022); o.copy(h).lerp(to, x); o.y += Math.sin(x * Math.PI) * d * .09 + Math.sin(x * 13 - time * 24) * w * .55; o.x += Math.cos(x * 11 - time * 19) * w * .5; }, cam); }
  let call = null;
  function summon(b, own) {
    const d = held.position.distanceTo(cam.position), F = cam.getWorldDirection(new V3()), side = new V3(F.z, 0, -F.x).normalize().multiplyScalar(Math.random() < .5 ? -1 : 1), p0 = own ? held.position.clone() : b.pos.clone().addScaledVector(b.out, .5), c = new T.Color(look(b.p)[2]), col = [.5 + c.r * 1.4, .38 + c.g * 1.4, .24 + c.b * 1.4]; endCall();
    call = { b, own, d, a: own ? .14 : clamp(.18 + d * .035, .22, .5), t: clamp(.42 + d * .085, .55, 1.3), P: [p0, p0.clone().addScaledVector(own ? side : b.out, 1 + d * .16).add(new V3(0, .35 + d * .05, 0)), new V3(), new V3()], swing: side.multiplyScalar((.5 + d * .13) * clamp(cam.aspect * .75, .25, 1)), B: [band(), band()], L: band(), col, q: held.quaternion.clone(), s: held.scale.x, off: false, near: own ? [] : books.filter(o => o !== b && o.st === 'home' && o.wi === b.wi && o.pos.distanceTo(b.pos) < .75).slice(0, 14) }; mode = 'summon';
    call.B.forEach((m, i) => m && m.userData.c.value.set(...(i ? [1.1, 1.5, 2.6] : [2.6, 1.35, .42]))); if (call.L) call.L.userData.c.value.set(2.4, 1.5, .6); if (!own) { cS.position.copy(b.pos).addScaledVector(b.out, .3); cS.rotation.set(0, -b.th, 0); cS.scale.setScalar(1 + d * .11); cSt = call.a + .75; } sfx.summon(call.a + call.t);
    return call.a + call.t;
  }
  function settle(o) { o.near.forEach(n => { if (n.st === 'home') { n.im.setMatrixAt(n.i, n.home); n.im.instanceMatrix.needsUpdate = true; } }); o.near = []; }
  function endCall() { if (!call) return; const o = call; call = null; settle(o); o.fade = 1; lashes.push(o); }
  function callStep(dt) {
    const o = call, b = o.b, k = clamp(mt0 / o.a, 0, 1), f = clamp((mt0 - o.a) / o.t, 0, 1), s1 = innerWidth > 760 ? .82 : .62; o.e = 0;
    if (k < 1) {                                                /* 纏住、掙一下 */
      if (o.L) lash(o.L, held.position, Math.min(1, k * 1.7), .5 + k); const u = clamp((k - .4) / .6, 0, 1), j = Math.sin(time * 62) * .02 * u; if (!o.own) { held.position.copy(b.pos).addScaledVector(b.out, .06 + u * u * .44); held.position.y += Math.cos(time * 71) * .008 * u; held.quaternion.copy(o.q); held.rotateY(j * 5); held.rotateX(j * 2.5); }
      o.near.forEach(n => { const w = Math.sin(time * 55 + n.n * 2) * .012 * u, z = .05 * u * (1 - n.pos.distanceTo(b.pos) / .8); mt.copy(n.home).premultiply(m2.makeTranslation(b.out.x * z - b.out.z * w, 0, b.out.z * z + b.out.x * w)); n.im.setMatrixAt(n.i, mt); n.im.instanceMatrix.needsUpdate = true; });
      if (Math.random() < dt * (phone ? 40 : 110)) { const a = Math.random() * TAU; FX.emit(1, { x: held.position.x + b.out.x * .3 - b.out.z * Math.cos(a) * .7, y: held.position.y + Math.sin(a) * .7, z: held.position.z + b.out.z * .3 + b.out.x * Math.cos(a) * .7, spread: .05, speed: .05, life: .5, size: .05, to: held.position, color: o.col }); } return;
    }
    if (!o.off) { o.off = true; settle(o); o.P[0].copy(held.position); FX.emit(phone ? 30 : 80, { x: held.position.x, y: held.position.y, z: held.position.z, spread: .35, speed: 1.5, vx: b.out.x * 1.5, vz: b.out.z * 1.5, life: 1.1, size: .055, color: o.col }); FX.post.pulse = Math.max(FX.post.pulse, .22); }
    const e = Math.pow(f, 1.7) / (Math.pow(f, 1.7) + Math.pow(1 - f, 1.35)); o.P[3].copy(holdAt(false)); o.P[2].copy(cam.getWorldDirection(sA)).multiplyScalar(1.6 + o.d * .16).add(cam.position).add(o.swing); o.P[2].y += .15; cl.copy(held.position); bez(o.P, e, held.position); V.copy(held.position).sub(cl).divideScalar(Math.max(dt, .001)); o.e = e;
    wantQ.setFromEuler(tE.set(0, .3, 0)).premultiply(cam.quaternion); held.quaternion.copy(o.q).slerp(wantQ, e * e * (3 - 2 * e)); held.quaternion.premultiply(tQ.setFromAxisAngle(up3, (1 - e) * (1 - e) * e * 22)); held.rotateZ(Math.sin(e * Math.PI) * .7); held.scale.setScalar(o.s + (s1 - o.s) * e);
    braid(o.B, o.P, e, .6, .42, 2.4); if (o.L) { if (f < .8) lash(o.L, held.position, 1, (1 - f / .8) * 1.1); else o.L.userData.k.value = 0; } gust(held.position, V, 1.7); if (Math.random() < dt * 200) FX.emit(phone ? 1 : 2, { x: held.position.x, y: held.position.y, z: held.position.z, spread: .22, speed: .25, life: 1, size: .042, color: Math.random() < .5 ? o.col : undefined });
    if (f >= 1) { V.clampLength(0, 2.2); endCall(); mode = 'hold'; mt0 = 0; sfx.catch(1); FX.emit(phone ? 30 : 70, { x: held.position.x, y: held.position.y, z: held.position.z, spread: .3, speed: 1.2, life: 1, size: .04, color: o.col }); }
  }
  /* 收尾：光帶追上來之後淡掉；夜班抓書也用同一條光線 */
  function lashStep(dt) { for (let i = lashes.length - 1; i >= 0; i--) { const o = lashes[i]; o.fade -= dt * (o.g ? 2.6 : 2.4); if (o.fade <= 0) { lashes.splice(i, 1); (o.g ? [o.L] : [...o.B, o.L]).forEach(unband); continue; } if (o.g) lash(o.L, o.g.position, 1, o.fade * 1.4); else { if (o.L) o.L.userData.k.value = 0; if (o.e) braid(o.B, o.P, o.e, .6 * o.fade, .42, o.fade * 2.4); else o.B.forEach(m => m && (m.userData.k.value = 0)); } } }
  function snatch(g) { const L = band(); if (L && !RM()) { L.userData.c.value.set(1.1, 1.6, 2.6); lashes.push({ g, L, fade: 1 }); } else unband(L); }
  const holdAt = op => { const f = Math.tan(cam.fov * Math.PI / 360), w = innerWidth > 760; return want.set(w && !op ? -.53 * cam.aspect * f : 0, w || op ? -.02 : .3, -1.55).applyMatrix4(cam.matrixWorld); };
  const near = b => Math.hypot(b.pos.x - S.x, b.pos.z - S.z) < 2.5 && b.pos.y < 2.7;
  /* 書回去的格子不在眼前時，轉過去看著牠回家 */
  function watch(b) { const dx = b.pos.x - S.x, dz = b.pos.z - S.z, y = Math.atan2(-dx, -dz), p = Math.atan2(b.pos.y - EYE, Math.hypot(dx, dz)) * .7; S.zt = 1; if (Math.abs(wrap(y - S.yaw)) > .42) go(S.x, S.z, y, p); }
  function letGo() { endCall(); if (cur) { home(held, cur); cur = null; } mode = ''; }
  function pick(b, src, own) {
    if (reading) return; $('tip').classList.remove('on'); hover(null); letGo(); let ms = 620; cur = target = b; place(b, 'gone'); held = own || take(); const u = held.userData; u.set(b.p); u.open(0); V.set(0, 0, 0); mt0 = 0;
    const far = !src && !RM() && (own ? own.position.distanceTo(cam.position) > 2.2 : !near(b)); if (!own && !src) { held.position.copy(b.pos); held.quaternion.copy(qShelf(b)); held.scale.setScalar(b.h / (BH + .04)); } if (far) ms = summon(b, !!own) * 1000 + 120; else sfx.pull();
    if (far) { /* 召喚中，由 callStep 接手 */ } else if (own) mode = 'hold'; else if (src) { held.position.copy(src.position); held.quaternion.copy(src.quaternion); held.scale.copy(src.scale); mode = 'hold'; } else { held.position.copy(b.pos); held.quaternion.copy(qShelf(b)); held.scale.setScalar(b.h / (BH + .04)); mode = 'slide'; cS.scale.setScalar(1); cS.position.copy(b.pos).addScaledVector(b.out, .24); cS.rotation.set(0, -b.th, 0); cSt = 1.3; const c = new T.Color(look(b.p)[2]); FX.emit(46, { x: b.pos.x + b.out.x * .25, y: b.pos.y, z: b.pos.z + b.out.z * .25, spread: .4, speed: .7, vy: .3, life: 1.3, size: .045, color: [.5 + c.r, .35 + c.g, .2 + c.b] }); }
    const w = wings[b.wi]; $('cM').textContent = `${+b.p.date.slice(5, 7)} 月 ${+b.p.date.slice(8)} 日，${w.name}` + (read.has(b.p.dir) ? '，讀過了' : ''); $('cT').textContent = b.p.title; $('cD').textContent = b.p.desc; document.body.classList.add('is-hold'); $('hint').style.opacity = 0; cHto = 1;
    const mine = held; setTimeout(() => { if (cur === b && held === mine && mode !== 'open') { $('card').classList.add('on'); $('cT').focus({ preventScroll: true }); if (look(b.p)[7]) hint('「' + look(b.p)[7] + '」', 6000); else if (world && !store.get('threw', false)) hint('也可以抓著書甩出去。', 4500); } }, RM() ? 0 : ms);
  }
  function drop() { endCall(); $('card').classList.remove('on'); document.body.classList.remove('is-hold', 'is-open'); cHto = 0; grab.on = false; cur = null; $('view').focus({ preventScroll: true }); }
  function putBack() { if (!cur) return; const b = cur; drop(); mode = ''; home(held, b); watch(b); }
  function toss(vx, vy, vz) {
    if (!world || !cur) return; const bk = cur, g = held; drop(); mode = ''; sfx.whoosh(); store.set('threw', true); const s = held.scale.x, b = new C.Body({ mass: 1, linearDamping: .04, angularDamping: .08, sleepSpeedLimit: .3, sleepTimeLimit: .5 }); b.addShape(new C.Box(new C.Vec3(BW / 2 * s, BH / 2 * s, (BD / 2 + .02) * s))); b.position.copy(held.position); b.quaternion.copy(held.quaternion); b.velocity.set(vx, vy, vz); b.angularVelocity.set((Math.random() - .5) * 5 - vz * .5, (Math.random() - .5) * 5, (Math.random() - .5) * 4 - vx * .6); world.addBody(b); airborne.push({ b, bk, g, t: 0 });
    b.addEventListener('collide', e => { const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v > .8) sfx.thud(Math.min(1, v / 6)); if (v > 1.6) FX.emit(Math.min(40, v * 7 | 0), { x: b.position.x, y: Math.max(.05, b.position.y - .1), z: b.position.z, spread: .3, speed: v * .22, life: .8, size: .035, color: [.8, .66, .45] }); });
  }
  function openBook() {
    if (!cur || reading || mode === 'open') return; reading = true; $('card').classList.remove('on'); document.body.classList.add('is-open'); $('hint').style.opacity = 0; const p = cur.p, F = $('fade'); F.style.background = '#fff4d8'; F.style.transition = ''; mode = 'open'; mt0 = 0; sfx.page(); FX.setGlyphs(p.title + p.desc);
    opening = () => { F.style.opacity = 1; frame = el('iframe', { name: 'library', title: p.title, src: href(p), allow: 'autoplay; fullscreen; clipboard-write' }); $('rT').textContent = p.title; $('rA').href = href(p); $('read').append(frame); $('read').hidden = false; inside = p.dir; wasNew = !read.has(p.dir); markRead(p); $('shut').focus(); frame.onload = () => { F.style.transition = 'opacity .45s'; F.style.opacity = 0; frame && frame.focus(); }; setTimeout(() => { F.style.opacity = 0; }, 2500); };
  }
  function shut() {
    if (!frame) return; frame.remove(); frame = null; $('read').hidden = true; $('fade').style.transition = ''; $('fade').style.opacity = 0; reading = false; last = 0; skip = 30; FX.glyphs.visible = false; const w = news === '' ? null : wings[news]; news = ''; { const b = cur; drop(); mode = ''; home(held, b); if (!w) watch(b); } const said = grant();
    if (w) { hint(`〈${w.name}〉的燈亮了${count() < 7 ? `，還差 ${7 - count()} 盞` : ''}。`, 6500); here = wings.indexOf(w); const r = A - 4.3; go(Math.sin(w.th) * r, -Math.cos(w.th) * r, -w.th, .42); } if (said) { if (w) after(4.5, () => hint(said, 8000)); else hint(said, 8000); } lamps();
  }
  addEventListener('message', e => { if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.library) return; if (e.data.library !== 'page') return hear(e.data.library, e.data.v); const dir = [...byDir.keys()].find(d => decodeURIComponent(String(e.data.href)).includes('/' + d + '/')); if (!dir) return shut();   /* 在書裡點了別的書也算讀到；回首頁就是合上 */
    $('rT').textContent = byDir.get(dir).title; $('rA').href = href(byDir.get(dir)); if (dir !== inside) { inside = dir; wasNew = !read.has(dir); } markRead(byDir.get(dir)); });
  $('open').onclick = openBook; $('back').onclick = putBack; $('shut').onclick = shut;

  /* ── 逃走的書：拍翅膀才有升力。calm 慢慢飛、shy 你靠近就閃、fast 飛得快 ── */
  let nextEsc = 9; const tmp = new V3(), up3 = new V3(0, 1, 0), fA = new V3(), KIND = { calm: { sp: 1, c: [.5, .8, 1.5] }, shy: { sp: 1.1, c: [1.5, .55, 1] }, fast: { sp: 1.75, c: [1.5, 1, .35] } };
  function release(b, kind) {
    const g = take(), k = KIND[kind] ? kind : 'calm'; place(b, 'gone'); g.userData.set(b.p); g.scale.setScalar(.46); g.position.copy(b.pos).addScaledVector(b.out, .5); g.quaternion.copy(qShelf(b)); g.userData.fl = 1; const n = swarm.length;
    const f = { g, b, kind: k, v: b.out.clone().multiplyScalar(2.2).setY(.8), t: Math.random() * 20, ph: Math.random() * 6, r: 2.9 + Math.random() * 1.7, h: 2.2 + Math.random() * 1.6, w: (.26 + Math.random() * .16) * (n % 2 ? 1 : -1), cool: 0 }; swarm.push(f); FX.emit(40, { x: g.position.x, y: g.position.y, z: g.position.z, spread: .4, speed: .9, life: 1.2, size: .045, color: KIND[k].c }); return f;
  }
  function escape() { const L = books.filter(b => !read.has(b.p.dir) && b.st === 'home' && b.p !== ALL[0]); if (!L.length) return; const f = release(L[Math.floor(Math.random() * L.length)], swarm.length ? 'shy' : 'calm'); sfx.flap(); if (!cur && !reading && !escape.told) { escape.told = 1; hint('有書自己飛走了。點牠，把牠抓回來。', 6500); } return f; }
  function flyStep(dt) {
    if (!night.on && $('result').hidden && !RM()) { nextEsc -= dt; if (nextEsc < 0 && swarm.length < (phone ? 2 : 3)) { escape(); nextEsc = 16 + Math.random() * 16; } }
    swarm.forEach((f, i) => {
      const g = f.g, v = f.v, K = KIND[f.kind]; f.t += dt * K.sp; f.cool -= dt; const a = f.t * f.w, r = f.r + Math.sin(f.t * .5 + i) * .9, climb = f.h + Math.sin(f.t * .9) * .7 - g.position.y, hz = clamp((1.5 + climb * 1.6) * K.sp, .25, 4.2); f.ph += dt * hz * TAU; const q = .32 + Math.sin(f.ph) * .62, vq = Math.cos(f.ph) * .62 * hz * TAU;
      tmp.set(Math.cos(a) * r, 0, Math.sin(a) * r).sub(g.position); v.x += (tmp.x * 1.5 - v.x * 1.3) * K.sp * dt; v.z += (tmp.z * 1.5 - v.z * 1.3) * K.sp * dt; tmp.copy(g.position).sub(cam.position); let d = tmp.length(); if (d < 2.4) v.addScaledVector(tmp, (2.4 - d) * 5 * dt / (d + .1));
      swarm.forEach(o => { if (o === f) return; tmp.copy(g.position).sub(o.g.position); d = tmp.length(); if (d < 1.1) v.addScaledVector(tmp, (1.1 - d) * 6 * dt / (d + .05)); });
      if (f.kind === 'shy' && f.cool < 0 && d > 0) { tmp.copy(g.position).sub(cam.position); const near = tmp.length(); if (f.scare || near < 2.9) { f.scare = 0; f.cool = 2.4; fA.set(-tmp.z, .7 * near, tmp.x).normalize().multiplyScalar((Math.random() < .5 ? -1 : 1) * 4.2); fA.y = Math.abs(fA.y) * .7; v.add(fA); FX.emit(14, { x: g.position.x, y: g.position.y, z: g.position.z, spread: .3, speed: .8, life: .8, size: .04, color: K.c }); } }
      v.y += (-2.2 + Math.max(0, -vq) * .5 * hz * .32 + climb * 1.4 - v.y * 1.5) * dt; g.position.addScaledVector(v, dt); g.position.y = clamp(g.position.y, .6, 7);
      fA.copy(v).setY(v.y * .5); if (fA.lengthSq() > .01) { const z = fA.normalize(), x = tmp.crossVectors(up3, z).normalize(), y = new V3().crossVectors(z, x); tQ.setFromRotationMatrix(mt.makeBasis(x.clone().negate(), z, y)); g.quaternion.slerp(tQ, 1 - Math.exp(-dt * 5)); } g.userData.flap(q, vq, dt);
      if (Math.random() < dt * (phone ? 10 : 24)) FX.emit(1, { x: g.position.x, y: g.position.y - .05, z: g.position.z, spread: .3, speed: .15, life: 1.4, size: .05, color: K.c }); if (i < 3) gust(g.position, v, 1.5);
    });
  }
  /* 丟出去的書：落地後自己回家 */
  function airStep(dt) { for (let i = airborne.length - 1; i >= 0; i--) { const o = airborne[i]; o.t += dt; o.g.position.copy(o.b.position); o.g.quaternion.copy(o.b.quaternion); gust(o.g.position, o.b.velocity, 1.6); if ((o.t > 1.2 && o.b.sleepState === 2) || o.t > 4.5) { airborne.splice(i, 1); world.removeBody(o.b); home(o.g, o.bk); if (!cur && !reading) watch(o.bk); FX.emit(50, { x: o.g.position.x, y: o.g.position.y, z: o.g.position.z, spread: .5, speed: .9, vy: 1, life: 1.3, size: .05 }); } } }

  /* ── 點選 ── */
  const ray = new T.Raycaster(), nd = new T.Vector2(); let hov = null;
  function aim(e) {
    nd.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(nd, cam); let best = null; const near = (h, v) => { if (h && (!best || h.distance < best.d)) best = Object.assign({ d: h.distance }, v); };
    if (cur && held.visible && ray.intersectObject(held, true)[0]) return { held: true }; { let f = null, d = 1e9; swarm.forEach(o => { if (ray.ray.distanceToPoint(o.g.position) < (night.on ? .42 : .5)) { const z = o.g.position.distanceTo(cam.position); if (z < d) { d = z; f = o; } } else if (o.kind === 'shy' && ray.ray.distanceToPoint(o.g.position) < .75) o.near = 1; }); if (f) return { fly: f }; }
    near(ray.intersectObject(feature, true)[0], { feat: true }); meshes.forEach(m => { const h = ray.intersectObject(m)[0]; near(h, h && { b: m.userData.list[h.instanceId] }); }); wings.forEach((w, i) => { near(ray.intersectObject(w.g.children.find(c => c.userData.wing === i))[0], { wing: i }); if (ray.ray.distanceToPoint(w.at) < .26) near({ distance: w.at.distanceTo(cam.position) }, { lamp: w }); }); if (loose) { const h = ray.intersectObject(loose)[0]; near(h, h && { obj: bodies[h.instanceId] }); near(ray.intersectObject(globe.m)[0], { obj: globe }); } gProp.forEach(p => { if (ray.ray.distanceToPoint(p.at) < .15) near({ distance: p.at.distanceTo(cam.position) - .3 }, { gift: p }); }); near(ray.intersectObject(ped, true)[0], {}); const f = ray.intersectObject(floor)[0]; near(f, f && { floor: f.point }); return best || {};
  }
  function hover(b) { if (hov === b) return; if (hov && hov.st === 'hot') { place(hov, 'home'); hov.im.userData.hot.value = -1; } hov = b; if (b && b.st === 'home') { place(b, 'hot'); b.im.userData.hot.value = b.ai; } }
  /* 操作說明：第一次進來就亮著，走過也看過四周之後自己收起來；右上角「？」隨時能再開 */
  const used = {}; function guide(v) { const g = $('guide'), on = v === undefined ? g.hidden : v; g.hidden = !on; $('help').setAttribute('aria-expanded', String(on)); if (!on) store.set('guide', true); used.done = 1; } $('help').onclick = () => guide(); $('gX').onclick = () => { guide(false); view.focus({ preventScroll: true }); }; $('guide').classList.toggle('is-touch', phone);
  if (!store.get('guide', false)) { $('guide').hidden = false; $('help').setAttribute('aria-expanded', 'true'); const w = setInterval(() => { if (used.done) return clearInterval(w); if (used.walk && used.look && !$('guide').hidden) { clearInterval(w); setTimeout(() => { if (!used.done) { guide(false); hint('操作說明收起來了，按「？」可以再看。', 4000); } }, 5000); } }, 1000); }
  const view = $('view'), tip = $('tip'); let down = null, point = null;
  function show(e) { const h = reading ? {} : aim(e); hover(h.b || null); view.classList.toggle('is-hit', !!(h.b || h.fly || h.feat || h.held || h.lamp || h.obj || h.gift || h.wing != null)); const t = h.b ? h.b.p.title : h.feat ? '最新的一本：' + ALL[0].title : h.fly ? h.fly.b.p.title : h.gift ? h.gift.o.name : ''; tip.classList.toggle('on', !!t); if (t) { tip.textContent = t; tip.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 270)}px,${e.clientY + 18}px)`; } }
  view.addEventListener('pointerdown', e => { const h = cur && !reading ? aim(e) : {}; down = { x: e.clientX, y: e.clientY, yaw: S.yaw, pitch: S.pitch, x0: S.x, z0: S.z, id: e.pointerId, far: 0, held: !!h.held, t: [] }; view.setPointerCapture(e.pointerId); $('hits').replaceChildren(); });
  view.addEventListener('pointermove', e => {
    if (!down) { if (e.pointerType === 'mouse') point = e; return; } if (e.pointerId !== down.id) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down.far = Math.max(down.far, Math.hypot(dx, dy)); down.t.push([e.timeStamp, e.clientX, e.clientY]); if (down.t.length > 12) down.t.shift(); if (down.far < 7) return; tip.classList.remove('on'); hover(null); view.classList.add('is-look');
    if (down.held) { grab.on = true; grab.x = e.clientX; grab.y = e.clientY; return; }
    S.go = null; const k = (e.pointerType === 'mouse' ? .0036 : .0052) / (S.zoom || 1);
    if (here >= 0 && cam.aspect < .9) { const w = wings[here], c = Math.cos(w.th), n = Math.sin(w.th), at = (down.x0 - w.g.position.x) * c + (down.z0 - w.g.position.z) * n, to = clamp(at - dx * .0072, -2.25, 2.25); S.x = down.x0 + (to - at) * c; S.z = down.z0 + (to - at) * n; }   /* 直式螢幕站在書牆前：左右滑是沿著牆平移 */
    else S.yaw = down.yaw + dx * k; used.look = 1; S.pitch = clamp(down.pitch + dy * k, -1.1, 1.35);
  });
  const lift_ = e => { if (!down || e.pointerId !== down.id) return; const D = down, tap = D.far < 7 && e.type === 'pointerup'; down = null; view.classList.remove('is-look'); if (grab.on) { grab.on = false; const a = D.t.find(q => e.timeStamp - q[0] < 110) || D.t[0], s = Math.max(16, e.timeStamp - a[0]) / 1000, vx = (e.clientX - a[1]) / innerHeight / s, vy = -(e.clientY - a[2]) / innerHeight / s, sp = Math.hypot(vx, vy); if (sp > .9 && world) { const k = Math.min(1, 4.2 / sp), fw = tmp.set(0, 0, -1).applyQuaternion(cam.quaternion), rt = new V3(1, 0, 0).applyQuaternion(cam.quaternion), F = Math.min(sp, 4.2) * 1.5; toss(rt.x * vx * k * 1.7 + fw.x * F, vy * k * 1.5 + 1.4 + fw.y * F, rt.z * vx * k * 1.7 + fw.z * F); } } else if (tap && !reading) tapAt(aim(e)); };
  view.addEventListener('pointerup', lift_); view.addEventListener('pointercancel', lift_); view.addEventListener('pointerleave', () => { point = null; tip.classList.remove('on'); hover(null); });
  function tapAt(h) {
    if (h.held) return openBook(); if (h.fly) { const f = h.fly; if (f.kind === 'shy' && f.cool < 0 && f.g.position.distanceTo(cam.position) > 3.6 && Math.random() < .5) { f.scare = 1; sfx.flap(); return hint('牠閃開了。靠近一點再抓。', 1800); } if (night.on) return night.grab(f); swarm.splice(swarm.indexOf(f), 1); nextEsc = Math.max(nextEsc, 14); sfx.catch(1); FX.emit(70, { x: f.g.position.x, y: f.g.position.y, z: f.g.position.z, spread: .3, speed: 1.6, life: 1.2, size: .05, color: KIND[f.kind].c }); return pick(f.b, null, f.g); }
    if (night.on && (h.b || h.feat)) return hint('夜班中，先把逃走的書送回去。', 2000); if (h.feat) return pick(bookOf.get(ALL[0].dir), feature); if (h.b) return pick(h.b); if (cur) return putBack(); if (h.gift) { const o = h.gift.o, p = h.gift.at, b = byDir.get(o.dir); FX.emit(30, { x: p.x, y: p.y, z: p.z, spread: .15, speed: .5, life: 1.1, size: .03, color: [.55, .85, 1.5] }); return hint(`${o.name}${o.say ? '：' + o.say : ''}${b ? `（來自〈${b.title}〉）` : ''}`, 9000); } if (h.lamp) { h.lamp.vz += 1.5 * (Math.random() < .5 ? -1 : 1); h.lamp.vx += .8; return; } if (h.obj) return lift(h.obj); if (h.wing != null) return toWing(h.wing);
    if (h.floor) { here = -1; marks(); const s = { x: S.x, z: S.z }; S.x = h.floor.x; S.z = h.floor.z; keep(); const x = S.x, z = S.z; S.x = s.x; S.z = s.z; go(x, z); $('hint').style.opacity = 0; FX.emit(18, { x: h.floor.x, y: .06, z: h.floor.z, spread: .5, sy: .05, speed: .3, vy: .5, life: .9, size: .035 }); }
  }
  /* 滾輪或兩指拉近：往游標的方向湊過去看 */
  const zoomTo = (z, x, y) => { const a = S.zt || 1; S.zt = clamp(z, 1, 3.2); if (S.zt > a && x != null) { const t = Math.tan(S.fov * Math.PI / 360), k = (1 / a - 1 / S.zt) * .9; S.yaw -= Math.atan((x / innerWidth * 2 - 1) * t * cam.aspect * k); S.pitch = clamp(S.pitch + Math.atan((1 - y / innerHeight * 2) * t * k), -1.1, 1.35); } };
  view.addEventListener('wheel', e => { e.preventDefault(); if (!cur && !reading) { S.go = null; zoomTo((S.zt || 1) * Math.exp(-e.deltaY * (e.deltaMode ? .04 : .0014)), e.clientX, e.clientY); } }, { passive: false });
  const fing = new Map(); let pinch = 0; view.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') { fing.set(e.pointerId, e); if (fing.size === 2) { const [a, b] = [...fing.values()]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / (S.zt || 1); down = null; } } }); view.addEventListener('pointermove', e => { if (!fing.has(e.pointerId)) return; fing.set(e.pointerId, e); if (fing.size === 2 && !cur) { const [a, b] = [...fing.values()]; zoomTo(Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pinch); } });['pointerup', 'pointercancel'].forEach(n => view.addEventListener(n, e => fing.delete(e.pointerId)));
  const MOVE = { ArrowUp: 'f', w: 'f', W: 'f', ArrowDown: 'b', s: 'b', S: 'b', a: 'l', A: 'l', d: 'r', D: 'r', ArrowLeft: 'L', ArrowRight: 'R' };
  addEventListener('keydown', e => { if (reading || e.target.closest && e.target.closest('input,textarea,select,#setting,.pk-seg')) return; if (e.key === '?' || e.key === 'h' || e.key === 'H') return guide(); if (MOVE[e.key] && !e.ctrlKey && !e.metaKey) { keys.add(MOVE[e.key]); S.go = null; here = -1; used.walk = 1; e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(MOVE[e.key])); addEventListener('blur', () => keys.clear());
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!panel.hidden) $('sX').click(); else if (night.on) night.quit(); else if (!$('result').hidden) $('rBack').click(); else if (frame) shut(); else if (cur && !reading) putBack(); else { $('hits').replaceChildren(); $('q').value = ''; } } if (e.key === '/' && document.activeElement !== $('q') && !reading) { e.preventDefault(); $('q').focus(); } });

  /* ── 找書 ── */
  $('q').oninput = () => { const v = $('q').value.trim().toLowerCase(); $('hits').replaceChildren(...(v ? ALL.filter(p => (p.title + p.desc + p.emoji + p.date + p.category).toLowerCase().includes(v)).sort((a, b) => b.title.toLowerCase().includes(v) - a.title.toLowerCase().includes(v)).slice(0, 12).map(p => el('li', null, el('button', { type: 'button', onclick: () => { const b = bookOf.get(p.dir); $('hits').replaceChildren(); $('q').value = ''; if (cur) putBack(); toWing(b.wi, b); setTimeout(() => { if (cur || reading) return; const f = swarm.find(o => o.b === b), h = homing.find(o => o.b === b); if (f) swarm.splice(swarm.indexOf(f), 1); if (h) { homing.splice(homing.indexOf(h), 1); h.B.forEach(unband); } pick(b, null, f ? f.g : h ? h.g : null); }, RM() ? 0 : (S.go ? S.go.ms : 0) + 120); } }, p.emoji + ' ' + p.title, el('small', null, wings[bookOf.get(p.dir).wi].name)))) : [])); if (v && !$('hits').children.length) $('hits').append(el('li', null, el('button', { type: 'button', disabled: true }, '架上沒有這本'))); };
  $('q').onkeydown = e => { if (e.key === 'Enter' && $('hits').firstElementChild) $('hits').querySelector('button').click(); };


  /* ── 螢火蟲：夜班送回的每一本書留下一隻 ── */
  const FN = phone ? 40 : 90, flyG = new T.BufferGeometry(), fp = new Float32Array(FN * 3), fc = new Float32Array(FN * 3), fs2 = new Float32Array(FN * 2), fd = Array.from({ length: FN }, () => [rnd() * 9, rnd() * TAU, 1.6 + rnd() * 5, .5 + rnd() * 5.5, .05 + rnd() * .1]); fd.forEach((d, i) => { fc.set([.75, 1.15, .3], i * 3); }); flyG.setAttribute('position', new T.BufferAttribute(fp, 3)); flyG.setAttribute('color', new T.BufferAttribute(fc, 3)); flyG.setAttribute('aS', new T.BufferAttribute(fs2, 2)); const flies = new T.Points(flyG, FX.parts.material); flies.frustumCulled = false; scene.add(flies); let nf2 = 0;
  function flyLights(t) { flies.visible = nf2 > 0; if (!nf2) return; for (let i = 0; i < nf2; i++) { const d = fd[i], a = d[1] + t * d[4]; fp[i * 3] = Math.cos(a) * d[2] + Math.sin(t * .7 + d[0]) * .4; fp[i * 3 + 1] = d[3] + Math.sin(t * .5 + d[0] * 3) * .5; fp[i * 3 + 2] = Math.sin(a) * d[2] + Math.cos(t * .6 + d[0]) * .4; fs2[i * 2] = .06; fs2[i * 2 + 1] = Math.max(0, Math.sin(t * 1.3 + d[0] * 5)) * .9; } flyG.attributes.position.needsUpdate = flyG.attributes.aS.needsUpdate = true; }

  /* ── 夜班 ── */
  const night = window.LibraryNight({ S, A, cam, store, clamp, phone, books, wings, swarm, view, sfx, hint, after, go, toWing, wide: () => innerWidth > 760, release, home,
    clear() { $('card').classList.remove('on'); if (cur) { const b = cur; drop(); mode = ''; home(held, b); } swarm.splice(0).forEach(f => home(f.g, f.b)); guide(false); }, dim(s) { dark = s; }, flies(n) { nf2 = Math.min(FN, n); }, burst(p, n, color) { FX.emit(n, { x: p.x, y: p.y, z: p.z, spread: .3, speed: 1.4, life: 1.1, size: .05, color }); },
    snatch, party() { SPELL.swing(); SPELL.sparks(); FX.post.pulse = .6; }, need(L) { btn.forEach((b, i) => b.classList.toggle('need', L.includes(i))); },
    carry(o, p, dt, i) { want.set(p[0], p[1] + (RM() ? 0 : Math.sin(time * 2 + i) * .012), p[2]).applyMatrix4(cam.matrixWorld); if (RM()) o.g.position.copy(want); else for (let k = 0; k < 3; k++) spring(o.g.position, o.v, want, 90, 15, dt / 3); wantQ.setFromEuler(tE.set(-.15, .35, .12 - i * .1)).premultiply(cam.quaternion); o.g.quaternion.slerp(wantQ, 1 - Math.exp(-dt * 9)); o.g.scale.setScalar(damp(o.g.scale.x, (innerWidth > 760 ? .3 : .22) * Math.tan(cam.fov * Math.PI / 360), 7, dt)); if (o.g.userData.fl) { o.g.userData.fl = 0; o.g.userData.open(0); } } });

  /* ── 反射：從房間中央往四周拍一圈，給所有材質當倒影 ── */
  const pm = new T.PMREMGenerator(R); let envRT = null;
  function bakeEnv() { const hide = [...rack, ...bands, FX.parts, FX.glyphs, shaft, cP, cF, cH, cS, cD, feature]; const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); scene.position.y = -2.5; scene.updateMatrixWorld(true); const e = pm.fromScene(scene, .02, .1, 100); scene.position.y = 0; scene.updateMatrixWorld(true); hide.forEach((o, i) => { o.visible = vis[i]; }); if (envRT) envRT.dispose(); envRT = e; scene.environment = e.texture; }

  /* ── 設定：畫質、清晰度、格數上限、個別特效。自動時會照這台電腦的狀況升降；解析度用總像素封頂 ── */
  const TIER = { 3: 2.4e6, 2: 1.05e6, 1: .6e6, 0: .5e6 }, NAMES = { auto: '自動', high: '高', mid: '中', low: '低' }, LV = { high: 3, mid: 2, low: 1 }, gl = R.getContext(), tq = gl.getExtension('EXT_disjoint_timer_query_webgl2'), info = gl.getExtension('WEBGL_debug_renderer_info');
  const card = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '', soft = !TEST && /swiftshader|llvmpipe|basic render|software/i.test(card);
  const set = Object.assign({ quality: 'auto', sharp: 100, fps: 0, off: {} }, store.get('settings', {})), memo = store.get('auto', null); let q = 2, scale = 1;
  if (LV[set.quality]) q = LV[set.quality]; else if (memo) [q, scale] = memo; else if (soft) { q = 0; scale = .8; } else if (phone) scale = .85; if (/#test(\d)/.test(location.hash)) { q = +RegExp.$1; scale = 1; }
  const has = { shadow: () => q > 1, dof: () => q > 0, glow: () => q > 0, sparks: () => true }, on = k => has[k]() && !set.off[k];
  let rebake = false, drawn = [1, 1];
  function size() {
    const w = innerWidth, h = innerHeight, z = scale * set.sharp / 100, out = Math.min(devicePixelRatio || 1, 2, Math.sqrt((q > 1 ? 4.6e6 : 2.8e6) / (w * h))), dpr = clamp(Math.sqrt(TIER[q] * z * z / (w * h)), .3, out); R.setPixelRatio(out); R.setSize(w, h, false); drawn = [Math.round(w * dpr), Math.round(h * dpr)];   /* 畫布永遠是螢幕解析度，降的只有場景 */
    FX.resize(...drawn, R.domElement.width, R.domElement.height, { glow: q > 0 && (on('glow') || on('dof')), ao: q > 2, wide: q > 1, taa: q > 0, lite: q < 2 }); FX.setH(h * dpr); cam.aspect = w / h; S.fov = cam.aspect < .8 ? 74 : cam.aspect < 1.2 ? 66 : 58; S.f0 = 0;
    const candle = q > 2 && !phone && on('shadow'); if (heart.castShadow !== candle) { heart.castShadow = candle; if (candle) heart.shadow.needsUpdate = rebake = true; } FX.shelfDark.value = candle ? 0 : .42; moon.castShadow = on('shadow'); moon.shadow.autoUpdate = q > 2; pool[2].l.visible = q > 1; FX.post.bloom = on('glow') ? .15 : 0; FX.post.parts = on('sparks') ? (q > 1 ? 1 : .6) : .18;
  }
  addEventListener('resize', size); document.addEventListener('visibilitychange', () => { last = 0; skip = Math.max(skip, 20); sum = cnt = 0; });
  const save = () => store.set('settings', set), slack = () => (set.fps ? 1000 / set.fps * 1.15 : 20), failed = {};
  let okay = 0, sum = 0, cnt = 0, gms = 0, qry = null, skip = 40, fpsNow = 0, bench = null;
  function down1(hard) { failed[q + '|' + (scale > .99)] = 1; if (hard && q > 1) { q = 1; scale = 1; } else if (q === 3) { q = 2; scale = 1; } else if (scale > .7) scale *= .82; else if (q > 0) { q--; scale = 1; } else return; size(); store.set('auto', [q, scale]); }
  function up1() { const n = scale < .99 ? [q, 1] : [q + 1, 1]; if (n[0] > (phone ? 2 : 3) || failed[n[0] + '|true']) return; [q, scale] = n; size(); store.set('auto', [q, scale]); skip = 40; }
  function judge(ms) {                                             /* 每 0.7 秒左右看一次：慢了就降，有餘裕才試著升；試過不行的這次就不再試 */
    if (skip > 0) { skip -= Math.max(1, ms / 16); return; } sum += Math.min(ms, 2000); if (++cnt < (ms > 200 ? 3 : 8) || sum < 700) return; const a = sum / cnt; sum = cnt = 0; fpsNow = 1000 / a; tell(); if (bench) return bench(a); if (set.quality !== 'auto') return;
    if (a > slack() * 1.08) { okay = 0; skip = 20; down1(a > 45 && !set.fps); } else if (tq && gms ? gms < (q === 2 ? 4.5 : 6) : a < slack() * .92) { if (++okay > (tq ? 5 : 12)) { okay = 0; up1(); } } else okay = 0;
  }
  function timed(f) { if (!tq) return f(); if (qry && gl.getQueryParameter(qry, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(tq.GPU_DISJOINT_EXT)) { const v = gl.getQueryParameter(qry, gl.QUERY_RESULT) / 1e6; gms = gms ? gms * .8 + v * .2 : v; } gl.deleteQuery(qry); qry = null; } if (qry) return f(); const k = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, k); f(); gl.endQuery(tq.TIME_ELAPSED_EXT); qry = k; }

  /* 幫我測：從高往下實際跑，第一個夠順的就用它 */
  function test() {
    if (bench) return; const L = [[3, 1], [2, 1], [2, .8], [1, 1], [1, .75], [0, .8]].filter(a => !phone || a[0] < 3), R0 = []; let i = 0; const cap = set.fps; set.quality = 'auto'; Object.keys(failed).forEach(k => delete failed[k]); const use = () => { [q, scale] = L[i]; skip = 16; sum = cnt = 0; size(); $('sTest').textContent = `測試中…（${NAMES[['low', 'low', 'mid', 'high'][q]]}）`; };
    $('sTest').disabled = true; set.fps = 0; bench = a => { R0.push([a, i]); const enough = cap ? 1000 / cap : 19; if (a > enough && i < L.length - 1) { i = a > 60 && i < 3 && L[i][0] > 1 ? L.findIndex(x => x[0] === 1) : i + 1; return use(); } bench = null; set.fps = cap; const best = a <= enough ? i : R0.sort((x, y) => x[0] - y[0])[0][1];[q, scale] = L[best]; for (let k = 0; k < best; k++) failed[L[k][0] + '|' + (L[k][1] > .99)] = 1; size(); store.set('auto', [q, scale]); save(); skip = 30; $('sTest').disabled = false; $('sTest').textContent = '重新測一次'; paint(); PK.announce('測好了'); }; use();
  }
  /* 面板 */
  const panel = $('setting'), P = { q: PK.seg('sQ', v => { set.quality = v; set.off = {}; if (v === 'auto') { q = 2; Object.keys(failed).forEach(k => delete failed[k]); } else q = LV[v]; scale = 1; skip = 30; sum = cnt = 0; size(); save(); paint(); }), f: PK.seg('sF', v => { set.fps = +v; skip = 20; sum = cnt = 0; save(); }), s: PK.range('sS', v => { set.sharp = v; clearTimeout(P.t); P.t = setTimeout(() => { size(); save(); skip = 20; tell(); }, 120); }, { fmt: v => v + '%' }) };
  PK.$$('#setting [data-fx]').forEach(b => { b.onchange = () => { if (b.checked) delete set.off[b.dataset.fx]; else set.off[b.dataset.fx] = 1; size(); save(); skip = 20; }; });
  $('sSnd').checked = !snd.muted(); $('sSnd').onchange = () => { snd.mute(!$('sSnd').checked); store.set('mute', !$('sSnd').checked); if ($('sSnd').checked) sfx.chime(); };
  function tell() { if (panel.hidden) return; const c = R.domElement, g = card.replace(/^ANGLE \((?:[^,]+, )?/, '').replace(/ (Direct3D|OpenGL|\(0x).*$/i, '').replace(/\)$/, ''); $('sNow').textContent = `現在每秒 ${fpsNow ? Math.round(fpsNow) : '—'} 格，${['最低', '低', '中', '高'][q]}畫質，場景 ${drawn[0]}×${drawn[1]}，文字 ${c.width}×${c.height}` + (g ? `。顯示卡：${g}` : ''); $('sSoft').hidden = !soft; }
  function paint() { P.q.set(set.quality, true); P.f.set(String(set.fps), true); P.s.set(set.sharp, true); PK.$$('#setting [data-fx]').forEach(b => { b.checked = on(b.dataset.fx); b.disabled = !has[b.dataset.fx](); }); tell(); }
  $('qual').onclick = () => { panel.hidden = !panel.hidden; $('qual').setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) { paint(); panel.querySelector('button').focus({ preventScroll: true }); } }; $('sX').onclick = () => { panel.hidden = true; $('qual').setAttribute('aria-expanded', 'false'); $('qual').focus(); }; $('sTest').onclick = test;

  /* ── 每一步 ── */
  const wide = () => innerWidth > 760, damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), spring = (p, v, to, k, c, dt) => { v.x += ((to.x - p.x) * k - v.x * c) * dt; v.y += ((to.y - p.y) * k - v.y * c) * dt; v.z += ((to.z - p.z) * k - v.z * c) * dt; p.addScaledVector(v, dt); };
  let time = 0, glow = 0; const cv = new V3(), cl = new V3();
  function heldStep(dt) {
    const f = Math.tan(cam.fov * Math.PI / 360), u = held.userData; mt0 += dt; let ds = 0, dg = 0;
    if (mode === 'slide') { const k = clamp(mt0 / .42, 0, 1), e = k * k * (3 - 2 * k), z = Math.sin(Math.min(1, k * 1.3) * Math.PI) * .24; held.position.copy(target.pos).addScaledVector(target.out, e * .5); held.position.y += z * .1; held.quaternion.copy(qShelf(target)); held.quaternion.premultiply(tQ.setFromAxisAngle(tmp.set(target.out.z, 0, -target.out.x), z)); if (k >= 1 || RM()) { mode = 'hold'; V.copy(target.out).multiplyScalar(1.4); } }
    else if (mode === 'summon') { if (call) callStep(dt); else mode = 'hold'; }
    else if (mode === 'hold' || mode === 'open') {
      const op = mode === 'open'; if (grab.on && !op) want.set((grab.x / innerWidth * 2 - 1) * cam.aspect * f * 1.3, (1 - grab.y / innerHeight * 2) * f * 1.3, -1.3); else want.set(wide() && !op ? -.53 * cam.aspect * f : 0, wide() || op ? -.02 : .3, op ? -2.15 + Math.pow(clamp((mt0 - .85) / 1.1, 0, 1), 2) * 1.35 : -1.55); if (!RM() && !grab.on) want.y += Math.sin(time * 1.3) * .012; want.applyMatrix4(cam.matrixWorld);
      if (RM()) held.position.copy(want); else { const k = grab.on ? 260 : 46; for (let i = 0; i < 3; i++) spring(held.position, V, want, k, 2 * Math.sqrt(k) * .78, dt / 3); } cl.copy(V).applyQuaternion(tQ.copy(cam.quaternion).invert()); wantQ.setFromEuler(tE.set(clamp(-cl.y * .16, -.7, .7) + (RM() ? 0 : Math.sin(time * .9) * .02), (op ? 0 : .3) + clamp(cl.x * .2, -.9, .9), clamp(-cl.x * .1, -.5, .5))).premultiply(cam.quaternion); held.quaternion.slerp(wantQ, RM() ? 1 : 1 - Math.exp(-dt * 8)); const s1 = op ? .92 : wide() ? .82 : .62; held.scale.setScalar(RM() ? s1 : damp(held.scale.x, s1, 5, dt)); ds = 1; gust(held.position, V, 1.4);
      if (op) { const k = RM() ? 1 : clamp((mt0 - .12) / 1.25, 0, 1), e = k * k * (3 - 2 * k); u.open(e, dt); dg = clamp((mt0 - .3) * 1.1, 0, 1.6); const G = FX.glyphs; G.visible = !RM(); G.position.copy(held.position); G.quaternion.copy(held.quaternion); G.scale.setScalar(held.scale.x); G.material.uniforms.k.value = clamp((mt0 - .35) / 1.9, 0, 1); if (mt0 > .3 && mt0 < 1.5 && !RM()) { tmp.set((Math.random() - .5) * 1.2, (Math.random() - .5) * .9, .1).multiplyScalar(held.scale.x).applyQuaternion(held.quaternion).add(held.position); cl.set(0, 0, 1).applyQuaternion(held.quaternion); FX.emit(phone ? 2 : 5, { x: tmp.x, y: tmp.y, z: tmp.z, spread: .1, speed: .5, vx: cl.x * 1.2, vy: cl.y + .5, vz: cl.z * 1.2, life: 1.1, size: .035 }); } $('fade').style.opacity = clamp((mt0 - 1.55) * 2.6, 0, 1); if (opening && (mt0 > 1.98 || RM())) { const fn = opening; opening = null; fn(); } }
    }
    glow = damp(glow, dg, 6, dt); pageM.emissiveIntensity = glow * .5 + Math.max(0, mt0 - 1.45) * (mode === 'open' ? 7 : 0); hl.intensity = damp(hl.intensity, ds * 1.5 + glow * 1.6 + (here >= 0 ? 3.2 : .5), 5, dt); FX.post.dof = damp(FX.post.dof, (on('dof') ? ds : 0) * (mode === 'open' ? 1 : .85), 5, dt); FX.post.focus = 1.75;
    cH.userData.k.value = damp(cH.userData.k.value, cHto && ds && !grab.on ? 1 : 0, cHto ? 1.9 : 7, dt); cH.visible = cH.userData.k.value > .01; if (cH.visible) { cH.position.set(0, 0, -.34).applyQuaternion(cam.quaternion).add(held.position); cH.quaternion.copy(cam.quaternion); cH.scale.setScalar(wide() ? .86 : .66); }
  }
  function step(dt) {
    if (keys.size) S.zt = 1;
    time += dt; const t = time, still = RM() ? 0 : t; FX.clock.value = still; winds.length = 0; for (let i = later.length - 1; i >= 0; i--) if ((later[i].s -= dt) <= 0) { const f = later[i].f; later.splice(i, 1); f(); }
    const ox = S.x, oz = S.z; if (S.go) { const g = S.go; g.k = Math.min(1, g.k + dt * 1000 / g.ms); g.f(g.k); if (g.k >= 1 && S.go === g) { S.go = null; g.then && g.then(); } }
    const turn = (keys.has('L') ? 1 : 0) - (keys.has('R') ? 1 : 0), mf = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), mr = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); S.yaw += turn * dt * 1.7; const sn = Math.sin(S.yaw), cn = Math.cos(S.yaw), e = 1 - Math.exp(-dt * 7); S.vx += ((-sn * mf + cn * mr) * 3.1 - S.vx) * e; S.vz += ((-cn * mf - sn * mr) * 3.1 - S.vz) * e; if (!S.go) { S.x += S.vx * dt; S.z += S.vz * dt; keep(); }
    cv.set((S.x - ox) / dt, 0, (S.z - oz) / dt); const sp = Math.min(3, cv.length()); S.bob = (S.bob || 0) + dt * sp * 2.6; cam.position.set(S.x, EYE + (RM() ? 0 : Math.abs(Math.sin(S.bob)) * .022 * Math.min(1, sp) + Math.sin(t * .8) * .004), S.z); S.zoom = damp(S.zoom || 1, cur || S.go ? 1 : S.zt || 1, 9, dt); { const f = Math.atan(Math.tan(S.fov * Math.PI / 360) / S.zoom) * 360 / Math.PI; if (Math.abs(f - (S.f0 || 0)) > .003) { S.f0 = cam.fov = f; cam.updateProjectionMatrix(); } } cam.rotation.set(S.pitch, S.yaw, RM() ? 0 : Math.sin(S.bob) * .0022 * sp); cam.updateMatrixWorld(); if (sp > .3) gust(cam.position, cv, 2.6);
    if (!reading || mode === 'open') { heldStep(dt); lashStep(dt); homeStep(dt); airStep(dt); flyStep(dt); night.step(dt); }
    if (world) { bodies.forEach(o => { if (o.up > 0) { o.up -= dt; const p = o.b.position, v = o.b.velocity; o.b.wakeUp(); const m = o.b.mass; if (o.up > 0) o.b.applyForce(new C.Vec3(-v.x * 2 * m, m * (9.82 + (o.y0 + Math.sin(t * 2 + (o.i || 0)) * .08 - p.y) * 14 - v.y * 5), -v.z * 2 * m), p); if (Math.random() < dt * 20) FX.emit(1, { x: p.x, y: p.y - .1, z: p.z, spread: .3, speed: .1, life: .9, size: .04, color: [.45, .75, 1.3] }); } }); world.step(1 / 60, dt, 3); bodies.forEach(o => { if (o.b.sleepState !== 2) sync(o); }); }
    if (storm > 0) { storm -= dt; const a = t * 2.2; for (let i = 0; i < 3; i++) { const q = a + i * 2.1; gust(new V3(Math.cos(q) * 3.6, 4.6, Math.sin(q) * 3.6), new V3(-Math.sin(q) * 3.4, .4, Math.cos(q) * 3.4), 4.2); } if (!RM() && Math.random() < dt * 60) { const q = Math.random() * TAU; FX.emit(1, { x: Math.cos(q) * 4, y: 1 + Math.random() * 5, z: Math.sin(q) * 4, vx: -Math.sin(q) * 4, vz: Math.cos(q) * 4, life: 1.2, size: .03, color: [.6, .75, 1.1] }); } }
    dark = Math.max(0, dark - dt); FX.post.exposure = damp(FX.post.exposure, dark > .8 ? .32 : 1.12, dark > .8 ? 7 : 2.2, dt);
    if (!RM()) odd.forEach(b => { if (b.st !== 'home' || read.has(b.p.dir)) return; if (look(b.p)[6] === 'glow') { if (Math.random() < dt * 7) FX.emit(1, { x: b.pos.x + b.out.x * .24, y: b.pos.y + (Math.random() - .5) * b.h, z: b.pos.z + b.out.z * .24, spread: .1, speed: .12, vy: .2, life: 1.3, size: .045 }); } else { const k = (t + b.n * 1.7) % 5, u = k < .7 ? Math.sin(k / .7 * Math.PI) : 0, j = Math.sin(t * 70) * .007 * u; mt.copy(b.home).premultiply(m2.makeTranslation(b.out.x * .035 * u - b.out.z * j, 0, b.out.z * .035 * u + b.out.x * j)); b.im.setMatrixAt(b.i, mt); b.im.instanceMatrix.needsUpdate = true; } });
    /* 蠟燭 */
    const fo = fire.userData.o, fl = fire.userData.l; cs.forEach((c, i) => { const v = c.v, o = c.o; winds.forEach(w => { const dx = c.x + o.x - w.p.x, dy = c.y + o.y - w.p.y, dz = c.z + o.z - w.p.z, d = Math.hypot(dx, dy * .55, dz); if (d < w.r) { const k = (1 - d / w.r) * dt * 7; v.x += w.v.x * k; v.y += w.v.y * k * .5; v.z += w.v.z * k; } }); v.x += (-o.x * 7 - v.x * .9) * dt; v.y += (-o.y * 9 - v.y * 1.1) * dt; v.z += (-o.z * 7 - v.z * .9) * dt; o.addScaledVector(v, dt); const y = c.y + o.y + Math.sin(still * .7 + c.s) * .11; O3.position.set(c.x + o.x, y, c.z + o.z); O3.rotation.set(clamp(-o.z * .9, -.6, .6), 0, clamp(o.x * .9, -.6, .6)); O3.scale.setScalar(1); O3.updateMatrix(); cand.setMatrixAt(i, O3.matrix); tmp.set(0, .19, 0).applyMatrix4(O3.matrix); fo.setXYZW(i, tmp.x, tmp.y, tmp.z, c.s); cl.copy(v).applyQuaternion(tQ.copy(cam.quaternion).invert()); fl.setXY(i, clamp(-cl.x * .8, -1, 1), 0); }); cand.instanceMatrix.needsUpdate = fo.needsUpdate = fl.needsUpdate = true;
    /* 吊燈：阻尼擺 */
    wings.forEach(w => { winds.forEach(o => { const d = o.p.distanceTo(w.at); if (d < o.r + .4) { const c = Math.cos(w.th), s = Math.sin(w.th), k = dt * 2.2; w.vz += (o.v.x * c + o.v.z * s) * k; w.vx += (o.v.x * -s + o.v.z * c) * k; } }); const L = 16; w.vz += (-Math.sin(w.az) * L - w.vz * .55) * dt; w.vx += (-Math.sin(w.ax) * L - w.vx * .55) * dt; w.az = clamp(w.az + w.vz * dt, -1.1, 1.1); w.ax = clamp(w.ax + w.vx * dt, -.9, .9); w.cage.rotation.set(-w.ax, 0, w.az); w.v = damp(w.v, w.to, 2.4, dt); w.fl = Math.max(0, w.fl - dt * 1.1); const u = w.orb.userData; u.k.value = w.v * (1 + w.fl * 1.6 + Math.sin(still * 7 + w.k) * .04); u.f.value = w.fl; w.orb.visible = w.v > .005; if (w.v > .5 && !RM() && Math.random() < dt * 1.3) FX.emit(1, { x: w.at.x, y: w.at.y - .1, z: w.at.z, spread: .3, speed: .15, vy: -.1, life: 2.2, size: .035 }); });
    const rank = wings.filter(w => w.v > .02).map(w => ({ w, s: (w.lp.x - cam.position.x) * -sn + (w.lp.z - cam.position.z) * -cn - w.lp.distanceTo(cam.position) * .4 })).sort((a, b) => b.s - a.s).slice(0, 3).map(r => r.w); pool.forEach(p => { const ok = p.w && rank.includes(p.w); if (!ok && p.v < .02) { p.w = rank.find(w => !pool.some(o => o.w === w)) || null; if (p.w) p.l.position.copy(p.w.lp); } p.v = damp(p.v, p.w && rank.includes(p.w) ? 1 : 0, 5, dt); p.l.intensity = p.w ? p.v * p.w.v * (15 + p.w.fl * 60 + Math.sin(still * 9 + p.w.k * 2) * .5) : 0; });
    /* 中央與法陣 */
    feature.visible = !(cur && cur.p === ALL[0]) && !(target && target.p === ALL[0]); feature.position.set(0, 1.64 + Math.sin(still * 1.1) * .05, 0); feature.rotation.set(Math.sin(still * .7) * .04, Math.atan2(cam.position.x, cam.position.z) + Math.sin(still * .5) * .22, 0); if (!RM() && Math.random() < dt * 9) { const a = Math.random() * TAU; FX.emit(1, { x: Math.cos(a) * .55, y: 1.06, z: Math.sin(a) * .55, vy: .55, speed: .08, life: 1.6, size: .035 }); } if (!RM() && Math.random() < dt * (phone ? 4 : 11)) { const u = Math.random() * 6; FX.emit(1, { x: (Math.random() - .5) * 3.6 - u * .15, y: .3 + Math.random() * 4.5, z: .8 + u, speed: .05, vy: .1, life: 4, size: .018, color: [.7, .85, 1.3] }); }
    cSt = Math.max(0, cSt - dt); cS.userData.k.value = damp(cS.userData.k.value, cSt > .35 ? 1 : 0, cSt > .35 ? 5 : 6, dt); cS.visible = cS.userData.k.value > .01; cD.userData.k.value = damp(cD.userData.k.value, cDk, cDk ? .8 : 1.6, dt); cD.visible = cD.userData.k.value > .01; heart.intensity = 165 + Math.sin(still * 8) * 1.6 + Math.sin(still * 13.7) * 1.1;
    dome = damp(dome, domeTo, .75, dt); sky.visible = dome > .002; sky.userData; sky.material.uniforms.k.value = dome; { const k = dome * dome * (3 - 2 * dome); petals.forEach(p => { p.rotation.x = -k * 1.75; }); } FX.post.pulse = Math.max(0, FX.post.pulse - dt * 1.5); FX.stepParts(dt, still); flyLights(still);
  }
  let last = 0, nf = 0;
  function tick(now) {
    requestAnimationFrame(tick); if (frame || TEST) { last = 0; return; } const t = now / 1000, gap = last ? t - last : .016; if (set.fps && last && gap < 1 / set.fps - .003) return; last = t; if (gap < 4) judge(gap * 1000);
    if (point) { const e = point; point = null; if (!down) show(e); }
    const dt = Math.min(.1, Math.max(.001, gap)), n = Math.ceil(dt / .034); for (let i = 0; i < n; i++) step(dt / n);   /* 慢的時候補步數，動作不會變成慢動作 */
    if (rebake) { rebake = false; bake.forEach(m => { m.castShadow = true; }); heart.shadow.needsUpdate = true; tick.off = 2; } else if (tick.off && !--tick.off) bake.forEach(m => { m.castShadow = false; });
    if (q === 2) moon.shadow.needsUpdate = (nf++ & 1) === 0; timed(() => FX.render(scene, cam, time));
  }
  /* 開門前把所有特效先畫過一次：不然第一次拿書、第一次開頂時，瀏覽器才現場編譯，會頓一下 */
  function warm() {
    const L = [...rack, cH, cS, cD, cP, cF, sky, FX.glyphs, FX.parts, ...bands, ...wings.map(w => w.orb)], v = L.map(o => [o.visible, o.frustumCulled]); L.forEach(o => { o.visible = true; o.frustumCulled = false; }); const K = [cH, cS, cD, ...bands].map(c => c.userData.k); K.forEach(k => { k.value = .5; }); held.traverse(o => { o.visible = true; o.frustumCulled = false; }); held.position.set(0, 1.6, 3);
    FX.post.dof = .5; FX.post.pulse = .5; scene.traverse(o => { if (o.isMesh || o.isInstancedMesh) { o.userData.fc = o.frustumCulled; o.frustumCulled = false; } }); FX.render(scene, cam, 0); scene.traverse(o => { if ('fc' in o.userData) { o.frustumCulled = o.userData.fc; delete o.userData.fc; } }); K.forEach(k => { k.value = 0; }); L.forEach((o, i) => { [o.visible, o.frustumCulled] = v[i]; }); held.userData.open(0); FX.post.dof = FX.post.pulse = 0;
  }
  size(); lamps(true); step(.016); bake.forEach(m => { m.castShadow = true; }); heart.shadow.needsUpdate = heart.castShadow; bakeEnv(); bakeEnv(); bake.forEach(m => { m.castShadow = false; }); heart.shadow.needsUpdate = false; warm(); requestAnimationFrame(tick);
  if (soft) setTimeout(() => hint('瀏覽器沒有開硬體加速，3D 會很慢。按右上角「設定」看怎麼打開。', 12000), 1500);
  hint(read.size ? `歡迎回來。你讀過 ${read.size} 本，點亮了 ${count()} 盞燈。` : `${phone ? '兩指' : '滾輪'}可以拉近看書名。點書拿下來，點地板走過去。每面牆讀一本，就點亮一盞燈。`, 11000);
  if (TEST) window.LIB = { bands, near, night, rack, homing, airborne, swarm, release, guide, SPELL, gifts, gProp, odd, S, V, get held() { return held; }, books, wings, bodies, toWing, pick, openBook, shut, putBack, toss, tapAt, aim, escape, lift, markRead, lamps, openDome, later, get runaway() { return swarm[0] && swarm[0].g; }, bookOf, R, cam, FX, scene, run(s, d) { for (let i = 0, n = Math.round(s / (d || 1 / 60)); i < n; i++) step(d || 1 / 60); }, draw() { FX.render(scene, cam, time); }, down1, gl, setQ(a, b) { q = a; scale = b || 1; size(); }, get q() { return [q, scale, R.getPixelRatio(), gms]; }, set_: set, judge, get cur() { return cur; }, get mode() { return mode; }, get esc() { return swarm[0] && swarm[0].b; }, get dome() { return dome; }, get frame() { return frame; }, get reading() { return reading; } };
  }
})();
