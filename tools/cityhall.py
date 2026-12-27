"""Build Suwon City Hall at metric scale. Run blender -b -t 4 -P tools/cityhall.py.
Schematic plan derived from © OpenStreetMap contributors, ODbL 1.0.
u follows Hyowon-ro east, v is toward the south forecourt, h is up.
"""
from math import pi,sin,cos,sqrt,hypot
from mathutils import Vector
import os
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
V,F,M,UV=[],[],[],[]
materials={}
scales={}
rng=np.random.default_rng(1905)
angle=.313
S,C=sin(angle),cos(angle)


def point(u,v,h):
    return (C*u-S*v,-S*u-C*v,h)


def mat(name,tint,rough=.68,emit=0,metal=0,pattern=None,scale=8):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    color=[*[(v/255)**2.2 for v in bytes.fromhex(tint)],1]
    shader.inputs['Base Color'].default_value=color
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if emit:
        shader.inputs['Emission Color'].default_value=color
        shader.inputs['Emission Strength'].default_value=emit
    if pattern is not None:
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        im=bpy.data.images.new(name,len(pattern),len(pattern),alpha=False)
        pixels=np.ones((len(pattern),len(pattern),4),dtype=np.float32)
        pixels[:,:,:3]=np.clip(pattern/255,0,1)
        im.pixels.foreach_set(pixels.ravel())
        im.pack()
        tex.image=im
        m.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
        if emit:
            m.node_tree.links.new(tex.outputs['Color'],shader.inputs['Emission Color'])
    materials[name]=m
    scales[name]=scale


for name,color in dict(ink='1f2c38',trim='b8b9b2',stone='898987',dark='383f49',
                        blue='195080',cream='d6cdc2',white='eff2e9',red='a53a31',
                        gold='f5ae2d',paving='a29283',track='4a4441',black='172026').items():
    mat(name,color)
mat('steel','a9bdc8',.33,.05,.4)
mat('lit','fff4d8',.43,1.9)
mat('sky','cbebfa',.24,.77)
mat('screen','2462a9',.34,.54)
mat('amber','f1ab41',.35,.85)
mat('sign','164a85',.37,.23)
mat('glass','74a3ad',.18,.18,.29)
mat('tinted','407181',.18,.17,.28)
mat('clear','8ba9ae',.17,.17,.21)
for name,tint in dict(green='25776e',brass='8b7750',trunk='594432',brick='964f3c').items():
    mat(name,tint)

