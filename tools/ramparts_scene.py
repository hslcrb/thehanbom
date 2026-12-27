"""Build tools/Ramparts.blend from the interactive Suwon wall meshes.
Run blender -b -t 6 -P tools/ramparts_scene.py from the full checkout.
Requires Node.js, npm dependencies, Blender 4.3 with NumPy and WebP support.
Pass -- --coarse for the alternate distant geometry. No GLB round trip.
"""
import json
from pathlib import Path
import subprocess
import sys
import tempfile

import bpy
from mathutils import Vector
import numpy as np

root = Path(__file__).resolve().parents[1]
scene_file = root/'tools'/'Ramparts.blend'


def survey():
    cmd = ['node', str(root/'tools'/'walls_export.mjs')]
    if '--coarse' in sys.argv:
        cmd.append('--coarse')
    with tempfile.TemporaryFile(dir='/tmp') as stream:
        subprocess.run(cmd, cwd=root, stdout=stream, check=True)
        stream.seek(0)
        return json.load(stream)


data = survey()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.length_unit = 'METERS'
scene['Web geometry'] = 'wallSections(height), detail='+str(data['detail'])
scene['Attribution'] = '© OpenStreetMap contributors, ODbL. See project docs for terrain and image credits.'


def collection(name):
    group = bpy.data.collections.new(name)
    scene.collection.children.link(group)
    return group


walls = collection('01 · 화성 성벽과 여장')
sentries = collection('02 · 포루 · 각루 · 공심돈 · 봉돈')
markers = collection('03 · 성문 배치 기준점')
ground = collection('04 · 지형 참고면')
lighting = collection('05 · 조명과 카메라')


def link(group, name, obj_data, location):
    obj = bpy.data.objects.new(name, obj_data)
    group.objects.link(obj)
    obj.location = location
    return obj


def material(label, photo=None, normal=None):
    # Three's vertex color and texture samples multiply in linear space.
    mat = bpy.data.materials.new(label)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value = .86
    shader.inputs['Specular IOR Level'].default_value = .18
    tint = nodes.new('ShaderNodeVertexColor')
    tint.layer_name = 'Tint'
    tint.location = (-770, 400)
    diffuse = tint.outputs['Color']

    def image(file, y, linear=False):
        tex = nodes.new('ShaderNodeTexImage')
        tex.location = (-790, y)
        im = bpy.data.images.load(str(root/'public'/file))
        if im.size[0] == 0 or im.size[1] == 0:
            raise RuntimeError('Cannot decode '+file)
        im.colorspace_settings.name = 'Non-Color' if linear else 'sRGB'
        im.pack()
        im.filepath = '//'+file
        tex.image = im
        tex.extension = 'REPEAT'
        return tex.outputs['Color']

    if photo:
        mul = nodes.new('ShaderNodeMixRGB')
        mul.location = (-330, 180)
        mul.blend_type = 'MULTIPLY'
        mul.inputs[0].default_value = 1.
        links.new(diffuse, mul.inputs[1])
        albedo = image(photo, 160)
        links.new(albedo, mul.inputs[2])
        diffuse = mul.outputs[0]
    links.new(diffuse, shader.inputs['Base Color'])
    if normal:
        bump = nodes.new('ShaderNodeNormalMap')
        bump.location = (-330, -220)
        bump.inputs['Strength'].default_value = 1.12
        links.new(image(normal, -230, True), bump.inputs['Color'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
    if photo:
        # Workbench displays the active image node. Keep normal maps out of preview.
        nodes.active = albedo.node
    return mat


# Index order is shared by rampart(), sentries() and materials() in rampart-mesh.js.
materials = [
    material('성돌', 'rampart.webp', 'rampart-n.webp'),
    material('여장 전돌', 'battlement.webp', 'battlement-n.webp'),
    material('안쪽 비탈 풀', 'grass_path_2.jpg'),
    material('목재 · 기와 · 깃발'),
    material('성곽길', 'tread.webp'),
]


def section(part):
    positions, triangles, tints, texcoords, ids, slots = [], [], [], [], [], []
    origin = np.array([part['x'], -part['z'], part['y']])
    offset = 0
    for i, surface in enumerate(part['surfaces']):
        if not surface:
            continue
        indices = np.array(surface['index'], dtype=np.int32)
        points = np.array(surface['position']).reshape(-1, 3)
        # Web +Z south, +Y up becomes Blender -Y south, +Z up. Preserve winding.
        xyz = points[:, [0, 2, 1]]
        xyz[:, 1] *= -1
        positions.append(xyz-origin)
        triangles.append(indices.reshape(-1, 3)+offset)
        texcoords.append(np.array(surface['uv'], dtype='f').reshape(-1, 2)[indices])
        tints.append(np.array(surface['color'], dtype='f').reshape(-1, 3))
        ids.append(np.full(len(indices)//3, len(slots), dtype=np.int32))
        slots.append(materials[i])
        offset += len(points)

    mesh = bpy.data.meshes.new(part['name'])
    mesh.from_pydata(np.vstack(positions).tolist(), [], np.vstack(triangles).tolist())
    for mat in slots:
        mesh.materials.append(mat)
    mesh.polygons.foreach_set('material_index', np.concatenate(ids))
    # Independent corners on neighboring quads keep the masonry edges sharp.
    mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), dtype=bool))
    mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.vstack(texcoords).ravel())
    color = mesh.color_attributes.new(name='Tint', type='FLOAT_COLOR', domain='POINT')
    rgba = np.ones((offset, 4), dtype='f')
    rgba[:, :3] = np.vstack(tints)
    color.data.foreach_set('color', rgba.ravel())
    mesh.update()
    link(sentries if part['post'] else walls, part['name'], mesh, origin)
    return len(mesh.polygons)


