"""Faces and hair for the player: python3 tools/build-heads.py   (needs numpy and Pillow)

Takes the heads of the townspeople in public/people/v2 (MakeHuman, CC0) and moves them onto the neck of the lamplighter's skeleton.
Every face gets a file of its own, and so does every head of hair, so that any hair can go on any face: `skull` says how far the
head reaches from its middle in each direction, and src/game/head.ts bends the hair from one skull to the other.
"""
import json, struct
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC, OUT = ROOT / 'public/people/v2', ROOT / 'public/models/heads'
FACES = ['joris', 'sanne', 'kwame', 'mei', 'hans', 'amara', 'daan', 'fleur', 'omar', 'lotte', 'piet', 'priya', 'wei', 'ingrid', 'ruud']
TYPES = {'Float32Array': '<f4', 'Int8Array': 'i1', 'Uint8Array': 'u1', 'Uint32Array': '<u4', 'Int16Array': '<i2', 'Uint16Array': '<u2'}
TOP, FRONT = 1.802, 0.110           # crown of the head and front of the eyes on the lamplighter
BOX = (-0.35, 1.25, -0.35, 0.7)     # all positions are stored inside this cube
MID = np.array([0, 1.735, 0.012])   # the skull is measured from here
NA, NE = 48, 25                     # directions round and up
MOUTH = [(0.50, 0.17, 0.58, 0.24), (0.64, 0.32, 0.72, 0.42), (0.86, 0.42, 0.98, 0.50)]  # tongue, gums and the like in the picture
BASE, CROWN = 1.44, 1.81            # heights of the strip with neck and back of the head
SKIN, HAIR, EYE, GLASS, SCALP, LASH = 0, 3, 4, 7, 10, 15


def read(path):
    raw = path.read_bytes()
    n = struct.unpack('<I', raw[:4])[0]
    meta = json.loads(raw[4:4 + n])
    return meta, {a['name']: np.frombuffer(raw, TYPES[a['type']], a['len'], 4 + n + a['off']).reshape(-1, a['size']) for a in meta['attrs']}


def write(path, meta, arrays):
    attrs, blob = [], b''
    for name, a in arrays.items():
        blob += b'\0' * (-len(blob) % 4)
        kind = next(k for k, v in TYPES.items() if np.dtype(v) == a.dtype)
        attrs.append({'name': name, 'type': kind, 'size': 1 if a.ndim == 1 else a.shape[1], 'norm': name not in ('index', 'aSi'), 'off': len(blob), 'len': a.size})
        blob += a.tobytes()
    head = json.dumps({**meta, 'attrs': attrs}, separators=(',', ':')).encode()
    head += b' ' * (-(4 + len(head)) % 4)
    path.write_bytes(struct.pack('<I', len(head)) + head + blob)


def skull(P, T):
    """distance from MID to the skin in NA x NE directions"""
    a = np.arange(NA) / NA * 2 * np.pi
    e = (np.arange(NE) / (NE - 1) - 0.5) * np.pi
    A, E = np.meshgrid(a, e)
    D = np.stack([np.sin(A) * np.cos(E), np.sin(E), np.cos(A) * np.cos(E)], -1).reshape(-1, 3)
    o, e1, e2 = P[T[:, 0]] - MID, P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]
    out = np.zeros(len(D))
    for i, d in enumerate(D):
        h = np.cross(d, e2)
        det = np.einsum('ij,ij->i', e1, h)
        ok = np.abs(det) > 1e-12
        inv = np.where(ok, 1 / np.where(ok, det, 1), 0)
        u = -np.einsum('ij,ij->i', o, h) * inv
        q = np.cross(-o, e1)
        v = (q @ d) * inv
        t = np.einsum('ij,ij->i', e2, q) * inv
        hit = ok & (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001) & (t > 0.03) & (t < 0.25)
        out[i] = t[hit].max() if hit.any() else 0
    G = out.reshape(NE, NA)
    # the neck is open below: go on with the last ring that has skin
    for i in range(NE - 2, -1, -1):
        G[i] = np.where(G[i] > 0, G[i], G[i + 1])
    for _ in range(2):  # ears are not part of the skull
        G = (np.roll(G, 1, 1) + 2 * G + np.roll(G, -1, 1)) / 4
    return G


def pick(m, a, lod, want):
    """triangles of one level of detail that belong to the wanted parts"""
    o = sum(m['lod'][:lod])
    T = a['index'][o:o + m['lod'][lod], 0].astype(np.int64).reshape(-1, 3)
    return T[np.isin(a['normal'][T[:, 0], 3] & 31, want)]


