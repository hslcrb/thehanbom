"""Hanbom's two rolling baskets, separate from the glass, rim and laced nets."""
from math import sin, cos, tau
import bpy
import numpy as np
from mathutils import Vector


def _finish(name, color, rough, metal=0):
    key = 'Trolley' + name
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    rgb = np.array(list(bytes.fromhex(color))) / 255.
    rgba = (*(((rgb+.055)/1.055)**2.4), 1.)
    mat.diffuse_color = rgba
    shader.inputs['Base Color'].default_value = rgba
    if name == 'Pad':
        # No brand transfer. Slight wear and puckering near the bound edges.
        w, h = 160, 256
        rng = np.random.default_rng(20230527)
        y, x = np.indices((h,w))
        u, v = x/(w-1), y/(h-1)
        d = np.minimum.reduce([u, 1-u, 1.6*v, 1.6*(1-v)])
        tone = (1-.14*np.exp(-d*60) + .045*np.exp(-d*11)*np.sin(147*v+29*u)
                + rng.normal(0,.023,(h,w)) + .025*np.sin(12*v+4*u))
        data = np.ones((h,w,4), dtype='f')
        data[:,:,:3] = tone[:,:,None]*rgb
        image = bpy.data.images.new('Basket cushion grain', w, h, alpha=False)
        image.pixels.foreach_set(data.ravel())
        image.update()
        image.pack()
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        mat.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])
    return mat


