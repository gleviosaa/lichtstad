/** Station Eindhoven Strijp-S: where the island platform lies between its tracks. s runs along the tracks towards the centre, d to the right of that. Also read by the worker, so nothing but numbers. */
export const STOP = { x: -1148.7, z: -963.6, ux: 0.652, uz: 0.758, s0: -118, s1: 31, mid: -4.8, door: 52 };
export const stopSD = (x: number, z: number) => [(x - STOP.x) * STOP.ux + (z - STOP.z) * STOP.uz, -(x - STOP.x) * STOP.uz + (z - STOP.z) * STOP.ux];
export const stopXZ = (s: number, d: number) => [STOP.x + STOP.ux * s - STOP.uz * d, STOP.z + STOP.uz * s + STOP.ux * d];
/** the surveyed fences and sheds here make room for the built platform and stair */
export const inStop = (x: number, z: number) => { const [s, d] = stopSD(x, z); return s > STOP.s0 - 14 && s < STOP.door + 5 && d > -9.6 && d < -0.6; };
