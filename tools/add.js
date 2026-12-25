#!/usr/bin/env node
/*
 * 掛上首頁：node tools/add.js --title "專案名" --emoji "✦" --dir "projects/YYYY-MM/YYYY-MM-DD-專案名" \
 *                             --category "六大類之一" --desc "≤120 字的一句話介紹" \
 *                             --genre … --domain … --container … --verb … --era … --region … [--date YYYY-MM-DD]
 *
 * 取代「手動編輯 assets/data.js 頂端」：先驗證欄位、實體資料夾、desc 長度與
 * 重複疑慮，再對 anchor 做最小插入（不重排全檔，降低與並行 session 互相覆蓋
 * 的機會），寫完自動跑 tools/check.js 收尾。驗證不過就不動檔案。
 *
 * 2026-09-09 起還要申報「題材六軸」（見 tools/題材軸.js）：體裁／敘事容器／
 * 主互動／年代／地理，加上從標題自動推導的句型。撞到最近幾天用過的值就直接
 * 擋下——今天能用哪些值，跑 node tools/brief.js 看「★ 今天禁止用」那一段。
 * 真的有理由撞車就加 --允許撞車，並在 說明.md 交代原因。
 *
 * 2026-12-26 起也比對長相（底色色系／材質／第一屏版面，見 tools/長相.js），
 * 並自動補保養名冊、重新登記元件庫（tools/kit.js），不用再手動做。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const CATEGORIES = ['網路趣聞・冷知識', '奇聞軼事', '科學趣聞', '學習新知', '生活痛點小工具', '創意・娛樂'];
const chars = (s) => [...String(s)].length;

/* ---- 讀參數 ---- */
const argv = process.argv.slice(2);
const opts = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--允許撞車') { opts.force = true; continue; }
  const m = argv[i].match(/^--(date|title|emoji|dir|category|desc|genre|domain|container|verb|era|region)$/);
  if (!m) { console.error(`不認得的參數：${argv[i]}`); process.exit(1); }
  opts[m[1]] = argv[++i];
}
if (!opts.date) opts.date = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Taipei' });

const errors = [];
const warnings = [];

/* ---- 驗證 ---- */
for (const f of ['title', 'emoji', 'dir', 'category', 'desc']) {
  if (!opts[f]) errors.push(`缺 --${f}`);
}
if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) errors.push(`date 格式應為 YYYY-MM-DD：${opts.date}`);
else {
  const d = new Date(opts.date + 'T00:00:00Z');
  if (isNaN(d) || d.toISOString().slice(0, 10) !== opts.date) errors.push(`date 不是真實日曆日：${opts.date}`);
}
if (opts.category && !CATEGORIES.includes(opts.category)) errors.push(`category「${opts.category}」不在六大類中`);
if (opts.desc) {
  const n = chars(opts.desc);
  if (n > 120) errors.push(`desc ${n} 字，超過 120 字上限——卡片只顯示 3 行約 60 字，完整敘事寫進 說明.md`);
  if (n < 20) warnings.push(`desc 只有 ${n} 字，確定夠有鉤子嗎？`);
}
if (opts.dir) {
  if (!/^projects\/\d{4}-\d{2}\/[^/]+$/.test(opts.dir)) errors.push(`dir 應為 projects/YYYY-MM/專案名 完整相對路徑：${opts.dir}`);
  if (/\/[_.]/.test(opts.dir)) errors.push(`dir 的資料夾名不得以 _ 或 . 開頭（Jekyll 會靜默略過）`);
  if (opts.date && opts.dir.indexOf(opts.date.slice(0, 7)) === -1) warnings.push(`dir 的月份資料夾與 date 不一致`);
  const abs = path.join(ROOT, opts.dir);
  if (!fs.existsSync(path.join(abs, 'index.html'))) errors.push(`找不到 ${opts.dir}/index.html——先建好子頁面再掛上首頁`);
  if (!fs.existsSync(path.join(abs, '說明.md'))) errors.push(`缺少 ${opts.dir}/說明.md`);
}

