// Gives streamed buildings their third dimension while a tile is decoded: gutters' downpipes, sills, door canopies and steps, balconies,
// awnings, dormers, chimney pots, aerials, plant rooms and solar racks. Decoration only: none of it enters the collision mesh.
// Kinds: 0 wall · 1 pitched roof · 2 flat roof · 4 painted trim · 5 chimney · 6 metal with louvres · 7 solar panel · 8 cloth.
import { fronts,identity } from './shopfronts';
export interface Raw { n: number; pos: Int16Array; nrm: Int8Array; col: Uint8Array; uv: Uint16Array; idx: Uint32Array }
type V3 = [number, number, number];
// around the puzzles nothing may hang over a route: x, z, radius
export const KEEP = [[276, 38, 75], [117, 110, 85], [173, 95, 60], [86, 211, 80], [-421, -9, 150], [423, 510, 85], [-1852, -206, 140], [-3767, 924, 140], [-1143, -816, 130], [-217, 2067, 100], [456, -82, 95], [494, -405, 40], [877, -695, 90], [612, 778, 80]];
/** the same window grid as the facade shader: see `lay` in facade.ts */
export function lay(st: number, r: number, g: number, b: number, seed: number, W: number, H: number, fl: number) {
  let fh = 2.85, bay = 3, ww = 1.7, wh = 1.45, sill = 0.85; const front = !!(fl & 1), shop = !!(fl & 16);
  if (st === 0) { fh = 3.45; bay = 1.95; ww = 1.05; wh = 1.95; sill = 0.72; } else if (st === 1) { fh = 2.95; bay = 2.65; ww = 1.75; } else if (st === 2) { bay = 3.1; ww = 2.2; wh = 1.5; sill = 0.8; } else if (st === 3) { fh = 2.75; ww = 2.35; wh = 1.4; sill = 0.82; }
  else if (st === 4) { bay = 2.7; ww = 1.5; wh = 1.5; sill = 0.8; } else if (st === 5) { fh = 3.05; bay = 2.35; ww = 1.2; wh = 2.25; sill = 0.28; } else if (st === 7) { fh = 3.35; bay = r < 0.5 ? 1.8 : 3.6; ww = bay - 0.42; wh = 2.15; sill = 0.62; } else return null;
  ww *= 0.92 + 0.16 * g; let nf = Math.max(1, Math.floor(H / fh + 0.35)); if (H < 2.1 || W < 1.5 || fl & 2) nf = 0; if(shop&&nf) nf=Math.min(nf,Math.max(1,Math.floor(H/2.63))); const fH = nf ? H / nf : 3; let nb = Math.max(1, Math.floor(W / bay + 0.25)); if (W > 3.6 && W < 6.6 && nb < 2) nb = 2; const bw = W / nb; ww = Math.min(ww, bw - 0.36);
  const per = W < 7.5 ? nb : st <= 3 ? 3 : 4, di = seed % 2 < 0.5 ? 0 : per - 1; void b;
  return { nf, fH, nb, bw, ww, wh, sill, front, shop, door: (ci: number) => front && !shop && st < 7 && nb > 1 && ci % per === di };
}
export function addDetail(R: Raw, tx: number, tz: number, mobile = false): Raw & { ni: number; nb: number; spill: Float32Array; spots: Float32Array } {
  /** every lit shop front, for the light on the pavement (spill.ts) */ const spill: number[] = []; /** room beside a front wall, clear of its doors (doorstep.ts) */ const spots: number[] = [];
  const { n, pos, nrm, col, uv, idx } = R; const ni = idx.length;
  // growable output for the extra quads
  let cap = 4096, m = 0, fine = false; const fin: boolean[] = []; let P = new Int16Array(cap * 16), N = new Int8Array(cap * 16), C = new Uint8Array(cap * 16), U = new Uint16Array(cap * 16);
  const grow = () => { cap *= 2; const f = <T extends Int16Array | Int8Array | Uint8Array | Uint16Array>(a: T, b: T) => { b.set(a as any); return b; }; P = f(P, new Int16Array(cap * 16)); N = f(N, new Int8Array(cap * 16)); C = f(C, new Uint8Array(cap * 16)); U = f(U, new Uint16Array(cap * 16)); };
  const quad = (a: V3, b: V3, c: V3, d: V3, nn: V3, kind: number, st: number, seed: number, W: number, H: number, cc: number[], fl = 0) => {
    if (mobile && fine) return;
    if (m + 1 >= cap) grow(); let o = m * 16; const pv = [a, b, c, d]; const x1 = c[0] - a[0], y1 = c[1] - a[1], z1 = c[2] - a[2], x2 = d[0] - b[0], y2 = d[1] - b[1], z2 = d[2] - b[2]; const flip = (y1 * z2 - z1 * y2) * nn[0] + (z1 * x2 - x1 * z2) * nn[1] + (x1 * y2 - y1 * x2) * nn[2] < 0;
    for (let q = 0; q < 4; q++, o += 4) { const i = flip ? (4 - q) & 3 : q, p = pv[i]; P[o] = Math.round(p[0] * 100); P[o + 1] = Math.round(p[1] * 100); P[o + 2] = Math.round(p[2] * 100); P[o + 3] = kind | (st << 8); N[o] = Math.round(nn[0] * 127); N[o + 1] = Math.round(nn[1] * 127); N[o + 2] = Math.round(nn[2] * 127); N[o + 3] = seed; U[o] = i === 1 || i === 2 ? Math.round(W * 100) : 0; U[o + 1] = Math.round(((i > 1 ? H : 0) + 3) * 100); U[o + 2] = Math.round(W * 100); U[o + 3] = Math.round(H * 100); C[o] = cc[0]; C[o + 1] = cc[1]; C[o + 2] = cc[2]; C[o + 3] = fl; } fin.push(fine); m++; };
  type F = { o: V3; u: V3; n: V3 }; const at = (f: F, a: number, v: number, e: number): V3 => [f.o[0] + f.u[0] * a + f.n[0] * e, f.o[1] + v, f.o[2] + f.u[2] * a + f.n[2] * e]; const neg = (v: V3): V3 => [-v[0], -v[1], -v[2]];
  /** box in the frame of a wall; faces: 1 front 2 top 4 underside 8 left 16 right 32 back */
  const box = (f: F, u0: number, u1: number, v0: number, v1: number, e0: number, e1: number, kind: number, st: number, seed: number, c: number[], faces = 31, fl = 0) => {
    if (faces & 1) quad(at(f, u0, v0, e1), at(f, u1, v0, e1), at(f, u1, v1, e1), at(f, u0, v1, e1), f.n, kind, st, seed, u1 - u0, v1 - v0, c, fl); if (faces & 2) quad(at(f, u0, v1, e1), at(f, u1, v1, e1), at(f, u1, v1, e0), at(f, u0, v1, e0), [0, 1, 0], kind, st, seed, u1 - u0, e1 - e0, c, fl);
    if (faces & 4) quad(at(f, u0, v0, e0), at(f, u1, v0, e0), at(f, u1, v0, e1), at(f, u0, v0, e1), [0, -1, 0], kind, st, seed, u1 - u0, e1 - e0, c, fl); if (faces & 8) quad(at(f, u0, v0, e0), at(f, u0, v0, e1), at(f, u0, v1, e1), at(f, u0, v1, e0), neg(f.u), kind, st, seed, e1 - e0, v1 - v0, c, fl);
    if (faces & 16) quad(at(f, u1, v0, e1), at(f, u1, v0, e0), at(f, u1, v1, e0), at(f, u1, v1, e1), f.u, kind, st, seed, e1 - e0, v1 - v0, c, fl); if (faces & 32) quad(at(f, u1, v0, e0), at(f, u0, v0, e0), at(f, u0, v1, e0), at(f, u1, v1, e0), neg(f.n), kind, st, seed, u1 - u0, v1 - v0, c, fl);
  };
  // Unmapped plaza walls used to receive a random shop. Keep only the real retail
  // frontages, retaining continuous display windows around the department store.
  for(let i=0;i<n;i++)if(!(pos[4*i+3]&255)){
    if ((pos[4*i+3]>>8)!==9) col[4*i+3]&=~16;
  }
  // the long display windows of the department stores have no sign of their own, but light the pavement as well
  { const had=new Set<string>(); for(let i=0;i<n;){ let j=i+1,lo=i,hi=i; const same=(q:number)=>q<n&&nrm[4*q]===nrm[4*i]&&nrm[4*q+2]===nrm[4*i+2]&&uv[4*q+2]===uv[4*i+2]&&pos[4*q+3]===pos[4*i+3]; while(same(j)){ if(uv[4*j]<uv[4*lo])lo=j; if(uv[4*j]>uv[4*hi])hi=j; j++; }
    if(!(pos[4*i+3]&255)&&col[4*i+3]&16){ const w=(uv[4*hi]-uv[4*lo])*.01; if(w>1.5){ const ux=(pos[4*hi]-pos[4*lo])*.01/w,uz=(pos[4*hi+2]-pos[4*lo+2])*.01/w,u=uv[4*lo]*.01,W=uv[4*i+2]*.01,x=pos[4*lo]*.01-ux*u+tx,z=pos[4*lo+2]*.01-uz*u+tz,k=Math.round(x)+'_'+Math.round(z)+'_'+Math.round(W);
      if(!had.has(k)){ had.add(k); spill.push(x,z,x+ux*W,z+uz*W,-uz,ux,.9,.8,.62,(pos[4*i+3]>>12)&15,nrm[4*i+3],3.4); } } } i=j; } }
  const tile=((tx+4096)/256-.5)+'_'+((tz+3072)/256-.5);
  for (const [start,end,center,half,height,label,type] of fronts[tile]??[]){
    if(end>n || (pos[4*start+3]&255)!==0)continue;
    const {rgb,display,hash,theatre}=identity(label,type);
    let lo=start,hi=start;
    for(let i=start;i<end;i++){
      if(uv[4*i]<uv[4*lo])lo=i;
      if(uv[4*i]>uv[4*hi])hi=i;
      col[4*i+3]|=16;
      pos[4*i+3]=(pos[4*i+3]&4095)|(display<<12);
    }
    const du=(uv[4*hi]-uv[4*lo])*.01;
    if(du<2.6)continue;
    const ux=(pos[4*hi]-pos[4*lo])*.01/du,uz=(pos[4*hi+2]-pos[4*lo+2])*.01/du;
    const u=uv[4*lo]*.01;
    const f:F={u:[ux,0,uz],n:[-uz,0,ux],o:[pos[4*lo]*.01-ux*u,(pos[4*lo+1]-uv[4*lo+1])*.01+3,pos[4*lo+2]*.01-uz*u]};
    spill.push(f.o[0]+tx,f.o[2]+tz,f.o[0]+ux*uv[4*start+2]*.01+tx,f.o[2]+uz*uv[4*start+2]*.01+tz,f.n[0],f.n[2],rgb[0]/255,rgb[1]/255,rgb[2]/255,display,nrm[4*start+3],height);
    const left=center-half,right=center+half,top=height-.035,bottom=height-.68;
    const trim=[30,33,34],brass=[178,149,91];
    fine=false;
    box(f,left,right,bottom,top,.005,.185,4,0,0,rgb,30);
    box(f,left,right,bottom,top,.01,.185,9,label>>7,label&127,rgb,1);
    // Glazing bars, threshold and two brushed metal door pulls. Stay out of the collision mesh.
    fine=true;
    for(const x of [left+.04,right-.04])box(f,x-.04,x+.04,0,bottom,.01,.11,4,0,0,trim);
    box(f,left,right,.015,.095,0,.14,4,0,0,trim);
    const opening=Math.min(1.03,half-.16),lintel=Math.min(2.59,bottom-.04);
    // Door leaves with a visible meeting rail and contrasting kickplates.
    for(const d of [-1,1]){
      const jamb=center+d*opening;
      box(f,jamb-.043,jamb+.043,.035,lintel,.02,.165,4,0,0,trim);
      const x=center+d*.088;
      box(f,x-.018,x+.018,.79,1.43,.04,.12,4,0,0,hash%2?brass:[178,181,185]);
    }
    box(f,center-opening,center+opening,lintel-.08,lintel,.01,.183,4,0,0,trim);
    box(f,center-.026,center+.026,.07,lintel,.01,.118,4,0,0,trim);
    box(f,center-opening,center+opening,.095,.173,.01,.128,4,0,0,[80,82,83]);
    box(f,center-.114,center+.114,lintel-.088,lintel-.032,.178,.232,4,0,0,[19,22,25]);
    for(const d of [-1,1]){
      const x=center+d*.09;
      box(f,x-.022,x+.022,.799,1.43,.152,.19,4,0,0,hash%2?brass:[198,201,204]);
      for(const y of [.82,1.39])box(f,x-.021,x+.021,y,y+.03,.02,.153,4,0,0,trim);
    }
    if(theatre){
      // Poster cases and marquee lamps along the cinema foyer.
      box(f,left,right,bottom-.15,bottom-.01,.01,.84,4,0,0,trim,31);
      box(f,left,right,bottom-.129,bottom-.035,.835,.855,10,2,0,rgb,1);
      const n=Math.max(0,Math.floor((half-opening-.15)/1.12));
      for(const d of [-1,1])for(let j=0;j<n;j++){
        const cx=center+d*(opening+.13+(half-opening-.16)*(j+.5)/n);
        const top=Math.min(bottom-.22,2.38);
        box(f,cx-.514,cx+.514,.15,top,.01,.176,4,0,0,trim,31);
        box(f,cx-.475,cx+.475,.37,top-.052,.17,.19,10,j%2,(hash+j+(d===1?2:0))%127,rgb,1);
      }
    }else if(display===6&&half>2&&bottom>2.76){
      // A sloping fabric awning, scalloped valance and folding supports.
      const y=bottom-.43;
      quad(at(f,left,y,.93),at(f,right,y,.93),at(f,right,bottom,.04),at(f,left,bottom,.04),[f.n[0]*.44,.898,f.n[2]*.44],8,0,hash%127,right-left,1,rgb);
      box(f,left,right,y-.14,y,.89,.93,8,0,hash%127,rgb);
      for(const u of [left+.11,right-.11])box(f,u-.021,u+.021,y-.03,y+.016,0,.91,4,0,0,trim);
    }
    // A projecting double-sided blade helps identify a shop while walking along its street.
    if(half>1.8 && height>3.1 && hash%3!==0){
      const x=left+.22,y=height-.16;
      box(f,x-.025,x+.025,y+.06,y+.12,.01,1.02,4,0,0,trim);
      box(f,x-.048,x+.048,y-.45,y+.06,.16,.99,4,0,0,rgb,7);
      box(f,x-.048,x+.048,y-.45,y+.06,.16,.99,9,label>>7,label&127,rgb,24);
    }
    fine=false;
  }
  // walls and roofs were written polygon by polygon: gather the pieces of one plane again
  interface Pl { k: number; st: number; s: number; W: number; H: number; f: F; vv: V3; t: number[]; a: number; b: number; fl: number; c: number[]; ch: number }
  const pls: Pl[] = []; const gid = new Int32Array(n).fill(-1); let cur: Pl | null = null; const chim: number[] = [];
  for (let i = 0; i < n; i++) { const k = pos[i * 4 + 3] & 255; if (k === 5) { chim.push(i); cur = null; continue; } if (k > 2) continue; const st = (pos[i * 4 + 3] >> 8) & 15, s = nrm[i * 4 + 3], W = uv[i * 4 + 2], H = uv[i * 4 + 3], a = nrm[i * 4], b = nrm[i * 4 + 2];
    const g: Pl | null = cur; if (!(g && g.k === k && g.W === W && g.H === H && g.s === s && g.st === st && Math.abs(g.a - a) < 2 && Math.abs(g.b - b) < 2 && (k === 0 || gid[i - 1] >= 0))) { cur = { k, st, s, W, H, f: null as any, vv: [0, 1, 0], t: [], a, b, fl: col[i * 4 + 3], c: [col[i * 4], col[i * 4 + 1], col[i * 4 + 2]], ch: 0 }; pls.push(cur); } gid[i] = pls.length - 1; cur!.fl |= col[i * 4 + 3] & 1; }
  for (let i = 0; i < ni; i += 3) { const a = idx[i], g = gid[a]; if (g < 0 || (pls[g].k === 0 && col[a * 4 + 3] & 2)) continue; pls[g].t.push(a, idx[i + 1], idx[i + 2]); }
  const X = (i: number, q: number) => pos[i * 4 + q] * 0.01, UU = (i: number) => uv[i * 4] * 0.01, VV = (i: number) => uv[i * 4 + 1] * 0.01 - 3;
  const inside = (p: Pl, u: number, v: number) => { const t = p.t; for (let i = 0; i < t.length; i += 3) { const ax = UU(t[i]), ay = VV(t[i]), bx = UU(t[i + 1]), by = VV(t[i + 1]), cx = UU(t[i + 2]), cy = VV(t[i + 2]); const d0 = (bx - ax) * (v - ay) - (by - ay) * (u - ax), d1 = (cx - bx) * (v - by) - (cy - by) * (u - bx), d2 = (ax - cx) * (v - cy) - (ay - cy) * (u - cx); if ((d0 >= -1e-3 && d1 >= -1e-3 && d2 >= -1e-3) || (d0 <= 1e-3 && d1 <= 1e-3 && d2 <= 1e-3)) return true; } return false; };
  /** real height of a piece at (u, v), and the lowest and highest corner of a rectangle on it: a "flat" roof may still lean or bulge */
  const yAt = (p: Pl, u: number, v: number) => { const t = p.t; for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i], t[i + 1], t[i + 2]], ax = UU(a), ay = VV(a), bx = UU(b), by = VV(b), cx = UU(c), cy = VV(c), den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-6) continue; const k = ((by - cy) * (u - cx) + (cx - bx) * (v - cy)) / den, l = ((cy - ay) * (u - cx) + (ax - cx) * (v - cy)) / den, m = 1 - k - l; if (k < -1e-3 || l < -1e-3 || m < -1e-3) continue; return k * X(a, 1) + l * X(b, 1) + m * X(c, 1); } return NaN; };
  const seat = (p: Pl, u0: number, u1: number, v0: number, v1: number) => { const y = [yAt(p, u0, v0), yAt(p, u1, v0), yAt(p, u0, v1), yAt(p, u1, v1)]; return [Math.min(...y), Math.max(...y)]; };
  const rectIn = (p: Pl, u0: number, u1: number, v0: number, v1: number) => inside(p, u0, v0) && inside(p, u1, v0) && inside(p, u0, v1) && inside(p, u1, v1);
  let sd = 1; const rnd = () => { sd = (Math.imul(sd, 1664525) + 1013904223) | 0; return ((sd >>> 8) & 0xffff) / 65536; };
  const free = (x: number, z: number) => { for (const [a, b, r] of KEEP) if ((x - a) ** 2 + (z - b) ** 2 < r * r) return false; return true; };
  for (const p of pls) { const t = p.t; if (!t.length) continue; const W = p.W * 0.01, H = p.H * 0.01;
    if (p.k === 0) {
      // frame of the wall from its two most distant vertices: the packed normal is too coarse
      if (W < 1.4 || H < 2.1 || p.st === 8 || p.st > 7) continue; let lo = t[0], hi = t[0]; for (const i of t) { if (uv[i * 4] < uv[lo * 4]) lo = i; if (uv[i * 4] > uv[hi * 4]) hi = i; } const du = UU(hi) - UU(lo); if (du < 0.8) continue; const ux = (X(hi, 0) - X(lo, 0)) / du, uz = (X(hi, 2) - X(lo, 2)) / du; const f: F = { u: [ux, 0, uz], n: [-uz, 0, ux], o: [X(lo, 0) - ux * UU(lo), X(lo, 1) - VV(lo), X(lo, 2) - uz * UU(lo)] }; if (f.n[0] * p.a + f.n[2] * p.b < 0) continue;
      const cx = f.o[0] + ux * W * 0.5 + tx, cz = f.o[2] + uz * W * 0.5 + tz; sd = (Math.round(cx * 4) * 73856093) ^ (Math.round(cz * 4) * 19349663) ^ p.s; rnd(); const ok = free(cx, cz); const st = p.st, L = lay(st, p.c[0] / 255, p.c[1] / 255, p.c[2] / 255, p.s, W, H, p.fl & ~2); if (!L || !L.nf) continue; const s = p.s, front = L.front;
      fine = true; if (front && st <= 4 && W > 4 && ok) for (const u of W > 16 ? [0.16, W - 0.16] : [0.16]) if (inside(p, u + 0.1, 0.6) && inside(p, u + 0.1, H - 0.3)) { const c = st < 2 ? [120, 124, 126] : [150, 152, 152], a = 0.042; const q = (e: number, d: number): [number, number] => [u + e, d]; const S = [q(-a, 0.015), q(-a * 0.55, 0.085), q(a * 0.55, 0.085), q(a, 0.015)]; for (let i = 0; i < 3; i++) { const A = S[i], B = S[i + 1], nl = i - 1; const nn: V3 = [f.u[0] * nl * 0.8 + f.n[0] * 0.6, 0, f.u[2] * nl * 0.8 + f.n[2] * 0.6]; quad(at(f, A[0], 0, A[1]), at(f, B[0], 0, B[1]), at(f, B[0], H - 0.12, B[1]), at(f, A[0], H - 0.12, A[1]), nn, 4, st, s, 0.08, H, c); } for (let v = 1.1; v < H - 0.5; v += 1.9) box(f, u - 0.06, u + 0.06, v, v + 0.035, 0, 0.095, 4, st, s, c, 27); }
      const balc = ok && st >= 2 && st <= 5 && L.nf >= 3 && W >= 6 && rnd() < (front ? 0.5 : 0.62), every = L.nb > 5 ? 2 : 1;
      // sills of the storeys a pedestrian looks at
      if (front && st <= 4) for (let cj = 0; cj < Math.min(2, L.nf); cj++) for (let ci = 0; ci < L.nb; ci++) { if ((cj === 0 && (L.shop || L.door(ci))) || (balc && cj && ci % every === 0)) continue; const u = (ci + 0.5) * L.bw, v = cj * L.fH + L.sill; if (!inside(p, u - L.ww / 2, v) || !inside(p, u + L.ww / 2, v + 0.4)) continue; box(f, u - L.ww / 2 - 0.05, u + L.ww / 2 + 0.05, v - 0.065, v, -0.02, 0.055, 4, st, s, st === 1 || st === 2 ? [96, 90, 86] : st >= 3 ? [150, 146, 140] : [178, 174, 164], 7); }
      if (front && !L.shop && st < 7) for (let ci = 0; ci < L.nb; ci++) if (L.door(ci)) { const u = (ci + 0.5) * L.bw; if (!inside(p, u - 0.5, 0.4) || !inside(p, u + 0.5, 2.5)) continue; box(f, u - 0.62, u + 0.62, -0.25, 0.05, -0.02, 0.34, 4, st, s, [142, 140, 134], 27); const r = rnd(); if (ok && st >= 1 && r < 0.6) { const v = Math.min(2.62, L.fH - 0.18) + 0.07; box(f, u - 0.75, u + 0.75, v, v + (st === 1 ? 0.13 : 0.09), 0, st === 1 ? 0.62 : 0.8, 4, st, s, st === 1 ? [186, 182, 172] : r < 0.3 ? [214, 212, 206] : [62, 66, 70]); } }
      if (front && !L.shop && st < 7 && ok) for (let ci = 0; ci < L.nb; ci++) if (!L.door(ci) && inside(p, (ci + 0.5) * L.bw, 0.5)) { const q = at(f, (ci + 0.5) * L.bw, 0, 0.5); spots.push(q[0] + tx, q[2] + tz, Math.atan2(f.n[0], f.n[2]), s / 127, L.bw); }
      fine = false; // flats get balconies: a slab, a railing on three sides
      if (balc && (!mobile || front)) { const w = Math.min(L.bw * (rnd() < 0.5 ? 1 : 0.94), 4.2), dp = 1.15 + rnd() * 0.35, gl = rnd(), cc = gl < 0.35 ? [70, 76, 80] : gl < 0.6 ? [206, 206, 200] : gl < 0.8 ? [150, 160, 164] : [96, 112, 132];
        for (let cj = 1; cj < (mobile ? Math.min(L.nf, 4) : L.nf); cj++) for (let ci = 0; ci < L.nb; ci += every) { const u = (ci + 0.5) * L.bw, v = cj * L.fH; const a = u - w / 2 + 0.04, b = u + w / 2 - 0.04; if (!rectIn(p, Math.max(a, 0.02), Math.min(b, W - 0.02), v, v + 1.2)) continue; box(f, a, b, v - 0.2, v - 0.02, -0.02, dp, 4, st, s, [168, 166, 160]);
          const rk = gl < 0.35 ? 9 : 4; // open bars are cut out by the shader, the rest is panel
          for (const [x0, x1, e0, e1, nn, back] of [[a, b, dp - 0.03, dp - 0.03, f.n, 0], [b, a, dp - 0.06, dp - 0.06, neg(f.n), 1], [a, a, 0, dp - 0.03, neg(f.u), 0], [a + 0.02, a + 0.02, dp - 0.03, 0, f.u, 1], [b, b, dp - 0.03, 0, f.u, 0], [b - 0.02, b - 0.02, 0, dp - 0.03, neg(f.u), 1]] as [number, number, number, number, V3, number][]) quad(at(f, x0, v + 0.02, e0), at(f, x1, v + 0.02, e1), at(f, x1, v + 1.02, e1), at(f, x0, v + 1.02, e0), nn, rk === 9 ? 7 : 4, rk === 9 ? 2 : st, s, Math.hypot(x1 - x0, e1 - e0), 1, cc, back);
          box(f, a - 0.02, b + 0.02, v + 1.02, v + 1.07, dp - 0.09, dp + 0.01, 4, st, s, [60, 64, 68], 31);
          { // what people keep out there: a trough of plants on the rail, a chair and a small table, a crate, a folded screen
            const q = Math.sin(cx * 12.9 + cj * 78.2 + ci * 37.7 + cz * 4.1) * 43758.5, r = q - Math.floor(q), r2 = (r * 17.3) % 1, m0 = a + 0.25 + r2 * Math.max(0.1, w - 1.7), fl = v - 0.02; fine = true;
            if (r < 0.34) { box(f, m0, m0 + 0.8, v + 0.80, v + 0.98, dp, dp + 0.17, 4, st, s, r2 < 0.5 ? [150, 84, 58] : [70, 74, 76], 31); for (let i = 0; i < 6; i++) { const e = m0 + 0.06 + i * 0.125, t = 0.10 + ((r2 * 31 * (i + 3)) % 1) * 0.14; box(f, e, e + 0.10, v + 0.96, v + 0.98 + t, dp + 0.03, dp + 0.14, 4, st, s, i % 3 === 1 ? [196, 70, 92] : [74 + i * 5, 112, 52], 27); } }
            if (r > 0.22 && r < 0.62) { const c = r2 < 0.4 ? [66, 70, 74] : r2 < 0.7 ? [168, 128, 84] : [212, 208, 198]; box(f, m0, m0 + 0.44, fl + 0.40, fl + 0.44, dp - 0.72, dp - 0.28, 4, st, s, c, 31); box(f, m0, m0 + 0.44, fl + 0.44, fl + 0.86, dp - 0.76, dp - 0.72, 4, st, s, c, 31); for (const e of [0.02, 0.39]) for (const d of [0.7, 0.32]) box(f, m0 + e, m0 + e + 0.03, fl, fl + 0.4, dp - d - 0.03, dp - d, 4, st, s, [50, 53, 56], 25); box(f, m0 + 0.55, m0 + 0.95, fl + 0.58, fl + 0.61, dp - 0.7, dp - 0.3, 4, st, s, c, 31); box(f, m0 + 0.73, m0 + 0.77, fl, fl + 0.58, dp - 0.52, dp - 0.48, 4, st, s, [50, 53, 56], 25); }
            if (r > 0.55 && r < 0.78) { box(f, b - 0.55, b - 0.1, fl, fl + 0.34, 0.06, 0.42, 4, st, s, r2 < 0.5 ? [44, 96, 120] : [150, 116, 74], 27); if (r2 > 0.4) box(f, b - 0.5, b - 0.15, fl + 0.34, fl + 0.62, 0.08, 0.38, 4, st, s, [178, 172, 160], 27); }
            fine = false; } } p.ch |= 32; }
      // awnings and hanging signs over shops
      if (ok && L.shop && L.nf >= 1) for (let k = 0; k * 3 < L.nb; k++) { const u0 = k * 3 * L.bw + 0.06, u1 = Math.min(k * 3 + 3, L.nb) * L.bw - 0.06, r = rnd(); if (!rectIn(p, u0, u1, 0.6, L.fH - 0.1)) continue; const c = [[150, 40, 36], [30, 74, 62], [38, 52, 92], [206, 196, 172], [58, 58, 60], [176, 120, 44]][Math.floor(rnd() * 6)];
        if (r < 0.34 && u1 - u0 > 2) { const v = L.fH - 0.70, d = 1.05, h = 0.42; const A = at(f, u0, v, 0.03), B = at(f, u1, v, 0.03), D = at(f, u1, v - h, d), E = at(f, u0, v - h, d); if (v - h - 0.22 > 2.05) { const ny = d / Math.hypot(d, h), nh = h / Math.hypot(d, h); quad(E, D, B, A, [f.n[0] * nh, ny, f.n[2] * nh], 8, 0, s, u1 - u0, 1.1, c); quad(A, B, D, E, [-f.n[0] * nh, -ny, -f.n[2] * nh], 8, 0, s, u1 - u0, 1.1, c); const E2 = at(f, u0, v - h - 0.2, d), D2 = at(f, u1, v - h - 0.2, d); quad(E2, D2, D, E, f.n, 8, 1, s, u1 - u0, 0.2, c); quad(D2, E2, E, D, neg(f.n), 8, 1, s, u1 - u0, 0.2, c); } }
        else if (r < 0.62 && L.fH > 2.9) { const u = u0 + 0.25, v = Math.min(H - 0.8, L.fH + 0.15); if (v > 2.6 && H > v + 0.7) { box(f, u, u + 0.09, v, v + 0.6, 0.16, 0.76, 4, st, s, c, 31); box(f, u + 0.03, u + 0.06, v + 0.5, v + 0.54, 0, 0.16, 4, st, s, [40, 42, 44], 14); } } }
    } else if (mobile) continue;
    else if (p.k === 1) { // pitched roofs
      if (W < 3.4 || H < 3.2 || !free(X(t[0], 0) + tx, X(t[0], 2) + tz)) continue; const [i, j, k] = t; let e1: V3 = [X(j, 0) - X(i, 0), X(j, 1) - X(i, 1), X(j, 2) - X(i, 2)], e2: V3 = [X(k, 0) - X(i, 0), X(k, 1) - X(i, 1), X(k, 2) - X(i, 2)]; let nn: V3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l0 = Math.hypot(...nn) || 1; nn = [nn[0] / l0, nn[1] / l0, nn[2] / l0]; if (nn[1] < 0) nn = neg(nn); const l = Math.hypot(nn[0], nn[2]); if (l < 0.42 || l > 0.88) continue;
      const u: V3 = [nn[2] / l, 0, -nn[0] / l], vv: V3 = [nn[1] * u[2] - nn[2] * u[1], nn[2] * u[0] - nn[0] * u[2], nn[0] * u[1] - nn[1] * u[0]]; const O: V3 = [0, 1, 2].map((q) => X(i, q) - u[q] * UU(i) - vv[q] * VV(i)) as V3; const S = (a: number, b: number, h = 0, e = 0): V3 => [O[0] + u[0] * a + vv[0] * b + nn[0] * e, O[1] + vv[1] * b + h + nn[1] * e, O[2] + u[2] * a + vv[2] * b + nn[2] * e]; const F0: V3 = [nn[0] / l, 0, nn[2] / l];
      sd = (Math.round((O[0] + tx) * 4) * 73856093) ^ (Math.round((O[2] + tz) * 4) * 19349663); rnd(); const houses = Math.max(1, Math.min(12, Math.round(W / 6))), hw = W / houses; let solar = false;
      if (W > 4 && nn[2] > 0.12 && rnd() < 0.42) { p.ch |= 64; solar = true; }
      for (let q = 0; q < houses; q++) { const c0 = (q + 0.5) * hw, r = rnd(), big = rnd(); if (solar && q < 2) continue; const w = Math.min(hw - 1.1, big < 0.45 ? 1.7 : big < 0.8 ? 2.6 : 3.4), hD = 1.32, v0 = 0.75 + (H > 5.4 ? 0.35 : 0), v1 = v0 + hD / l;
        if (r < 0.40 && w > 1.2 && v1 < H - 0.3 && rectIn(p, c0 - w / 2 - 0.1, c0 + w / 2 + 0.1, v0 - 0.15, v1 + 0.2)) { const a = c0 - w / 2, b = c0 + w / 2, ck = rnd() < 0.5 ? [206, 204, 196] : [92, 96, 100]; quad(S(a, v0), S(b, v0), S(b, v0, hD), S(a, v0, hD), F0, 0, 14, p.s, w, hD, [p.c[0], p.c[1], Math.floor(rnd() * 255)], 1); quad(S(a, v1), S(a, v0), S(a, v0, hD), S(a, v1), neg(u), 4, 0, p.s, 1, hD, ck); quad(S(b, v0), S(b, v1), S(b, v1), S(b, v0, hD), u, 4, 0, p.s, 1, hD, ck);
          const g = 0.14, th = 0.16; const T0 = S(a - g, v0, hD + 0.02), T1 = S(b + g, v0, hD + 0.02), o = (z: V3, e: number, h: number): V3 => [z[0] + F0[0] * e, z[1] + h, z[2] + F0[2] * e], B0 = S(a - g, v1, 0.02), B1 = S(b + g, v1, 0.02); quad(o(T0, g, 0), o(T1, g, 0), o(T1, g, th), o(T0, g, th), F0, 4, 0, p.s, w, th, [220, 218, 210]); quad(o(T0, g, th), o(T1, g, th), o(B1, 0, th), o(B0, 0, th), [0, 1, 0], 4, 0, p.s, w, 1, [96, 98, 98]); quad(B0, B1, o(T1, g, 0), o(T0, g, 0), [0, -1, 0], 4, 0, p.s, w, 1, [200, 198, 190]); quad(B0, o(T0, g, 0), o(T0, g, th), o(B0, 0, th), neg(u), 4, 0, p.s, 1, th, [220, 218, 210]); quad(o(T1, g, 0), B1, o(B1, 0, th), o(T1, g, th), u, 4, 0, p.s, 1, th, [220, 218, 210]); }
        else if (r < 0.72 && H > 3.4) { const w2 = 0.78, h2 = 1.18, a = c0 - w2 / 2 + (big - 0.5) * (hw - 2), b0 = H * 0.5 - 0.4; if (rectIn(p, a - 0.1, a + w2 + 0.1, b0 - 0.1, b0 + h2 + 0.1)) { quad(S(a, b0, 0, 0.09), S(a + w2, b0, 0, 0.09), S(a + w2, b0 + h2, 0, 0.09), S(a, b0 + h2, 0, 0.09), nn, 7, 1, p.s, w2, h2, [60, 62, 64]); quad(S(a, b0), S(a + w2, b0), S(a + w2, b0, 0, 0.09), S(a, b0, 0, 0.09), neg(vv), 4, 0, p.s, w2, 0.1, [60, 62, 64]); quad(S(a, b0 + h2), S(a, b0), S(a, b0, 0, 0.09), S(a, b0 + h2, 0, 0.09), neg(u), 4, 0, p.s, h2, 0.1, [60, 62, 64]); quad(S(a + w2, b0), S(a + w2, b0 + h2), S(a + w2, b0 + h2, 0, 0.09), S(a + w2, b0, 0, 0.09), u, 4, 0, p.s, h2, 0.1, [60, 62, 64]); } } }
    } else if (W > 6 && H > 5) { // flat roofs: U = +x, V = -z
      const i = t[0], O: V3 = [X(i, 0) - UU(i), X(i, 1), X(i, 2) + VV(i)]; if (!free(O[0] + W / 2 + tx, O[2] - H / 2 + tz)) continue; sd = (Math.round((O[0] + tx) * 4) * 73856093) ^ (Math.round((O[2] + tz) * 4) * 19349663); rnd(); const f: F = { o: O, u: [1, 0, 0], n: [0, 0, 1] }; const A = W * H, k = A > 1500 ? 9 : A > 500 ? 6 : A > 160 ? 3 : 1; const taken: number[][] = [];
      const clash = (a: number, b: number, c: number, d: number) => taken.some((q) => a < q[1] + 0.5 && b > q[0] - 0.5 && c < q[3] + 0.5 && d > q[2] - 0.5);
      for (let q = 0; q < k; q++) { const r = rnd(), w = r < 0.25 ? 2.6 : r < 0.7 ? 1.5 : 0.55, d = r < 0.25 ? 1.7 : r < 0.7 ? 0.95 : 0.55, h = r < 0.25 ? 1.35 : r < 0.7 ? 1.05 : 0.7; const a = 1.6 + rnd() * (W - w - 3.2), v = 1.6 + rnd() * (H - d - 3.2); if (!(a > 1) || !(v > 1) || !rectIn(p, a - 0.9, a + w + 0.9, v - 0.9, v + d + 0.9) || clash(a, a + w, v, v + d)) continue; const [lo, hi] = seat(p, a, a + w, v, v + d).map((y) => y - O[1]); if (!(hi - lo < 0.7)) continue; taken.push([a, a + w, v, v + d]); box(f, a, a + w, hi + 0.12, hi + 0.12 + h, -v - d, -v, 6, 0, p.s, r < 0.5 ? [176, 180, 180] : [128, 134, 138], 63); box(f, a + 0.1, a + w - 0.1, lo - 0.02, hi + 0.12, -v - d + 0.1, -v - 0.1, 4, 0, p.s, [50, 52, 54], 57); }
      if (A > 90 && rnd() < 0.42) { const len = Math.min(W - 4, 24); let rows = 0; for (let v = 2; v < H - 2.4 && rows < 14; v += 1.75) { const a = (W - len) / 2, b = a + len; if (!rectIn(p, a - 0.5, b + 0.5, v - 0.4, v + 1.5) || clash(a, b, v, v + 1.1)) continue; const [lo, hi] = seat(p, a, b, v, v + 1.06).map((y) => y - O[1]); if (!(hi - lo < 0.3)) continue; rows++; const z = -v; quad(at(f, a, hi + 0.14, z), at(f, b, hi + 0.14, z), at(f, b, hi + 0.4, z - 1.05), at(f, a, hi + 0.4, z - 1.05), [0, 0.97, 0.24], 7, 0, p.s, len, 1.08, [20, 24, 40]); quad(at(f, b, lo, z - 1.06), at(f, a, lo, z - 1.06), at(f, a, hi + 0.4, z - 1.06), at(f, b, hi + 0.4, z - 1.06), [0, 0, -1], 4, 0, p.s, len, 0.4, [120, 124, 126]); } }
    } }
  // pots and aerials on the chimneys: four side quads belong to one stack
  fine = true;
  for (let q = 0; q + 15 < chim.length; q += 16) { let x = 0, z = 0, y = -1e9; for (let i = 0; i < 16; i++) { const v = chim[q + i]; x += X(v, 0) / 16; z += X(v, 2) / 16; y = Math.max(y, X(v, 1)); } if (!free(x + tx, z + tz)) continue; const a = chim[q], b = chim[q + 1]; const dx = X(b, 0) - X(a, 0), dz = X(b, 2) - X(a, 2), l = Math.hypot(dx, dz) || 1; const f: F = { o: [x, y, z], u: [dx / l, 0, dz / l], n: [-dz / l, 0, dx / l] }; sd = Math.round((x + tx) * 50) ^ (Math.round((z + tz) * 50) << 9); rnd(); const s = nrm[a * 4 + 3]; box(f, -0.49, 0.49, -0.13, 0.02, -0.37, 0.37, 4, 0, s, [150, 146, 138], 29); for (const e of rnd() < 0.7 ? [-0.2, 0.2] : [0]) box(f, e - 0.1, e + 0.1, 0.02, 0.36, -0.1, 0.1, 4, 0, s, rnd() < 0.6 ? [156, 92, 66] : [84, 86, 88], 59); if (rnd() < 0.2) { const h = 1.9 + rnd(); box(f, 0.4, 0.43, 0, h, 0.3, 0.33, 4, 0, s, [120, 122, 124], 57); for (let e = 0; e < 5; e++) box(f, 0.41 - 0.34 + e * 0.03, 0.42 + 0.34 - e * 0.03, h - 0.12 - e * 0.11, h - 0.1 - e * 0.11, 0.3, 0.325, 4, 0, s, [120, 122, 124], 35); } }
  const nn = n + m * 4; const oP = new Int16Array(nn * 4), oN = new Int8Array(nn * 4), oC = new Uint8Array(nn * 4), oU = new Uint16Array(nn * 4), oI = new Uint32Array(ni + m * 6); oP.set(pos); oP.set(P.subarray(0, m * 16), n * 4); oN.set(nrm); oN.set(N.subarray(0, m * 16), n * 4); oC.set(col); oC.set(C.subarray(0, m * 16), n * 4); oU.set(uv); oU.set(U.subarray(0, m * 16), n * 4); oI.set(idx); for (let i = 0; i < n; i++) if (gid[i] >= 0 && pls[gid[i]].ch) oC[i * 4 + 3] |= pls[gid[i]].ch;
  // large pieces first, then the small ones that only a pedestrian next to them can see
  let o = ni, nb = 0; for (const f of [false, true]) { for (let q = 0; q < m; q++) { if (fin[q] !== f) continue; const v = n + q * 4; oI[o++] = v; oI[o++] = v + 1; oI[o++] = v + 2; oI[o++] = v; oI[o++] = v + 2; oI[o++] = v + 3; } if (!f) nb = o; }
  return { spill: new Float32Array(spill), spots: new Float32Array(spots), n: nn, pos: oP, nrm: oN, col: oC, uv: oU, idx: oI, ni, nb };
}
