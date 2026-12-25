/* @component cloudnet 去噪小網路
 * @group 資料
 * @since 2026-12-26
 * @needs stage drag
 * @desc 擴散模型那一類的頁面用：在瀏覽器裡當場訓練一個小網路，學會替平面上的點雲去噪。網路（兩層 SiLU、反向傳播、Adam、EMA）、訓練台（按鈕、步數、損失、學習曲線）、玩具形狀、可以手塗的目標畫板、發光圓點都在這裡；頁面只寫「一個乾淨點怎麼變成一筆樣本」和自己的採樣器。點一律攤平成 [x0, y0, x1, y1…]。
 * @use var C = PK.cloudnet, pad = C.pad('cv', {change: 原因 => {…}}); pad.set(C.cloud('moons', 900))，pad.set(null) 改成自己畫，標準化好的點在 pad.cloud；C.bench({at:'區塊', btn:…, step:…, loss:…, bar:…, curve:…, start: () => C.trainer({data:pad.cloud, steps:2800, sample: (x, y, r) => [加噪後 x, 加噪後 y, 雜訊程度 0..1, 答案 x, 答案 y]}), done: tr => {…}})；練完用 C.run(tr.ema, x, y, 雜訊程度) → [ox, oy]；畫點用 var v = C.view('cv2', {ext:3}); v.show(點)。畫布加 class="pk-cloud"（正方形）或 "pk-loss"（學習曲線）
 * @count PK\.cloudnet
 * @demo <div class="pk-seg" role="group" aria-label="形狀" id="s"><button type="button" aria-pressed="true" value="moons">雙月</button><button type="button" aria-pressed="false" value="spiral">螺旋</button><button type="button" aria-pressed="false" value="heart">愛心</button><button type="button" aria-pressed="false" value="">自己畫</button></div><canvas class="pk-cloud" id="c" style="max-width:260px;margin-top:12px" role="img" aria-label="點雲"></canvas>
 * @js var C=PK.cloudnet,p=C.pad($('c'),{ext:2.4});PK.seg($('s'),function(v,b){p.set(b.value?C.cloud(v,600):null);});p.set(C.cloud('moons',600));
 */
