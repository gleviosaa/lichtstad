import * as THREE from 'three';
import { Geo } from './geo';
import { STOP, stopSD } from './stop-data';

/** Retaining walls along the raised railway (tools/geo/bank.mjs): brick panels between concrete piers, a coping with a railing and a service path beside the ballast; below a bridge deck a plain abutment. */
interface Run { /** 1 open wall, 2 below a deck */ k: number; /** x, z, foot, track level */ p: number[] }
export async function railBanks(base: string, addCol: (g: THREE.BufferGeometry) => void) {
  const runs: Run[] = await (await fetch(base + 'world/bank.json')).json(), group = new THREE.Group(); group.name = 'banks'; const cells = new Map<string, Run[]>(); for (const r of runs) { const k = Math.round(r.p[0] / 400) + ',' + Math.round(r.p[1] / 400); (cells.get(k) || cells.set(k, []).get(k)!).push(r); }
  for (const list of cells.values()) {
    const g = new Geo(), ox = list[0].p[0], oz = list[0].p[1]; g.sleek = true;
    for (const { k, p } of list) {
      const n = p.length / 4, X = (i: number) => p[i * 4] - ox, Z = (i: number) => p[i * 4 + 1] - oz; const out = (i: number) => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), tx = X(b) - X(a), tz = Z(b) - Z(a), l = Math.hypot(tx, tz) || 1; return [tz / l, -tx / l]; };
      for (let i = 0; i < n - 1; i++) {
        const dx = X(i + 1) - X(i), dz = Z(i + 1) - Z(i), L = Math.hypot(dx, dz); if (L < 0.05) continue; const lo = Math.min(p[i * 4 + 2], p[i * 4 + 6]) - 0.5, hi = (p[i * 4 + 3] + p[i * 4 + 7]) / 2, top = k === 2 ? hi - 1.15 : hi - 0.1, H = top - lo; if (H < 0.4) continue;
        g.with(X(i) + dx / 2, 0, Z(i) + dz / 2, Math.atan2(-dz, dx), () => { // x along the wall, -z away from the tracks
          if (k === 2) { g.use('concrete', 0xb4b1a8); const [s, d] = stopSD(p[i * 4] + dx / 2, p[i * 4 + 1] + dz / 2); if (Math.abs(s - STOP.door) < 6 && Math.abs(d - STOP.mid) < L / 2 + 2) { /* the way down from the platform opens here */ const m = Math.ceil(L / 0.3), w = L / m; for (let q = 0; q < m; q++) { const u = (q + 0.5) / m; if (Math.abs(stopSD(p[i * 4] + dx * u, p[i * 4 + 1] + dz * u)[1] - STOP.mid) > 1.72) g.box(-L / 2 + u * L, lo, 0.22, w + 0.02, H, 0.44); } } else g.box(0, lo, 0.22, L + 0.1, H, 0.44); return; }
          const m = Math.max(1, Math.round(L / 5.6)), w = L / m; for (let q = 0; q < m; q++) { const c = -L / 2 + (q + 0.5) * w; g.use('brick', 0x9a7f63); g.box(c, lo, 0.25, w + 0.01, H, 0.3); g.use('concrete', 0xb9b6ad); if (w > 2.2) { g.box(c - w / 2, lo, 0.16, 0.5, H, 0.36); g.box(c, top - 0.36, 0.17, w, 0.32, 0.34); g.box(c, lo, 0.17, w, 1.0, 0.34); } }
          g.use('concrete', 0xc6c3ba); g.box(0, top, 0.2, L + 0.14, 0.24, 0.62);
        });
        if (k === 1) { const a = out(i), b = out(i + 1), y0 = p[i * 4 + 3] - 0.03, y1 = p[i * 4 + 7] - 0.03, D = 5.2; g.use('concrete', 0xa9a69d); g.poly([[X(i) - a[0] * D, y0, Z(i) - a[1] * D], [X(i + 1) - b[0] * D, y1, Z(i + 1) - b[1] * D], [X(i + 1), y1, Z(i + 1)], [X(i), y0, Z(i)]]);
          g.solid = false; g.use('metal', 0x5f676b); const m = Math.max(1, Math.round(L / 1.6)); for (let q = 0; q <= m; q++) { const u = q / m, x = X(i) + dx * u - a[0] * 0.2, z = Z(i) + dz * u - a[1] * 0.2, y = y0 + (y1 - y0) * u; if (q < m || i === n - 2) g.cyl(x, y + 0.1, z, 0.022, 0.022, 1.05, 6); } for (const h of [0.45, 0.8, 1.14]) g.strut([X(i) - a[0] * 0.2, y0 + h, Z(i) - a[1] * 0.2], [X(i + 1) - a[0] * 0.2, y1 + h, Z(i + 1) - a[1] * 0.2], h > 1 ? 0.026 : 0.016, 6); g.solid = true; g.boxCol(X(i) + dx / 2 - a[0] * 0.2, (y0 + y1) / 2, Z(i) + dz / 2 - a[1] * 0.2, 0.1, 1.2, 0.1); }
      }
    }
    const o = g.build(); o.position.set(ox, 0, oz); o.updateMatrixWorld(true); group.add(o); if (g.colI.length) { const c = g.colliderGeometry(); c.translate(ox, 0, oz); addCol(c); }
  }
  return group;
}
