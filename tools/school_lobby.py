"""A photographic study of the entrance hall, in campus Blender metres.

Call build() in the passage assembly. Positive Y points towards the stairs.
The two bookcases use local (distance from wall, across shelf, elevation)
so the same carpentry can face east or west without reflecting its normals.
"""
from math import pi, cos, sin, tau
from pathlib import Path
from random import Random
import subprocess

import bpy
import numpy as np
from mathutils import Vector

BASE, SOFFIT, HIGH = .8, 3.94, 4.90
DOOR_Y, REAR_Y = -.85, 4.40
WIDTH = 4.63
# Matte accent palette. One swatch per paint, no image references.
PALETTE = dict(
    charcoal='383731', navy='2d4652', white='f6f4ea', moss='667345',
    terra='a95a38', clay='bf7956', wine='823e35', soil='473523',
    green='476537', forest='2f5538', sage='809262', lime='72883d',
    scarlet='bf4939', golden='f6bd43', petal='db8076', trailing='78947b',
    ruby='a84148', teal='478088', ochre='db9650', linen='e6dfbb',
    steel='698995', cobalt='445978', rose='c18478', paper='e0dccc',
    paperedge='cbbf9c', spine='917253', graphite='54494a', jade='a8b4ac',
    hinge='848377', walnut='553d34', pewter='83878a', aqua='c0d4d2',
)
CORNERS = [(0,0), (1,0), (1,1), (0,1)]


