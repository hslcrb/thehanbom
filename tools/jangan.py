"""Janganmun, Suwon. Run blender -b -t 6 -P tools/jangan.py from repo root.
Blender 4.3, numpy, Pillow and Noto Serif CJK. Local +Y points out of the city.
Survey references and uncertainty in docs/jangan.md. OSM contributors, ODbL.
"""
from math import sin, cos, pi, sqrt, acos, dist
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image, ImageDraw, ImageFont
import numpy as np
import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = np.random.default_rng(1794)
materials, scale = {}, {}
verts, faces, ids, uv = [], [], [], []


def material(name, color='ffffff', image=None, repeat=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False
    tree = m.node_tree
    shader = tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = [*[(c/255)**2.2 for c in bytes.fromhex(color)],1]
    shader.inputs['Roughness'].default_value = .79
    if image is not None:
        with TemporaryDirectory() as temp:
            path = Path(temp)/(name+'.jpg')
            image.save(path,quality=93,subsampling=0)
            node = tree.nodes.new('ShaderNodeTexImage')
            node.image = bpy.data.images.load(str(path))
            node.image.pack()
            node.image.filepath = '//'+path.name
            tree.links.new(node.outputs['Color'],shader.inputs['Base Color'])
    materials[name],scale[name] = m,repeat


def noise(n,k,j=None):
    # Wrap edges before bicubic interpolation so wet patches cross the joints.
    j = j or k
    grid = np.pad(rng.normal(size=(j,k)), 2, mode='wrap')
    return np.asarray(Image.fromarray(grid.astype('f')).resize((n,n),Image.Resampling.BICUBIC,
                                                              box=(2,2,k+2,j+2)))


def image(rgb):
    return Image.fromarray(np.clip(rgb,0,255).astype('uint8'))


def stone(name, color, size, nx, ny, seam, spread=.085, n=1024):
    y,x = np.indices((n,n))
    rng1 = rng.normal(0,.53,x.shape)
    wet = np.clip((.46*noise(n,6)+.27*noise(n,23)+.19*noise(n,127))-.15,0,1)
    stain = noise(n,47,6)
    v = y*ny/n
    row = v.astype(int)
    u = x*nx/n
    if name!='pavers':
        u += row%2*.5
        u += (.07 if name=='brick' else .27)*np.sin(row+2*pi*u*3/nx)
    idx = (row,u.astype(int)%nx)
    value = rng.normal(1,spread,(ny,nx))[idx]+rng1*.17 + noise(n,217)*.051
    value += .044*stain + .066*noise(n,39)-wet*.225
    edge = np.minimum(abs(u-u.round())/nx,abs(v-v.round())/ny)*n + rng1
    value[edge<2.68] *= 1.14
    value[edge<1.1] *= seam
    ochre = rng.normal(0,1,(ny,nx))[idx]+wet
    rgb = value[:,:,None]*color+ochre[:,:,None]*([4,0,-9] if name=='granite' else [2,0,-2])
    material(name,image=image(rgb),repeat=size)


stone('granite',[193,177,149],8.4,10,15,.43)
stone('brick',[96,93,88],6.4,18,47,1.72,.104)
stone('flags',[157,149,136],6,9,15,.59,.04,512)
stone('pavers',[102,101,98],4,17,17,1.45,.08,512)
grain = 1+noise(512,33)*.07+noise(512,217)*.132+noise(512,8)*.061
material('ashlar',image=image(grain[:,:,None]*[209,194,169]),repeat=2)
silt = 1+noise(512,7)*.084+noise(512,58)*.052+noise(512,394)*.103
material('soil',image=image(silt[:,:,None]*[165,149,125]),repeat=8)
grain = 1+noise(512,97,9)*.058+noise(512,311)*.069+noise(512,21)*.095
for m,rgb in [('cinnabar',[141,54,43]),('jade',[56,105,87]),('slate',[54,56,60])]:
    material(m,image=image(grain[:,:,None]*rgb),repeat=2.4)
for m,rgb in dict(coping='999282',tile='48494b',cream='ded6be',gold='cb9d55',teal='6f9c88',
                  plum='722d27',wood='482b24',iron='211f20',black='100f10',red='d84232',
                  indigo='313647').items():
    material(m,rgb)


# Original ceiling painting. Two curling dragons chase a pearl through clouds.
def mural():
    art = Image.new('RGB',(720,1344),'#211e22')
    d = ImageDraw.Draw(art)
    def dot(x,y,r,fill,outline='#15161c'):
        d.ellipse((x-r,y-r,x+r,y+r),fill,outline,width=2)
    colors = ['#287f66','#315892','#b84931','#b07c36','#328178']
    for j in range(143):
        x,y=rng.integers(8,715),rng.integers(0,1344)
        a=rng.uniform(0,pi*2)
        color=colors[j%5]
        d.polygon([(x,y),(x+92*cos(a),y+92*sin(a)),(x-15*sin(a),y+15*cos(a))],color)
        for k in range(3):
            cx,cy=x+14*cos(2*pi*k/3),y+14*sin(2*pi*k/3)
            dot(cx,cy,18,color,None)
            d.line([(cx+t*1.82*cos(t),cy+t*1.82*sin(t)) for t in range(10)],'#dfbb82',2)
    for s,base,body,belly in [(1,0,'#266da9','#5ec9b3'),(-1,1344,'#cd7824','#eed275')]:
        def p(x,y):
            return (360+s*(x-360),base+s*y)
        def line(points,ink,width):
            d.line([p(*q) for q in points],ink,width,joint='curve')
        curve=[(360+244*cos(t*.034+.87),76+t*2.75+107*sin(t*.034+.87)) for t in range(173)]
        for t,(x,y) in enumerate(curve):
            r=min(32,2+t*.55)
            dot(*p(x,y),r,body,'#0a1113')
            dot(*p(x,y-7),r*.65,body,belly)
            if t%3==0:line([(x-7,y-18),(x-24,y-50),(x+6,y-21)],'#c64621',5)
        for x,y in (curve[34],curve[116]):
            line([(x,y),(x+66,y+68),(x+48,y+118)],belly,13)
            for k in range(4):
                line([(x+48,y+118),(x+k*16+19,y+146),(x+k*16+13,y+153)],'#e7dcb3',5)
        x,y=curve[-1]
        for k in (-1,1):
            for i in range(10):
                line([(x,y+i*4),(x+k*(i*5+43),y+21-i*6),(x+k*68,y-118+i*9)],colors[i%5],8)
            line([(x+k*21,y),(x+k*52,y-92),(x+k*45,y-119)],'#eac292',7)
        dot(*p(x,y),50,body,belly)
        for k in (-1,1):
            dot(*p(x+21*k,y+9),12,'#ffffd9')
            dot(*p(x+19*k,y+12),6,'#121016')
            line([(x+k*13,y+43),(x+k*90,y+32),(x+k*119,y+59),(x+k*168,y+21)],'#f2d59d',3)
            line([(x+k*5,y-13),(x+k*34,y-6),(x+k*62,y-24)],'#e7c47d',8)
        dot(*p(x,y+46),23,'#db4e26')
        line([(x-17,y+50),(x+17,y+50)],'#1d191a',8)
        for k in (-1,1):line([(x+k*14,y+44),(x+k*12,y+57)],'#ffebbd',4)
    dot(360,672,35,'#e89732','#da3421')
    dot(348,657,9,'#fff9d5')
    for i in range(0,1344,54):
        d.line([(0,i),(720,i)],'#131011',3)
    return art


def paint(name):
    out=Image.new('RGB',(256,384),'#8a623a')
    d=ImageDraw.Draw(out)
    if name=='swirl':
        d.rectangle((0,0,255,383),'#62372e')
        d.ellipse((28,92,228,292),'#14222b')
        d.pieslice((28,92,228,292),180,360,'#eee5cd')
        for x,ink in [(78,'#eee5cd'),(178,'#14222b')]:
            d.ellipse((x-50,142,x+50,242),ink)
    else:
        for j,c in enumerate(['#572e26','#7b9266','#caaa66','#497762','#ddbd7e']):
            v=j*7
            d.rectangle((v,v,255-v,383-v),c)
        for i in range(12):
            a=pi*i/6
            x,y=128+77*cos(a),192+101*sin(a)
            d.ellipse((x-19,y-33,x+19,y+33),'#668678','#e8d09e',3)
        for i in range(12):
            a=pi*i/6
            x,y=128+44*cos(a),192+44*sin(a)
            d.ellipse((x-23,y-23,x+23,y+23),'#345b55','#ddb875',3)
        for r,col in [(37,'#792d26'),(31,'#cb7132'),(18,'#6d834c'),(11,'#eac694')]:
            d.ellipse((128-r,192-r,128+r,192+r),col)
        d.rectangle((121,66,135,203),'#241b19')
        d.ellipse((106,169,150,213),'#241b19','#a9954d',4)
    return image(np.asarray(out)*rng.normal(1,.095,(384,256,1)))


def inscription():
    art=Image.new('RGB',(1024,320),'#e7d8b5')
    d=ImageDraw.Draw(art)
    for i,ink in enumerate(['#301e17','#866540','#472e26','#c99458']):
        q=i*7
        d.rectangle((q,q,1023-q,319-q),outline=ink,width=7)
    for i in range(32):
        x=32*i+16
        for y in (14,305):
            ink=['#f1d797','#a69a65','#893f2f'][i%3]
            d.ellipse((x-8,y-8,x+8,y+8),ink,outline='#edd99e',width=2)
    font=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',242)
    for i,c in enumerate('門安長'):
        d.text((206+306*i,153),c,'#271b18',font,anchor='mm')
    return art


def painted_beam():
    # Repeating cuffs and eight-petal rosettes, painted onto the purlins.
    a=Image.new('RGB',(1024,128),'#417466')
    d=ImageDraw.Draw(a)
    for edge,color in [(0,'#60392e'),(9,'#b8a776'),(13,'#203e38')]:
        d.rectangle((0,edge,1023,edge+6),color)
        d.rectangle((0,120-edge,1023,126-edge),color)
    for k in range(8):
        x=k*128+64
        d.polygon([(x-72,64),(x,18),(x+72,64),(x,110)],'#223f3e',outline='#8eac8a')
        for j in range(8):
            u,v=x+26*cos(j*pi/4),64+26*sin(j*pi/4)
            d.ellipse((u-11,v-11,u+11,v+11),'#893926',outline='#d3bf8b',width=2)
        d.ellipse((x-18,46,x+18,82),'#d69d50','#374e5a',width=4)
        d.ellipse((x-7,57,x+7,71),'#732d22')
    return image(np.array(a)*rng.normal(1,.088,(128,1024,1)))


material('paintedBeam',image=painted_beam())
material('cloudDragons',image=mural())
for m in ('swirl','lotus'):
    material(m,image=paint(m))
material('Janganmun',image=inscription())
palette=list(materials)


def face(m,pts,coords=None):
    off=len(verts)
    verts.extend(pts)
    faces.append(tuple(range(off,off+len(pts))))
    ids.append(palette.index(m))
    if coords is None:
        a,b,c=pts[:3]
        w,h=dist(a,b),dist(b,c)
        coords=[(0,0),(w,0),(w,h),(0,h)]
    uv.extend((u/scale[m],v/scale[m]) for u,v in coords[:len(pts)])


def wrap(m,pts):
    face(m,pts,[(0,0),(1,0),(1,1),(0,1)])


def flat(m,pts):
    face(m,pts,[(x,y) for x,y,z in pts])


def box(m,x,y,z,w,d,h):
    x0,x1=x-w/2,x+w/2
    y0,y1=y-d/2,y+d/2
    pts=[(a,b,r) for r in (z,z+h) for a,b in ((x0,y0),(x1,y0),(x1,y1),(x0,y1))]
    for a,b,c,e in [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)]:
        p=[pts[i] for i in (a,b,c,e)]
        face(m,p,[(u if a%2==0 else v,k) if pts[a][2]!=pts[e][2] else (u,v) for u,v,k in p])


