/* 魔法書庫的渲染層：程序生成的實體材質、後製（HDR 泛光、環境遮蔽、景深）、粒子與魔法著色器。
 * 沒有任何圖檔；全部在開門時算出來。遊戲邏輯在 library.js。 */
'use strict';
window.LibraryFX = function (T, R, opt) {
  const phone = opt.phone, rnd = PK.rng('材質'), TAU = Math.PI * 2, lerp = (a, b, k) => a + (b - a) * k, sat = v => (v < 0 ? 0 : v > 1 ? 1 : v);
  const SERIF = '"Noto Serif TC","Noto Serif CJK TC","Songti TC","PMingLiU",serif';

  /* ══ 會接縫的雜訊 ══ */
  const G = new Float32Array(65536); for (let i = 0; i < 65536; i++) G[i] = rnd();
  function vn(x, y, p, q) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = ((xi % p) + p) % p, b = (a + 1) % p, c = ((yi % q) + q) % q, d = (c + 1) % q, k = (X, Y) => G[(X * 157 + Y * 4001 + p * 31) & 65535]; return lerp(lerp(k(a, c), k(b, c), u), lerp(k(a, d), k(b, d), u), v); }
  function fbm(x, y, p, q, o) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * vn(x, y, p, q); x *= 2; y *= 2; p *= 2; q *= 2; a *= .5; } return s / (1 - Math.pow(.5, o)); }

  /* fn(u,v) → [r,g,b(0–1 sRGB), 高度, 粗糙度]；一次長出顏色、法線、粗糙度三張 */
  function surface(w, h, bump, fn) {
    if (phone) { w >>= 1; h >>= 1; }
    const cv = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, A = cv(), B = cv(), C = cv(), ga = A.getContext('2d'), gb = B.getContext('2d'), gc = C.getContext('2d'), a = ga.createImageData(w, h), b = gb.createImageData(w, h), c = gc.createImageData(w, h), H = new Float32Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const r = fn(x / w, y / h), j = i * 4; a.data[j] = sat(r[0]) * 255; a.data[j + 1] = sat(r[1]) * 255; a.data[j + 2] = sat(r[2]) * 255; a.data[j + 3] = 255; H[i] = r[3]; c.data[j] = 255; c.data[j + 1] = sat(r[4]) * 255; c.data[j + 2] = 255; c.data[j + 3] = 255; }
    const k = bump * w / 512; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const dx = (H[y * w + (x + w - 1) % w] - H[y * w + (x + 1) % w]) * k, dy = (H[((y + 1) % h) * w + x] - H[((y + h - 1) % h) * w + x]) * k, l = 1 / Math.sqrt(dx * dx + dy * dy + 1), j = i * 4; b.data[j] = (dx * l * .5 + .5) * 255; b.data[j + 1] = (dy * l * .5 + .5) * 255; b.data[j + 2] = (l * .5 + .5) * 255; b.data[j + 3] = 255; }
    ga.putImageData(a, 0, 0); gb.putImageData(b, 0, 0); gc.putImageData(c, 0, 0);
    const t = (q, srgb) => { const x = new T.CanvasTexture(q); x.wrapS = x.wrapT = T.RepeatWrapping; x.anisotropy = 8; if (srgb) x.colorSpace = T.SRGBColorSpace; return x; };
    return { map: t(A, true), normalMap: t(B), roughnessMap: t(C) };
  }
  const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const std = (s, o) => new T.MeshStandardMaterial(Object.assign({ roughness: 1, metalness: 0 }, s, o));

  /* 木紋沿著 v 走 */
  function timber(w, h, dark, mid, light, gloss) {
    return surface(w, h, 5, (u, v) => {
      const wob = fbm(u * 3, v * 2, 3, 2, 3), ring = Math.abs(((u * 7 + wob * 2.6) % 1) * 2 - 1), fine = fbm(u * 90, v * 3, 90, 3, 2), pore = vn(u * 220, v * 9, 220, 9) > .8 ? 1 : 0, tone = fbm(u * 2, v, 2, 1, 2), k = sat(ring * .55 + fine * .5 - .1);
      const c = mix3(mix3(dark, mid, k), light, sat(tone * k * 1.1 - .18)); return [c[0] - pore * .05, c[1] - pore * .04, c[2] - pore * .03, fine * .5 + ring * .12 - pore * .45, gloss + fine * .2 + pore * .2 - ring * .05];
    });
  }
  const walnut = timber(512, 512, [.13, .075, .045], [.33, .205, .125], [.52, .35, .22], .3);
  const marble = surface(512, 512, .5, (u, v) => { const n = fbm(u * 4, v * 4, 4, 4, 5), m = fbm(u * 3 + n * 1.6 + 5, v * 3 + n * 1.6, 3, 3, 4), ve = Math.pow(1 - Math.abs(m * 2 - 1), 14), f = Math.pow(1 - Math.abs(n * 2 - 1), 22), c = mix3([.03, .12, .095], [.075, .25, .19], fbm(u * 6, v * 6, 6, 6, 4)); return [c[0] + ve * .55 + f * .2, c[1] + ve * .6 + f * .22, c[2] + ve * .5 + f * .2, n * .1, .14 + n * .1]; });
  const plaster = surface(512, 512, 3, (u, v) => { const n = fbm(u * 6, v * 6, 6, 6, 5), c = mix3([.06, .13, .15], [.11, .2, .22], n); return [c[0], c[1], c[2], n, .8]; });
  const metal = surface(256, 256, .8, (u, v) => { const n = fbm(u * 5, v * 5, 5, 5, 4), s = vn(u * 5, v * 200, 5, 200); return [.93 - n * .14, .73 - n * .14, .36 - n * .1, s * .25 + n * .4, .17 + n * .34 + s * .08]; });
  const leather = surface(256, 256, 7, (u, v) => { let d = 9, e = 9; const N = 22, x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = ((xi + i) % N + N) % N, b = ((yi + j) % N + N) % N, q = Math.hypot(xi + i + G[(a * 91 + b * 733) & 65535] - x, yi + j + G[(a * 517 + b * 77) & 65535] - y); if (q < d) { e = d; d = q; } else if (q < e) e = q; } const c = sat((e - d) * 2.6), t = .82 + fbm(u * 4, v * 4, 4, 4, 3) * .3; return [t, t, t, c, .62 - c * .2]; });
  const cloth = surface(256, 256, 4, (u, v) => { const a = Math.sin(u * TAU * 48), b = Math.sin(v * TAU * 48), o = (Math.floor(u * 48) + Math.floor(v * 48)) % 2, n = fbm(u * 8, v * 8, 8, 8, 3), h = o ? Math.abs(a) : Math.abs(b); return [.9 + n * .1, .9 + n * .1, .9 + n * .1, h, .72 + n * .14]; });
  /* 人字拼橡木地板 */
  const floorS = surface(1024, 1024, 4, (u, v) => {
    const N = 8, L = 4; let X = Math.floor(u * N * 2), Y = Math.floor(v * N * 2); const k = ((X - Y) % (L * 2) + L * 2) % (L * 2), hor = k < L, a = hor ? (X - k + 160) % 16 * 16 + Y % 16 : X % 16 * 16 + (Y - (L * 2 - 1 - k) + 160) % 16 + 300, id = G[(a * 97 + 13) & 65535], fx = u * N * 2 - X, fy = v * N * 2 - Y;
    const along = hor ? u * N * 2 : v * N * 2, across = hor ? v * N * 2 : u * N * 2, endA = hor ? (k === 0 ? fx : k === L - 1 ? 1 - fx : 1) : (k === L * 2 - 1 ? fy : k === L ? 1 - fy : 1), e = Math.min(hor ? Math.min(fy, 1 - fy) : Math.min(fx, 1 - fx), endA), gap = sat(e * 26);
    const g = vn(across * 14 + id * 50, along * 1.1, 224, 18), g2 = vn(across * 46 + id * 90, along * 1.6, 736, 26), c = mix3([.26, .145, .08], [.56, .35, .2], sat(id * .55 + g * .5)), s = (.8 + g2 * .28) * (.25 + gap * .75); return [c[0] * s, c[1] * s, c[2] * s, gap * 1.1 + g2 * .16, .26 + g2 * .16 + (1 - gap) * .5];
  });

  /* ══ 假書的皮革書背：16 種燙金設計，alpha 存燙金遮罩 ══ */
  const DN = 16, dw = phone ? 64 : 128, dh = phone ? 256 : 512;
  function tooling() {
    const c = document.createElement('canvas'); c.width = dw * DN; c.height = dh; const g = c.getContext('2d'), n = document.createElement('canvas'); n.width = c.width; n.height = dh; const q = n.getContext('2d'), u = dw / 128; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, dh); q.fillStyle = '#777'; q.fillRect(0, 0, n.width, dh);
    for (let i = 0; i < DN; i++) {
      const x = i * dw, bands = i === DN - 1 ? 0 : 3 + Math.floor(rnd() * 3), gold = '#fff'; g.save(); g.beginPath(); g.rect(x, 0, dw, dh); g.clip(); g.strokeStyle = g.fillStyle = gold;
      for (let b = 1; b <= bands; b++) { const y = dh * b / (bands + 1), r = q.createLinearGradient(0, y - 13 * u, 0, y + 13 * u); r.addColorStop(0, '#777'); r.addColorStop(.5, '#fff'); r.addColorStop(1, '#777'); q.fillStyle = r; q.fillRect(x, y - 13 * u, dw, 26 * u); g.lineWidth = 2.4 * u;[-17, 17].forEach(o => { g.beginPath(); g.moveTo(x, y + o * u); g.lineTo(x + dw, y + o * u); g.stroke(); }); }
      if (bands) for (let b = 0; b <= bands; b++) { const y = dh * (b + .5) / (bands + 1), k = (i + b) % 5, s = 19 * u; g.save(); g.translate(x + dw / 2, y); g.lineWidth = 3 * u; g.beginPath(); if (b === 1) { for (let l = 0; l < 3; l++) g.fillRect(-(30 - l * 7 % 12) * u, (-16 + l * 13) * u, (60 - l * 14 % 24) * u, 4.5 * u); } else if (k === 0) { for (let a = 0; a < 16; a++) { const r = a % 2 ? s * .4 : s; g.lineTo(Math.cos(a / 16 * TAU) * r, Math.sin(a / 16 * TAU) * r); } g.fill(); } else if (k === 1) { g.arc(0, 0, s, 0, TAU); g.stroke(); g.beginPath(); g.arc(0, 0, s * .4, 0, TAU); g.fill(); } else if (k === 2) { g.moveTo(0, -s); g.lineTo(s * .7, 0); g.lineTo(0, s); g.lineTo(-s * .7, 0); g.closePath(); g.stroke(); } else if (k === 3) { for (let a = 0; a < 4; a++) { g.save(); g.rotate(a * Math.PI / 2); g.beginPath(); g.ellipse(0, -s * .62, s * .26, s * .5, 0, 0, TAU); g.fill(); g.restore(); } } else { g.arc(s * .3, 0, s, .9, TAU - .9); g.stroke(); } g.restore(); }
      g.lineWidth = 5 * u;[.022, .978].forEach(y => { g.beginPath(); g.moveTo(x, y * dh); g.lineTo(x + dw, y * dh); g.stroke(); }); g.restore();
    }
    const I = g.getImageData(0, 0, c.width, dh), H = q.getImageData(0, 0, c.width, dh), Lc = leather.normalMap.image, W = c.width, h = new Float32Array(W * dh), O = q.createImageData(W, dh);
    for (let i = 0; i < W * dh; i++) { const x = i % W, y = (i / W) | 0; h[i] = H.data[i * 4] / 255 * 5 - I.data[i * 4] / 255 * .8 + G[(((x / u) | 0) * 7 + ((y / u) | 0) * 131) & 65535] * .28; }
    for (let i = 0; i < W * dh; i++) { const x = i % W, y = (i / W) | 0, dx = (h[y * W + Math.max(0, x - 1)] - h[y * W + Math.min(W - 1, x + 1)]) * .8, dy = (h[Math.min(dh - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) * .8, l = 1 / Math.sqrt(dx * dx + dy * dy + 1); O.data[i * 4] = (dx * l * .5 + .5) * 255; O.data[i * 4 + 1] = (dy * l * .5 + .5) * 255; O.data[i * 4 + 2] = (l * .5 + .5) * 255; O.data[i * 4 + 3] = 255; }
    q.putImageData(O, 0, 0); const t = x => { const m = new T.CanvasTexture(x); m.anisotropy = 8; return m; }; return { foil: t(c), normal: t(n) };
  }

  /* ══ 架上的書：圓背、硬殼、內縮的書頁（單位方塊，書背朝 +Z） ══ part：0 書殼、1 書背、2 書頁 */
  function shelfBook(far) {                                       /* far：只有書背和兩側，給遠處的書牆 */
    const P = [], N = [], U = [], K = [], I = []; const quad = (a, b, c, d, n, part, uv) => { const o = P.length / 3; [a, b, c, d].forEach((v, i) => { P.push(...v); N.push(...n); U.push(...(uv || [[0, 0], [1, 0], [1, 1], [0, 1]])[i]); K.push(part); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const cube = (x0, x1, y0, y1, z0, z1, p) => { quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], p); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], p); quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], p); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], p); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], p); };
    const t = .07, S = far ? 4 : phone ? 5 : 8, arc = i => { const k = i / S, a = (k - .5) * 2.1; return [Math.sin(a) / Math.sin(1.05) * .5, .5 - .13 * (1 - (Math.cos(a) - Math.cos(1.05)) / (1 - Math.cos(1.05))), Math.sin(a) * .9, Math.cos(a)]; };
    if (far) { quad([.5, -.5, .37], [.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .37], [1, 0, 0], 0); quad([-.5, -.5, -.5], [-.5, -.5, .37], [-.5, .5, .37], [-.5, .5, -.5], [-1, 0, 0], 0); quad([-.5, .5, .37], [.5, .5, .37], [.5, .5, -.5], [-.5, .5, -.5], [0, 1, 0], 0); }
    else { cube(-.5, -.5 + t, -.5, .5, -.5, .37, 0); cube(.5 - t, .5, -.5, .5, -.5, .37, 0); cube(-.5 + t, .5 - t, -.475, .475, -.47, .36, 2); }
    for (let i = 0; i < S; i++) { const a = arc(i), b = arc(i + 1), o = P.length / 3; [[a, -.5, 0], [b, -.5, 0], [b, .5, 1], [a, .5, 1]].forEach(([q, y, v], j) => { P.push(q[0], y, q[1]); const l = Math.hypot(q[2], q[3]); N.push(q[2] / l, 0, q[3] / l); U.push(((j === 0 || j === 3) ? i : i + 1) / S, v); K.push(1); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); if (!far) quad([a[0], .5, a[1]], [b[0], .5, b[1]], [b[0], .5, .34], [a[0], .5, .34], [0, 1, 0], 0); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setAttribute('aPart', new T.Float32BufferAttribute(K, 1)); g.setIndex(I); return g;
  }
  const shelfDark = { value: 0 };                                 /* 沒有即時燭影時，用這個把層板下緣壓暗 */
  /* 書的材質：書背取大圖的一格；燙金的地方變成金屬 */
  function bookMat(o) {
    const m = std({ normalMap: o.normal, normalScale: new T.Vector2(o.bump || 1, o.bump || 1) }, { roughness: .62, envMapIntensity: .9 }), U = { uA: { value: o.tex }, uHot: { value: -1 }, uT: { value: 0 }, uOc: shelfDark }; m.userData = U; m.customProgramCacheKey = () => (o.foil ? 'foil' : 'cloth');
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart,aId; attribute vec4 aRect; uniform float uHot; varying vec2 vR,vL; varying float vP,vH; varying vec3 vO;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvR=aRect.xy+uv*aRect.zw; vL=uv; vP=aPart; vO=position; vH=abs(aId-uHot)<.5?1.:0.;\n' + (o.foil ? 'vNormalMapUv=(aPart>.5&&aPart<1.5)?vR:vec2(.97+uv.x*.02,uv.y);' : 'vNormalMapUv=uv*vec2(1.2,3.4)+aId*.37;'));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uA; uniform float uT,uOc; varying vec2 vR,vL; varying float vP,vH; varying vec3 vO; float bFoil=0.,bPage=0.;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nif(vP>1.5){ float s=fract(sin(floor(vO.x*70.)*91.7)*4375.); diffuseColor.rgb=mix(vec3(.62,.5,.32),vec3(.86,.77,.6),s); bPage=1.; } else if(vP>.5){ vec4 k=texture2D(uA,vR,-.4); ' + (o.foil ? 'bFoil=k.r; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.68,.3),bFoil);' : 'diffuseColor.rgb=k.rgb;') + ' }' + (o.foil ? ' diffuseColor.rgb*=1.-.28*smoothstep(.35,.5,abs(vL.y-.5))*(1.-bFoil);' : '') + ' if(vP<1.5) diffuseColor.rgb*=1.-uOc*smoothstep(.6,1.,vL.y);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.27,bFoil); roughnessFactor=mix(roughnessFactor,1.,bPage);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=bFoil;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vH>.5){ float e=smoothstep(.36,.5,abs(vL.x-.5))+smoothstep(.455,.5,abs(vL.y-.5)); totalEmissiveRadiance+=diffuseColor.rgb*.22+vec3(1.,.62,.22)*e*(1.5+.6*sin(uT*5.+vL.y*9.)); }');
    };
    return m;
  }

  /* ══ 後製 ══ */
  const quadS = new T.Scene(), quadC = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quadM = new T.Mesh(tri); quadM.frustumCulled = false; quadS.add(quadM);
  const VS = 'varying vec2 v; void main(){ v=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
  const pass = (u, f) => new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + f, depthTest: false, depthWrite: false, toneMapped: false });
  const down = pass({ t: { value: null }, p: { value: new T.Vector2() }, first: { value: 0 } }, 'uniform sampler2D t; uniform vec2 p; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,v+o*p).rgb,vec3(40.)); return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.12):c; } void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.125+(s(vec2(-2.,0.))+s(vec2(2.,0.))+s(vec2(0.,-2.))+s(vec2(0.,2.)))*.0625; gl_FragColor=vec4(c,1.); }');
  const upP = pass({ t: { value: null }, b: { value: null }, p: { value: new T.Vector2() } }, 'uniform sampler2D t,b; uniform vec2 p; void main(){ vec3 c=texture2D(t,v).rgb*4.; c+=(texture2D(t,v+vec2(p.x,0.)).rgb+texture2D(t,v-vec2(p.x,0.)).rgb+texture2D(t,v+vec2(0.,p.y)).rgb+texture2D(t,v-vec2(0.,p.y)).rgb)*2.; c+=texture2D(t,v+p).rgb+texture2D(t,v-p).rgb+texture2D(t,v+vec2(p.x,-p.y)).rgb+texture2D(t,v+vec2(-p.x,p.y)).rgb; gl_FragColor=vec4(texture2D(b,v).rgb*.55+c/16.*.75,1.); }');
  const DEP = 'uniform sampler2D tD; uniform vec4 cam; float vz(vec2 u){ float d=texture2D(tD,u).x; return cam.x*cam.y/((cam.y-cam.x)*d-cam.y); } vec3 P(vec2 u){ float z=vz(u); return vec3((u*2.-1.)*cam.zw*-z,z); }\n';
  const ao = pass({ tD: { value: null }, cam: { value: new T.Vector4() } }, DEP + 'void main(){ vec3 p=P(v); if(p.z<-30.){ gl_FragColor=vec4(1.); return; } vec3 n=normalize(cross(dFdx(p),dFdy(p))); float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),R=.42,o=0.; vec2 r=R/(-p.z*2.*cam.zw); for(int i=0;i<12;i++){ float f=float(i),a=f*2.39996+g*6.2832; vec3 s=P(v+vec2(cos(a),sin(a))*sqrt((f+.5)/12.)*r)-p; float l=length(s); o+=max(0.,dot(n,s)/(l+.001)-.12)*smoothstep(R,R*.2,l); } gl_FragColor=vec4(clamp(1.-o*.2,0.,1.)); }');
  const comp = pass({ t: { value: null }, b: { value: null }, d2: { value: null }, tT: { value: null }, tD: { value: null }, cam: { value: new T.Vector4() }, px: { value: new T.Vector2() }, src: { value: new T.Vector2() }, dres: { value: new T.Vector2() }, mode: { value: 0 }, lite: { value: 0 }, hasB: { value: 0 }, dof: { value: 0 }, foc: { value: 1.5 }, ex: { value: 1 }, bl: { value: .1 }, pulse: { value: 0 }, time: { value: 0 } }, DEP + `
    uniform sampler2D t,b,d2,tT; uniform vec2 px,src,dres; uniform float dof,foc,ex,bl,pulse,time,mode,hasB,lite;
    vec3 dec(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),.002); }
    float coc(vec2 p){ return smoothstep(.35,2.2,-vz(p/dres)-foc); }
    vec3 get(vec2 u){ vec3 c=texture2D(t,u).rgb; if(mode>.5) return dec(c); vec4 e=texture2D(tT,u); return e.a>.5?c*exp2((e.rgb-.5)*7.):c; }
    vec3 crisp(vec2 u){ if(lite>.5) return get(u); vec2 p=1./src; vec3 c=get(u),n=get(u+vec2(0.,p.y)),s=get(u-vec2(0.,p.y)),e=get(u+vec2(p.x,0.)),w=get(u-vec2(p.x,0.)); vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w))); vec3 k=c+(c*4.-n-s-e-w)*(mode>.5?.16:.1); return clamp(k,lo,hi); }
    vec3 aces(vec3 c){ mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=A*c; vec3 a=c*(c+.0245786)-.000090537,q=c*(.983729*c+.4329510)+.238081; return clamp(B*(a/q),0.,1.); }
    vec3 soft(vec2 u){ vec3 c=vec3(0.); for(int i=0;i<12;i++){ float f=float(i),a=f*2.39996; c+=texture2D(d2,u+vec2(cos(a),sin(a))*sqrt((f+.5)/12.)*px*9.).rgb; } return c/12.; }
    void main(){ vec2 q=v-.5; vec3 c; if(pulse>.003){ vec2 o=q*pulse*.02; c=vec3(get(v+o).r,get(v).g,get(v-o).b); } else c=crisp(v);
      if(dof>.01){ vec2 q2=v*dres-.5,i2=floor(q2),f2=q2-i2; float k=mix(mix(coc(i2+.5),coc(i2+vec2(1.5,.5)),f2.x),mix(coc(i2+vec2(.5,1.5)),coc(i2+1.5),f2.x),f2.y)*dof; c=mix(c,soft(v),k); }
      if(hasB>.5) c+=texture2D(b,v).rgb*bl; c*=ex; float vg=1.-dot(q,q)*.72; c*=vg; c=mix(vec3(dot(c,vec3(.25,.6,.15))),c,1.08); c*=mix(vec3(.96,.99,1.06),vec3(1.04,1.,.94),smoothstep(.02,.5,dot(c,vec3(.33)))); c=aces(c); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(v*1000.+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014; gl_FragColor=vec4(c,1.); }`);
  /* 字的細節：場景用較低解析度算光影，書背、封面、招牌的圖案另外用螢幕的完整解析度補回去。
   * 做法是畫一張「清晰的圖案 ÷ 糊掉的圖案」的比值圖，乘回低解析度的畫面，光影不用重算。 */
  const detS = new T.Scene(), twins = [], detU = { tD: { value: null }, cam: { value: new T.Vector4() }, px: { value: new T.Vector2() }, bias: { value: 1 } }; detS.matrixWorldAutoUpdate = false;
  function detail(src, tex, inst) {
    const m = new T.ShaderMaterial({ uniforms: Object.assign({ t: { value: tex } }, detU), toneMapped: false, depthTest: false, depthWrite: false, vertexShader: (inst ? 'attribute float aPart; attribute vec4 aRect; varying float p;' : '') + 'varying vec2 v; varying float z; void main(){ ' + (inst ? 'v=aRect.xy+uv*aRect.zw; p=aPart; vec4 q=viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);' : 'v=uv; vec4 q=viewMatrix*modelMatrix*vec4(position,1.);') + ' z=q.z; gl_Position=projectionMatrix*q; }',
      fragmentShader: DEP + 'uniform sampler2D t; uniform vec2 px; uniform float bias; varying vec2 v; varying float z;' + (inst ? ' varying float p;' : '') + ' void main(){ ' + (inst ? 'if(p<.5||p>1.5) discard; ' : '') + 'float d=vz(gl_FragCoord.xy*px); if(z<d-.02+d*.012) discard; vec3 s=texture2D(t,v,-.6).rgb,b=texture2D(t,v,bias).rgb; vec3 r=(s+.035)/(b+.035); gl_FragColor=vec4(clamp(log2(r)/7.+.5,0.,1.),1.); }' });
    let o; if (inst) { o = new T.InstancedMesh(src.geometry, m, src.count); o.instanceMatrix = src.instanceMatrix; } else o = new T.Mesh(src.userData.face, m); o.frustumCulled = false; o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; detS.add(o); twins.push({ o, src, sph: new T.Sphere() }); return m.uniforms.t;
  }
  const fru = new T.Frustum(), pvm = new T.Matrix4();
  function seen(s) { for (let o = s; o; o = o.parent) if (!o.visible) return false; return true; }

  /* 時間累積：每格把鏡頭偏移不到一個像素，再把前幾格對齊疊起來，解析度和反鋸齒一次補回來 */
  const taa = pass({ t: { value: null }, h: { value: null }, tA: { value: null }, tT: { value: null }, tD: { value: null }, cam: { value: new T.Vector4() }, res: { value: new T.Vector2() }, out_: { value: new T.Vector2() }, apx: { value: new T.Vector2() }, jit: { value: new T.Vector2() }, inv: { value: new T.Matrix4() }, prev: { value: new T.Matrix4() }, useA: { value: 0 }, useH: { value: 0 } }, DEP + `
    uniform sampler2D t,h,tA,tT; uniform vec2 res,out_,apx,jit; uniform mat4 inv,prev; uniform float useA,useH;
    vec3 enc(vec3 c){ return c/(1.+max(c.r,max(c.g,c.b))); } vec3 dec(vec3 c){ return c/max(1.-max(c.r,max(c.g,c.b)),.002); }
    vec3 cat(vec2 u){ vec2 p=u*out_,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w; vec2 a=(c-1.)/out_,b=(c+o)/out_,d=(c+2.)/out_; vec3 r=texture2D(h,vec2(b.x,a.y)).rgb*w.x*w0.y+texture2D(h,vec2(a.x,b.y)).rgb*w0.x*w.y+texture2D(h,b).rgb*w.x*w.y+texture2D(h,vec2(d.x,b.y)).rgb*w3.x*w.y+texture2D(h,vec2(b.x,d.y)).rgb*w.x*w3.y; return max(r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y),0.); }
    void main(){ vec2 q=v*res+jit,c=floor(q)+.5; vec3 s=vec3(0.),m=vec3(0.),m2=vec3(0.),lo=vec3(9.),hi=vec3(0.); float w=0.,near=1.,best=0.;
      for(int y=-1;y<2;y++) for(int x=-1;x<2;x++){
      #ifdef LITE
        if(x*x+y*y>1) continue;
      #endif
        vec2 p=c+vec2(float(x),float(y)),d=p-q; vec3 k=enc(min(texture2D(t,p/res).rgb,vec3(60.))); float g=exp(-dot(d,d)*2.3); s+=k*g; w+=g; best=max(best,g); m+=k; m2+=k*k; lo=min(lo,k); hi=max(hi,k); 
      #ifndef LITE
        if(abs(x)==abs(y)) near=min(near,texture2D(tD,p/res).x);
      #else
        if(x==0&&y==0) near=texture2D(tD,p/res).x;
      #endif
      }
      #ifdef LITE
      const float K=5.;
      #else
      const float K=9.;
      #endif
      s/=w; m/=K; vec3 sd=sqrt(max(m2/K-m*m,0.)); lo=max(lo,m-sd*1.35); hi=min(hi,m+sd*1.35); lo=min(lo,s); hi=max(hi,s);
      vec4 e=texture2D(tT,v); vec3 r=e.a>.5?exp2((e.rgb-.5)*7.):vec3(1.); float a=1.; if(useA>.5){ float o=0.; for(int y=-1;y<2;y++) for(int x=-1;x<2;x++) o+=texture2D(tA,v+vec2(float(x),float(y))*apx*1.3).r; a=mix(o/9.,1.,smoothstep(.5,.8,max(s.r,max(s.g,s.b)))); }
      r*=a; vec3 cur=dec(s)*r; float up=0.; vec3 L=enc(dec(lo)*r),H=enc(dec(hi)*r); cur=enc(cur); vec4 wp=inv*vec4(v*2.-1.,near*2.-1.,1.); wp/=wp.w; vec4 pp=prev*wp; vec2 u=pp.xy/pp.w*.5+.5;
      if(useH<.5||u.x<0.||u.y<0.||u.x>1.||u.y>1.){ gl_FragColor=vec4(cur,1.); return; }
      
      #ifdef LITE
      vec3 old=clamp(texture2D(h,u).rgb,L,H);
      #else
      vec3 old=clamp(cat(u),L,H);
      #endif
       float mv=length((u-v)*out_),al=mix(.055,.13,clamp(mv*.5,0.,1.))*(.35+best*1.1); al=mix(al,.6,smoothstep(.62,.85,max(cur.r,max(cur.g,cur.b)))); gl_FragColor=vec4(mix(old,cur,al),1.); }`);
  const taaL = taa.clone(); taaL.fragmentShader = '#define LITE\n' + taa.fragmentShader; taaL.uniforms = taa.uniforms;
  let lite = false, main = null, aoT = null, D = [], Uu = [], hist = [], detT = null, W = 0, H = 0, OW = 0, OH = 0, tier = '', hk = 0, hasH = false, nj = 0;
  const blit = (m, t) => { quadM.material = m; R.setRenderTarget(t); R.render(quadS, quadC); };
  const rt = (w, h, ty) => new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: ty || T.HalfFloatType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  function resize(w, h, ow, oh, o) {                              /* w×h：場景解析度；ow×oh：螢幕解析度；o：{glow, ao, wide, taa} */
    const key = [w, h, ow, oh, JSON.stringify(o)].join(); if (key === tier) return; tier = key; lite = !!o.lite; W = w; H = h; OW = ow; OH = oh; hasH = false;[main, aoT, detT, ...hist, ...D, ...Uu].forEach(x => { if (x) { x.depthTexture && x.depthTexture.dispose(); x.dispose(); } }); D = []; Uu = []; hist = []; aoT = null;
    main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }); main.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); if (o.ao) aoT = rt(w / 2, h / 2); if (o.taa) hist = [rt(ow, oh), rt(ow, oh)]; detT = rt(ow, oh, T.UnsignedByteType);
    let a = w / 2, b = h / 2; for (let i = 0; o.glow && i < (o.wide ? 6 : 5) && a > 6 && b > 6; i++) { D.push(rt(a, b)); Uu.push(rt(a, b)); a /= 2; b /= 2; }
  }
  const post = { exposure: 1.12, bloom: .15, dof: 0, focus: 1.5, pulse: 0, parts: 1 }, halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }, vp = new T.Matrix4(), pvp = new T.Matrix4(), oldC = new T.Color();
  function render(scene, cam, t) {
    const th = Math.tan(cam.fov * Math.PI / 360), cv = [cam.near, cam.far, th * cam.aspect, th], pe = cam.projectionMatrix.elements, p8 = pe[8], p9 = pe[9]; let jx = 0, jy = 0; cam.updateMatrixWorld(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (hist.length) { nj = nj % 16 + 1; jx = halton(nj, 2) - .5; jy = halton(nj, 3) - .5; pe[8] -= jx * 2 / W; pe[9] -= jy * 2 / H; }
    R.setRenderTarget(main); R.render(scene, cam); pe[8] = p8; pe[9] = p9;
    /* 細節比值圖 */
    detU.tD.value = main.depthTexture; detU.cam.value.set(...cv); detU.px.value.set(1 / OW, 1 / OH); detU.bias.value = Math.log2(OW / W) + (hist.length ? .55 : .35); fru.setFromProjectionMatrix(vp);
    twins.forEach(w => { const s = w.src; w.o.visible = seen(s); if (!w.o.visible) return; if (s.isInstancedMesh) { if (!s.boundingSphere) s.computeBoundingSphere(); w.o.visible = fru.intersectsSphere(s.boundingSphere); w.o.count = s.count; } else { w.o.matrixWorld.copy(s.matrixWorld); if (s.userData.faceZ) w.o.matrixWorld.multiply(pvm.makeTranslation(0, 0, s.userData.faceZ)); } });
    R.getClearColor(oldC); const oa = R.getClearAlpha(); R.setRenderTarget(detT); R.setClearColor(0x808080, 0); R.clear(true, false, false); const ac = R.autoClear; R.autoClear = false; R.render(detS, cam); R.autoClear = ac; R.setClearColor(oldC, oa);
    if (aoT) { ao.uniforms.tD.value = main.depthTexture; ao.uniforms.cam.value.set(...cv); blit(ao, aoT); }
    let top = null; if (D.length) { let src = main; D.forEach((d, i) => { down.uniforms.t.value = src.texture; down.uniforms.p.value.set(1 / src.width, 1 / src.height); down.uniforms.first.value = i ? 0 : 1; blit(down, d); src = d; }); top = D[D.length - 1]; for (let i = D.length - 2; i >= 0; i--) { upP.uniforms.t.value = top.texture; upP.uniforms.b.value = D[i].texture; upP.uniforms.p.value.set(1 / top.width, 1 / top.height); blit(upP, Uu[i]); top = Uu[i]; } }
    const u = comp.uniforms; if (hist.length) { const a = taa.uniforms; a.t.value = main.texture; a.h.value = hist[hk].texture; a.tA.value = aoT && aoT.texture; a.useA.value = aoT ? 1 : 0; if (aoT) a.apx.value.set(1 / aoT.width, 1 / aoT.height); a.tT.value = detT.texture; a.tD.value = main.depthTexture; a.cam.value.set(...cv); a.res.value.set(W, H); a.out_.value.set(OW, OH); a.jit.value.set(-jx, -jy); a.inv.value.copy(vp).invert(); a.prev.value.copy(pvp); a.useH.value = hasH ? 1 : 0; hk ^= 1; blit(lite ? taaL : taa, hist[hk]); hasH = true; u.t.value = hist[hk].texture; } else u.t.value = main.texture; pvp.copy(vp);
    u.mode.value = hist.length ? 1 : 0; u.lite.value = lite ? 1 : 0; u.tT.value = detT.texture; u.dres.value.set(W, H); u.src.value.set(hist.length ? OW : W, hist.length ? OH : H); u.b.value = top && top.texture; u.hasB.value = top ? 1 : 0; u.d2.value = D[1] ? D[1].texture : main.texture; u.tD.value = main.depthTexture; u.cam.value.set(...cv); u.px.value.set(1 / OW, 1 / OH).multiplyScalar(OH / 800); u.dof.value = top ? post.dof : 0; u.foc.value = post.focus; u.ex.value = post.exposure; u.bl.value = post.bloom; u.pulse.value = post.pulse; u.time.value = t % 7; blit(comp, null);
  }

  /* ══ 魔法著色器 ══ */
  const NOI = 'float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+1.),f.x),f.y); } float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p=p*2.03+7.1; a*=.5; } return s; }\n';
  const add = o => new T.ShaderMaterial(Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }, o));
  const clock = { value: 0 };

  /* 粒子：CPU 算力、GPU 畫星芒 */
  const PN = phone ? 900 : 2600, pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN * 2), pv = new Float32Array(PN * 3), pl = new Float32Array(PN), pm = new Float32Array(PN), pz = new Float32Array(PN), pa = new Array(PN).fill(null), pg = new T.BufferGeometry();
  pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); pg.setAttribute('aS', new T.BufferAttribute(ps, 2)); let ph = 0;
  const parts = new T.Points(pg, add({ uniforms: { uT: clock, uH: { value: 800 } }, vertexShader: 'attribute vec3 color; attribute vec2 aS; uniform float uH,uT; varying vec3 c; varying float a,r; void main(){ c=color; a=aS.y*(.65+.35*sin(uT*14.+position.x*40.+position.y*31.)); r=position.x*9.; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.004?0.:clamp(aS.x*uH/-m.z,1.5,120.); }', fragmentShader: 'varying vec3 c; varying float a,r; void main(){ vec2 p=gl_PointCoord*2.-1.; float d=length(p),g=exp(-d*d*9.)+.22*exp(-d*3.4)*(1.-smoothstep(.7,1.,d)); float s=exp(-abs(p.x)*22.)*exp(-abs(p.y)*3.2)+exp(-abs(p.y)*22.)*exp(-abs(p.x)*3.2); gl_FragColor=vec4(c*(g*2.6+s*.8*(1.-smoothstep(.6,1.,d)))*a,1.); }' })); parts.frustumCulled = false;
  function emit(n, o) {
    fresh = true; n *= post.parts; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) { const k = ph; ph = (ph + 1) % PN; const j = k * 3, th = Math.random() * TAU, z = Math.random() * 2 - 1, r = Math.sqrt(1 - z * z), s = (o.speed || 0) * (.4 + Math.random() * .8), sp = o.spread || 0; pp[j] = o.x + (Math.random() - .5) * sp * (o.sx || 1); pp[j + 1] = o.y + (Math.random() - .5) * sp * (o.sy || 1); pp[j + 2] = o.z + (Math.random() - .5) * sp; pv[j] = r * Math.cos(th) * s + (o.vx || 0); pv[j + 1] = z * s + (o.vy || 0); pv[j + 2] = r * Math.sin(th) * s + (o.vz || 0); const c = o.color || [1, .62, .22], q = .7 + Math.random() * .6; pc[j] = c[0] * q; pc[j + 1] = c[1] * q; pc[j + 2] = c[2] * q; pl[k] = pm[k] = (o.life || 1.4) * (.6 + Math.random() * .7); pz[k] = (o.size || .05) * (.5 + Math.random()); pa[k] = o.to || null; }
  }
  let alive = 0, fresh = false;
  function stepParts(dt, t) {
    if (!alive && !fresh) return; alive = 0;
    for (let k = 0; k < PN; k++) { if (pl[k] <= 0) { if (ps[k * 2 + 1]) ps[k * 2 + 1] = 0; continue; } pl[k] -= dt; alive++; const j = k * 3, x = pp[j], y = pp[j + 1], z = pp[j + 2], a = pa[k], life = pl[k] / pm[k];
      if (a) { const u = 1 - life, dx = a.x - x, dy = a.y - y, dz = a.z - z, d = Math.hypot(dx, dy, dz) + .01, f = 3 + u * u * 46; pv[j] += (dx / d * f + dz / d * 5 * (1 - u)) * dt; pv[j + 1] += (dy / d * f + .8) * dt; pv[j + 2] += (dz / d * f - dx / d * 5 * (1 - u)) * dt; if (d < .22) pl[k] = Math.min(pl[k], .05); }
      else pv[j + 1] -= .22 * dt;
      const m = 1.5; pv[j] += (Math.sin(y * 3.1 + t * 1.3) + Math.cos(z * 2.7 - t)) * m * dt * .5; pv[j + 1] += (Math.sin(z * 3.3 + t * 1.1) + Math.cos(x * 2.9 + t)) * m * dt * .4; pv[j + 2] += (Math.sin(x * 3.7 - t * .9) + Math.cos(y * 2.3 + t)) * m * dt * .5; const g = Math.exp(-dt * 1.9); pv[j] *= g; pv[j + 1] *= g; pv[j + 2] *= g; pp[j] = x + pv[j] * dt; pp[j + 1] = Math.max(.02, y + pv[j + 1] * dt); pp[j + 2] = z + pv[j + 2] * dt; ps[k * 2] = pz[k]; ps[k * 2 + 1] = Math.min(1, life * 2.2) * Math.min(1, (1 - life) * 12); }
    pg.attributes.position.needsUpdate = pg.attributes.aS.needsUpdate = true; if (fresh) pg.attributes.color.needsUpdate = true; fresh = false; parts.visible = alive > 0;
  }

  /* 法陣：二十八星宿 */
  const circleT = (() => { const c = document.createElement('canvas'), w = c.width = c.height = phone ? 512 : 1024, g = c.getContext('2d'); g.scale(w / 1024, w / 1024); g.translate(512, 512); g.strokeStyle = g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const ring = (r, l) => { g.lineWidth = l; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); };
    [[500, 5], [486, 2], [410, 3], [398, 1.5], [296, 4], [284, 1.5], [150, 3], [138, 1.5]].forEach(a => ring(...a));[...'角亢氐房心尾箕斗牛女虛危室壁奎婁胃昴畢觜參井鬼柳星張翼軫'].forEach((s, i) => { g.save(); g.rotate(i / 28 * TAU); g.font = '700 50px ' + SERIF; g.fillText(s, 0, -447); g.restore(); });
    for (let i = 0; i < 84; i++) { g.save(); g.rotate(i / 84 * TAU); g.lineWidth = i % 3 ? 1.5 : 4; g.beginPath(); g.moveTo(0, -396); g.lineTo(0, i % 3 ? -384 : -372); g.stroke(); g.restore(); } g.lineWidth = 3; for (let k = 0; k < 2; k++) for (let j = 0; j < 4; j++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = (i / 3 + j / 12 + k / 24) * TAU; g.lineTo(Math.cos(a) * (k ? 284 : 372), Math.sin(a) * (k ? 284 : 372)); } g.stroke(); }
    [...'日月金木水火土'].forEach((s, i) => { g.save(); g.rotate(i / 7 * TAU); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, -217, 42, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 3; g.beginPath(); g.arc(0, -217, 40, 0, TAU); g.stroke(); g.font = '700 46px ' + SERIF; g.fillText(s, 0, -215); g.restore(); });
    g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 44 : 128; g.lineTo(Math.cos(i / 16 * TAU) * r, Math.sin(i / 16 * TAU) * r); } g.closePath(); g.lineWidth = 3; g.stroke(); const t = new T.CanvasTexture(c); t.anisotropy = 8; return t; })();
  function circle(size, col, solid) {                            /* solid：線條寫入深度，景深才不會把它糊掉 */
    const m = new T.Mesh(new T.PlaneGeometry(size, size), add({ side: T.DoubleSide, depthWrite: !!solid, uniforms: { t: { value: circleT }, k: { value: 0 }, uT: clock, c: { value: new T.Vector3(...(col || [2.6, 1.35, .42])) } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOI + 'uniform sampler2D t; uniform float k,uT; uniform vec3 c; varying vec2 v; vec2 ro(vec2 p,float a){ return mat2(cos(a),-sin(a),sin(a),cos(a))*p; } void main(){ float r=length(v); if(r>1.||k<.002) discard; float d=r>.79?.12:r>.57?-.2:r>.29?.34:-.6; vec2 p=ro(v,uT*d); float s=texture2D(t,p*.5+.5).a; float a=atan(v.y,v.x)/6.2832+.5,w=smoothstep(0.,.12,k*1.35-a*.55-(1.-r)*.5); float e=exp(-pow((k*1.35-a*.55-(1.-r)*.5)*9.,2.))*step(k,.995); float f=.75+.25*n2(v*9.+uT*1.4); float g=exp(-abs(r-.97)*26.)*.12+exp(-abs(r-.57)*24.)*.08; gl_FragColor=vec4(c*(s*f*(1.+e*5.)+g)*w*min(1.,k*3.),1.);' + (solid ? ' if(s*w<.12) discard;' : '') + ' }' })); m.userData = m.material.uniforms; m.renderOrder = 3; return m;
  }

  /* 燭火 */
  function flames(n) {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.attributes.position = q.attributes.position; g.attributes.uv = q.attributes.uv; const o = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), l = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('o', o); g.setAttribute('l', l); g.instanceCount = n;
    const m = new T.Mesh(g, add({ uniforms: { uT: clock }, vertexShader: 'attribute vec4 o; attribute vec2 l; varying vec2 v; varying float s; void main(){ v=uv; s=o.w; vec2 p=position.xy*vec2(.62,.8)+vec2(0.,.25); p.x+=l.x*uv.y*uv.y*.5; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); gl_Position=projectionMatrix*modelViewMatrix*vec4(o.xyz+r*p.x+vec3(0.,p.y,0.),1.); }', fragmentShader: NOI + 'uniform float uT; varying vec2 v; varying float s; void main(){ vec2 p=vec2((v.x-.5)*2.,v.y); float t=uT*2.6+s*17.; p.x+=(n2(vec2(p.y*3.-t,s*9.))-.5)*.55*p.y; p.x*=1.15; float y=p.y*1.5-.13,w=.27*sqrt(max(y,0.))*(1.-smoothstep(.05,1.,y))*1.55; float d=abs(p.x)/max(w,.001),b=(1.-smoothstep(.45,1.,d))*step(0.,y)*step(y,1.); float core=(1.-smoothstep(0.,.75,d))*smoothstep(.9,.15,y); vec3 c=mix(vec3(5.,1.3,.16),vec3(16.,10.,4.4),core)*b; c+=vec3(.12,.3,1.4)*b*smoothstep(.22,0.,y); float h=exp(-dot(p-vec2(0.,.34),p-vec2(0.,.34))*5.); c+=vec3(.8,.34,.08)*h*(.9+.2*sin(t*5.)); vec2 e=abs(v-.5)*2.; gl_FragColor=vec4(c*(1.-smoothstep(.8,1.,max(e.x,e.y))),1.); }' })); m.frustumCulled = false; m.renderOrder = 4; m.userData = { o, l }; return m;
  }

  /* 燈裡的光球 */
  function orb() { const m = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), add({ uniforms: { uT: clock, k: { value: 0 }, s: { value: Math.random() * 9 }, f: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v=uv*2.-1.; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy; gl_Position=projectionMatrix*m; }', fragmentShader: NOI + 'uniform float uT,k,s,f; varying vec2 v; void main(){ float r=length(v),R=.17; float a=atan(v.y,v.x); vec3 c=vec3(0.); if(r<R){ float z=sqrt(R*R-r*r)/R; vec2 p=v/R/(1.+z)*1.8; float n=fb(p*2.+vec2(uT*.35,-uT*.22)+fb(p*2.6-uT*.3+s)*1.8+s); c=mix(vec3(1.2,.28,.03),vec3(5.5,3.4,1.3),smoothstep(.3,.72,n))*(.7+.6*pow(1.-z,2.)); } float h=exp(-max(r-R,0.)*9.)*.55+exp(-r*3.2)*.16; float ray=.7+.6*fb(vec2(a*2.6+s,uT*.3)); c+=vec3(1.5,.68,.2)*h*ray*step(R,r); float w=exp(-pow((r-(1.-f)*1.05)*16.,2.))*f; c+=vec3(3.,1.7,.6)*w*step(.01,f); gl_FragColor=vec4(c*k*(1.-smoothstep(.75,1.,r)),1.); }' })); m.renderOrder = 4; m.userData = m.material.uniforms; return m; }

  /* 窗光：沿著光的方向切成薄片，裡面有流動的塵 */
  /* 光帶：一條永遠面向鏡頭的帶子。draw(f, cam) 的 f(u, V) 給出 u=0（尾）到 1（頭）的位置 */
  function ribbon(w, col) {
    const n = phone ? 28 : 44, g = new T.BufferGeometry(), P = new Float32Array(n * 6), U = new Float32Array(n * 4), I = []; for (let i = 0; i < n; i++) { U.set([i / (n - 1), -1, i / (n - 1), 1], i * 4); if (i) { const a = i * 2 - 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setIndex(I);
    const m = new T.Mesh(g, add({ side: T.DoubleSide, uniforms: { k: { value: 0 }, tail: { value: 1 }, uT: clock, c: { value: new T.Vector3(...(col || [2.4, 1.3, .45])) } }, vertexShader: 'varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOI + 'uniform float k,tail,uT; uniform vec3 c; varying vec2 v; void main(){ float y=v.y*v.y,f=.55+.75*n2(vec2(v.x*11.-uT*7.,v.y*1.5+3.)); float a=mix(1.,smoothstep(0.,.75,v.x)*v.x,tail)*smoothstep(1.,.97,v.x*.985); gl_FragColor=vec4((c*(exp(-y*7.)*.55*f)+vec3(1.5,1.35,1.05)*exp(-y*70.)*f)*a*k,1.); }' })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false;
    const A = Array.from({ length: n }, () => new T.Vector3()), d = new T.Vector3(), e = new T.Vector3(); m.userData = m.material.uniforms;
    m.userData.draw = (f, cam) => { for (let i = 0; i < n; i++) f(i / (n - 1), A[i]); for (let i = 0; i < n; i++) { d.copy(A[Math.min(n - 1, i + 1)]).sub(A[Math.max(0, i - 1)]); e.copy(A[i]).sub(cam.position); const z = e.length(); d.cross(e).normalize().multiplyScalar(w * Math.max(.55, z * .16)); P.set([A[i].x - d.x, A[i].y - d.y, A[i].z - d.z, A[i].x + d.x, A[i].y + d.y, A[i].z + d.z], i * 6); } g.attributes.position.needsUpdate = true; };
    return m;
  }
  function shaft(w, y0, y1, z, dir) {
    const P = [], U = [], I = [], N = phone ? 5 : 11; for (let i = 0; i < N; i++) { const x = (i / (N - 1) - .5) * w, a = y0 / -dir.y, b = y1 / -dir.y, o = P.length / 3; P.push(x, y0, z, x, y1, z, x + dir.x * b, .01, z + dir.z * b, x + dir.x * a, .01, z + dir.z * a); U.push(0, i * 3.7, 1, i * 3.7, 1, i * 3.7 + 1, 0, i * 3.7 + 1); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new T.Mesh(g, add({ side: T.DoubleSide, uniforms: { uT: clock, a: { value: .24 / N } }, vertexShader: 'varying vec2 v; varying vec3 w; void main(){ v=uv; w=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOI + 'uniform float uT,a; varying vec2 v; varying vec3 w; void main(){ float l=fract(v.y*.99999); float n=fb(w.zy*vec2(.7,.9)+vec2(uT*.05,-uT*.03)+w.x*2.3); float bars=smoothstep(.0,.06,abs(fract(v.x*4.)-.5)-.02); float e=smoothstep(0.,.08,v.x)*smoothstep(1.,.86,v.x); gl_FragColor=vec4(vec3(.42,.62,1.)*a*e*(.35+bars*.65)*(.35+n*1.3)*(1.-l*.72),1.); }' })); m.frustumCulled = false; m.renderOrder = 2; return m;
  }

  /* 圓頂外：銀河、極光、流星 */
  function sky() { const m = new T.Mesh(new T.SphereGeometry(80, 48, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, toneMapped: false, uniforms: { uT: clock, k: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: NOI + `uniform float uT,k; varying vec3 d;
    float st(vec2 p,float s,float th){ vec2 i=floor(p*s),f=fract(p*s)-.5; float h=h1(i); vec2 o=vec2(h1(i+3.1),h1(i+7.7))-.5; float b=step(th,h); return b*exp(-dot(f-o*.7,f-o*.7)*(90.+h*90.))*(.5+.5*sin(uT*(1.+h*3.)+h*60.)*.5+.3); }
    void main(){ vec3 n=normalize(d); vec2 p=n.xz/(1.+max(n.y,0.)); vec3 c=mix(vec3(.012,.03,.075),vec3(.004,.008,.028),n.y); float q=dot(p,normalize(vec2(.6,1.)))-.06,m=exp(-q*q*16.); float nb=fb(p*5.+3.)*fb(p*9.-2.); c+=m*(vec3(.16,.13,.3)*nb*3.4+vec3(.3,.12,.12)*pow(fb(p*7.+11.),4.)*3.)*(1.-smoothstep(.5,.75,fb(p*8.+20.))*.8);
      c+=vec3(1.,.92,.8)*(st(p,34.,.86)*2.2+st(p+4.,70.,.8)*1.1+st(p+9.,130.,.72-m*.25)*.6); float ar=0.; for(int i=0;i<3;i++){ float f=float(i); float w=p.y*1.3+.32*sin(p.x*3.+uT*.11+f*1.7)+.16*sin(p.x*7.-uT*.17+f)-.25+f*.2; ar+=exp(-abs(w)*(w>0.?5.:26.))*(.45+.55*n2(vec2(p.x*34.+f*9.,uT*.5+f)))*(.5+.5*n2(vec2(p.x*4.-uT*.16,f*3.))); } c+=mix(vec3(.06,.85,.5),vec3(.5,.18,.9),smoothstep(-.3,.75,p.y))*ar*.5*k;
      float s=uT*.17,id=floor(s),u=fract(s)*6.; if(u<1.){ vec2 a=vec2(h1(vec2(id,1.))-.5,h1(vec2(id,2.))-.5)*1.1,v=normalize(vec2(h1(vec2(id,3.))-.5,-.5)); vec2 r=p-a-v*u*.8; float al=dot(r,v); c+=vec3(3.,2.8,2.4)*exp(-abs(dot(r,vec2(-v.y,v.x)))*420.)*smoothstep(-.3,0.,al)*step(al,0.)*sin(u*3.14); } gl_FragColor=vec4(c*smoothstep(0.,.25,k),1.); }` })); m.visible = false; m.renderOrder = -5; m.frustumCulled = false; return m; }

  /* 從書頁飛出來的字 */
  const GN = 72, glyphC = document.createElement('canvas'); glyphC.width = glyphC.height = 512; const glyphTx = new T.CanvasTexture(glyphC), gg = new T.BufferGeometry(), gs = new Float32Array(GN * 4); for (let i = 0; i < GN; i++) gs.set([i % 64, rnd(), rnd(), rnd()], i * 4);
  gg.setAttribute('position', new T.BufferAttribute(new Float32Array(GN * 3), 3)); gg.setAttribute('s', new T.BufferAttribute(gs, 4));
  const glyphs = new T.Points(gg, add({ uniforms: { t: { value: glyphTx }, k: { value: 0 }, uH: { value: 800 } }, vertexShader: 'attribute vec4 s; uniform float k,uH; varying float i,a,r; void main(){ i=s.x; float t=clamp(k*1.9-s.y*.75,0.,1.),e=1.-pow(1.-t,2.2); float an=s.z*6.2832+e*(2.2+s.w*2.),R=e*(.25+s.w*.75); vec3 p=vec3((s.z-.5)*.8*(1.-e)+cos(an)*R,(s.w-.5)*.9*(1.-e)+sin(an)*R*.75,.08+e*(.45+s.y*.6)); vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; a=smoothstep(0.,.12,t)*(1.-smoothstep(.62,1.,t)); r=(s.w-.5)*2.6*e; gl_PointSize=a<.01?0.:(.05+s.y*.06)*(.6+e)*uH/-m.z; }', fragmentShader: 'uniform sampler2D t; varying float i,a,r; void main(){ vec2 p=gl_PointCoord-.5; p=mat2(cos(r),-sin(r),sin(r),cos(r))*p+.5; if(p.x<0.||p.x>1.||p.y<0.||p.y>1.) discard; vec2 c=vec2(mod(i,8.),floor(i/8.)); vec2 u=(c+p)/8.; u.y=1.-u.y; float g=texture2D(t,u).a; gl_FragColor=vec4(vec3(5.,2.7,.9)*g*a,1.); }' })); glyphs.frustumCulled = false; glyphs.visible = false; glyphs.renderOrder = 5;
  function setGlyphs(s) { const L = [...new Set([...s].filter(c => /[\u3400-\u9fff]/.test(c)))], g = glyphC.getContext('2d'); g.clearRect(0, 0, 512, 512); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px ' + SERIF; for (let i = 0; i < 64; i++) g.fillText(L[i % L.length] || '書', (i % 8) * 64 + 32, Math.floor(i / 8) * 64 + 34); glyphTx.needsUpdate = true; }

  return { detail, shelfDark, std, surface, timber, walnut, marble, plaster, metal, leather, cloth, floorS, tooling, DN, shelfBook, bookMat, post, resize, render, parts, emit, stepParts, circle, ribbon, flames, orb, shaft, sky, glyphs, setGlyphs, clock, setH(h) { parts.material.uniforms.uH.value = glyphs.material.uniforms.uH.value = h; } };
};
