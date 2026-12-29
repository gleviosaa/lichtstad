import type { Game } from './game';
import type { Puzzle } from './kit';
import { makeDark } from './secrets/dark';
import { makeClock } from './secrets/clock';
import { makeRiver } from './secrets/river';
import { makeBag } from './secrets/bag';
import { makeCrane } from './secrets/crane';

/** Hidden places: on no map, found by ear. */
export function makeSecrets(g: Game): { build: () => Puzzle }[] {
  return [makeDark, makeClock, makeRiver, makeBag, makeCrane].map((f) => ({ build: () => f(g)! })); // a maker that is not ready returns null
}
