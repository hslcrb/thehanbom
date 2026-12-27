"""Shared Blender mesh primitives for the Suwon gates. Start in an empty scene."""
import bpy
import numpy as np
from math import cos, sin, pi, sqrt
from mathutils import Vector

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
