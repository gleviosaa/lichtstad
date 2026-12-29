type Pair = [string, string]; export type Dye = 'amber' | 'blue' | 'rose' | 'green' | 'violet' | 'silver' | 'gold';
/** Colours for the lantern and the scarf. All but the first are earned: they show what you have done, they change nothing else. */
export const DYES: Record<Dye, { name: Pair; how: Pair; cloth: [number, number, number]; tip: [number, number, number]; light: number }> = {
  amber: { name: ['Kehribar', 'Amber'], how: ['', ''], cloth: [206, 84, 44], tip: [255, 190, 90], light: 0xffbf85 },
  blue: { name: ['Delft mavisi', 'Delft blue'], how: ['posta turunu bitir', 'finish a post round'], cloth: [40, 84, 168], tip: [150, 205, 255], light: 0xa6cbff },
  rose: { name: ['Gün batımı', 'Sunset rose'], how: ['yolcu vardiyasını bitir', 'finish a passenger shift'], cloth: [196, 52, 96], tip: [255, 150, 175], light: 0xffa3a0 },
  green: { name: ['Dommel yeşili', 'Dommel green'], how: ['tek koşuda 10 lamba', '10 lamps in one run'], cloth: [40, 122, 74], tip: [170, 255, 175], light: 0xb6ffb2 },
  silver: { name: ['Asfalt gümüşü', 'Asphalt silver'], how: ['arabada tek zincirde 1000 puan', '1000 points in one chain at the wheel'], cloth: [150, 160, 172], tip: [245, 250, 255], light: 0xeaf2ff },
  gold: { name: ['Eski altın', 'Old gold'], how: ['18 başarım topla', 'earn 18 achievements'], cloth: [178, 128, 38], tip: [255, 232, 150], light: 0xffd98a },
  violet: { name: ['Gece moru', 'Night violet'], how: ['beş gizli yeri bul', 'find all five hidden places'], cloth: [100, 54, 156], tip: [205, 160, 255], light: 0xccaaff },
};
export const DYE_IDS = Object.keys(DYES) as Dye[];
export const earned = (s: { post: number; taxi: number; lamps: number; stunt: number; feats: number; plates: boolean }): Dye[] => DYE_IDS.filter((d) => d === 'amber' || (d === 'blue' && s.post > 0) || (d === 'rose' && s.taxi > 0) || (d === 'green' && s.lamps >= 10) || (d === 'silver' && s.stunt >= 1000) || (d === 'gold' && s.feats >= 18) || (d === 'violet' && s.plates));
