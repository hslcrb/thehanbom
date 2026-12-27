"""Run from project root with blender -b -t 4 -P tools/paldal.py."""
import bpy
import numpy as np
import os
from math import cos, sin, pi, sqrt
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(1796)
materials = {}
verts, faces, ids, uv = [], [], [], []


def material(name, color, texture=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = [*[(c / 255)**2.2 for c in bytes.fromhex(color)], 1]
    shader.inputs['Roughness'].default_value = .81
    if texture:
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = texture
        mat.node_tree.links.new(node.outputs['Color'], shader.inputs['Base Color'])
    materials[name] = mat


def masonry(name, base, nx, ny, variation, joint):
    """Seamless horizontal courses with weathering and stochastic stone length."""
    n = 1024
    y, x = np.indices((n, n))
    v = y * ny / n
    row = v.astype(int)
    u = (x * nx / n + .5 * (row % 2))
    u += .18 * np.sin(2 * pi * u / nx * 3 + row)
    col = np.floor(u).astype(int) % nx
    f = rng.normal(1., variation, (ny, nx))[row, col]
    f += rng.normal(0, .12, (n, n))
    for w in (8, 32, 128):
        f += rng.normal(0, .042, (w, w))[y*w//n, x*w//n]
    distance = np.minimum(np.abs(u-np.round(u)) / nx, np.abs(v-np.round(v)) / ny)
    seam = distance * n + rng.normal(0, .56, (n,n))
    f[seam < 2.5] *= 1.09
    f[seam < 1.55] *= joint
    pixels = np.ones((n,n,4), dtype=np.float32)
    pixels[:,:,:3] = np.clip(f[:,:,None] * np.array(base)/255, 0, 1)
    image = bpy.data.images.new(name, n, n, alpha=False)
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


material('granite','ffffff',masonry('Ashlar',(188,166,134),10,16,.094,.44))
material('bricks','ffffff',masonry('Fired bricks',(95,92,91),24,51,.15,1.5))
for name,color in dict(trim='d7c7ab',slate='30333b',tile='4a505b',gold='eba14b',
                       plum='68211f',red='a6362a',dark='1b1b1c',turquoise='5eb79d',
                       wood='482625',emerald='1e564c',ivory='f6ebd2',indigo='204679',
                       black='28201f',moss='818142',veil='ac987f').items():
    material(name,color)
palette = list(materials)


def face(m, points, u=0, v=0, size=None):
    start = len(verts)
    verts.extend(points)
    faces.append(list(range(start,start+len(points))))
    ids.append(palette.index(m))
    if size is None:
        a,b,c = map(Vector,points[:3])
        size = (a-b).length, (b-c).length
    w,h = size
    uv.extend([(s/9,t/9) for s,t in [(u,v),(u+w,v),(u+w,v+h),(u,v+h)][:len(points)]])


def box(m,x,y,z,w,d,h):
    x0,x1=x-w/2,x+w/2
    y0,y1=y-d/2,y+d/2
    pts=[(a,b,r) for r in (z,z+h) for a,b in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]
    for a,b,c,e in [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)]:
        face(m,[pts[i] for i in (a,b,c,e)], pts[a][0],z)


def beam(m,start,end,r,n=6):
    a,b=Vector(start),Vector(end)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    prev=u
    for i in range(1,n+1):
        s=2*pi*i/n
        p=cos(s)*u+sin(s)*v
        face(m,[a+prev,a+p,b+p,b+prev])
        prev=p


def portal(y,w,d,h,r,spring,m):
    """Open barrel vault, voussoirs, plinths on each side."""
    for side in (-1,1):
        box(m,side*(w/2+r)/2,y,-.38,w/2-r,d,h+.38)
        for end in (-1,1):
            box('trim',side*(r+.219),y+end*d/2,-.12,.46,.19,spring+.12)
        box('trim',side*(r+.26),y,spring-.12,.52,d+.28,.15)
    for i in range(26):
        a,b=i*pi/26,(i+1)*pi/26
        def arc(t,s,extra=0):
            return ((r+extra)*cos(t), y+s*d/2, spring+(r+extra)*sin(t))
        face('granite',[arc(a,-1),arc(a,1),arc(b,1),arc(b,-1)],0,r*a)
        for side in (-1,1):
            p,q=arc(a,side),arc(b,side)
            face(m,[p,q,(q[0],q[1],h),(p[0],p[1],h)],p[0],spring,(q[0]-p[0],h-p[2]))
            s=side*(1+.1/d)
            face('trim' if i%4 else 'veil',[arc(a,s),arc(b,s),arc(b,s,.5),arc(a,s,.5)])
    box(m,0,y,h-.2,2*r+.01,d-.05,.2)


def panel(m,x,y,z,w,h):
    face(m,[(x-w/2,y,z),(x+w/2,y,z),(x+w/2,y,z+h),(x-w/2,y,z+h)])


def roundel(x,y,z,r,s):
    for i in range(8):
        a,b,c=(i-.5)*pi/4,i*pi/4,(i+.5)*pi/4
        def at(t,rad):
            return x+r*rad*cos(t),y,z+r*rad*sin(t)
        face('turquoise' if i%2 else 'indigo',[at(a,.48),at(b,1),at(c,.48),(x,y,z)])
    panel('red',x,y+s*.007,z-.22*r,.44*r,.44*r)


def parapet(x,y,z,w,n):
    box('bricks',x,y,z,w,.58,.44)
    for i in range(n):
        a=x-w/2+(i+.5)*w/n
        box('bricks',a,y,z+.4,w/n-.12,.58,.69)
        box('trim',a,y,z+1.09,w/n-.08,.69,.09)
        for s in (-1,1):
            panel('dark',a,y+s*.301,z+.48,.22,.29)


portal(0,32,12.4,7.6,2.65,2.85,'granite')
box('trim',0,0,7.6,32.5,12.75,.17)
box('granite',0,0,7.74,31.8,12.16,.04)
for s in (-1,1):
    # Full-height flank, stepped approach from the north.
    box('granite',s*21.25,-3.46,-.48,10.5,5.48,8.08)
    box('trim',s*21.25,-3.46,7.6,10.66,5.68,.17)
    for i in range(30):
        x=s*(16+.35*(i+.5))
        box('granite',x,2.76,-.4,.35,7,8.17-.254*(i+1))
    beam('trim',(s*16,6.23,7.89),(s*26.5,6.23,.25),.24,4)
    parapet(0,s*6.03,7.76,53 if s<0 else 32,34 if s<0 else 21)
    for x in (-9,-6,6,9):
        box('trim',x,s*6.35,6.56,.46,.68,.4)
    for j in range(6):
        x=s*(15+j*2)
        beam('wood',(x,-5.8,8.1),(x,-5.8,11.05),.043)
        face('red',[(x,-5.8,10.89),(x+.22,-5.76,10.3),(x+.25,-5.75,9.3),(x,-5.8,9.56)])


# The rotary island is centred south of the inner gate. Its stone walk follows
# the outside of the barbican, and radial lights face the walls.
material('walk','ffffff',masonry('Paving',(159,152,133),15,22,.043,.57))
grass=bpy.data.images.load(os.path.abspath('public/grass_path_2.jpg'))
grass.pack()
material('lawn','ffffff',grass)
palette = list(materials)


def flat(m,points):
    face(m,points)
    uv[-len(points):]=[(x/9,y/9) for x,y,z in points]


def disk(x,y,r,h,m):
    for i in range(96):
        a=i*pi/48
        flat(m,[(x+r*cos(a),y+r*sin(a),h),(x+r*cos(a+pi/48),y+r*sin(a+pi/48),h),(x,y,h)])


disk(0,-5,29.6,.06,'lawn')
disk(0,-7.42,15.97,.094,'walk')
for i in range(96):
    a,b=i*pi/48,(i+1)*pi/48
    def point(t,r,h):
        return r*cos(t),-5+r*sin(t),h
    face('veil',[point(a,29.7,-.45),point(b,29.7,-.45),point(b,29.7,.092),point(a,29.7,.092)])
    flat('walk',[point(a,29.7,.092),point(b,29.7,.092),point(b,28,.092),point(a,28,.092)])
    if i%4==0 and abs(cos(a))>.15:
        x,y,z=point(a,27,.088)
        box('dark',x,y,z,.4,.35,.26)
        box('trim',x,y,z+.26,.37,.32,.038)
    if sin(a)<0:
        flat('walk',[(r*cos(t),-7.42+r*sin(t),.09) for t,r in [(a,22),(b,22),(b,19.3),(a,19.3)]])

flat('walk',[(-3.1,-34.25,.11),(3.1,-34.25,.11),(3.1,24.3,.11),(-3.1,24.3,.11)])
flat('walk',[(-23.9,6,.083),(23.9,6,.083),(22.6,9,.083),(-22.6,9,.083)])
for s in (-1,1):
    # The upper wall returns along the landing of each stair.
    box('bricks',s*21.2,-1,7.73,10.45,.53,1.06)
    box('veil',s*21.2,-1,8.79,10.52,.61,.1)
    box('bricks',s*26.26,-3.5,7.73,.5,5.22,1.06)
    box('veil',s*26.26,-3.5,8.79,.61,5.61,.1)
    box('bricks',s*15.7,2.61,7.73,.53,7.18,1.06)
    box('veil',s*15.7,2.61,8.79,.61,7.18,.10)
    for j in range(6):
        x=s*(17+j*1.59)
        panel('black',x,-.724,8.18,.25,.31)
    # Open hinged wooden doors, with iron fittings on the inside faces.
    box('red',s*2.55,.23,.12,.23,2.57,4.22)
    for j in range(7):
        box('black',s*2.425,.23,.43+j*.57,.048,2.56,.093)
        for k in range(5):
            box('gold',s*2.396,-.8+k*.5,.453+j*.57,.046,.052,.046)
    box('wood',s*2.43,0,.12,.22,.32,4.94)
    # Contrasting lintel over the opening.
    box('emerald',0,s*2.1,4.53,4.18,.3,.58)
    for j in range(7):
        roundel((j-3)*.56,s*2.26,4.815,.242,s)
    # Under the vault, repeated outlines suggest painted wood bands.
    for j in range(22):
        a,b=pi*j/22,pi*(j+1)/22
        face(['emerald','indigo','red','turquoise','gold'][j%5],
             [(2.6*cos(t),s*y,2.85+2.6*sin(t)) for t,y in [(a,4.3),(b,4.3),(b,4.6),(a,4.6)]])


# Stylized lotus and cloud motifs over the passage. The historical dragon
# mural is not copied. A dark ceiling board spans the two painted lintels.
box('emerald',0,0,5,3.17,4.22,.11)
for s in (-1,1):
    box('red',1.55*s,0,4.93,.1,4.22,.13)
    box('gold',1.42*s,0,4.981,.06,4.22,.03)
    for i in range(5):
        x,y=1.14*s,.76*(i-2)
        for j in range(4):
            a=j*pi/2
            face('turquoise',[(x+.16*cos(a+t),y+.16*sin(a+t),4.977) for t in [0,pi/2]]+
                 [(x+.36*cos(a+pi/4),y+.36*sin(a+pi/4),4.977)])
for tier in range(5):
    r0,r1=1.08-.18*tier,.91-.18*tier
    for i in range(16):
        a=i*pi/8
        def petal(t,r):
            return r*cos(t),1.65*r*sin(t),4.965-.004*tier
        face(['gold','indigo','turquoise','red','ivory'][tier],
             [petal(a,r1-.072),petal(a+.19,r0),petal(a+.39,r1-.072),petal(a+.19,r1-.19)])
for s in (-1,1):
    # Outer double doors are held open to allow free navigation.
    box('plum',s*2.31,-26.17,.1,.14,2.45,4.17)
    for i in range(8):
        box('red',s*2.22,-27.23+i*.30,.1,.04,.29,4.12)
    for j in range(6):
        box('dark',s*2.19,-26.17,.46+j*.65,.035,2.35,.096)
        for i in range(5):
            box('gold',s*2.16,-27.12+i*.47,.483+j*.65,.052,.058,.052)


# A projecting semicircular barbican and a smaller gatehouse.
portal(-26.35,10,5.4,6.58,2.42,2.82,'bricks')
parapet(0,-28.7,6.58,10,7)
for s in (-1,1):
    for i in range(64):
        a,b=i*1.328/64,(i+1)*1.328/64
        def at(t,r,h):
            return s*r*cos(t),-7.42-r*sin(t),h
        for r in (16,20):
            def course(m,z,h,rad=r):
                face(m,[at(a,rad,z),at(b,rad,z),at(b,rad,h),at(a,rad,h)],r*a,z)
            course('bricks',-.22,6.08)
            course('granite',-.25,.64,r+(.055 if r>18 else -.055))
        face('bricks',[at(a,16,6.08),at(b,16,6.08),at(b,20,6.08),at(a,20,6.08)])
        if i%4!=0:
            for r in (19.32,20):
                course('bricks',6.08,6.98,r)
                course('veil',6.96,7.05,r+.035)
            face('veil',[at(a,19.3,7.05),at(b,19.3,7.05),at(b,20,7.05),at(a,20,7.05)])
        if i%10==3:
            face('dark',[at(a,20.02,2.6),at(a+.011,20.02,2.6),at(a+.011,20.02,5.43),at(a,20.02,5.43)])
        if i%4==2:
            face('dark',[at(a,20.02,6.26),at(a+.011,20.02,6.26),at(a+.011,20.02,6.61),at(a,20.02,6.61)])
        if i%12==1:
            bottom=at(a,19.04,6.03)
            top=at(a,19.04,9.21)
            beam('wood',bottom,top,.046)
            x,y,z=top
            face('red',[(x,y,z),(x+.39,y+.35,z-.62),(x+.12,y+.18,z-1.51),(x,y,z-1.18)])
    box('bricks',s*18,-6.9,0,4,1.1,6.12)
    box('bricks',s*5.35,-25.19,0,1.28,3.12,6.11)


def roof(centre,z,w,d,ridge,lift,flare):
    # Every face of the hip shares the same corner curves.
    for side in (-1,1):
        for front in (True,False):
            half=w if front else d
            n=round(2*half/.26)
            def at(t,v,rise=0):
                x=t if front else side
                y=side if front else t
                upturn=flare*(x*y)**4*(1-v)**2
                return (x*(w*(1-v)+ridge*v),centre+y*d*(1-v),
                        z+upturn+lift*(.38*v+.62*v*v)+rise)
            for i in range(n):
                a,b=2*i/n-1,2*(i+1)/n-1
                for j in range(5):
                    u,v=j/5,(j+1)/5
                    patch=[at(a,u),at(b,u),at(b,v)]
                    if front or j!=4:
                        patch.append(at(a,v))
                    face('slate',patch)
                    # Narrow raised cylindrical tile lines, represented by a fillet.
                    for edge in (a-.38/n,a+.38/n):
                        face('tile' if i%7 else 'slate',[at(edge,u),at(a,u,.073),at(a,v,.073),at(edge,v)])
                # deep fascia, pale beads, striped rafter ends
                face('dark',[at(a,0),at(b,0),at(b,0,-.16),at(a,0,-.16)])
                for j,m in enumerate(('ivory','emerald','turquoise','plum')):
                    h=-.16-j*.061
                    face(m,[at(a,0,h),at(b,0,h),at(b,0,h-.061),at(a,0,h-.061)])
                for j,m in enumerate(('red','gold','emerald','turquoise','indigo')):
                    u=j*.037
                    face(m if i%2 else 'ivory',[at(a,u,-.389),at(b,u,-.389),at(b,u+.037,-.389),at(a,u+.037,-.389)])
                face('emerald',[at(a,.185,-.389),at(b,.185,-.389),at(b,.42,-1.3),at(a,.42,-1.3)])
                face('wood',[at(a,.42,-1.3),at(b,.42,-1.3),at(b,.62,-.7),at(a,.62,-.7)])
            if front:
                for x in (-1,1):
                    for j in range(10):
                        u=j/10
                        beam('ivory',at(x,u,.1),at(x,u+.1,.1),.132)
                    # Small ridge statuettes
                    for j in range(5 if w>7 else 2):
                        x0,y0,z0=at(x,.045+j*.05,.2)
                        beam('dark',(x0,y0,z0),(x0-.08*x,y0,z0+.32-.023*j),.111)
                        beam('dark',(x0-.08*x,y0,z0+.29-.023*j),(x0+.12*x,y0,z0+.33-.023*j),.086)
    def spine(t):
        return t*ridge,centre,z+lift+.16+.18*t**6
    for j in range(16):
        t=j/8-1
        beam('ivory',spine(t),spine(t+.125),.243,8)
    for s in (-1,1):
        x,y,h=spine(s)
        beam('tile',(x,y,h),(x+s*.15,y,h+.57),.184)
        beam('slate',(x-.13*s,y,h+.25),(x+.34*s,y,h+.5),.122)


def hall(cy,z,w,d,h,rooms,upper):
    box('dark',0,cy,z,2*w-.14,2*d-.14,h)
    for side in (-1,1):
        for front in (True,False):
            a=w if front else d
            b=d if front else w
            count=rooms if front else 3
            pitch=2*a/count
            def piece(m,x,face_offset,base,width,depth,height):
                pos=side*(b+face_offset)
                if front:
                    box(m,x,cy+pos,z+base,width,depth,height)
                else:
                    box(m,pos,cy+x,z+base,depth,width,height)
            for j in range(count):
                x=(j+.5)*pitch-a
                piece('red' if upper else 'wood',x,0,.05,pitch,.08,h-.41)
                if upper:
                    for n in (-1,0,1):
                        q=x+n*pitch*.3
                        piece('gold',q,.06,.3,pitch*.27,.06,1.35)
                        piece('trim',q,.1,.37,pitch*.23,.04,1.21)
                        if front:
                            roundel(q,cy+side*(b+.14),z+.98,.378,side)
                elif front:
                    for k in range(7):
                        piece('red',x+pitch*(k-3)/7,.076,.1,.055,.07,h-.67)
                    for high in (.27,1.24,2.11):
                        piece('red',x,.13,high,pitch,.04,.065)
                # Brackets and purlins
                for k in (-1,0,1):
                    q=x+k*pitch/3
                    for l,m in enumerate(['emerald','red','turquoise','indigo','emerald']):
                        piece(m,q,.14+l*.095,h-1.02+l*.153,.31+l*.08,.46+l*.21,.145)
                    if front:
                        roundel(q,cy+side*(b+1.21),z+h-.48,.22,side)
            for i in range(count+1):
                x=i*pitch-a
                piece('plum',x,.08,0,.29,.28,h-.63)
                piece('red',x,.2,.05,.18,.08,h-1.1)
                piece('turquoise',x,.1,h-1.26,.35,.34,.19)
                piece('gold',x,.1,h-1.11,.36,.35,.066)
            for base,det,m in [(0,.22,'emerald'),(h-.31,.22,'turquoise'),(h-.16,.18,'plum')]:
                piece(m,0,.11,base,2*a+.38,.23,det)


hall(0,7.74,10.85,4.39,3.7,5,False)
roof(0,11.47,13.65,6.32,7.42,2.93,.98)
hall(0,12.39,9.68,3.38,3.72,5,True)
roof(0,16.12,12.76,5.74,7.20,3.36,1.09)
hall(-26.35,6.57,3.81,1.44,2.61,3,False)
roof(-26.35,9.35,5.18,3,2.39,1.57,.51)

# Paldalmun reads right to left.
for s in (-1,1):
    box('gold',0,s*4.63,14.16,4.57,.2,1.39)
    box('black',0,s*4.67,14.21,4.44,.23,1.29)
    font=bpy.data.curves.new('Inscription','FONT')
    font.body='門 達 八'
    font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
    font.align_x='CENTER'
    font.size=1.43
    font.extrude=.012
    obj=bpy.data.objects.new('Plaque',font)
    bpy.context.collection.objects.link(obj)
    obj.location=(0,s*4.81,14.48)
    obj.rotation_euler=(pi/2,0,0 if s<0 else pi)
    obj.data.materials.append(materials['ivory'])
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)

mesh=bpy.data.meshes.new('Paldalmun')
mesh.from_pydata(verts,[],faces)
for mat in materials.values():
    mesh.materials.append(mat)
mesh.polygons.foreach_set('material_index',ids)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
obj=bpy.data.objects.new('Paldalmun',mesh)
bpy.context.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Paldalmun.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/paldal.glb'),export_image_format='JPEG',export_jpeg_quality=86)
