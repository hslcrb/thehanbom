"""Add the road to the standalone Hanbom render, after web GLB export."""
import json
from pathlib import Path
import shutil
import subprocess

import bpy


def build():
    scene = bpy.context.scene
    helper = Path(__file__).with_suffix('.mjs')
    node = shutil.which('node')
    if 'Hanbom markings' in scene.objects:
        return
    if not node or not helper.is_file() or not (helper.parent.parent / 'crossings.js').is_file():
        print('Standalone road skipped: source checkout and Node required')
        return
    try:
        parts = json.loads(subprocess.check_output([node, str(helper)], cwd=helper.parent.parent,
                                                   stderr=subprocess.PIPE, timeout=25))
    except subprocess.CalledProcessError as error:
        if b'ERR_MODULE_NOT_FOUND' not in error.stderr:
            raise RuntimeError(error.stderr.decode(errors='replace')) from error
        print('Standalone road skipped: missing JavaScript dependencies')
        return

    def link(name, points, faces):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(points, [], faces)
        scene.collection.objects.link(bpy.data.objects.new(name, mesh))
        return mesh

    # Keep one material per finish. Signal lights represent the simulation at 0 s.
    finishes = {}

    def finish(r, g, b, lit=0):
        key = (r, g, b, lit)
        if key not in finishes:
            mat = bpy.data.materials.new('Street finish')
            mat.use_nodes = True
            surface = mat.node_tree.nodes['Principled BSDF']
            surface.inputs['Base Color'].default_value = mat.diffuse_color = (r, g, b, 1)
            surface.inputs['Roughness'].default_value = .73
            if lit:
                rgb = [(1, .018, .004), (1, .42, .006), (.005, .95, .38)][lit-1]
                surface.inputs['Emission Color'].default_value = (*rgb, 1)
                surface.inputs['Emission Strength'].default_value = 2
            finishes[key] = mat
        return finishes[key]

    for part in parts:
        faces = part['faces']
        mesh = link(part['name'], part['xyz'], [f[:3] for f in faces])
        slots = {}
        for poly, face in zip(mesh.polygons, faces):
            key = tuple(face[3:])
            if key not in slots:
                slots[key] = len(mesh.materials)
                mesh.materials.append(finish(*key))
            poly.material_index = slots[key]

    # Main 11 m asphalt ribbon, two 6 m cross streets and gate apron. Use the
    # packed campus asphalt with metre-based UVs, offset under the decals.
    points, faces, materials = [], [], []
    asphalt = bpy.data.materials['Road']
    white, yellow = finish(.73, .74, .67), finish(.88, .55, .034)

    def road(a):
        return 73.02 - (a+5.71)*(.0528 if a < -5.71 else .04466)

    def strip(x0, x1, low, high, height=0, mat=asphalt):
        i = len(points)
        for a, b in ((x0, high), (x1, high), (x1, low), (x0, low)):
            points.append((a, -b(a), height))
        faces.append((i, i+1, i+2, i+3))
        materials.append(mat)

    for x, y in [(-83, -5.71), (-5.71, 126)]:
        strip(x, y, lambda a: road(a)-5.53, lambda a: road(a)+5.53)
    # Fill the wider opening between the lowered pavement slabs.
    strip(-9, -5.71, lambda a: road(a)+5.53, lambda a: 82.5)
    strip(-5.71, -2, lambda a: road(a)+5.53, lambda a: 82.5)
    strip(-8.71, -2.71, lambda a: 82.5, lambda a: 121)
    strip(99.44, 105.44, lambda a: 33, lambda a: road(a)-5.53)
    strip(99.44, 105.44, lambda a: road(a)+5.53, lambda a: 121)
    strip(49, 62, lambda a: 62.9, lambda a: road(a)-5.53)
    for offset, spans in [
        (0, [(-83, -17.8), (7.25, 84.8), (106, 126)]),
        (-5.11, [(-83, -5.71), (-5.71, 48.6), (61.8, 99.2), (105.65, 126)]),
        (5.11, [(-83, -8.8), (-2.6, 99.2), (105.65, 126)])]:
        for x, y in spans:
            strip(x, y, lambda a: road(a)+offset-.09, lambda a: road(a)+offset+.09,
                  .005, white if offset else yellow)
    mesh = link('Hanbom asphalt', points, faces)
    for mat in (asphalt, white, yellow):
        mesh.materials.append(mat)
    for poly, mat in zip(mesh.polygons, materials):
        poly.material_index = mesh.materials.find(mat.name)
    uv = mesh.uv_layers.new()
    uv.data.foreach_set('uv', [v/5.1 for loop in mesh.loops for v in points[loop.vertex_index][:2]])
