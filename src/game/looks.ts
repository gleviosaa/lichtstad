/** What a player can choose for the lamplighter. Friends get the numbers, so the order of these lists must stay as it is: add at the end. */
export interface Looks { face: number; /** hair: index into CUTS, 0 none */ cut: number; dye: number; /** 0 as the face has them */ eyes: number; /** 0 as the face has it */ tone: number; build: number; tall: number; /** GEAR bits */ gear: number }
export const GEAR = { hood: 1, mask: 2, goggles: 4, glasses: 8, /** leather cape, strap and pouches */ cape: 16 };
type T2 = [string, string];

export const FACES = ['joris', 'sanne', 'kwame', 'mei', 'hans', 'amara', 'daan', 'fleur', 'omar', 'lotte', 'piet', 'priya', 'wei', 'ingrid', 'ruud'];
/** whose hair it is */
export const CUTS = ['', 'joris', 'sanne', 'kwame', 'mei', 'hans', 'amara', 'daan', 'fleur', 'omar', 'lotte', 'piet', 'priya', 'wei', 'ingrid', 'ruud'];
/** the hair each face comes with: cut and colour */
export const OWN: [number, number][] = FACES.map((_, i) => [i + 1, [1, 2, 0, 0, 5, 0, 7, 3, 0, 4, 6, 0, 0, 6, 1][i]]);
export const HAIRS: { n: T2; c: number }[] = [
  { n: ['Siyah', 'Black'], c: 0x17120f }, { n: ['Kahve', 'Brown'], c: 0x4a3322 }, { n: ['Koyu sarı', 'Dark blond'], c: 0x8c6a40 }, { n: ['Sarı', 'Blond'], c: 0xc9a566 }, { n: ['Bakır', 'Copper'], c: 0x9c4a24 },
  { n: ['Kır', 'Grey'], c: 0x8b867f }, { n: ['Gümüş', 'Silver'], c: 0xdcd7ce }, { n: ['Kestane', 'Chestnut'], c: 0x5e2f1a }, { n: ['Petrol', 'Teal'], c: 0x1f6f72 }, { n: ['Bordo', 'Burgundy'], c: 0x7a1c33 },
];
export const EYES: { n: T2; c?: number }[] = [{ n: ['Kendi rengi', 'Its own'] }, { n: ['Kahve', 'Brown'], c: 0x4a2816 }, { n: ['Yeşil', 'Green'], c: 0x4d7a52 }, { n: ['Mavi', 'Blue'], c: 0x4f86b8 }, { n: ['Gri', 'Grey'], c: 0x7d8a92 }, { n: ['Bal', 'Hazel'], c: 0x9a6a2c }];
export const TONES: { n: T2; c?: number }[] = [{ n: ['Kendi rengi', 'Its own'] }, { n: ['Porselen', 'Porcelain'], c: 0xf0cdb8 }, { n: ['Açık', 'Fair'], c: 0xe2b496 }, { n: ['Buğday', 'Wheat'], c: 0xcf9a74 }, { n: ['Esmer', 'Tan'], c: 0xb27a52 }, { n: ['Kahve', 'Brown'], c: 0x8a5636 }, { n: ['Koyu', 'Deep'], c: 0x633a25 }, { n: ['Abanoz', 'Ebony'], c: 0x452a1e }];
/** the lamplighter as everybody first meets them */
export const PLAIN: Looks = { face: 0, cut: 1, dye: 1, eyes: 0, tone: 0, build: 0, tall: 1, gear: GEAR.hood | GEAR.mask | GEAR.goggles | GEAR.cape };
const whole = (v: unknown, n: number, d: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : d);
/** whatever was saved or sent, made whole; looks from before the character page had hair 0 to 3 and painted eyes */
export function looks(a: any): Looks {
  if (!a || typeof a !== 'object') return { ...PLAIN };
  if (a.face === undefined) return !a.hair ? { ...PLAIN } : { ...PLAIN, cut: [1, 1, 6, 4][a.hair] ?? 1, dye: [1, 4, 3, 0, 6][a.dye] ?? 1, eyes: [1, 2, 3, 4, 5][a.eyes] ?? 0, gear: GEAR.mask | GEAR.goggles | GEAR.cape };
  return { face: whole(a.face, FACES.length, 0), cut: whole(a.cut, CUTS.length, 1), dye: whole(a.dye, HAIRS.length, 1), eyes: whole(a.eyes, EYES.length, 0), tone: whole(a.tone, TONES.length, 0), build: whole(a.build, 5, 0), tall: whole(a.tall, 3, 1), gear: whole(a.gear, 32, PLAIN.gear) };
}
