"""blender -b -t 4 -P tools/campus.py"""
import bpy as b,math,os,random
import numpy as np
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
random.seed(16)
V=[];F=[];M=[];UV=[]
palette={'Brick':'a86848','Stone':'ded9cc','Metal':'364353','Frame':'d5d9d5','Glass':'3a4a52','Curtain':'999d99','Teal':'397770','Road':'89867c','Gold':'eac584','White':'faf7eb','Clay':'aa4834','Grass':'93b146','Wood':'846549','Dark':'202630'}
palette.update(Red='aa3450',Dusty='b65f61',Recess='32363e',Stainless='c2c7ce',Pole='8f393f',Green='08784c',Mint='9ce5db',Blue='4074ac',Navy='253962',Panel='c2c2ca')
palette.update(Forest='16674f',Foil='375e56',Ivory='ede9db',Canvas='e3d7b6')
textures=dict(Brick='red_brick_03',Stone='concrete_wall_004',Road='asphalt_02')
# Tileable microtextures for aluminium panel joints and close-cut sports turf.
def texture(name,tone):
 n=len(tone)
 im=b.data.images.new(name,width=n,height=n,alpha=False)
 pix=np.ones((n,n,4),dtype='f')
 pix[:,:,:3]=np.clip(tone,0,1)[:,:,None]
 im.pixels.foreach_set(pix.ravel())
 im.update();im.pack()
 return im
rng=np.random.default_rng(1910)
y,x=np.indices((512,512))
joint=.97+rng.normal(0,.017,x.shape)
joint[(x%128==0)|(y%128==0)]=.51
joint[(x%128==1)|(y%128==1)]=.73
surface=texture('Panel joints',joint)
# Non-periodic wear at the goal mouths, halfway and the basketball boundary.
# Sample in metres so each marking stays in one place in both renderers.
def field_image():
 w,h=1280,650
 grid=b.data.images.new('Natural turf',width=w,height=h,alpha=False)
 y,x=np.indices((h,w))
 u=x/w*82.8-47.3
 v=55.5-y/h*43
 def value_noise(nx,ny):
  src=rng.normal(0,1,(ny+1,nx+1))
  a=x*nx/w;b=y*ny/h
  i=a.astype(int);j=b.astype(int)
  f=a-i;g=b-j
  return ((1-f)*src[j,i]+f*src[j,i+1])*(1-g)+((1-f)*src[j+1,i]+f*src[j+1,i+1])*g
 broad=value_noise(24,19)
 medium=value_noise(124,86)
 fine=value_noise(406,225)
 blades=rng.normal(0,.063,(h,w))
 tone=.89+broad*.052+medium*.058+fine*.043+blades+.19*np.roll(blades,1,0)
 wear=np.zeros_like(tone)
 for px,py,wx,wy in [(-35,35,3.6,4.5),(10,35,3.4,4.4),(-13,35,5.3,2.5),(-9,32,8.3,.9),(14,22,2,.66),(-27,47,5,1.5)]:
  wear+=np.exp(-((u-px)/wx)**2-((v-py)/wy)**2)
 wear=np.clip(wear*(1+medium*.58+fine*.42)-.38,0,.82)
 rgba=np.ones((h,w,4),dtype='f')
 rgba[:,:,:3]=np.clip(tone[:,:,None]+wear[:,:,None]*[.24,-.24,.1],0,1)
 grid.pixels.foreach_set(rgba.ravel());grid.update();grid.pack()
 return grid