total = sum(section(part) for part in data['sections'])
print('Wall export:', len(walls.objects), 'sections,', len(sentries.objects), 'posts,', total, 'triangles')


def relief(field):
    # A separate neutral underlay masks the buried footings. It can be hidden
    # without touching any extracted geometry, and adds no proxy buildings.
    m, n, step = field['columns'], field['rows'], field['step']
    pts = [(i % m * step, -(i//m)*step, h) for i, h in enumerate(field['elevations'])]
    faces = [(i, i+m, i+m+1, i+1) for i in range((n-1)*m) if i % m != m-1]
    mesh = bpy.data.meshes.new('Terrain')
    mesh.from_pydata(pts, [], faces)
    mesh.polygons.foreach_set('use_smooth', np.ones(len(faces), dtype=bool))
    mat = bpy.data.materials.new('지형 모형')
    mat.diffuse_color = (.43, .404, .342, 1)
    mat.roughness = 1.
    mesh.materials.append(mat)
    link(ground, '지형 참고면 · 20 m 격자', mesh, (field['x'], -field['z'], 0))


relief(data['terrain'])
for anchor in data['anchors']:
    marker = link(markers, anchor['name'], None, (anchor['x'], -anchor['z'], anchor['y']))
    marker.empty_display_type = 'ARROWS'
    marker.empty_display_size = 12
    marker.show_name = True
    marker.show_in_front = True
    marker.rotation_euler.z = anchor['angle']
    marker['Source scene'] = anchor['file']+'.blend'

scene.world = bpy.data.worlds.new('수원 · 낮')
scene.world.use_nodes = True
background = scene.world.node_tree.nodes['Background']
background.inputs['Color'].default_value = (.58, .723, .91, 1)
background.inputs['Strength'].default_value = .57
center = Vector((4144, 2475, 76))
sun = link(lighting, '오전 햇빛', bpy.data.lights.new('햇빛', 'SUN'), center+Vector((900, 550, 590)))
sun.rotation_euler = (center-sun.location).to_track_quat('-Z', 'Y').to_euler()
sun.data.energy = 4.12
sun.data.angle = .035
sun.data.color = (1., .874, .729)


def camera(name, eye, target, lens=35, ortho=None):
    cam = link(lighting, name, bpy.data.cameras.new(name), eye)
    cam.rotation_euler = (Vector(target)-cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.clip_start = .1
    cam.data.clip_end = 12000
    cam.data.lens = lens
    if ortho:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = ortho
    return cam


for view in data['views']:
    camera(*view)
for point in data['sections']:
    if point['name'] in ('봉돈', '동북공심돈'):
        loc = Vector((point['x'], -point['z'], point['y']+6.5))
        camera(point['name']+' 조망', loc+Vector((41, 18, 14)), loc, 33)
camera('수원화성 평면 · 북쪽 위', center+Vector((0, 0, 2100)), center, ortho=2520)
scene.camera = camera('수원화성 전경', center+Vector((260, -1550, 1830)), center, ortho=2090)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 20
scene.cycles.use_denoising = False
scene.render.resolution_x = 1800
scene.render.resolution_y = 1280
scene.render.resolution_percentage = 100
scene.view_settings.view_transform = 'AgX'
scene.cursor.location = center
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            view = area.spaces.active
            view.clip_end = 12000
            view.region_3d.view_distance = 1700
            view.region_3d.view_location = center
            view.region_3d.view_perspective = 'CAMERA'
            view.overlay.show_floor = False
            view.shading.color_type = 'TEXTURE'

note = bpy.data.texts.new('처음 읽기')
note.write("""수원화성의 성벽 · 수비 시설
원점은 수원 월드 기준이며 단위는 m입니다. +X가 동쪽, +Y가 북쪽, +Z가 위쪽입니다.
카메라를 바꾸면 북포루길, 연무대길, 성 밖, 봉돈, 동북공심돈을 볼 수 있습니다.
성문 건물은 별도 장면입니다. 03 모음의 기준점을 선택하면 위치, 회전, 파일 이름을 볼 수 있습니다.
04 모음은 지표 아래에 묻힌 기초를 가리기 위한 단색 지형입니다. 시가지와 도로는 생략했습니다.
성벽 위치에는 공개 지도를 사용했습니다. 높이와 장식은 근사 모델입니다.
원본 저장소에서 blender -b -t 6 -P tools/ramparts_scene.py 로 다시 만들 수 있습니다.

© OpenStreetMap contributors (ODbL 1.0) https://www.openstreetmap.org/copyright
Poly Haven grass_path_2 (CC0) https://polyhaven.com/a/grass_path_2
Mapzen Terrain Tiles https://github.com/tilezen/joerd/blob/master/docs/attribution.md
Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
""")
bpy.ops.wm.save_as_mainfile(filepath=str(scene_file), compress=True)
print(scene_file.name, scene_file.stat().st_size, 'bytes')
