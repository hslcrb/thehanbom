"""Restore the multiplier Blender 4.3 sometimes drops on textured glTF materials."""
import json
import struct
from pathlib import Path

import bpy


def preserve_tints(filename, tinted):
    path = Path(filename)
    raw = path.read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20 + size])
    for material in doc['materials']:
        pbr = material['pbrMetallicRoughness']
        name = material['name']
        if name in tinted and 'baseColorTexture' in pbr:
            pbr['baseColorFactor'] = list(bpy.data.materials[name].diffuse_color)
    block = json.dumps(doc, separators=(',', ':')).encode()
    block += b' ' * (-len(block) % 4)
    body = raw[20 + size:]
    header = struct.pack('<4sIII4s', b'glTF', 2, 20 + len(block) + len(body), len(block), b'JSON')
    path.write_bytes(header + block + body)
