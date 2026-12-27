"""Suwon 88, a photo-guided low-floor bus, in metres. Front is Blender +Y.
Generate display textures with python tools/bus_signs.py before running.
"""
import bpy as b
from math import sin,cos,pi
from mathutils import Vector
from pathlib import Path
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
scene=b.context.scene
scene.unit_settings.system='METRIC'
mats={}
def paint(name,hexcode,rough=.46,metal=.1,alpha=1,emit=0,image=False):
    m=b.data.materials.new(name)
    m.use_nodes=True
    shader=m.node_tree.nodes['Principled BSDF']
    tint=[(c/255)**2.2 for c in bytes.fromhex(hexcode)]+[alpha]
    m.diffuse_color=tint
    shader.inputs['Base Color'].default_value=tint
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if alpha<1:
        m.surface_render_method='BLENDED'
        shader.inputs['Alpha'].default_value=alpha
    if emit:
        shader.inputs['Emission Color'].default_value=tint
        shader.inputs['Emission Strength'].default_value=emit
    if image:
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=b.data.images.load('/tmp/hanbom-bus/'+name+'.png')
        tex.image.pack()
        m.node_tree.links.new(tex.outputs[0],shader.inputs['Base Color'])
        if emit:m.node_tree.links.new(tex.outputs[0],shader.inputs['Emission Color'])
    mats[name]=m
for name,colour in dict(enamel='f3f4f0',jade='009581',metal='77808a',trim='20252b',rubber='181b21',
    cabin='e5e0d0',seat='23749a',priority='cc557f',rail='e9932e',yellow='ebbc34',rim='b1b9be',
    ink='0c141b',stone='727b7f',mirror='668795',grip='d9872d',tail='a42625').items():
    paint(name,colour,.28 if name in ['jade','enamel','mirror'] else .56,.58 if name in ['metal','rim','mirror'] else .1)
paint('window','214450',.11,.27,.43)
paint('windshield','4c7582',.14,.18,.2)
paint('brake','e33021',emit=.5)
paint('amber','ff9428',emit=.63)
paint('beam','fbfaf4',emit=.81)
for label in ['LED','side','route','number','plate','exit','board','floor']:
    paint(label,'ffffff',image=True,emit=.94 if label in ['LED','side','number'] else 0)

V,F,U,M,slots=[],[],[],[],[]
def face(m,*pts,uv=None):
    i=len(V)
    V.extend(pts)
    F.append(tuple(range(i,i+len(pts))))
    if m not in slots:slots.append(m)
    M.append(slots.index(m))
    U.extend(uv if uv else [(0,0),(1,0),(1,1),(0,1)][:len(pts)])
def flush(name,origin=(0,0,0)):
    mesh=b.data.meshes.new(name)
    mesh.from_pydata(V,[],F)
    for m in slots:mesh.materials.append(mats[m])
    mesh.polygons.foreach_set('material_index',M)
    mesh.uv_layers.new().data.foreach_set('uv',[c for point in U for c in point])
    mesh.update()
    obj=b.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.location=origin
    for arr in [V,F,U,M,slots]:arr.clear()