def beam(m,start,end,r,n=6,cap=False):
    a,b=Vector(start),Vector(end)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    prev=u
    for i in range(1,n+1):
        t=2*pi*i/n
        p=cos(t)*u+sin(t)*v
        face(m,[a+prev,a+p,b+p,b+prev])
        if cap:
            face(m,[b,b+prev,b+p])
        prev=p


def panel(m,x,y,z,w,h):
    wrap(m,[(x+w/2,y,z),(x-w/2,y,z),(x-w/2,y,z+h),(x+w/2,y,z+h)])


def portal(x,y,width,length,top,r,spring,outer):
    masonry='brick' if outer else 'granite'
    peak=spring+r
    for s in (-1,1):
        box(masonry,x+s*(width/2+r)/2,y,-.39,width/2-r,length,top+.39)
        for end in (-1,1):
            wall=y+end*length/2
            for j in range(5):
                box('ashlar',x+s*(r+.29),wall+end*.04,j*spring/5,.59,.2,spring/5-.012)
            box('ashlar',x+s*(r+.39),wall,-.12,.77,.36,.6)
            box('ashlar',x+s*(r+.27),wall,spring-.09,.6,.3,.1)
    box(masonry,x,y,peak,2*r,length,top-peak)
    for end in (-1,1):
        wall=y+end*length/2
        for i in range(19):
            a,b=i*pi/19,(i+1)*pi/19
            def arc(t,offset=0,extra=0):
                return (x+(r+extra)*cos(t),wall+end*offset,spring+(r+extra)*sin(t))
            face('ashlar',[arc(a,-.91),arc(b,-.91),arc(b,.11),arc(a,.11)])
            for v in (0,-.91):
                p,q=arc(a,v),arc(b,v)
                poly=[p,q,(q[0],q[1],peak),(p[0],p[1],peak)]
                face(masonry,poly,[(u,z) for u,_,z in poly])
            # Separate radiating stones with a recessed dark mortar bed.
            face('wood',[arc(a,.074),arc(b,.074),arc(b,.074,.57),arc(a,.074,.57)])
            face('ashlar',[arc(a+.002,.11),arc(b-.002,.11),
                           arc(b-.002,.11,.57),arc(a+.002,.11,.57)])
            face('coping',[arc(a,.11,.57),arc(b,.11,.57),arc(b,0,.57),arc(a,0,.57)])
        box('wood',x,wall-.99*end,peak-.14,2*r,.18,.14)
    # Board soffit, red plank doors left open. An oblique view should see
    # both portals, a separate painted ceiling and the blocking beam seats.
    lo,hi=y-length/2+.915,y+length/2-.915
    wrap('cloudDragons',[(x-r,lo,peak-.025),(x-r,hi,peak-.025),
                         (x+r,hi,peak-.025),(x+r,lo,peak-.025)])
    # The painted carpet runs the long way under the deeper vault.
    if not outer:
        uv[-4:]=[(0,0),(0,1),(1,1),(1,0)]
    for s in (-1,1):
        door=y if outer else hi-r/2-.2
        a=x+s*(r-.11)
        box('wood',a,door,.12,.18,r,peak-.16)
        for j in range(22):
            z=.16+(peak-.22)*j/22
            box('cinnabar',a-s*.1,door,z,.055,r,(peak-.22)/22-.009)
            for k in range(10):
                u=door+(k-4.5)*r/10
                rad=.019 if k not in (0,9) else .029
                # Raised stud heads, not through bolts.
                face('iron',[(a-s*.132,u+rad*cos(t),z+.045+rad*sin(t)) for t in (0,pi/2,pi,pi*1.5)])
        if not outer:
            box('cinnabar',x+s*(r-.31),-.71,.38,.48,9.7,.25)
            for j in range(5):
                box('wood',x+s*(r-.3),j*2.21-5.11,.02,.37,.24,.42)
        for j in range(8):
            z=.115+.68*j
            box('plum',a,door-r/2-.074,z,.17,.16,.63)