y,x=np.indices((512,512))
noise=rng.normal(1,.042,(512,512))
for k in (8,32,128):
    noise+=rng.normal(0,.018,(k,k))[y*k//512,x*k//512]
def grid(name,base,nx,ny,scale,strength=.31,glow=0,metal=0):
    values=noise.copy()
    values*=(1-strength*((x%(512//nx)<2)|(y%(512//ny)<2)))
    values+=.044*((x%(512//nx)==2)|(y%(512//ny)==2))
    mat(name,'ffffff',.52,glow,metal,values[:,:,None]*base,scale)

grid('panels',[202,195,187],8,8,8,.26)
grid('sandstone',[178,169,164],8,8,8,.31)
grid('roof',[138,147,151],16,2,6,.32)
grid('platform',[124,102,77],2,16,5,.31)
grid('plaza',[181,167,151],8,8,6,.45)
mat('asphalt','ffffff',.87,0,0,noise[:,:,None]*[80,78,75],8)
mat('lawn','ffffff',.84,0,0,(noise[:,:,None]**2.4)*[123,136,71],5)
# A tile of irregular paired leaf shadows at roughly 4–10 cm intervals.
leaves=noise.copy()
for k in (12,54,95):
    layer=rng.normal(0,.215,(k,k))
    leaves+=layer[(y*k//512)%k,((x*k+y*k//3)//512)%k]
leaves=np.clip(leaves,.31,1.81)
for name,base in [('leaf',[76,108,47]),('sage',[98,119,62]),('pine',[52,81,49])]:
    mat(name,'ffffff',.83,.03,0,leaves[:,:,None]*base,4)
windows=np.zeros((512,512,3))
windows[:]=[84,147,163]
windows*=np.clip(.57+.55*y/512+.16*np.sin(x/120+y/35),.25,1.3)[:,:,None]
windows[(x%64<4)|(y%128<4)]=[36,48,52]
windows[(x%64==4)|(y%128==4)]=[150,173,175]
windows[y%128>112]*=.68
mat('curtain','ffffff',.19,.15,.36,windows,14.4)
ids=list(materials)


def quad(m,points,w=None,h=None,offset=0):
    a,b,c=map(Vector,points[:3])
    w=(b-a).length if w is None else w
    h=(c-b).length if h is None else h
    n=len(V)
    V.extend(point(*p) for p in points)
    F.append(range(n,n+len(points)))
    M.append(ids.index(m))
    UV.extend([((offset+u)/scales[m],v/scales[m]) for u,v in [(0,0),(w,0),(w,h),(0,h)][:len(points)]])


def box(m,u,v,z,w,d,h):
    a,b=u-w/2,u+w/2
    c,e=v-d/2,v+d/2
    top=z+h
    quad(m,[(a,c,top),(a,e,top),(b,e,top),(b,c,top)])
    quad(m,[(a,c,z),(b,c,z),(b,e,z),(a,e,z)])
    for x0 in [a,b]:
        quad(m,[(x0,c,z),(x0,e,z),(x0,e,top),(x0,c,top)][::1 if x0==a else -1])
    for depth in [c,e]:
        quad(m,[(a,depth,z),(b,depth,z),(b,depth,top),(a,depth,top)][::1 if depth==e else -1])


def link(m,a,b,r,n=8):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()*r
    v=axis.cross(u)
    p=u
    for i in range(1,n+1):
        q=cos(2*i*pi/n)*u+sin(2*i*pi/n)*v
        quad(m,[a+p,a+q,b+q,b+p])
        p=q


def column(m,u,v,z,h,r=.4,n=10):
    link(m,(u,v,z),(u,v,z+h),r,n)


def text(label,u,v,z,size,m='ink',rot=0):
    f=bpy.data.curves.new(label,'FONT')
    f.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',check_existing=True)
    f.body=label
    f.align_x='CENTER'
    f.size=size*1.62
    f.extrude=.021
    f.resolution_u=3
    ob=bpy.data.objects.new(label,f)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(materials[m])
    ob.location=point(u,v,z)
    ob.rotation_euler=(pi/2,0,-angle+rot)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob.select_set(False)


def panel(m,a,b,v,h1,h2):
    quad(m,[(a,v,h1),(b,v,h1),(b,v,h2),(a,v,h2)])


def disk(m,u,v,z,r,n=28):
    for i in range(n):
        a,b=2*pi*i/n,2*pi*(i+1)/n
        quad(m,[(u,v,z),(u+r*cos(a),v+r*sin(a),z),(u+r*cos(b),v+r*sin(b),z)][::-1])


def facade(lo,hi,v,z,height,width=1.6):
    count=round((hi-lo)/width)
    w=(hi-lo)/count
    side=1 if v>-31 else -1
    box('dark',(lo+hi)/2,v,z,hi-lo,.2,height)
    for j in range(count):
        x=lo+j*w+w/2
        pane=rng.choice(['glass','tinted','clear','steel'],p=[.41,.31,.21,.07])
        panel(pane,x-w*.478,x+w*.478,v+side*.111,z+.054,z+height-.054)
    box('trim',(lo+hi)/2,v,z-.074,hi-lo+.2,.52,.084)


def roof(x,v,z,w,d):
    box('roof',x,v,z,w,d,.04)
    for sign in (-1,1):
        box('trim',x,v+sign*(d/2-.16),z,w,.32,.53)
        box('trim',x+sign*(w/2-.16),v,z,.32,d,.54)


def solar(x,v,z,w,d):
    box('stone',x,v,z,w,d,.17)
    for i in range(round(w/1.8)):
        k=w/round(w/1.8)
        a=x-w/2+i*k
        quad('ink',[(a,v-d/2,z+.89),(a+k-.03,v-d/2,z+.89),
                    (a+k-.03,v+d/2,z+.19),(a,v+d/2,z+.19)])
    for i in range(1,6):
        box('steel',x,v-d/2+i*d/6,z+.89-i*.70/6,w,.038,.022)


# OSM 656614689. Stone office slab, cylindrical end cores and recessed band windows.
box('panels',-6,-18.25,0,86.6,21.5,23)
box('sandstone',-6,-22.5,0,104,9.45,22.88)
roof(-6,-18.25,23,86.6,21.5)
for x in [-53.8,41.7]:
    column('panels',x,-13.67,0,23,3.2,32)
    disk('stone',x,-13.67,23,3.2,32)
    box('panels',x,-17,0,6.4,5,22.9)
    for h in range(1,23):
        column('trim',x,-13.67,h,.032,3.23,32)
    for i in range(4):
        box('dark',x,-23,2+i*4.45,9,5,1.7)
for i in range(5):
    for lo,hi in ([(-46,34)] if i>=3 else [(-46,-28),(16,34)]):
        facade(lo,hi,-7.49,.91+i*4.35,1.63)
    facade(-46,34,-29.05,.91+i*4.35,1.75)
for a in [-34,21]:
    solar(a,-14,23.07,20,6.2)
for a in [-14,0]:
    solar(a,-22,23.07,12,7)
for l,x in [('수  원  시',-24),('수 원 시 의 회',14)]:
    text(l,x,-7.29,20.52,2.96,'brass')
for i in range(5):
    x=-5+(i-2)*2.6
    column('steel',x,-8.3,23,7.8 if i==2 else 6.8,.047)
    h=29.1+(i==2)
    for j in range(6):
        a,b=j/6,(j+1)/6
        def flag(t,z):
            return x+1.94*t,-8.3+.17*sin(t*7),z-t*.36
        quad(['white','white','white','red','green'][i],
             [flag(a,h),flag(b,h),flag(b,h-1.25),flag(a,h-1.25)])
    if i==2:
        for k in range(16):
            def emblem(t,r):
                return x+.97+r*cos(t),-8.11,h-.84+r*sin(t)
            quad('red' if k<8 else 'blue',[emblem(0,0),emblem(k*pi/8,.33),emblem((k+1)*pi/8,.33)])

# East-west annex 656614690. Projecting curtain-wall wings and recessed light well.
box('panels',-7,-58,0,101,14.5,42.1)
box('curtain',-7,-65.4,14,97,.26,28)
box('curtain',-8,-50,0,83,3.5,12)
box('clear',-9,-48.06,12,14,.21,29.8)
for x in range(-15,-2):
    box('steel',x,-47.95,13,.10,.8,29)
for lo,hi in [(-50.6,-16),(-3,36)]:
    w=hi-lo
    x=lo+w/2
    for u in np.linspace(lo+1,hi-1,5):
        column('steel',u,-43,0,15,.76)
    box('curtain',x,-46.5,13,w,9.8,29.1)
    box('steel',x,-46.5,42.12,w+.65,10.4,.22)
    for i in range(8):
        h=13+4.11*i
        box('glass',x,-41.6,h,w,.34,1.11)
        box('steel',x,-41.51,h,w,.51,.095)
        if i<7:
            box('tinted',x,-41.58,h+1.13,w,.21,2.93)
            box('trim',x,-41.41,h+3.15,w,.22,.064)
    for j,u in enumerate(np.linspace(lo,hi,round(w/1.46)+1)):
        box('steel',u,-41.21,13,.10,.77,30.28)
        if j%3==0:
            box('clear',u,-41.54,14,.1,.14,28)
        if j>0:
            for row in range(7):
                if rng.random()<.45:
                    box('clear',u-.716,-41.29,16.09+4.11*row-rng.random(),1.32,.07,1.05)
    for v in range(-50,-41):
        for u in [lo,hi]:
            box('steel',u,v,13,.36,.11,29)
    for i in range(6):
        h=4+i*4.12
        box('curtain',x,-43.05,h,w,3.16,.85)
box('curtain',-9.5,-45,13,13,7.0,16.3)
box('trim',-9.5,-44.93,29.3,13,7.29,.62)
roof(-7,-58,42.1,101,14.5)
for x in [-44,-14,21]:
    box('steel',x,-60,42.15,8,4,1.74)
    for i in range(6):
        column('dark',x+i*1.21-3,-60,43.9,.16,.49)
        disk('ink',x+i*1.21-3,-60,44.06,.48)
for j in range(7):
    column('trim',-8+j*.78,-58,42,5+(j==3)*4,.097)
for x in [-24,9]:
    for h in [5.1,9.25]:
        box('curtain',x,-38,h,5,18,3.13)
        box('steel',x,-38,h,5.35,18,.42)
        box('steel',x,-38,h+3.16,5.35,18,.22)

# Front terrace and deep entrance portal.
box('panels',-5,6,0,46,27,10.18)
box('panels',-3,10,0,55,21,9.2)
for x in (-20.7,14.7):
    box('panels',x,25,0,15.5,10,9.22)
    for j in (-1,0,1):
        box('sandstone',x+j*1.77,30.12,1.07,1.1,.4,3.31)
        box('tinted',x+j*1.77,30.35,1.21,.88,.08,2.95)
        box('cream',x+j*1.77,30.32,1.06,1.16,.45,.15)
    for x1 in [x-6.64,x+6.64]:
        box('sandstone',x1,27,0,2.32,6,6.41)
for x in [-30.6,24.6]:
    for v in range(2,21,2):
        box('tinted',x,v,1.31,.19,1.33,3.28)
        box('trim',x,v,1.21,.22,1.45,.12)
for x in [-57.6,43.6]:
    for i in range(9):
        box('curtain',x,-58.6,1.12+i*4.37,.2,4.42,2.28)
for i in range(3):
    facade(-51,39,-65.44,.91+i*4.35,2.35)

box('panels',-3,25.38,5.81,20.17,9.76,3.41)
box('sandstone',-3,23.26,5.72,20,6.55,.12)
box('curtain',-3,20.74,0,19.9,.55,5.71)
box('steel',-3,21.14,2.76,19.9,.37,.24)
for x in [-10.6,-6.5,-2.4,1.7,5.8]:
    box('steel',x,21.17,.26,.72,.09,.1)
    box('white',x,21.28,1.54,.21,.066,.32)
    box('lit',x,24.62,5.6,2.79,.38,.15)
    box('lit',x,28.7,5.6,2.79,.38,.15)
for x in [-7.24,-5.9,-3.13,-1.76,.96,2.33]:
    box('steel',x,21.23,.72,.056,.082,1.15)
box('blue',-3,21.34,3.12,9.8,.21,1.14)
text('수원시청   Suwon City Hall',-3,21.54,3.44,.77,'white')

for i in range(15):
    box('trim',-12.6+i*1.37,21.1,0,.1,.23,5.71)
box('white',-3,30.45,6.15,21.21,.42,2.85)
text('수원을 새롭게 시민을 빛나게',-3,30.79,6.95,2.27,'blue')
for x in [-13.4,7.4]:
    box('blue',x,30.79,6.24,.36,.17,2.67)
roof(-3,14.63,9.23,51.45,29.1)
box('platform',-3,18.47,9.31,50.64,21,.16)
box('panels',-4,7.74,9.46,28,24,4.28)
facade(-17.91,9.91,19.79,10.16,1.94)
solar(-4,13.62,13.77,27.9,11.96)
for i in range(6):
    for x in [-22,14]:
        box('trim',x,1.9+i*2.2,9.61,3,1.92,1.87)
        box('dark',x,1.9+i*2.2,11.5,2.7,1.68,.06)
# Garden, portico and bus-width lanes derived from OSM 656614691–696.
leaf_normals={}
def foliage(u,v,z,w,h,m):
    center=Vector(point(u,v,z))
    start=len(V)
    n=9
    def leaf_ring(a):
        return [(u+cos(b)*r*cos(a),v+sin(b)*r*cos(a),z+h*sin(a))
                for b,r in [(2*i*pi/n,w*rng.uniform(.88,1.10)) for i in range(n)]]
    prev=leaf_ring(-1.5)
    for a in [-.6,.16,.79,1.5]:
        new=leaf_ring(a)
        for i in range(n):
            quad(m,[prev[i],prev[i-1],new[i-1],new[i]])
        prev=new
    for i in range(start,len(V)):
        normal=Vector(V[i])-center
        normal.z*=w/h
        leaf_normals[i]=normal.normalized()


def tree(u,v,k):
    column('trunk',u,v,.1,k*2.3,k*.255)
    for i in range(8):
        a=i*pi*.76
        x=u+cos(a)*1.53*k
        y=v+sin(a)*1.45*k
        z=(2.65+i*.16)*k
        link('trunk',(u,v,k*1.36),(x,y,z),.102*k,6)
        foliage(x,y,z,k*1.66,k*1.14,rng.choice(['leaf','sage','pine']))
    foliage(u,v,4.14*k,k*2.2,k*1.21,'leaf')


def arch(x,v,width,length,z):
    def p(t,v):
        return x+width*.5*sin(t),v,z+.84*cos(t)
    for k in range(12):
        a,b=pi*(k/12-.5),pi*((k+1)/12-.5)
        quad('glass',[p(a,v),p(b,v),p(b,v+length),p(a,v+length)])
        for y in np.linspace(v,v+length,5):
            link('steel',p(a,y),p(b,y),.046,5)
    for sign in [-1,1]:
        box('trim',x+sign*width/2,v+length/2,z-.32,.21,length,.38)


box('plaza',0,0,-.55,132,157,.605)
box('asphalt',-2,55,.055,25,48,.022)
box('asphalt',0,65,.055,121,6,.016)
for x in [-61,60]:
    box('asphalt',x,4,.05,6,124,.03)
    for i in range(39):
        box('white',x,-58+3.16*i,.08,.117,1.14,.017)
for x in [36,-42]:
    box('asphalt',x,8,.056,29,28,.023)
    disk('stone',x,9,.1,5)
    disk('lawn',x,9,.12,4.7)
    tree(x,9,1.55)
    box('lawn',x,42,.07,29,38,.09)
    box('lawn',x,73,.07,29,9,.08)
    for j in range(3):
        for i in range(3):
            tree(x-8+j*8+rng.uniform(-1,1),30+12*i,rng.uniform(1.5,2.18))
    for j in range(10):
        foliage(x-13+j*2.8,60,.73,1.74,.8,'leaf')
box('panels',-2,62,.08,9.2,25,.16)
box('lawn',-2,62,.23,8.65,24.4,.09)
disk('stone',-2,46,.125,6.44)
disk('lawn',-2,46,.141,6.26)
tree(-2,44,.96)
for i in range(6):
    box('white',-2,49+i*1.62,.34,1.11,.94,.08)
    for x in [-6.3,2.3]:
        foliage(x,63+i*2.06,.76,1.37,.77,'leaf')
for x in [6.81,-10.85]:
    for i in range(8):
        box('white',x-3.44+i*.98,76.06,.084,.52,2.65,.015)
    for a in [x-3.57,x+3.57]:
        box('white',a,56,.085,.14,36,.011)
    box('white',x,58,.089,.2,3,.015)
    for sign in [-1,1]:
        link('white',(x+sign*.7,57.8,.094),(x,56.43,.094),.117)
for x in [13.74,19.2,-17.2,-22.5]:
    column('panels',x,67,0,3.72,1.66,24)
    disk('stone',x,67,3.72,1.66,24)
    box('ink',x,68.65,.35,.88,.08,2.96)
    for i,k in enumerate('수원시청'):
        text(k,x,68.74,2.71-.68*i,.52,'white')
for x in [-19.8,16.3]:
    for i in range(7):
        foliage(x,39+i*3,.95,1.81,1.02,'sage')
    for z in [37,60]:
        column('dark',x,z,0,4.21,.1)
        for t in [-1,1]:
            link('dark',(x,z,3.45),(x+.69*t,z,4.2),.063)
            box('lit',x+.69*t,z,4.2,.43,.43,.42)
            box('dark',x+.69*t,z,4.62,.5,.5,.12)
arch(-3,22,6,16,3.6)
for x in [-5.87,-.13]:
    box('sandstone',x,37.26,0,.5,1.14,3.51)
arch(3.24,61.35,4.17,7,3.24)
for y in [61.47,68.13]:
    column('steel',1.37,y,0,3.25,.143)
    box('green',1.74,y,.23,.71,.92,1.27)
    box('ink',1.74,y+.49,1,.54,.07,.33)
box('blue',2.12,68.4,2.55,2.53,.18,.53)
text('주차장   ↑',2.12,68.55,2.69,.4,'white')
box('cream',-6.1,65,.3,2.21,3.32,2.45)
box('curtain',-6.1,65,1.05,2.3,3.48,1.42)
box('green',-6.1,65,2.55,2.82,3.83,.44)
for x in [-8.4,3.25]:
    box('gold',x,63.43,.09,.47,.5,1)
    box('white',x,63.43,1.14,.14,.14,2.16)
    for j in range(3):
        box('red',x,63.43,1.22+j*.7,.15,.15,.33)
for x in [-22,17]:
    for j in range(6):
        foliage(x+2.05*j-3,72,.59,1.36,.6,'leaf')

mesh=bpy.data.meshes.new('Suwon City Hall')
mesh.from_pydata(V,[],F)
for m in materials.values():
    mesh.materials.append(m)
mesh.normals_split_custom_set_from_vertices([leaf_normals.get(i,(0.,0.,0.)) for i in range(len(V))])
mesh.polygons.foreach_set('material_index',M)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(UV,dtype=np.float32).ravel())
obj=bpy.data.objects.new('Suwon City Hall',mesh)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.join()
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/CityHall.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/cityhall.glb'),export_image_format='JPEG',export_jpeg_quality=86)
