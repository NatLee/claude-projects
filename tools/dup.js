#!/usr/bin/env node
/* ==========================================================================
 * 找下一個該抽出來的元件：node tools/dup.js [最少幾頁＝3]
 *
 * 把每一頁自己寫的函式正規化（變數改名、字串數字抹掉）之後比對，列出「好幾頁都在
 * 手寫、而且長得很像」的那些。同一段在三頁以上出現，就值得做成 assets/kit/ 的元件。
 * 只讀不寫。同資料夾的 logic.js 這類純函式檔也會看。
 * ========================================================================== */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..'), MIN = +process.argv[2] || 3;
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/data.js'), 'utf8'), ctx);
const P = vm.runInContext('PROJECTS', ctx), F = [];
const KEEP = /^(?:function|return|if|else|for|while|const|let|var|new|this|true|false|null|Math|PK|document|window|setTimeout|style|classList|textContent|innerHTML|addEventListener|forEach|map|filter|push|slice|length|[a-z]+[A-Z]\w*)$/;

function bodyEnd(s, i) {                                    /* 從 { 找到對應的 } */
  let d = 0, q = null;
  for (; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') q = c;
    else if (c === '{') d++;
    else if (c === '}' && !--d) return i + 1;
  }
  return -1;
}
for (const p of P) for (const f of fs.readdirSync(path.join(ROOT, p.dir)).filter((f) => /\.(html|js)$/.test(f) && !/test/.test(f))) {
  const abs = path.join(ROOT, p.dir, f);
  if (fs.statSync(abs).size > 200000) continue;
  let s = fs.readFileSync(abs, 'utf8');
  if (f.endsWith('.html')) s = [...s.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
  const re = /(?:function\s+([\w$]+)\s*\(|(?:const|let|var|,)\s*([\w$]+)\s*=\s*(?:function\s*\(|\([^()]*\)\s*=>\s*\{|[\w$]+\s*=>\s*\{))/g;
  let m;
  while ((m = re.exec(s))) {
    const a = s.indexOf('{', m.index), b = a < 0 ? -1 : bodyEnd(s, a), body = b < 0 ? '' : s.slice(a, b);
    if (body.length < 140 || body.length > 4000) continue;
    const t = body.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '').replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, 'S').replace(/\b\d[\d.e]*\b/g, '0').match(/[A-Za-z_$][\w$]*|[^\s\w]/g) || [];
    const n = t.map((x, k) => (/^[A-Za-z_$]/.test(x) && !KEEP.test(x) && t[k - 1] !== '.' ? 'v' : x)), sh = new Set();
    for (let k = 0; k + 5 <= n.length; k++) sh.add(n.slice(k, k + 5).join(' '));
    if (sh.size > 14) F.push({ p, name: m[1] || m[2], len: body.length, sh, body });
  }
}
F.sort((a, b) => b.len - a.len);
const used = new Set(), groups = [];
F.forEach((x, i) => {
  if (used.has(i)) return;
  const g = [x], dirs = new Set([x.p.dir]);
  for (let j = i + 1; j < F.length; j++) {
    const y = F[j];
    if (y.sh.size < x.sh.size * .55) { if (y.len < x.len * .4) break; continue; }
    if (used.has(j) || dirs.has(y.p.dir)) continue;
    let c = 0; for (const k of y.sh) if (x.sh.has(k)) c++;
    if (c / (x.sh.size + y.sh.size - c) > .5) { g.push(y); dirs.add(y.p.dir); used.add(j); }
  }
  if (g.length >= MIN) groups.push(g);
});
groups.sort((a, b) => b.reduce((s, x) => s + x.len, 0) - a.reduce((s, x) => s + x.len, 0));
console.log(groups.length ? `有 ${groups.length} 段程式在 ${MIN} 頁以上各自手寫（省最多的排前面）` : `沒有哪一段在 ${MIN} 頁以上重複。`);
for (const g of groups.slice(0, 15)) {
  console.log(`\n■ ${g.length} 頁，共 ${(g.reduce((s, x) => s + x.len, 0) / 1000).toFixed(1)} KB　${[...new Set(g.map((x) => x.name))].slice(0, 6).join('／')}`);
  console.log(`  ${g.slice(0, 6).map((x) => x.p.date + ' ' + x.p.title).join('、')}${g.length > 6 ? '…' : ''}`);
  console.log(`  ${g[0].body.replace(/\s+/g, ' ').slice(0, 150)}`);
}