# Central stone structure and the separate brick gate at the top of the arc.
portal(0,0,27.6,12.1,7.58,2.72,3.05,False)
box('ashlar',0,0,7.58,27.8,12.31,.13)
box('flags',0,0,7.71,27.6,12.1,.055)
gx=-1.25
portal(gx,26.6,10.8,5.9,6.83,2.48,3.03,True)
box('pavers',gx,26.6,6.83,10.78,5.87,.05)
for s in (-1,1):
    for x in (-9.12,-3.42,3.42,9.12):
        box('ashlar',x,s*6.27,6.91,.51,.82,.54)
        box('coping',x,s*6.28,7.37,.26,.83,.09)
    # The way up to the upper gate on the city side, and the cheek stone.
    for i in range(32):
        x=s*(13.8+.35625*(i+.5))
        h=7.765-(i+1)*7.67/33
        box('granite',x,-3.38,-.23,.35625,5.34,h+.23)
        box('ashlar',x,-3.38,h-.076,.368,5.33,.086)
    beam('ashlar',(s*13.76,-6.02,7.99),(s*25.24,-6.02,.44),.252,4)
    box('ashlar',s*25.2,-6,-.12,.53,.53,1.01)
    beam('ashlar',(s*25.2,-6,.84),(s*25.2,-6,1.05),.25,8,True)
    # Six smaller stairs from the adjacent wall, terminating on an open landing.
    for i in range(6):
        x=s*(13.8+(i+.5)*.352)
        box('granite',x,2.673,6.19,.352,6.8,(6-i)*1.565/7+.01)
    for y,width in [(-4.63,2.84),(1.7,7.51)]:
        box('brick',s*13.55,y,7.765,.5,width,1.37)
        box('coping',s*13.55,y,9.135,.59,width,.083)
    for y in (-3.18,-1.99):
        box('wood',s*13.56,y,7.74,.63,.16,2.14)
    box('cinnabar',s*13.56,-2.585,9.84,.7,1.6,.25)
    box('tile',s*13.56,-2.585,10.09,1.44,2.04,.13)
    for k in range(-5,6):
        beam('slate',(s*12.8,-2.585+k*.18,10.23),(s*14.32,-2.585+k*.18,10.23),.061,6,True)
    box('brick',0,5.785*s,7.765,27.6,.58,1.27)
    box('coping',0,5.785*s,9.035,27.75,.65,.099)
    if s>0:
        for i in range(21):
            panel('black',1.27*(i-10),6.09,8.5,.22,.29)


