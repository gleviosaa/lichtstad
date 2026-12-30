import * as THREE from 'three';
import { Geo, archMat } from '../world/geo';
import type { Puzzle } from './kit';
import type { Chunk, Physics } from './physics';
import { EASE, LEVELS, onLevel, type Level } from './ease';
import { deco } from './disguise';

const DOWN = new THREE.Vector3(0, -1, 0), v = new THREE.Vector3();
interface Spot { x: number; y: number; z: number; yaw: number; w: number; d: number; b: number }
/** planks on a batten frame, held by brackets: what the lamplighters laid where a foot had too little room */
function plank(g: Geo, s: Spot, seed: number) {
  g.with(s.x, s.y, s.z, s.yaw, () => {
    g.boxCol(0, -0.03, 0, s.w, 0.045, s.d); deco(g, () => {
      const n = Math.max(3, Math.round(s.d / 0.21)), q = s.d / n; for (let i = 0; i < n; i++) { const t = Math.sin(seed * 7.3 + i * 12.9) * 0.5 + 0.5, c = [0x8d7250, 0x9b8160, 0x84694a, 0xa58b68][Math.floor(t * 3.99)]; g.use('wood', c); g.with((t - 0.5) * 0.05, -0.03, -s.d / 2 + (i + 0.5) * q, (t - 0.5) * 0.012, () => g.box(0, 0, 0, s.w, 0.045, q - 0.012, { bevel: 0.005 })); }
      g.use('wood', 0x6e5539); for (const k of [-1, 1]) g.box(k * s.w * 0.34, -0.09, 0, 0.07, 0.06, s.d * 0.96);
      g.use('metal', 0x3b4246); for (const k of [-1, 1]) { const x = k * s.w * 0.34; for (let i = 0; i < n; i++) g.box(x, 0.0145, -s.d / 2 + (i + 0.5) * q, 0.016, 0.006, 0.016); if (s.b > 0) { g.strut([x, -0.09, s.d * 0.38], [x, -0.09 - Math.min(0.75, s.d * 0.62), -s.d / 2], 0.018, 4, { square: true }); g.box(x, -0.12 - Math.min(0.75, s.d * 0.62), -s.d / 2 + 0.01, 0.06, 0.12, 0.02); } }
      if (s.b <= 0) { g.use('leather', 0xa8905e); for (const k of [-1, 1]) for (const e of [-1, 1]) g.with(k * s.w * 0.34, -0.055, e * s.d * 0.24, 0, () => g.box(0, -0.045, 0, 0.09, 0.075, 0.035)); }
    });
  });
}
/** Measures every landing of a course and lays boards on the narrow ones, one set for each level that wants them. */
export function layBoards(p: Puzzle, ph: Physics, own: Chunk | null) {
  if (!own) return; const ray = new THREE.Ray(); const top = (x: number, y: number, z: number) => { ray.origin.set(x, y + 0.5, z); ray.direction.copy(DOWN); const h = own.bvh.raycastFirst(ray, THREE.DoubleSide, 0, 0.62) as any; return !!h && Math.abs(h.point.y - y) < 0.1; };
  const N = p.nodes, at = N.map((n) => (n.p ? new THREE.Vector3(...n.p).applyMatrix4(p.m) : null)); const room = new Map<number, number>();
  at.forEach((q, i) => { if (!q || N[i].how !== 'jump' || !top(q.x, q.y, q.z)) return; let w = 9; for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI, dx = Math.sin(a), dz = Math.cos(a); let r = 0; for (const s of [-1, 1]) for (let e = 0.05; e < 1.0; e += 0.05) { if (!top(q.x + dx * e * s, q.y, q.z + dz * e * s)) break; r += 0.05; } w = Math.min(w, r + 0.05); } room.set(i, w); });
  if (!room.size) return;
  // where moving parts pass, nothing may be laid
  const sweep: THREE.Box3[] = []; const M = new THREE.Matrix4(); for (const m of p.movers) { const e = m.enabled; for (let t = 0; t < 45; t += 0.75) { m.pose(t, M); const b = m.local.clone().applyMatrix4(M); b.min.y -= 0.15; b.max.y += 2.0; sweep.push(b); } m.enabled = e; }
  const sets: Partial<Record<Level, { o: THREE.Object3D; c: THREE.BufferGeometry }>> = {};
  for (const lv of ['easy', 'normal'] as const) {
    const W = LEVELS[lv].board, g = new Geo(); let count = 0;
    room.forEach((w, i) => {
      if (w >= W * 0.92) return; const q = at[i]!, n = N[i]; let yaw = n.yaw !== undefined ? p.yaw + n.yaw : NaN; if (Number.isNaN(yaw)) { const a = at[i - 1] ?? q, b = at[i + 1] ?? q; yaw = Math.hypot(b.x - a.x, b.z - a.z) > 0.2 ? Math.atan2(-(b.z - a.z), b.x - a.x) : 0; }
      const c = Math.cos(yaw), s = Math.sin(yaw), b = n.b ?? 0;
      for (const k of [1, 0.88, 0.76, 0.64]) { const d = W * k, wd = Math.min(W * 1.2 * k, W * 1.2); if (Math.min(d, wd) < w + 0.1) break; const off = b > 0 ? Math.max(0, d / 2 - b + 0.01) : 0; const x = q.x + s * off, z = q.z + c * off;
        const far = (r: THREE.Vector3) => { const ax = r.x - x, az = r.z - z, lx = ax * c - az * s, lz = ax * s + az * c; return Math.hypot(Math.max(0, Math.abs(lx) - wd / 2), Math.max(0, Math.abs(lz) - d / 2)); };
        if (at.some((r, j) => r && j !== i && r.y < q.y - 0.3 && q.y - r.y < 3.4 && far(r) < 0.46)) continue; if (at.some((r, j) => r && j !== i && r.y > q.y - 0.25 && r.y < q.y + 0.9 && Math.abs(j - i) > 1 && far(r) < 0.2)) continue;
        const R = Math.hypot(wd, d) / 2, box = new THREE.Box3(v.set(x - R, q.y - 0.12, z - R).clone(), new THREE.Vector3(x + R, q.y + 0.05, z + R)); if (sweep.some((e) => e.intersectsBox(box))) continue; plank(g, { x, y: q.y, z, yaw, w: wd, d, b }, i); count++; break; }
    });
    if (count) { const o = new THREE.Mesh(Geo.mk(g.arch), archMat()); o.name = `boards-${lv}`; o.castShadow = true; (o as any).maxCascade = 1; o.matrixAutoUpdate = false; p.group.add(o); sets[lv] = { o, c: g.colliderGeometry() }; } p.boards[lv] = count;
  }
  const tag = 'aid-' + p.id, set = () => { if (p.gone) return; ph.dropStatic(tag); for (const lv of ['easy', 'normal'] as const) { const q = sets[lv]; if (!q) continue; const on = EASE.level === lv; q.o.visible = on; if (on) ph.addStatic(q.c, tag); } }; p.onDrop.push(onLevel(set)); set();
}
