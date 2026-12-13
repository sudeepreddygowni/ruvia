// Extracts the approved V2.1 CSS from the reference templates into src/styles/.
//
// Why a script: the CSS must stay byte-for-byte identical to the approved design. In the prototype the
// landing page and the workspace were separate documents, so both could use bare class names such as
// .btn, .fld, .bar, .wk, .legend, .empty and .big with different rules. In one React app both style
// sheets are loaded at the same time, so each bare selector is scoped to its page root:
//   landing:   .btn{...}  ->  :where(.rx) .btn{...}
//   workspace: .btn{...}  ->  :where(.rv) .btn{...}
// :where() has zero specificity, so every cascade winner inside a page is exactly as before.
// Selectors already rooted at .rx / .rv (and the .rv-wrap container) are left untouched.
// `html{...}` in the landing CSS becomes `html:has(.rx){...}` so smooth scrolling only applies on the landing page.
//
// Run: node scripts/extract-css.mjs            (writes src/styles/landing.css and workspace.css)
//      node scripts/extract-css.mjs --check    (fails if the committed files differ from a fresh extraction)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ref = join(root, 'reference/approved-v2.1/ruvia-v2-source/src');

function styleOf(file) {
  const html = readFileSync(join(ref, file), 'utf8');
  const m = html.match(/<style>\n?([\s\S]*?)<\/style>/);
  if (!m) throw new Error('No <style> block in ' + file);
  return m[1];
}

function splitTopLevel(list) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur);
  return out;
}

// Every inserted piece is wrapped in MARK so the round-trip check below can remove exactly what was added.
const MARK = '\u0001';

function scopeSelector(sel, scope) {
  const lead = sel.match(/^\s*/)[0];
  const s = sel.slice(lead.length);
  const rooted = s.startsWith(scope) && !/[-\w]/.test(s.charAt(scope.length));
  if (rooted || s.startsWith(':where(' + scope + ')')) return sel;
  if (s === 'body') return sel;
  if (scope === '.rv' && s.startsWith('.rv-wrap')) return sel;
  if (/^html\b/.test(s)) return lead + 'html' + MARK + ':has(' + scope + ')' + MARK + s.slice(4);
  return lead + MARK + ':where(' + scope + ') ' + MARK + s;
}

function scopeCss(css, scope) {
  let out = '', i = 0;
  while (i < css.length) {
    if (css.startsWith('/*', i)) { const e = css.indexOf('*/', i) + 2; out += css.slice(i, e); i = e; continue; }
    const open = css.indexOf('{', i);
    if (open < 0) { out += css.slice(i); break; }
    // A comment can sit between the previous rule and this prelude.
    const c = css.indexOf('/*', i);
    if (c >= 0 && c < open) { out += css.slice(i, c); i = c; continue; }
    const prelude = css.slice(i, open);
    let depth = 1, j = open + 1;
    while (depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++; }
    const body = css.slice(open + 1, j - 1);
    const p = prelude.trim();
    if (p.startsWith('@keyframes')) out += prelude + '{' + body + '}';
    else if (p.startsWith('@media') || p.startsWith('@container') || p.startsWith('@supports')) out += prelude + '{' + scopeCss(body, scope) + '}';
    else out += splitTopLevel(prelude).map((s) => scopeSelector(s, scope)).join(',') + '{' + body + '}';
    i = j;
  }
  return out;
}

const header = (src, scope) => `/*
 * Extracted from reference/approved-v2.1/ruvia-v2-source/src/${src} by scripts/extract-css.mjs.
 * Do not edit by hand: values are the approved RUVIA V2.1 design. Bare selectors are scoped with
 * :where(${scope}) (zero specificity) so the landing and workspace sheets can share one document.
 * Migration-only additions live in src/styles/migration.css.
 */
`;

const files = [
  ['landing.template.html', '.rx', 'src/styles/landing.css'],
  ['workspace.template.html', '.rv', 'src/styles/workspace.css'],
];

let failed = false;
for (const [src, scope, dest] of files) {
  const original = styleOf(src);
  const scoped = scopeCss(original, scope);
  // Proof of preservation: removing the scope prefixes must give back the original CSS exactly.
  const unscoped = scoped.split(MARK).filter((_, k) => k % 2 === 0).join('');
  if (unscoped !== original) throw new Error('Scoping changed more than the selectors in ' + src);
  const text = header(src, scope) + scoped.split(MARK).join('');
  if (process.argv.includes('--check')) {
    let current = '';
    try { current = readFileSync(join(root, dest), 'utf8'); } catch { /* missing */ }
    if (current !== text) { console.error('OUT OF DATE: ' + dest); failed = true; } else console.log('ok ' + dest);
  } else {
    writeFileSync(join(root, dest), text);
    console.log('wrote ' + dest + ' (' + original.length + ' chars of approved CSS, round-trip verified)');
  }
}
if (failed) process.exit(1);