def battlement(x,y,z,width,count):
    box('brick',x,y,z,width,.6,.81)
    pitch=width/count
    for i in range(count):
        a=x+pitch*(i+.5)-width/2
        box('brick',a,y,z+.81,pitch-.11,.6,.32)
        box('coping',a,y,z+1.13,pitch-.051,.69,.072)
        for s in (-1,1):
            for offset in (-.31,0,.31):
                panel('iron',a+pitch*offset,y+s*.302,z+(.18 if offset==0 else .57),.19,.23)


# Straight western connection and eastern road span, outside joins fixed by OSM.
# Tie wall at 7.35/8.31; platform width 4.3 at each cut.
for start,end,north,bottom in [(-32.91,-25.2,7.35,-.36),(-25.2,-13.8,7.35,-.36),
                               (13.8,25.2,7.13,-.36),(25.2,30,7.13,-.36),
                               (30,54.5,7.13,4.88),(54.5,62.65,8.31,-.36)]:
    south=-.71 if abs((start+end)/2)<26 else north-4.3
    if start in (25.2,30):
        south=1.44
    mid=(start+end)/2
    box('granite',mid,(north+south)/2,bottom,end-start,north-south,6.2-bottom)
    box('flags',mid,(north+south)/2,6.19,end-start,north-south,.034)
    if start==30:
        for y in (north,south):
            box('ashlar',mid,y,4.87,end-start+.01,.15,.67)
            box('coping',mid,y,6.07,end-start,.21,.123)
    # Do not run parapets across the two entrances to the semicircular walk.
    if not abs(mid)<25.2:
        battlement(mid,north-.3,6.22,end-start,round((end-start)/3.2))
