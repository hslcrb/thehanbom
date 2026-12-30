"""Build the south-facing Hanbom school emblem as an editable Blender mesh."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import subprocess

import bpy

ROOT = Path(__file__).resolve().parents[1]
COLOURS = {'HanbomInk': 'a62052', 'HanbomIvory': 'fdfcf8', 'HanbomEdge': '7e163a'}


def enamel(name):
    # SVG fills are sRGB. Blender and the glTF base colour factor are linear.
    def linear(byte):
        c = byte / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    mat.diffuse_color = [linear(c) for c in bytes.fromhex(COLOURS[name])] + [1]
    shader.inputs['Base Color'].default_value = mat.diffuse_color
    shader.inputs['Roughness'].default_value = .48
    return mat


def build():
    svg = ROOT / 'public/hanbomgo.svg'
    # Use the host Python for SVG and polygon operations, keeping Blender's
    # bundled Python independent of compiled Shapely and Earcut packages.
    with TemporaryDirectory() as work:
        path = Path(work) / 'sign.json'
        subprocess.run(['python3', ROOT / 'tools/hanbom_sign.py', svg, path], check=True)
        surfaces = json.loads(path.read_text(encoding='utf8'))

    vertices, faces, slots = {}, [], []
    for index, name in enumerate(COLOURS):
        for triangle in surfaces[name]:
            # The shared sign is Y-up, already at the finished wall height.
            faces.append(tuple(vertices.setdefault((x, -z, y), len(vertices))
                               for x, y, z in triangle))
            slots.append(index)
    mesh = bpy.data.meshes.new('Hanbom school emblem')
    mesh.from_pydata(list(vertices), [], faces)
    for name in COLOURS:
        mesh.materials.append(enamel(name))
    mesh.polygons.foreach_set('material_index', slots)
    if mesh.validate(verbose=True):
        raise ValueError('Unexpected repairs in the school emblem')
    sign = bpy.data.objects.new('Sign', mesh)
    bpy.context.collection.objects.link(sign)
    # Keep the supplied source inside the editable .blend as well as the ZIP.
    source = bpy.data.texts.new(svg.name)
    source.write(svg.read_text(encoding='utf8'))
    source.use_fake_user = True
