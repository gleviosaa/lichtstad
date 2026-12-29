import { G } from './globals';
import { QUALITY } from './quality';

/** gain on the bright and on the dark parts (r, g, b), contrast round middle grey, saturation */
type Mood = [light: [number, number, number], shade: [number, number, number], contrast: number, sat: number];

/**
 * One table for the character of the picture at every hour and in every weather. The numbers stay close to 1 on purpose:
 * light itself already differs by the hour, this only leans with it. Skin, brick and grass have to stay what they are.
 */
export const MOODS: Record<'noon' | 'morning' | 'sunset' | 'night' | 'rain' | 'fog', Mood> = {
  noon: [[1, 1, 1], [1, 1, 1], 1, 1],
  morning: [[1.018, 1.002, 0.976], [0.985, 1.002, 1.03], 0.975, 0.98],
  sunset: [[1.035, 0.998, 0.945], [0.985, 0.985, 1.045], 1.03, 1.04],
  night: [[1.008, 1, 0.985], [0.95, 0.99, 1.06], 1.03, 1],
  rain: [[0.985, 1, 1.014], [0.98, 1.004, 1.022], 1.025, 0.93],
  fog: [[1.004, 1, 0.996], [1.012, 1.008, 1.004], 0.955, 0.94],
};
/** what the player may choose on top of that */
export const TONES: Record<'natural' | 'warm' | 'cool', [number, number, number]> = { natural: [1, 1, 1], warm: [1.04, 1.002, 0.935], cool: [0.952, 1, 1.05] };

const sm = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** fills `light`, `shade` and `k` (contrast, saturation) for this moment; every part fades into the next */
export function mood(hours: number, inside: boolean, light: { x: number; y: number; z: number }, shade: { x: number; y: number; z: number }, k: { x: number; y: number }) {
  const night = G.uNight.value, low = sm(0.34, 0.06, G.uSunDir.value.y) * (1 - night), fog = Math.min(1, G.uMist.value.x / 0.03), rain = sm(0.02, 0.4, G.uRain.value) * (1 - fog);
  const w: [Mood, number][] = inside ? [[MOODS.noon, 1]] : [[MOODS.morning, hours < 12 ? low : 0], [MOODS.sunset, hours < 12 ? 0 : low], [MOODS.night, night]]; const out = [0, 0, 0, 0, 0, 0, 0, 0]; let sum = 0;
  const put = (m: Mood, q: number) => { sum += q; [...m[0], ...m[1], m[2], m[3]].forEach((v, i) => (out[i] += v * q)); };
  for (const [m, q] of w) put(m, q); if (sum < 1) put(MOODS.noon, 1 - sum); for (let i = 0; i < 8; i++) out[i] /= sum;
  if (!inside) for (const [m, q] of [[MOODS.rain, rain], [MOODS.fog, fog]] as [Mood, number][]) [...m[0], ...m[1], m[2], m[3]].forEach((v, i) => (out[i] *= 1 + (v - 1) * q));
  const t = TONES[QUALITY.tone] ?? TONES.natural; light.x = out[0] * t[0]; light.y = out[1] * t[1]; light.z = out[2] * t[2]; shade.x = out[3] * t[0]; shade.y = out[4] * t[1]; shade.z = out[5] * t[2]; k.x = out[6]; k.y = out[7];
}
