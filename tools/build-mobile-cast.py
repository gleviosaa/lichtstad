"""Regenerate the mobile cast from the original rigged meshes and textures (Python + Pillow)."""
import json
from pathlib import Path
import struct
from PIL import Image

root = Path(__file__).resolve().parents[1] / 'public' / 'people'
target = root / 'mobile'
target.mkdir(exist_ok=True)
for path in sorted([*root.glob('*.webp'), *(root / 'v2').glob('*.webp')]):
    crew = path.parent == root
    with Image.open(path) as im:
        im.thumbnail((256,512) if crew else (512,512) if path.stem == 'nel' else (384,384), Image.Resampling.LANCZOS)
        im.save(target / (('crew-' if crew else '') + path.name), quality=88, method=5, exact=True)

for path in sorted((root / 'v2').glob('*.bin')):
    if path.stem in ('anims', 'dog', 'nel'):
        continue
    b = path.read_bytes()
    base = 4 + struct.unpack_from('<I', b)[0]
    meta = json.loads(b[4:base])
    attrs = meta['attrs']
    ix = next(a for a in attrs if a['name'] == 'index')
    assert ix['type'] == 'Uint16Array'
    high, mid, far = meta['lod']
    # Preserve the three distance slots and all skinning/morph attributes.
    # The two nearest slots use the artist's middle mesh.
    old = struct.unpack_from('<%dH' % (mid + far), b, base + ix['off'] + high * 2)
    vertices = list(dict.fromkeys(old))
    remap = {v: i for i,v in enumerate(vertices)}
    indices = [remap[v] for v in old]
    indices = indices[:mid] + indices
    meta['lod'] = [mid, mid, far]
    data = bytearray()
    for attr in attrs:
        offset = base + attr['off']
        attr['off'] = len(data)
        if attr == ix:
            data.extend(struct.pack('<%dH' % len(indices), *indices))
            attr['len'] = len(indices)
        else:
            width = attr['size'] * {'Uint16Array':2, 'Int16Array':2, 'Int8Array':1, 'Uint8Array':1}[attr['type']]
            for v in vertices:
                start = offset + v * width
                data.extend(b[start:start+width])
            attr['len'] = len(vertices)*attr['size']
        data.extend(bytes(-len(data) % 4))
    header = json.dumps(meta, separators=(',',':')).encode()
    header += b' ' * (-len(header) % 4)
    (target / path.name).write_bytes(struct.pack('<I',len(header)) + header + data)
