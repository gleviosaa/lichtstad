import { compact3D } from '../core/touch-mode';
import type { Game } from '../game/game';

/** Everything the player can turn in the graphics menu. Plain values: read them anywhere, change them through `set` or `usePreset`, then `apply(game)`. */
export interface Quality {
  preset: 'low' | 'medium' | 'high' | 'ultra' | 'custom';
  /** share of the window's pixels */ scale: number; /** the tuner may lower things while frames are slow */ dynamic: boolean;
  /** 0 low .. 3 ultra */ shadows: number; reflections: number; /** 0 off, 1 corners and contact, 2 also light bounced between surfaces */ ao: number; /** 0 flat .. 3 fine */ clouds: number;
  /** 0 off, 1 edges only (MSAA), 2 over time (TAA), 3 both */ aa: number;
  grass: number; trees: number; people: number; traffic: number; weather: number;
  /** finer effects: second layer of surface detail, shop light on the pavement, beams in mist, reflections in glass, small particles. 0 off .. 3 all */ fx: number; /** character of the colours */ tone: 'natural' | 'warm' | 'cool';
  dof: boolean; bloom: number; film: boolean; exposure: number; /** frames a second, 0 = as many as the screen shows */ fps: number;
}
type Preset = Omit<Quality, 'preset' | 'exposure' | 'fps' | 'dynamic' | 'dof' | 'film' | 'bloom' | 'tone'>;
export const PRESETS: Record<'low' | 'medium' | 'high' | 'ultra', Preset> = {
  low: { scale: 0.62, shadows: 0, reflections: 0, ao: 0, clouds: 0, aa: 1, grass: 0.35, trees: 0.45, people: 0.45, traffic: 0.5, weather: 0.4, fx: 0 },
  medium: { scale: 0.72, shadows: 1, reflections: 1, ao: 1, clouds: 1, aa: 2, grass: 0.65, trees: 0.7, people: 0.75, traffic: 0.8, weather: 0.7, fx: 1 },
  high: { scale: 0.85, shadows: 2, reflections: 2, ao: 2, clouds: 2, aa: 2, grass: 1, trees: 1, people: 1, traffic: 1, weather: 1, fx: 2 },
  ultra: { scale: 1, shadows: 3, reflections: 3, ao: 2, clouds: 3, aa: 3, grass: 1, trees: 1.35, people: 1.3, traffic: 1.25, weather: 1, fx: 3 },
};
export function mobilePreset() {
  usePreset('low');
  Object.assign(QUALITY, {fps: 30, aa: 0, dof: false, film: false});
  if (compact3D) Object.assign(QUALITY, {scale: .52, grass: .18, trees: .35});
}
export const QUALITY: Quality = { preset: 'high', ...PRESETS.high, dynamic: true, tone: 'natural', dof: true, bloom: 1, film: true, exposure: 0, fps: 0 };

