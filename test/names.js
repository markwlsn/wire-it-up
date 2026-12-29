/* All scripts share one page, so two of them may not declare the same name. Run: node test/names.js */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), seen = new Map(); let bad = 0;
const files = [...fs.readFileSync(root + '/index.html', 'utf8').matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
for (const f of files) {
  const s = fs.readFileSync(`${root}/${f}`, 'utf8'); try { new (require('vm').Script)(s) } catch (e) { bad++; console.log('FAIL', f, e.message) }
  const add = n => { if (seen.has(n) && seen.get(n) !== f) { bad++; console.log(`FAIL ${n} is declared in ${seen.get(n)} and ${f}`) } seen.set(n, f) };
  /* names at depth 0: walk the text, skipping strings, templates, comments and brackets */
  let d = 0, i = 0, decl = false, want = false; const skip = q => { i++; while (i < s.length && s[i] !== q) { if (s[i] === '\\') i++; else if (q === '`' && s[i] === '$' && s[i + 1] === '{') { i += 2; let k = 1; while (k) { if (s[i] === '{') k++; else if (s[i] === '}') k--; else if ('\'"`'.includes(s[i])) skip(s[i]); i++ } i--; } i++ } };
  for (; i < s.length; i++) {
    const c = s[i]; if (c === '/' && s[i + 1] === '/') { while (i < s.length && s[i] !== '\n') i++; continue } if (c === '/' && s[i + 1] === '*') { i = s.indexOf('*/', i) + 1; continue }
    if (c === '/' && /[=(,:!&|?{};\n]\s*$/.test(s.slice(Math.max(0, i - 12), i))) { let set = false; for (i++; s[i] !== '/' || set; i++) { if (s[i] === '\\') i++; else if (s[i] === '[') set = true; else if (s[i] === ']') set = false } continue }
    if ('\'"`'.includes(c)) { skip(c); want = false; continue } if ('([{'.includes(c)) { d++; continue } if (')]}'.includes(c)) { d--; continue } if (d) continue;
    if (c === ';') decl = want = false; else if (c === ',' && decl) want = true; else if (c === '=') want = false;
    const m = /^(?:(const|let|var|function|class|async)\b|[A-Za-z_$][\w$]*)/.exec(s.slice(i, i + 60)); if (m && !/[\w$.]/.test(s[i - 1] || ' ')) { if (m[1] === 'async') { } else if (m[1]) { decl = m[1] !== 'function' && m[1] !== 'class'; want = true } else if (want) { add(m[0]); want = false } i += m[0].length - 1 }
  }
}
console.log(bad ? bad + ' problems' : `ok   ${seen.size} names in ${files.length} scripts, no clashes`); process.exitCode = bad ? 1 : 0;