turf=field_image()
for name,c in palette.items():
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes['Principled BSDF']
 p.inputs['Base Color'].default_value=[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 p.inputs['Roughness'].default_value=.16 if name in ('Glass','Curtain') else .74
 m.diffuse_color=p.inputs['Base Color'].default_value
 if name in ('Glass','Stainless'):
  p.inputs['Metallic'].default_value=.44
 if name in ('Grass','Red','Panel','White','Dusty'):
  n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=turf if name=='Grass' else surface
  mix=m.node_tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY'
  mix.inputs[0].default_value=1
  mix.inputs[1].default_value=m.diffuse_color
  m.node_tree.links.new(n.outputs[0],mix.inputs[2])
  m.node_tree.links.new(mix.outputs[0],p.inputs['Base Color'])
 if name in textures:
  n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=b.data.images.load(os.path.abspath('public/'+textures[name]+'.jpg'))
  m.node_tree.links.new(n.outputs[0],p.inputs['Base Color'])
def box(mat,x,y,z,w,d,h):
 i=len(V)
 for k in (0,h):
  for a,c in [(-1,1),(1,1),(1,-1),(-1,-1)]:V.append((x+a*w/2,-y+c*d/2,z+k))
 for f,u,v in [((3,2,1,0),w,d),((4,5,6,7),w,d),((0,1,5,4),w,h),((1,2,6,5),d,h),((2,3,7,6),w,h),((3,0,4,7),d,h)]:
  F.append([i+j for j in reversed(f)]);M.append(list(palette).index(mat));UV.extend([(0,v/4),(u/4,v/4),(u/4,0),(0,0)])
def wing(x,y,n,d,f):
 w=n*4;h=f*3.64
 box('Panel',x,y-d/2,-.45,w,d,h+.45)
 box('Teal',x,y-d/2,h,w+.45,d+.45,.18)
 for s in [-1,1]:
  if y==0 and s==1:continue
  a=y-d/2+s*d/2
  box('Stone',x,a,h,w,.28,.62)
  box('Metal',x,a,h+.62,w+.2,.39,.08)
  for k in range(f):
   z=k*3.64
   box('Panel',x,a,z,w,.24,.34)
   for j in range(n):
    q=x-w/2+2+j*4
    box('Dark',q,a+s*.04,z+.78,3.44,.12,2.26)
    box('Stone',q,a+s*.18,z+.72,3.6,.49,.13)
    box('Stone',q,a+s*.24,z+3,3.64,.68,.12)
    for l in range(4):
     box(random.choice(['Glass','Glass','Curtain']),q-1.23+.82*l,a+s*.12,z+.89,.78,.05,2.02)
    box('Frame',q,a+s*.16,z+2.34,3.32,.05,.06)
  for j in range(0,n+1,2):box('Stone',x-w/2+j*4,a+s*.06,0,.33,.44,h)
 for s in [-1,1]:box('Stone',x+s*w/2,y-d/2,h,.24,d,.64)
 for j in range(n//2):
  a=x-w/2+3+j*7
  box('Frame',a,y-d/2,h+.19,1.65,1.2,1.1)
  for k in range(8):box('Metal',a,y-d/2+.62,h+.3+k*.1,1.38,.04,.05)
wing(0,0,23,11,5)
wing(-36,-10,5,9,5);wing(36,-10,5,9,5)
# Panel cladding, mirrored stair cores and mechanical penthouses.
for s in (-1,1):
 box('White',s*43,-5,-.2,6.2,12,19.6)
 box('Red',s*43,-5,17.7,6.24,12.06,1.7)
for x in (-35,0,33):
 box('White',x,-6,18.25,8,5,2.6)
 box('Teal',x,-6,20.85,8.3,5.35,.16)
# Sixteen paired window groups between the stairs. The centreline runs
# between bays 8 and 9. Two top rows are clear of the stepped red bands.
for k in range(5):
 z=k*3.64
 for j in range(16):
  x=(j-7.5)*5
  red=abs(x)<(3-k)*5
  mat='Red' if red else 'White' if k<4 and abs(x)<30 else 'Panel'
  top='Red' if abs(x)<(4-k)*5 and k<4 and k>0 else mat
  box(mat,x,.18,z,4.99,.26,.95)
  box(mat,x,.18,z+2.73,4.99,.26,.91)
  for a in [-2.3,2.3]:box(mat,x+a,.18,z+.95,.39,.26,1.78)
  box('Recess',x,.035,z+.95,4.2,.06,1.78)
  box('Stainless',x,.23,z+.91,4.26,.32,.08)
  box('Frame',x,.12,z+2.69,4.18,.12,.055)
  for l in range(4):
   q=x+(l-1.5)*1.04
   box(random.choice(['Glass','Glass','Curtain']),q,.09,z+1,1.01,.035,1.32)
   box('Glass',q,.09,z+2.36,1.01,.035,.29)
   box('Frame',q-.512,.13,z+1,.052,.092,1.69)
  box('Frame',x,.13,z+2.34,4.17,.1,.056)
  box('White',x,.215,z+.98,.82,.19,1.74)
  if k and k<4 and top=='Red':box('Red',x,.316,z-.91,4.99,.025,1.83)
box('Panel',0,.1,18.1,80,.5,1.7)
for x in range(-39,40,2):box('Metal',x,.36,18.2,.022,.022,1.6)
box('Dark',0,.42,.01,7,.25,3.1)
for i in range(-2,3):
 box('Glass',i*1.26,.65,.12,1.2,.15,2.8)
 box('Frame',i*1.26+.57,.75,.15,.07,.09,2.81)
def disk(mat,x,y,z,r,depth):
 b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=depth,location=(x,-y,z),rotation=(math.pi/2,0,0))
 b.context.object.data.materials.append(b.data.materials[mat])
disk('Metal',0,.59,11,.64,.21);disk('White',0,.72,11,.59,.07)
box('Dark',0,.78,11,.055,.04,.57);box('Dark',.2,.78,11,.44,.04,.055)
# Use a maroon shield outline and petals in relief, not a flat disk.
profile=[(-.695,.72),(-.36,.69),(0,.77),(.36,.69),(.695,.72),(.64,-.15),(.5,-.45),(.23,-.67),(0,-.8),(-.23,-.67),(-.5,-.45),(-.64,-.15)]
for layer,(scale,mat) in enumerate([(1,'Red'),(.882,'White'),(.785,'Red')]):
 for i,(x,z) in enumerate(profile):
  a,h=profile[(i+1)%len(profile)]
  n=len(V)
  V.extend([(25.8+u*scale,-.61-layer*.01,18.94+v*scale) for u,v in [(0,0),(a,h),(x,z)]])
  F.append((n,n+1,n+2));M.append(list(palette).index(mat));UV.extend([(0,0)]*3)
for i in range(6):
 a=i*math.pi/3
 disk('White',25.8+.245*math.sin(a),.652,19.03+.245*math.cos(a),.104,.051)
disk('Gold',25.8,.65,19.03,.094,.06)
font=b.data.curves.new('School name','FONT');font.body='한 봄 고 등 학 교';font.align_x='CENTER';font.size=2.4;font.extrude=.04
font.font=b.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
obj=b.data.objects.new('Sign',font);b.context.collection.objects.link(obj);obj.location=(32.6,-.62,18.36);obj.rotation_euler.x=math.pi/2
obj.data.materials.append(b.data.materials['Red']);b.context.view_layer.objects.active=obj;obj.select_set(True);b.ops.object.convert(target='MESH')
# On the north elevation the name appears in light lettering on the red
# parapet. The two glazed vertical strips sit in a dark, recessed wall.
for side in (-1,1):
 box('Red',side*36,-19.22,18.16,20.15,.36,1.88)
 for col in (-1,1):
  box('Glass',side*21+col*1.91,-11.88,1.04,1.23,.31,15.8)
  for j in range(15):box('Metal',side*21+col*1.91,-12.09,1.35+1.04*j,1.31,.08,.085)
 box('Metal',side*21,-11.44,0,9.76,.68,19.5)
 box('Red',side*12,-11.34,18.16,8.22,.67,1.88)
box('White',0,-15,.1,16,8.5,19.38)
box('Red',0,-19.35,17.96,16,.43,1.61)
box('Glass',0,-19.6,.19,7.25,.29,18.81)
for k in range(-3,4):box('Frame',k*1.14,-19.79,.16,.072,.064,18.95)
for k in range(11):box('Metal',0,-19.77,.49+k*1.75,7.34,.11,.072)
for side in (-1,1):
 box('White',side*3.74,-19.75,.08,.45,.51,19.32)
 for k in range(3):box('Frame',side*36,-19.7,20.18+.28*k,20.19,.039,.042)
 for k in range(11):box('Frame',side*36-10+k*2,-19.7,19.97,.049,.049,.79)
rear=obj.copy()
rear.data=obj.data.copy();rear.name='North lettering'
rear.data.materials[0]=b.data.materials['White']
rear.location=(35.1,19.52,18.55);rear.rotation_euler.z=math.pi
b.context.collection.objects.link(rear)
# Side windows below the parapet wrap toward the red stair tower.
for side in (-1,1):
 box('White',side*46.09,-12.3,0,.18,13.3,18.18)
 box('Red',side*46.14,-12.3,17.7,.19,13.5,1.7)
 box('Glass',side*46.22,-12.43,.12,.15,1.31,17.63)
 for k in range(5):
  for y in [-14.77,-17.41]:
   box('Glass',side*46.27,y,k*3.64+1,.16,2.35,1.7)
   for w in (-1,0,1):box('Frame',side*46.38,y+w*.58,k*3.64+1,.047,.048,1.73)
   box('Frame',side*46.38,y,k*3.64+2.22,.065,2.4,.058)
 for k in range(15):box('Metal',side*46.35,-12.43,1.15+k*1.08,.06,1.4,.065)
 for k in range(11):box('Frame',side*46,-19+k*2,19.38,.06,.06,.78)
 for k in range(3):box('Frame',side*46,-9,19.53+.28*k,.05,20,.04)

def arc(mat,x,y,h,w,d,rise,along=False):
 for i in range(16):
  a=i/8-1;c=(i+1)/8-1
  z0=h+rise*(1-a*a);z1=h+rise*(1-c*c)
  shift=(a+c)*w/4
  box(mat,x if along else x+shift,y+shift if along else y,(z0+z1)/2,d if along else w/16+.008,w/16+.008 if along else d,.085)
  for k in range(len(V)-8,len(V)):
   u,v,t=V[k];V[k]=(u,v,t+(z1-z0)*((-v-y if along else u-x)-shift)*16/w)
def circle(mat,x,y,z,r,start=0,stop=2*math.pi,width=.065):
 for j in range(42):
  a=start+(stop-start)*j/42;c=start+(stop-start)*(j+1)/42
  n=len(V)
  for u,v in [(a,r),(a,r+width),(c,r+width),(c,r)]:V.append((x+math.cos(u)*v,-y+math.sin(u)*v,z))
  F.append((n,n+1,n+2,n+3));M.append(list(palette).index(mat));UV.extend([(0,0)]*4)
def rod(mat,start,end,r,sides=8):
 # Cylindrical steelwork, sharing the same mesh and materials as the walls.
 a,c=[Vector((x,-y,z)) for x,y,z in (start,end)]
 n=(c-a).normalized()
 u=n.orthogonal().normalized()*r
 v=n.cross(u)
 first=len(V)
 for t in range(sides):
  theta=math.tau*t/sides
  delta=u*math.cos(theta)+v*math.sin(theta)
  V.extend([tuple(a+delta),tuple(c+delta)])
 for t in range(sides):
  left=first+t*2;right=first+((t+1)%sides)*2
  F.append((left,right,right+1,left+1));M.append(list(palette).index(mat));UV.extend([(0,0)]*4)

box('Road',-6,19,-.19,132,88,.2)
box('Brick',0,4,.02,84,8,.04)
for s in (-1,1):
 for i in range(12):
  x=s*(7.5+i*2.65)
  arc(['Teal','White','Mint','White'][i%4],x,9,2.99,4.5,2.65,.71,True)
  box('Wood',x,7.7,0,.125,.125,3.47)
  box('Metal',x,7.7,2.2,.15,.15,1.27)
  for j in range(4):box('Wood',x,10.3-j*.65,0,2.65,.66,.24+j*.22)
 for y in (1.2,5.7,10.9):
  rod('Stainless',(s*4.55,y,.18),(s*4.55,y,4.42),.12,16)
  rod('Pole',(s*4.55,y,.85),(s*4.55,y,3.45),.137,16)
 x=s*4.55
 rod('Stainless',(x,10.9,3.99),(x,10.9,7.31),.075,12)
 for anchor,z in [(0,5.62),(s*7.6,2.93)]:
  rod('Stainless',(x,10.9,7.26),(anchor,11,z),.037)
 rod('Stainless',(x,10.9,7.26),(x,5.7,4.54),.034)
for i in range(-6,7):
 x=i*.72
 z=5.26-1.63*(x/5.5)**2
 def point(a):return x+math.cos(a)*.19,11.03,z+math.sin(a)*.19
 for j in range(14):rod('Stainless',point(j*math.tau/14),point((j+1)*math.tau/14),.022,5)
arc('Stainless',0,11.03,3.46,11,.065,1.61)
for i in range(5):box('Stone',0,6,.04+i*.15,12,12-i*.69,.16)
arc('Teal',0,5.7,3.87,11,10.4,1.63)
for y in (1,3,5,7,9,11):arc('Frame',0,y,3.95,11,.14,1.63)
# OSM 763497388. Build the hall on its own slightly rotated axes.
hallStart=len(V)
cx=-60.4
box('Forest',cx,33.35,0,18.52,40.4,13.6)
box('White',cx,33.35,13.6,18.72,40.6,.27)
for y in (13.1,53.6):
 for j in range(6):
  x=cx-7.5+j*3
  box('White',x,y,5.72,3,.12,4.86)
  box('Curtain',x,y+.09*(1 if y>20 else -1),5.9,2.61,.1,4.48)
  box('Glass',x,y+.08*(1 if y>20 else -1),2.31,1.26,.12,.92)
for j in range(11):
 y=16.6+j*2.21
 box('White',-51.06,y,5.21,.21,2.21,4.87)
 box('Curtain',-50.94,y,5.39,.12,1.72,4.49)
 for k in range(11):box('Frame',-50.86,y,5.4+k*.441,.046,1.75,.029)
 if j%2==0:
  rod('Stainless',(-51,y,10),(-51,y,16.3),.034,6)
  box('Frame',-51,y,12.63,.22,.18,.26)
for j in range(7):
 y=17.2+j*3.72
 box('Green',-50.09,y,.01,2,3.69,2.56)
 box('Foil',-49.01,y,.17,.1,3.53,2.28)
 box('Green',-48.94,y,.22,.065,3.36,2.14)
 for k in range(5):box('Teal',-48.89,y-1.53+.765*k,.2,.041,.035,2.18)
 box('White',-48.86,y,1.07,.043,.68,.71)
 for k in range(4):box('Metal',-48.83,y,1.51+k*.055,.02,.51,.02)
 box('Stainless',-48.89,y+1.52,.96,.076,.046,.28)
box('Green',-49.99,28.36,2.55,2.56,26.12,.14)
for z in (2.77,5,10.3):
 box('Foil',-51.06,33.35,z,.14,40.28,.063)
for i in range(hallStart,len(V)):
 x,v,z=V[i]
 V[i]=(x+.013*(v+33.35),v+.013*(cx-x),z)

# Three-storey mint annex and south stair head. The narrow service alley
# between the two buildings is visible from above.
box('Mint',-44.9,47.65,0,8.4,13.5,10.55)
box('Teal',-44.9,47.65,10.55,8.4,13.5,.07)
box('Green',-44.9,47.65,10.62,8.19,13.27,.025)
for x in [-49.02,-40.79]:box('Mint',x,47.65,10.55,.16,13.5,.6)
for y in [40.98,54.32]:box('Mint',-44.9,y,10.55,8.4,.16,.6)
box('Mint',-43.51,53.32,.02,5.82,2.42,12.17)
box('White',-43.51,53.32,12.19,5.84,2.47,.115)
box('Teal',-43.51,53.32,12.31,5.6,2.27,.03)
box('Recess',-41.19,54.57,.08,1.24,.12,10.65)
for i in range(7):
 box('Glass',-41.19,54.66,.18+1.49*i,1.15,.086,1.44)
 box('Metal',-41.19,54.73,.08+1.49*i,1.16,.08,.05)
for x in (-44.76,-42.42):
 box('Teal',x,54.65,11.11,.64,.17,.64)
 for k in range(len(V)-8,len(V)):
  xx,v,z=V[k]
  V[k]=(x+.707*(xx-x-z+11.43),v,11.43+.707*(xx-x+z-11.43))
box('Teal',-40.52,53.34,11.07,.16,.54,.54)
for k in range(len(V)-8,len(V)):
 x,v,z=V[k]
 V[k]=(x,-53.34+.707*(v+53.34-z+11.34),11.34+.707*(v+53.34+z-11.34))
for i in range(3):
 h=1.02+3.23*i
 for x in [-46.95,-43.74]:
  box('Metal',x,40.86,h,1.61,.15,1.71)
  for s in (-1,1):box('Glass',x+s*.37,40.76,h+.06,.68,.1,1.58)
  box('Frame',x,40.72,h+1.1,1.55,.07,.047)
 for y in [43.84,48.48,50.33]:
  w=1.51 if y<50 else .88
  box('Metal',-40.65,y,h,.17,w,1.59)
  box('Glass',-40.55,y,h+.08,.07,w-.11,1.45)
  box('Frame',-40.49,y,h+.09,.061,.046,1.45)
 for y in [43.5,47.44,50.51]:
  box('Glass',-49.16,y,h,.11,1.44,1.82)
  box('Frame',-49.23,y,h+1.28,.07,1.48,.064)
 box('Glass',-46.46,53.18,h+1.19,.16,1.37,1.93)
 box('Frame',-46.54,53.18,h+2.47,.046,1.37,.062)
 box('Glass',-40.52,53.13,h+.2,.18,.89,2.41)
for z in [9.64,9.85,10.06,10.27]:box('Metal',-40.57,41.82,z,.13,.94,.12)
for k in range(3):box('Frame',-47.84,54.35,11.23+.29*k,2.47,.043,.045)
for x in [-48.93,-47.7,-46.48]:box('Frame',x,54.35,11.1,.053,.05,.8)
box('Panel',-47.91,53.22,10.7,1.03,1.06,1.95)
for k in range(11):box('Metal',-47.91,53.76,11.1+.13*k,.87,.05,.07)
box('Dark',-47,40.81,.01,2.59,.22,2.42)
arc('Pole',-47,39.46,2.5,3.45,3.31,.43)
for x in (-48.57,-45.43):
 rod('Stainless',(x,38,.02),(x,38,2.62),.047)
# South white tensile shade visible in both the yard and overhead photographs.
# Side trusses are tied together along the crest. Sag between the ribs.
def canopy(a,t,r=0.):
 return (-3.4+(6.22+r)*math.sin(a),51.18+t,(4.44+r)*math.cos(a)+.13)
for t in [-3.45,3.45]:
 for i in range(18):
  a=math.pi*(i/18-.5);q=a+math.pi/18
  for offset in (0,.44):rod('Ivory',canopy(a,t,offset),canopy(q,t,offset),.067,8)
  rod('Ivory',canopy(a,t,.44*(i%2)),canopy(q,t,.44*((i+1)%2)),.037,7)
 for s in [-1,1]:box('Stone',-3.4+s*6.4,51.18+t,.02,.77,.65,.16)
for i in range(21):
 a=math.pi*(i/20-.5)
 if i%2==0:rod('Ivory',canopy(a,-3.45,.46),canopy(a,3.45,.46),.045,7)
 if i<3 or i>=17:continue
 for j in range(8):
  n=len(V)
  for da,dj in [(0,0),(1,0),(1,1),(0,1)]:
   t=(j+dj)/8
   xx,yy,zz=canopy(a+da*math.pi/20,6.98*(t-.5),.52-.1*math.sin(t*math.pi*2)**2)
   V.append((xx,-yy,zz))
  # Inner skin is recessed to keep its face distinct in the Blender mesh.
  V.extend((x,v,z-.035) for x,v,z in V[n:n+4])
  F.extend([(n+3,n+2,n+1,n),(n+4,n+5,n+6,n+7)])
  M.extend([list(palette).index('Canvas')]*2);UV.extend([(0,0)]*8)
box('Panel',45,31,3.4,14,44,4.6)
# The last three bays are an open undercroft visible from the gate.
box('Recess',45,25,0,9,32,3.4)
box('Panel',40.1,47,.035,4.15,12,3.36)
box('Metal',40.1,53.04,.22,3.67,.073,2.8)
for x in [38.95,40.14,41.33]:
 box('Glass',x,53.11,1,.99,.095,1.76)
 box('Foil',x,53.18,2.31,.98,.046,.077)
for x in (43.2,47.3,51.38):
 for y in (42.2,47.38,52.54):
  box('Stone',x,y,.018,.48,.52,3.38)
  box('Dark',x,y,.04,.51,.55,1.04)
  for i in range(3):
   box('Gold',x,y+.284,.17+i*.323,.49,.031,.14)
   for n in range(len(V)-8,len(V)):
    a,v,h=V[n];V[n]=(a,v,h+(a-x)*.39)
  box('Frame',x,y,2.98,.65,.66,.4)
for x in (45.25,49.34):
 box('White',x,47,.024,.079,11.52,.014)
 box('White',x,56.43,.024,.079,3.75,.014)
for y in [42.1,47.38,52.5]:box('Panel',46.9,y,3.07,9.96,.45,.32)
box('Panel',38,5,4,6,10,3)
box('Red',45,20,8,14,22,4.55)
box('Red',45,42,8,14,22,3.45)
box('Stone',45,42,11.46,14,22,.1)
for x in (38.1,51.9):box('Red',x,42,11.49,.23,22,.95)
for y in (31.1,52.9):box('Red',45,y,11.49,14,.23,.95)
box('Red',39.4,34,10,3.5,4.5,3.18)
box('Glass',37.59,34,10.5,.14,1.92,2.22)
for t in range(6):box('Red',37.54,32+t*.15,10,.18,.08,3.17)
for side in (-1,1):
 for idx in range(46):
  base=idx==0
  box('Dusty' if base else 'Red',45+side*3.57,20 if base else 8.95+(idx-1)*.5,12.56 if base else 12.69,7.2,22.56 if base else .042,.125 if base else .043)
  for k in range(len(V)-8,len(V)):
   x,y,z=V[k];V[k]=(x,y,z+1.45*(1-abs(x-45)/7.2))
for end in (9,31):
 # Close the two gables below the standing-seam roof.
 i=len(V)
 V.extend([(38,-end,12.54),(52,-end,12.54),(45,-end,14)])
 F.append((i,i+1,i+2));M.append(list(palette).index('Red'));UV.extend([(0,0),(3.5,0),(1.75,.36)])
for t in range(88):
 y=9.12+t*.25
 box('Red',37.91,y,10.43,.22,.07,2.1)
 if t<12 or t>77:box('Red',37.91,y,8,.22,.075,2.45)
for j in range(11):
 y=11+j*4
 box('Metal',38,y,0,.45,.46,3.4)
 box('Glass',37.88,y,4.35,.24,3.78 if j<6 else 1.14,1.8)
 if j in (1,2,3,4,6,7):box('Glass',37.88,y,8.47,.24,3.57,1.95)
 for z in (4.35,8.47):box('Frame',37.72,y,z,.09,.061,1.91)
# Street-facing elevation. Metal mullions, concrete sills and shades.
for level,xs in enumerate([(39.27,41.4,43.53,45.66,47.79,49.92),(40,42.25,44.5)]):
 for i,x in enumerate(xs):
  z=4.55+level*4.01
  w=1.12 if i in (0,5) else 1.41
  box('Metal',x,53.041,z,w+.13,.157,1.92)
  for j in (-1,1):
   box('Curtain' if (j+i)%4==0 else 'Glass',x+j*w*.255,53.148,z+.071,w*.47,.069,1.78)
  box('Foil',x,53.188,z+1.47,w+.055,.053,.078)
  box('Frame',x,53.14,z-.06,w+.28,.37,.081)
for x in [38.5,50.77]:rod('Stainless',(x,53.18,3.4),(x,53.18,11.94),.052)
box('Metal',45,53.06,3.31,14.12,.33,.111)
for i in range(20):box('Dusty',46.76+i*.26,53.069,8.05,.054,.07,3.37)
for j in range(7):
 y=37+j*2
 box('Frame',45,y,11.56,1.3,1.4,1.1)
 for k in range(5):box('Metal',44.32,y,11.68+k*.16,.05,1.15,.075)
box('Stone',36.7,20,3.24,2.73,22,.18)
for i in range(23):box('Stainless',35.42,9+i,3.39,.046,.046,1.14)
for i in range(5):box('Stainless',35.42,20,3.56+i*.24,.046,22,.045)
# Grass field and blue basketball court.
box('Grass',-5.9,34,.028,82.8,43,.05)
UV[-20:-16]=[(0,0),(1,0),(1,1),(0,1)]
box('Blue',24,34,.08,15.5,30,.03)
for x in (16.7,31.3):box('White',x,34,.115,.085,28,.01)
for y in (20,34,48):box('White',24,y,.115,14.7,.085,.01)
circle('White',24,34,.13,1.8)
for s in (-1,1):
 y=34+s*12.5
 box('Navy',24,34+s*11,.117,4.8,5.8,.01)
 circle('White',24,34+s*8,.14,1.8)
 circle('White',24,y,.14,6.6,0 if s==1 else math.pi,math.pi if s==1 else 2*math.pi)
 box('White',24,y+s*2,0,1.16,1.35,.45)
 box('White',24,y+s*2,.4,.19,.21,3.3)
 box('White',24,y+s,3.45,.15,2.2,.15)
 box('White',24,y,2.95,1.86,.1,1.05)
 box('Navy',24,y-s*.065,3.08,.76,.045,.55)
 circle('Red',24,y-s*.32,3.09,.235,width=.045)
for i in range(17):box('Green',33,18+i*2,0,.09,.09,5.7)
for j in range(35):box('Green',33,34,.2+j*.16,.017,32,.017)
for j in range(200):box('Green',33,18+j*.16,.2,.016,.016,5.5)
for x in (-35,10):
 for y in (31.5,38.5):box('White',x,y,.08,.12,.12,2.4)
 box('White',x,35,2.48,.14,7.1,.12)
# Street edge and gate. The exact opening width is approximate.
for x in (39,48):
 box('Metal',x,63.2,0,1.38,1.3,2.85)
 box('Stone',x,63.2,2.85,1.53,1.42,.16)
 box('Panel',x,63.87,.76,.95,.05,1.46)
 box('Green',x,63.91,1.02,.39,.04,.95)
 box('Frame',x,63.2,3,.082,.08,2.1)
for x in range(-55,55):
 if 38<=x<=49:continue
 box('Metal',x,63.2,0,.055,.055,1.48)
 box('Stone',x,63.2,0,1.01,.22,.24)
 box('Frame',x,63.2,1.39,1.01,.054,.066)
 for j in range(1,5):box('Frame',x+j*.2,63.2,.17,.026,.025,1.22)
# Low masonry piers and sliding barrier at the southern school edge.
for x in [-51,-43,-35,-27,-19,-11,-3,5,13,21,29,37,50]:
 box('Brick',x,63.2,.02,.61,.54,1.52)
 box('Stone',x,63.2,1.54,.68,.64,.1)
for x in (37.2,49.75):
 for step in range(9):
  a=x+step*.154
  rod('Stainless',(a,63.64,.11),(a+.33,63.64,1.4),.032)
  rod('Stainless',(a,63.61,1.4),(a+.33,63.61,.11),.032)
# Dark curved shelter adjacent to the OSM 02085 bus stop, with a shallow seat.
# The published site photo predates the red cladding on the east wing.
arc('Metal',29.9,65.13,2.49,2.51,6.88,.23,True)
for x in (26.65,29.90,33.15):
 for b0 in (64.34,65.55):
  box('Metal',x,b0,.045,.099,.1,2.5)
  box('Foil',x,b0,.02,.152,.164,.28)
 rod('Stainless',(x,64.34,2.12),(x,65.03,2.63),.047)
 box('Foil',x,65.12,2.4,.134,2.34,.094)
 arc('Stainless',x,65.13,2.568,2.53,.073,.23,True)
box('Dark',29.9,66.36,2.47,6.95,.085,.186)
for x in [27.44,29.79,32.141]:
 box('Frame',x,65.71,2.42,1.21,.193,.046)
for x in [27.69,30.2,32.71]:
 box('Metal',x,64.81,.017,.121,.48,.42)
 rod('Stainless',(x,64.58,.36),(x,64.45,.91),.045)
for z in [.43,.645,.792]:
 box('Wood',30.2,64.86 if z==.43 else 64.52,z,5.45,.49 if z==.43 else .075,.12)
# Green municipal plaque and brushed metal notice-board frame.
for x in [27.2,32.3]:
 box('Foil',x,64.37,1.06,1.01,.108,1.13)
 box('Frame',x,64.44,1.12,.9,.04,1.01)
 box('Teal',x,64.47,1.97,.9,.03,.161)
 for i in range(7):box('Metal',x,64.47,1.22+i*.1,.74,.03,.018)
# Roadside lamp with a curved arm on the western side of the gate.
rod('Stainless',(35.6,66.62,.03),(35.6,66.62,5.47),.071,10)
rod('Metal',(35.6,66.62,.04),(35.6,66.62,.73),.119,10)
for i in range(11):
 def bend(k):
  a=(k/11)*math.pi
  return 35.12+.48*math.cos(a),66.62,5.26+.36*math.sin(a)
 rod('Metal',bend(i),bend(i+1),.025,6)
rod('Metal',(34.64,66.62,5.26),(34.64,66.62,5.08),.02)
rod('Ivory',(34.64,66.62,5.08),(34.64,66.62,4.84),.137,12)
for x in range(-38,39,8):
 if abs(x)<8:continue
 for y in (7.7,10.2):box('Wood',x,y,0,.1,.1,3.1)
for x in range(-36,37,12):
 if -11<x<5:continue
 for a in (-1,1):box('Metal',x+a,55,0,.1,.5,.48)
 for a in range(4):box('Wood',x,55+a*.14,.48,2.5,.12,.08)
for i in range(12):
 box('Stone',35,6+i*.32,0,2.36,.32,4.04-i*.33)
for x in (33.9,36.1):
 for i in range(12):box('Metal',x,6+i*.32,3.94-i*.33,.055,.055,1.14)
for x in (55.5,60.5):box('White',x,21,.04,.1,59,.009)
for i in range(18):box('White',58,50-i*2.55,.04,5,.09,.009)
mesh=b.data.meshes.new('Campus');mesh.from_pydata(V,[],F)
for name in palette:mesh.materials.append(b.data.materials[name])
if mesh.validate(verbose=True):
 raise ValueError('Unexpected mesh repair during campus generation')
mesh.polygons.foreach_set('material_index',M)
uv=mesh.uv_layers.new()
uv.data.foreach_set('uv',[c for pair in UV for c in pair])
b.context.collection.objects.link(b.data.objects.new('Hanbom',mesh))
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Hanbom.blend'),relative_remap=True,compress=True)
b.ops.export_scene.gltf(filepath=os.path.abspath('public/campus.glb'),export_image_format='AUTO')

import sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from glb_materials import preserve_tints
preserve_tints('public/campus.glb',{'Red','Grass','Panel','White','Dusty'})
