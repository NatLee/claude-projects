/* sim.js — 「沙漠造冰」一夜的熱平衡（純函式，瀏覽器與 node 共用）
 * 淺池一夜：18:00 放水 → 06:00 收冰。每平方公尺水面的能量帳：
 *   失去：向夜空的長波輻射 εσ(Ts⁴ − Tsky⁴)＋蒸發
 *   得到：比水面暖的空氣（對流）
 * 水先降到 0°C，之後失去的熱都拿去結冰（潛熱 334 kJ/kg）。
 * 單位：SI；溫度輸入輸出用 °C。示意模型，非實測。 */
(function (root) {
  'use strict';
  var SIG = 5.67e-8, EPS = 0.95, CW = 4.18e6 /* J/m³K */, RHO_I = 917, LF = 334e3, CI = 2.1e6;
  var NIGHTS = {
    clear: { name: '晴朗、乾燥、無風', skyDrop: 30, h: 3, evap: 18 },
    windy: { name: '晴朗，但起風', skyDrop: 30, h: 14, evap: 30 },
    cloud: { name: '薄雲蓋天', skyDrop: 8, h: 3, evap: 12 }
  };
  /* 氣溫：18:00 約 11°C，凌晨 5 點最低 +3°C——整夜不曾到冰點 */
  function airAt(hr) { /* hr：自 18:00 起的小時 0..12 */
    var k = Math.min(hr / 11, 1);
    return 3 + 8 * Math.pow(1 - k, 1.6) + (hr > 11 ? (hr - 11) * 0.3 : 0);
  }
  function skyAt(hr, night) { return airAt(hr) - NIGHTS[night].skyDrop; }

  /* depthCm：放進池子的水深。回傳逐時紀錄與收成 */
  function runNight(depthCm, night, opt) {
    opt = opt || {};
    var N = NIGHTS[night], d = depthCm / 100, dt = 30, steps = 12 * 3600 / dt;
    var Tw = opt.start != null ? opt.start : 6; /* 坎兒井水沿牆北側預冷後入池 */
    var ice = 0 /* m */, Ti = 0, log = [], firstIce = -1, minAir = 99;
    for (var i = 0; i <= steps; i++) {
      var hr = i * dt / 3600, Ta = airAt(hr), Ts = skyAt(hr, night);
      minAir = Math.min(minAir, Ta);
      var frozenAll = ice >= d - 1e-9;
      var Tsurf = frozenAll ? Ti : (ice > 0 ? Math.min(0, Ti) : Tw);
      var K = Tsurf + 273.15, Ks = Ts + 273.15;
      var q = EPS * SIG * (K * K * K * K - Ks * Ks * Ks * Ks) + N.h * (Tsurf - Ta) + (ice > 0 ? N.evap * 0.4 : N.evap);
      /* q>0：池子在失熱 */
      if (i % 20 === 0) log.push({ hr: hr, air: Ta, sky: Ts, water: frozenAll ? Ti : Tw, ice: ice * 100, q: q });
      if (i === steps) break;
      var E = q * dt;
      if (!frozenAll && Tw > 0) {
        Tw -= E / (CW * d);
        if (Tw < 0) { ice += (-Tw * CW * d) / (RHO_I * LF); Tw = 0; }
      } else if (!frozenAll) {
        if (E > 0) { ice += E / (RHO_I * LF); if (firstIce < 0) firstIce = hr; }
        else { ice = Math.max(0, ice + E / (RHO_I * LF)); if (ice === 0) Tw = 0.01; }
        if (ice >= d) { ice = d; Ti = 0; }
      } else {
        E -= 10 * (5 - Ti) * dt; /* 池底泥土仍是暖的，往上補熱 */
        Ti -= E / (CI * d);
        if (Ti > 0) { ice = Math.max(0, d - (Ti * CI * d) / (RHO_I * LF)); Ti = 0; }
      }
      if (ice > 0 && firstIce < 0) firstIce = hr;
    }
    var iceCm = Math.round(ice * 1000) / 10;
    var full = ice >= d - 1e-6;
    return { log: log, iceCm: iceCm, full: full, firstIce: firstIce, minAir: minAir, depthCm: depthCm,
      verdict: verdict(iceCm, full, depthCm) };
  }
  /* 判定：凍透且有 1 公分以上才撈得起來 */
  function verdict(iceCm, full, depth) {
    if (iceCm <= 0.05) return 'none';
    if (!full) return 'skin';
    if (iceCm < 0.6) return 'thin';
    return 'ok';
  }
  /* 時鐘字串：自 18:00 起 hr 小時 */
  function clock(hr) {
    var m = Math.round((18 + hr) * 60) % 1440;
    return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }
  var api = { NIGHTS: NIGHTS, airAt: airAt, skyAt: skyAt, runNight: runNight, verdict: verdict, clock: clock };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