for left,right,north in [(-25.2,-23.19,7.35),(-19.01,-13.8,7.35),
                         (13.8,15.91,7.13),(19.9,25.2,7.13)]:
    battlement((left+right)/2,north-.3,6.22,right-left,round((right-left)/3.2))
for x in (-28.91,42.25,58.5):
    y,width=(3.15,7.75) if x<0 else ((1.52,24.55) if x<50 else (4.1,8.16))
    for j in range(1+round(width/1.6)):
        box('coping',x-width/2+j*width/round(width/1.6),y,6.2,.083,.082,.91)
    for z in (6.54,7.07):
        box('coping',x,y,z,width,.073,.075)


def flag(x,y,z,a,blue=False):
    beam('cinnabar',(x,y,z),(x,y,z+3.38),.038)
    beam('gold',(x,y,z+3.38),(x,y,z+3.55),.052)
    def at(u,v):
        return x+u*cos(a)-.1*sin(7*u)*sin(a),y+u*sin(a)+.1*sin(7*u)*cos(a),z+3.17-v-.14*u
    for i in range(10):
        u,v=i*.091,(i+1)*.091
        face('indigo' if blue else 'iron',[at(u,0),at(v,0),at(v,1.14),at(u,1.14)])
        for h,k in [(0,-.077),(1.14,.079)]:
            face('red',[at(u,h),at(v,h),at(v,h+k*(i%2+1)),at(u,h+k)])
        face('red',[at(.91,u*1.25),at(.91,v*1.25),at(.98,v*1.25),at(1.027,u*1.25)])


