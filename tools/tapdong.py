"""Four public buildings south of Hanbom. Run from the project root in Blender 4.3.
Building outlines derived from © OpenStreetMap contributors, ODbL 1.0.
Coordinates in metres in the campus frame, written as east, south, up.
"""
import bpy as b
import numpy as np
from math import pi, sin, cos, hypot
from mathutils import Vector
from pathlib import Path

b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
scene=b.context.scene
scene.unit_settings.system='METRIC'
rng=np.random.default_rng(412)
mats={}
spans={}
y,x=np.indices((384,384))
def material(name,hex,rough=.55,metal=.06,pattern=None,span=(6,6)):
    m=b.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    tint=np.array(list(bytes.fromhex(hex)))/255
    color=[*(tint**2.2),1]
    m.diffuse_color=color
    shader.inputs['Base Color'].default_value=color
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if pattern is not None:
        im=b.data.images.new(name,384,384,alpha=False)
        rgba=np.ones((384,384,4),dtype='f')
        rgba[:,:,:3]=np.clip(pattern[:,:,None]*tint,0,1)
        im.pixels.foreach_set(rgba.ravel())
        im.pack()
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=im
        m.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
    mats[name]=m
    spans[name]=span

for name,color in dict(steel='687887',white='eeefe9',metal='9aa4ab',dark='313e48',ink='142437',
    copper='9b6047',timber='713b2e',ochre='cd912f',mustard='b0a238',gold='e2ae48',
    leaf='597142',moss='36523c',pine='253f37',brick='ab3831',blue='204976',red='b82e36',
    solar='213651',grey='637078',warm='9a958d',charcoal='464544',yellow='f7c639').items():
    material(name,color)
