"""Hanbom classroom front. Coordinates in metres, students face -X.

Use build() from the room assembly script. No camera, lights, or file operations
on the containing scene. Only the diffuse strips are named BoardLight.
"""

from math import cos, sin, pi, radians
from pathlib import Path
import subprocess

import bpy
from mathutils import Vector
import numpy as np


def _chalk():
    """Wiped chalkboard with overlapping felt passes. No baked lettering."""
    rng = np.random.default_rng(215)
    h, w = 412, 1024
    v, u = np.mgrid[0:h, 0:w].astype(float)
    dust = rng.normal(.0, 1.9, (h, w))
    for stride, strength in [(8, .66), (26, .95), (68, 1.3)]:
        gy, gx = np.mgrid[0:h:stride, 0:w:stride]
        values = rng.normal(0, strength, gy.shape)
        rows = [np.interp(u[0], gx[0], row) for row in values]
        dust += np.array([np.interp(v[:, 0], gy[:, 0], column) for column in zip(*rows)]).T
    for i in range(42):
        center = rng.uniform(0, w)
        height = rng.uniform(0, h)
        extent = rng.uniform(65, 220)
        along = (u - center) / extent
        across = v - height - rng.uniform(-18, 18) * along - rng.uniform(-25, 25) * along**2
        ridges = np.interp(across, np.arange(-24, 25), rng.uniform(.1, 1.1, 49))
        mask = np.clip((1 - abs(along)) * 9, 0, 1) * np.clip((22 - abs(across)) * .55, 0, 1)
        dust += rng.uniform(-2.3, 9.5) * mask * ridges
    # Powder accumulates along the tray. The upper extrusion shades the board.
    dust += np.maximum(0, 1 - v / 16) * rng.uniform(0, 21, (h, w))
    dust -= 16 * np.exp(-np.minimum(np.minimum(u, w-u), h-v) / 14)
    dust -= 6 * np.exp(-v / 4)
    return np.clip(np.array([33, 69, 61]) + dust[..., None], 0, 255)


def _digits():
    # A 4:1 image rather than fixed geometry. The runtime can replace both
    # maps with its local-time display without touching the clock housing.
    rgb = np.full((64, 256, 3), (16, 13, 13), dtype=np.uint8)
    segments = [(0,-26),(18,-13),(18,13),(0,26),(-18,13),(-18,-13),(0,0)]
    for cx,lit in zip([28,84,172,228], ['bc','bcfg','abcdg','abcdef']):
        for name,(x,y) in zip('abcdefg',segments):
            w,h = (16,2) if x==0 else (2,11)
            color = (255,73,38) if name in lit else (42,22,19)
            rgb[32+y-h:32+y+h+1,cx+x-w:cx+x+w+1] = color
    for y in (18,44):
        rgb[y:y+6,125:131] = (255,73,38)
    return rgb[::-1]


def _woven():
    y,x = np.indices((256,256))
    tone = np.random.default_rng(172).normal(0,2.4,y.shape) + (x%2+y%2-1)*3
    return np.array([159,191,151]) + tone[...,None]


def _laminate():
    # The broad lectern top catches a ceiling panel reflection in the photo.
    # Preserve a fine horizontal grain and a soft shadow beside the clipboard.
    v,u = np.indices((256,448))
    rng = np.random.default_rng(276)
    grain = rng.normal(.0,1.95,u.shape) + rng.normal(.0,1.27,(256,1))
    edge = np.minimum.reduce((v,255-v,u,447-u))
    grain += np.exp(-edge/1.3)*12
    # UV on the table increases toward +Y (door) and -X (blackboard).
    dx,dy = np.maximum(abs(u-224)-67,0),np.maximum(abs(v-148)-47,0)
    grain -= 41*np.exp(-np.hypot(dx,dy)/3.1)
    pen = np.hypot(np.clip(v-166,-28,28)-(v-166),u-137-.09*(v-166))
    grain -= 27*np.exp(-pen*.34)
    return np.array([177,177,169]) + grain[...,None]