PK.cloudnet = (function () {
  'use strict';
  var gauss = PK.gauss, PI = Math.PI, KEYS = ['W1', 'b1', 'W2', 'b2', 'W3', 'b3'];
  function node(x) { return typeof x === 'string' ? document.getElementById(x) : x; }

  /* ── 玩具形狀：(亂數, 點數) → 點 ─────────────────────── */
  function each(n, fn) { for (var P = [], i = 0; i < n; i++) fn(P, i); return P; }
  function fill(r, n, w, h, inside) {                        /* 在 ±w × ±h 的框裡亂丟，落在裡面的才留 */
    for (var P = [], k = n * 90, x, y; P.length < n * 2 && k; k--) { x = (r() * 2 - 1) * w; y = (r() * 2 - 1) * h; if (inside(x, y)) P.push(x, y); }
    return P;
  }
  var shapes = {
    moons: function (r, n, sd) {                             /* 雙月：機器學習的經典玩具；sd＝粗細 */
      sd = sd || .05;
      return each(n, function (P, i) {
        var t = r() * PI, x = Math.cos(t), y = Math.sin(t);
        if (i % 2) { x = 1 - x; y = 1 - y - .5; }
        P.push(x - .5 + gauss(r) * sd, y - .25 + gauss(r) * sd);
      });
    },
    spiral: function (r, n) {                                /* 雙臂螺旋 */
      return each(n, function (P, i) {
        var u = Math.sqrt(r()), R = .12 + u * 1.05, a = u * 3.1 * PI + i % 2 * PI + gauss(r) * .05;
        P.push(R * Math.cos(a) + gauss(r) * .03, R * Math.sin(a) + gauss(r) * .03);
      });
    },
    blobs: function (r, n, d, sd) {                          /* 四團高斯，中心在 (±d, ±d) */
      d = d || 1.7; sd = sd || .18;
      return each(n, function (P, i) { P.push((i & 1 ? d : -d) + gauss(r) * sd, (i & 2 ? d : -d) + gauss(r) * sd); });
    },
    ring: function (r, n) {                                  /* 圓環 */
      return each(n, function (P) { var a = r() * 2 * PI, R = 1 + gauss(r) * .085; P.push(R * Math.cos(a), R * Math.sin(a)); });
    },
    heart: function (r, n) {                                 /* 實心愛心：隱函數 */
      return fill(r, n, 1.35, 1.5, function (x, y) { return Math.pow(x * x + y * y - 1, 3) - x * x * y * y * y <= 0; }).map(function (v, i) { return i % 2 ? v + .15 : v; });
    },
    star: function (r, n) {                                  /* 實心五角星（先照尖端朝下的多邊形取，再上下翻正） */
      var V = each(10, function (P, k) { var R = k % 2 ? .42 : 1, a = k * PI / 5 - PI / 2; P.push([R * Math.cos(a), R * Math.sin(a)]); });
      return fill(r, n, 1.05, 1.05, function (x, y) {
        for (var i = 0, j = 9, hit = false; i < 10; j = i++) if (V[i][1] > y !== V[j][1] > y && x < (V[j][0] - V[i][0]) * (y - V[i][1]) / (V[j][1] - V[i][1]) + V[i][0]) hit = !hit;
        return hit;
      }).map(function (v, i) { return i % 2 ? -v : v; });
    }
  };
  /* 標準化：零均值、平均每維變異數 1（兩軸同比例縮放，長寬比不變），才跟單位高斯雜訊對得上。mean、scale 可換回原座標 */
  function standardize(P) {
    var n = P.length / 2, mx = 0, my = 0, vx = 0, vy = 0, out = new Float64Array(n * 2), i, dx, dy, s;
    for (i = 0; i < n; i++) { mx += P[i * 2]; my += P[i * 2 + 1]; }
    mx /= n; my /= n;
    for (i = 0; i < n; i++) { dx = P[i * 2] - mx; dy = P[i * 2 + 1] - my; vx += dx * dx; vy += dy * dy; }
    s = Math.sqrt((vx / n + vy / n) / 2) || 1;
    for (i = 0; i < n; i++) { out[i * 2] = (P[i * 2] - mx) / s; out[i * 2 + 1] = (P[i * 2 + 1] - my) / s; }
    return { pts: out, n: n, mean: [mx, my], scale: s };
  }
  /* 一團標準化好的點。種子跟著名字走，同名每次都長一樣；fn 給自己的形狀，不給就用上面同名的 */
  function cloud(name, n, fn) {
    for (var h = 0, i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
    return standardize((fn || shapes[name])(PK.rng(0x51ee + (h >>> 0)), n));
  }
  /* 兩團點有多像：P 每一點到 Q 最近那點的距離（要逐點的值就給 into），回傳平均 */
  function nearest(P, Q, into) {
    for (var n = P.length / 2, sum = 0, i = 0, j, dx, dy, d, best; i < n; i++) {
      for (best = Infinity, j = 0; j < Q.length; j += 2) { dx = P[i * 2] - Q[j]; dy = P[i * 2 + 1] - Q[j + 1]; d = dx * dx + dy * dy; if (d < best) best = d; }
      sum += d = Math.sqrt(best);
      if (into) into[i] = d;
    }
    return sum / n;
  }

  /* ── 網路：(x, y, 雜訊程度) → H → H → 2。SiLU（x·σ(x)）平滑不飽和，高雜訊時比 tanh 穩（tanh 會外插爆炸） ── */
  function blank(H, K) {                                     /* 一組全零的參數；梯度和 Adam 的動量也用它裝 */
    var D = 3 + 2 * K;
    return { H: H, K: K, W1: new Float64Array(H * D), b1: new Float64Array(H), W2: new Float64Array(H * H), b2: new Float64Array(H), W3: new Float64Array(2 * H), b3: new Float64Array(2), x: new Float64Array(D), u: NaN };
  }
  function net(r, o) {                                       /* o: {H:64 隱藏層寬, freqs:6 頻率數, out:.3 輸出層縮小幾倍（一開始的損失才會接近 1）} */
    o = o || {};
    var n = blank(o.H || 64, o.freqs || 6);
    [['W1', Math.sqrt(2 / n.x.length)], ['W2', Math.sqrt(2 / n.H)], ['W3', Math.sqrt(1 / n.H) * (o.out || .3)]].forEach(function (q) {
      for (var W = n[q[0]], i = 0; i < W.length; i++) W[i] = gauss(r) * q[1];
    });
    return n;
  }
  function copy(n) { var c = blank(n.H, n.K); KEYS.forEach(function (k) { c[k].set(n[k]); }); return c; }
  /* 輸入向量。雜訊程度 u（0..1）編成一組正弦餘弦，同一個網路才分得出現在雜訊多重 */
  function input(n, x, y, u) {
    var v = n.x, k, w;
    v[0] = x; v[1] = y;
    if (u !== n.u) for (n.u = u, v[2] = u * 2 - 1, k = 0; k < n.K; k++) { w = PI * (k + 1); v[3 + 2 * k] = Math.sin(w * u); v[4 + 2 * k] = Math.cos(w * u); }
    return v;
  }
  function layer(W, b, a) {                                  /* z = W·a + b */
    for (var H = b.length, D = a.length, z = new Float64Array(H), h = 0, q = 0, i, s; h < H; h++) { for (s = b[h], i = 0; i < D; i++) s += W[q++] * a[i]; z[h] = s; }
    return z;
  }
  function silu(z) { for (var a = new Float64Array(z.length), i = 0; i < z.length; i++) a[i] = z[i] * (1 / (1 + Math.exp(-z[i]))); return a; }
  function forward(n, x) {
    var z1 = layer(n.W1, n.b1, x), a1 = silu(z1), z2 = layer(n.W2, n.b2, a1), a2 = silu(z2);
    return { x: x, z1: z1, a1: a1, z2: z2, a2: a2, o: layer(n.W3, n.b3, a2) };
  }
  function run(n, x, y, u) { return forward(n, input(n, x, y, u)).o; }
  function back(W, d, gW, gb, a, z) {                        /* 倒著走一層：累加梯度，回傳前一層的誤差（z＝前一層激活前的值） */
    for (var H = d.length, D = a.length, e = z && new Float64Array(D), h = 0, q = 0, i, s; h < H; h++) {
      s = d[h]; gb[h] += s;
      if (z) for (i = 0; i < D; i++, q++) { gW[q] += s * a[i]; e[i] += W[q] * s; }
      else for (i = 0; i < D; i++) gW[q++] += s * a[i];
    }
    if (z) for (i = 0; i < D; i++) { s = 1 / (1 + Math.exp(-z[i])); e[i] *= s * (1 + z[i] * (1 - s)); }
    return e;
  }
  /* 損失 ½‖o − 答案‖²：f 是 forward 的結果（算完馬上用，輸入向量是共用的），梯度累加進 g，回傳這一筆的損失 */
  function backward(n, f, ax, ay, g) {
    var d = [f.o[0] - ax, f.o[1] - ay];
    back(n.W1, back(n.W2, back(n.W3, d, g.W3, g.b3, f.a2, f.z2), g.W2, g.b2, f.a1, f.z1), g.W1, g.b1, f.x);
    return .5 * (d[0] * d[0] + d[1] * d[1]);
  }
  function adam(n) {                                         /* → 更新(梯度, 這批幾筆, 學習率) */
    var m = blank(n.H, n.K), v = blank(n.H, n.K), t = 0;
    return function (g, count, lr) {
      var c1 = 1 - Math.pow(.9, ++t), c2 = 1 - Math.pow(.999, t);
      KEYS.forEach(function (k) {
        for (var P = n[k], G = g[k], M = m[k], V = v[k], i = 0, d; i < P.length; i++) {
          d = G[i] / count;
          M[i] = .9 * M[i] + (1 - .9) * d; V[i] = .999 * V[i] + (1 - .999) * d * d;
          P[i] -= lr * (M[i] / c1) / (Math.sqrt(V[i] / c2) + 1e-8);
        }
      });
    };
  }
  /* 訓練器：每叫一次 step() 用一小批樣本做一次 Adam 更新，學習率照餘弦降到 15%；ema 是參數的移動平均，採樣用它離群點少很多。
     o: {data, steps, sample(x, y, 亂數) → [x', y', 雜訊程度, 答案 x, 答案 y], batch:128, jitter:0 資料抖動, lr:.003, ema:.995, smooth:.9 顯示用的損失平滑, rng, netRng, H, freqs, out} */
  function trainer(o) {
    var r = o.rng || Math.random, P = o.data.pts, B = o.batch || 128, jit = o.jitter || 0, keep = o.ema || .995, sm = o.smooth || .9;
    var n = net(o.netRng || r, o), ema = copy(n), g = blank(n.H, n.K), update = adam(n);
    var t = { net: n, ema: ema, data: o.data, done: 0, total: o.steps, last: 0, loss: 0 };
    t.step = function () {
      var L = 0, b, i, q;
      KEYS.forEach(function (k) { g[k].fill(0); });
      for (b = 0; b < B; b++) {
        i = (r() * o.data.n) | 0;
        q = o.sample(P[i * 2] + gauss(r) * jit, P[i * 2 + 1] + gauss(r) * jit, r);
        L += backward(n, forward(n, input(n, q[0], q[1], q[2])), q[3], q[4], g);
      }
      update(g, B, (o.lr || .003) * (.15 + .85 * (.5 + .5 * Math.cos(PI * (t.done / t.total)))));
      KEYS.forEach(function (k) { for (var N = n[k], E = ema[k], i = 0; i < N.length; i++) E[i] = keep * E[i] + (1 - keep) * N[i]; });
      t.done++; t.last = L / B; t.loss = t.loss ? t.loss * sm + t.last * (1 - sm) : t.last;
      return t.last;
    };
    return t;
  }

  /* ── 畫面 ───────────────────────────────────────────── */
  /* 發光圓點。o: {px:26 解析度, mid:.35 半途在哪, a:.45 半途多濃} */
  function sprite(color, o) {
    o = o || {};
    var s = o.px || 26, c = document.createElement('canvas'), g, f;
    c.width = c.height = s; g = c.getContext('2d'); f = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    f.addColorStop(0, PK.color(color, .95)); f.addColorStop(o.mid || .35, PK.color(color, o.a || .45)); f.addColorStop(1, PK.color(color, 0));
    g.fillStyle = f; g.fillRect(0, 0, s, s);
    return c;
  }
  var own = {};
  function accent() { var c = PK.color('accent'); return own[c] || (own[c] = sprite(c)); }     /* 沒指定點精靈時用主色 */
  /* 資料座標 → 畫布座標：原點在正中間、y 朝上，短邊剛好放得下 [−ext, ext] */
  function axes(w, h, ext) { var k = Math.min(w, h) / 2 / ext; return { k: k, x: function (v) { return w / 2 + v * k; }, y: function (v) { return h / 2 - v * k; } }; }
  /* 畫一團點。o: {ext:3, size:.05 點佔短邊幾成, alpha:.85, spr 點精靈（或函式 (第幾點, g) → 點精靈，逐點換色）, to＋mix 往第二種點精靈淡過去（0..1）} */
  function dots(g, w, h, P, o) {
    o = o || {};
    var m = Math.min(w, h), k = m / 2 / (o.ext || 3), s = m * (o.size || .05), x = (w - s) / 2, y = (h - s) / 2, a = o.alpha || .85, mix = o.to && o.mix || 0;
    function lay(spr, alpha) {
      g.globalAlpha = alpha;
      for (var i = 0, pick = typeof spr === 'function'; i < P.length; i += 2) g.drawImage(pick ? spr(i / 2, g) : spr, x + P[i] * k, y - P[i + 1] * k, s, s);
    }
    if (1 - mix > .01) lay(o.spr || accent(), a * (1 - mix));
    if (mix > .01) lay(o.to, a * mix);
    g.globalAlpha = 1;
  }
  /* 一張點雲畫面：show(點, mix, 這一刻要改的設定) 就換成那一刻，改尺寸、捲走再回來都會自己重畫；show(null) 清空。
     o 同 dots，再加 under／over(g, w, h, 這一刻)：在點的下面、上面多畫東西 */
  function view(cv, o) {
    var now = null, st = PK.stage(cv, function (g, w, h) {
      if (!now) return;
      if (now.under) now.under(g, w, h, now);
      dots(g, w, h, now.pts, now);
      if (now.over) now.over(g, w, h, now);
    });
    return { show: function (P, mix, more) { now = P && Object.assign({}, o, more, { pts: P, mix: mix }); st.dirty(); } };
  }
  /* 學習曲線：push(損失)、clear()。o: {top 縱軸到幾分（不給就看目前最大值）, tint 起點顏色, flip 上下顛倒，損失越低線越高} */
  function curve(cv, o) {
    o = o || {};
    var L = [], st = PK.stage(cv, function (g, w, h) {
      var p = 8, W = w - p * 2, H = h - p * 2, top = o.top || Math.max.apply(null, L), i, y, c;
      g.strokeStyle = PK.color('ink', .081); g.lineWidth = w / g.canvas.width;                 /* 髮絲線：一個實體像素 */
      for (i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(p, p + H * i / 4); g.lineTo(w - p, p + H * i / 4); g.stroke(); }
      if (L.length < 2) return;
      c = g.createLinearGradient(p, 0, w - p, 0); c.addColorStop(0, PK.color(o.tint || 'dim')); c.addColorStop(1, PK.color('accent'));
      g.strokeStyle = c; g.lineWidth = 2; g.lineJoin = 'round'; g.beginPath();
      for (i = 0; i < L.length; i++) { y = Math.min(1, L[i] / top); g.lineTo(p + W * (i / (L.length - 1)), p + H * (o.flip ? y : 1 - y)); }
      g.stroke();
    });
    return { push: function (v) { L.push(v); st.dirty(); }, clear: function () { L = []; st.dirty(); } };
  }
  /* 目標畫板：set(點雲) 顯示那團點；set(null) 換成手繪，用滑鼠或手指塗，滿 12 點才算數。cloud 是現在這團標準化後的點（沒有就是 null）。
     o 同 dots，再加 {tools 手繪時才出現的工具列, clear 清空鈕, spread:.12 筆刷多散, max:1400 最多幾點, rng, hint, ink 提示字顏色, change(原因)} */
  function pad(cv, o) {
    cv = node(cv); o = o || {};
    var pts = [], hand = false, tools = node(o.tools), ext = o.ext || 3, api = { cloud: null };
    var st = PK.stage(cv, function (g, w, h) {
      if (hand && pts.length < 24) {
        g.fillStyle = o.ink || PK.color('dim'); g.font = '13px system-ui, sans-serif'; g.textAlign = 'center';
        g.fillText(o.hint || '在這裡用滑鼠或手指塗出一團點', w / 2, h / 2);
      } else if (api.cloud) dots(g, w, h, hand ? pts : api.cloud.pts, o);                      /* 手繪時畫原始的點，才會停在游標下 */
    });
    function redo(why) { api.cloud = pts.length < 24 ? null : standardize(pts); st.dirty(); if (why && o.change) o.change(why); }
    function brush(p) {
      if (!hand) return false;
      for (var k = 0, s = o.spread || .12; k < 3; k++) pts.push((p.nx * 2 - 1) * ext + gauss(o.rng) * s, (1 - p.ny * 2) * ext + gauss(o.rng) * s);
      pts.splice(0, pts.length - (o.max || 1400) * 2);
      redo('你改了「自己畫」的點，');
    }
    api.set = function (c) {
      hand = !c;
      if (c) pts = [];
      redo(); if (c) api.cloud = c;
      if (tools) tools.hidden = !hand;
      cv.classList.toggle('is-draw', hand); cv.style.touchAction = hand ? 'none' : 'auto';     /* 不能塗的時候，手指滑過要能捲頁 */
    };
    PK.drag(cv, { start: brush, move: brush, touch: 'auto' });
    if (o.clear) node(o.clear).addEventListener('click', function () { pts = []; redo('你清空了畫布，'); });
    return api;
  }

  /* ── 迴圈與訓練台 ───────────────────────────────────── */
  /* 幾個迴圈一起管：[[元素, 現在該跑嗎(), 每一幀(dt)]…]。元素在畫面上而且該跑才跑；狀態一變就叫一次回傳的函式 */
  function loops(list) {
    var L = [];
    function sync() { L.forEach(function (q) { (q.ok() ? PK.tick : PK.untick)(q.f); }); }
    list.forEach(function (a) {
      var vis = true, q = { ok: function () { return vis && a[1](); }, f: function (dt) { if (q.ok()) a[2](dt); else PK.untick(q.f); } };
      L.push(q);
      PK.seen(node(a[0]), function (v) { vis = v; sync(); }, '0px');
    });
    return sync;
  }
  /* 訓練台：把開始鈕、步數、損失、進度條、學習曲線接到訓練器上。捲到別處就暫停，每一幀只算 ms 毫秒，畫面不會卡。
     o: {at 所在區塊, btn, step, loss, bar, curve（tint, top, flip 見上）, ms:12, start() → 訓練器（還不能練就不回傳）, done(訓練器), doing, again 鈕上的字} → {busy 正在練, ready 練好了} */
  function bench(o) {
    var E = {}, t = null, api = { busy: false, ready: false }, line, sync;
    ['btn', 'step', 'loss', 'bar', 'curve'].forEach(function (k) { E[k] = node(o[k]) || PK.el('canvas'); });      /* 沒給的就寫到看不見的地方 */
    function frame() {
      var t0 = performance.now(), ms = PK.reduced() ? 26 : o.ms || 12, L;
      while (t.done < t.total && performance.now() - t0 < ms) { L = t.step(); if (t.done % 8 === 0) line.push(L); }
      E.step.textContent = t.done + ' / ' + t.total;
      E.loss.textContent = t.loss.toFixed(3);
      E.bar.style.setProperty('--v', t.done / t.total);
      if (t.done < t.total) return;
      api.busy = false; api.ready = true; line.push(t.last);
      E.btn.disabled = false; E.btn.textContent = o.again || '重新訓練';
      PK.roll(E.loss, t.loss, { from: t.loss * 1.35, ms: 500, fmt: function (v) { return v.toFixed(3); } });
      if (o.done) o.done(t);
    }
    line = curve(E.curve, o); sync = loops([[o.at || E.btn, function () { return api.busy; }, frame]]);
    E.btn.addEventListener('click', function () {
      var next = !api.busy && o.start();
      if (!next) return;
      t = next; api.busy = true; api.ready = false; line.clear();
      E.btn.disabled = true; E.btn.textContent = o.doing || '訓練中…';
      sync();
    });
    return api;
  }

  return { shapes: shapes, standardize: standardize, cloud: cloud, nearest: nearest,
    net: net, blank: blank, copy: copy, input: input, forward: forward, backward: backward, adam: adam, run: run, trainer: trainer,
    sprite: sprite, axes: axes, dots: dots, view: view, curve: curve, pad: pad, loops: loops, bench: bench };
})();