def build(s, base, front, x=24):
    """s = -1 north, +1 south. Input distances are in the school's X/south frame."""
    materials = [
        _finish('Enamel', 'e6e7e3', .33, .12),
        _finish('Pad', '1c4182', .46),
        _finish('Galvanized', '9babb2', .33, .68),
        _finish('Axle', '414955', .42, .41),
        _finish('Tread', 'a33329', .54),
    ]
    white, blue, zinc, dark, red = range(len(materials))
    vertices, faces, finishes, smooth, uv = [], [], [], [], []
    board = s*(base-front)

    # Local v increases from the counterweight to the net. Rotate by pi for
    # the other end of the court so both bases keep the same face winding.
    def point(p):
        u,v,h = p
        vertices.append((x+s*u, -base+s*v, h))
        # Project the grain continuously over the inclined cushion.
        t = (h-.23)/1.71
        uv.append((.5+.5*u/max(.30, .565*(1-.41*t)), t))
        return len(vertices)-1

    def face(m, indices, soft=False):
        faces.append(tuple(indices))
        finishes.append(m)
        smooth.append(soft)

    def shell(m, loops, soft=False):
        face(m, reversed(loops[0]))
        for a,b in zip(loops, loops[1:]):
            for i in range(len(a)):
                face(m, (a[i-1], a[i], b[i], b[i-1]), soft)
        face(m, loops[-1])

    def prism(m, a, b, w, d, r=0):
        # Square steel tube with small rolled edges. The second cross-section
        # vector follows the long axis on diagonal knee braces.
        a, b = Vector(a), Vector(b)
        n = (b-a).normalized()
        u = Vector((0,1,0)) if abs(n.x)>.99 else Vector((1,0,0))
        v = n.cross(u).normalized()
        u = v.cross(n)
        outline = []
        for i,k in [(-1,-1), (1,-1), (1,1), (-1,1)]:
            if r:
                outline.extend([(i*w/2,k*(d/2-r)), (i*(w/2-r),k*d/2)]
                               if i==k else [(i*(w/2-r),k*d/2), (i*w/2,k*(d/2-r))])
            else:
                outline.append((i*w/2,k*d/2))
        shell(m, [[point(c+p*u+q*v) for p,q in outline] for c in (a,b)])

    def block(m, u, v, h, w, d, height, r=0):
        prism(m, (u,v,h), (u,v,h+height), w, d, r)

    def tube(m, path, radius, sides=8, soft=True):
        pts = list(map(Vector,path))
        loops = []
        prev = None
        for j,c in enumerate(pts):
            direction = (pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
            if prev is None:
                prev = direction.orthogonal().normalized()
            u = (prev-direction*direction.dot(prev)).normalized()
            v = direction.cross(u)
            loops.append([point(c+radius*(cos(i*tau/sides)*u+sin(i*tau/sides)*v))
                          for i in range(sides)])
            prev = u
        shell(m,loops,soft)

    def washer(u,v,h,r):
        # Only the rear face of the fastener is exposed.
        tube(dark, [(u,v,h),(u,v-.004,h)], r, 8)
        if r>.012:
            tube(zinc, [(u,v-.003,h),(u,v-.014,h)], .68*r, 6, False)

    # The narrow runners flank an open rectangle. The short tank is carried
    # on a shallow tray at the rear, with a rolled lip and lifting eyes.
    for side in (-1, 1):
        block(white,side*.558,0,.241,.074,1.67,.056,.006)
    for v in (-.798, .774):
        block(white,0,v,.242,1.046,.073,.054)
    block(white,0,-.369,.277,1.10,.775,.033,.006)
    block(white,0,-.465,.310,1.002,.56,.418,.012)
    block(zinc,0,-.465,.728,1.003,.561,.006)
    block(white,0,-.465,.734,1.019,.573,.023,.008)
    for side in (-1, 1):
        u = .435*side
        for v in (-.695,-.235):
            tube(white,[(u-.032,v,.75), (u-.032,v,.783), (u-.025,v,.79),
                        (u+.025,v,.79), (u+.032,v,.783), (u+.032,v,.75)],.007,6)

    # Red casters with a rounded tread, metal hub, fork and lock feet.
    for side in (-1, 1):
        u = side*.53
        for end in (-1,1):
            v = end*.64
            # The forward pair and lock feet rest on the painted key.
            floor = .118 if end>0 else .108
            plate = .23 if end>0 else .22
            h = floor+.055
            profile = [(-.023,.049),(-.018,.055),(.018,.055),(.023,.049)]
            shell(red, [[point((u+t, v+r*cos(i*tau/16), h+r*sin(i*tau/16)))
                         for i in range(16)] for t,r in profile], True)
            tube(zinc,[(u-.029,v,h),(u+.029,v,h)],.032,12)
            tube(dark,[(u-.047,v,h),(u+.047,v,h)],.012,6,False)
            for j in (-1,1):
                uu = u+j*.035
                prism(zinc,(uu,v,h-.012),(uu,v-.015*end,plate+.005),.009,.043)
            block(zinc,u,v-.015*end,plate,.089,.071,.237-plate)
            block(dark,u,v-.015*end,.237,.062,.053,.005)
            pin = side*.385
            pos = end*.804
            tube(zinc,[(pin,pos,floor+.01),(pin,pos,.34)],.009)
            tube(dark,[(pin,pos,floor),(pin,pos,floor+.019)],.032,10)
            tube(dark,[(pin,pos,.294),(pin,pos,.312)],.018,6,False)

    # Broad blue vinyl nose on the white tapered carrier. Keep the front at
    # v=.835-.25*t, matching the contact surface used by basketball-physics.js.
    def pad_ring(h, back, nose, trim, radius):
        t = (h-.23)/1.71
        width = .565*(1-.41*t)-trim
        high, low = nose-.25*t, back-.25*t
        r = radius
        return [point((u,v,h)) for u,v in [
            (-width,low+r),(-width+r,low),(width-r,low),(width,low+r),
            (width,high-r),(width-r,high),(-width+r,high),(-width,high-r)]]

    shell(white,[pad_ring(h,.605,.718,0,.009) for h in (.23,1.94)])
    shell(blue,[pad_ring(h,.716,.835-d,d,.017) for h,d in
                ((.231,.011),(.246,0),(1.92,0),(1.939,.013))])
    for side in (-1, 1):
        # The white back plate has a thin raised edge and a few visible rivets.
        def edge(h):
            t = (h-.23)/1.71
            return (side*(.542-.232*t), .605-.25*t, h)
        prism(white, edge(.275), edge(1.928), .022, .015)
        for level in (.37,.863,1.36,1.864):
            a,b,c = edge(level)
            washer(a,b-.006,c,.007)

    # One square upright and knee carry the central crossbeam. A second,
    # round stay rises from the tray and turns toward the post in an elbow.
    block(white,0,.43,1.903,.113,.113,1.437,.006)
    reach = board-.43
    prism(white, (0,.481,3.28), (0,board-.056,3.28), .108,.108,.005)
    prism(white, (0,.482,2.667), (0,.43+.48*reach,3.23), .057,.068,.003)
    arc = [(0,-.05,.303),(0,.20,2.42)]
    for j in range(1,8):
        theta = j*tau/28
        arc.append((0, .378-.178*cos(theta), 2.42+.178*sin(theta)))
    tube(white,arc,.041,12)
    block(white,0,.374,2.537,.107,.018,.124)
    block(white,0,-.05,.309,.132,.13,.015,.006)

    # Camera-side hardware on the reverse of the glass. The net's original
    # CourtLine material and the glass-facing painted square remain untouched.
    for side in (-1, 1):
        block(white,side*.069,board-.031,3.125,.031,.036,.929)
        block(white,side*.872,board-.038,3.041,.04,.032,.989)
        for h in (3.082,3.312,3.56,3.788,3.989):
            washer(side*.873,board-.053,h,.009)
        for h in (3.047,4.031):
            block(white,side*.461,board-.039,h-.021,.769,.042,.042)
            for k in range(1,4):
                washer(side*.24*k,board-.059,h,.009)
        # A pair of round struts fan out to the upper corners.
        tube(white,[(side*.045,.436,3.30),(side*.795,board-.071,4.022)],.023)
        block(white,side*.792,board-.067,3.999,.094,.018,.052)
        washer(side*.823,board-.076,4.025,.013)
    block(white,0,board-.055,3.026,.196,.021,.376,.007)
    for side in (-1, 1):
        for h in (3.064,3.157,3.21,3.357):
            washer(side*.069,board-.065,h,.019)

    name = 'TrolleyNorth' if s<0 else 'TrolleySouth'
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    for m in materials:
        mesh.materials.append(m)
    if mesh.validate(verbose=True):
        raise ValueError('Unexpected repair on '+name)
    mesh.polygons.foreach_set('material_index', finishes)
    mesh.polygons.foreach_set('use_smooth', smooth)
    mesh.uv_layers.new().data.foreach_set('uv', [a for loop in mesh.loops for a in uv[loop.vertex_index]])
    mesh.update()
    obj = bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    return obj
