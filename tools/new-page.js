#!/usr/bin/env node
/* ==========================================================================
 * 新頁鷹架：
 *   node tools/new-page.js --slug 簡短專案名 --ls 前綴. [--use "hold range"] [--skin poster] [--look split]
 *                          [--bg #rrggbb --ink #rrggbb --accent #rrggbb] [--date YYYY-MM-DD]
 *
 * 產出 projects/YYYY-MM/YYYY-MM-DD-簡短專案名/{index.html, 說明.md}：元件庫、回首頁、
 * meta、頁尾、LS 常數一次接好，雙擊就能開。只要往裡面填故事與互動。
 *
 * 長相沒給的話，會從「最近幾天沒用過」的材質、版面、色系裡挑一組當起點（見 tools/長相.js）。
 * 那只是起點：三個顏色請換成這個故事自己的顏色。
 * 選項：--root <dir> 測試用（預設倉庫根目錄）；--force 覆蓋既有資料夾。
 * ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const Z = require('./長相.js');

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) args[a.slice(2)] = (process.argv[i + 1] && !process.argv[i + 1].startsWith('--')) ? process.argv[++i] : true;
}
if (args.help || !args.slug || !args.ls) {
  console.log('用法：node tools/new-page.js --slug 簡短專案名 --ls 前綴. [--use "hold range"] [--skin …] [--look …] [--bg #… --ink #… --accent #…] [--date YYYY-MM-DD] [--force]');
  console.log('  --ls   必須含分隔符（如 kola.）且不得與既有前綴撞名（見 node tools/brief.js）');
  console.log('  --use  這頁要用的元件（node tools/kit.js --list 看有哪些、怎麼寫）');
  console.log('  --skin ' + Object.entries(Z.SKINS).map(([k, v]) => `${k || '（空）'}＝${v}`).join('｜'));
  console.log('  --look ' + Object.entries(Z.LOOKS).map(([k, v]) => `${k}＝${v}`).join('｜'));
  process.exit(args.help ? 0 : 1);
}
const die = (m) => { console.error('✗ ' + m); process.exit(1); };
if (!/[.:_-]$/.test(args.ls)) die('--ls 前綴需以 . : _ - 結尾（例：kola.）');

const ROOT = path.resolve(args.root || path.join(__dirname, '..'));
const date = args.date || new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) die('--date 格式應為 YYYY-MM-DD');
const dirRel = `projects/${date.slice(0, 7)}/${date}-${args.slug}`, dirAbs = path.join(ROOT, dirRel);
if (fs.existsSync(dirAbs) && !args.force) die(`${dirRel} 已存在（--force 可覆蓋）`);

/* ── 長相：沒指定就挑最近沒用過的 ── */
const PALETTES = {                                         /* 每個色系一組起點：[底, 字, 主色] */
  紅: ['#a8281f', '#fff1e0', '#ffd27a'], 橘: ['#f2a26b', '#2a1408', '#7a1f12'], 土黃: ['#d3ae72', '#2b1d0c', '#8a2413'], 黃: ['#f3cf45', '#221b05', '#7b2d14'],
  綠: ['#bfe0b4', '#12301c', '#1d6b3a'], 青: ['#8fd3d2', '#0c2b30', '#0d5561'], 藍: ['#a9cdf0', '#0f2440', '#1f4aa0'], 紫: ['#cdb9ee', '#241440', '#5b2a9c'], 粉: ['#f6b6c4', '#3a0f1c', '#96193f'],
  米白: ['#f3e9d4', '#221b12', '#8f3417'], 灰白: ['#eceff1', '#14191d', '#1f5f8f'],
};
let projects = [];
try { const c = vm.createContext({}); vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets', 'data.js'), 'utf8'), c); projects = vm.runInContext('PROJECTS', c); } catch (e) {}
const B = Z.bans(projects, date), first = (list, banned) => list.filter((x) => !banned.has(x))[new Date(date).getUTCDate() % Math.max(1, list.filter((x) => !banned.has(x)).length)];
const skin = args.skin === undefined ? first(Object.keys(Z.SKINS), B.skin) : args.skin === true ? '' : args.skin;
const look = args.look || first(Object.keys(Z.LOOKS), B.look);
if (!(skin in Z.SKINS)) die(`沒有「${skin}」這種材質：${Object.keys(Z.SKINS).join('、')}`);
if (!(look in Z.LOOKS)) die(`沒有「${look}」這種版面：${Object.keys(Z.LOOKS).join('、')}`);
const pal = PALETTES[first(Object.keys(PALETTES), B.hue)], bg = args.bg || pal[0], ink = args.ink || pal[1], accent = args.accent || pal[2];
[bg, ink, accent].forEach((c) => { if (!/^#[0-9a-fA-F]{6}$/.test(c)) die(`顏色要寫成 #rrggbb：${c}`); });

/* ── 第一屏：各版面的標記 ── */
const text = `<p class="pk-kicker">【什麼時候、在哪裡】</p>
    <h1>【鉤子：場景、懸念或一句大膽的話】</h1>
    <p class="pk-lede">【第二句，把「你」放進去。】</p>`;
const art = '<div class="pk-view"><!-- 這個故事的主視覺：SVG、canvas 或一個大字，不要留空 --></div>';
const hero = {
  split: `  <div class="pk-wrap">
    <div>
    ${text}
    </div>
    ${art}
  </div>`,
  tool: `  <div class="pk-wrap">
    <div>
    ${text}
    <div class="pk-ctl"><!-- 控制：滑桿、按鈕 --></div>
    </div>
    ${art}
  </div>`,
  full: `  <canvas class="pk-art" id="art" aria-hidden="true"></canvas>
  <div class="pk-wrap">
    ${text}
  </div>`,
}[look] || `  <div class="pk-wrap">
    ${text}
  </div>`;

const use = args.use && args.use !== true ? args.use.trim() : '';
const html = `<!DOCTYPE html>
<html lang="zh-Hant-TW"${skin ? ` data-skin="${skin}"` : ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>【頁面標題】</title>
<meta name="description" content="【一句話介紹】">
<script src="../../../assets/kit/kit.js" data-use="${use}"></script>
<style>
:root{ --pk-bg:${bg}; --pk-ink:${ink}; --pk-accent:${accent}; }      /* 換成這個故事自己的三個顏色，其餘自動推導 */
/* 只有這一頁才有的樣式寫在這裡；按鈕、面板、滑桿、紙張…用元件，不要重寫 */
</style>
</head>
<body>
<a class="pk-home" href="../../../index.html">← 回首頁</a>

<header class="pk-hero is-${look}">
${hero}
</header>

<main>
  <section class="pk-beat pk-wrap">
    <span class="pk-ch">【章名】</span>
    <h2 class="rv">【承】</h2>
    <p class="rv">……</p>
  </section>
  <!-- 換氣氛：<section class="pk-band pk-theme" style="--pk-bg:#…;--pk-ink:#…;--pk-accent:#…"><div class="pk-wrap">…</div></section> -->
</main>

<footer class="pk-foot">資料來源：【一行，只列出處名】</footer>

<script>
'use strict';
const LS = '${args.ls}', store = PK.store(LS), $ = PK.$;      /* 存檔前綴全站唯一 */

/* 核心邏輯抽成純函式，方便用 node 驗證 */

</script>
</body>
</html>
`;

const md = `# 【頁面標題】

**${date}｜【六大類之一】｜【emoji】**

**敘事容器**：【…】
**互動形式**：【…；高潮由使用者親手觸發】
**長相**：${skin || '預設'}材質／${look} 版面／【底色為什麼是這個顏色】

---

## 這一頁的故事線

**鉤子**──【…】

**轉折**──【…】

**高潮（由讀者親手觸發）**──【…】

**記憶點**──【…】

## 這是什麼／怎麼玩

【…】

## 為什麼有趣

【…】

## 資料來源與方法論

- 【完整來源清單】

## localStorage

- 前綴 \`${args.ls}\`：【存了什麼】
`;

fs.mkdirSync(dirAbs, { recursive: true });
fs.writeFileSync(path.join(dirAbs, 'index.html'), html);
fs.writeFileSync(path.join(dirAbs, '說明.md'), md);
console.log(`✓ 已建立 ${dirRel}/{index.html, 說明.md}`);
console.log(`  長相起點：${skin || '預設'}（${Z.SKINS[skin]}）／${look}（${Z.LOOKS[look]}）／底色 ${bg}`);
console.log('\n接下來：');
console.log('1. 填故事與互動。元件怎麼寫：node tools/kit.js --list 名字…；用到的元件名補進 data-use');
console.log('2. 掛上首頁（會驗證六軸與長相、補保養名冊、登記元件用量、跑健檢；勿手改 data.js）：\n');
console.log(`   node tools/add.js --title "【標題】" --emoji "【emoji】" --dir "${dirRel}" \\`);
console.log(`        --category "【六大類之一】" --desc "【一句話，≤120 字，帶故事鉤子】" --date ${date} \\`);
console.log(`        --genre 【體裁】 --domain 【題材領域】 --container 【敘事容器】 \\`);
console.log(`        --verb 【主互動】 --era 【年代】 --region 【地理】\n`);
console.log('   （六軸和長相今天哪些被擋：node tools/brief.js）');
