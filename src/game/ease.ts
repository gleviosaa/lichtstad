/** How hard the climbing is. The way through every course stays the same; what changes is how much room, time and help you get. */
export type Level = 'easy' | 'normal' | 'hard';
export interface Ease {
  /** speed of moving platforms, timed steps and gusts */ clock: number;
  /** narrower landings get a board of this width (0: none) */ board: number;
  /** how far to the side the hands find a ledge */ reach: number;
  /** catches a ledge without being told to */ auto: boolean;
  /** pulls with the rope of light before the next lantern fills it up again */ rope: number;
  /** seconds that an edge holds you before you lower yourself over it; everywhere, or only on a course */ guard: number; everywhere: boolean;
  /** share of the wind that reaches you */ wind: number;
  /** time you get where a riddle counts down */ time: number;
  /** hanging costs strength */ tire: boolean;
}
export const LEVELS: Record<Level, Ease> = {
  easy: { clock: 0.6, board: 1.7, reach: 0.8, auto: true, rope: 99, guard: 0.6, everywhere: true, wind: 0.35, time: 1.8, tire: false },
  normal: { clock: 0.82, board: 1.15, reach: 0.6, auto: true, rope: 3, guard: 0.3, everywhere: false, wind: 0.7, time: 1.3, tire: false },
  hard: { clock: 1, board: 0, reach: 0.42, auto: false, rope: 0, guard: 0, everywhere: false, wind: 1, time: 1, tire: true },
};
export const LEVEL_NAMES: Record<Level, [string, string]> = { easy: ['Rahat', 'Relaxed'], normal: ['Normal', 'Normal'], hard: ['Usta', 'Expert'] };
/** the values in force; read them, do not keep them */
export const EASE: Ease & { level: Level } = { level: 'normal', ...LEVELS.normal };
const on = new Set<() => void>();
export const onLevel = (f: () => void) => { on.add(f); return () => { on.delete(f); }; };
export function setLevel(l: Level) { Object.assign(EASE, LEVELS[l] ?? LEVELS.normal, { level: LEVELS[l] ? l : 'normal' }); for (const f of on) f(); }