/* ---- 對照既有清單 ---- */
const dataPath = path.join(ROOT, 'assets', 'data.js');
const source = fs.readFileSync(dataPath, 'utf8');
let PROJECTS = [];
try {
  const ctx = vm.createContext({});
  vm.runInContext(source, ctx, { filename: 'assets/data.js' });
  PROJECTS = vm.runInContext('PROJECTS', ctx);
} catch (e) {
  errors.push(`assets/data.js 無法執行：${e.message}`);
}
if (PROJECTS.length) {
  if (PROJECTS.some((p) => p.dir === opts.dir)) errors.push(`${opts.dir} 已經掛在 PROJECTS 上了`);
  if (PROJECTS[0].date > opts.date) errors.push(`新專案日期 ${opts.date} 比現有最新一筆（${PROJECTS[0].date}）還舊——新專案必須是最新的`);
  const hit = PROJECTS.find((p) => p.emoji === opts.emoji);
  if (hit) warnings.push(`emoji ${opts.emoji} 已被「${hit.title}」（${hit.date}）使用——考慮換一個更專屬的`);
  const bigrams = (s) => {
    const t = (String(s).match(/[㐀-鿿]/g) || []).join('');
    const set = new Set();
    for (let i = 0; i < t.length - 1; i++) set.add(t.slice(i, i + 2));
    return set;
  };
  const nb = bigrams(opts.title + opts.desc);
  for (const p of PROJECTS) {
    const pb = bigrams(p.title + p.desc);
    const min = Math.min(nb.size, pb.size);
    if (min < 8) continue;
    let inter = 0;
    for (const g of nb) if (pb.has(g)) inter++;
    if (inter / min > 0.3) warnings.push(`題材與「${p.title}」（${p.date}）重疊度 ${(inter / min).toFixed(2)}——確認不是撞車`);
  }
}

/* ---- 六軸申報與撞車檢查（2026-09-09 加）----
 * 為什麼：類別／emoji／LS 前綴從來沒撞過，真正在重複的是體裁、容器、互動、
 * 年代、地理、標題句型。這一段把「和最近幾天不同」從自覺變成硬規則。
 * 真的有理由撞就加 --允許撞車，但請在 說明.md 交代為什麼。
 */
const T = require('./題材軸.js');
const AXKEYS = Object.keys(T.AXES);
for (const k of AXKEYS) {
  const ax = T.AXES[k];
  if (!opts[k]) { errors.push(`缺 --${k}（${ax.label}），可選：${ax.values.join('、')}`); continue; }
  if (!ax.values.includes(opts[k])) {
    errors.push(`--${k}「${opts[k]}」不在${ax.label}清單中，可選：${ax.values.join('、')}`);
  }
}
if (!errors.length && PROJECTS.length) {
  const dossier = T.loadDossier();
  const byDirP = Object.fromEntries(PROJECTS.map((p) => [p.dir, p]));
  byDirP[opts.dir] = { title: opts.title };
  const B = T.bans(dossier, byDirP, opts.date);
  const clash = [];
  for (const k of AXKEYS) {
    const a = B.axes[k];
    if (!a || !a.banned.has(opts[k])) continue;
    const why = a.axis.quota
      ? a.banned.get(opts[k])
      : `${a.axis.window} 天內用過了（${a.banned.get(opts[k])}）`;
    clash.push(`${a.axis.label}「${opts[k]}」${why}——沒用過的：${a.free.join('、')}`);
  }
  const tf = T.titleForm(opts.title);
  if (B.title.banned.has(tf)) {
    clash.push(`標題句型「${tf}」${B.title.window} 天內用過了（${B.title.banned.get(tf)}）` +
               `——沒用過的：${B.title.free.join('、')}`);
  }
  const tb = T.titleBand(opts.title);
  if (B.band.banned.has(tb)) {
    clash.push(`標題長度「${tb}」上一件就是（${B.band.banned.get(tb)}）` +
               `——改成：${B.band.free.join('、')}（短≤6字、中7–10、長≥11）`);
  }
  /* 某一帶在近 9 件裡整個消失時，今天就得補它 */
  const starved = B.mix.filter((m) => m.starved);
  if (starved.length && !starved.some((m) => m.band === tb)) {
    clash.push(`近 ${starved[0].of} 件一件「${starved.map((m) => m.band).join('／')}」標題都沒有` +
               `——今天的標題請寫成這一帶（短≤6字、中7–10、長≥11）`);
  }
  /* 用字重疊：「RAG 實驗室」↔「指令注入實驗室」這種同家族命名，句型軸抓不到 */
  const ov = T.titleOverlap(opts.title, B.recentTitles);
  if (ov.ratio >= T.TITLE_OVERLAP_BLOCK) {
    clash.push(`標題用字與「${ov.against}」重疊 ${Math.round(ov.ratio * 100)}%` +
               `（上限 ${Math.round(T.TITLE_OVERLAP_BLOCK * 100)}%）——換一組字`);
  } else if (ov.ratio >= T.TITLE_OVERLAP_WARN) {
    warnings.push(`標題用字與「${ov.against}」重疊 ${Math.round(ov.ratio * 100)}%，讀起來會有點像`);
  }
  /* 長相：底色色系、材質、第一屏版面也要和最近幾天不同 */
  {
    const Z = require('./長相.js'), { lookOf } = require('./kit.js');
    const L = lookOf(fs.readFileSync(path.join(ROOT, opts.dir, 'index.html'), 'utf8'));
    if (!L.bg || !L.ink || !L.ac) errors.push('頁面的 :root 缺 --pk-bg／--pk-ink／--pk-accent（要寫成 #rrggbb）');
    else clash.push(...Z.clash([L.bg, L.ink, L.ac, L.skin, L.look || 'corner'], Z.bans(PROJECTS, opts.date, opts.dir)));
  }
  if (clash.length) {
    if (opts.force) clash.forEach((c) => warnings.push(`（--允許撞車）${c}`));
    else clash.forEach((c) => errors.push(c));
  }
  for (const m of B.mix) {
    if (!m.starved && tb !== m.band) {
      warnings.push(`近 ${m.of} 件只有 ${m.n} 件是「${m.band}」標題，今天這件也不是`);
    }
  }
  /* 口頭禪密度（只看讀者看得到的文案） */
  const pageFile = path.join(ROOT, opts.dir, 'index.html');
  if (fs.existsSync(pageFile)) {
    const rep = T.ticReport(T.visibleText(fs.readFileSync(pageFile, 'utf8')));
    if (rep.distinct > T.TIC_PAGE_BUDGET) {
      warnings.push(`頁面命中 ${rep.distinct} 個口頭禪（上限 ${T.TIC_PAGE_BUDGET}）：` +
        rep.hits.slice(0, 10).map((h) => `${h.tic}×${h.n}`).join('、'));
    } else if (rep.worst && rep.worst.n > T.TIC_REPEAT_MAX) {
      warnings.push(`「${rep.worst.tic}」在同一頁出現 ${rep.worst.n} 次，換句話說`);
    }
  }
}

