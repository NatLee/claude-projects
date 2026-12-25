#!/usr/bin/env node
/* ==========================================================================
 * 長相輪替 — 讓第一屏每天看起來不一樣（brief.js／new-page.js／add.js／check.js 共用）
 *
 * 為什麼存在（2026-12-26 全站換膚後）：
 *   換膚前盤點 309 頁，第一屏有 268 頁是接近全黑的底。題材每天換，
 *   長相卻收斂成同一張。現在每頁的長相只有四個開關，都讀得到、比得了：
 *     底色（--pk-bg）、明暗、材質（data-skin）、第一屏版面（pk-hero is-…）
 *   資料直接讀 assets/covers.js（tools/kit.js 從頁面抽出來的），不用另外申報。
 *
 * 規則（窗口一樣算「發布日」）：
 *   色系 4 天內不重複；材質 2 天；版面 2 天；近 7 件的深色底最多 2 件。
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');

const SKINS = { '': '預設（襯線標題、細線框）', print: '印刷（直角、只有上下線）', poster: '海報（粗黑大標、無框）', card: '卡片（白卡、柔影）',
  lab: '實驗（方格紙、細直角框）', night: '夜（深底、發光面板）', screen: '螢幕（等寬字）', scroll: '卷軸（楷體、雙線框）', toy: '玩具（粗框、硬陰影）' };
const LOOKS = { corner: '大標靠左下', center: '置中', mast: '報頭（標題＋粗線）', split: '左文右圖', tate: '直排標題', full: '滿版畫面', tool: '工具頁（標題旁就是工具）' };
const HUES = [[20, '紅'], [48, '橘'], [78, '土黃'], [112, '黃'], [160, '綠'], [212, '青'], [276, '藍'], [322, '紫'], [361, '粉']];
const FAMILIES = ['紅', '橘', '土黃', '黃', '綠', '青', '藍', '紫', '粉', '米白', '灰白'];
const WINDOW = { hue: 4, skin: 2, look: 2 }, DARK = { of: 7, max: 2 };

function oklch(hex) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
  const l = Math.cbrt(.4122214708 * v[0] + .5363325363 * v[1] + .0514459929 * v[2]), m = Math.cbrt(.2119034982 * v[0] + .6806995451 * v[1] + .1073969566 * v[2]),
    s = Math.cbrt(.0883024619 * v[0] + .2817188376 * v[1] + .6299787005 * v[2]);
  const L = .2104542553 * l + .793617785 * m - .0040720468 * s, a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, b = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return { L, C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 };
}
/* 底色 → { hue:'綠', tone:'深'|'中'|'淺' } */
function family(hex) {
  const c = oklch(hex.length === 4 ? '#' + [...hex.slice(1)].map((x) => x + x).join('') : hex);
  const hue = c.C < .022 ? '灰白' : c.L > .84 && c.C < .075 && c.H > 30 && c.H < 118 ? '米白' : HUES.find((h) => c.H < h[0])[1];   /* 米白＝紙色，最容易天天用，單獨算一家 */
  return { hue, tone: c.L < .42 ? '深' : c.L > .84 ? '淺' : '中' };
}
function covers() {
  const f = path.join(ROOT, 'assets', 'covers.js'), c = vm.createContext({});
  if (!fs.existsSync(f)) return {};
  vm.runInContext(fs.readFileSync(f, 'utf8'), c);
  return vm.runInContext('COVERS', c);
}
/* projects：data.js 的清單（新→舊）；skip：要掛上的那一頁自己不算 */
function bans(projects, today, skip) {
  const C = covers(), L = projects.filter((p) => p.date <= today && p.dir !== skip && C[p.dir]).map((p) => ({ date: p.date, title: p.title, c: C[p.dir], f: family(C[p.dir][0]) }));
  const days = [...new Set(L.map((x) => x.date))], within = (n) => { const k = new Set(days.slice(0, n)); return L.filter((x) => k.has(x.date)); };
  const pick = (n, key) => { const m = new Map(); within(n).forEach((x) => { const v = key(x); if (!m.has(v)) m.set(v, x.date); }); return m; };
  const dark = L.slice(0, DARK.of).filter((x) => x.f.tone === '深').length;
  return { recent: L.slice(0, 7), hue: pick(WINDOW.hue, (x) => x.f.hue), skin: pick(WINDOW.skin, (x) => x.c[3]), look: pick(WINDOW.look, (x) => x.c[4]), dark, noDark: dark >= DARK.max };
}
/* 這一頁撞到哪幾條：回傳說明文字的陣列 */
function clash(cover, B) {
  const f = family(cover[0]), out = [];
  if (B.hue.has(f.hue)) out.push(`底色「${f.hue}」${WINDOW.hue} 天內用過（${B.hue.get(f.hue)}）——沒用過的：${FAMILIES.filter((h) => !B.hue.has(h)).join('、')}`);
  if (B.noDark && f.tone === '深') out.push(`深色底近 ${DARK.of} 件已有 ${B.dark} 件（上限 ${DARK.max}）——換成中間調或淺色`);
  if (B.skin.has(cover[3])) out.push(`材質「${cover[3] || '預設'}」${WINDOW.skin} 天內用過（${B.skin.get(cover[3])}）——沒用過的：${Object.keys(SKINS).filter((s) => !B.skin.has(s)).map((s) => s || '預設').join('、')}`);
  if (B.look.has(cover[4])) out.push(`第一屏版面「${cover[4]}」${WINDOW.look} 天內用過（${B.look.get(cover[4])}）——沒用過的：${Object.keys(LOOKS).filter((s) => !B.look.has(s)).join('、')}`);
  return out;
}
module.exports = { SKINS, LOOKS, FAMILIES, WINDOW, DARK, oklch, family, covers, bans, clash };