# The northern brick barbican has *two* parapets. Keep a continuous walk
# surface between them and preserve horizontal masonry courses around the bend.
ox,oy=-1.75,6.95
for s in (-1,1):
    limit=acos((5.4+s*.5)/21.85)
    def at(t,r,z):
        return ox+s*r*cos(t),oy+r*sin(t),z
    def surface(m,a,b,r0,r1,z):
        flat(m,[at(a,r0,z),at(b,r0,z),at(b,r1,z),at(a,r1,z)])
    def band(m,a,b,r,z,h):
        face(m,[at(a,r,z),at(b,r,z),at(b,r,h),at(a,r,h)],[(r*a,z),(r*b,z),(r*b,h),(r*a,h)])
    for i in range(60):
        a,b=i*limit/60,(i+1)*limit/60
        surface('pavers',a,b,17.23,21.85,6.22)
        surface('coping',a,b,17.17,17.73,7.49)
        surface('coping',a,b,21.18,21.91,7.45 if i%6!=5 else 6.96)
        for r in (17.23,21.85):
            band('brick',a,b,r,-.32,7.49 if r<18 else 6.96)
            band('granite',a,b,r+(.041 if r>18 else -.041),-.32,.59)
        band('brick',a,b,17.68,6.22,7.49)
        band('brick',a,b,21.23,6.22,6.96)
        band('coping',a,b,17.17,7.38,7.49)
        if i%6!=5:
            for r in (21.23,21.85):
                band('brick',a,b,r,6.96,7.39)
                band('coping',a,b,r+(.044 if r>21.5 else -.044),7.39,7.45)
            if i%6 in (0,4):
                t=a if i%6==0 else b
                face('brick',[at(t,r,z) for r,z in [(21.23,6.96),(21.85,6.96),(21.85,7.45),(21.23,7.45)]])
            if i%6==2:
                for r in (21.868,21.21):
                    band('black',a+.005,b-.005,r,6.59,6.87)
        if i%9==4:
            band('black',a+.003,b-.003,21.871,1.85,4.76)
            band('coping',a+.002,a+.004,21.879,1.85,4.76)
        if i in (7,28,49):
            flag(*at(a,20.94,6.22),.45*s,True)
            x,y,z=at(a,20.52,6.23)
            box('iron',x,y,z,.4,.32,.015)
            for j in range(7):
                box('coping',x+(j-3)*.06,y,z+.014,.019,.32,.009)
        flat('soil',[at(a,17.28,.075),at(b,17.28,.075),(ox,oy,.075)])
    x0=gx+s*5.4
    # Wedge at gate abutment, with a short flight up to the canopy.
    for i in range(4):
        q=(i+.5)*.37
        box('brick',x0+s*q,25.66,.076,.37,3.95,6.805-.162*i)
    # Buttress between the curved wall and the rectangular gate, set back
    # slightly from the brick end wall to avoid self-intersecting faces.
    p=at(limit,21.85,.025)
    edge=(x0+s*.56,29.31,.025)
    box('brick',x0+s*.247,28.155,-.19,.619,2.31,7.07)
    face('brick',[p,edge,(*edge[:2],6.88),(*p[:2],6.88)])
    inner=at(limit,17.23,.078)
    flat('soil',[(ox,oy,.075),inner,(gx,23.65,.075)])
    box('brick',x0+s*.35,28.66,6.88,.8,1.18,.63)
    box('coping',x0+s*.35,28.66,7.51,.92,1.27,.09)
    box('brick',x0-s*.15,29.22,6.87,.4,.55,.56)
    for x in (16.5,18.5,20.5):
        flag(x*s,.24,6.22,.33)
    box('flags',s*14.4,-7.37,.014,22.5,2.75,.066)
    box('flags',s*25.99,-2.93,.01,1.58,6.11,.082)

# The five dark openings of Oseongji under the canopy.
box('brick',gx,29.19,6.88,10.8,.71,.91)
box('coping',gx,29.19,7.79,10.93,.79,.068)
for i in range(-2,3):
    x=gx+i*1.41
    box('coping',x,29.565,6.92,.94,.085,.79)
    beam('ashlar',(x,29.59,7.315),(x,29.65,7.315),.315,16,True)
    beam('black',(x,29.65,7.315),(x,29.67,7.315),.218,16,True)
for s in (-1,1):
    for y in (24.7,28.56):
        beam('cinnabar',(gx+3.42*s,y,6.88),(gx+3.42*s,y,8.53),.171,10)
        box('jade',gx+3.42*s,y,8.33,.63,.55,.21)
    box('wood',gx+3.42*s,26.63,8.53,.32,4.4,.28)
    box('jade',gx,26.63+s*1.93,8.53,7.25,.35,.26)
box('brick',gx,23.97,6.88,10.8,.6,.59)
box('coping',gx,23.97,7.47,10.9,.72,.091)
box('soil',-1.75,6.48,-.06,34.46,.98,.137)
# Jog between independently mapped passages instead of moving the arches.
flat('flags',[(-2.71,-22,.106),(2.71,-22,.106),(2.71,6,.106),(-2.71,6,.106)])
flat('flags',[(-2.71,6,.106),(2.71,6,.106),(1.24,23.6,.106),(-3.74,23.6,.106)])
flat('flags',[(-3.74,23.6,.106),(1.24,23.6,.106),(1.24,30.11,.106),(-3.74,30.11,.106)])


