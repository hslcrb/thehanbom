"""Hwaseong Haenggung. Run blender -b -t 4 -P tools/palace.py at repository root.
Layout adapted from © OpenStreetMap contributors (ODbL 1.0).
"""
import os
from math import pi, sin, cos, atan2, hypot
import numpy as np
import bpy

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
rng=np.random.default_rng(1789)
mats={}
V,F,M,U=[],[],[],[]


def mat(name,color,texture=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bsdf=m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value=[*[(v/255)**2.2 for v in bytes.fromhex(color)],1]
    bsdf.inputs['Roughness'].default_value=.86
    if texture is not None:
        node=m.node_tree.nodes.new('ShaderNodeTexImage')
        n=len(texture)
        im=bpy.data.images.new(name,n,n,alpha=False)
        pixels=np.ones((n,n,4),dtype=np.float32)
        pixels[:,:,:3]=np.clip(texture/255.,0,1)
        im.pixels.foreach_set(pixels.ravel())
        im.pack()
        node.image=im
        m.node_tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
    mats[name]=m


for name,color in dict(crimson='f55336',red='9e3b32',dark='4e211b',jade='225246',ink='201b1b',
        ivory='ede3ce',stone='bdb6a7',slate='3a3a43',gold='e2ae54',
        white='d7d7cb',blue='173469',light='7fc5b1',road='807e78').items():
    mat(name,color)

n=512
y,x=np.indices((n,n))
p=(x%32)/32
ridge=np.exp(-((p-.5)*6)**2)
v=1+.33*ridge-.27*np.sin(2*pi*p)*ridge-.14*(y%32<2)+rng.normal(0,.06,(n,n))
mat('tiles','ffffff',v[:,:,None]*[61,66,74])
seam=((x+(y//32%2)*32)%64<3)|(y%32<3)
mat('blocks','ffffff',(1-.25*seam+rng.normal(0,.09,(n,n)))[:,:,None]*[170,166,155])
paper=np.zeros((n,n,3))
paper[:]=[192,171,132]
paper[(x%32<6)|(y%32<6)]=[77,45,29]
paper[(x%128<15)|(y%256<15)]=[113,37,28]
mat('screen','ffffff',paper)
n=1024
y,x=np.indices((n,n))
noise=rng.normal(1,.11,(n,n))
for r in [4,16,64,256]:
    noise+=rng.normal(0,.028,(r,r))[y*r//n,x*r//n]
mat('sand','ffffff',noise[:,:,None]*[192,167,131])
ids=list(mats)


def frame(x,z,a=.06):
    global X,Z,C,S
    X,Z,C,S=x,z,cos(a),sin(a)


def point(u,v,h):
    # local u follows the facade, v points outwards
    return (X-3870+v*C-u*S, -Z-2428-u*C-v*S, h)


def quad(m,pts,w=1,h=1,uv=None):
    start=len(V)
    V.extend(point(*p) for p in pts)
    F.append(range(start,start+len(pts)))
    M.append(ids.index(m))
    U.extend(uv or [(0,0),(w,0),(w,h),(0,h)][:len(pts)])


def box(m,x,y,z,w,d,h):
    a=x-w/2
    b=x+w/2
    l=y-d/2
    r=y+d/2
    t=z+h
    quad(m,[(a,l,t),(b,l,t),(b,r,t),(a,r,t)],w/4,d/4)
    quad(m,[(a,l,z),(a,r,z),(b,r,z),(b,l,z)])
    for u in (a,b):
        quad(m,[(u,l,z),(u,r,z),(u,r,t),(u,l,t)],d/4,h/4)
    for v in (l,r):
        quad(m,[(a,v,z),(b,v,z),(b,v,t),(a,v,t)],w/4,h/4)


def roof(width,depth,z,lift,hip=False):
    w,d=width/2,depth/2
    edge=min(1.0,lift*.35)
    crest=w-min(d*.62,w*.42) if hip else w
    for side in (-1,1):
        for front in (True,False):
            if not front and not hip:
                quad('red',[(side*w,-d,z+edge),(side*w,d,z+edge),(side*w,0,z+lift+.1)])
                continue
            n=16 if hip else 8
            def pos(a,b,h=0):
                x,y=(a,side) if front else (side,a)
                return x*(w+(crest-w)*b), y*d*(1-b),z+edge*(x*y)**4*(1-b)**2+lift*(.38*b+.62*b*b)+h
            for i in range(n):
                a,b=i*2/n-1,(i+1)*2/n-1
                for j in range(4):
                    r,s=j/4,(j+1)/4
                    indices=[(a,r),(b,r),(b,s)]
                    if front or j<3:
                        indices.append((a,s))
                    quad('tiles',[pos(q,t) for q,t in indices],uv=[(q*(w if front else d)/4,t*d/4) for q,t in indices])
                for k,m in enumerate(('slate','ivory','jade')):
                    quad(m,[pos(a,0,-k*.085),pos(b,0,-k*.085),pos(b,0,-(k+1)*.085),pos(a,0,-(k+1)*.085)])
                quad('jade',[pos(a,0,-.255),pos(b,0,-.255),pos(b,.56,-lift*.52),pos(a,.56,-lift*.52)])
            if front:
                for end in (-1,1):
                    for j in range(6):
                        a,b=j/6,(j+1)/6
                        quad('stone',[pos(end,a,.02),pos(end,b,.02),pos(end,b,.16),pos(end,a,.16)])
    box('stone',0,0,z+lift-.08,crest*2,.23,.24)
    for side in (-1,1):
        box('slate',side*crest,0,z+lift-.11,.21,.31,.52)


def sign(label,w,h,v,base,paper='ink',letters='ivory'):
    box(paper,0,v,base,w,.15,h)
    font=bpy.data.curves.new(label,'FONT')
    font.body=label[::-1]
    font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',check_existing=True)
    font.align_x='CENTER'
    font.size=h*1.52
    font.extrude=.012
    obj=bpy.data.objects.new(label,font)
    bpy.context.collection.objects.link(obj)
    obj.location=point(0,v+.095,base+.12*h)
    obj.rotation_euler=(pi/2,0,pi/2-atan2(S,C))
    obj.data.materials.append(mats[letters])
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')
    obj.select_set(False)


def hall(x,z,width,depth,a=.06,kind='hall',label=''):
    frame(x,z,a)
    w,d=width/2,depth/2
    main=kind=='main'
    gate=kind=='gate'
    passage=kind=='passage'
    high=gate or main
    height=7.85 if gate else 5.6 if main else 4.8 if passage else 3.67
    plinth=1.08 if main else .45
    bays=max(1,round(width/3.3))
    if not gate and not passage:
        box('blocks',0,0,.01,width+.52,depth+.56,plinth)
        box('stone',0,0,plinth,width+.55,depth+.61,.12)
        box('dark' if main else 'red',0,0,plinth,width-.1,depth-(1.52 if main else .56),height-plinth)
        if main:
            for q in (-.32,0,.32):
                for j in range(6):
                    box('stone',q*width,d+.42+j*.285,.06,2.34,.31,1.09-j*.17)
    if gate:
        for s in (-1,1):
            box('dark',0,s*(d-.68),3.97,width+.3,2.34,.38)
            for h in [4.44,5.18]:
                box('red',0,s*(d+.44),h,width+.3,.14,.13)
            for j in range(31):
                u=width*(j/30-.5)
                box('red',u,s*(d+.44),4.35,.09,.1,.87)
                box('stone',u,s*(d+.44),5.19,.13,.14,.09)
            for u in (-w,-1.86,1.86,w):
                box('red',u,s*(d-1.3),.12,.35,.38,height)
                box('blocks',u,s*(d-1.3),.11,.64,.67,2.1)
        box('red',0,0,.15,3.66,.32,3.99)
        for j in range(14):
            box('dark',j*.26-1.69,0,.15,.016,.35,3.99)
        for s in (-1,1):
            for j in range(48):
                a,b=pi*j/24,pi*(j+1)/24
                quad('crimson' if j<24 else 'blue',[(0,s*.19,2.1),(1.07*cos(a),s*.19,2.1+1.07*sin(a)),(1.07*cos(b),s*.19,2.1+1.07*sin(b))])
                for q in (-1,1):
                    quad('blue' if q>0 else 'crimson',[(q*.535,s*.2,2.1),(.535*(q+cos(a)),s*.2,2.1+.535*sin(a)),(.535*(q+cos(b)),s*.2,2.1+.535*sin(b))])
    if passage:
        for s in (-1,1):
            box('red',s*(w+1.82)/2,0,.05,w-1.82,depth,height)
    for s in (-1,1):
        if gate:
            y=s*(d-1.3)
        else:
            y=s*(d-.04)
            for j in range(bays+1):
                u=(j/bays-.5)*width
                box('dark',u,y,.08,.22,.24,height-.28)
                box('stone',u,y,.08,.34,.35,.52)
            if not passage:
                if main:
                    for q in range(bays):
                        u=((q+.5)/bays-.5)*width
                        box('screen',u,y-.59*s,plinth+.6,width/bays-.18,.13,height-plinth-1.43)
                        box('gold',u,y,plinth+2.94,width/bays*.62,.14,.31)
                        box('dark',u,y+.09*s,plinth+2.98,width/bays*.57,.07,.23)
                else:
                    box('screen',0,y,plinth+.39,width-.32,.1,height-plinth-1.18)
        for j,m in enumerate(('dark','jade','red','light') if high else ('dark','jade')):
            box(m,0,y,height-.61+j*.15,width+.48,.6+j*.12,.14)
        if high:
            for i in range(2*bays+1):
                u=(i/(2*bays)-.5)*width
                for j,m in enumerate(('jade','red','light')):
                    box(m,u,y,height-1+j*.18,.25+j*.21,.7+j*.24,.16)
    roof(width+2.2,depth+1.8,height,2.9 if high else 1.94 if passage else 1.28,high or kind=='hall')
    if label:
        sign(label,4.1 if gate else 3.35,1.15 if gate else .84,d+.66,height-1.52 if gate else height-1.09,
             'ivory' if gate else 'ink','ink' if gate else 'ivory')


# Axes fitted in metres to the rectangular sections of OSM ways 476044731,
# 477608571–83, 477614248–61, 824865695/703, 1360926467–75, 1446708924–25.
frame(3870,-2428,0)
def yard(x,z,w,d,y,material='sand'):
    frame(x,z,0)
    quad(material,[(-d/2,-w/2,y),(d/2,-w/2,y),(d/2,w/2,y),(-d/2,w/2,y)],d/18,w/18)


yard(3878,-2424,183,97,.083)
yard(3915,-2472,100,16,.091)
yard(3871,-2512,100,91,.086)
yard(3984,-2428,40,36,.084)
frame(3874,-2431.8,.06)
box('road',0,0,.094,3.1,103,.03)
for side in (-1,1):
    box('ivory',side*1.54,0,.12,.12,103,.01)
hall(3936,-2428,12,8.9,kind='gate',label='新豐樓')
hall(3879,-2432,9.9,5.1,kind='passage',label='左翊門')
hall(3852.5,-2433.9,10.3,5.1,kind='passage',label='中央門')
hall(3816,-2435.7,20.4,10.7,kind='main',label='奉壽堂')
hall(3868,-2546.3,37.3,14.2,-1.778,'main','于華館')
hall(3874.7,-2517,23,7,-1.748,'passage')
hall(3811,-2483.5,18.7,12.5,-1.61,'main','洛南軒')
for x,z,w,d in [
 (3941,-2460,14,8.5),(3936.5,-2391.6,14.6,8.8),
 (3930,-2454,4,4),(3905,-2451,6,5.4),
 (3838,-2395,13,9.8),(3808,-2423,14,11),(3825,-2416.5,8.4,8.5),
 (3809,-2398,10,6),(3807,-2472,10,7.4)]:
    hall(x,z,w,d)
for x,z,w,d in [(3919,-2462.4,15.7,6.4),(3918,-2446.6,15.7,5.4),
 (3916,-2406,13.2,5.6),(3903.6,-2406.1,12.4,5.6),(3885.4,-2407.5,9,5.5),
 (3814,-2404.5,13,5.7),(3925.7,-2437.6,3.5,3.1)]:
    hall(x,z,w,d,-1.51)


def gallery(x,z,u,v,width):
    hall((x+u)/2,(z+v)/2,hypot(x-u,z-v),width,atan2(x-u,v-z),'gallery')


for run in [
    (3936,-2434,3936,-2448,4.1),(3935,-2422,3934,-2405,4.1),
    (3935,-2447,3963,-2447,4),(3962,-2446,3963,-2468,4),
    (3933,-2405,3959,-2404,4),(3959,-2405,3958,-2381,4),
    (3915,-2385,3930,-2384,3.9),(3915,-2385,3915,-2393,3.8),
    (3894,-2387,3907,-2386,3.7),(3894,-2385,3894,-2397,4),
    (3790,-2386,3887,-2378,4.3),(3790,-2386,3794,-2464,4.4),
    (3823,-2384,3824,-2403,4.7),(3871,-2381,3872,-2408,4.4),
    (3885,-2378,3886,-2403,4.2),(3786,-2465,3890,-2461,4.4),
    (3795,-2452,3819,-2451,4),(3819,-2451,3820,-2464,4),
    (3836,-2413,3880,-2409,4.4),(3878,-2411,3879,-2427,5.2),
    (3821,-2405,3845,-2403,3.8),(3841,-2404,3841,-2412,3.8),
    (3794,-2405,3805,-2404,4.1),(3804,-2405,3805,-2416,4.3),
    (3823,-2413,3823,-2405,4.2),(3879,-2418,3893,-2417,4),
    (3893,-2418,3893,-2410,4.4),(3880,-2437,3881,-2460,5.1),
    (3852,-2439,3853,-2462,5),(3852,-2429,3851,-2414,5)]:
    gallery(*run)

# Tiled partition walls around the detached north court. Gaps give access
# to the gate and the large yard. Heights and exact runs are estimates.
def wall(x,z,u,v):
    frame((x+u)/2,(z+v)/2,atan2(x-u,v-z))
    w=hypot(u-x,v-z)
    box('blocks',0,0,.08,w,.52,1.1)
    box('ivory',0,0,1.17,w,.49,.81)
    box('jade',0,0,1.96,w,.59,.11)
    for s in (-1,1):
        quad('tiles',[(-w/2,s*.52,2.04),(w/2,s*.52,2.04),(w/2,0,2.36),(-w/2,0,2.36)],w/4,.14)
    box('slate',0,0,2.34,w,.1,.11)


for line in [(3827,-2522,3837,-2472),(3827,-2522,3862,-2515),
             (3887,-2519,3911,-2524),(3911,-2524,3917,-2496),
             (3917,-2486,3919,-2473),(3827,-2560,3827,-2530),
             (3794,-2468,3792,-2487),(3792,-2495,3792,-2503)]:
    wall(*line)

# Gate frieze and railing ornaments.
frame(3936,-2428)
for i in range(38):
    x=.325*(i-18.5)
    box('jade',x,4.94,4.04,.31,.12,.22)
    box('gold',x,5.02,4.09,.2,.075,.13)
    box('dark',x,5.07,4.105,.12,.035,.09)
    box('jade',x,3.89,7.3,.29,.46,.31)
    box('light',x,4.14,7.37,.23,.1,.1)
for s in (-1,1):
    for i in range(4):
        x=s*(5.1+i*.5)
        box('slate',x,3.4+i*.58,8.24+i*.08,.22,.22,.48)
        box('slate',x+.09*s,3.5+i*.58,8.64+i*.08,.31,.21,.15)
    for j in range(4):
        x=(j-1.5)*3.92
        box('light',x,s*3.12,3.65,.43,.42,.26)
        box('gold',x,s*3.12,3.83,.48,.43,.064)

# Gray brick skirts on either side of Sinpungnu.
for x,z,w in [(3935,-2441.2,10.2),(3934.5,-2413.4,16.3)]:
    frame(x,z)
    box('blocks',0,2.14,.11,w,.25,1.72)
    box('slate',0,2.15,1.82,w,.29,.16)
    box('red',0,2.11,1.98,w,.17,1.09)
    for j in range(0,int(w),3):
        box('screen',j-w/2+1.3,2.23,2.14,1.2,.1,.64)

# Honor guard red posts at the entrance to the square.
frame(4015,-2423)
for s in (-1,1):
    box('stone',s*5,0,.05,1.1,1.1,.51)
    box('red',s*5,0,.56,.39,.39,8.68)
for h in [7.1,7.77]:
    box('red',0,0,h,11.13,.28,.19)
for i in range(-13,14):
    box('red',i*.369,0,7.27,.088,.088,1.48)

mesh=bpy.data.meshes.new('Haenggung')
mesh.from_pydata(V,[],F)
for m in mats.values():
    mesh.materials.append(m)
mesh.polygons.foreach_set('material_index',M)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(U,dtype=np.float32).ravel())
bpy.context.collection.objects.link(bpy.data.objects.new('Haenggung',mesh))
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Palace.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/palace.glb'),export_image_format='JPEG',export_jpeg_quality=89)