def _patterns():
    rng = np.random.default_rng(20211128)
    # Large graphite squares: short-fibre marks, fine grain and light seams.
    v,u = np.indices((512,512))
    floor = rng.normal(0,3.6,u.shape)
    for k in (1,2,3):
        x = tau*(u*k + v*.0)/512
        y = tau*v/512
        floor += 1.3*np.sin(3*x+9*y+np.sin(y*3)*2+k)
    fibres = rng.normal(0,4.,u.shape)
    floor += sum(np.roll(fibres,shift=i,axis=0) for i in range(7))/4
    floor += rng.normal(.0,1.6,(4,4))[v//128,u//128]
    floor[(u%128==0)|(v%128==0)] -= 14
    floor[(u%128==1)|(v%128==1)] += 6
    # Staggered, fissured acoustic tiles in the dropped ceiling.
    y,x = np.indices((384,384))
    holes = rng.uniform(size=x.shape)<.054
    acoustic = rng.normal(.0,2.1,x.shape)
    acoustic -= 52*holes+19*np.roll(holes,1,axis=1)
    col = (x+y//96*96)%192
    acoustic[(col==0)|(y%96==0)] -= 73
    acoustic[(col==1)|(y%96==1)] += 12
    # Birch veneer insets use continuous directional coordinates.
    y,x = np.indices((256,256))
    timber = rng.normal(0,2.7,x.shape)
    timber += 4*np.sin(tau*21*y/256 + .83*np.cos(tau*x/256))
    timber += 3*np.sin(tau*46*y/256 + .43*np.sin(tau*2*x/256))
    timber += 4*np.cos(tau*5*y/256 + .49*np.sin(tau*3*x/256))
    palette = np.array([list(bytes.fromhex(col)) for col in PALETTE.values()]).reshape(4,8,3)
    return dict(Floor=[85,88,94]+floor[...,None],
                Acoustic=[219,216,206]+acoustic[...,None],
                Birch=[210,173,129]+timber[...,None],
                Paint=palette.repeat(16,axis=0).repeat(16,axis=1))


def _lettering():
    # Self-drawn sign, set in a system font. The year and an abstract sprig
    # replace the school's detailed emblem. No image file is read.
    code = r"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import sys
w,h=1536,1024
image=Image.new('RGB',(w,h),'#bfd9d9')
d=ImageDraw.Draw(image)
for y in range(h):
    k=int(13*y/h)
    d.line((0,y,w,y),fill=(199-k,224-k,222-k))
font=Path('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
fallback='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
red='#962f42'
def write(text,y,sz):
    if font.exists():
        face=ImageFont.truetype(str(font),sz,index=1)
    elif Path(fallback).exists() and text.isascii():
        face=ImageFont.truetype(fallback,sz)
    else:
        return
    for dy,color in [(3,'#888784'),(0,red)]:
        d.text((768,y+dy),text,font=face,anchor='mm',fill=color)
# Independently drawn foliage in a simple, tapered border.
d.line([(768,224),(860,241),(860,348),(840,395),(768,436),(696,395),
        (676,348),(676,241),(768,224)],fill=red,width=9,joint='curve')
d.line((768,267,768,357),fill=red,width=5)
for y in (295,329,363):
    for s in [-1,1]:
        d.polygon([(768+s*5,y),(768+s*45,y-8),(768+s*53,y-34),
                   (768+s*19,y-27)],fill=red)
d.ellipse((758,253,778,279),fill=red)
d.ellipse((758,377,778,397),outline=red,width=4)
write('한봄고등학교',533,99)
write('H A N B O M   H I G H   S C H O O L',629,32)
sys.stdout.buffer.write(image.tobytes())
"""
    python = '/usr/bin/python3' if Path('/usr/bin/python3').exists() else 'python3'
    rgb = subprocess.check_output([python,'-I','-c',code])
    return np.frombuffer(rgb,dtype='uint8').reshape(1024,1536,3)[::-1]


def _material(key,hexcode='ffffff',rough=.62,metal=0.,texture=None,emit=0.):
    name = 'Lobby'+key
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    rgba = [*((i/255)**2.2 for i in bytes.fromhex(hexcode)),1.]
    mat.diffuse_color = rgba
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Metallic'].default_value = metal
    shader.inputs['Roughness'].default_value = rough
    if emit:
        shader.inputs['Emission Color'].default_value = rgba
        shader.inputs['Emission Strength'].default_value = emit
    if texture is not None:
        h,w = texture.shape[:2]
        pixels = np.ones((h,w,4),dtype=np.float32)
        pixels[:,:,:3] = np.clip(texture/255,0,1)
        image = bpy.data.images.new(name,width=w,height=h,alpha=False)
        image.pixels.foreach_set(pixels.ravel())
        image.update()
        image.pack()
        node = mat.node_tree.nodes.new('ShaderNodeTexImage')
        node.image = image
        mat.node_tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
    return mat


class _Hall:
    def __init__(self):
        self.side = 0
        self.rng = Random(1128)
        self.verts,self.polys,self.ids,self.uv = [],[],[],[]
        patterns = _patterns()
        self.materials = [
            _material('Floor',rough=.39,texture=patterns['Floor']),
            _material('Glass',rough=.19,texture=_lettering()),
            _material('Acoustic',rough=.88,texture=patterns['Acoustic']),
            _material('Birch',rough=.52,texture=patterns['Birch']),
            _material('Paint',texture=patterns['Paint']),
            _material('Ivory','e7e5df'),
            _material('Dark','252424',.42,.25),
            _material('Steel','b4b2aa',.3,.65),
            _material('Aluminium','cccac6',.41,.37),
            _material('Smoke','405455',.25,.11),
            _material('Frost','d1dddd',.39),
            _material('Light','f5f9ff',.35,emit=2.6),
        ]
        self.index = {m.name[5:]:i for i,m in enumerate(self.materials)}

    def face(self,mat,points,uv=None):
        n = len(self.verts)
        if mat in PALETTE:
            i = list(PALETTE).index(mat)
            uv = [((i%8+.5)/8,(i//8+.5)/4)]*len(points)
            mat='Paint'
        if mat=='Birch' and uv is None:
            # Visible backs, shelves and edges get different veneer directions.
            a,b,c = (Vector(v) for v in points[:3])
            i,j,k = map(abs,(b-a).cross(c-a))
            if k>max(i,j):
                uv=[(y*1.7,x*1.4) for x,y,z in points]
            elif i>j:
                uv=[(y*1.8,z*1.4) for x,y,z in points]
            else:
                uv=[(z*1.8,x*1.4) for x,y,z in points]
        if self.side:
            self.verts.extend((self.side*(WIDTH-d),1.775-self.side*u,z) for d,u,z in points)
        else:
            self.verts.extend(points)
        self.polys.append(tuple(range(n,len(self.verts))))
        self.ids.append(self.index[mat])
        self.uv.extend(uv or [(0,0)]*len(points))

    def box(self,mat,x,y,z,w,d,h):
        pts=[(x+a*w*.5,y+b*d*.5,z+c*h*.5) for c in [-1,1] for a,b in
             [(-1,-1),(1,-1),(1,1),(-1,1)]]
        for inds in [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(3,2,1,0),(4,5,6,7)]:
            self.face(mat,[pts[k] for k in inds])

    def rod(self,mat,a,b,r,facets=8,r2=None):
        a,b=Vector(a),Vector(b)
        axis=(b-a).normalized()
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        ring=[u*cos(i*tau/facets)+v*sin(i*tau/facets) for i in range(facets)]
        lo=[a+r*p for p in ring]
        hi=[b+(r if r2 is None else r2)*p for p in ring]
        for i in range(facets):
            self.face(mat,[lo[i-1],lo[i],hi[i],hi[i-1]])
        self.face(mat,lo[::-1])
        self.face(mat,hi)

    def finish(self):
        mesh=bpy.data.meshes.new('Lobby assembly')
        mesh.from_pydata(self.verts,[],self.polys)
        for m in self.materials:
            mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index',np.array(self.ids,dtype='i'))
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv',np.array(self.uv,dtype='f').ravel())
        mesh.update()
        obj=bpy.data.objects.new('Lobby | 현관',mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def _room(g):
    b=g.box
    middle=(DOOR_Y+REAR_Y)/2
    depth=REAR_Y-DOOR_Y
    b('charcoal',0,middle,BASE-.048,2*WIDTH,depth,.09)
    g.face('Floor',[(-WIDTH,DOOR_Y,BASE),(WIDTH,DOOR_Y,BASE),
                    (WIDTH,REAR_Y,BASE),(-WIDTH,REAR_Y,BASE)],
           [(0,0),(WIDTH,0),(WIDTH,depth/2),(0,depth/2)])
    # A lowered fibreboard ceiling over the glazed lobby, with a full-height
    # cross passage around the back of the sign. No opening into the plenum.
    b('Ivory',0,(DOOR_Y+2.84)/2,(SOFFIT+HIGH)/2+.002,
      2*WIDTH,2.84-DOOR_Y,HIGH-SOFFIT-.004)
    b('Ivory',0,3.62,HIGH+.047,2*WIDTH,1.56,.086)
    for a,c,h in [(DOOR_Y,2.84,SOFFIT),(2.84,REAR_Y,HIGH)]:
        pts=[(-WIDTH,a,h),(-WIDTH,c,h),(WIDTH,c,h),(WIDTH,a,h)]
        g.face('Acoustic',pts,[(x/1.2,y/1.2) for x,y,z in pts])
    for s in [-1,1]:
        b('Ivory',s*(WIDTH+.05),middle,(HIGH+BASE)/2,.1,depth,HIGH-BASE)
        b('Dark',s*(WIDTH-.012),middle,BASE+.047,.024,depth,.094)
        b('Ivory',s*(2.2+WIDTH)/2,REAR_Y+.056,(HIGH+BASE)/2,WIDTH-2.2,.112,HIGH-BASE)
        b('Dark',s*(2.2+WIDTH)/2,REAR_Y-.011,BASE+.048,WIDTH-2.2,.022,.096)
        b('Ivory',s*(WIDTH+3.15)/2,DOOR_Y-.06,(HIGH+BASE)/2,WIDTH-3.15,.12,HIGH-BASE)
        b('Dark',s*(WIDTH+3.15)/2,DOOR_Y+.011,BASE+.048,WIDTH-3.15,.022,.096)
    # Full-height back and narrow dark trim under the mint glass.
    b('Ivory',0,2.753,(BASE+SOFFIT)/2,4.658,.174,SOFFIT-BASE)
    b('walnut',0,2.662,(BASE+SOFFIT)/2,4.68,.020,SOFFIT-BASE)
    b('Dark',0,2.826,BASE+.049,4.66,.033,.098)
    for s in [-1,1]:
        b('walnut',s*2.329,2.744,(BASE+SOFFIT)/2,.021,.184,SOFFIT-BASE)
    g.face('Glass',[(4.614*(u-.5),2.65,.869+v*(SOFFIT-.906)) for u,v in CORNERS],CORNERS)
    for x in [-1.152,0,1.152]:
        b('jade',x,2.6494,(SOFFIT+BASE)/2,.002,.001,3.058)


def _entrance(g):
    b,r=g.box,g.rod
    # Five equal 1.26 m bays from portico.entrance. No tinted pane or
    # threshold obstructs the active centre leaf.
    b('Ivory',0,DOOR_Y-.057,(HIGH+3.748)/2,6.31,.114,HIGH-3.748)
    for i in range(6):
        x=(i-2.5)*1.26
        b('Steel',x,-.851,2.289,.058,.101,2.978)
        b('Aluminium',x-.019,-.795,2.287,.009,.011,2.974)
    for z,h in [(2.98,.12),(3.738,.078)]:
        b('Steel',0,-.851,z,6.362,.124,h)
        b('Aluminium',0,-.785,z+h*.32,6.35,.011,.012)
    for i in [-2,-1,1,2]:
        x=1.26*i
        b('Steel',x,-.85,.888,1.212,.101,.165)
        b('Aluminium',x,-.846,1.572,1.202,.044,.091)
        b('Frost',x,-.833,1.673,1.186,.011,.107)
        for s in [-1,1]:
            b('Steel',x+s*.576,-.85,1.964,.025,.078,2.004)
            b('Aluminium',x+s*.576,-.805,1.964,.01,.014,2.004)
    for s in [-1,1]:
        x=s*.899
        r('Steel',(x,-.713,1.739),(x,-.713,2.168),.022,12)
        for k in [-1,1]:
            z=1.9535+k*.2145
            for j in range(5):
                def bend(j):
                    a=pi*j/10
                    return (x,-.783+.07*cos(a),z+k*.07*sin(a))
                r('Steel',bend(j),bend(j+1),.022,10)
            r('Aluminium',(x,-.784,z+k*.07),(x,-.804,z+k*.07),.04,12)
        b('Dark',s*.862,-.764,2.885,.383,.082,.071)
        b('Steel',s*.862,-.719,2.889,.358,.014,.045)
        r('Steel',(s*.92,-.739,2.91),(s*.674,-.785,2.952),.009)


def _lights(g):
    b,r=g.box,g.rod
    for x,y,z in [(-2.84,.85,SOFFIT),(2.62,1.54,SOFFIT),(0,3.58,HIGH)]:
        start=len(g.verts)
        b('Steel',x,y,z-.011,.333,.665,.021)
        b('Ivory',x,y,z-.025,.309,.638,.011)
        for i in range(4):
            dx=x+(i-1.5)*.068
            b('Aluminium',dx,y,z-.038,.056,.603,.013)
            r('Light',(dx,y-.289,z-.046),(dx,y+.289,z-.046),.015,10)
        for s in [-1,1]:
            b('Ivory',x,y+s*.299,z-.046,.292,.026,.048)
        if x>0:
            # The east fixture runs towards the shelving in photo 3.
            g.verts[start:]=[(x+v-y,y-u+x,w) for u,v,w in g.verts[start:]]
    for i in [-1,0,1]:
        x=i*1.477
        r('Aluminium',(x,2.19,SOFFIT-.031),(x,2.19,SOFFIT),.069,16)
        r('Light',(x,2.19,SOFFIT-.035),(x,2.19,SOFFIT-.031),.047,16)


# Rows read from the front of each rack, top down. # leaves the opening
# between bays. The inset door is only a closed backdrop, not a route.
WEST = (
    '.Cw.Cw.wC.', 'P..P...P.w', '.wspRww..p', '.sBR.sR..C',
    'fRsf.B.fsf', 'p.R.pBfpB.', 'C.C.B..B.C',
)
EAST = (
    '.Cw.wC.wC.', 'w.###.Pp.w', 'pB###w.B..', 'B.###.fBs.',
    'pf###s.PBf', 'Bp###RpR..', 'BC###.B.fC',
)
W=.502
H=(SOFFIT-BASE-.044)/7


def _volumes(g, u, z, small):
    """Spine, paper block and unprinted white library labels."""
    rng=g.rng
    colors=('ruby','teal','ochre','linen','steel','cobalt','rose','paper','spine','graphite')
    count=rng.randint(3,4) if small else rng.randint(6,9)
    tilt=rng.uniform(-.044,.044)
    start=u-(.169 if small else .113)
    for i in range(count):
        thick=rng.uniform(.021,.031)
        h=rng.uniform(.19,.272)
        d=rng.uniform(.265,.314)
        x=start+tilt*h/.26
        low=[(a,b,z) for a,b in [(d-.171,start),(d,start),(d,start+thick),(d-.171,start+thick)]]
        high=[(a,b+x-start,z+h) for a,b,_ in low]
        cover=rng.choice(colors)
        for k in range(4):
            g.face(cover,[low[k-1],low[k],high[k],high[k-1]])
        g.face('paperedge',high)
        for a,b in [(.019,.033),(.157,.165)]:
            def point(v,t):
                return (d+.001,start+tilt*t/.26+v*thick,z+t)
            g.face('paper',[point(.09,a),point(.91,a),point(.91,b),point(.09,b)])
        start+=thick+.003


def _sprig(g,center,scale,flower=False):
    # Split each leaf along its midrib. Different normals on the two halves
    # catch the courtyard light even in the deep wooden cubbies.
    rng=g.rng
    origin=Vector(center)
    for i in range(11):
        a=i*2.4+rng.random()*.51
        r=scale*(.24+.65*i/10)
        up=scale*(1.18-.058*i)
        heading=Vector((cos(a),sin(a),0))
        tangent=Vector((-sin(a),cos(a),0))*rng.uniform(.11,.21)*scale
        bend=origin+heading*r*.61+Vector((0,0,up*.8))
        point=origin+heading*r+Vector((0,0,up*rng.uniform(.52,1)))
        center=bend+Vector((0,0,.086*scale))
        for sign in [-1,1]:
            edge=bend+sign*tangent
            a,b=(origin,point) if sign<0 else (point,origin)
            color=rng.choice(('green','moss','forest','sage','lime'))
            g.face(color,[a,edge,center])
            g.face(color,[center,edge,b])
    if flower:
        petal=rng.choice(('petal','scarlet','golden'))
        for i in range(3):
            a=i*2.19
            center=origin+Vector((.29*cos(a),.29*sin(a),1.04+rng.random()*.21))*scale
            for k in range(5):
                def edge(j):
                    t=tau*j/5
                    return center+Vector((.085,.158*cos(t),.158*sin(t)))*scale
                g.face(petal,[center,edge(k),edge(k+1)])


def _plant(g,u,z,r,d=.265):
    pot=g.rng.choice(('terra','terra','terra','clay','wine','paper'))
    h=r*1.5
    g.rod(pot,(d,u,z),(d,u,z+h),r*.73,9,r)
    g.rod(pot,(d,u,z+h*.83),(d,u,z+h),r*1.075,9)
    g.face('soil',[(d+r*.88*cos(j*tau/9),u+r*.88*sin(j*tau/9),z+h+.0008) for j in range(9)])
    _sprig(g,(d,u,z+h),r*g.rng.uniform(1.5,2.4),g.rng.random()<.38)


def _trailing(g,u,z):
    g.rod('terra',(.433,u,z-.067),(.433,u,z),.042,8,.061)
    for strand in range(8):
        angle=tau*strand/8
        length=g.rng.uniform(.29,.54)
        top=Vector((.446+.028*cos(angle),u+.032*sin(angle),z-.05))
        for i in range(7):
            t=(i+1)/7
            tip=Vector((.48+.042*cos(angle+3*t),u+.052*sin(angle+2*t),z-.05-t*length))
            offset=Vector((.006,.013*(1-t*.56),0))
            g.face('trailing' if i%3 else 'sage',[top-offset,tip-offset,tip+offset,top+offset])
            top=tip


def _case(g, side):
    g.side=side
    b=g.box
    rack=EAST if side==1 else WEST
    bottom=BASE+.022
    # Slim powder-coated metal uprights and continuous horizontal ledgers.
    for d in [.048,.421]:
        for j in range(11):
            first=6 if side==1 and j in (3,4) else 0
            height=(7-first)*H
            b('Dark',d,(j-5)*W,bottom+first*H+height/2,.021,.023,height+.021)
        for row in range(8):
            z=bottom+row*H
            if side==1 and row<6:
                b('Dark',d,-4*W,z,.021,2*W,.021)
                b('Dark',d,2.5*W,z,.021,5*W,.021)
            else:
                b('Dark',d,0,z,.021,10*W,.021)
    for row in range(8):
        for j in range(11):
            if side==1 and row<6 and j in (3,4):
                continue
            b('Dark',.236,(j-5)*W,bottom+row*H,.372,.021,.021)
    for row,line in enumerate(rack):
        for col,code in enumerate(line):
            if code in '.#':
                continue
            u=(col-4.5)*W
            z=bottom+(6-row)*H+.011
            if code in 'CBPR':
                b('Birch',.07,u,z+H/2-.011,.017,W-.027,H-.024)
                for sign in [-1,1]:
                    b('Birch',.247,u+sign*(W/2-.022),z+H/2-.011,.353,.017,H-.023)
                    b('Birch',.249,u,z+H/2-.011+sign*(H/2-.021),.352,W-.03,.016)
                z+=.017
            elif code in 'fw':
                b('Birch',.24,u,z+.104,.362,W-.026,.201)
                if code=='f':
                    b('soil',.24,u,z+.205,.324,W-.063,.007)
                    for i in range(3):
                        _sprig(g,(.245,u+(i-1)*.127,z+.21),.124,i%2==0)
            else:
                b('charcoal',.239,u,z+.004,.356,W-.026,.009)
                z+=.009
            if code in 'BR':
                _volumes(g,u,z,code=='R')
            if code in 'PpR':
                _plant(g,u+(.109 if code=='R' else .0),z,.069)
                if code=='P':
                    _plant(g,u-.135,z,.048,.212)
            if code=='s':
                for i in range(3):
                    _plant(g,u+(i-1)*.132,z,.058,.238+(.052 if i==1 else .0))
    if side==1:
        # The glazed inset reads as a dark leaf and a lighter kick strip.
        u=-1.5*W
        b('Ivory',.043,u,2.119,.074,1.472,2.622)
        b('Steel',.096,u,1.988,.063,1.425,2.347)
        b('Smoke',.13,u,2.007,.016,1.363,2.24)
        b('Steel',.15,u+.364,2.005,.032,.027,2.31)
        b('Dark',.149,u,1.938,.021,1.36,.12)
        for j in range(2):
            b('Steel',.172,u-.57+j*.8,3.081,.053,.116,.066)
        g.rod('Steel',(.211,u+.264,1.587),(.211,u+.264,2.271),.014)
        g.rod('walnut',(.211,u+.264,1.792),(.211,u+.264,2.055),.018)
        for a in [1.65,2.225]:
            g.rod('Steel',(.115,u+.264,a),(.211,u+.264,a),.012)
        b('paper',.141,u-.132,2.315,.004,.246,.337)
        for j in range(7):
            b('paperedge',.145,u-.139,2.389-j*.025,.003,.171,.002)
        _trailing(g,-.025,bottom+4*H)
    else:
        for u,row in [(W*4.92,6),(W*2.06,6),(-W*.93,6),(-W*4.027,5)]:
            _trailing(g,u,bottom+row*H)
    g.side=0


def build():
    g=_Hall()
    _room(g)
    _entrance(g)
    _lights(g)
    for side in [-1,1]:
        _case(g,side)
    return g.finish()