for (const w of warnings) console.warn(`⚠️  ${w}`);
if (errors.length) {
  errors.forEach((e) => console.error(`❌ ${e}`));
  console.error('\n驗證未過，assets/data.js 未修改。');
  process.exit(1);
}

/* ---- 最小插入：只在 anchor 後塞一段，不動其他行 ---- */
const anchor = 'const PROJECTS = [';
const at = source.indexOf(anchor);
if (at === -1) { console.error('找不到 anchor「const PROJECTS = [」'); process.exit(1); }
const J = (s) => JSON.stringify(String(s));
const entry = `\n  { date: ${J(opts.date)}, title: ${J(opts.title)}, emoji: ${J(opts.emoji)}, dir: ${J(opts.dir)},\n    category: ${J(opts.category)}, desc: ${J(opts.desc)} },`;
const next = source.slice(0, at + anchor.length) + entry + source.slice(at + anchor.length);

/* 寫回前先確認結果仍可執行 */
try {
  const ctx = vm.createContext({});
  vm.runInContext(next, ctx, { filename: 'assets/data.js(預演)' });
  const arr = vm.runInContext('PROJECTS', ctx);
  if (!Array.isArray(arr) || arr.length !== PROJECTS.length + 1) throw new Error('插入後筆數不對');
} catch (e) {
  console.error(`❌ 插入預演失敗，未寫回：${e.message}`);
  process.exit(1);
}
fs.writeFileSync(dataPath, next);
console.log(`✅ 已掛上首頁：${opts.date}「${opts.title}」（${opts.category}）→ PROJECTS 最上方`);

/* ---- 同步寫入題材檔案（六軸），供明天的 brief.js 算禁用組合 ---- */
try {
  const rows = T.loadDossier().filter((r) => r.dir !== opts.dir);
  const row = { dir: opts.dir, date: opts.date };
  for (const k of AXKEYS) row[k] = opts[k];
  row.by = '人工';
  rows.unshift(row);
  rows.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  T.saveDossier(rows);
  console.log(`✅ 已記錄題材軸：${AXKEYS.map((k) => opts[k]).join('｜')}` +
              `｜${T.titleForm(opts.title)}／${T.titleBand(opts.title)}`);
} catch (e) {
  console.warn(`⚠️  題材檔案寫入失敗（data.js 已寫好）：${e.message}`);
}

/* ---- 保養名冊補一筆 ---- */
try {
  const f = path.join(__dirname, '保養名冊.json'), rows = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (!rows.some((r) => r.dir === opts.dir)) {
    rows.unshift({ dir: opts.dir, created: opts.date, lastMaintained: null, result: null });
    fs.writeFileSync(f, JSON.stringify(rows, null, 2) + '\n');
    console.log('✅ 已加進保養名冊');
  }
} catch (e) { console.warn(`⚠️  保養名冊寫入失敗：${e.message}`); }

/* ---- 元件庫重新登記：封面、元件用量 ---- */
spawnSync(process.execPath, [path.join(__dirname, 'kit.js')], { stdio: 'inherit' });

/* ---- 收尾：跑全站健檢 ---- */
const r = spawnSync(process.execPath, [path.join(__dirname, 'check.js')], { stdio: 'inherit' });
process.exit(r.status || 0);