def _prints():
    """Draw our own simple placards. No school logo, photographs or names."""
    # Blender itself need not import Pillow or carry a particular local font.
    code = r"""
from PIL import Image, ImageDraw, ImageFont
from math import atan2,cos,sin
from pathlib import Path
import sys
img=Image.new("RGB",(1024,768),"#f6f4ef")
d=ImageDraw.Draw(img)
# National flag, 3:2. Make the two lobes by rotating a horizontal taegeuk.
red,blue,ink="#cd2e3a","#0047a0","#151820"
cx,cy=288,192
phi=atan2(2,3)
def pos(x,y,a):
    return (cx+x*cos(a)-y*sin(a),cy+x*sin(a)+y*cos(a))
for y in range(cy-96,cy+97):
    for x in range(cx-96,cx+97):
        if (x-cx)**2+(y-cy)**2>96**2:
            continue
        u=(x-cx)*cos(phi)+(y-cy)*sin(phi)
        v=-(x-cx)*sin(phi)+(y-cy)*cos(phi)
        top=(v<=0 or (u+48)**2+v*v<48**2) and (u-48)**2+v*v>48**2
        d.point((x,y),red if top else blue)
for a,side,broken in [(phi,-1,()),(phi,1,(-1,0,1)),(-phi,-1,(0,)),(-phi,1,(-1,1))]:
    for j in (-1,0,1):
        middle=side*184+18*j
        for l,r in ([(-48,-3),(3,48)] if j in broken else [(-48,48)]):
            d.polygon([pos(middle+u,v,a) for u,v in [(-6,l),(-6,r),(6,r),(6,l)]],ink)
d.rectangle((585,10,1013,373),outline=ink,width=5)
font=Path('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
if font.exists():
    for text,size,y in [('교    훈',78,107),('열정·도전·창조',52,248)]:
        d.text((799,y),text,font=ImageFont.truetype(str(font),size,index=1),anchor='mm',fill=ink)
# Abstract side notice, an empty planner and a dark burgundy mounting card.
for j in range(3):
    x=j*336+12
    d.rectangle((x,398,x+306,755),outline='#c3c6c1',width=2)
    if j==2:
        d.rectangle((x,398,x+306,755),fill='#7d364e')
        d.rectangle((x+23,430,x+283,723),outline='#ca947c',width=4)
    else:
        d.rectangle((x+18,418,x+285,447),fill=('#b0c6c8','#c8d2b9')[j])
        for k in range(9):
            y=476+k*30
            d.rectangle((x+19,y,x+(283 if j else 230+(k*29)%55),y+3),fill='#bac2c2')
        if j:
            for k in range(6):
                d.line((x+19+k*53,452,x+19+k*53,717),fill='#a1b0aa',width=2)
sys.stdout.buffer.write(img.tobytes())
"""
    python = '/usr/bin/python3' if Path('/usr/bin/python3').exists() else 'python3'
    data = subprocess.check_output([python, '-I', '-c', code])
    return np.frombuffer(data, dtype=np.uint8).reshape(768, 1024, 3)[::-1]


def _image(name, data):
    h, w, _ = data.shape
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = data/255
    image = bpy.data.images.new('Board'+name, width=w, height=h, alpha=False)
    image.pixels.foreach_set(rgba.ravel())
    image.update()
    image.pack()
    return image