def roof(cx,cy,z,w,d,ridge,lift,flare,skirt=False):
    """Curved hip, raised tile rows, rafter tails, five seated silhouettes.
    The lower roof stops at the upper wall rather than running through it.
    """
    steps=3 if skirt else 6
    stop=.52 if skirt else 1
    small=w<7
    for side in (-1,1):
        for front in (True,False):
            half=w if front else d
            n=round(2*half/.276)
            def at(t,v,rise=0):
                x=t if front else side
                y=side if front else t
                upturn=flare*(x*y)**4*(1-v)**2
                return (cx+x*(w*(1-v)+ridge*v),cy+y*d*(1-v),
                        z+upturn+lift*(.31*v+.69*v*v)+rise)
            for i in range(n):
                a,b=2*i/n-1,2*(i+1)/n-1
                for j in range(steps):
                    u,v=stop*j/steps,stop*(j+1)/steps
                    patch=[at(a,u),at(b,u),at(b,v)]
                    if front or v<1:
                        patch.append(at(a,v))
                    face('slate',patch)
                    for edge in (a-.48/n,a+.48/n):
                        face('tile' if i%12 else 'slate',[at(edge,u),at(a,u,.079),at(a,v,.079),at(edge,v)])
                # Tile nosing and upturned fascia.
                for j,m in enumerate(('slate','iron','teal','plum')):
                    h=-j*.075
                    face(m,[at(a,0,h),at(b,0,h),at(b,0,h-.075),at(a,0,h-.075)])
                # Semi-circular clay end tiles. A break in the paint marks the
                # joint between successive round-tile courses.
                face('tile',[at(a-.48/n,0),at(a,0,.079),at(a+.48/n,0)])
                for j in range(5):
                    def tip(t):
                        return at(a+.47/n*cos(t),-.0007,.071*sin(t))
                    face('coping',[at(a,-.0007),tip(j*2*pi/5),tip((j+1)*2*pi/5)])
                # Rafter tails sit on two layers of diagonally projecting rafters.
                for u,v,dip,m in [(0,.16,-.305,'teal'),(.16,.31,-.63,'jade')]:
                    face('jade' if i%2 else 'cinnabar',[at(a,u,dip),at(b,u,dip),at(b,v,dip-.14),at(a,v,dip-.14)])
                    if i%2==0:
                        beam(m,at(a,v,dip-.12),at(a,u,dip-.021),.079,5,True)
                        end=at(a,u-.004,dip-.029)
                        beam('gold',at(a,u,dip-.024),end,.042,5,True)
                face('jade',[at(a,.16,-.44),at(b,.16,-.44),at(b,.16,-.64),at(a,.16,-.64)])
                face('wood',[at(a,.31,-.77),at(b,.31,-.77),at(b,.46,-1),at(a,.46,-1)])
            if front:
                for x in (-1,1):
                    for j in range(12):
                        u,v=stop*j/12,stop*(j+1)/12
                        beam('cream',at(x,u,.12),at(x,v,.12),.138,7)
                    beam('wood',at(x,.39,-.53),at(x,0,-.22),.194,7,True)
                    for j in range(5 if not small else 1):
                        x0,y0,h=at(x,.055+j*.048,.22)
                        size=.087 if small else .108
                        beam('slate',(x0,y0,h),(x0-.089*x,y0,h+.204),size)
                        beam('slate',(x0-.089*x,y0,h+.204),(x0+.093*x,y0,h+.39-j*.02),size*.71)
                        beam('iron',(x0+.093*x,y0,h+.39-j*.02),(x0+.18*x,y0,h+.36-j*.02),size*.6)
    if not skirt:
        def spine(t):
            return cx+t*ridge,cy,z+lift+.19+.17*t**6
        for j in range(22):
            t=j/11-1
            beam('cream',spine(t),spine(t+1/11),.222,8)
        for s in (-1,1):
            x,y,h=spine(s)
            beam('slate',(x,y,h),(x+s*.15,y,h+.31),.185)
            beam('tile',(x-.13*s,y,h+.25),(x+.24*s,y,h+.41),.123)


