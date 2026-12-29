import { lang, tx } from './text';

/** one line in the settings; the picture settings come from render/quality.ts in this shape */
export interface Control { key: string; label: [string, string]; kind: 'range' | 'switch' | 'choice'; min?: number; max?: number; step?: number; options?: { value: any; label: [string, string] }[]; show?: (v: number) => string; note?: [string, string]; /** apply when the slider is let go */ slow?: boolean }
export interface Group { title: [string, string]; list: Control[]; get: (k: string) => any; set: (k: string, v: any) => void }
export const SETTINGS_CSS = `
.sx{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,390px),1fr));gap:26px 44px;align-items:start}.sx h3{margin:0 0 10px;font-size:19px;font-weight:500;color:#ffdca6}.sx .ln{display:grid;grid-template-columns:minmax(120px,1fr) minmax(150px,1.35fr) 52px;gap:4px 14px;align-items:center;min-height:34px;font-size:15px}.sx .ln.w{grid-template-columns:minmax(120px,1fr) minmax(202px,1.8fr)}.sx input{accent-color:#ffc46b;width:100%;pointer-events:auto}.sx output{font-variant-numeric:tabular-nums;font-size:14px;color:#ffd08a}.sx small{grid-column:1/-1;font-size:13px;color:#cfc7b8;line-height:1.35;margin:-2px 0 4px}.sx .seg{flex-wrap:wrap}.sx .ln.w{padding:4px 0}.sx .ln.w>span{align-self:start;padding-top:7px}
`;
const L = (p: [string, string]) => p[lang === 'tr' ? 0 : 1];
const seg = (opts: { value: any; label: string }[], cur: any, on: (v: any) => void, name: string) => { const d = document.createElement('div'); d.className = 'seg'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', name); const bs = opts.map((o) => { const b = document.createElement('button'); b.textContent = o.label; b.className = o.value === cur ? 'on' : ''; b.setAttribute('aria-pressed', String(o.value === cur)); b.onclick = () => { on(o.value); bs.forEach((q, i) => { const y = opts[i].value === o.value; q.classList.toggle('on', y); q.setAttribute('aria-pressed', String(y)); }); }; d.append(b); return b; }); return d; };

/** builds the groups; `again` redraws everything when one choice changes the others (a preset, the language) */
export function settingsPanel(groups: Group[]) {
  const box = document.createElement('div'); box.className = 'sx'; let n = 0;
  for (const g of groups) {
    const s = document.createElement('section'); s.innerHTML = `<h3 class="serif">${L(g.title)}</h3>`;
    for (const c of g.list) {
      const ln = document.createElement('div'), v = g.get(c.key), name = L(c.label); ln.className = 'ln' + (c.kind === 'range' ? '' : ' w');
      if (c.kind === 'range') { const id = 'st' + n++, i = document.createElement('input'), o = document.createElement('output'), f = c.show ?? ((x: number) => String(Math.round(x * 100) / 100)); i.type = 'range'; i.id = id; i.min = String(c.min ?? 0); i.max = String(c.max ?? 1); i.step = String(c.step ?? 0.05); i.value = String(v); o.htmlFor.add(id); o.textContent = f(+v); i.oninput = () => { o.textContent = f(+i.value); if (!c.slow) g.set(c.key, +i.value); }; i.onchange = () => { if (c.slow) g.set(c.key, +i.value); }; const l = document.createElement('label'); l.htmlFor = id; l.textContent = name; ln.append(l, i, o); }
      else { const l = document.createElement('span'); l.textContent = name; const opts = c.kind === 'switch' ? [{ value: true, label: tx('Açık', 'On') }, { value: false, label: tx('Kapalı', 'Off') }] : c.options!.map((o) => ({ value: o.value, label: L(o.label) })); ln.append(l, seg(opts, c.kind === 'switch' ? !!v : v, (x) => g.set(c.key, x), name)); }
      if (c.note) { const q = document.createElement('small'); q.textContent = L(c.note); ln.append(q); } s.append(ln);
    }
    box.append(s);
  }
  return box;
}