def strip(P, uv, T, atlas, bump, plain):
    """neck and back of the head unrolled: direction across, height down. Taken from the picture where there is skin, filled in under the hair"""
    W, H = 512, 128
    src, out, seen = np.asarray(atlas.convert('RGB')).astype(float), np.zeros((H, W, 3)), np.zeros((H, W), bool)
    s = src.shape[0]
    X = (np.arctan2(P[:, 0], P[:, 2] - MID[2]) / (2 * np.pi) + 0.5) * W
    Y = (CROWN - P[:, 1]) / (CROWN - BASE) * H
    for t in T:
        x, y, q = X[t].copy(), Y[t], uv[t]
        if x.max() - x.min() > W / 2:
            x[x < W / 2] += W
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-6:
            continue
        gx, gy = np.meshgrid(np.arange(int(x.min()), int(x.max()) + 2), np.arange(max(0, int(y.min())), min(H, int(y.max()) + 2)))
        u = ((y[1] - y[2]) * (gx + 0.5 - x[2]) + (x[2] - x[1]) * (gy + 0.5 - y[2])) / d
        v = ((y[2] - y[0]) * (gx + 0.5 - x[2]) + (x[0] - x[2]) * (gy + 0.5 - y[2])) / d
        ok = (u > -0.15) & (v > -0.15) & (u + v < 1.15)
        c = np.stack([u, v, 1 - u - v], -1)[ok] @ q
        out[gy[ok], gx[ok] % W] = src[np.clip(c[:, 1] * s, 0, s - 1).astype(int), np.clip(c[:, 0] * s, 0, s - 1).astype(int)]
        seen[gy[ok], gx[ok] % W] = True
    # what no picture shows takes its colour from around it, and slowly turns into plain skin
    f, w = np.where(seen[..., None], out, 0), seen.astype(float)
    small = [(f, w)]
    fill, got = out.copy(), seen.copy()
    for _ in range(140):
        g, k = np.zeros_like(f), np.zeros_like(w)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)):
            a, b = np.roll(f, dx, 1), np.roll(w, dx, 1)
            if dy:
                a, b = np.roll(f, dy, 0), np.roll(w, dy, 0)
                e = 0 if dy > 0 else -1
                a[e], b[e] = 0, 0
            g += a
            k += b
        new = np.where(k[..., None] > 0, g / np.maximum(k, 1e-6)[..., None], 0)
        hit = (k > 0) & ~seen
        f[hit] = new[hit] * 0.985 + plain * 0.015
        w[hit] = 1
    f[w == 0] = plain
    f += np.random.default_rng(3).normal(0, 1.6, (H, W, 1)) * ~seen[..., None]
    return Image.fromarray(np.clip(f, 0, 255).astype('u1'))


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name in FACES:
        m, a = read(SRC / f'{name}.bin')
        box, pos = m['box'], a['position'][:, :3] / 65535
        P = pos * box[3] + np.array(box[:3])
        part = a['normal'][:, 3] & 31
        near = (np.abs(P[:, 0]) < 0.17) & (P[:, 1] > m['neck'][1] - 0.10)
        used = np.zeros(len(P), bool)
        used[a['index'][:m['lod'][0], 0]] = True
        top = P[used & (part == SKIN) & near][:, 1].max()
        eye = m['eyes'][0]
        shift = np.array([0, TOP - top, FRONT - (eye[2] + eye[3] * 0.98)])
        P = P + shift
        names = [j['name'] for j in m['joints']]
        bone = np.full(len(names), 2)
        bone[names.index('head')], bone[names.index('neck')] = 0, 1
        w = a['skinWeight'][:, :3] / 255
        w = np.concatenate([w, np.clip(1 - w.sum(1, keepdims=True), 0, 1)], 1)
        W = np.zeros((len(P), 4))
        for k in range(4):
            np.add.at(W, (np.arange(len(P)), bone[a['skinIndex'][:, k]]), w[:, k])
        W = np.round(W * 255).astype(np.uint8)
        W[:, 0] += (255 - W.sum(1)).astype(np.uint8)

        # the picture: the face, and the lashes below it
        atlas, bump = Image.open(SRC / f'{name}.webp').convert('RGBA'), Image.open(SRC / f'{name}_n.webp').convert('RGB')
        S, L = m['slot']['face'], m['slot']['lash']
        cut = lambda im, s: im.crop([round(v * im.width) for v in (s[0], s[1], s[0] + s[2], s[1] + s[3])])
        sheets = {}
        for im, size, file in ((atlas, 512, f'{name}.webp'), (bump, 256, f'{name}_n.webp')):
            sheet = Image.new(im.mode, (size, size * 2))
            sheet.paste(cut(im, S).resize((size, size * 13 // 8), Image.LANCZOS), (0, 0))
            sheet.paste(cut(im, L).resize((size // 2, size // 8), Image.LANCZOS), (0, size * 15 // 8))
            sheets[file] = sheet
        uv = a['uv'] / 65535
        uv2 = uv.copy()
        q = part == SKIN
        uv2[q] = (uv[q] - S[:2]) / S[2:] * [1, 13 / 16]
        q = part == LASH
        uv2[q] = (uv[q] - L[:2]) / L[2:] * [0.5, 1 / 16] + [0, 15 / 16]
        inside = np.ones(len(P), bool)
        q = part == SKIN
        face = (uv[:, 0] <= S[0] + S[2] + 1e-3) & (uv[:, 1] <= S[1] + S[3] + 1e-3) & ~((np.abs(P[:, 0]) < 0.05) & (P[:, 2] < -0.03))
        mouth = np.zeros(len(P), bool)
        for x0, y0, x1, y1 in MOUTH:
            mouth |= (P[:, 2] > 0) & (uv[:, 0] > x0) & (uv[:, 0] < x1) & (uv[:, 1] > y0) & (uv[:, 1] < y1)
        inside[q] = (near & (face | (~mouth & (P[:, 1] > 1.455) & (np.hypot(P[:, 0], (P[:, 2] + 0.012) * 1.08) < 0.066 + 0.5 * np.clip(P[:, 1] - 1.545, 0, 1)))))[q]
        # the head is closed under the hair: the cap that carries the hair, a little lower, is skin as well
        cap = np.unique(np.concatenate([pick(m, a, lod, [SCALP]).reshape(-1) for lod in (0, 1)]))
        n0 = len(P)
        N = a['normal'][:, :3] / np.maximum(1, np.linalg.norm(a['normal'][:, :3].astype(float), axis=1, keepdims=True))
        P = np.concatenate([P, P[cap] - N[cap] * 0.0034])
        moved = np.zeros(n0, int)
        moved[cap] = np.arange(len(cap)) + n0
        a = {k: np.concatenate([v, v[cap]]) if k != 'index' else v for k, v in a.items()}
        a['normal'] = a['normal'].copy()
        a['normal'][n0:, 3] = SKIN
        W, uv, uv2 = np.concatenate([W, W[cap]]), np.concatenate([uv, uv[cap]]), np.concatenate([uv2, uv2[cap]])
        inside, face = np.concatenate([inside, np.ones(len(cap), bool)]), np.concatenate([face, np.zeros(len(cap), bool)])

        # behind it a plain neck that goes on down into any collar: clothes hid parts of the real one
        K, AX = 40, np.array([0, -0.008])
        T = pick(m, a, 0, [SKIN])
        T = T[inside[T].all(1) & (P[T, 1].min(1) < 1.61)]
        t = [(i / 7, j / 7) for i in range(8) for j in range(8 - i)]
        dots = np.concatenate([P[T[:, 0]] * (1 - u - v) + P[T[:, 1]] * u + P[T[:, 2]] * v for u, v in t])
        off = dots[:, [0, 2]] - AX
        far, way = np.hypot(off[:, 0], off[:, 1]), np.round(np.arctan2(off[:, 0], off[:, 1]) / (2 * np.pi) * K).astype(int) % K

        def girth(y):
            r = np.full(K, np.nan)
            for i in range(K):
                q = (way == i) & (np.abs(dots[:, 1] - y) < 0.005) & (far > 0.034) & (far < 0.064)
                if q.any():
                    r[i] = np.percentile(far[q], 20)
            ok = ~np.isnan(r)
            r = np.interp(np.arange(K), np.arange(-K, 2 * K)[np.tile(ok, 3)], np.tile(r[ok], 3)) if ok.sum() > 5 else np.full(K, 0.05)
            for _ in range(2):
                r = (np.roll(r, 1) + 2 * r + np.roll(r, -1)) / 4
            return r
        ang = np.arange(K) / K * 2 * np.pi
        r0, r1, r2 = girth(1.588), girth(1.572), girth(1.556)
        r0, r1 = np.minimum(r0, r2 + 0.006), np.minimum(r1, r2 + 0.004)
        wide = lambda rx, rz: rx * rz / np.hypot(rz * np.sin(ang), rx * np.cos(ang))
        R = [(1.588, r0 - .0030, 0), (1.572, r1 - .0016, 0), (1.556, r2 - .0006, 0), (1.535, r2 * .995, -.002), (1.51, r2 * .6 + wide(.052, .050) * .4, -.006), (1.48, r2 * .2 + wide(.060, .053) * .8, -.012), (1.435, wide(.085, .056), -.018)]
        ringP = np.array([[[np.sin(t) * r[i], y, np.cos(t) * r[i] + AX[1] + z] for i, t in enumerate(ang)] for y, r, z in R])
        du = np.roll(ringP, -1, 1) - np.roll(ringP, 1, 1)
        dv = np.gradient(ringP, axis=0)
        ringN = np.cross(dv, du)
        ringN /= np.linalg.norm(ringN, axis=-1, keepdims=True)
        assert (ringN[2, 0] @ [0, 0, 1]) > 0
        # shoulders begin to spread in the real one: keep it as slim as the plain one it runs into
        low = np.where((part == SKIN) & near & ~face[:n0] & (P[:n0, 1] < 1.605) & (P[:n0, 1] > 1.54))[0]
        o = P[low][:, [0, 2]] - AX
        d, h = np.hypot(o[:, 0], o[:, 1]), np.arctan2(o[:, 0], o[:, 1])
        ring = lambda r: np.interp(h, np.arange(-K, 2 * K) / K * 2 * np.pi, np.tile(r, 3))
        limit = ring(r2) + .0004 + np.clip(P[low, 1] - 1.565, 0, 1) * 0.5
        P[np.ix_(low, [0, 2])] = AX + o * np.minimum(1, limit / np.maximum(d, 1e-5))[:, None]
        # the real one ends where this one has its full width
        inside[:n0] &= (part != SKIN) | (P[:n0, 1] > 1.553)
        n1 = len(P)
        for j, (y, _, _) in enumerate(R):
            w4 = np.zeros((K, 4))
            w4[:, 0] = 1 - np.clip((1.60 - y) / .06, 0, 1)
            w4[:, 2] = np.clip((1.55 - y) / .10, 0, 1)
            w4[:, 1] = np.clip(1 - w4[:, 0] - w4[:, 2], 0, 1)
            w4 = np.round(w4 / w4.sum(1, keepdims=True) * 255)
            w4[:, 0] += 255 - w4.sum(1)
            P, W = np.concatenate([P, ringP[j]]), np.concatenate([W, w4.astype('u1')])
            a = {q: np.concatenate([v, np.zeros((K, v.shape[1]), v.dtype)]) if q != 'index' else v for q, v in a.items()}
            a['normal'][-K:, :3], a['skinWeight'][-K:, 3] = np.round(ringN[j] * 32767), 255
        k = len(R) * K
        uv, uv2, inside, face = np.concatenate([uv, np.zeros((k, 2))]), np.concatenate([uv2, np.zeros((k, 2))]), np.concatenate([inside, np.ones(k, bool)]), np.concatenate([face, np.zeros(k, bool)])
        tube = np.array([[n1 + j * K + i, n1 + (j + 1) * K + i, n1 + j * K + (i + 1) % K, n1 + j * K + (i + 1) % K, n1 + (j + 1) * K + i, n1 + (j + 1) * K + (i + 1) % K] for j in range(len(R) - 1) for i in range(K)]).reshape(-1, 3)

        def skin(lod):
            T = pick(m, a, lod, [SKIN])
            C = pick(m, a, lod, [SCALP])
            return np.concatenate([T[inside[T].all(1)], moved[C if len(C) else pick(m, a, 0, [SCALP])], tube])
        back = np.concatenate([skin(0), skin(1)])
        back = back[~face[back].all(1)]
        shown = back[(back < n0).all(1)]
        atlas3 = np.asarray(atlas.convert('RGB')).astype(float)
        plain = np.median(atlas3[int(.22 * 1024):int(.36 * 1024), int(.10 * 1024):int(.24 * 1024)].reshape(-1, 3), 0) if atlas.width == 1024 else np.median(np.asarray(cut(atlas, (0.10, 0.22, 0.24, 0.36)).convert('RGB')).reshape(-1, 3), 0)
        round_ = strip(P, uv, shown, atlas, bump, plain).resize((440, 128), Image.LANCZOS)
        sheets[f'{name}.webp'].paste(round_, (0, 832))
        sheets[f'{name}.webp'].paste(round_, (440, 832))        # it begins again, so that nothing ends in the nape
        flat = np.asarray(cut(bump, (0.10, 0.22, 0.24, 0.36))).reshape(-1, 3)
        sheets[f'{name}_n.webp'].paste(tuple(int(v) for v in np.median(flat, 0)), (0, 416, 256, 480))
        for file, sheet in sheets.items():
            sheet.save(OUT / file, quality=86, method=6)
        # these corners get a place in the strip; where it closes at the back of the head they are needed twice
        def unroll(T):
            nonlocal P, a, W, uv2, inside
            T = T.copy()
            b = np.where(~face[T].all(1))[0] if len(T) else []
            k = {}
            add, uvs = [], []
            for t in b:
                x = np.arctan2(P[T[t], 0], P[T[t], 2] - MID[2]) / (2 * np.pi) + 0.5
                if x.max() - x.min() > 0.5:
                    x = np.where(x < 0.5, x + 1, x)
                for c in range(3):
                    key = (T[t][c], round(float(x[c]), 4))
                    if key not in k:
                        k[key] = len(P) + len(add)
                        add.append(T[t][c])
                        uvs.append((min(1, x[c] * 440 / 512), (832 + np.clip((CROWN - P[T[t][c], 1]) / (CROWN - BASE), 0.01, 0.99) * 128) / 1024))
                    T[t][c] = k[key]
            add = np.array(add, int)
            P, W = np.concatenate([P, P[add]]), np.concatenate([W, W[add]])
            a = {q: np.concatenate([v, v[add]]) if q != 'index' else v for q, v in a.items()}
            uv2 = np.concatenate([uv2, np.array(uvs).reshape(-1, 2)])
            inside = np.concatenate([inside, inside[add]])
            return T
        skinT = skin(0)
        G = skull(P, skinT)

        ready = [unroll(skin(0)), unroll(skin(1))]

        def save(file, wants, extra):
            order, tris = [], []
            for lod in (0, 1):
                for want in wants:
                    T = pick(m, a, lod, want)
                    if not len(T) and lod:
                        T = pick(m, a, 0, want)
                    T = T[inside[T].all(1)]
                    if SKIN in want:
                        T = np.concatenate([ready[lod], pick(m, a, lod, [q for q in want if q != SKIN])])
                    order.append(len(T) * 3)
                    tris.append(T.reshape(-1))
            ix = np.concatenate(tris)
            keep, ix = np.unique(ix, return_inverse=True)
            assert len(keep) < 65536
            p = np.concatenate([(P[keep] - BOX[:3]) / BOX[3], a['skinWeight'][keep, 3:] / 255], 1)
            assert p.min() >= 0 and p.max() <= 1, (file, p.min(0), p.max(0))
            n = a['normal'][keep].copy()
            n[:, 3] &= 31 | 7 << 5 | 512
            write(OUT / file, {'box': BOX, 'groups': order, **extra}, {
                'position': np.round(p * 65535).astype('<u2'), 'normal': n.astype('<i2'), 'uv': np.round(np.clip(uv2[keep], 0, 1) * 65535).astype('<u2'),
                'aSi': np.tile(np.array([0, 1, 2, 0], 'u1'), (len(keep), 1)), 'aSw': W[keep], 'm1': a['m1'][keep], 'm2': a['m2'][keep], 'index': ix.reshape(-1).astype('<u2')})
            return (OUT / file).stat().st_size

        # the mean colour of this skin, so that another one can be asked for
        px = (np.asarray(cut(atlas, (0.10, 0.22, 0.24, 0.36)).convert('RGB')) / 255) ** 2.2
        mean = [round(float(v), 4) for v in np.median(px.reshape(-1, 3), 0)]
        table = [round(float(v), 4) for v in G.reshape(-1)]
        s1 = save(f'{name}.bin', [[SKIN, EYE, LASH], [GLASS]], {'skull': table, 'skin': mean, 'eye': m['eye'], 'at': [round(float(v), 4) for v in np.array(eye[:3]) + shift]})
        s2 = save(f'{name}-hair.bin', [[HAIR, SCALP]], {'skull': table})
        print(name, mean, 'eyes', np.round(np.array(eye[:3]) + shift, 3), 'wide', round(G[13, 12] + G[13, 36], 3), 'KB', s1 // 1024, s2 // 1024, (OUT / f'{name}.webp').stat().st_size // 1024)


main()
