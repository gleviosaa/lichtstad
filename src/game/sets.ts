import type { Game } from './game';
import type { Slot } from './life';
import { GEAR } from './looks';

/** Whole outfits everybody has from the start. `cape`: the lamplighter's leather cape, strap and pouches stay on. */
export interface Set_ { id: string; n: [string, string]; d: [string, string]; coat: number; wear: Partial<Record<Slot, string>>; scarf: number; cape?: boolean }
export const SETS: Set_[] = [
  { id: 'lamp', n: ['Fenerci', 'Lamplighter'], d: ['Petrol mavisi manto, deri pelerin, fener direği', 'Teal coat, leather cape, lamp pole'], coat: 0, wear: {}, scarf: 0, cape: true },
  { id: 'fabriek', n: ['Fabrika', 'Factory'], d: ['Mavi iş gömleği, antrasit pantolon, bot', 'Blue work shirt, charcoal trousers, boots'], coat: -1, wear: { top: 'top-work', bottom: 'low-soot', shoes: 'shoe-brown', hat: 'hat-wool', bag: 'bag-none' }, scarf: 2 },
  { id: 'tribune', n: ['Tribün', 'Terrace'], d: ['Kırmızı beyaz kazak, açık mavi kot', 'Red and white jumper, washed jeans'], coat: -1, wear: { top: 'top-tribune', bottom: 'low-wash', shoes: 'shoe-canvas', bag: 'bag-none' }, scarf: 2 },
  { id: 'bos', n: ['Orman', 'Woods'], d: ['Zeytin yeşili ceket, yosun kazak', 'Olive jacket, moss jumper'], coat: 8, wear: { top: 'top-moss', bottom: 'low-earth', shoes: 'shoe-brown', bag: 'bag-none' }, scarf: 3 },
  { id: 'museum', n: ['Müze', 'Museum'], d: ['Balıksırtı palto, mürdüm kazak', 'Herringbone overcoat, plum jumper'], coat: 9, wear: { top: 'top-plum', bottom: 'low-soot', shoes: 'shoe-brown', bag: 'bag-none' }, scarf: 4 },
  { id: 'campus', n: ['Kampüs', 'Campus'], d: ['Yulaf rengi kazak, lacivert pantolon', 'Oat jumper, navy trousers'], coat: -1, wear: { top: 'top-oat', bottom: 'low-navy', shoes: 'shoe-canvas', bag: 'bag-none' }, scarf: 1 },
  { id: 'atelier', n: ['Atölye', 'Workshop'], d: ['Kiremit rengi örgü, toprak pantolon, deri pelerin', 'Rust knit, earth trousers, leather cape'], coat: -1, wear: { top: 'top-rust', bottom: 'low-earth', shoes: 'shoe-brown', bag: 'bag-none' }, scarf: 5, cape: true },
  { id: 'avond', n: ['Gece turu', 'Night round'], d: ['Mürdüm kazak, antrasit pantolon, gri bere', 'Plum jumper, charcoal trousers, grey beanie'], coat: -1, wear: { top: 'top-plum', bottom: 'low-soot', shoes: 'shoe-canvas', hat: 'hat-wool', bag: 'bag-none' }, scarf: 4 },
];
export const worn = (g: Game, s: Set_) => g.night.wardrobe.wearing === s.coat && (['top', 'bottom', 'shoes', 'hat', 'bag'] as const).every((k) => (g.life.wear[k] ?? '') === (s.wear[k] ?? '')) && !!(g.friends.looks.gear & GEAR.cape) === !!s.cape;
export function dress(g: Game, s: Set_) {
  g.life.wear = { ...s.wear }; g.night.wardrobe.wear(s.coat); g.friends.shawl_(s.scarf);
  // the lamplighter comes with hood, mask and goggles; with anything else the face is free
  const k = g.friends.looks.gear, m = GEAR.hood | GEAR.mask | GEAR.goggles; g.friends.change({ gear: s.id === 'lamp' ? (k & ~GEAR.glasses) | m | GEAR.cape : (k & ~m & ~GEAR.cape) | (s.cape ? GEAR.cape : 0) });
}