export interface Control { key: keyof Quality; label: [string, string]; kind: 'range' | 'switch' | 'choice'; min?: number; max?: number; step?: number; options?: { v: number | string; label: [string, string] }[]; /** short help */ hint?: [string, string] }
const L4 = (a = 0): Control['options'] => ([['Düşük', 'Low'], ['Orta', 'Medium'], ['Yüksek', 'High'], ['En yüksek', 'Ultra']] as [string, string][]).map((label, i) => ({ v: i + a, label }));
/** the menu is built from this list, in this order */
export const CONTROLS: Control[] = [
  { key: 'preset', label: ['Hazır ayar', 'Preset'], kind: 'choice', options: [{ v: 'low', label: ['Düşük', 'Low'] }, { v: 'medium', label: ['Orta', 'Medium'] }, { v: 'high', label: ['Yüksek', 'High'] }, { v: 'ultra', label: ['En yüksek', 'Ultra'] }, { v: 'custom', label: ['Özel', 'Custom'] }] },
  { key: 'dynamic', label: ['Akıcılığı koru', 'Keep it fluid'], kind: 'switch', hint: ['Kareler yavaşlarsa ayrıntıyı kendiliğinden azaltır', 'Lowers detail by itself while frames are slow'] },
  { key: 'scale', label: ['Çözünürlük', 'Render resolution'], kind: 'range', min: 0.5, max: 1, step: 0.01 },
  { key: 'aa', label: ['Kenar yumuşatma', 'Anti-aliasing'], kind: 'choice', options: [{ v: 0, label: ['Kapalı', 'Off'] }, { v: 1, label: ['Kenarlar', 'Edges (MSAA)'] }, { v: 2, label: ['Zamansal', 'Temporal (TAA)'] }, { v: 3, label: ['İkisi birden', 'Both'] }] },
  { key: 'shadows', label: ['Gölgeler', 'Shadows'], kind: 'choice', options: L4() },
  { key: 'ao', label: ['Dolaylı ışık', 'Indirect light'], kind: 'choice', options: [{ v: 0, label: ['Kapalı', 'Off'] }, { v: 1, label: ['Köşe gölgeleri', 'Ambient occlusion'] }, { v: 2, label: ['Köşe gölgeleri ve yansıyan ışık', 'Occlusion and bounce light'] }] },
  { key: 'reflections', label: ['Yansımalar', 'Reflections'], kind: 'choice', options: L4() },
  { key: 'fx', label: ['İnce etkiler', 'Fine effects'], kind: 'choice', options: [{ v: 0, label: ['Kapalı', 'Off'] }, { v: 1, label: ['Orta', 'Medium'] }, { v: 2, label: ['Yüksek', 'High'] }, { v: 3, label: ['En yüksek', 'Ultra'] }], hint: ['Yüzey ayrıntısı, vitrin ışığı, sisteki huzmeler, cam yansıması, tozlar', 'Surface detail, shop light, beams in mist, glass reflections, dust'] },
  { key: 'clouds', label: ['Bulutlar', 'Clouds'], kind: 'choice', options: [{ v: 0, label: ['Düz', 'Flat'] }, { v: 1, label: ['Orta', 'Medium'] }, { v: 2, label: ['Yüksek', 'High'] }, { v: 3, label: ['En yüksek', 'Ultra'] }] },
  { key: 'weather', label: ['Yağmur yoğunluğu', 'Rain detail'], kind: 'range', min: 0.2, max: 1, step: 0.05 },
  { key: 'grass', label: ['Çimen', 'Grass'], kind: 'range', min: 0.1, max: 1, step: 0.05 },
  { key: 'trees', label: ['Ağaç ayrıntı mesafesi', 'Tree detail distance'], kind: 'range', min: 0.3, max: 1.5, step: 0.05 },
  { key: 'people', label: ['İnsan sayısı', 'People'], kind: 'range', min: 0, max: 1.5, step: 0.05 },
  { key: 'traffic', label: ['Trafik', 'Traffic'], kind: 'range', min: 0, max: 1.5, step: 0.05 },
  { key: 'dof', label: ['Alan derinliği', 'Depth of field'], kind: 'switch', hint: ['Yalnızca konuşmalarda ve yakın bakışta', 'Only in conversations and close-ups'] },
  { key: 'bloom', label: ['Işık saçılması', 'Bloom'], kind: 'range', min: 0, max: 1.5, step: 0.05 },
  { key: 'tone', label: ['Renk karakteri', 'Colour character'], kind: 'choice', options: [{ v: 'natural', label: ['Doğal', 'Natural'] }, { v: 'warm', label: ['Sıcak', 'Warm'] }, { v: 'cool', label: ['Soğuk', 'Cool'] }] },
  { key: 'film', label: ['Film etkileri', 'Film effects'], kind: 'switch', hint: ['Hafif kenar kararması ve gren', 'Slight vignette and grain'] },
  { key: 'exposure', label: ['Parlaklık', 'Exposure'], kind: 'range', min: -1, max: 1, step: 0.05 },
];
const FREE = new Set<keyof Quality>(['preset', 'exposure', 'fps', 'dynamic', 'dof', 'film', 'bloom', 'tone']);
export function usePreset(p: Quality['preset']) { QUALITY.preset = p; if (p !== 'custom') Object.assign(QUALITY, PRESETS[p]); }
/** one control changed in the menu. Anything a preset fixes turns the preset into "custom". */
export function set<K extends keyof Quality>(key: K, v: Quality[K]) { if (key === 'preset') return usePreset(v as Quality['preset']); QUALITY[key] = v; if (!FREE.has(key)) QUALITY.preset = 'custom'; }
/** saved settings from an older or newer version: unknown keys and wrong types are ignored */
export function load(o: Partial<Quality> | null | undefined) { if (!o) return; for (const k of Object.keys(QUALITY) as (keyof Quality)[]) if (typeof o[k] === typeof QUALITY[k]) (QUALITY as any)[k] = o[k]; if (!['low', 'medium', 'high', 'ultra', 'custom'].includes(QUALITY.preset)) QUALITY.preset = 'high'; if (!['natural', 'warm', 'cool'].includes(QUALITY.tone)) QUALITY.tone = 'natural'; if (QUALITY.preset !== 'custom') usePreset(QUALITY.preset); }
export function apply(g: Game) { g.pipe.game = g; g.tuner.on = QUALITY.dynamic; if (!QUALITY.dynamic) g.tuner.step = 0; g.people.density = QUALITY.people; g.wildlife.density = Math.min(1, QUALITY.people); g.traffic.density = QUALITY.traffic; g.pipe.configure(QUALITY); g.tuner.apply(); }