def hall(z,w,d,h,upper):
    # Five bays by two. Lower central bay is open at ground level.
    if upper:
        box('wood',0,0,z-.07,w*2,d*2,h-.21)
    else:
        box('wood',0,0,z+h-.46,w*2,d*2,1.19)
        for j in (-1,1):
            beam('cinnabar',(10.62*j,0,z),(10.62*j,0,z+3.2),.24,10)
        for k in range(12):
            box('jade',1.85*(k-5.5),0,z+h-.6,.24,8.31,.16)
    for side in (-1,1):
        for front in (True,False):
            a=w if front else d
            b=d if front else w
            positions=[-a,-a*.615,-a*.229,a*.229,a*.615,a] if front else [-a,0,a]
            def pos(x,t,base):
                l=side*(b+t)
                return (x,l,z+base) if front else (l,x,z+base)
            def piece(m,x,t,base,width,depth,height):
                box(m,*pos(x,t,base),width if front else depth,depth if front else width,height)
            for j,(left,right) in enumerate(zip(positions,positions[1:])):
                x=(left+right)/2
                pitch=right-left
                if upper:
                    piece('plum',x,.022,.03,pitch,.09,1.82)
                    count=(3,3,4,3,3)[j] if front else 2
                    for k in range(count):
                        u=left+(k+.5)*pitch/count
                        l=(pitch-.39)/count
                        piece('cinnabar',u,.103,.14,l,.082,1.47)
                        m='swirl' if front and side<0 else 'lotus'
                        wrap(m,[pos(u+l*t,.148,zz) for t,zz in [(-.45,.18),(.45,.18),(.45,1.57),(-.45,1.57)]])
                for k in range(4 if pitch>4.37 else 3):
                    div=4 if pitch>4.37 else 3
                    q=left+k*pitch/div
                    # Each pack has crossed arms, a vertical axis and projecting beak.
                    for i,m in enumerate(('jade','teal','jade','teal')):
                        e=.22+i*.242
                        level=h-1.39+i*.213
                        piece(m,q,e,level,.161,.68+.41*i,.159)
                        piece('plum' if i%2==0 else 'jade',q,e,level+.08,.47+i*.13,.26,.131)
                        beam('jade',pos(q,e*2+.138,level-.065),pos(q,e*2+.391,level+.21),.076,4,True)
                    piece('jade',q,1.78,h-.51,.66,.162,.188)
                    piece('gold',q,1.9,h-.472,.075,.093,.061)
            for x in positions:
                if not front and abs(x)>0:
                    continue
                beam('cinnabar',pos(x,.105,.07),pos(x,.105,h-.68),.225,10)
                piece('teal',x,.115,h-1.67,.47,.5,.19)
                piece('cinnabar',x,.115,h-1.49,.53,.59,.14)
                if not upper:
                    piece('ashlar',x,.115,0,.67,.68,.27)
            for t,base,height,m in [(.1,h-1.57,.23,'jade'),(.11,h-1.33,.054,'gold'),
                                    (.12,h-.49,.18,'teal'),(1.72,h-.35,.18,'cinnabar'),
                                    (1.81,h-.18,.15,'jade')]:
                piece(m,0,t,base,2*a+.38,.24,height)
                if m in ('jade','cinnabar') and height>=.18:
                    points=[pos(q,t+.126,l) for q,l in [(-a,base),(a,base),(a,base+height),(-a,base+height)]]
                    face('paintedBeam',points,[(0,0),(a,0),(a,1),(0,1)])


hall(7.765,10.62,4.08,3.83,False)
roof(0,0,11.62,14.32,6.98,5.12,3.61,1.06,True)
hall(12.23,9.74,3.98,3.49,True)
roof(0,0,15.88,13.1,6.28,6.55,3.19,1.13)
roof(gx,26.63,8.95,5.43,3.31,2.51,1.47,.55)
# North side only. The lettering is laid out right-to-left when seen from +Y.
box('wood',0,5.951,13.83,4.26,.21,1.39)
panel('Janganmun',0,6.063,13.86,4.21,1.33)

mesh=bpy.data.meshes.new('Janganmun')
mesh.from_pydata(verts,[],faces)
for mat in materials.values():
    mesh.materials.append(mat)
mesh.polygons.foreach_set('material_index',ids)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
obj=bpy.data.objects.new('Janganmun',mesh)
bpy.context.collection.objects.link(obj)
scene=bpy.context.scene
scene.world=bpy.data.worlds.new('Morning')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.53,.68,.89,1)
bpy.ops.object.light_add(type='SUN',location=(39,62,75))
sun=bpy.context.object
sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy=4.03
sun.data.angle=.053
# Soft bounce in the recessed eaves and vaults for a standalone still.
for x,y,z,power,span,aim in [(0,17,10.2,550,9,(0,2,12)),(0,1,1.8,94,3,(0,1,5.74)),
                            (gx,26.6,1.8,72,3,(gx,26.6,5.5)),(14,-18,7,810,12,(0,0,9))]:
    bpy.ops.object.light_add(type='AREA',location=(x,y,z))
    lamp=bpy.context.object
    lamp.data.energy=power
    lamp.data.shape='DISK'
    lamp.data.size=span
    lamp.rotation_euler=(Vector(aim)-lamp.location).to_track_quat('-Z','Y').to_euler()
    lamp.data.color=(1,.849,.61)


def camera(name,eye,target,lens):
    bpy.ops.object.camera_add(location=eye)
    cam=bpy.context.object
    cam.name=name
    cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    return cam


camera('Court',(-1.25,23.17,1.82),(0,0,8.95),18.27)
camera('Vault',(0,-5.62,1.73),(-.68,6.51,5.27),16.52)
camera('City',(-8,-53,2.75),(0,1,8.5),29)
camera('Bridge',(31,50,25),(19,3,6),21)
scene.camera=camera('North',(22,66,26),(0,9.43,7.76),30.26)
scene.render.engine='CYCLES'
scene.cycles.samples=16
scene.cycles.use_denoising=False
scene.render.resolution_x,scene.render.resolution_y=1440,810
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/Jangan.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/jangan.glb'),export_image_format='JPEG',
                          export_jpeg_quality=92,export_cameras=False,export_lights=False)