# Thin panel grooves, colour variation at the tile scale, and aggregate.
for name,color,span in [('granite','e0e1dc',(5.6,6.8)),('basalt','98948d',(7.2,5.2)),
                        ('stone','d1d0c8',(6.4,4)),('slate','7a898f',(5.2,4.5)),
                        ('pavers','c1b9ae',(3,3)),('roof','919a9c',(3.6,12))]:
    tone=rng.normal(1,.029,x.shape)+rng.normal(0,.019,(6,6))[y//64,x//64]
    tone[(x%64==0)|(y%64==0)]*=.63
    tone[(x%64==1)|(y%64==1)]*=1.06
    material(name,color,pattern=tone,span=span)
for name,color in [('glaze','51777e'),('marine','265683'),('glass','456677'),
                   ('blind','719092'),('darkglass','294353')]:
    reflections=.83+.18*y/384+.075*np.sin(x*.024+y*.018)+.04*np.cos(y*.092)
    reflections[(y%32<2)]*=.82
    material(name,color,.18,.31,reflections,(5.2,3.6))

V,F,I,UV,slots=[],[],[],[],[]
def face(m,*points):
    coords=[(a,-d,z) for a,d,z in points]
    i=len(V)
    V.extend(coords)
    F.append(tuple(range(i,i+len(points))))
    if m not in slots:slots.append(m)
    I.append(slots.index(m))
    p,q,r=map(Vector,coords[:3])
    n=(q-p).cross(r-p)
    axis=max(range(3),key=lambda i:abs(n[i]))
    u,v=spans[m]
    UV.extend([((d if axis==0 else a)/u,(d if axis==2 else z)/v) for a,d,z in points])

def flush(name):
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(V,[],F)
    for m in slots:mesh.materials.append(mats[m])
    mesh.polygons.foreach_set('material_index',I)
    mesh.uv_layers.new().data.foreach_set('uv',[u for uv in UV for u in uv])
    ob=b.data.objects.new(name,mesh)
    scene.collection.objects.link(ob)
    for data in (V,F,I,UV,slots):data.clear()

def prism(m,points,z,h):
    low=[(*p,z) for p in points]
    top=[(*p,z+h) for p in points]
    face(m,*top[::-1])
    face(m,*low)
    for i in range(len(points)):
        face(m,low[i],low[i-1],top[i-1],top[i])

def box(m,a,d,z,w,l,h):
    prism(m,[(a-w/2,d-l/2),(a+w/2,d-l/2),(a+w/2,d+l/2),(a-w/2,d+l/2)],z,h)

def rod(m,p,q,r,n=7):
    a,c=Vector(p),Vector(q)
    axis=(c-a).normalized()
    i=axis.orthogonal().normalized()*r
    j=i.cross(axis)
    u=i
    for k in range(1,n+1):
        v=cos(2*pi*k/n)*i+sin(2*pi*k/n)*j
        face(m,a+u,a+v,c+v,c+u)
        u=v

def sign(text,a,d,z,size,m='ink',angle=pi):
    font=b.data.curves.new(text,'FONT')
    font.font=b.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',check_existing=True)
    font.body=text
    font.size=size*2.52
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.extrude=.046
    font.resolution_u=3
    ob=b.data.objects.new(text,font)
    ob.data.materials.append(mats[m])
    scene.collection.objects.link(ob)
    ob.location=(a,-d,z)
    ob.rotation_euler=(pi/2,0,angle)
    ob.select_set(True)
    b.context.view_layer.objects.active=ob
    b.ops.object.convert(target='MESH')
    ob.select_set(False)

# A facade is positioned by its outward compass direction and baseline.
def facade(side,line):
    dx,dy={'N':(0,-1),'S':(0,1),'E':(1,0),'W':(-1,0)}[side]
    def element(m,a,z,w,h,depth=.09,reveal=.04):
        # Rectangular window assemblies track the exact tilted OSM edge.
        start=len(V)
        value=line(a) if callable(line) else line
        p=(value if dx else a)+dx*reveal
        q=(value if dy else a)+dy*reveal
        box(m,p,q,z,depth if dx else w,w if dx else depth,h)
        if callable(line):
            for i in range(start,len(V)):
                u,v,t=V[i]
                if dx:u+=line(-v)-value
                if dy:v-=line(u)-value
                V[i]=(u,v,t)
    def window(a,z,w,h,n=1,k=1,m='glaze',frame='steel'):
        element('dark',a,z,w,h,.12,.031)
        element(m,a,z+.091,w-.17,h-.18,.045,.077)
        for i in range(1,n):element(frame,a-w/2+i*w/n,z,.055,h,.058,.112)
        for i in range(1,k):element(frame,a,z+h*i/k,w,.051,.058,.112)
        element(frame,a,z,w+.08,.08,.24,.096)
    return element,window

def plant(a,d,z):
    box('basalt',a,d,z,2.8,1.45,1.2)
    for k in range(7):box('dark',a,d-.75,z+.18+k*.13,2.58,.095,.068)
    box('metal',a,d,z+1.18,2.89,1.52,.12)

def solar(a,d,z,w):
    for off in [-.37,0,.37]:
        for e in [-1.9,1.9]:box('steel',a+w*off,d+e,z,.144,.144,1.3)
    box('dark',a,d,z+1.3,w,5.9,.14)
    for i in range(round(w)):
        for j in (-1,0,1):
            box('solar',a-w/2+(i+.5)*w/round(w),d+j*1.92,z+1.44,w/round(w)-.044,1.87,.055)

# 471670541. The tall bar occupies the back of the postal complex.
# A two-storey L-shaped base wraps around the post office forecourt.
post=[(8.7,116.4),(30,116.3),(30.2,154.1),(63.7,153.9),(63.9,172),(9.1,172.3)]
prism('basalt',post,-.38,8.68)
box('granite',36.4,163.13,8.3,54.54,18.1,23.1)
box('stone',36.4,163.13,31.4,54.82,18.27,.31)
box('roof',36.4,163.13,31.71,53.76,17,.08)
box('granite',39,160,31.75,9,10,2.37)
box('stone',12,166,31.75,5.4,8,1.86)
for a,w,z in [(55.8,13.2,31.76),(26.1,19,31.76),(39.3,8.5,34.12)]:solar(a,156.9,z,w)
for a in (21,25,29,48,52,56):plant(a,168,31.79)
for a in (12,17,44,58):
    rod('steel',(a,166,31.8),(a,166,36),.046)
N,W=facade('N',154.08)
for a,w,n in [(55.9,.85,1),(53.6,1.05,1),(51.8,1.05,1),(50.1,1.05,1),
              (41.9,3.61,3),(37.1,1.12,1),(10.1,.97,1)]:
    W(a,9.1,w,18.84,n,10,'darkglass')
    for j in range(4):N('glaze',a,11.25+j*3.78,w-.15,1.27,.047,.115)
for j in range(5):
    z=9.4+3.78*j
    W(60.78,z,5.57,2.21,4,1,['glaze','blind','darkglass','glaze','glass'][j])
    for a in (33.45,29.54,25.76,24,19.68,17.84,15.83,14.38):
        W(a,z,.89,2.24,1,2,'darkglass' if int(a+j)%3 else 'glass')
W(41.9,29.5,3.56,1.22,3)
W(23.5,26.4,1.3,5.06,1,3,'glaze')
sign('서수원우체국',53.05,153.92,29.79,1.92)
sign('경인지방우정청',17.4,153.92,29.79,1.81)
# Red accent stands in for the postal emblem, without a copied logo.
for i in range(3):
    N('red',60.87-.24*i,29.11+.34*i,2-.31*i,.26,.19,.162)
N,W=facade('N',lambda a:154.1-(a-30.2)*.2/33.5)
for j in range(2):
    for a in (34.7,39.2,43.7,48,51.8,55.6,59.4):
        W(a,1+j*4,2.4,2.05,2,1,'glass')
W(49.5,.29,10.14,3.33,7,1,'darkglass')
box('slate',48,152.74,3.61,23.8,3.27,.49)
for a in [37,42,55,59]:box('stone',a,151.56,.03,.57,.63,3.63)
# Roofed staff entrance, recessed horizontal window returns.
for side,line in [('E',63.67),('W',9.13)]:
    E,A=facade(side,line)
    A(162.61,9.03,1.48,22.18,1,10)
    for j in range(5):
        A(156.72,9.4+3.78*j,5.22,2.21,4,1,'glaze' if j!=2 else 'darkglass')
        if j in (1,4):A(168.41,9.4+3.78*j,6.47,2.21,6,2,'blind')
    for j in range(2):
        for a in range(156,172,3):A(a,.98+j*4,1.35,1.92,2)
S,B=facade('S',172.18)
for j in range(7):
    for i in range(9):
        B(12.64+5.95*i,1.3+3.91*j,4.8,2.11,3,1,['glass','glaze','blind'][(i+j)%3])
# Postal sorting wing, lower apron and stepped roof profile.
box('granite',19.46,135.35,8.3,21.12,37.86,1.62)
for lo,hi,z1,z2 in [(116.4,127,9.9,15.65),(127,154.22,15.65,15.65)]:
    face('roof',(8.84,lo,z1),(8.84,hi,z2),(30.11,hi,z2),(30.11,lo,z1))
    for a in (8.84,30.11):
        face('stone',(a,lo,9.71),(a,hi,9.71),(a,hi,z2),(a,lo,z1))
for a in np.linspace(9.1,30,12):
    rod('metal',(a,116.5,9.97),(a,127,15.7),.053)
for side,line in [('E',lambda a:30+(a-116.3)*.2/37.8),('W',lambda a:8.7+(a-116.4)*.4/55.9),('N',lambda a:116.4-(a-8.7)*.1/21.3)]:
    e,w=facade(side,line)
    for a in (range(11,30,3) if side=='N' else range(119,154,4)):
        for j in range(2):w(a,1.12+j*4,1.67,2.1,2,1,'glass')
    if side!='N':
        for d in (131,136,141,146,151):w(d,11,3.07,1.83,3,1,'blind')
box('granite',26.5,149,8.29,10.54,10.16,10.78)
e,w=facade('N',143.92)
e1,w1=facade('E',31.77)
for z in (10.04,14.22):
    w(26.66,z,9.47,2.16,7)
    w1(148.07,z,7.95,2.16,6)
for a in (34,37,59,62):box('white',a,139,.083,.092,13,.014)
for i in range(5):box('stone',49.5,150.8+.34*i,.053,12,1.6,.085*i+.08)
flush('Seosuwon Post Office and regional postal administration')

# 302048380. The broad north curtain wall and recessed balcony stack
# match the elevation visible behind the school's outdoor stage.
power=[(-14.3,179.3),(-13.9,140.6),(-52.5,140.3),(-52.8,178.9)]
prism('stone',power,-.4,18.84)
box('granite',-23.89,141.11,0,19.7,1.66,21.25)
box('granite',-51.31,146,0,2.47,11.78,20.99)
box('stone',-41.39,142,20.32,21.77,4.5,.93)
box('slate',-33.26,159.4,18.44,38.2,37.03,.23)
box('granite',-29,156,18.66,10,15,3.66)
for d in (151,156,161,166):plant(-43,d,18.67)
for a in (-34,-21):solar(a,171,18.67,11)
N,W=facade('N',140.25)
W(-41.99,2.4,15.96,15.81,12,12,'marine','steel')
W(-41.99,.3,14.65,2,10,1,'darkglass')
W(-31.51,1.11,2.34,16.98,2,9,'marine')
for j in range(5):
    z=.47+j*3.48
    W(-26.11,z,2.2,2.98,2,1,'darkglass')
    N('basalt',-26.11,z,2.26,.15,.72,.36)
    for k in range(3):N('steel',-26.11,z+.19+.32*k,2.32,.045,.06,.293)
    for k in (-1,0,1):N('steel',-26.11+k,z+.05,.044,.9,.06,.295)
    W(-16.32,z+.91,3.26,.57,2)
    W(-51.21,z+.81,.68,1.06)
N('dark',-39.55,1,10.6,.27,2.4,1.2)
N('slate',-39.55,3.27,9.7,.29,2.61,1.27)
for a in (-36,-43):box('steel',a,138.12,0,.23,.24,3.5)
sign('한국전력',-29.96,140.05,19.22,1.86,'blue')
for i in range(4):
    N('red',-25.39-.15*i,18.72+.25*i,1.56,.19,.15,.19)
W(-22.87,19.08,2.27,1.46,2)
for a in (-36.6,-40.4,-44.2,-48):
    box('basalt',a,145.6,18.38,.37,.4,2.07)
box('slate',-15.87,159,1,4.1,29.4,15.8)
for side,line in [('E',lambda d:-13.82 if 144.3<=d<=173.7 else -13.9-(d-140.6)*.4/38.7),
                  ('W',lambda d:-52.5-(d-140.3)*.3/38.6),
                  ('S',lambda a:178.9+(a+52.8)*.4/38.5)]:
    e,w=facade(side,line)
    at=158.89 if side!='S' else -33.2
    w(at,1,28.49,15.74,20,12,'marine')
    for j in range(5):
        for k in range(3):e('steel',at,3.03+j*3.08+k*.24,28.85,.058,.42,.31)
    for s in (-1,1):
        for j in range(5):w(at+16.2*s,1.18+3.23*j,1.57,1.81,1,2,'glass')
# Parking court on the north elevation.
for j in range(11):
    for d in (117,132):box('white',-49.3+j*2.64,d,.082,.093,5.15,.016)
for a in (-49.4,-23):
    for d in (114.45,134.55):box('white',a,d,.082,1.38,.11,.016)
flush('KEPCO')

# 302048381. Three-storey testing centre, projecting glass lobby and
# a narrow faceted corner. The polygon follows the map, frontage is inferred.
hrd=[(-98.9,125.8),(-78.1,125.2),(-69.8,129.3),(-67.7,106.7),(-99.5,106.2)]
prism('stone',hrd[::-1],-.46,13.08)
prism('roof',hrd[::-1],12.62,.12)
for a in (-95,-91,-87):plant(a,119,12.76)
box('stone',-75.7,118,12.72,6.35,7.2,2)
# A continuous blue-green curtain wall, spandrel strips and openable sashes.
N,W=facade('N',106.07)
W(-88.73,.36,17.67,11.45,11,3,'blind','ink')
for j in range(3):
    for k in range(3):N('dark',-88.73,3.16+3.71*j+.21*k,17.65,.055,.06,.148)
    for i in range(11):
        N('darkglass',-96.77+i*1.607,3.23+j*3.71,1.47,.25,.06,.149)
N('metal',-88.73,11.82,18.65,.22,1.36,.59)
sign('HRDK 한국산업인력공단',-89.7,105.69,12.59,1.31,'blue')
W(-76.95,.22,5.42,9.99,4,6,'glass')
W(-77.01,.09,4.17,2.89,4,1,'darkglass','metal')
N('metal',-76.99,3.02,6.54,.21,3.8,1.76)
for i in range(16):
    def arch(k,d):
        return (-80.25+k*6.48/16,d,3.18+.69*sin(k*pi/16))
    face('glaze',arch(i,102.22),arch(i+1,102.22),arch(i+1,106.08),arch(i,106.08))
    for d in (102.22,104.16,106.07):rod('metal',arch(i,d),arch(i+1,d),.053)
for a in (-80.14,-73.9):
    box('steel',a,102.58,0,.134,.134,3.2)
for j in range(6):
    t=j/6
    a=-74.12+6.36*t
    d=106-2.23*t
    edge=(a+1.06,d-2.23/6)
    face('blind',(a,d,.14),(*edge,.14),(*edge,14.24),(a,d,14.24))
    rod('steel',(a,d,.12),(a,d,14.26),.066)
    for k in range(15):
        z=.26+k*.99
        rod('dark',(a,d,z),(*edge,z),.043,4)
face('glaze',(-67.76,103.77,.14),(-67.76,106.73,.14),(-67.76,106.73,14.24),(-67.76,103.77,14.24))
face('slate',(-67.76,103.77,14.24),(-67.76,106.73,14.24),(-74.12,106,14.24))
for side,line in [('E',lambda d:-67.7-(d-106.7)*2.1/22.6),
                  ('W',lambda d:-99.5+(d-106.2)*.6/19.6),
                  ('S',lambda a:125.8-(a+98.9)*.6/20.8)]:
    e,w=facade(side,line)
    for j in range(3):
        for i in range(4):
            t=(109.54 if side!='S' else -96.52)+4.61*i
            w(t,1.08+j*3.82,3.41,2.07,3,1,'glaze')
# Two ranks of bay markings and the entrance portal.
for k in range(11):
    for d in (88.75,100.3):
        if abs(-96.5+k*2.64+77)>3:box('white',-96.5+k*2.64,d,.09,.09,5.1,.02)
for a in (-98,-96,-94):rod('metal',(a,85.45,.02),(a,85.45,8.28),.059)
for a in (-71.21,-74.39):box('stone',a,84.39,-.06,.42,.84,2.81)
box('stone',-72.8,84.37,2.74,3.85,1,.88)
sign('한국산업인력공단',-72.8,83.81,3.18,.504,'blue')
flush('HRDK')

# 471670542. Suwon Climate Change Experience Education Centre.
# South-facing warm-colour panels, planted vertical screen and small turbine.
eco=[(-110.5,150.6),(-77.7,151),(-77.9,167.4),(-110.7,167.1)]
prism('basalt',eco,-.45,10.55)
prism('roof',eco,10.1,.15)
box('stone',-84.4,154.87,10.23,6.57,5.93,1.08)
for a in (-105,-101):plant(a,155,10.24)
for j,col in enumerate(('copper','timber','copper','ochre','timber','copper','timber',
                        'ochre','copper','ochre','timber','copper','ochre','copper')):
    a=-110.7+j*2.35
    slope=.85 if j%3==1 else -.48 if j%3==0 else .25
    nxt=.85 if (j+1)%3==1 else -.48 if (j+1)%3==0 else .25
    face(col,(a,167.42,.03),(a+2.35,167.42,.03),(a+2.35+nxt,167.42,10.13),(a+slope,167.42,10.13))
for j in range(1,6):box('warm',-94.23,167.431,j*1.69,32.9,.03,.028)
e,w=facade('S',167.44)
for a in (-108,-104.44,-100.86,-93.82):w(a,.33,.91,7.76,1,6,'blind','metal')
e('dark',-85.25,3.09,14.81,4.31,1.19,.58)
a,g=facade('S',168.68)
g(-85.1,3.39,14.26,3.72,12,4,'blind','metal')
g(-85.11,.07,14.18,3.05,12,1,'glass','metal')
g(-89.41,.12,4.57,2.8,4,1,'darkglass','metal')
a('charcoal',-85.22,3.15,14.84,.14,1.03,.49)
sign('수원시 기후변화체험교육관',-86.87,167.57,8.53,.96,'white',0)
sign('두드림',-80.18,167.57,8.56,1.14,'pine',0)
sign('Suwon Climate Change Education Center',-86.88,167.58,7.97,.42,'white',0)
e('pine',-97.02,.18,3.54,11.26,1.52,1.43)
for k in range(36):
    for j in range(9):
        e(rng.choice(['leaf','moss','moss','pine']),-98.56+.388*j,.28+.308*k,.38,.305,.21,rng.uniform(2.19,2.32))
for a in (-98.85,-95.18):e('metal',a,.15,.14,11.47,1.73,1.48)
e('white',-97,11.51,3.9,.14,3.7,.47)
rod('metal',(-97,167.8,11.55),(-97,167.8,13.47),.078)
for i,col in enumerate(('red','gold','marine')):
    t=i*pi*2/3
    face(col,(-97,167.9,13.43),(-97+1.37*cos(t),167.9,13.43+1.37*sin(t)),
         (-97+.53*cos(t+.39),167.9,13.43+.53*sin(t+.39)))
for side,line in [('N',lambda a:150.6+(a+110.5)*.4/32.8),
                  ('E',lambda d:-77.7-(d-151)*.2/16.4),
                  ('W',lambda d:-110.5-(d-150.6)*.2/16.5)]:
    p,w=facade(side,line)
    if side=='W':
        for i in range(27):p('steel',151.13+i*.59,.23,.09,9.61,.23,.14)
    for i in range(3):
        for j in range(2 if side!='N' else 5):
            w((-107.21 if side=='N' else 153.43)+5.28*j,1+i*3.08,3.09,1.36,3)
# Slatted fence, outdoor canopy with bright pipes and the approach paving.
for a in np.arange(-109.7,-94.01,.31):
    box('timber',a,175.38,.01,.186,.117,1.62)
for z in (.21,1.41):box('dark',-101.97,175.38,z,16,.16,.084)
box('pavers',-85.41,174.54,.022,14.67,11.58,.06)
box('pavers',-89.4,184.31,.022,3.79,8.07,.06)
for j in range(26):box('yellow',-89.41,170.46+j*.68,.081,.29,.652,.018)
box('slate',-73.2,164.01,3.38,8,9,.18)
for a in (-76.46,-72.93,-69.83):
    for d in (160,164,168):box('white',a,d,.01,.19,.19,3.38)
for j,col in enumerate(('ochre','brick','blue','yellow')):
    a=-75.69+j*1.57
    for off in (0,.98):
        rod(col,(a+off,166.9,0),(a+off,166.9,2.71),.057)
    rod(col,(a,166.9,2.71),(a+.98,166.9,2.71),.057)
    box('metal',a+.5,166.92,.58,.66,.28,.35)
flush('DoDream')

b.data.orphans_purge(do_recursive=True)
b.ops.export_scene.gltf(filepath=str(Path('public/tapdong.glb').resolve()),export_image_format='AUTO')
b.ops.wm.save_as_mainfile(filepath=str(Path('tools/Tapdong.blend').resolve()),compress=True)
