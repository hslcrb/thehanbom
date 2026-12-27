"""Rebuild the stadium with Blender -b -t 4 -P tools/stadium.py.
Local construction axes are the pitch touchline and goal line. The baked rotation
aligns the exported asset to OSM way 175910272 (+X east, +Y north in Blender).
"""
import bpy
import math
import numpy as np
import os
from mathutils import Vector
from math import sin,cos,pi,sqrt

bpy.ops.wm.read_factory_settings(use_empty=True)
P=[]; F=[]; M=[]; UV=[]
colors={'Frame':'687581','Tube':'abb2b6','Light':'f0ece0','Canvas':'f4f4fa',
        'Tie':'404b5b','Glass':'648892','Concourse':'35393f','Steps':'cfcfd8',
        'Track':'9e4145','Blue':'2564aa','Board':'182533','Turf':'76ad49',
        'Mown':'618d35','Slate':'505459','Tile':'bf8770','Steel':'d2dae1','Amber':'d5a133',
        'Cobalt':'294789','Cyan':'3873bc','Orange':'df662d','Lime':'76a935',
        'Yellow':'e7b82b','Red':'a4343a','Ice':'80c5dd'}
keys=list(colors)
def texture(name,rgb):
    h,w,channels=rgb.shape
    im=bpy.data.images.new(name,width=w,height=h,alpha=False)
    im.colorspace_settings.name='sRGB'
    a=np.ones((h,w,4),dtype='f')
    a[:,:,:3]=np.clip(rgb,0.,1.)
    im.pixels.foreach_set(a.ravel())
    im.update();im.pack()
    return im
