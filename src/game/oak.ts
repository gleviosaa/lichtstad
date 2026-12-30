import * as THREE from 'three';
import { touchMode } from '../core/touch-mode';
import { G } from '../render/globals';
import { cloudLen, crownGeo, crownMat, grow, leafCloud, LS, nearLeafMat, SPEC, uDetail, woodGeo, woodMat, type Spec } from '../world/trees';
import type { Puzzle } from './kit';

const CELL = 4.4;
/** One very old oak, grown with the same rules as every other tree in the city, only four times as heavy. Its crown is cut in blocks, so the leaves around the climber are complete while the far side stays cheap. */
export function bigOak(k: Puzzle, x: number, y: number, z: number, h = 25, r = 1.2) {
  const S: Spec = { ...SPEC.oak, h, r, clear: 6.2, crown: [11.5, 9.6, 11.5], seed: 47, fork: 0, limbs: 34, subs: 14, twigs: 11, twigLen: 0.95, leaves: 170000, gnarl: 0.17, lobes: 0.14, gap: 0.22, dead: 3, roots: 9 }; /* fewer, larger leaves on a phone */ if (touchMode) { const f = 0.2; S.leaves = Math.ceil(S.leaves * f); S.leaf = { ...S.leaf, L: S.leaf.L / Math.sqrt(f) }; } const t = grow(S); const trunk = t.T[0]; const g = new THREE.Group(); g.position.set(x, y, z); g.userData.dyn = true; const tint = new THREE.Color().setRGB(S.col[0], S.col[1], S.col[2], THREE.LinearSRGBColorSpace);
  const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, shadow: boolean) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.setMatrixAt(0, k.m.clone().multiply(new THREE.Matrix4().makeTranslation(x, y, z))); m.matrixWorldAutoUpdate = false; m.matrixAutoUpdate = false; m.matrixWorld.identity(); m.setColorAt(0, tint); m.castShadow = shadow; m.frustumCulled = false; m.userData.dyn = true; return m; };
  const wood = new THREE.Mesh(woodGeo(t, 0), woodMat()); wood.castShadow = true; wood.userData.dyn = true; g.add(wood);
  // the crown from further off, and the shadow it throws from nearby (the player stands inside, so its size cannot follow the distance to the trunk)
  const farG = crownGeo(t, 3, 0.16, 1), far = inst(farG, crownMat('oak-far', { kd: 0.45, fm: 0.16 }), true); g.add(far); k.root.add(g);
  const cells = new Map<string, number[]>(); for (let i = 0; i < t.n; i++) { const a = i * LS, key = [0, 1, 2].map((q) => Math.floor(t.L[a + q] / CELL)).join(); let c = cells.get(key); if (!c) cells.set(key, (c = [])); c.push(i); }
  const part: { m: THREE.Mesh; g: THREE.InstancedBufferGeometry[]; c: THREE.Vector3 }[] = []; for (const [key, ids] of cells) { const o = key.split(',').map((v) => (+v + 0.5) * CELL) as [number, number, number]; const geo = leafCloud(t, [0, 1, 2], new Uint32Array(ids), o); const mat = nearLeafMat(); mat.uTint.value.copy(tint); mat.uLen.value = cloudLen(S); mat.uOff.value.set(...o); const m = new THREE.Mesh(geo[1], mat); m.position.set(...o); m.userData.dyn = true; m.name = 'oak-leaves'; const c = k.w(x + o[0], y + o[1], z + o[2]); m.onBeforeRender = () => { const u = G.uCam.value, d = Math.hypot(u.x - c.x, (u.y - c.y) * 0.8, u.z - c.z) / uDetail.value; const q = m.geometry as THREE.InstancedBufferGeometry; q.instanceCount = Math.ceil(q.userData.n * Math.min(1, 5 / Math.max(1, d))); }; part.push({ m, g: geo, c }); g.add(m); }
  k.lod = (d) => { const n = d < 62; wood.visible = n; part.forEach((p) => { p.m.visible = n; if (n) { const q = p.c.distanceTo(G.uCam.value); p.m.geometry = p.g[q < 6 ? 0 : q < 14 ? 1 : 2]; } }); far.layers.set(n ? 4 : 0); };
  /** middle of the trunk and its radius at a height above the ground */
  const at = (hy: number) => { const P = trunk.p, H = P[P.length - 1][1]; const q = Math.min(0.999, Math.max(0, hy / H)); const f = q * (P.length - 1), i = Math.floor(f), u = f - i, a = P[i], b = P[i + 1]; return { x: x + a[0] + (b[0] - a[0]) * u, z: z + a[2] + (b[2] - a[2]) * u, r: trunk.r1 + (trunk.r0 - trunk.r1) * Math.pow(1 - q, 0.85) }; };
  k.g.shadow = false; for (let i = 0; i < 12; i++) { const a = at(i * 1.7), b = at((i + 1) * 1.7); const n = 8; for (let j = 0; j < n; j++) { const p = (q: typeof a, w: number, hy: number): [number, number, number] => [q.x + Math.cos((w / n) * 6.2832) * q.r, y + hy, q.z + Math.sin((w / n) * 6.2832) * q.r]; k.solidQuad(p(a, j, i * 1.7), p(b, j, (i + 1) * 1.7), p(b, j + 1, (i + 1) * 1.7), p(a, j + 1, i * 1.7)); } } k.g.shadow = true; return at;
}