def _material(name, color='ffffff', rough=.64, metal=0, texture=None, emission=0):
    mat = bpy.data.materials.new('Board'+name)
    mat.use_nodes = True
    rgb = [*((v/255)**2.2 for v in bytes.fromhex(color)), 1.]
    mat.diffuse_color = rgb
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = rgb
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if texture is not None:
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = _image(name, texture)
        mat.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    if emission:
        shader.inputs['Emission Color'].default_value = rgb
        if texture is not None:
            mat.node_tree.links.new(node.outputs['Color'], shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value = emission
    return mat


# Less frequent paints are indexed in one compact palette. No per-part objects.
TINTS = dict(slate='737e8c', beige='e4d9be', handle='a8a79f', blue='7396ad',
             pink='d27b83', cherry='99383d', yellow='edd375', cream='f2ead2',
             pale='b5c3bc', mint='8cafa6', tan='a37546', slateblue='405c77',
             felt='595754', umber='6b482b', tea='ded3ac', rubber='38352f')
UV = [(0, 0), (1, 0), (1, 1), (0, 1)]


class _Geometry:
    def __init__(self):
        self.vertices, self.faces, self.colors, self.uv = [], [], [], []
        palette = np.array([list(bytes.fromhex(c)) for c in TINTS.values()]).reshape(4, 4, 3)
        self.mats = [
            _material('Chalk', texture=_chalk(), rough=.84),
            _material('Screen', '141a24', rough=.20),
            _material('Light', 'f5f8ff', rough=.32, emission=2.2),
            _material('Clock', texture=_digits(), emission=1.3),
            _material('Print', texture=_prints(), rough=.48),
            _material('Accents', texture=palette.repeat(32, 0).repeat(32, 1)),
            _material('Pinboard', texture=_woven(), rough=.90),
            _material('Ivory', 'e0dfd7', rough=.44),
            _material('Metal', 'b7b8b7', rough=.38, metal=.56),
            _material('Rail', 'b6ab98', rough=.36, metal=.43),
            _material('Shadow', '4d4c47', rough=.58, metal=.3),
            _material('Dark', '24252a', rough=.46),
            _material('Paper', 'f0f0e9', rough=.79),
            _material('Laminate', texture=_laminate(), rough=.58),
        ]
        self.ids = {m.name[5:]: i for i, m in enumerate(self.mats)}

    def face(self, color, points, uv=None):
        start = len(self.vertices)
        self.vertices.extend(points)
        self.faces.append(tuple(range(start, len(self.vertices))))
        if color in TINTS:
            i = list(TINTS).index(color)
            uv = [((i%4+.5)/4, (i//4+.5)/4)]*len(points)
            color = 'Accents'
        self.colors.append(self.ids[color])
        self.uv.extend(uv or [(0., 0.)]*len(points))

    def mesh(self):
        mesh = bpy.data.meshes.new('Board front')
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.mats:
            mesh.materials.append(mat)
        mesh.polygons.foreach_set('material_index', np.array(self.colors, dtype=np.int32))
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv', np.array(self.uv, dtype=np.float32).ravel())
        mesh.update()
        obj = bpy.data.objects.new('Board | 교실 앞', mesh)
        bpy.context.collection.objects.link(obj)
        return obj

    def extrusion(self, mat, bottom, top):
        self.face(mat, bottom[::-1])
        self.face(mat, top)
        for j, end in enumerate(top):
            self.face(mat, [bottom[j-1], bottom[j], end, top[j-1]])

    def box(self, mat, x, y, z, dx, dy, dz, radius=0, basis=None):
        # Centre coordinates. Optional rounding in the local XY plane.
        contour = []
        for i, (a,b) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            if radius:
                for k in range(4):
                    theta = (i + k/3)*pi/2
                    contour.append((a*(dx/2-radius)+cos(theta)*radius,
                                    b*(dy/2-radius)+sin(theta)*radius))
            else:
                contour.append((a*dx/2, b*dy/2))
        def ring(h):
            if basis:
                n,u,v = basis
                return [Vector((x,y,z)) + n*a + u*b + v*h for a,b in contour]
            return [(x+a,y+b,z+h) for a,b in contour]
        self.extrusion(mat, ring(-dz/2), ring(dz/2))

    def rod(self, mat, a, b, radius, count=10):
        a,b = Vector(a),Vector(b)
        n = (b-a).normalized()
        u = n.orthogonal().normalized()
        v = n.cross(u)
        ring = [(u*cos(2*pi*i/count)+v*sin(2*pi*i/count))*radius for i in range(count)]
        self.extrusion(mat, [a+p for p in ring], [b+p for p in ring])

    def wire(self, points, thickness=.004, color='Dark'):
        for a,b in zip(points,points[1:]):
            self.rod(color, a, b, thickness, 6)

    def front(self, mat, x, y, z, width, height, crop=None):
        uvs = UV
        if crop:
            left,top,right,bottom = crop
            uvs = [((left+(right-left)*u)/1024, 1-(bottom+(top-bottom)*v)/768) for u,v in UV]
        self.face(mat, [(x, y+(u-.5)*width, z+(v-.5)*height) for u,v in UV], uvs)


def _sliding_panels(g):
    b,rod = g.box,g.rod
    b('Shadow', -4.597,0,1.67,.062,5.84,1.362)
    # This plane alone is the writable area. UV goes left-to-right from the seats.
    g.front('Chalk',-4.563,0,1.67,3.08,1.24)
    for side in [-1,1]:
        b('Rail', -4.545,side*2.911,1.67,.136,.047,1.387)
        b('Metal',-4.475,side*2.913,1.67,.009,.012,1.354)
        b('pale',-4.529,side*2.219,1.67,.054,1.262,1.216)
        g.front('Pinboard',-4.5,side*2.219,1.67,1.262,1.216)
        for y in [1.574,2.863]:
            b('Rail',-4.525,side*y,1.67,.085,.035,1.26)
            b('Metal',-4.48,side*y,1.67,.008,.007,1.248)
        b('Shadow',-4.525,side*1.543,1.67,.052,.012,1.253)
        for sign in [-1,1]:
            b('Rail',-4.519,side*2.222,1.67+sign*.614,.076,1.312,.039)
        # Recessed roller channels and the handles at the moving edges.
        b('Rail',-4.552,0,1.67+side*.66,.138,5.84,.056)
        b('Metal',-4.479,0,1.67+side*.65,.009,5.81,.012)
        b('Shadow',-4.501,0,1.67+side*.624,.043,5.803,.012)
        for z in [1.47,1.59]:
            rod('Metal',(-4.48,side*1.574,z),(-4.444,side*1.574,z),.009)
        rod('Metal',(-4.444,side*1.574,1.465),(-4.444,side*1.574,1.595),.009)
        for z in [1.01,2.33]:
            for y in [.36,1.61,2.85]:
                rod('Shadow',(-4.48,side*y,z),(-4.474,side*y,z),.0045)
        b('Ivory',-4.562,side*1.783,.963,.098,.211,.052)
    b('Rail',-4.494,0,1.032,.131,3.082,.027)
    b('Metal',-4.435,0,1.05,.014,3.082,.031)
    for y,mat in [(-.03,'blue'),(.329,'pink')]:
        b('felt',-4.49,y,1.054,.064,.176,.016,.008)
        b(mat,-4.49,y,1.073,.066,.18,.028,.01)
        for i in range(-4,5):
            b(mat,-4.491,y+i*.017,1.089,.062,.004,.004)
    for i,mat in enumerate(['yellow','Paper','Paper']):
        x = -4.457-i*.022
        rod(mat,(x,.527,1.054),(x+.005,.604-i*.009,1.054),.008)
    for y,z,card,width,height in [
        (-2.52,1.78,0,.227,.319),(-2.258,1.78,1,.24,.319),
        (2.07,1.383,0,.207,.294),(2.311,1.398,1,.207,.294),(2.506,1.806,1,.348,.226)]:
        b('Paper',-4.497,y,z,.004,width,height)
        g.front('Print',-4.494,y,z,width-.006,height-.006,(12+card*336,398,318+card*336,755))
        for s in [-1,1]:
            dy=y+s*(width/2-.019)
            rod('blue' if s<0 else 'cherry',(-4.495,dy,z+height/2-.014),(-4.482,dy,z+height/2-.014),.012)
    for y,z,mat in [(-1.67,1.416,'blue'),(1.69,1.62,'yellow'),(1.69,1.586,'pink')]:
        rod(mat,(-4.501,y,z),(-4.49,y,z),.013)
    # The three wall plates are level, above the tracks. No reproduced school crest.
    for y,w,h,crop in [(-1.49,.418,.289,(584,8,1015,375)),(0,.45,.3,(1,1,575,383)),
                       (1.49,.403,.283,(681,396,993,756))]:
        b('Ivory',-4.616,y,2.577,.018,w+.016,h+.016)
        g.front('Print',-4.605,y,2.577,w,h,crop)
    # Retracted projection screen case above the right side.
    b('Ivory',-4.551,1.665,2.776,.144,2.636,.126,.009)
    b('Shadow',-4.52,1.665,2.712,.023,2.583,.006)
    for y in [.335,2.995]:
        b('Shadow',-4.551,y,2.776,.146,.024,.128,.008)
    rod('Ivory',(-4.518,.385,2.695),(-4.518,2.928,2.695),.012)
    b('Dark',-4.47,2.796,2.773,.025,.084,.031)


def _light(g):
    b = g.box
    for y in [-1.59,-.64,.50,1.57]:
        b('Metal',-4.02,y,2.944,.094,.137,.012)
        for s in [-1,1]:
            b('Metal',-4.02,y+s*.056,2.892,.046,.008,.098)
    b('Metal',-4.02,-.05,2.827,.164,3.84,.053)
    b('Ivory',-4.02,-.05,2.802,.172,3.845,.018)
    for i in range(3):
        b('Light',-4.02,-.05+(i-1)*1.274,2.790,.146,1.254,.013)
    g.wire([(-4.049,.542,2.855),(-4.076,.54,2.878),(-4.07,.51,2.922),(-4.054,.53,2.945)])


def _display(g):
    # An articulated drop mount. The 16:9 glass faces diagonally into the room.
    b,rod = g.box,g.rod
    yaw,tilt = radians(33), radians(9)
    n = Vector((cos(yaw)*cos(tilt),sin(yaw)*cos(tilt),-sin(tilt)))
    u = Vector((-sin(yaw),cos(yaw),0))
    v = n.cross(u)
    center = Vector((-3.969,-2.816,2.078))
    def body(mat, dx, dy, dz, depth,width,h):
        b(mat,*(center+n*dx+u*dy+v*dz),depth,width,h,basis=(n,u,v))
    body('Dark',-.047,0,0,.077,1.368,.785)
    body('Shadow',-.105,0,-.018,.064,.882,.54)
    body('Dark',-.004,0,0,.011,1.342,.756)
    body('Dark',-.15,0,0,.056,.442,.325)
    body('rubber',-.021,0,-.4,.041,.116,.022)
    body('cherry',.001,.025,-.397,.004,.008,.008)
    for side in [-1,1]:
        body('Dark',-.154,side*.217,0,.04,.025,.427)
        for i in range(9):
            body('Dark',-.139,side*(.255+.018*i),.202,.006,.008,.062)
    g.face('Screen', [center+n*.003+u*((a-.5)*1.328)+v*((c-.5)*.747) for a,c in UV], UV)
    x,y,_ = center-n*.197
    rod('Metal',(x,y,2.04),(x,y,2.95),.028,16)
    rod('Metal',(x,y,2.935),(x,y,2.949),.095,20)
    rod('Shadow',(x,y,2.002),(x,y,2.21),.042,12)
    for sign in [-1,1]:
        g.wire([(-4.105,-2.931,1.94),(-4.21,-2.96+sign*.061,1.74),
                (-4.309,-3.025+sign*.032,1.53),(-4.393,-3.067,1.29),(-4.44,-3.09,1.16)])
    b('Dark',-4.438,-3.091,1.173,.062,.077,.035,.008)
    # Two lamps of the emergency fitting behind the TV.
    b('Ivory',-4.575,-2.922,2.607,.094,.246,.14)
    for y in [-2.982,-2.862]:
        rod('Ivory',(-4.582,y,2.675),(-4.546,y,2.744),.013)
        rod('Ivory',(-4.577,y,2.744),(-4.496,y,2.725),.047)
        rod('Paper',(-4.50,y,2.726),(-4.485,y,2.723),.045)


def _clock_and_controls(g):
    b,rod = g.box,g.rod
    b('Dark',-4.585,2.943,2.465,.077,.325,.208)
    b('rubber',-4.54,2.943,2.465,.018,.301,.184)
    g.front('Clock',-4.528,2.943,2.48,.28,.07)
    for j in range(5):
        b('Shadow',-4.529,2.855+j*.043,2.413,.006,.028,.007)
    # Wall control face, dispenser, surface cable duct and outlet.
    b('Metal',-4.602,3.061,1.816,.053,.214,.146)
    b('Dark',-4.571,3.061,1.832,.011,.169,.09)
    b('blue',-4.562,3.061,1.832,.011,.149,.075)
    for i in range(5):
        b('Ivory',-4.568,2.997+i*.032,1.767,.014,.024,.014)
    b('Ivory',-4.536,3.085,1.535,.176,.213,.236,.027)
    b('cherry',-4.535,3.085,1.537,.182,.217,.048,.026)
    b('Dark',-4.50,3.085,1.41,.041,.095,.022)
    b('Ivory',-4.61,3.31,2.202,.037,.024,1.488)
    b('Ivory',-4.604,3.31,1.415,.047,.104,.099)
    rod('Dark',(-4.58,3.31,1.415),(-4.551,3.31,1.415),.028,12)
    g.wire([(-4.55,3.31,1.415),(-4.532,3.30,1.382),(-4.537,3.285,1.288),
            (-4.542,3.25,1.217),(-4.546,3.181,1.199),(-4.537,3.119,1.234),(-4.525,3.095,1.427)])


def _lectern(g):
    b,rod = g.box,g.rod
    x = -3.165
    # Flat layered top, painted apron on three sides and four adjustable feet.
    b('Ivory',x,0,1.001,.644,1.076,.044,.016)
    b('handle',x,0,1.024,.645,1.08,.005,.016)
    g.face('Laminate',[(x+.318,-.533,1.027),(x+.318,.533,1.027),
                       (x-.318,.533,1.027),(x-.318,-.533,1.027)],UV)
    for z in [.989,.997,1.005]:
        b('handle',x,0,z,.646,1.078,.002,.016)
    b('Shadow',x,0,.973,.574,.914,.023,.013)
    b('Ivory',x+.247,0,.657,.026,.85,.638)
    b('Ivory',x-.013,0,.35,.521,.852,.029)
    for side in [-1,1]:
        b('Ivory',x,side*.42,.655,.488,.025,.621)
        for dx in [-.24,.24]:
            y=side*.428
            b('Ivory',x+dx,y,.502,.066,.064,.932,.011)
            rod('Metal',(x+dx,y,.015),(x+dx,y,.048),.012)
            rod('rubber',(x+dx,y,.001),(x+dx,y,.016),.032)
    b('Ivory',x,0,.811,.513,.856,.022)
    # Exposed countersunk heads, a laminate return and rubber shelf stops.
    for side in [-1,1]:
        y=side*.349
        for z in [.389,.894]:
            rod('handle',(x+.26,y,z),(x+.262,y,z),.004)
        rod('rubber',(x+.24,y,.962),(x+.24,y,.977),.012)
        b('handle',x-.011,side*.433,.397,.381,.003,.006)
    b('pale',x+.258,0,.341,.008,.80,.007)
    # Empty lined pad, spring clip and a capped pen in the teacher-facing view.
    b('mint',x-.052,0,1.031,.239,.323,.007,.008)
    b('cream',x-.052,0,1.036,.221,.302,.005)
    for i in range(17):
        b('pale',x-.052,.11-i*.014,1.039,.186,.00086,.0005)
    b('pale',x-.104,-.002,1.039,.00094,.232,.0005)
    b('Shadow',x-.05,.138,1.041,.091,.027,.004,.0015)
    b('Metal',x-.05,.138,1.045,.089,.026,.005,.002)
    rod('Metal',(x-.091,.132,1.049),(x-.009,.132,1.049),.0035)
    for side in [-1,1]:
        u=x-.05+side*.033
        rod('Metal',(u,.134,1.049),(u,.117,1.049),.0018)
        rod('Shadow',(u,.144,1.048),(u,.144,1.049),.002)
    rod('Metal',(x-.083,.117,1.049),(x-.017,.117,1.049),.0018)
    rod('Dark',(x-.17,-.203,1.033),(x-.027,-.216,1.033),.0056)
    rod('slateblue',(x-.17,-.203,1.034),(x-.122,-.207,1.034),.0068)
    rod('Metal',(x-.122,-.207,1.034),(x-.12,-.2073,1.034),.0065)
    rod('Metal',(x-.165,-.203,1.041),(x-.128,-.207,1.042),.0017)
    rod('handle',(x-.027,-.216,1.033),(x-.022,-.2164,1.033),.0047)
    # Small adjoining book table seen at the window side of the lectern.
    x,y=-3.176,-.875
    b('tan',x,y,.739,.477,.639,.025,.018)
    b('umber',x,y,.723,.467,.629,.009,.018)
    b('Ivory',x+.213,y,.568,.021,.612,.289)
    b('Shadow',x,y,.661,.407,.582,.11)
    for side in [-1,1]:
        t=y+side*.274
        b('Metal',x,t,.032,.448,.036,.034,.006)
        b('Metal',x+.059,t,.376,.061,.036,.664,.008)
        for dx in [-.207,.207]:
            b('rubber',x+dx,t,.017,.045,.039,.032,.006)
    rod('Metal',(x+.054,y-.275,.113),(x+.054,y+.275,.113),.012)
    # Books, bent metal book end and several blank label bands along spines.
    b('slate',x,y,.756,.246,.516,.007)
    for offset in [-.25,.25]:
        b('slate',x,y+offset,.851,.241,.009,.191)
    b('handle',x+.124,y,.876,.008,.502,.062)
    for i,color in enumerate(('yellow','cream','slate','mint','cream','tea','Paper','beige','slateblue','tan')):
        z=[.313,.284,.298,.3,.28,.257,.246,.241,.242,.231][i]
        t=y-.215+.042*i
        b('cream',x-.012,t,.759+z/2,.182,.033,z)
        b('pale',x+.079,t,.768,.0018,.032,.014)
        b('tea',x+.08,t,.835,.002,.005,.066)
        b(color,x-.106,t,.759+z/2,.009,.038,z+.004)
        b('cream',x-.111,t,.793,.003,.032,.021)
        b('handle',x-.113,t,.797,.002,.023,.002)
        for s in [-1,1]:
            b(color,x-.011,t+s*.018,.759+z/2,.192,.003,z+.005)


def _storage(g):
    b,rod=g.box,g.rod
    # Two columns of pale locker doors face the room from beneath the display.
    x,y=-4.126,-3.218
    b('Shadow',x,y,.048,.756,.406,.092)
    b('slate',x,y,.622,.80,.481,1.072,.009)
    for i in range(2):
        for j in range(2):
            dx=x+(i-.5)*.385
            z=.361+j*.52
            b('beige',dx,y+.247,z,.367,.024,.504)
            b('handle',dx+.127,y+.263,z+.055,.056,.019,.131)
            rod('Dark',(dx+.127,y+.274,z+.082),(dx+.127,y+.286,z+.082),.014)
            b('rubber',dx+.127,y+.287,z+.057,.015,.012,.052,.003)
            for m in range(3):
                for k in range(3):
                    b('felt',dx-.131+m*.014,y+.26,z+.134+k*.023,.006,.003,.019)
    for i in range(5):
        width=.154+i*.007
        b('cream',x-.125,y,1.171+i*.026,width,.234,.023)
        b(['blue','Paper','cherry','tea','mint'][i],x-.125,y,1.184+i*.026,width+.005,.242,.004)
    b('slateblue',x+.125,y,1.211,.253,.326,.103,.023)
    # White connection box and short tied cables beneath the window-side panel.
    b('Ivory',-4.521,-2.667,.554,.185,.31,.373)
    b('Dark',-4.426,-2.619,.594,.014,.147,.205)
    for i in range(4):
        b('handle',-4.416,-2.665+.029*i,.599,.008,.017,.105)
    for sign in [-1,1]:
        g.wire([(-4.53,-2.74,.741),(-4.514,-2.811,.756),(-4.508,-2.863,.729),
                (-4.497,-2.873,.661),(-4.478,-2.825,.613+sign*.015),(-4.478,-2.746,.728),
                (-4.47,-2.72,.766),(-4.459,-2.62,.751),(-4.44,-2.596,.706)])
    # Short drawer unit below the notice strip, as in the 2023 exam room.
    x,y=-4.416,2.664
    b('slateblue',x,y,.430,.391,.541,.839,.014)
    for i in range(4):
        z=.121+.204*i
        b('mint',x+.022,y,z,.377,.512,.184,.013)
        b('slateblue',x+.206,y,z+.06,.021,.212,.034,.009)
        b('tea',x+.214,y,z-.008,.009,.144,.047)
    b('slateblue',x,y,.862,.401,.553,.033,.014)
    b('Paper',x+.031,y-.076,.889,.196,.235,.022,.004)
    b('pale',x+.019,y-.09,.904,.206,.248,.006,.004)
    b('cream',x+.021,y-.084,.918,.194,.232,.021,.004)


def build():
    g = _Geometry()
    for part in [_sliding_panels, _light, _display, _clock_and_controls, _lectern, _storage]:
        part(g)
    return g.mesh()
