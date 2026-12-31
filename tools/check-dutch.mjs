// Finds texts of the game that have no Dutch yet: node tools/check-dutch.mjs
// Texts are written as (Turkish, English) next to each other in the source; src/ui/dutch.ts holds the Dutch, by the English text.
import { readFileSync, readdirSync } from 'node:fs';
import { createServer, parseSync } from 'vite';

const files = readdirSync('src', { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !/^render\/(?!quality)|street-data|ui\/dutch|core\/(songs|conductor)/.test(f)).sort();
const SPEAK = new Set(['tx', 'n', 'd', 'o', 'say', 'fail']); // functions that take (Turkish, English)
const TR = /[ğışİŞçöüÇÖÜĞâ]/, WORD = /\p{L}{2}/u;
/** pairs of strings that are not texts */
const CODE = /^(k_\w+|[a-z]{2}-[A-Z]{2}|pointer\w+|q\.z.*|#[0-9a-f]{3,8}|[a-z]+[A-Z]\w*|\d\d:\d\d|[.!#]?[A-Z]|\W*)$/, NOT = new Set(['car|bike', 'easy|normal', 'tr|en', 'tr|Türkçe', 'en|English', 'nl|Nederlands', 'all|one', 'normal|hard', 'rabbit|cat', 'medium|high']);
/** every form a string expression can take; an expression inside it becomes {0}, {1} … */
function forms(n) {
  if (!n) return null;
  if (n.type === 'ParenthesizedExpression') return forms(n.expression);
  if (n.type === 'Literal') return typeof n.value === 'string' ? [n.value] : null;
  if (n.type === 'TemplateLiteral') return [n.quasis.map((q, i) => (i ? `{${i - 1}}` : '') + q.value.cooked).join('')];
  if (n.type === 'ConditionalExpression') { const a = forms(n.consequent), b = forms(n.alternate); return a && b ? [...a, ...b] : null; }
  if (n.type === 'BinaryExpression' && n.operator === '+') { const parts = []; (function flat(q) { if (q.type === 'BinaryExpression' && q.operator === '+') { flat(q.left); flat(q.right); } else parts.push(q); })(n); if (!parts.some((q) => forms(q))) return null; let k = 0; return [parts.map((q) => (q.type === 'Literal' ? q.value : `{${k++}}`)).join('')]; }
  return null;
}
/** words chosen inside a text, such as `${n} ${n === 1 ? 'point' : 'points'}` */
const inner = (n) => (n.type === 'TemplateLiteral' ? n.expressions.flatMap((e) => (e.type === 'ConditionalExpression' ? forms(e) ?? [] : [])) : []);
export function texts() {
  const out = new Map(); // English -> { tr, at }
  for (const f of files) {
    const src = readFileSync('src/' + f, 'utf8'), at = (n) => `src/${f}:${src.slice(0, n.start).split('\n').length}`;
    const add = (en, tr, n) => { if (WORD.test(en.replace(/\{\d+\}|&nbsp;/g, '')) && !out.has(en)) out.set(en, { tr, at: at(n) }); };
    const pair = (a, b, sure) => { const x = forms(a), y = forms(b); if (!x || !y) return; if (!sure && (CODE.test(x[0]) || CODE.test(y[0]) || NOT.has(x[0] + '|' + y[0]) || /[ğışİŞ]/.test(y[0]))) return; y.forEach((en, i) => add(en, x[i] ?? x[0], b)); const p = inner(a); inner(b).forEach((en, i) => add(en, p[i] ?? '', b)); };
    (function walk(n) {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach(walk); return; } if (!n.type) return;
      if (/^TS/.test(n.type) && !/^TS(As|NonNull|Satisfies)/.test(n.type)) return;
      if (n.type === 'CallExpression' || n.type === 'NewExpression') {
        const a = n.arguments, name = n.callee.name ?? n.callee.property?.name; if (name === 'tx') pair(a[0], a[1], true); else if (SPEAK.has(name)) a.forEach((q, i) => a[i + 1] && forms(q) && pair(q, a[i + 1])); else a.forEach((q, i) => { const s = forms(q); if (a[i + 1] && s && TR.test(s[0])) pair(q, a[i + 1]); });
        if (['Puzzle', 'mk', 'P', 'cave'].includes(name)) for (const i of [1, 3]) { const s = a[0]?.type === 'Literal' && forms(a[i]); if (s) add(s[0], '', a[i]); }
        if (name === 'en' && forms(a[0])) add(forms(a[0])[0], '', a[0]);
        if (name === 'prog' && forms(a[1])) for (const s of forms(a[1])) add(s, '', a[1]);
      } else if (n.type === 'ArrayExpression' && n.elements.length > 1 && n.elements.length < 4) { const [a, b] = n.elements.slice(-2); if (n.elements.length === 2 || (forms(a) && TR.test(forms(a)[0])) || f === 'ui/ui.ts') pair(a, b); }
      else if (n.type === 'ObjectExpression') { const g = (k) => n.properties.find((p) => p.key?.name === k)?.value; if (g('tr') && g('en')) pair(g('tr'), g('en')); if (g('title') && g('hint')) for (const q of [g('title'), g('hint')]) if (forms(q)?.[0]) add(forms(q)[0], '', q); if (f === 'ui/text.ts') for (const p of n.properties) if (p.key?.type === 'Literal' && forms(p.value)) add(p.key.value, p.value.value, p); }
      else if (n.type === 'ConditionalExpression' && n.test.name === 'tr') pair(n.consequent, n.alternate);
      else if (n.type === 'Literal' && f === 'game/enigma/wings.ts' && /^[^|]+\|[^|]+$/.test(n.value)) add(n.value.split('|')[0], n.value.split('|')[1], n);
      for (const k in n) if (k !== 'type') walk(n[k]);
    })(parseSync(f, src, { lang: 'ts' }).program);
  }
  return out;
}

if (process.argv[1]?.endsWith('check-dutch.mjs')) {
  globalThis.navigator ??= { language: 'nl' }; globalThis.location ??= { search: '' }; globalThis.matchMedia ??= () => ({ matches: false }); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  const all = texts(), v = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error' });
  let bad = 0; const fail = (s) => { bad++; console.log(s); };
  try {
    const { NL, nl } = await v.ssrLoadModule('/src/ui/dutch.ts');
    const slots = (s) => [...new Set(s.match(/\{\d+/g))].sort().join();
    for (const [en, { tr, at }] of all) {
      if (!(en in NL)) { if (tr !== en) fail(`${at}  no Dutch: ${JSON.stringify(en)}`); continue; }
      // a filled in text has to find its own Dutch, not that of a similar one
      const fill = (s) => s.replace(/\{(\d+)\*?\}/g, (_, i) => 10 + +i), got = nl(fill(en), tr); if (got !== fill(NL[en + '@@' + tr] ?? NL[en])) fail(`${at}  finds the wrong Dutch: ${JSON.stringify(en)} → ${JSON.stringify(got)}`);
    }
    for (const [en, d] of Object.entries(NL)) { const k = en.split('@@')[0]; if (slots(k) !== slots(d)) fail(`other {numbers} in the Dutch: ${JSON.stringify(en)}`); if (!all.has(k)) console.log(`not used any more: ${JSON.stringify(en)}`); }
  } finally { await v.close(); }
  console.log(bad ? `${bad} to fix` : `All ${all.size} texts have Dutch.`); process.exitCode = bad ? 1 : 0;
}