rng=np.random.default_rng(22)
y,x=np.indices((256,512))
u=x%32;v=y%32
seats=np.full_like(x,.42,dtype=float)
seats[(v>1)&(v<10)&(u>2)&(u<30)]=.75
seats[(v>11)&(v<28)&(u>4)&(u<28)]=.97
seats[(v>=26)&(v<30)&(u>4)&(u<28)]=1.1
seats[(v==11)&(u>3)&(u<29)]=.51
seats*=rng.uniform(.86,1.04,(8,16))[y//32,x//32]
seat=texture('Seat rows',seats[:,:,None])
y,x=np.indices((512,512))
tone=.97+rng.normal(0,.085,x.shape)+.025*np.sin(y/4)+.022*np.cos(x/6)
grass=texture('Close cut',tone[:,:,None])
stone=bpy.data.images.load(os.path.abspath('public/concrete_wall_004.jpg'));stone.pack()
paving=np.full_like(x,.93,dtype=float)+rng.normal(0,.038,x.shape)
paving[((x+((y//12)%2)*16)%32==0)|(y%12==0)]=.6
tile=texture('Paver bond',paving[:,:,None])
for short,code in colors.items():
    mat=bpy.data.materials.new(short)
    mat.use_nodes=True
    shader=mat.node_tree.nodes['Principled BSDF']
    color=[(int(code[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
    shader.inputs['Base Color'].default_value=color
    mat.diffuse_color=color
    shader.inputs['Roughness'].default_value=.31 if short=='Glass' else .67
    if short in ('Steel','Frame','Tube','Glass'):shader.inputs['Metallic'].default_value=.37
    image=seat if short in keys[keys.index('Cobalt'):] else dict(Turf=grass,Mown=grass,Steps=stone,Tile=tile).get(short)
    if image:
        tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=image
        if short=='Steps':
            mat.node_tree.links.new(tex.outputs[0],shader.inputs['Base Color'])
        else:
            mul=mat.node_tree.nodes.new('ShaderNodeMixRGB')
            mul.blend_type='MULTIPLY'
            mul.inputs[0].default_value=1
            mul.inputs[1].default_value=color
            mat.node_tree.links.new(tex.outputs[0],mul.inputs[2])
            mat.node_tree.links.new(mul.outputs[0],shader.inputs['Base Color'])
def face(m,a,b,c,d,s=1,t=1):
    i=len(P)
    P.extend([a,b,c,d]);F.append((i,i+1,i+2,i+3))
    M.append(keys.index(m));UV.extend([(0,0),(s,0),(s,t),(0,t)])
def beam(m,a,b,w,d=None):
    a=Vector(a);b=Vector(b)
    n=(b-a).normalized()
    u=Vector((0,0,1) if abs(n.z)<.999 else (1,0,0)).cross(n).normalized()
    v=n.cross(u)*((d or w)/2)
    u*=w/2
    edges=(u+v,v-u,-u-v,u-v)
    for i in range(4):
        p=edges[i-1];q=edges[i]
        face(m,a+p,a+q,b+q,b+p,1,(b-a).length/5)
def rect(m,x,y,z,w,h,s=1,t=1):
    face(m,(x-w/2,y-h/2,z),(x+w/2,y-h/2,z),(x+w/2,y+h/2,z),(x-w/2,y+h/2,z),s,t)
def box(m,x,y,z,w,d,h):
    a=x-w/2;b=x+w/2;c=y-d/2;e=y+d/2
    rect(m,x,y,z+h,w,d,w/7,d/7)
    for i,j,k,l in [(a,c,b,c),(b,c,b,e),(b,e,a,e),(a,e,a,c)]:
        face(m,(i,j,z),(k,l,z),(k,l,z+h),(i,j,z+h),max(abs(i-k),abs(j-l))/8,h/6)
def curve(m,x,y,z,r,start,stop,n=36):
    for i in range(n):
        c=start+(stop-start)*i/n;d=start+(stop-start)*(i+1)/n
        face(m,(x+r*cos(c),y+r*sin(c),z),(x+(r+.13)*cos(c),y+(r+.13)*sin(c),z),
             (x+(r+.13)*cos(d),y+(r+.13)*sin(d),z),(x+r*cos(d),y+r*sin(d),z))
def pitch():
    rect('Track',0,0,.09,86,126)
    rect('Turf',0,0,.11,75,111,10,14)
    for i in range(10):
        rect('Mown',0,-49.875+10.5*i,.12,74,5.25,10.2,1)
    z=.158
    rect('Light',0,0,z,68,.13)
    curve('Light',0,0,z,9.1,0,2*pi,56)
    rect('Light',0,0,z,.28,.28)
    for s in [-1,1]:
        end=s*52.5
        rect('Light',s*34,0,z,.13,105)
        rect('Light',0,end,z,68,.13)
        rect('Light',0,s*41.5,z,.24,.24)
        curve('Light',0,s*41.5,z,9.1,-pi/2-.91+(s<0)*pi,-pi/2+.91+(s<0)*pi,20)
        for depth,width in [(5.5,18.32),(16.5,40.32)]:
            rect('Light',0,end-s*depth,z,width,.13)
            for side in [-1,1]:rect('Light',side*width/2,end-s*depth/2,z,.13,depth)
        for side in [-1,1]:
            x=side*3.66
            beam('Light',(x,end,.13),(x,end,2.57),.12)
            beam('Light',(x,end,2.57),(x,end+s*1.75,2.5),.067)
            beam('Light',(x,end+1.75*s,2.5),(x,end+s*2.35,.15),.063)
            beam('Light',(34*side,end,.13),(34*side,end,1.8),.046)
            box('Amber',34*side+.19,end,1.5,.38,.02,.29)
        beam('Light',(-3.72,end,2.57),(3.72,end,2.57),.125)
        for k in range(32):
            x=-3.66+7.32*k/31
            beam('Light',(x,end+s*1.75,2.5),(x,end+s*2.35,.16),.017)
        for k in range(11):
            yy=end+s*(1.75+.60*k/10)
            beam('Light',(-3.66,yy,2.5-.23*k),(3.66,yy,2.5-.23*k),.017)
    for x in (-41.3,41.3):
        for y in range(-54,55,9):box('Blue' if y%18==0 else 'Light',x,y,.15,.15,8.91,.84)
    for y in (-60.6,60.6):
        for x in range(-36,37,9):box('Blue' if x%18==0 else 'Light',x,y,.15,8.9,.15,.84)
pitch()
# Four sections of the bowl. Loft from squared inner corners to rounded stands.
def profile(wall,t,depth,z):
    side=wall%2==0
    power=22-depth*16
    norm=(1+abs(t)**power)**(-1/power)
    a=(1 if side else t)*norm*(43+48*depth)
    b=(t if side else 1)*norm*(63+47*depth)
    return Vector((a if wall in (0,3) else -a,b if wall in (0,1) else -b,z))
def shell(wall,n,a,b,h1,h2,material):
    for i in range(n):
        t=-1+2*i/n;u=t+2/n
        m=material[i] if not isinstance(material,str) else material
        face(m,profile(wall,t,a,h1),profile(wall,u,a,h1),profile(wall,u,b,h2),profile(wall,t,b,h2),1,1)
def bowl(wall,n,rows):
    def ring(a,b,h1,h2,m):shell(wall,n,a,b,h1,h2,m)
    # Floor and embedded foundation
    ring(.0,.0,.03,1.26,'Steps')
    ring(.0,.447,1.20,12.80,'Steps')
    ring(.45,.45,13,16.2,'Concourse')
    ring(.445,.555,16.2,16.2,'Steps')
    ring(.45,.46,16.2,18.38,'Steps')
    ring(.38,.405,15.98,16.56,'Steps')
    ring(.45,.45,16.22,17.4,'Glass')
    ring(.453,.43,17.4,17.56,'Steel')
    ring(.448,.465,17.6,18.22,'Steps')
    ring(.46,1,17.53,33.5,'Steps')
    ring(1,1,32,36,'Steps')
    ring(.995,1.025,36,36.2,'Steel')
    ring(1.025,1.025,36.2,34,'Steps')
    ring(1,.46,32.5,16.6,'Frame')
    ring(.45,1.015,7,7.1,'Steps')
    ring(1.015,1.015,7.1,5.7,'Steps')
    ring(1.018,1.018,5.7,0,'Concourse')
    ring(1.018,1.07,0,0,'Tile')
    ring(1.07,1.07,0,-3,'Steps')
    ring(.445,.925,14.95,15.1,'Steps')
    ring(.925,.925,15.1,12.4,'Concourse')
    ring(.92,.92,12.6,8,'Glass')
    ring(.926,.926,12.59,11.91,'Frame')
    ring(.85,.85,17.6,23.1,'Glass')
    ring(.56,.56,0,23.2,'Steps')
    if wall==2:
        ring(.84,1.035,18,18.1,'Steel')
        ring(1.035,1.035,18.1,16.2,'Steps')
        ring(.94,.94,16,8,'Glass')
    for i in range(n):
        t=-1+2*i/n; u=t+2/n
        span=u-t
        def point(f,r,h):return profile(wall,t+span*f,r,h)
        for tier,(start,end,z,height) in enumerate([(0,.44,1.42,11.99),(.46,1,18.38,16.33)]):
            col=rows[i]
            if tier==1 and wall==2 and 4<=i<10:col='Ice'
            for j in range(4):
                a=j/4;b=(j+1)/4
                a0=start+a*(end-start);a1=start+b*(end-start)
                h=z+a*height;hh=z+b*height
                face(col,point(.07,a0,h),point(.93,a0,h),point(.93,a1,hh),point(.07,a1,hh),1.2,1 if tier else .75)
                face('Tie',point(.07,a0,h-.16),point(.93,a0,h-.16),point(.93,a0,h),point(.07,a0,h))
            # Chunked concrete steps cast fine shadows and break up the colour.
            for r in range(18):
                a=start+(end-start)*r/18
                b=start+(end-start)*(r+1)/18
                level=z+height*(r/18)
                face('Steps',point(-.065,a,level),point(.065,a,level),point(.065,b,level),point(-.065,b,level))
                face('Tube',point(-.065,b,level),point(.065,b,level),point(.065,b,level+height/18),point(-.065,b,level+height/18))
            # Tunnel mouths and stair handrails
            a=start+(end-start)*.24;h=z+height*.24
            face('Board',point(-.13,a,h+.12),point(.13,a,h+.12),point(.13,a+.065,h+2.1),point(-.13,a+.065,h+2.1))
            beam('Steel',point(0,start,z+.6),point(0,end,z+height+.6),.07)
        # Main bearing ribs and glass-fronted entry modules.
        beam('Steps',point(0,.81,.08),point(0,.94,32.2),.86,1.65)
        beam('Steps',point(0,.49,12.8),point(0,1.012,33.5),1.12,1.44)
        beam('Steps',point(0,1.02,.05),point(0,1.02,7.13),.8)
        for j in (.1,.3,.5,.7):
            face('Glass',point(j,1.022,.23),point(j+.17,1.022,.23),point(j+.17,1.022,4.4),point(j,1.022,4.4))
        if i%4==1 and wall in (1,3):
            beam('Steps',point(.5,1.30,.1),point(.5,1.02,7),6,.7)
            for s in (.15,.85):beam('Steel',point(s,1.30,1.1),point(s,1.02,8),.12)
        # Open concourse bays, railings and glass frontage mullions.
        for f in (.1,.3,.5,.7,.9):
            beam('Tube',point(f,.947,8.1),point(f,.947,15.12),.094)
        for h in (7.55,8.19,12.42,14.89):
            beam('Steel',point(0,1.01,h),point(1,1.01,h),.12)
        for f in (0,.5):
            beam('Steps',point(f,.97,7.04),point(f,.97,15.5),.51)
        for z1 in (16.7,17.1,17.6):
            beam('Steel',point(0,.44,z1),point(1,.44,z1),.079)
        for f in (.0,.25,.5,.75):
            beam('Frame',point(f,.44,16.3),point(f,.44,17.61),.067)
        if wall in (0,2):
            beam('Tube',point(.5,.96,7),point(.5,.93,21),.22)
    if wall in (1,3):
        s=1 if wall==1 else -1
        box('Frame',0,s*109,35.7,24,1.9,11.5)
        box('Board',0,s*107.9,36.4,22.5,.34,10.1)
        for x in (-10,-5,0,5,10):box('Tube',x,109*s,21,.46,.4,26.8)
        for yoff in [0.0,.3]:
            beam('Tube',(-11,107.6*s,35.81+yoff),(11,107.6*s,35.81+yoff),.17)
        for x in (-11,-6,-1,4,9):
            beam('Steel',(x,110*s,31),(x,110*s,47),.23)
        for i in range(12):box('Light',-10.45+1.9*i,s*107.7,46.8,1.55,.41,.47)
rainbow=['Cobalt','Cobalt','Cyan','Cyan','Ice','Lime','Lime','Yellow','Yellow','Orange','Orange','Red','Orange','Yellow','Lime','Lime']
for wall in range(4):
    rows=rainbow if wall==0 else ['Cobalt']*5+['Cyan']*4+['Lime']*3+['Yellow']*2+['Orange']*2 if wall==2 else ['Cyan','Ice','Cyan','Cyan','Cobalt','Cobalt','Cobalt','Cobalt','Cyan','Cyan','Ice','Cyan']
    bowl(wall,len(rows),rows)
# Front and rear coordinates measured on the OSM roof outlines in pitch axes.
# Western roof rises to two crests and sweeps past the bowl at both ends.
def wing(west,t,v):
    k=abs(t)
    if west:
        x=-(119-45*k*k)*(1-v)-(53-8*k*k)*v
        y=t*(161-15*v)
        z=49.2+5.3*math.sin(k*pi)-24.7*k**3+1.6*math.sin(v*pi)
        if k<.42:
            x+=v*(.42-k)*2
    else:
        x=(99-20*k*k)*(1-v)+(46-6*k*k)*v
        y=t*(95-31*v)
        z=43.8-5.3*k*k+1.2*math.sin(v*pi)-1.2*v
    return Vector((x,y,z))
def canopy(west,n):
    def p(t,v,z=0):return wing(west,t,v)+Vector((0,0,z))
    for i in range(n):
        t=i/n*2-1;u=(i+1)/n*2-1
        for j in range(5):
            a=j/5;b=(j+1)/5
            face('Canvas',p(t,a),p(u,a),p(u,b),p(t,b))
            if i in (0,n-1):
                end=t if i==0 else u
                face('Tube',p(end,a),p(end,b),p(end,b,-1.1),p(end,a,-1.1))
            # Curved horizontal stringers
            beam('Slate',p(t,a,-.28),p(u,a,-.28),.18)
            if j in (0,2,4):
                beam('Frame',p(t,a,-3.25),p(u,a,-3.25),.36)
                beam('Frame',p(t,a,-3.25),p(u,a,-.3),.15)
            # Perpendicular tapered trusses
            beam('Frame',p(t,a,-.27),p(t,b,-.27),.32)
            beam('Tube',p(t,a,-3.25),p(t,b,-3.25),.35)
            beam('Frame',p(t,a,-3.25),p(t,a,-.27),.22)
            for q in (a,b):
                beam('Frame',p(t,q,-.27),p(t,(a+b)/2,-3.25),.145)
        for j in (0,1):
            face('Steel',p(t,j),p(u,j),p(u,j,-1.04),p(t,j,-1.04))
            beam('Frame',p(t,j,-.93),p(u,j,-.93),.21)
        beam('Tube',p(t,0,.03),p(t,1,.03),.084)
        for j in range(1,3):
            a=t+(u-t)*j/3
            beam('Slate',p(a,0,-.37),p(a,.55,-.37),.103)
            beam('Slate',p(a,.55,-.37),p(a,1,-.37),.103)
        if i%2==1 and (not west or abs(t)<.5):
            beam('Tie',p(t,.84,-3.5),p(u,.84,-3.5),.8,.83)
            for j in range(6):
                a=t+(u-t)*(.12+.13*j)
                beam('Light',p(a,.84,-3.84),p(a+.105*(u-t),.84,-3.84),.62,.48)
    for end in (-1,1):
        for j in range(5):
            a=j/5;b=(j+1)/5
            beam('Tube',p(end,a,-3.25),p(end,b,-3.25),.33)
            beam('Frame',p(end,a,-3.25),p(end,a,-.27),.22)
            beam('Frame',p(end,a,-3.25),p(end,b,-.27),.155)
    supports=[-13,-9,-4,0,4,9,13] if west else [-7,-4,0,4,7]
    for k in supports:
        t=k*2/n
        foot=p(t,.11 if west else .012)
        foot.z=0
        if not west:
            foot.x=max(foot.x,99)
        elif k==0:
            foot.y=10
        box('Steps',foot.x,foot.y,-2,3,3,3.2)
        for step in (-1,1):
            beam('Steel',foot,p(t+step*2/n,.135 if west else .026,-2.7),1.1)
            beam('Frame',foot,p(t+step*2/n,.07 if west else .015,-.3),.36)
        if west:beam('Steel',foot,p(t,.27,-3),.94)
        beam('Tube',p(t,.27,-3),p(t,.08,-3),.47)
        beam('Frame',p(t,.27,-3),p(t,.27,-.16),.24)
    if west:
        for j in range(14):
            t=(j-7)/7;u=(j-6)/7
            a=p(t*.52,1);b=p(u*.52,1)
            c=Vector((-38+5*u*u,u*62,48.1+4*sin(abs(u)*2)))
            d=Vector((-38+5*t*t,t*62,48.1+4*sin(abs(t)*2)))
            face('Tube',a,b,c,d)
            beam('Frame',d,c,.57)
            beam('Frame',a,d,.25)
            for j in range(1,4):beam('Frame',a.lerp(d,j/4),b.lerp(c,j/4),.13)
            for j in range(1,3):beam('Frame',a.lerp(b,j/3),d.lerp(c,j/3),.12)
canopy(True,28);canopy(False,16)
# Apron
for x in (-98,98):
    rect('Tile',x,0,.022,32,166,5,26)
for y in (-116,116):
    rect('Tile',0,y,.022,138,23,24,4)
for s in (-1,1):
    box('Concourse',-102,s*20,0,20,39,7)
    rect('Tile',-102,s*20,7.07,20,39,3,6)
    for k in range(9):
        y=s*(k*4.25+2)
        box('Glass',-112.04,y,.15,.22,3.75,4)
        box('Steel',-112.2,y,4.85,.38,3.28,.16)
    beam('Tube',(-112,s*.6,8),(-112,s*39.5,8),.12)
    for k in range(5):beam('Tube',(-112,s*(k*9.5+.7),7),(-112,s*(k*9.5+.7),8),.09)
    beam('Steps',(-126,s*46,.08),(-98,s*46,7.06),9,.86)
# West entry stair, split landing, glass rail and service windows.
for i in range(30):
    x=-123+i*.355
    box('Steps',x,0,0,.355,10,.233*(i+1))
for y in (-5,0,5):
    beam('Tube',(-123,y,1),(-112.35,y,8),.11)
    for i in range(0,30,4):
        x=-123+i*.355
        beam('Tube',(x,y,.233*i),(x,y,.233*i+1.13),.084)
for y in (-28,-16,16,28):
    box('Steel',-98,y,7,6,6,7)
    box('Glass',-101.02,y,8,.05,5.2,5.25)
    for k in range(7):box('Frame',-101.06,y-2.3+k*.78,8,.06,.04,5.3)
for x in (-96,-92):
    beam('Steel',(x,-23,14.3),(x,23,14.3),.5)
for y in range(-23,24,3):
    beam('Steel',(-102,y,14.34),(-92,y,14.34),.23)
for x in (-100,-96):
    for y in (-18,-9,0,9,18):beam('Tube',(x,y,7),(x,y,14.35),.22)
# Entrance sign in the west facade.
box('Slate',-103,0,13.8,.26,28.4,2.2)
letters=bpy.data.curves.new('Stadium sign','FONT')
letters.body='수 원 월 드 컵 경 기 장'
letters.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
letters.size=2.5;letters.align_x='CENTER';letters.extrude=.04
sign=bpy.data.objects.new('West entrance',letters)
bpy.context.collection.objects.link(sign)
sign.location=(-103.2*cos(.1164),-103.2*sin(.1164),14.25)
sign.rotation_euler=(pi/2,0,-pi/2+.1164)
letters.materials.append(bpy.data.materials['Light'])
bpy.context.view_layer.objects.active=sign
sign.select_set(True)
bpy.ops.object.convert(target='MESH')
# Circular concrete stair towers behind the two goal-end stands.
for s in (-1,1):
    for x in (-56,-38,-19,19,38,56):
        y=s*(104-(abs(x)/34)**2)
        for k in range(12):
            a=k*pi/6;b=(k+1)*pi/6
            def edge(a,h):return (x+4.4*cos(a),y+4.4*sin(a),h)
            face('Steps',edge(a,.03),edge(b,.03),edge(b,24),edge(a,24))
            for h in (6,12,18,24):beam('Frame',edge(a,h),edge(b,h),.23)
            face('Slate',edge(a,24),edge(b,24),(x+.02*cos(b),y+.02*sin(b),24),(x+.02*cos(a),y+.02*sin(a),24))
# Bake rotation. Top of pitch points 6.66 degrees west of north.
c=cos(.1164);s=sin(.1164)
verts=[(x*c-y*s,y*c+x*s,z) for x,y,z in P]
mesh=bpy.data.meshes.new('Suwon Big Bird')
mesh.from_pydata(verts,[],F)
for name in keys:mesh.materials.append(bpy.data.materials[name])
mesh.polygons.foreach_set('material_index',M)
uv=mesh.uv_layers.new()
uv.data.foreach_set('uv',[v for pair in UV for v in pair])
bpy.context.collection.objects.link(bpy.data.objects.new('Suwon World Cup Stadium',mesh))
print(len(verts),'vertices')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Stadium.blend'),compress=True,relative_remap=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/stadium.glb'),export_image_format='AUTO')
# Blender 4.3 exports a Multiply node's texture but can drop its tint.
# Retain a single repeated seat atlas in the GLB, using the specified glTF factor.
def preserve_tints(path):
    import json, struct
    with open(path,'rb') as src:raw=src.read()
    chunk_length=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+chunk_length])
    for mat in doc['materials']:
        if 'baseColorTexture' in mat['pbrMetallicRoughness'] and mat['name']!='Steps':
            mat['pbrMetallicRoughness']['baseColorFactor']=list(bpy.data.materials[mat['name']].diffuse_color)
    block=json.dumps(doc,separators=(',',':')).encode()
    block+=b' '*(-len(block)%4)
    body=raw[20+chunk_length:]
    with open(path,'wb') as out:
        out.write(struct.pack('<4sIII4s',b'glTF',2,20+len(block)+len(body),len(block),b'JSON')+block+body)
preserve_tints('public/stadium.glb')
