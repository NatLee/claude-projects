#!/usr/bin/env node
/* ==========================================================================
 * 元件庫登記與統計：node tools/kit.js [--check | --list [名字…]]
 *
 * 新增元件的完整流程：
 *   1. 在 assets/kit/ 新增 名字.js 和／或 名字.css，檔頭寫 @component 說明區塊
 *   2. 跑這支。它會
 *      · 把元件清單寫回 assets/kit/kit.js 的 <parts>（頁面才點得到名）
 *      · 掃全站頁面，統計每個元件被哪些頁用了幾次 → assets/kit/registry.js（kit.html 讀）
 *      · 從每頁的 :root 三個色、data-skin、第一屏版面長出封面資料 → assets/covers.js（首頁讀）
 *      · 把 tools/下架.json 的舊網址寫進 404.html（舊連結自動轉到留下來的那一頁）
 *   3. 開 kit.html 就看得到新元件的示範和使用統計
 *
 * --check：只比對、不寫檔；產生檔過期就離開碼 1（tools/check.js 會呼叫）。
 * --list ：印出每個元件「什麼時候用、怎麼寫」，寫新頁之前看這個；後面接名字就只印那幾個。
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..'), KIT = path.join(ROOT, 'assets', 'kit');
const HIDDEN = new Set(['kit', 'more', 'registry']);       /* 不能點名的檔 */
const read = (f) => fs.readFileSync(f, 'utf8');

function loadProjects() {
  const c = vm.createContext({});
  vm.runInContext(read(path.join(ROOT, 'assets', 'data.js')), c);
  return vm.runInContext('PROJECTS', c);
}

/* ── 元件檔 → 清單 ── */
function scanParts() {
  const parts = {};
  for (const f of fs.readdirSync(KIT).sort()) {
    const m = f.match(/^([\w-]+)\.(css|js)$/);
    if (!m || HIDDEN.has(m[1])) continue;
    parts[m[1]] = (m[2] === 'css' ? 'c' : '') + (parts[m[1]] || '') + (m[2] === 'js' ? 'j' : '');
  }
  for (const n in parts) {                                  /* @needs stage → 'j:stage' */
    const src = ['js', 'css'].map((e) => path.join(KIT, `${n}.${e}`)).filter(fs.existsSync).map(read).join('\n');
    const need = (src.match(/^ \* @needs (.+)$/m) || [])[1];
    if (need) parts[n] += ':' + need.trim().split(/[\s,]+/).join(',');
  }
  return parts;
}

