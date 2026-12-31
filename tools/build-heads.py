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
        for im, size, file in ((atlas, 512, f'{name}.webp'), (bump, 256, f'{name}_n.webp')):
            sheet = Image.new(im.mode, (size, size * 2))
            sheet.paste(cut(im, S).resize((size, size * 13 // 8), Image.LANCZOS), (0, 0))
            sheet.paste(cut(im, L).resize((size // 2, size // 8), Image.LANCZOS), (0, size * 7 // 4))
            sheet.save(OUT / file, quality=86, method=6)
        uv = a['uv'] / 65535
        uv2 = uv.copy()
        q = part == SKIN
        uv2[q] = (uv[q] - S[:2]) / S[2:] * [1, 13 / 16]
        q = part == LASH
        uv2[q] = (uv[q] - L[:2]) / L[2:] * [0.5, 1 / 16] + [0, 7 / 8]
        inside = np.ones(len(P), bool)
        q = part == SKIN
        inside[q] = near[q] & (uv[q, 0] <= S[0] + S[2] + 1e-3)

        skinT = pick(m, a, 0, [SKIN])
        skinT = skinT[inside[skinT].all(1)]
        G = skull(P, skinT)

        def save(file, wants, extra):
            order, tris = [], []
            for lod in (0, 1):
                for want in wants:
                    T = pick(m, a, lod, want)
                    if not len(T) and lod:
                        T = pick(m, a, 0, want)
                    T = T[inside[T].all(1)]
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
