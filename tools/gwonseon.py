"""Build Gwonseon-gu Office and Public Health Center at metric scale. Run blender -b -t 4 -P tools/gwonseon.py.
Schematic plan derived from © OpenStreetMap contributors, ODbL 1.0.
u follows Homaesil-ro east, v is toward the south forecourt, h is up.
"""
from math import pi,sin,cos
from mathutils import Vector
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
V,F,M,UV=[],[],[],[]
materials={}
scales={}
rng=np.random.default_rng(302048377)
angle=-.18
S,C=sin(angle),cos(angle)


def point(u,v,h):
    return (C*u-S*v,-S*u-C*v,h)


def mat(name,tint,rough=.68,emit=0,metal=0,pattern=None,scale=8):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    color=[*[(v/255)**2.2 for v in bytes.fromhex(tint)],1]
    m.diffuse_color=color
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


y,x=np.indices((512,512))
noise=rng.normal(1,.042,(512,512))
for k in (8,32,128):
    noise+=rng.normal(0,.018,(k,k))[y*k//512,x*k//512]
def grid(name,base,nx,ny,scale,strength=.31,glow=0,metal=0):
    values=noise.copy()
    values*=(1-strength*((x%(512//nx)<2)|(y%(512//ny)<2)))
    values+=.044*((x%(512//nx)==2)|(y%(512//ny)==2))
    mat(name,'ffffff',.52,glow,metal,values[:,:,None]*base,scale)


# Procedural materials. All grids repeat in model metres.
for name,color in dict(ink='17313c',slate='48555a',silver='a9b7bd',stone='978f83',
                       grey='7f8c92',charcoal='252a30',ivory='e0e3dd',white='f9f9ee',
                       yellow='ecba4c',teal='008e93',deep='044584',coral='b7343e',
                       ochre='da9a4c',amber='f2b967',wood='73523b',cream='d6cba8',
                       black='16191b',brass='a07f51',silverblue='6f8d9f').items():
    mat(name,color)
mat('steel','becacc',.26,.025,.52)
mat('letters','104381',.32,.14,.14)
mat('light','ffedd0',.62,1.62)
grid('cladding',[208,205,198],8,16,11.2,.28)
grid('granite',[198,188,176],8,8,6.4,.41)
grid('sandstone',[218,197,169],8,16,9.6,.26)
grid('brick',[148,99,90],8,16,3.2,.30)
grid('shale',[107,99,98],8,8,5.6,.32)
grid('roof',[153,159,163],16,2,9,.28)
grid('zinc',[86,88,90],4,4,3.4,.22)
grid('terracotta',[175,62,48],8,8,6,.24)
grid('gold',[231,169,87],4,8,7.2,.21)
grid('plaza',[180,163,141],8,8,5.6,.47)
tiles=noise.copy()
tiles[(x%32<1)|(y%64<2)]*=.72
tiles[(((x//32)+(y//64))%5==0)]*=.81
mat('block','ffffff',.64,0,0,tiles[:,:,None]*[193,147,108],5.4)
asphalt=noise+rng.normal(0,.07,(512,512))
mat('asphalt','ffffff',.85,0,0,asphalt[:,:,None]*[100,99,96],9)
mat('topsoil','ffffff',.82,0,0,asphalt[:,:,None]*[105,84,57],5)
mat('lawn','ffffff',.83,0,0,(asphalt[:,:,None]**2)*[121,142,70],7.5)
cells=np.clip(.74+.18*np.cos(x/125+y/194),0,1)
cells[(x%32<2)|(y%32<2)]=1.42
cells[(x%256<3)|(y%256<3)]=2.36
mat('pv','ffffff',.23,0,.27,cells[:,:,None]*[55,70,104],4)
for k,base in [('glaze',[112,146,145]),('glass',[67,97,107]),('blind',[150,165,156]),
               ('marine',[85,128,146]),('lobby',[46,75,82])]:
    shade=.8+.19*np.sin(.013*x+.6+np.sin(y/128))+.08*np.sin(y/28)+y/1680
    if k!='lobby':
        shade*=np.where(y%8==0,.86,1)
        shade[y%256<4]*=.69
    mat(k,'ffffff',.21,.10,.24,base*shade[:,:,None],4.4)
leaves=noise.copy()
for n in (22,67,110):
    leaves+=rng.normal(0,.163,(n,n))[y*n//512,((x+y//2)*n//512)%n]
for k,b in [('sage',[104,129,67]),('pine',[51,83,56]),('leaf',[71,104,44]),
            ('bloom',[169,77,80])]:
    mat(k,'ffffff',.81,.02,0,np.clip(leaves[:,:,None],.22,1.76)*b,3.25)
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
    v=u.cross(axis)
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
    f.align_y="CENTER"
    f.size=size*2.47
    f.extrude=.018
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



leaf_normals={}
def foliage(u,v,z,w,h,m):
    center=Vector(point(u,v,z))
    start=len(V)
    n=8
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



def building(name):
    """Keep the site in editable sections, one material group per mesh."""
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(V,[],F)
    for item in materials.values():
        mesh.materials.append(item)
    mesh.polygons.foreach_set('material_index',M)
    mesh.uv_layers.new().data.foreach_set('uv',np.asarray(UV,dtype=np.float32).ravel())
    if leaf_normals:
        mesh.normals_split_custom_set_from_vertices([leaf_normals.get(i,(0,0,0)) for i in range(len(V))])
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    for a in (V,F,M,UV,leaf_normals):
        a.clear()


def windows(x,y,z,w,h,n,m='glaze',vent=False):
    """South facade window bank, with recessed gaskets and upper lights."""
    box('slate',x,y,z,w+.19,.22,h+.12)
    pitch=w/n
    for i in range(n):
        a=x-w/2+pitch*i
        glass=rng.choice([m,m,m,'blind']) if m!='lobby' else m
        panel(glass,a+.04,a+pitch-.04,y+.119,z+.078,z+h-.032)
        if i:
            box('ivory',a,y+.142,z+.031,.051,.057,h-.051)
    for u in [x-w/2,x+w/2]:
        box('ivory',u,y+.146,z,.089,.099,h)
    for k in [z+.05,z+h-.022]:
        box('silver',x,y+.158,k,w,.11,.062)
    if vent:
        box('ivory',x,y+.155,z+h*.33,w,.111,.092)
        box('ivory',x,y+.155,z+h*.072,w,.1,.057)
        for i in range(n):
            a=x-w/2+pitch*(i+.5)
            box('silver',a,y+.148,z+h*.081,.045,.066,h*.25)
            if i%3==0:
                panel('ink',a+.026,a+pitch*.43,y+.167,z+h*.11,z+h*.304)


def rooftop(x,v,z,w,d):
    box('roof',x,v,z,w-.32,d-.32,.05)
    for sign in [-1,1]:
        box('cladding',x,v+sign*(d/2-.115),z,w,.23,.51)
        box('cladding',x+sign*(w/2-.12),v,z,.24,d,.51)
        box('silver',x,v+sign*(d/2-.115),z+.51,w+.15,.34,.063)
        box('silver',x+sign*(w/2-.12),v,z+.51,.32,d+.06,.065)


def rear(x,v,z,w,h):
    box('zinc',x,v,z,w,.19,h)
    panel('glass',x-w*.48,x+w*.48,v-.108,z+.094,z+h-.086)
    for u in np.arange(x-w/2+1.31,x+w/2-.5,1.31):
        box('silver',u,v-.11,z,.067,.09,h)
    box('ivory',x,v-.14,z+h*.33,w,.15,.061)


def condenser(x,v,z):
    box('silver',x,v,z,2.04,1.28,1.4)
    for s in [-1,1]:
        disk('slate',x+s*.48,v,z+1.415,.405,12)
    for i in range(6):
        box('grey',x,v+.66,z+.15+.17*i,1.76,.05,.08)


def panels(x,v,z,w,d,rise):
    """Panel rack facing Homaesil-ro."""
    for u in np.linspace(x-w/2+.4,x+w/2-.4,round(w/3)):
        link('steel',(u,v+d/2,z),(u,v-d/2,z+rise),.052,5)
        column('slate',u,v-d/2,z,rise,.08,5)
    for i in range(2):
        y0=v+d*.5*(1-i)
        y1=y0-d/2
        z0=z+.08+rise*i/2
        z1=z0+rise/2-.026
        for u in np.arange(x-w/2,x+w/2-.08,1.6):
            end=min(u+1.561,x+w/2)
            quad('pv',[(u,y0,z0),(end,y0,z0),(end,y1+.034,z1),(u,y1+.034,z1)])
    for y,h in [(v-d*.5,z+rise),(v+d*.5,z)]:
        box('steel',x,y,h,w,.094,.105)


def logo(x,v,z,r):
    box('teal',x,v,z-r,r*2,.12,2*r)
    box('deep',x,v+.081,z-r*.27,2*r,.07,1.27*r)
    for k in range(12):
        a,b=k/6-1,(k+1)/6-1
        link('white',(x+r*a,v+.142,z+r*(.29*sin(3*a)-.12)),
             (x+r*b,v+.142,z+r*(.29*sin(3*b)-.12)),r*.09,5)


def railing(x,v,z,w):
    for u in np.linspace(x-w/2,x+w/2,round(w/1.15)+1):
        column('steel',u,v,z,1.04,.035,5)
    for h in [.21,.46,.71,1.04]:
        box('steel',x,v,z+h,w,.055,.055)


# District office. The ground footprint follows way 302048377, with
# the third floor drawn back on both ends per the published floor plans.
CEN=6.72
box('cladding',9.25,43,0,121.5,22,8.86)
box('granite',9.27,43,0,121.72,22.15,.56)
box('cladding',71.68,34.5,0,36.6,20,10.21)
rooftop(71.68,34.5,10.21,36.6,20)
box('cladding',CEN,47.45,8.86,71.8,13.18,4.52)
rooftop(CEN,47.45,13.38,71.8,13.18)
rooftop(9.25,36.4,8.86,121.5,8.81)
box('granite',CEN,40.65,8.8,14.88,15.9,6.51)
rooftop(CEN,40.65,15.31,14.88,15.9)
for sign in [-1,1]:
    # Paired stair cores break up the long front elevation.
    u=CEN+sign*37.12
    box('gold',u,49.32,0,6.23,10.21,13.62)
    box('silver',u,49.32,13.62,6.42,10.38,.13)
    windows(u,54.44,6.31,2.65,1.53,2,'glaze')
    windows(u,54.44,.85,2.65,2.66,2,'glaze')
    x0=CEN+sign*22.15
    box('zinc',x0,54.05,9.17,23.6,.18,2.98)
    for j in range(4):
        x=CEN+sign*(13.14+j*5.79)
        # Vertical two-storey slot, wider window above and a recessed
        # dark spandrel on the lintel.
        box('shale',x,54.079,5.06,2.73,.18,3.52)
        windows(x,54.18,.67,2.67,3.48,2)
        windows(x,54.19,4.26,2.67,3.31,2,vent=True)
        box('zinc',x,54.19,7.77,1.12,.15,1.14)
        windows(x,54.22,9.26,4.05,2.61,3,'blind',True)
        box('silver',x,54.36,9.12,4.26,.42,.10)
        box('shale',x+sign*2.34,54.044,12.94,1.57,.132,.36)
    for j in range(3 if sign<0 else 4):
        x=CEN+sign*(43.7+j*5.18)
        windows(x,54.04,.74,3.22,3.06,2)
        windows(x,54.04,5.02,3.22,2.61,2,vent=True)
        box('zinc',x,54.19,7.94,.8,.11,.66)
    wing_w=17.85 if sign<0 else 22.8
    wing_c=-42.56 if sign<0 else 58.6
    rooftop(wing_c,47.48,8.86,wing_w,13.22)
    panels(CEN+sign*21.65,50.18,13.84,22.42,4.78,2.96)
    for j in range(5):
        condenser(CEN+sign*(12.6+4.33*j),43.66,13.47)
    for j in range(4):
        box('zinc',wing_c+j*2.77-4.1,45.1,8.94,1.98,4.23,.74)
    for j in range(3):
        rear(x0+sign*(j-1)*7.4,40.83,9.67,5.33,2.42)
for x in np.arange(-47.5,51,5.51):
    for h in [1.21,5.37]:
        rear(x,31.95,h,3.27,2.13)
for h in [1.23,5.42]:
    for x in [58.5,65,71.5,78,84.5]:
        rear(x,24.45,h,4.15,2.06)
for x,v in [(-51.57,43.4),(90.02,34.5)]:
    for k in range(3):
        for h in [1.1,5.3]:
            box('glass',x,v+5.35*(k-1),h,.18,3.66,2.35)
            box('silver',x,v+5.35*(k-1),h+.69,.21,3.76,.11)
windows(79.7,44.52,1.12,16.96,2.11,10)
windows(79.7,44.52,5.34,16.96,2.44,10)
# Raised central volume and front entrance.
box('ivory',CEN,54.19,0,20.51,.52,14.08)
for h,m in [(5.24,'glaze'),(9.43,'glaze')]:
    windows(CEN,54.41,h,20.24,2.5,13,m,True)
    for j in range(1,13):
        box('silver',CEN-10.12+20.24*j/13,54.49,h+2.58,.036,.08,1.4)
box('white',CEN,54.61,12.17,20.5,.4,2.21)
logo(CEN-8.99,54.91,13.19,.61)
text('수원특례시',CEN-6,54.98,13.1,.72)
text('수원을 새롭게 시민을 빛나게',CEN+3.24,54.95,13.18,.84,'deep')
box('shale',CEN,54.43,14.4,20.62,.44,1.16)
box('granite',CEN,53.32,15.55,22.72,6.2,.24)
box('ivory',CEN,56.45,15.65,22.93,.21,.2)
text('권선구청',CEN+6.78,54.86,14.92,.92,'white')
windows(CEN,54.52,.08,20.31,4.22,15,'lobby')
for x in np.arange(CEN-3.08,CEN+3.2,1.023):
    box('steel',x,54.92,.12,.091,.12,2.94)
    box('steel',x,54.99,.76,.059,.066,1.25)
box('steel',CEN,54.92,3.02,6.31,.18,.16)
box('silver',CEN,54.79,1.18,20.4,.08,.105)
box('letters',CEN-6.8,54.92,3.18,5.92,.18,.77)
text('종합민원실    ←',CEN-6.8,55.06,3.56,.46,'white')
for x in [CEN-6.05,CEN+6.05]:
    box('granite',x,58.91,0,.77,1.05,4.19)
    box('shale',x,58.91,0,.88,1.16,.37)
    box('steel',x,58.91,3.92,.95,1.23,.24)
box('gold',CEN,55.37,4.04,21.47,2.1,1.41)
box('gold',CEN,58.04,4.14,15.61,4.01,1.44)
box('amber',CEN,60.08,4.34,15.73,.21,.19)
box('ivory',CEN,60.04,5.54,15.67,.14,.077)
for x in [-5.04,18.1]:
    # Recessed exterior sconce by the covered entry.
    box('charcoal',x,54.33,3.24,.18,.31,.74)
    box('light',x,54.52,3.33,.17,.09,.54)
for sign in [-1,1]:
    for x in [CEN+sign*2.36,CEN+sign*4.64]:
        box('silver',x,54.89,.61,.074,.093,1.69)
    box('silver',CEN+sign*8.96,54.82,2.55,.32,.11,.53)
# The lettering above the visor projects from the panel fascia.
for j in range(13):
    box('silver',CEN-10.5+j*1.75,56.36,15.41,.04,.07,.27)
for i in range(9):
    x=CEN-6.73+i*1.68
    box('light',x,57.28,4.05,.66,.52,.095)
    box('light',x,55.74,3.94,.67,.51,.11)
# Rain gutter on the front roof and screened plant on the rear roof.
railing(CEN,33.11,15.75,13.7)
for x in [1.5,4.2,7.6,10.1]:
    condenser(x,36.5,15.4)
for i in range(3):
    column('steel',11+i*1.11,35,15.63,4+i,.051)
building('권선구청 • Gwonseon-gu Office')

# Public health center, OSM 302048379. The recessed red-brown ground floor
# is sheltered by a lighter stone frame and a projecting upper gallery.
box('brick',-31.6,-96.24,0,52.6,20.6,9.38)
box('sandstone',-31.6,-95.11,8.07,53,23.78,2.14)
rooftop(-31.6,-95.11,10.21,53,23.78)
box('sandstone',-38.5,-91.6,10.26,11.22,12,2.88)
rooftop(-38.5,-91.6,13.14,11.22,12)
text('권선구보건소',-38.5,-85.5,11.95,1.05,'letters')
box('sandstone',-13.8,-99.9,10.26,8.55,10,2.6)
text('권선구보건소',-9.43,-99.71,11.8,.86,'letters',pi/2)
for i in range(4):
    condenser(-53.7+i*2.25,-99,10.34)
for x in [-57.31,-5.89]:
    box('sandstone',x,-95.26,0,1.62,23.48,8.14)
for x in [-57.42,-5.78]:
    box('sandstone',x,-96.81,0,1.42,19.12,9.9)
    for i in range(4):
        for h in [1.27,5.1]:
            box('glaze',x,-101.4+i*3.21,h,1.57,2.5,2.33)
            box('silver',x,-101.4+i*3.21,h+.68,1.61,2.54,.086)
for h in [1.21,5.21]:
    for i in range(10):
        rear(-54.4+5.01*i,-106.52,h,3.24,2.32)
for i in range(14):
    u=-39.56+i*2.38
    box('brick',u,-84.79,0,.59,2.75,4.33)
    box('shale',u,-83.49,0,.69,.31,.44)
    if i<13:
        windows(u+1.21,-85.94,.81,1.62,2.74,2,'glass')
box('granite',-23.74,-84.48,3.79,32.41,3.45,.79)
box('slate',-23.74,-82.71,4.52,32.45,.08,.11)
for i in range(5):
    column('steel',-39.56+i*7.74,-83.81,4.59,3.52,.32,14)
for i in range(4):
    windows(-35.74+i*7.75,-85.94,4.63,7.16,2.75,5,'glaze',True)
railing(-23.71,-82.96,4.59,32.23)
windows(-41.73,-85.95,.5,2.92,2.94,2,'glass')
windows(-41.67,-85.95,4.74,2.81,2.48,2,'glaze',True)
# Red window bay hovering over two pairs of round, splayed supports.
HX=-49.08
box('terracotta',HX,-84.15,3.85,7.7,6.59,5.72)
box('coral',HX,-80.83,3.92,7.75,.18,.25)
windows(HX,-80.84,5.39,4.23,2.88,3,'glaze',True)
box('shale',HX,-84.18,3.75,7.56,6.48,.16)
windows(HX,-85.66,.12,7.68,3.48,5,'lobby')
for j in range(5):
    x=HX+(j-2)*1.04
    box('silver',x,-85.4,.14,.12,.16,2.62)
    if 0<j<4:
        box('steel',x+.17,-85.32,.68,.05,.1,1.28)
box('ivory',HX,-85.39,2.62,4.24,.23,.18)
for sign in [-1,1]:
    x=HX+sign*3.23
    link('steel',(x,-81.84,.09),(x+sign*.29,-81.42,3.87),.172,12)
    link('silver',(x,-81.84,.09),(x-sign*.35,-82.7,3.87),.163,12)
    column('shale',x,-81.84,.09,.25,.31,12)
# Small mullions and service information plaque next to the front doors.
box('white',HX+3.11,-85.31,1.43,.66,.16,1.1)
box('teal',HX+3.11,-85.18,2.29,.66,.13,.24)
for k in range(5):
    box('silverblue',HX+3.11,-85.18,1.56+k*.12,.41,.14,.026)
for j in range(3):
    box('light',HX+(j-1)*1.92,-82.91,3.68,.48,.36,.09)
# Blue dimensional letters are read from the parking area.
text('권 선 구 보 건 소',-17.74,-83.07,9.35,.98,'letters')
text('GWONSEON-GU PUBLIC HEALTH CENTER',-17.74,-83.05,8.59,.286,'deep')
for x in [-22.46,-40.1]:
    box('teal',x,-83.1,8.85,1.04,.16,1.04)
    box('white',x,-83,9.25,.75,.12,.19)
    box('white',x,-82.98,8.99,.19,.11,.75)
box('white',-31.8,-83.05,8.69,13.65,.24,1.31)
text('수원을 새롭게 시민을 빛나게',-31.82,-82.87,9.32,.66,'deep')
for x in [-37.33,-33.91,-30.49]:
    column('shale',x,-79.66,.07,.37,.38)
    column('steel',x,-79.66,.24,10.93,.04)
building('권선구보건소 • Public Health Center')

def flat(m,x,v,z,w,d):
    quad(m,[(x-w/2,v+d/2,z),(x+w/2,v+d/2,z),(x+w/2,v-d/2,z),(x-w/2,v-d/2,z)])


def island(x,v,w,d,mat='lawn'):
    box('granite',x,v,.093,w,d,.155)
    flat(mat,x,v,.26,w-.29,d-.29)


def lamp(x,v,h=5.1):
    column('shale',x,v,.08,.47,.16)
    column('silver',x,v,.51,h-.56,.058)
    column('ivory',x,v,h-.09,.23,.29)
    disk('steel',x,v,h+.16,.43,14)
    for j in range(12):
        a,b=2*pi*j/12,2*pi*(j+1)/12
        quad('steel',[(x+.41*cos(a),v+.41*sin(a),h+.16),
                      (x+.41*cos(b),v+.41*sin(b),h+.16),(x,v,h+.29)])


def bench(x,v):
    for i in range(5):
        box('wood',x,v+i*.14,.54,2.14,.12,.091)
    for i in range(3):
        box('wood',x,v,.73+.15*i,2.14,.092,.117)
    for sign in [-1,1]:
        box('slate',x+sign*.89,v+.3,.09,.108,.68,.43)
        box('slate',x+sign*.89,v,.5,.083,.08,.68)


def tree(x,v,k=1):
    """A low fork and flattened asymmetric pine crowns."""
    angle=rng.uniform(0,2*pi)
    root=(x+.23*k*cos(angle),v+.23*k*sin(angle),1.8*k)
    link('wood',(x,v,.1),root,.174*k,8)
    for i in range(7):
        a=angle+i*2.66
        r=(2.01-.24*i)*k
        p=(x+r*cos(a),v+r*sin(a),k*(2.88+.41*i))
        link('wood',root,p,.092*k,5)
        foliage(*p,k*rng.uniform(1.21,1.72),k*rng.uniform(.64,.94),
                rng.choice(['leaf','pine','pine','sage']))


def bays(x,v,count,step=2.62):
    for j in range(count+1):
        flat('white',x,v+j*step,.122,5.1,.087)
    for side in [-1,1]:
        flat('white',x+side*2.55,v+count*step*.5,.126,.092,count*step)


def wheelchair(x,v):
    flat('marine',x,v,.129,4.79,3.14)
    for j in range(14):
        a,b=.83+j*.34,1.17+j*.34
        def p(t):
            return (x-.24+.53*cos(t),v+.19+.53*sin(t),.14)
        link('white',p(a),p(b),.071,4)
    disk('white',x-.26,v-.74,.15,.16,9)
    for a,b in [((-.24,-.52),(-.17,.14)),((-.17,.13),(.43,.13)),((.42,.13),(.71,.64))]:
        link('white',(x+a[0],v+a[1],.14),(x+b[0],v+b[1],.14),.076,4)


def shelter(x,v,w,d):
    for side in [-1,1]:
        for u in np.linspace(x-w/2,x+w/2,4):
            box('wood',u,v+side*d*.5,.18,.16,.16,2.77)
        box('wood',x,v+side*d*.5,2.95,w+.69,.15,.22)
    for a in np.arange(x-w/2-.32,x+w/2+.42,.32):
        box('wood',a,v,3.17,.099,d+1.21,.18)
    box('roof',x,v,3.37,w+.62,d+1.05,.08)


def crossing(x,v,number):
    for i in range(number):
        flat('ivory',x+i*.84,v,.132,.39,3.22)


def arrow(x,v,sign):
    flat('ivory',x,v,.14,.24,3.51)
    z=v+sign*2.68
    quad('ivory',[(x+.95,v+sign*1.63,.149),(x-.95,v+sign*1.63,.149),(x,z,.149)])


# Forecourt north of Homaesil-ro. Keep the signed road and western bus
# stop outside this slab. The main access aligns with way 1212265733.
box('asphalt',18.5,91,-.51,169,165,.603)
flat('plaza',7.41,42,.102,127.66,37.9)
flat('block',CEN,57.42,.113,26.55,6.92)
flat('yellow',CEN,59.67,.118,24.19,.31)
flat('yellow',CEN,57.61,.121,.34,4.51)
for k in range(8):
    flat('brass',CEN-.144+.041*k,57.55,.126,.011,4.19)
for sign in [-1,1]:
    island(CEN+sign*34.4,58.1,39.66,3.18,'topsoil')
    for j in range(4):
        x=CEN+sign*(16.26+j*9.96)
        tree(x,58.08,rng.uniform(.84,1.26))
    for j in range(18):
        foliage(CEN+sign*(15.71+j*2.1),58.61,.61,1.22,.63,'sage' if j%3 else 'bloom')
    x=CEN+sign*10.54
    for v in (58.15,69.41,106.2,135.27):
        lamp(x,v)
    for v in (83,137):
        crossing(x-3.42,v,9)
# The visitor lot is OSM way 763497386. The east court meets the circular lawn.
for x in [-54.68,-43.07,-37.92,-26.21,-21.02,-9.23,-4.03,19.26,24.48,36.26]:
    bays(x,72,11)
    bays(x,108,10)
for x in [-4.03,19.26]:
    bays(x,63.51,2,3.49)
    for v in [65.26,68.75]:
        wheelchair(x,v)
for x in [-52.85,-35.44,-18.78,24.46]:
    for v in [104.32,136.22]:
        island(x,v,8.63,2.18)
        tree(x,v,.71)
        foliage(x-2.41,v,.61,1.04,.62,'leaf')
        foliage(x+2.41,v,.61,1.04,.62,'sage')
for v in [74.63,86.39,98.11,110.44,122.17,133.87]:
    for x in [-42.43,-23.25]:
        flat('yellow',x,v,.133,1.27,.089)
for v in (72,83,94,108,119):
    panels(-54.45,v+4.58,3.5,6.4,9.09,1.26)
    for dv in (1,8):
        box('silver',-54.84,v+dv,.11,.22,.31,4.06)
        box('slate',-54.84,v+dv,.13,.53,.6,.48)
        box('slate',-54.45,v+dv,3.49,6.21,.18,.28)
for x in [-62.16,97.93]:
    for v in [20,36,52,68,84,100,116,132,148]:
        flat('yellow',x,v,.113,.103,4)
for v in (12.55,147.98):
    for x in range(-53,-11,12):
        flat('yellow',x,v,.114,5,.115)
for x in (-58.1,88.74):
    lamp(x,18.66)
    lamp(x,140.81)
for x in [6.16,7.28]:
    flat('yellow',x,71.66,.135,.116,18.82)
crossing(.19,64.26,17)
crossing(.19,122.91,17)
for sign in [-1,1]:
    x=CEN+sign*3.93
    arrow(x,74.12,-sign)
    arrow(x,112.69,-sign)
    arrow(x,132.57,-sign)
    for k in range(13):
        flat('ivory' if k%2 else 'yellow',x-3.04+k*.49,118.86,.127,.5,2.61)
    # Outside curb gardens frame the center aisle.
    x=CEN+sign*6.99
    for v in (86.05,115.54):
        island(x,v,1.59,22.49,'topsoil')
        for j in range(15):
            foliage(x+rng.uniform(-.13,.13),v-9.58+j*1.37,.59,.77,rng.uniform(.39,.65),rng.choice(['sage','leaf']))
    island(x,135.86,1.58,11.83,'topsoil')
# Median flowers in the access drive, kept clear of the crossing and main doors.
island(CEN,96.19,2.74,26.07,'topsoil')
for k in range(15):
    for j in range(5):
        x=CEN-.85+.42*j
        v=84.07+k*1.69+rng.uniform(-.33,.31)
        foliage(x,v,.44+rng.uniform(-.062,.051),.55,.29,'leaf' if k%3 else 'sage')
        for t in range(5):
            a,b=rng.uniform(-.24,.24,2)
            h=rng.uniform(.65,.76)
            quad('leaf',[(x+a-.042,v+b,.49),(x+a+.035,v+b,.49),(x+a,v+b,h+.012)])
            for l in range(5):
                def petal(q):
                    return (x+a+.063*cos(q),v+b+.063*sin(q),h+.02)
                a0=2*pi*l/5
                quad('coral' if (k+j+t)%4 else 'white',
                     [(x+a,v+b,h),petal(a0-.6),petal(a0),petal(a0+.6)])
for v in [82.97,109.27]:
    column('granite',CEN,v,.09,.17,1.36,20)
    disk('topsoil',CEN,v,.27,1.28,20)
    foliage(CEN,v,.52,.81,.55,'leaf')
# Forecourt and entrance equipment. Only generic municipal wayfinding is modeled.
island(6.69,148.14,2.82,13.1,'plaza')
box('zinc',6.7,148.12,.24,2.19,3.38,1.03)
box('glass',6.7,148.12,1.27,2.17,3.32,1.36)
box('silverblue',6.7,148.12,2.63,2.66,3.9,.47)
for side in [-1,1]:
    box('gold',6.65+side*1.21,148.19,.33,.14,3.28,2.28)
    x=6.69+side*1.8
    box('ochre',x,144.9,.09,.61,.71,1.21)
    box('white',x,144.9,1.31,.104,.11,2.94)
    for k in range(3):
        box('coral',x,144.9,1.55+k*.93,.12,.13,.36)
for v in (145.04,151.1):
    box('deep',6.7,v,3.07,3.09,.28,.7)
    text('P  주차장',6.7,v+.2,3.45,.46,'white')
    text('P  주차장',6.7,v-.2,3.45,.46,'white',pi)
    for x in [5.83,7.52]:
        column('silver',x,v,.28,2.89,.078,6)
for x in [-44,-20]:
    island(x,157.37,19.8,22.22)
    for u in [-6,0,6]:
        tree(x+u,156.9,rng.uniform(1.02,1.55))
building('구청 앞마당 • Homaesil-ro approach')

# The turf circle is registered to OSM 763497846. A paved path and trees
# separate the grass from the car park. Keep the center clear for walking.
flat('lawn',67.79,106,.118,54.98,103.4)
disk('plaza',68.33,105.27,.13,28.7,72)
disk('lawn',68.33,105.27,.151,26.53,72)
for angle_index in range(13):
    a=2*pi*angle_index/13
    u,v=68.33+29.6*cos(a),105.27+29.6*sin(a)
    if u<95 and u>42:
        tree(u,v,rng.uniform(.86,1.32))
for x in [55.44,67.63,80.14]:
    bench(x,73.56)
    bench(x,137.12)
    lamp(x+1.52,71.62,4)
for x in [44.44,57.74,70.43,82.55,91.4]:
    for v in [62.44,150.23]:
        tree(x,v,rng.uniform(1.25,1.65))
flat('plaza',61.7,66,.124,68.1,2.11)
for x in [50,80]:
    bench(x,68.12)
flat('lawn',51.6,163.1,.117,73.38,15.23)
# Irregular stone monument and planted bed at the south gate.
island(22.68,160.35,11.71,6.85,'topsoil')
rock=[(-3.38,1.93),(-2.48,2.49),(-.98,2.21),(.25,2.43),(2.55,1.98),
      (3.01,1.52),(2.34,.11),(-2.53,.17),(-3.28,.94)]
for i,(u,h) in enumerate(rock):
    b,t=rock[i-1]
    def pt(u,v,h):
        return (22.67+u,v,h+.33)
    quad('granite',[pt(b,161,t),pt(u,161,h),pt(u,159.74,h*.96),pt(b,159.74,t*.96)])
    quad('granite',[pt(u,161,h),pt(b,161,t),pt(0,161,1.11)])
    quad('granite',[pt(b,159.74,t*.96),pt(u,159.74,h*.96),pt(0,159.74,1.11)])
text('수원시',21.39,161.11,2.01,.45)
text('권 선 구 청',22.88,161.11,1.24,.74)
for i in range(9):
    foliage(18.33+i*1.08,162.32,.47,.66,.47,'bloom' if i%3 else 'sage')
tree(18.31,157.8,1.38)
tree(26.12,157.18,1.56)
building('권선구청 잔디광장 • Lawn and marker')

# Clinic grounds. The west side of the car park leads to the public doors.
box('asphalt',-32.5,-60,-.41,67,108,.503)
flat('plaza',-31.7,-93.1,.106,59.1,33.3)
flat('block',-48.7,-80.83,.118,10.74,11.31)
flat('yellow',HX,-80.39,.125,.31,10.07)
for j in range(12):
    flat('ivory',HX-4.6+j*.84,-72.16,.122,.44,3.77)
for x in [-60.25,-41.85,-36.67,-25.24]:
    bays(x,-63.65,19)
for x in [-41.85,-36.67]:
    wheelchair(x,-65.41)
    flat('white',x,-67.14,.138,5,.101)
for x in [-63.86,-4.58]:
    for v in [-73.5,-57.2,-39.9,-21.2,-9.12]:
        tree(x,v,rng.uniform(.81,1.34))
for x in [-31.83,-17.28]:
    island(x,-79.1,13.97,5.71,'topsoil')
    for j in range(4):
        tree(x-4.74+j*3.16,-77.52,rng.uniform(.86,1.04))
flat('plaza',-12.79,-42.78,.115,16.62,62.3)
island(-12.82,-38.44,13.35,34.77)
for y in [-28.1,-41.6,-51.66]:
    tree(-14.95,y,1.27)
    tree(-8.75,y,.89)
shelter(-17.33,-69.47,9.3,3.56)
bench(-18.84,-70.11)
bench(-15.17,-70.11)
for x in [-53.42,-30.3]:
    for v in [-67.14,-13.02]:
        lamp(x,v,4.67)
for v in [-53.4,-26.2]:
    arrow(-51.24,v,1)
    arrow(-47.71,v,-1)
island(-37,-9.24,13.5,3.71)
for x in [-41.2,-37.4,-31.86]:
    foliage(x,-9.42,.77,1.63,.85,'sage')
# Street monument outside the south driveway.
box('letters',-43.39,-8.9,.09,1.41,.52,4.22)
box('teal',-42.55,-8.9,.09,.31,.51,4.03)
box('shale',-43.21,-8.9,.09,1.89,.77,.43)
for i,k in enumerate('권선구보건소'):
    text(k,-43.4,-8.53,3.51-i*.47,.394,'white')
box('white',-43.4,-8.51,3.92,.4,.088,.12)
box('white',-43.4,-8.5,3.78,.12,.11,.4)
for x in [-62.95,-33.24,-10.38]:
    for v in [-67.75,-14.15]:
        foliage(x,v,.79,1.18,.86,'sage')
building('보건소 앞마당 • Clinic approach')

# Parked passenger vehicles are illustrative. No plates, brand marks or people.
def parked(u,v,sign,paint,van):
    def p(x,y,h):
        return (u+sign*x,v+sign*y,h+.105)
    # Roofline, hood and boot narrow toward each end. Vehicles face along u.
    rear_end=-1.82 if van else -1.21
    top=1.79 if van else 1.49
    profile=[(-2.23,.73,.89),(-2.02,.88,1.05),(rear_end,.88,1.07),
             (-.88,.88,1.07),(.27,.88,1.04),(1.14,.87,.98),(2.07,.86,.83),(2.24,.76,.68)]
    for (x,r,h),(a,r2,h2) in zip(profile,profile[1:]):
        quad(paint,[p(x,r,h),p(a,r2,h2),p(a,-r2,h2),p(x,-r,h)])
        for b in [-1,1]:
            quad(paint,[p(x,r*b,.31),p(a,r2*b,.31),p(a,r2*b,h2),p(x,r*b,h)])
            quad('slate',[p(x,r*b,.21),p(a,r2*b,.21),p(a,r2*b,.32),p(x,r*b,.32)])
    quad(paint,[p(-2.23,-.73,.27),p(-2.23,.73,.27),p(-2.23,.73,.89),p(-2.23,-.73,.89)])
    quad(paint,[p(2.24,-.76,.24),p(2.24,.76,.24),p(2.24,.76,.68),p(2.24,-.76,.68)])
    rtop=-1.68 if van else -.72
    quad(paint,[p(rtop,.68,top),p(.4,.68,top),p(.4,-.68,top),p(rtop,-.68,top)])
    quad('glass',[p(.4,.68,top),p(1.14,.87,.99),p(1.14,-.87,.99),p(.4,-.68,top)])
    quad('lobby',[p(rtop,-.68,top),p(rear_end,-.88,1.08),p(rear_end,.88,1.08),p(rtop,.68,top)])
    for b in [-1,1]:
        quad('lobby',[p(rear_end,.88*b,1.08),p(1.14,.87*b,.99),p(.4,.68*b,top),p(rtop,.68*b,top)])
        for x,a in [(rear_end,rtop),(-.29,-.29),(1.14,.4)]:
            link('charcoal',p(x,.88*b,1.04),p(a,.68*b,top),.046,4)
        # Door seams, side sills, mirror cap and rain trim.
        for x in [-.29,1.12]:
            link('slate',p(x,.886*b,.31),p(x,.886*b,1.01),.012,4)
        for x in [-.82,.067]:
            box('steel',*p(x,.897*b,.833),.21,.044,.044)
        link('silver',p(rear_end,.889*b,1.064),p(1.14,.879*b,.981),.023,4)
        link('slate',p(-1.16,.893*b,.371),p(1.16,.893*b,.371),.023,4)
        link('steel',p(rtop,.687*b,top),p(.4,.687*b,top),.023,4)
        box(paint,*p(.81,.972*b,1.059),.19,.24,.107)
        box('charcoal',*p(.70,.976*b,1.072),.044,.201,.081)
        box('ivory',*p(2.239,.51*b,.55),.052,.43,.127)
        box('ivory',*p(2.16,.773*b,.59),.221,.105,.111)
        box('coral',*p(-2.243,.53*b,.64),.05,.39,.163)
        box('coral',*p(-2.13,.82*b,.68),.22,.105,.119)
        for x in (-1.47,1.44):
            link('black',p(x,.73*b,.346),p(x,.953*b,.346),.346,12)
            for j in range(12):
                def rim(t,r):
                    return p(x+r*cos(t),.963*b,.346+r*sin(t))
                a,t=2*pi*j/12,2*pi*(j+1)/12
                quad('black',[rim(a,.34),rim(t,.34),rim(t,.211),rim(a,.211)])
                quad('silver' if j%2 else 'grey',[rim(a,.211),rim(t,.211),rim(a,0)])
    box('charcoal',*p(2.246,0,.35),.08,.97,.17)
    box('charcoal',*p(2.246,0,.52),.079,.62,.14)
    box('steel',*p(2.265,0,.598),.07,.73,.028)
    for b in [-1,1]:
        box('ink',*p(-2.247,.413*b,.31),.057,.19,.069)
    flat('slate',u,v,.139,4.26,1.79)


vehicle_bays=[(-43.07,72,1),(-43.07,72,3),(-37.92,72,3),(-26.21,72,6),
              (-21.02,72,0),(-21.02,72,2),(-21.02,72,8),(-9.23,72,1),
              (-4.03,72,2),(-4.03,72,5),(19.26,72,1),(19.26,72,4),
              (24.48,72,1),(24.48,72,2),(36.26,72,3),(36.26,72,7),
              (-37.92,108,2),(-9.23,108,4),(19.26,108,7),(24.48,108,6),
              (-60.25,-63.65,4),(-60.25,-63.65,10),(-41.85,-63.65,3),
              (-41.85,-63.65,6),(-36.67,-63.65,3),(-25.24,-63.65,8)]
for i,(x,v,k) in enumerate(vehicle_bays):
    colors=['ivory','charcoal','white','silver','white','deep','slate','coral','grey','white']
    parked(x,v+2.62*(k+.5),1 if i%3 else -1,colors[i%len(colors)],i%4==1)
building('주차 차량 • Parked vehicles')

# The Blender file includes the same light rig and overview camera used by
# the other landmarks. Only geometry and packed materials go into the GLB.
import runpy
from pathlib import Path
root=Path(__file__).resolve().parent.parent
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools'/'Gwonseon.blend'),compress=True)
runpy.run_path(str(root/'tools'/'render_scene.py'))
# Keep the working file separated by purpose, then merge draw calls for Three.js.
bpy.ops.object.select_all(action='DESELECT')
for ob in bpy.context.scene.objects:
    if ob.type=='MESH':
        ob.select_set(True)
bpy.context.view_layer.objects.active=bpy.data.objects['권선구청 • Gwonseon-gu Office']
bpy.ops.object.join()
bpy.ops.export_scene.gltf(filepath=str(root/'public'/'gwonseon.glb'),
                          use_selection=True,export_image_format='JPEG',export_jpeg_quality=87)