/* ── @component 說明區塊 ── */
function scanDocs(parts) {
  const out = [];
  for (const f of fs.readdirSync(KIT).sort()) {
    if (!/\.(css|js)$/.test(f) || f === 'registry.js') continue;
    const src = read(path.join(KIT, f));
    for (const block of src.match(/\/\*[\s\S]*?\*\//g) || []) {
      if (!block.includes('@component ')) continue;
      let cur = null, key = null;
      for (let line of block.split('\n')) {
        line = line.replace(/^\s*\/?\*+\/?\s?/, '').replace(/\s*\*\/\s*$/, '');
        const m = line.match(/^@(\w+)\s*(.*)$/);
        if (m) {
          key = m[1];
          if (key === 'component') {
            const t = m[2].split(/\s+/);
            cur = { name: t[0], title: t.slice(1).join(' ') || t[0] };
            out.push(cur);
          } else if (cur) cur[key] = key === 'core' ? true : m[2];
        } else if (cur && key && key !== 'component' && line.trim()) cur[key] += '\n' + line.trim();
        else if (!line.trim()) key = null;
      }
    }
  }
  const size = (n, e) => { try { return fs.statSync(path.join(KIT, n + e)).size; } catch { return 0; } };
  for (const c of out) {
    if (!c.core && !parts[c.name]) throw new Error(`元件「${c.name}」有說明卻找不到檔案`);
    c.bytes = c.core ? 0 : size(c.name, '.js') + size(c.name, '.css');
  }
  for (const n of Object.keys(parts)) if (!out.some((c) => c.name === n)) throw new Error(`assets/kit/${n} 缺 @component 說明區塊（照其他元件的檔頭寫）`);
  return out;
}

/* ── 頁面 → 用了什麼、長什麼樣 ── */
function pageSource(dir) {
  const abs = path.join(ROOT, dir);
  return fs.readdirSync(abs).filter((f) => /\.(html|js|css)$/.test(f)).map((f) => read(path.join(abs, f))).join('\n');
}
/* @count 的寫法：空白分隔；「.pk-xxx」＝數這個類名出現幾次（標記、className、PK.el('span.pk-xxx') 都算，
   querySelector('.pk-xxx') 這種只是去找它的不算），其他的當正則 */
function countRx(t) {
  if (!t) return /$^/g;
  return new RegExp(t.trim().split(/\s+/).map((x) => (x[0] === '.' ? `(?<![\\s'"\`>+~(,]\\.)(?<![\\w-])${x.slice(1)}(?![\\w-])` : x)).join('|'), 'g');
}
const HEX = '(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})';
function lookOf(html) {
  const root = (html.match(/<style>[\s\S]*?<\/style>/g) || []).join('\n');
  const v = (n) => { const m = root.match(new RegExp(`--pk-${n}\\s*:\\s*${HEX}\\b`)); return m ? m[1].toLowerCase() : null; };
  const skin = (html.match(/<html\b[^>]*\bdata-skin="([\w-]+)"/) || [])[1] || '';
  const hero = (html.match(/<[a-z]+\b[^>]*class="[^"]*\bpk-hero\b[^"]*"/) || [''])[0];
  const look = (hero.match(/\bis-(corner|center|mast|split|tate|full|tool)\b/) || [])[1] || (html.match(/<html\b[^>]*\bdata-look="(\w+)"/) || [])[1] || '';
  return { bg: v('bg'), ink: v('ink'), ac: v('accent'), skin, look };
}
function modeOf(a) {
  if (!a) return '懂';
  if (a.genre === '能用的工具') return '用';
  if (a.verb === '聆聽') return '聽';
  if (a.verb === '繪製') return '畫';
  if (a.genre === '動手實驗') return '試';
  if (a.genre === '遊戲玩具' || a.container === '可玩故事' || a.container === '倒數解謎' || a.verb === '計時反應') return '玩';
  return a.genre === '歷史揭曉' ? '史' : '懂';
}

function build() {
  const projects = loadProjects(), parts = scanParts(), comps = scanDocs(parts);
  const axes = new Map(JSON.parse(read(path.join(ROOT, 'tools', '題材檔案.json'))).map((r) => [r.dir, r]));
  const use = {}, looks = {}, size = {}, problems = [];
  const rx = comps.map((c) => [c.name, countRx(c.count)]);
  for (const p of projects) {
    const all = pageSource(p.dir), src = all.replace(/<style>[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ''), html = read(path.join(ROOT, p.dir, 'index.html'));   /* 樣式表和註解裡的不算「用到」 */
    const tag = html.match(/<script\b[^>]*\bsrc="[^"]*assets\/kit\/kit\.js"[^>]*>/), u = {};
    if (tag) {
      const names = ((tag[0].match(/data-use="([^"]*)"/) || [])[1] || '').split(/\s+/).filter(Boolean);
      for (const [n, r] of rx) { const k = (src.match(r) || []).length; if (k) u[n] = k; }
      for (const n of names) { if (!parts[n]) problems.push(`${p.dir} 點名了不存在的元件「${n}」`); else if (!u[n]) problems.push(`${p.dir} 點名了「${n}」卻沒用到`); }
      for (const c of comps) if (!c.core && u[c.name] && !names.includes(c.name)) problems.push(`${p.dir} 用了「${c.name}」卻沒寫進 data-use`);
    }
    if (Object.keys(u).length) use[p.dir] = u;
    size[p.dir] = Buffer.byteLength(all);
    const L = lookOf(html);
    looks[p.dir] = [L.bg || '#23252b', L.ink || '#eceae4', L.ac || '#d9a441', L.skin, L.look || 'corner', modeOf(axes.get(p.dir))];
    const bk = (html.match(/<html\b[^>]*\bdata-book="(glow|shiver)"/) || [])[1] || '', wh = (html.match(/<html\b[^>]*\bdata-whisper="([^"]{1,40})"/) || [])[1] || '';
    if (bk || wh) looks[p.dir].push(bk, wh);                      /* 在魔法書庫架上的樣子與低語 */
    if (tag && !(L.bg && L.ink && L.ac)) problems.push(`${p.dir} 的 :root 缺 --pk-bg／--pk-ink／--pk-accent（要寫成 #rrggbb）`);
  }
  const kitSrc = read(path.join(KIT, 'kit.js')).replace(/\/\*<parts>\*\/[\s\S]*?\/\*<\/parts>\*\//, () => `/*<parts>*/${JSON.stringify(parts)}/*</parts>*/`);
  const kitBytes = Buffer.byteLength(kitSrc) + fs.readdirSync(KIT).filter((f) => /\.(css|js)$/.test(f) && f !== 'registry.js' && f !== 'kit.js').reduce((a, f) => a + fs.statSync(path.join(KIT, f)).size, 0);   /* kit.js 用新內容算，才不用跑兩次 */
  const rows = (o) => '{\n' + Object.keys(o).map((k) => `${JSON.stringify(k)}:${JSON.stringify(o[k])}`).join(',\n') + '\n}';
  const files = {
    'assets/kit/kit.js': kitSrc,
    'assets/kit/registry.js': '/* 由 tools/kit.js 產生，別手改 */\n' +
      `const KIT = ${JSON.stringify(comps.map(({ count, ...c }) => c), null, 1)};\n` +
      `const KIT_BYTES = ${kitBytes};\nconst KIT_USE = ${rows(use)};\nconst PAGE_BYTES = ${rows(size)};\n`,
    'assets/covers.js': '/* 由 tools/kit.js 產生，別手改。每頁：[底色, 字色, 主色, 材質, 版面, 玩法（, 架上的樣子, 低語）] */\n' + `const COVERS = ${rows(looks)};\n`,
  };
  const down = path.join(ROOT, 'tools', '下架.json'), nf = path.join(ROOT, '404.html');
  if (fs.existsSync(down) && fs.existsSync(nf)) {
    const map = {}; for (const d of JSON.parse(read(down))) map[d.old.replace(/^projects\//, '')] = [d.to.replace(/^projects\//, ''), d.toTitle];
    files['404.html'] = read(nf).replace(/\/\*<moved>\*\/[\s\S]*?\/\*<\/moved>\*\//, () => `/*<moved>*/${rows(map)}/*</moved>*/`);
  }
  return { files, problems, comps, use, looks, projects };
}
module.exports = { build, modeOf, lookOf };

if (require.main === module && process.argv.includes('--list')) {
  const want = process.argv.slice(process.argv.indexOf('--list') + 1), comps = scanDocs(scanParts());
  let g = '';
  for (const c of comps.sort((a, b) => a.group.localeCompare(b.group, 'zh-Hant'))) {
    if (want.length && !want.includes(c.name)) continue;
    if (c.group !== g) console.log(`\n【${g = c.group}】`);
    console.log(`${c.name}　${c.title}${c.core ? '' : '（data-use="' + c.name + '"）'}\n  ${c.desc}\n  ${c.use}`);
  }
} else if (require.main === module) {
  const check = process.argv.includes('--check');
  const { files, problems, comps, use, projects } = build();
  let stale = 0;
  for (const [f, text] of Object.entries(files)) {
    const abs = path.join(ROOT, f), old = fs.existsSync(abs) ? read(abs) : null;
    if (old === text) continue;
    stale++;
    if (check) console.log(`❌ ${f} 過期，請跑 node tools/kit.js`);
    else { fs.writeFileSync(abs, text); console.log(`✓ 更新 ${f}`); }
  }
  problems.slice(0, 40).forEach((p) => console.log('⚠️ ', p));
  if (!check) {
    const n = Object.keys(use).length;
    console.log(`元件 ${comps.length} 個｜接上元件庫的頁面 ${n}/${projects.length}`);
    const tally = comps.map((c) => [c.name, c.title, Object.values(use).filter((u) => u[c.name]).length]).sort((a, b) => b[2] - a[2]);
    console.log(tally.map(([a, b, k]) => `${b} ${a} ${k}`).join('｜'));
  }
  process.exit(check && stale ? 1 : 0);
}
