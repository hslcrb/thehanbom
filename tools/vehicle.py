"""Build a compact sedan. Run from the repository root in Blender 4.3.
Blender +Y is forward, +Z up. The exported car faces Three.js -Z.
"""
import bpy as b
from math import cos,sin,pi,sqrt
from mathutils import Vector
import numpy as np
from pathlib import Path
from bisect import bisect_right

b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
scene=b.context.scene
scene.unit_settings.system='METRIC'

def image(name,rgb):
    h,w,_=rgb.shape
    im=b.data.images.new(name,width=w,height=h,alpha=False)
    data=np.ones((h,w,4),dtype='f')
    data[:,:,:3]=rgb
    im.pixels.foreach_set(data.ravel())
    im.update()
    im.pack()
    return im

def material(name,color,rough=.5,metal=0,alpha=1,emit=0,tex=None):
    m=b.data.materials.new(name)
    m.use_nodes=True
    rgba=[(int(color[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[alpha]
    m.diffuse_color=rgba
    shader=m.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value=rgba
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if alpha<1:
        m.surface_render_method='BLENDED'
        shader.inputs['Alpha'].default_value=alpha
    if emit:
        shader.inputs['Emission Color'].default_value=rgba
        shader.inputs['Emission Strength'].default_value=emit
    if tex:
        n=m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image=tex
        m.node_tree.links.new(n.outputs[0],shader.inputs['Base Color'])
    return m

paint=material('Pearl white','edf1f3',.245,.24)
paint.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value=.42
dark=material('Satin lower moulding','202632',.52,.15)
seam=material('Panel joints','242831',.33,.19)
black=material('Piano black','121722',.19,.29)
chrome=material('Bright aluminium','dbdfe3',.23,.63)
alloy=material('Machined wheel','a9b4c4',.32,.45)
mirror=material('Mirror insert','a6c4cf',.12,.56)
glass=material('Tinted auto glass','2b4454',.12,.34,.78)
head=material('Headlamp','eef9ff',.16,.05,emit=1.2)
tail=material('TailLamp','f12118',.19,.14,emit=.42)
brake=material('BrakeLamp','b90d16',.21,.22,emit=.18)
red=material('Crimson lens','770e19',.22,.37)
amber=material('Amber marker','ff9e15',.2,.05,emit=.35)
seat=material('Upholstery','374457',.83)
insert=material('Seat inset','687688',.9)
rubber=material('Rubber','222633',.86)

# Embedded tread and a fictional project plate. No manufacturer emblems.
y,x=np.indices((128,128))
groove=(x%32<4)|((y+(abs(x-64)//2))%19<3)
shade=np.where(groove,.055,.145)+np.random.default_rng(6).uniform(-.012,.012,x.shape)
tread=material('Chevrons','ffffff',.86,tex=image('Tire',shade[:,:,None]))
plate=np.full((80,320,3),.92)
plate[:,:26,:]=(.05,.33,.63)

# Five-by-seven glyphs use a bit mask on each row.
glyphs=[[17,17,17,31,17,17,17],[30,17,17,30,17,17,30],[],
        [14,17,1,2,4,8,31],[14,17,17,17,17,17,14],[14,17,1,2,4,8,31],[14,16,16,30,17,17,14]]
for i,g in enumerate(glyphs):
    for j,row in enumerate(g):
        for k in range(5):
            if row&(16>>k):
                a=13+8*j;u=43+i*38+k*6
                plate[a:a+8,u:u+6]=(.08,.14,.2)
label=material('HB 2026','ffffff',tex=image('Registration',plate[::-1]))

class Part:
    def __init__(self):
        self.verts=[];self.indices={};self.faces=[];self.slots=[]
        self.mat=[];self.smooth=[];self.uv=[]

    def vertex(self,p,m):
        key=(m,*(round(q,6) for q in p))
        if key not in self.indices:
            self.indices[key]=len(self.verts)
            self.verts.append(tuple(p))
        return self.indices[key]

    def face(self,m,*pts,smooth=False,reverse=False,uv=None):
        ids=[self.vertex(p,m) for p in pts]
        if len(set(ids))<len(ids):return
        coords=uv or [(0,0),(1,0),(1,1),(0,1)][:len(pts)]
        if reverse:
            ids.reverse()
            coords=coords[::-1]
        self.faces.append(ids)
        if m not in self.slots:self.slots.append(m)
        self.mat.append(self.slots.index(m))
        self.smooth.append(smooth)
        self.uv.extend(coords)

    def save(self,name,location=(0,0,0)):
        mesh=b.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces)
        for m in self.slots:mesh.materials.append(m)
        mesh.polygons.foreach_set('material_index',self.mat)
        mesh.polygons.foreach_set('use_smooth',self.smooth)
        mesh.uv_layers.new().data.foreach_set('uv',[c for p in self.uv for c in p])
        ob=b.data.objects.new(name,mesh)
        scene.collection.objects.link(ob)
        ob.location=location
        return ob

def strip(m,points,closed=False,**kw):
    for j in range(0 if closed else 1,len(points)):
        a,c=points[j-1];d,e=points[j]
        part.face(m,a,d,e,c,**kw)

def tube(m,points,r,sides=5,closed=False):
    rings=[]
    for i,p in enumerate(points):
        pos=Vector(p)
        n=(Vector(points[(i+1)%len(points) if closed else min(i+1,len(points)-1)])-
           Vector(points[i-1 if i or closed else i])).normalized()
        u=n.cross(Vector((1,0,0) if abs(n.z)>.85 else (0,0,1))).normalized()*r
        v=n.cross(u)
        ring=[pos+cos(a*2*pi/sides)*u+sin(a*2*pi/sides)*v for a in range(sides)]
        rings.append(ring)
    for i in range(0 if closed else 1,len(rings)):
        strip(m,list(zip(rings[i-1],rings[i])),True,smooth=True)

def bevel_box(m,xyz,size,r=.015,angle=0):
    x,y,z=xyz;w,d,h=[v*.5 for v in size]
    r=min(r,w*.97,d*.97,h*.97)
    def point(a,c,t):
        return x+a,y+c*cos(angle)-t*sin(angle),z+c*sin(angle)+t*cos(angle)
    rings=[]
    for t,k in [(-h,.0),(-h+.29*r,.707),(-h+r,1),(h-r,1),(h-.29*r,.707),(h,0)]:
        ring=[]
        for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
            for a in (0,.7854,pi/2):
                ang=a+j*pi/2
                ring.append(point(sx*(w-r)+k*r*cos(ang),sy*(d-r)+k*r*sin(ang),t))
        rings.append(ring)
    for j in range(1,len(rings)):
        strip(m,list(zip(rings[j-1],rings[j])),True,smooth=True)
        if j==1 or j==len(rings)-1:
            edge=rings[1 if j==1 else -2]
            corner=rings[0 if j==1 else -1]
            for i in range(12):
                if i%3:part.face(m,corner[i],edge[i-1],edge[i],reverse=j==1,smooth=True)
    for j in (0,-1):part.face(m,*rings[j][::3],reverse=j==0)

# Smooth cubic longitudinal sections in metres.
def sample(keys,y):
    i=min(len(keys)-2,max(0,bisect_right([p[0] for p in keys],y)-1))
    p,q=keys[i],keys[i+1]
    a,d=keys[max(0,i-1)],keys[min(len(keys)-1,i+2)]
    u=(y-p[0])/(q[0]-p[0])
    v=1-u
    return [p[j]*v*v*(1+2*u)+q[j]*u*u*(1+2*v)+
            v*u*(q[0]-p[0])*(v*(q[j]-a[j])/(q[0]-a[0])-u*(d[j]-p[j])/(d[0]-p[0]))
            for j in range(1,len(p))]

# Longitudinal section, shoulder half-width, belt height.
sills=[(-2.06,.812,.886),(-1.94,.865,.907),(-1.45,.891,.924),
       (-.6,.875,.889),(.55,.869,.848),(1.28,.891,.811),(1.72,.867,.769),(1.96,.82,.719)]
# Roof rail width, rail and crown heights.
cabin=[(-2.06,.76,.905,.924),(-1.76,.76,.934,.947),(-1.52,.773,.96,.986),
       (-1.35,.749,1.018,1.065),(-.85,.67,1.322,1.39),(-.62,.64,1.376,1.438),
       (-.14,.625,1.408,1.46),(.28,.648,1.337,1.405),(.44,.661,1.283,1.359),
       (1.025,.748,.909,.998),(1.15,.76,.862,.944),
       (1.53,.75,.838,.868),(1.79,.74,.8,.818),(1.96,.73,.743,.758)]
part=Part()
front,rear=1.335,-1.325

def shoulder(y,s):
    w,z=sample(sills,y)
    return Vector((s*(w-.016),y,z))

def roof(y,x):
    width,z,h=sample(cabin,y)
    longitudinal=max(0,(y-1.2)/.76)**2*.289-max(0,(-y-1.52)/.54)**2*.19
    return Vector((x*width,y+longitudinal*(1-x**4*.65),h-(h-z)*(.54*x*x+.46*x**6)))

def side(y,t,s,extra=0):
    a=shoulder(y,s);r=roof(y,s)
    p=a.lerp(r,t)
    p.x+=s*(extra+sin(pi*t)*.032*min(1,(r.z-a.z)/.32))
    return p

def flank(y,z,s,extra=0):
    w,h=sample(sills,y)
    off=sample([(.14,-.052),(.198,-.041),(.23,-.014),(.29,-.026),
                (.49,-.003),(h-.102,.006),(h-.067,.009),(h-.051,.006),(h,-.016)],z)[0]
    return Vector((s*(w+off+extra),y,z))

def fender(y):
    dist=min(abs(y-front),abs(y-rear))
    return .318+sqrt(max(0,.372**2-dist**2)) if dist<=.3720001 else .14

stations=list(np.linspace(-2.06,1.96,58))
for hub in (front,rear):
    stations+=[hub+.372*cos(i*pi/24) for i in range(25)]+[hub+.373,hub-.373]
stations=sorted(set(stations))
for s in (-1,1):
    skin=[]
    for y in stations:
        w,h=sample(sills,y)
        lower=fender(y)
        levels=[.14,.198,.23,.29,.49,h-.102,h-.067,h-.051,h]
        skin.append([flank(y,max(z,lower),s) for z in levels])
    for a,c in zip(skin,skin[1:]):
        for i in range(8):
            verts=[a[i],c[i],c[i+1],a[i+1]]
            if verts[0]==verts[-1]:verts.pop()
            if verts[1]==verts[2]:verts.pop(2)
            if len(verts)>2:part.face(dark if i==0 else paint,*verts,smooth=True,reverse=s<0)
    for hub in (front,rear):
        arch=[(hub-.372,.14)]+[(hub-.372*cos(i*pi/24),.318+.372*sin(i*pi/24)) for i in range(25)]+[(hub+.372,.14)]
        rim=[flank(y,z,s,.003) for y,z in arch]
        tube(paint,rim,.012,6)
        strip(rubber,[(p,(s*.612,p.y,p.z)) for p in rim],smooth=True)
        for a,c in zip(rim,rim[1:]):
            part.face(rubber,(s*.612,hub,.14),(s*.612,a.y,a.z),(s*.612,c.y,c.z))
    # Sill trim, lower door scallop and flush handles
    strip(chrome,[(flank(y,.205,s,.008),flank(y,.221,s,.008)) for y in np.linspace(-.91,.92,14)])
    for cy in (-.93,-.024,.956):
        path=[]
        for i in range(18):
            t=i/17
            y=cy+.034*sin(pi*t)
            if cy<-.6:y-=.13*t**4
            h=sample(sills,y)[1]
            z=.204+(h-.204)*t
            if z>fender(y):path.append(flank(y,z,s,.003))
        tube(seam,path,.0045)
    for cy in (-.80,.117):
        h=sample(sills,cy)[1]-.127
        p=flank(cy,h,s,.005)
        bevel_box(seam,p,(.018,.18,.038),.009)
        p.x+=s*.011
        bevel_box(paint,p,(.021,.166,.026),.009)

# Recessed fuel door on the left rear quarter.
tube(seam,[flank(-1.376+.097*cos(a),.793+.078*sin(a),-1,.006)
           for a in np.linspace(0,2*pi,29)[:-1]],.0035,5,True)

# Window openings are bounded by a rubber seal, bright trim and painted pillars.
cuts=[-2.06,-1.9,-1.72,-1.52,-1.405,-1.35,-1.27,-1.08,-.88,-.78,-.61,-.34,
      -.146,-.105,-.065,.012,.058,.24,.365,.421,.536,.71,.89,1.,1.065,1.12,1.15,1.33,1.53,1.72,1.85,1.96]
def rail(y):
    return float(np.interp(y,[-2.06,-1.27,-.105,.012,1,1.96],[-2.06,-.87,-.14,-.018,.42,1.96]))

def window(y,t,s):
    # sloped rear quarter glass and windscreen pillars
    y+=t*(rail(y)-y)
    return side(y,t,s)
for s in (-1,1):
    for a,c in zip(cuts,cuts[1:]):
        inside=a>=-1.27 and c<=1.
        mid=a>=-.105 and c<=.012
        ts=[0,.04,.083,.145,.39,.69,.865,.92,1]
        for i,(t,v) in enumerate(zip(ts,ts[1:])):
            m=paint
            if inside:
                if i==1:m=chrome
                if i in (2,6):m=black
                if 3<=i<=5:m=black if mid or a in (-1.27,.89) else glass
            part.face(m,window(a,t,s),window(c,t,s),window(c,v,s),window(a,v,s),smooth=True,reverse=s<0)
    # Mirrors
    tube(black,[side(.83,.18,s),(s*.902,.78,.956),(s*.944,.728,1.008)],.038,8)
    bevel_box(dark,(s*.933,.73,1.002),(.158,.128,.09),.042)
    bevel_box(paint,(s*.935,.753,1.035),(.168,.112,.078),.037)
    bevel_box(mirror,(s*.933,.664,1.01),(.138,.008,.068),.004)
    bevel_box(amber,(s*1.013,.744,1.012),(.007,.08,.011),.003)

roof_sections=sorted(set(cuts+[rail(y) for y in cuts]))
for y0,y1 in zip(roof_sections,roof_sections[1:]):
    xs=[-1,-.956,-.916,-.83,-.72,-.48,-.24,0,.24,.48,.72,.83,.916,.956,1]
    for x0,x1 in zip(xs,xs[1:]):
        mat=paint
        if (y0>=-1.405 and y1<=-.78) or (y0>=.365 and y1<=1.12):
            if max(abs(x0),abs(x1))<=.956:
                mat=black if max(abs(x0),abs(x1))>.916 or y0< -1.35 or -.88<=y0<-.78 or .365<=y0<.421 or y0>=1.065 else glass
        part.face(mat,roof(y0,x0),roof(y0,x1),roof(y1,x1),roof(y1,x0),smooth=True)
for s in (-1,1):
    for a,c in [(-2.06,-1.36),(1.08,1.96)]:
        tube(seam,[roof(y,.894*s)+Vector((0,0,.004)) for y in np.linspace(a,c,18)],.005)
    tube(dark,[roof(y,.965*s)+Vector((0,0,.004)) for y in np.linspace(-.784,.365,14)],.006)
for a,c in [(.06,.82),(-.85,-.05)]:
    tube(black,[roof(1.013+.04*q,a+(c-a)*q)+Vector((0,0,.011)) for q in np.linspace(0,1,10)],.009)
# Small, painted antenna housing follows the crown.
rings=[]
for y,w,h in [(-.752,.004,.006),(-.735,.029,.064),(-.71,.034,.072),(-.677,.038,.043),(-.61,.036,.025),(-.551,.012,.004)]:
    base=roof(y,0).z-.004
    rings.append([(w*cos(a),y,base+h*sin(a)) for a in np.linspace(0,pi,9)])
for r0,r1 in zip(rings,rings[1:]):
    strip(paint,list(zip(r0,r1)),smooth=True,reverse=True)

# Rear defroster grid
for y in np.linspace(-1.30,-.92,8):
    tube(dark,[roof(y,x)+Vector((0,0,.003)) for x in np.linspace(-.9,.9,9)],.0016,3)

def cap(end,x,z,extra=0):
    near=end>0
    y=1.96 if near else -2.06
    ray=flank(y,z,1)
    d=(.29 if near else .19)*(1-abs(x)**4)
    return (ray.x*x,y+end*(d+extra),z)

def panel(m,end,x0,x1,z0,z1,thickness=.008,n=12):
    points=[]
    for i in range(n+1):
        t=i/n;x=x0+(x1-x0)*t
        a=z0(t) if callable(z0) else z0
        c=z1(t) if callable(z1) else z1
        points.append((cap(end,x,a,thickness),cap(end,x,c,thickness)))
    strip(m,points,reverse=end*(x1-x0)>0,smooth=True)

for end,y in [(-1,-2.06),(1,1.96)]:
    top=sample(sills,y)[1]
    levels=[.14,.195,.22,.31,.42,.52,.585,.62,top-.044,top]
    for i,(a,c) in enumerate(zip(levels,levels[1:])):
        panel(dark if i==0 else paint,end,-1,1,a,c,0,40)
    strip(paint,[(cap(end,x,top),roof(y,x)) for x in np.linspace(-1,1,41)],reverse=end>0,smooth=True)
    # Black recess with inset number plate.
    panel(black,end,-.347,.347,.357,.517,.019)
    a=.325
    part.face(label,cap(end,a*end,.37,.027),cap(end,-a*end,.37,.027),
              cap(end,-a*end,.505,.027),cap(end,a*end,.505,.027))
# Headlight housings and parking lamps follow the curved nose.
panel(black,1,-.60,.60,.241,.545,.006)
panel(dark,1,-.362,.362,.582,.651,.009)
panel(chrome,1,-.36,.36,.629,.637,.013)
for x in np.linspace(-.55,.55,17):
    panel(black,1,x-.006,x+.006,.247,.54,.014,1)
for k in range(7):
    h=.253+k*.042
    panel(dark,1,-.598,.598,h,h+.014,.012,18)
panel(chrome,1,-.72,.72,.222,.235,.013,24)
panel(seam,1,-.99,.99,.679,.687,.006,32)
for s in (-1,1):
    panel(black,1,.35*s,.993*s,lambda t:.566-.077*t,lambda t:.658+.035*t,.012)
    panel(head,1,.387*s,.967*s,lambda t:.637+.031*t,lambda t:.65+.032*t,.018)
    for i in range(3):
        a=.52+i*.137
        panel(mirror,1,a*s,(a+.12)*s,.564,.625,.018,6)
        panel(head,1,(a+.018)*s,(a+.101)*s,.582,.607,.022,6)
    panel(amber,1,.934*s,.976*s,.531,.622,.022,4)
    panel(dark,1,.677*s,.879*s,.254,.409,.012)
    panel(head,1,.708*s,.835*s,.303,.325,.024)
    panel(red,-1,.305*s,.997*s,lambda t:.622-.035*t,lambda t:.747+.056*t,.011)
    panel(tail,-1,.33*s,.982*s,lambda t:.721+.049*t,lambda t:.741+.049*t,.018)
    panel(brake,-1,.69*s,.965*s,.658,.701,.019)
    panel(chrome,-1,.38*s,.595*s,.646,.675,.018)
    panel(red,-1,.724*s,.895*s,.293,.32,.015)
    panel(black,-1,.56*s,.8*s,.17,.235,.011)
    panel(chrome,-1,.59*s,.76*s,.187,.211,.018)
    strip(red,[(flank(-2.06+.152*t,.615+.111*t,s,.011),flank(-2.06+.152*t,.796-.055*t,s,.011))
               for t in np.linspace(0,1,8)],smooth=True,reverse=s<0)
    tube(seam,[cap(-1,s*u,z,.012) for u,z in [(.528,.351),(.573,.355),(.596,.368),(.609,.397),(.609,.553),(.609,.692),(.609,.879)]],.004)
    panel(dark,-1,.50*s,.808*s,.169,.233,.01)
tube(seam,[cap(-1,u,.351,.012) for u in np.linspace(-.528,.528,22)],.004)
panel(dark,-1,-.546,.546,.17,.229,.01)
for u in np.linspace(-.395,.395,7):
    panel(black,-1,u-.008,u+.008,.157,.224,.018,1)
panel(brake,-1,-.19,.19,.831,.844,.017)
panel(red,-1,-.33,.33,.709,.74,.013)
panel(tail,-1,-.33,.33,.721,.735,.018)
panel(black,-1,-.96,.96,.823,.835,.01,38)
panel(chrome,-1,-.72,.72,.273,.284,.012,28)
# The interior has open window apertures rather than an opaque body core.
bevel_box(dark,(0,0,.179),(1.25,4.01,.082))
bevel_box(dark,(0,1.09,.545),(1.32,.485,.503),.061)
bevel_box(seat,(0,.837,.77),(1.48,.321,.162),.059)
bevel_box(dark,(0,-1.23,.545),(1.42,.47,.57),.069)
bevel_box(dark,(0,-1.177,.85),(1.48,.54,.079))
bevel_box(brake,(0,-1.302,.914),(.32,.054,.034))
bevel_box(dark,(0,.21,.449),(.245,1.22,.343),.05)
bevel_box(insert,(0,.56,.624),(.16,.022,.169))
bevel_box(black,(0,.75,.94),(.29,.038,.176))
for s in (-1,1):
    for y,h in [(.228,1.173),(-.68,1.141)]:
        x=.396*s
        bevel_box(seat,(x,y,.461),(.546,.495,.158),.069)
        bevel_box(seat,(x,y-.192,.753),(.515,.153,.581),.066,.204)
        bevel_box(insert,(x,y-.123,.753),(.354,.061,.487),.027,.204)
        bevel_box(seat,(x,y-.274,h),(.261,.125,.161),.056)
        for dx in (-.078,.078):tube(chrome,[(x+dx,y-.258,1),(x+dx,y-.277,h)],.012,5)
    bevel_box(dark,(.76*s,0,.535),(.097,1.87,.568),.028)
bevel_box(black,(0,.596,1.222),(.253,.04,.088))
tube(black,[(0,.596,1.222),(0,.606,1.305)],.017)
tube(black,[(-.409+.171*cos(i*pi/16),.592-.063*sin(i*pi/16),.867+.151*sin(i*pi/16)) for i in range(32)],.019,7,True)
bevel_box(dark,(-.409,.613,.858),(.334,.06,.063),.023)
part.save('Saloon')

# Wheel mesh pivots stay aligned with the vehicle axes for run-time steering.
def wheel(s):
    def v(x,r,t):return (s*x,r*cos(t),r*sin(t))
    def lathe(m,profile,n=40):
        for j in range(1,len(profile)):
            x0,r0=profile[j-1];x1,r1=profile[j]
            for i in range(n):
                a=2*pi*i/n;d=2*pi*(i+1)/n
                uv=[(0,i*12/n),(1,i*12/n),(1,(i+1)*12/n),(0,(i+1)*12/n)]
                if r0==0:part.face(m,v(x0,r0,a),v(x1,r1,a),v(x1,r1,d),reverse=s>0,smooth=True)
                else:part.face(m,v(x0,r0,a),v(x1,r1,a),v(x1,r1,d),v(x0,r0,d),reverse=s>0,smooth=True,uv=uv)
    lathe(tread,[(-.077,.318),(.077,.318)])
    for sign in (-1,1):
        profile=[(.077,.318),(.091,.312),(.102,.296),(.104,.269),(.097,.237),(.088,.221),(.078,.201)]
        lathe(rubber,[(sign*x,r) for x,r in (profile if sign>0 else profile[::-1])])
    lathe(dark,[(.09,0),(.012,.208),(-.082,.219)],32)
    lathe(chrome,[(.092,.226),(.104,.222),(.104,.211),(.09,.207)])
    lathe(alloy,[(.042,0),(.041,.171),(.023,.18)],32)
    lathe(black,[(.109,0),(.109,.034),(.101,.046),(.09,.072)],24)
    lathe(chrome,[(.112,0),(.112,.026),(.108,.032)],20)
    for i in range(5):
        a=2*pi*i/5
        for offset in (-1,1):
            def spoke(t,r,x):return v(x,r,a+t*offset)
            row=[spoke(.03,.048,.102),spoke(.26,.048,.102),spoke(.27,.218,.098),spoke(.16,.218,.098)]
            part.face(alloy,*row)
            strip(dark,[(p,(p[0]-.022*s,p[1],p[2])) for p in row],True)
            strip(chrome,[(spoke(t,r,x),spoke(t+.051,r,x)) for t,r,x in [(.055,.061,.104),(.161,.208,.101)]])
        bevel_box(chrome,v(.108,.052,a+.59),(.008,.014,.014),.003)
    lathe(dark,[(.102,.284),(.104,.287)])

for axle,y in [('F',front),('R',rear)]:
    for side,s in [('L',-1),('R',1)]:
        part=Part()
        wheel(s)
        part.save('wheel_'+axle+side,(.77*s,y,.318))
b.ops.export_scene.gltf(filepath=str(Path('public/vehicle.glb').resolve()),export_image_format='AUTO')
# A studio floor and camera belong only to the editable Blender scene.
scene.render.engine='CYCLES'
scene.cycles.samples=20
scene.cycles.use_denoising=False
scene.render.resolution_x=1280;scene.render.resolution_y=800
scene.render.resolution_percentage=100
scene.render.filepath='//Vehicle.png'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.world=b.data.worlds.new('Diffuse sky')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.53,.65,.77,1)
b.ops.mesh.primitive_plane_add(size=100,location=(0,0,-.001))
b.context.object.data.materials.append(material('Backdrop','67717b',.73))
def place(name,data,position):
    obj=b.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=position
    obj.rotation_euler=(Vector((0,0,.68))-Vector(position)).to_track_quat('-Z','Y').to_euler()
    return obj
scene.camera=place('Three quarters',b.data.cameras.new('Studio'),(-4.7,6.5,2.58))
scene.camera.data.lens=57
for i,xyz in enumerate([(-4,3,6),(3,-3,4),(-2,-4,3)]):
    light=b.data.lights.new('Softbox','AREA')
    light.energy=[530,380,180][i]
    light.shape='RECTANGLE';light.size=4;light.size_y=2
    place('Softbox '+str(i+1),light,xyz)
for screen in b.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.overlay.show_overlays=False
b.ops.wm.save_as_mainfile(filepath=str(Path('tools/Vehicle.blend').resolve()),compress=True)
