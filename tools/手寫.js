#!/usr/bin/env node
/* 抓「元件庫明明有，頁面卻自己手寫」的東西。
 *   node tools/手寫.js              列出全站還在手寫的頁
 *   node tools/手寫.js 關鍵字        只看資料夾名含關鍵字的頁
 * check.js 會對 SINCE 之後的作品逐頁檢查，抓到就不給過；更早的頁只統計。
 * 真的非手寫不可：在那一頁的 HTML 寫 <!-- 手寫 元件名：理由 -->（理由至少 6 個字）。 */
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SINCE = '2026-12-26';

/* 頁面自己定義的（非 pk-）class 規則：{選擇器, 內容} */
function rules(css) {
  const out = [];
  css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^{}]*)\}/g, (_, s, b) => { out.push({ s: s.trim(), b }); return ''; });
  return out;
}
const RULES = [
  ['range', '自己做的滑桿（role="slider"）', (p) => /role=["']slider["']|['"]role['"]\s*,\s*['"]slider['"]/.test(p.all)],
  ['range', '<input type="range"> 沒包在 .pk-range 裡', (p) => /type=["']range["']/.test(p.all) && !/pk-range/.test(p.all)],
  ['legend', '自己做的圖例（一排小色塊加說明）', (p) => p.rules.some((r) => {
    const m = r.s.match(/^\.(?!pk-)([\w-]+)\s+i$/);
    return m && /inline-block/.test(r.b) && /width:\s*\d/.test(r.b) && /background|border/.test(r.b) &&
      new RegExp(`class=["'][^"']*\\b${m[1]}\\b[^"']*["'][^>]*>\\s*(?:<(?:span|li|b)[^>]*>)?\\s*<i\\b`).test(p.all);
  })],
  ['duo', '自己做的左右並排（控制＋畫面）', (p) => p.rules.some((r) => {
    const m = r.s.match(/^\.(?!pk-)([\w-]+)$/);
    if (!m || !/grid-template-columns:\s*minmax\(0,\s*[\d.]+fr\)\s*minmax\(0,\s*[\d.]+fr\)\s*(;|$)/.test(r.b)) return false;
    const at = p.html.search(new RegExp(`class=["'][^"']*\\b${m[1]}\\b(?![-\\w])`));
    return at >= 0 && /<(canvas|svg)\b/.test(p.html.slice(at, at + 900)) && /<(button|input|select)\b|pk-row|pk-range/.test(p.html.slice(at, at + 1600));
  })],
  ['table', '<table> 沒用 .pk-table', (p) => /<table\b/.test(p.all) && !/pk-table/.test(p.all)],
  ['meter', '自己做的進度條', (p) => /role=["']progressbar["']|<progress\b/.test(p.all) && !/pk-meter/.test(p.all)],
  ['dialog', '自己做的彈窗', (p) => /<dialog\b|role=["']dialog["']/.test(p.all) && !/PK\.dialog|pk-dialog/.test(p.all)],
  ['tick 或 stage', '自己跑動畫迴圈（requestAnimationFrame 遞迴）', (p) => /function\s+(\w+)\s*\([^)]*\)\s*\{[^]{0,4000}?requestAnimationFrame\(\s*\1\s*\)/.test(p.js)],
  ['stage', '自己處理畫布解析度（devicePixelRatio）', (p) => /devicePixelRatio/.test(p.js)],
  ['reveal 或 once', '自己寫 IntersectionObserver', (p) => /new\s+(?:window\.)?IntersectionObserver/.test(p.js)],
  ['drag', '自己處理拖曳（setPointerCapture）', (p) => /setPointerCapture/.test(p.js)],
  ['audio', '自己建 AudioContext', (p) => /new\s*\(?\s*(?:window\.)?(?:webkit)?AudioContext/.test(p.js)],
  ['copy', '自己寫複製到剪貼簿', (p) => /clipboard\.writeText/.test(p.js)],
];
function scan(html) {
  const css = (html.match(/<style\b[^>]*>[\s\S]*?<\/style>/gi) || []).join('\n').replace(/<\/?style[^>]*>/gi, '');
  const js = (html.match(/<script\b(?![^>]*\bsrc=)[^>]*>[\s\S]*?<\/script>/gi) || []).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  const ok = {}; html.replace(/<!--\s*手寫\s+([a-z]+)\s*[：:]\s*([\s\S]*?)-->/g, (_, n, why) => { if ([...why.trim()].length >= 6) ok[n] = why.trim(); });
  const body = html.replace(/<!--[\s\S]*?-->/g, '');
  const p = { html: body.replace(/<style\b[\s\S]*?<\/style>|<script\b[\s\S]*?<\/script>/gi, ''), all: body.replace(/<style\b[\s\S]*?<\/style>/gi, ''), js, rules: rules(css) };
  return RULES.filter(([n, , f]) => !n.split(' 或 ').some((x) => ok[x]) && f(p)).map(([comp, what]) => ({ comp, what }));
}
module.exports = { scan, SINCE };

if (require.main === module) {
  const k = process.argv[2]; let n = 0; const sum = {};
  for (const m of fs.readdirSync(path.join(ROOT, 'projects')).sort().reverse())
    for (const d of fs.readdirSync(path.join(ROOT, 'projects', m)).sort().reverse()) {
      if (k && !d.includes(k)) continue;
      const f = path.join(ROOT, 'projects', m, d, 'index.html'); if (!fs.existsSync(f)) continue;
      const hit = scan(fs.readFileSync(f, 'utf8')); if (!hit.length) continue; n++;
      hit.forEach((h) => { sum[h.comp] = (sum[h.comp] || 0) + 1; });
      console.log(`${d}　${hit.map((h) => `${h.what} → ${h.comp}`).join('；')}`);
    }
  console.log(`\n${n} 頁有手寫　${Object.entries(sum).map(([a, b]) => `${a} ${b}`).join('、')}`);
}