def box(m,x,y,z,w,d,h):
    low=[(x+a*w*.5,y+c*d*.5,z-h*.5) for a,c in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    high=[(a,c,e+h) for a,c,e in low]
    face(m,*high)
    face(m,*low[::-1])
    for i in range(4):face(m,low[i-1],low[i],high[i],high[i-1])
def rod(m,a,c,r,n=7):
    a,c=Vector(a),Vector(c)
    u=(c-a).orthogonal().normalized()*r
    v=(c-a).cross(u).normalized()*r
    prev=u
    for i in range(1,n+1):
        w=u*cos(i*2*pi/n)+v*sin(i*2*pi/n)
        face(m,a+prev,a+w,c+w,c+prev)
        prev=w
def roundbody(m,profile):
    last=None
    for z,w,y0,y1,r in profile:
        loop=[]
        for i,(x,y) in enumerate([(w-r,y1-r),(-w+r,y1-r),(-w+r,y0+r),(w-r,y0+r)]):
            for j in range(6):
                a=(i+j/5)*pi/2
                loop.append((x+r*cos(a),y+r*sin(a),z))
        if last:
            for i in range(len(loop)):face(m,last[i-1],last[i],loop[i],loop[i-1])
        else:
            for i in range(len(loop)):face(m,(0,(y0+y1)/2,z),loop[i],loop[i-1])
        last=loop
    for i in range(len(loop)):face(m,(0,(y0+y1)/2,z),loop[i-1],loop[i])

# Front/rear bulkheads, rounded roof crown and engine cover. Window bays
# and door openings go through to the interior. No solid box inside.
roundbody('jade',[(2.6,1.24,-5.43,5.43,.21),(2.89,1.24,-5.43,5.39,.24),
    (3.06,1.19,-5.38,5.33,.29),(3.19,1.06,-5.26,5.19,.32),(3.225,.91,-5.16,5.03,.37)])
roundbody('stone',[(3.22,.79,-3.41,.37,.18),(3.395,.76,-3.38,.34,.19),(3.44,.68,-3.28,.22,.18)])
for i in range(23):box('trim',0,-3+i*.089,3.445,1.12,.037,.013)
for y in [2.24,-4.35]:box('cabin',0,y,3.24,1.06,.67,.055)
box('trim',0,0,.27,1.66,10.52,.22)
box('floor',0,0,.385,2.41,10.41,.075)
box('stone',0,-3.04,.55,2.38,4.16,.26)
box('floor',0,-3.06,.7,2.39,4.21,.06)
for y,z in [(-.954,.53),(-1.15,.72)]:box('yellow',0,y,z,.75,.049,.02)
box('cabin',0,0,2.58,2.37,10.55,.064)
for y in [-3.74,-2.08,-.42,1.24,2.9,4.56]:
    for x in [-.55,.55]:box('beam',x,y,2.534,.12,1.19,.035)
roundbody('enamel',[(.21,1.13,5.025,5.407,.1),(.36,1.229,5.01,5.487,.15),(.92,1.24,5,5.474,.2),(1.05,1.24,5,5.448,.19)])
roundbody('jade',[(.93,.65,5.228,5.49,.07),(1.21,1.175,5.18,5.48,.106),(1.32,1.199,5.154,5.46,.095)])
roundbody('enamel',[(.22,1.15,-5.435,-5.01,.12),(.41,1.23,-5.46,-4.98,.16),(1.05,1.24,-5.429,-5,.16)])
roundbody('jade',[(.8,.58,-5.47,-5.13,.09),(1.08,1.219,-5.46,-5,.133),(1.4,1.24,-5.44,-5,.154)])
box('trim',0,-5.26,2,2.4,.33,1.25)
box('ink',0,5.283,2.597,2.37,.29,.425)
box('trim',0,5.299,1.292,2.33,.245,.114)
face('windshield',(1.169,5.418,1.33),(-1.169,5.418,1.33),(-1.146,5.387,2.42),(1.146,5.387,2.42))
box('ink',0,5.391,1.868,.03,.052,1.081)
for side in [-1,1]:
    box('ink',side*1.172,5.31,1.945,.129,.237,1.382)
    box('tail',side*1.089,-5.405,1.01,.199,.11,1.15)
    for i,m in enumerate(['beam','amber','brake','brake']):
        box(m,side*1.089,-5.467,.585+.237*i,.15,.041,.18)
    box('metal',side*.974,5.458,.701,.304,.035,.42)
    for i in range(2):box('beam',side*(.911+i*.122),5.48,.68,.107,.023,.155)
    box('amber',side*.98,5.48,.831,.227,.023,.068)
    box('beam',side*.969,5.477,.457,.157,.023,.059)
    box('amber',side*1.008,5.367,2.94,.124,.051,.064)
    rod('trim',(side*.49,5.449,1.31),(side*.06,5.468,1.98),.021)
    rod('trim',(side*.04,5.478,1.655),(side*.24,5.471,2.35),.013)
    rod('trim',(side*1.14,5.216,2.65),(side*1.467,5.351,2.7),.039)
    rod('trim',(side*1.467,5.351,2.7),(side*1.467,5.57,2.2),.031)
    box('trim',side*1.467,5.522,2.079,.185,.113,.456)
    box('mirror',side*1.467,5.461,2.084,.146,.015,.39)
    for j in range(5):box('ink',side*1.246,3.61-j*.31,2.81,.015,.19,.038)
for i in range(4):box('metal',0,5.501,.789+.031*i,1.43,.012,.019)
def billboard(m,x,y,z,w,h,front):
    dx=-w/2 if front else w/2
    face(m,(x-dx,y,z-h/2),(x+dx,y,z-h/2),(x+dx,y,z+h/2),(x-dx,y,z+h/2))
billboard('LED',0,5.442,2.624,1.99,.319,True)
billboard('number',.849,5.437,1.498,.48,.291,True)
billboard('side',0,-5.442,2.329,2.01,.38,False)
billboard('route',0,-5.447,1.729,1.928,.231,False)
for sign in [-1,1]:billboard('plate',0,5.51*sign,.54,.441,.204,sign>0)
flush('Body')

def sidePanel(m,x,start,end,z,h):
    if x<0:start,end=end,start
    face(m,(x,start,z),(x,end,z),(x,end,z+h),(x,start,z+h))
for side in [1,-1]:
    x=side*1.22
    openings=[(-5.27,-.912),(.436,3.74),(4.936,5.303)] if side==1 else [(-5.27,5.303)]
    for start,end in openings:
        for z,h,depth,m in [(1.166,.171,.04,'enamel'),(1.27,.065,.05,'jade'),(1.34,.091,.05,'trim'),
                             (2.419,.413,.05,'trim')]:
            box(m,x,(start+end)/2,z,depth,end-start,h)
        for a,c in [(-5.3,-3.3),(-2.1,2.1),(3.3,5.35)]:
            a,c=max(a,start),min(c,end)
            if c>a:
                box('enamel',x,(a+c)/2,.673,.048,c-a,.848)
                box('metal',x,(a+c)/2,.264,.053,c-a,.034)
        sidePanel('window',1.227*side,start,end,1.364,.868)
        n=max(1,round((end-start)/1.41))
        for k in range(n+1):
            y=start+(end-start)*k/n
            box('ink',x,y,1.886,.068,.076,1.321)
        box('ink',x,(start+end)/2,2.083,.065,end-start,.028)
    for centre in [-2.7,2.7]:
        box('ink',side*.956,centre,.66,.31,1.298,.85)
        for i in range(16):
            def arch(k):
                a=k*pi/16
                return centre-.6*cos(a),.5+.569*sin(a)
            y0,z0=arch(i);y1,z1=arch(i+1)
            pts=[(1.244*side,y0,z0),(1.244*side,y1,z1),(1.244*side,y1,1.122),(1.244*side,y0,1.122)]
            face('enamel',*(pts if side==1 else pts[::-1]))
            rod('stone',(side*1.235,y0,z0),(side*1.235,y1,z1),.03,6)
        box('trim',side*1.099,centre-.588,.306,.314,.049,.38)
    for y in [-4.84,-3.43,-1.93,1.986,3.45,5.104]:
        box('amber',side*1.25,y,.373,.015,.14,.063)
    for y in [-4.719,-3.913]:
        for j in range(17):box('stone',side*1.249,y,.516+j*.025,.015,.659,.011)
    for y in [-4.287,-3.389,1.995,3.51]:
        box('metal',side*1.247,y,.696,.012,.017,.759)
    box('trim',side*1.24,-4.331,2.157,.019,1.766,.413)
    sidePanel('side',side*1.262,-5.14,-3.52,1.992,.298)
    if side<0:
        sidePanel('route',-1.255,-1.978,1.945,.508,.479)
    else:
        sidePanel('route',1.255,.528,2.059,.724,.219)
for y in [-.237,4.338]:
    box('trim',1.218,y,2.524,.055,1.368,.227)
    box('yellow',1.182,y,.416,.149,1.334,.024)
flush('Sides')

# Steps, raised rear floor, hand rails, seats and cab.
for i,y in enumerate([-4.772,-3.922,-3.081,-2.24,-1.393,-.481,.437,1.322,2.25,3.064]):
    for x in [-.912,.912]:
        if x>0 and -.95<y<.854:continue
        high=y< -1 or abs(y-2.7)<.766
        z=1.179 if high else .845
        if high and abs(y+2.7)>.73 and y< -1:z=1.104
        box('stone',x,y,z-.274,.212,.264,.488)
        if abs(abs(y)-2.7)<.745:box('stone',x,y,z-.211,.51,.819,.32)
        col='priority' if i in [5,6] else 'seat'
        box(col,x,y,z,.457,.48,.121)
        box(col,x,y-.207,z+.31,.46,.076,.64)
        box('cabin',x,y-.206,z+.593,.381,.079,.093)
        rod('rail',(x-.185,y-.202,z+.635),(x+.185,y-.202,z+.635),.025)
for x in [-.554,.554]:
    rod('rail',(x,-4.94,2.24),(x,4.67,2.24),.025)
    for y in [-4.2,-2.14,-.947,.47,2.11,3.718]:
        rod('rail',(x,y,.452),(x,y,2.565),.026)
    for j in range(15):
        y=3.064-j*.465
        rod('trim',(x,y,2.232),(x,y,2.123),.02)
        for a,c in [((y,2.127),(y-.081,2.02)),((y-.081,2.02),(y+.081,2.02)),((y+.081,2.02),(y,2.127))]:
            rod('grip',(x,*a),(x,*c),.011,5)
box('ink',-.579,4.887,1.058,1.045,.565,.405)
box('trim',-.633,4.096,.813,.56,.56,.416)
box('trim',-.633,3.834,1.333,.56,.088,.94)
box('mirror',-.594,4.77,1.274,.48,.166,.055)
for i in range(20):
    def steering(j):
        a=2*pi*j/20
        return (-.629+.235*cos(a),4.572+.174*sin(a),1.295+.134*sin(a))
    rod('ink',steering(i),steering(i+1),.017)
rod('stone',(-.63,4.572,1.295),(-.63,4.918,1.02),.049)
rod('rail',(.245,4.126,.39),(.245,4.126,2.551),.027)
box('trim',.245,4.125,1.321,.264,.219,.269)
box('jade',.245,4.011,1.321,.203,.021,.16)
billboard('route',0,3.684,2.317,1.493,.186,False)
flush('Passenger cabin')
for label,y,w in [('rear',-.238,1.347),('front',4.338,1.192)]:
    for sign in [-1,1]:
        for z,h,m in [(.274,.116,'jade'),(.371,.098,'trim'),(2.323,.133,'ink')]:
            box(m,0,0,z,.043,w/2,h)
        box('trim',0,0,.451,.046,w/2,.153)
        for side in [-1,1]:box('ink',0,side*(w/4-.017),1.359,.05,.035,1.857)
        sidePanel('window',0,-w/4,w/4,.51,1.78)
        box('rail',-.048,0,1.289,.043,w/2,.028)
        if sign==1:sidePanel('board' if label=='front' else 'exit',.03,-.133,.133,1.17,.293)
        flush(label+('A' if sign<0 else 'B'),(1.223,y+sign*w*.25,0))
for axle,y in [('F',2.7),('R',-2.7)]:
    for side,s in [('R',1),('L',-1)]:
        def wheelpoint(x,r,a):return (s*x,r*cos(a),r*sin(a))
        def tyre(m,profile,n=32):
            for (x0,r0),(x1,r1) in zip(profile,profile[1:]):
                for i in range(n):
                    a=i*2*pi/n;c=(i+1)*2*pi/n
                    pts=[wheelpoint(x0,r0,a),wheelpoint(x0,r0,c),wheelpoint(x1,r1,c),wheelpoint(x1,r1,a)]
                    if r1==0:pts.pop()
                    face(m,*(pts if s>0 else pts[::-1]))
        tyre('rubber',[(-.15,.327),(-.15,.47),(-.111,.49),(.113,.49),(.152,.46),(.162,.375),(.135,.31)])
        tyre('rim',[(.12,.337),(.143,.314),(.072,.279),(.079,.215),(.141,.14),(.151,0)])
        tyre('metal',[(.146,.114),(.182,.115),(.182,0)])
        for i in range(10):
            for m,radius,r,x in [('metal',.251,.041,.083),('trim',.134,.019,.163)]:
                a=i*pi/5
                path=[wheelpoint(x,radius,a)]
                path+=[(x*s,radius*cos(a)+r*cos(j*pi/4),radius*sin(a)+r*sin(j*pi/4)) for j in range(9)]
                for j in range(8):face(m,path[0],path[1+j] if s==1 else path[9-j],path[2+j] if s==1 else path[8-j])
        flush('tyre_'+axle+side,(1.067*s,y,.49))
b.ops.export_scene.gltf(filepath=str(Path('public/bus88.glb').resolve()),export_image_format='AUTO')
b.ops.wm.save_as_mainfile(filepath=str(Path('tools/Bus88.blend').resolve()),compress=True)
