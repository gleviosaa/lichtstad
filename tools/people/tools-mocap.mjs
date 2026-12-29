// People, part 9: recorded walks and stands from the 100STYLE data set (CC BY 4.0, see docs/ATTRIBUTION.md), read from .bvh files that stay out of the repository.
// A clip is one stride or one quiet stretch: heading and forward speed are taken out, the small gap between its last and first frame is spread over the whole clip, so it loops without a jump.
import fs from 'fs';
import * as THREE from 'three';

const AXIS = { X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0), Z: new THREE.Vector3(0, 0, 1) };
const Y = AXIS.Y, I = new THREE.Quaternion();

export function read(file) {
  const L = fs.readFileSync(file, 'latin1').split(/\r?\n/), J = [], st = []; let i = 0, ch = 0;
  for (; L[i].trim() !== 'MOTION'; i++) {
    const p = L[i].trim().split(/\s+/);
    if (p[0] === 'ROOT' || p[0] === 'JOINT') { J.push({ n: p[1], p: st.length ? st[st.length - 1] : -1 }); st.push(J.length - 1); }
    else if (p[0] === 'End') st.push(-1);
    else if (p[0] === '}') st.pop();
    else if (p[0] === 'OFFSET' && st[st.length - 1] >= 0) J[st[st.length - 1]].o = new THREE.Vector3(+p[1], +p[2], +p[3]);
    else if (p[0] === 'CHANNELS') { const q = J[st[st.length - 1]]; q.c = p.slice(2); q.k = ch; ch += q.c.length; }
  }
  const n = +L[i + 1].split(':')[1], M = []; for (let k = 0; k < n; k++) M.push(Float64Array.from(L[i + 3 + k].trim().split(/\s+/), Number));
  return { J, n, M, id: Object.fromEntries(J.map((j, k) => [j.n, k])) };
}

/** world rotations and places (metres) of every joint in one frame */
function pose(b, k) {
  const m = b.M[k], W = [], P = [];
  for (const j of b.J) {
    const q = new THREE.Quaternion(), t = j.o.clone();
    j.c.forEach((c, i) => { const v = m[j.k + i]; if (c.endsWith('rotation')) q.multiply(new THREE.Quaternion().setFromAxisAngle(AXIS[c[0]], (v * Math.PI) / 180)); else t[c[0].toLowerCase()] = v; });
    if (j.p < 0) { W.push(q); P.push(t.multiplyScalar(0.01)); } else { P.push(t.multiplyScalar(0.01).applyQuaternion(W[j.p]).add(P[j.p])); W.push(W[j.p].clone().multiply(q)); }
  }
  return { W, P };
}

/** frames a..e as a loop. walk: facing the way it goes, forward speed removed. Otherwise facing the average way, standing still. */
export function clip(b, a, e, walk) {
  const F = []; for (let k = a; k <= e; k++) F.push(pose(b, k)); const n = F.length - 1, H0 = F[0].P[0].clone(), D = F[n].P[0].clone().sub(H0); let yaw;
  if (walk) yaw = Math.atan2(D.x, D.z); else { let s = 0, c = 0; for (const f of F) { const v = new THREE.Vector3(0, 0, 1).applyQuaternion(f.W[0]); s += v.x; c += v.z; } yaw = Math.atan2(s, c); }
  const R = new THREE.Quaternion().setFromAxisAngle(Y, -yaw), stride = walk ? Math.hypot(D.x, D.z) : 0; let mx = 0, mz = 0;
  F.forEach((f, i) => { f.W.forEach((q) => q.premultiply(R)); f.P.forEach((p) => { p.x -= H0.x; p.z -= H0.z; p.applyQuaternion(R); p.z -= (stride * i) / n; }); });
  const eq = F[0].W.map((q, j) => q.clone().multiply(F[n].W[j].clone().invert())), ep = F[0].P.map((p, j) => p.clone().sub(F[n].P[j]));
  // a stand is closed with a blend near its end, a stride evenly
  F.forEach((f, i) => { const u = walk ? i / n : Math.max(0, (i / n - 0.7) / 0.3), w = walk ? u : u * u * (3 - 2 * u); f.W.forEach((q, j) => q.premultiply(I.clone().slerp(eq[j].w < 0 ? new THREE.Quaternion(-eq[j].x, -eq[j].y, -eq[j].z, -eq[j].w) : eq[j], w))); f.P.forEach((p, j) => p.addScaledVector(ep[j], w)); mx += f.P[0].x; mz += f.P[0].z; });
  mx /= n + 1; mz /= n + 1; F.forEach((f) => f.P.forEach((p) => { p.x -= mx; p.z -= mz; }));
  const at = (u) => { const x = Math.min(n - 1e-6, Math.max(0, u * n)), i = Math.floor(x), w = x - i, A = F[i], B = F[i + 1]; return { W: A.W.map((q, j) => q.clone().slerp(B.W[j], w)), P: A.P.map((p, j) => p.clone().lerp(B.P[j], w)) }; };
  // the performer looked at the floor and played the part broadly: lean turns the average forward tilt of the back and head into the one asked for, the movement around it stays
  const lean = (want) => { for (const [n, deg] of Object.entries(want)) { const j = b.id[n], v = new THREE.Vector3(); let m = 0; for (const f of F) { v.set(0, 1, 0).applyQuaternion(f.W[j]); m += Math.atan2(v.z, v.y) / F.length; } const q = new THREE.Quaternion().setFromAxisAngle(AXIS.X, (deg * Math.PI) / 180 - m); for (const f of F) f.W[j].premultiply(q); } };
  return { lean, at, stride, dur: (e - a) / 60, leg: Math.hypot(...b.J[b.id.LeftKnee].o) / 100 + Math.hypot(...b.J[b.id.LeftAnkle].o) / 100, id: b.id };
}
