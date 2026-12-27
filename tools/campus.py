"""blender -b -t 4 -P tools/campus.py"""
import bpy as b,math,os,random
import numpy as np
import sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import school_cladding, school_sashes, school_threshold
import east_wing, basketball, portico, goalposts, gatehouse, field_shelter, webtoon, frontage, bus_shelter, cafe
from school_profile import elevation, bay, lift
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
 v=55.5-y/h*46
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
 for px,py,wx,wy in [(-35,35,2.6,3.3),(7,35,2.6,3.3),(-13,35,5.3,2.5),(-9,32,8.3,.9),(18.45,24.3,.94,2.1),(27,11.53,5.54,1.26),(30.7,12.57,1.55,.83),(-27,47,5,1.5)]:
  wear+=np.exp(-((u-px)/wx)**2-((v-py)/wy)**2)
 wear=np.clip(wear*(1+medium*.58+fine*.42)-.38,0,.82)
 rgba=np.ones((h,w,4),dtype='f')
 rgba[:,:,:3]=np.clip(tone[:,:,None]+wear[:,:,None]*[.24,-.24,.1],0,1)
 grid.pixels.foreach_set(rgba.ravel());grid.update();grid.pack()
 return grid
turf=field_image()
palette.update(east_wing.colors)
palette.update(basketball.colors)
palette.update(portico.colors)
palette.update(gatehouse.colors)
palette.update(field_shelter.colors)
palette.update(webtoon.colors)
palette.update(frontage.colors)
palette.update(cafe.colors)
finishes=east_wing.finishes(texture)
finishes.update(basketball.finishes(texture))
finishes.update(portico.finishes(texture))
finishes.update(gatehouse.finishes(texture))
finishes.update(field_shelter.finishes(texture))
finishes.update(frontage.finishes(texture))
finishes.update(cafe.finishes(texture))
finishes.update(Rose=surface,Siding=surface)
finishes.update(dict(Grass=turf,Red=surface,Panel=surface,White=surface,Dusty=surface))
# The gym clerestory is made of small, square glass blocks. The standard
# four-metre UV repeat fits twenty courses without modelling each block.
def gym_glass():
 gy,gx=np.indices((320,320))
 u=gx%16;v=gy%16
 tile=.89+.028*np.sin(3*(gx//16)+7*(gy//16))
 tile=tile+.059*np.cos(u*.43)*np.sin(v*.43)
 tile[(u==0)|(v==0)]=.54
 tile[(u==1)|(v==15)]=.98
 return texture('Gym glass blocks',tile)
palette.update(GymBlocks='959aa1',GymInfill='accac8')
finishes.update(GymBlocks=gym_glass())
school_cladding.install(palette,finishes)
for name,c in palette.items():
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes['Principled BSDF']
 p.inputs['Base Color'].default_value=[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 p.inputs['Roughness'].default_value=.16 if name in ('Glass','Curtain','LabPane','LabFilm','GymBlocks') else .74
 if name in school_cladding.roughness:p.inputs['Roughness'].default_value=school_cladding.roughness[name]
 m.diffuse_color=p.inputs['Base Color'].default_value
 if name in ('Glass','Stainless','GateSteel','Brass','LabPane','LabFilm'):
  p.inputs['Metallic'].default_value=.44
 if name in finishes:
  n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=finishes[name]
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
  F.append([i+j for j in reversed(f)]);M.append(list(palette).index(mat));scale={'Pavers':2,'Landing':1.4,'Slat':.96,'PierGrey':.42,'PierPale':.42,'PierCap':.42}.get(mat,4)
  UV.extend([(0,v/scale),(u/scale,v/scale),(u/scale,0),(0,0)])
def wing(x,y,n,d,f):
 w=n*4;h=f*3.64
 # The covered passage cuts into the southeast corner of the school.
 # Keep the north elevation continuous at b=-11.
 def core(left,right,front):
  length=front-y+d
  at=(front+y-d)/2
  box('Panel',(left+right)/2,at,-.45,right-left,length,h+.45)
  trim=0 if left==8*bay else .45
  box('Teal',(left+right)/2,at,h,right-left+trim,length+trim,.18)
 if y==0:
  core(-46,8*bay,0)
  core(8*bay,46,-4.505)
 else:core(x-w/2,x+w/2,y)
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
 for s in [-1,1]:
  cut=4.49 if y==0 and s==1 else 0
  box('Stone',x+s*w/2,y-(d+cut)/2,h,.24,d-cut,.64)
 if y==0:return
 for j in range(n//2):
  a=x-w/2+3+j*7
  box('Frame',a,y-d/2,h+.19,1.65,1.2,1.1)
  for k in range(8):box('Metal',a,y-d/2+.62,h+.3+k*.1,1.38,.04,.05)
wing(0,0,23,11,5)
wing(-36,-10,5,9,5);wing(36,-10,5,9,5)
# Panel cladding, mirrored stair cores and mechanical penthouses.
for s in (-1,1):
 front=1 if s<0 else -4.49
 box('White',s*(23+4*bay),(front-11)/2,-.2,46-8*bay+.12,front+11,19.6)
 box('Red',s*(23+4*bay),(front-11)/2,17.7,46-8*bay+.16,front+11.06,1.7)
box('White',8*bay,-2.245,.03,.139,4.49,19.36)
for x in (-35,0,33):
 box('White',x,-6,18.25,8,5,2.6)
 box('Teal',x,-6,20.85,8.3,5.35,.16)
# Roof plant visible in the school prospectus. Four clusters between the
# three headhouses, with paired discharge fans and shaded front grilles.
for centre,count in ((-25.4,2),(-15.3,3),(10.8,3),(21.1,2)):
 box('Metal',centre,-3.4,18.35,count*2.29,1.41,.46)
 for j in range(count):
  x=centre+2.29*(j-(count-1)/2)
  box('Frame',x,-3.4,18.81,2.05,1.17,1.98)
  box('Recess',x,-2.79,18.95,.64,.075,1.71)
  for i in range(7):box('Zinc',x,-2.74,19+i*.247,.64,.043,.042)
  for side in (-1,1):
   q=x+side*.494
   box('Metal',q,-3.4,20.79,.89,.94,.08)
   for i in (-1,0,1):box('Satin',q+i*.21,-3.4,20.872,.038,.915,.031)
# End stairs have double doors under green visors.
for x in (-35,33):
 box('Metal',x,-3.42,18.42,2.24,.24,2.01)
 for side in (-1,1):box('Panel',x+side*.54,-3.27,18.46,1.046,.13,1.91)
 box('Teal',x,-2.99,20.45,2.64,1.16,.108)
# Sixteen paired window groups between the stairs. The centreline runs
# between bays 8 and 9. Two top rows are clear of the stepped red bands.
frontStart=len(V)
for k in range(5):
 z=k*3.64
 for j in range(16):
  x=(j-7.5)*5
  red=abs(x)<(3-k)*5
  mat='Rose' if red else 'Siding' if k<4 and abs(x)<30 else 'Panel'
  top='Red' if abs(x)<(4-k)*5 and k<4 and k>0 else mat
  box(mat,x,.18,z,4.99,.26,.95)
  box(mat,x,.18,z+2.73,4.99,.26,.91)
  for a in [-2.3,2.3]:box(mat,x+a,.18,z+.95,.39,.26,1.78)
  box('Recess',x,.035,z+.95,4.2,.06,1.78)
  box('Stainless',x,.23,z+.91,4.26,.32,.08)
  box('Frame',x,.12,z+2.69,4.18,.12,.055)
  # The uppermost windows flank a wide opaque insert. The 2022 court
  # photograph shows a continuous row of four panes one storey down.
  step=.832 if k==4 else 1.04
  for l in range(4):
   q=x+((l-2 if l<2 else l-1) if k==4 else l-1.5)*step
   box(random.choice(['Glass','Glass','Curtain']),q,.09,z+1,step-.03,.035,1.32)
   box('Glass',q,.09,z+2.36,step-.03,.035,.29)
   box('Frame',q-step*.5+.008,.13,z+1,.063,.092,1.69)
  box('Frame',x,.13,z+2.34,4.17,.1,.079)
  # The pink spine continues up through the two bays flanking the clock.
  jamb='Rose' if k==3 and abs(x)==2.5 else mat
  if k==4:
   box('Frame',x,.164,z+.97,.838,.112,1.75)
   for edge in [-.392,.392]:box('Satin',x+edge,.229,z+.98,.025,.019,1.72)
  else:box('Frame',x,.153,z+.98,.095,.112,1.74)
  box('Frame',x+2.07,.16,z+.98,.052,.103,1.74)
  if jamb!=mat:box(jamb,x-math.copysign(2.3,x),.321,z+.94,.396,.052,1.79)
  box('Metal',x,.248,z+2.652,4.18,.158,.045)
  box('Satin',x,.324,z+.953,4.3,.135,.032)
  if k==1 and top=='Red':
   # Break the strip at the taller ground floor so the groove stays level.
   box('Rose',x,.316,z-.91,4.99,.025,.91)
   box('Rose',x,.316,z,4.99,.025,.92)
  elif k in (2,3) and top=='Red':box('Rose',x,.316,z-.91,4.99,.025,1.83)
box('Panel',0,.1,18.1,80,.5,1.7)
for x in range(-40,41,2):box('Frame',x,.235,19.75,.039,.04,.53)
for h in (19.96,20.26):box('Frame',0,.234,h,80,.05,.044)
for i in range(frontStart,len(V)):
 x,y,z=V[i]
 V[i]=(x*bay/5,y,z)
box('Dark',0,.42,.01,7,.25,3.1)
for side in [-1,1]:
 box('Frame',side*3.26,.91,.1,.25,1.02,2.8)
 box('Rose',side*3.53,.98,.1,.31,1.24,2.8)
box('Rose',0,.95,2.90,7.84,1.33,.43)
for i in range(-2,3):
 box('Glass',i*1.26,.65,.12,1.2,.15,2.8)
 box('Frame',i*1.26+.57,.75,.15,.07,.09,2.81)
def disk(mat,x,y,z,r,depth):
 b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=depth,location=(x,-y,z),rotation=(math.pi/2,0,0))
 b.context.object.data.materials.append(b.data.materials[mat])
# The shield is distinct from the round mark on the east stair. The 2026
# sports photograph resolves its outline and a raised blossom. Approximate
# the flower with a radial pattern, leaving the tiny lettering unmarked.
def plaque():
 outline=[(0,.80),(-.21,.774),(-.39,.7),(-.62,.672),(-.62,-.04),(-.603,-.21),
          (-.54,-.37),(-.43,-.53),(-.27,-.671),(-.076,-.772),(0,-.8)]
 outline.extend([(-x,z) for x,z in outline[-2:0:-1]])
 def vertex(p,d,k=1):
  u,h=p
  return (25.67+k*u,-d,18.88+k*h)
 def face(material,pts):
  n=len(V)
  V.extend(pts);F.append(tuple(range(n,n+len(pts))))
  M.append(list(palette).index(material));UV.extend([(0,0)]*len(pts))
 # Projecting dark return, wine-coloured rim and recessed pale field.
 for p,q in zip(outline,outline[1:]+outline[:1]):
  face('Metal',[vertex(p,.35),vertex(q,.35),vertex(q,.534),vertex(p,.534)])
  face('Red',[vertex(p,.534),vertex(q,.534),vertex(q,.534,.874),vertex(p,.534,.874)])
  face('Pole',[vertex(p,.534,.874),vertex(q,.534,.874),vertex(q,.49,.874),vertex(p,.49,.874)])
  face('White',[vertex((0,0),.49),vertex(p,.49,.874),vertex(q,.49,.874)])
 for i in range(6):
  a=math.pi*i/3
  x=25.67+.255*math.sin(a);z=18.979+lift+.255*math.cos(a)
  disk('Red',x,.539,z,.143,.098)
  disk('White',x,.59,z,.06,.01)
 disk('Red',25.67,.566,18.979+lift,.158,.15)
 disk('Gold',25.67,.649,18.979+lift,.063,.026)
plaque()
sign_face=b.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
font=b.data.curves.new('School name','FONT');font.body='한 봄 고 등 학 교';font.align_x='CENTER';font.size=3.78;font.extrude=.087
font.font=sign_face
obj=b.data.objects.new('Sign',font);b.context.collection.objects.link(obj);obj.location=(31.52,-.44,18.45+lift);obj.rotation_euler.x=math.pi/2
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
rear.scale=(.77,)*3;rear.location=(35.1,19.61,18.45+lift);rear.rotation_euler.z=math.pi
b.context.collection.objects.link(rear)
# Side windows below the parapet wrap toward the red stair tower.
for side in (-1,1):
 box('White',side*46.09,-12.3,0,.18,13.3,18.18)
 box('Red',side*46.14,-12.3,17.7,.19,13.5,1.7)
 box('Glass',side*46.22,-12.43,.12,.15,1.31,17.63)
 for k in range(5):
  for y in ([-14.77,-17.41] if side<0 else [-7.09,-9.83]):
   box('Glass',side*46.27,y,k*3.64+1,.16,2.35,1.7)
   for w in (-1,0,1):box('Frame',side*46.38,y+w*.58,k*3.64+1,.047,.048,1.73)
   box('Frame',side*46.38,y,k*3.64+2.22,.065,2.4,.058)
 for k in range(15):box('Metal',side*46.35,-12.43,1.15+k*1.08,.06,1.4,.065)
 span=20 if side<0 else 14.51
 for k in range(11):box('Frame',side*46,-19+k*span/10,19.38,.06,.06,.78)
 for k in range(3):box('Frame',side*46,-19+span/2,19.53+.28*k,.05,span,.04)

# Apply the measured frontage proportions to the main block only.
# All annexes, court and street objects retain their own field datum.
for i,(x,y,z) in enumerate(V):
 V[i]=(x,y,elevation(z))
school_cladding.project(V,F,M,UV,palette,bay,lift)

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
# Rounded canopy and recessed doors at the west end of the classroom wing.
box('Metal',-41.13,1.02,.078,3.47,.22,2.72)
for x in [-41.89,-40.37]:
 box('Glass',x,1.17,.171,1.46,.08,2.38)
 box('Frame',x,1.25,.972,1.49,.063,.086)
arc('Teal',-41.13,2.44,2.71,5.12,3.23,.62)
arc('Satin',-41.13,4.026,2.649,5.16,.095,.62)
portico.shelter(box,rod,arc,V)
# OSM 763497388. Build the hall on its own slightly rotated axes.
hallStart=len(V)
cx=-60.4
box('Forest',cx,33.35,0,18.52,40.4,13.6)
box('White',cx,33.35,13.6,18.72,40.6,.27)
# The light roof has a straight edge in the aerial view. Fine seams and
# four thin uprights are approximations based on the field photographs.
for j in range(33):
 box('Frame',cx,14.15+1.2*j,13.867,18.46,.031,.012)
for x in (cx-9.085,cx+9.085):
 box('Foil',x,33.35,13.862,.092,40.27,.071)
for y in (18.4,28.3,38.2,48.1):
 rod('Stainless',(cx,y,13.85),(cx,y,17.07),.023,6)
for y in (13.1,53.6):
 side=1 if y>20 else -1
 # Projected south-end spacing is about 2.4m. The other end is
 # partly hidden by trees, so the pane count there is an estimate.
 box('White',cx,y,6.33,16.62,.12,4.31)
 for j in range(7):
  x=cx-7.2+j*2.4
  w=1.52 if j in (0,6) else 1.69
  box('Panel',x,y+side*.08,6.51,w,.092,3.95)
  box('Frame',x,y+side*.098,6.48,w+.05,.15,.052)
 for j in range(6):
  box('Glass',cx-7.5+j*3,y+side*.08,2.31,1.26,.12,.92)
# Athletic field elevation. The south end is partly hidden by the mint
# annex. Continue the observed two-pane rhythm across that short gap.
box('White',-51.115,33.35,6.33,.15,34.5,4.31)
for j in range(14):
 y=17.36+j*2.46
 box('Foil',-51.024,y,6.49,.04,1.58,3.99)
 box('GymBlocks',-51.001,y,6.52,.03,1.54,3.93)
 box('Frame',-51.008,y,6.48,.105,1.63,.063)
for j in range(7):
 y=18.59+j*4.92
 rod('Stainless',(-51.028,y,.24),(-51.028,y,13.05),.056,8)
 box('Frame',-51.028,y,12.89,.165,.164,.18)
 for z in (1.2,4.3,7.4,10.5):
  box('Foil',-51.045,y,z,.178,.15,.05)
# Pale spandrels and lower glazing behind the green screens. Do not
# interpret sheltered openings obscured by trees as exterior entrances.
for j in range(6):
 y=21.05+j*4.92
 box('Foil',-51.11,y,1.84,.087,4.06,2.68)
 box('GymInfill',-51.057,y,2.81,.056,3.84,1.57)
 box('Glass',-51.059,y,1.95,.048,3.84,.79)
 for d in (-.95,0,.95):
  box('Frame',-51.025,y+d,1.93,.041,.053,.86)
 box('Frame',-51.026,y,2.74,.045,3.89,.054)
box('Foil',-51.11,17.37,1.84,.087,1.78,2.68)
box('GymInfill',-51.057,17.37,2.81,.056,1.56,1.57)
box('Glass',-51.059,17.37,1.95,.048,1.56,.79)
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
for z in (4.83,6.24,10.66,13.37):
 box('Foil',-51.117,33.35,z,.069,40.28,.038)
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
for x in [-49.02,-40.79]:box('White',x,47.65,11.15,.183,13.5,.044)
for y in [40.98,54.32]:box('White',-44.9,y,11.15,8.4,.183,.044)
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
field_shelter.build(box,rod,V,F,M,UV,palette)
portico.clock(box,rod,disk,V,F,M,UV,palette)
portico.entrance(box,rod)
school_sashes.build(V,F,M,UV,palette)
school_threshold.build()
east_wing.annex(box,rod,V,F,M,UV,palette)
webtoon.build(box,rod,V,F,M,UV,palette)
# Grass field and blue basketball court.
box('Grass',-5.9,32.5,.028,82.8,46,.05)
UV[-20:-16]=[(0,0),(1,0),(1,1),(0,1)]
basketball.court(box,rod,circle,V,F,M,UV,palette)
goalposts.build(rod)
gatehouse.build(box,rod,V,F,M,UV,palette)
bus_shelter.build(box,rod,arc,V,F,M,UV,palette)
frontage.build(box,rod,arc,V,F,M,UV,palette)
cafe.build(box,rod,arc,V,F,M,UV,palette)
for x in range(-36,37,12):
 if -11<x<5:continue
 for a in (-1,1):box('Metal',x+a,55,0,.1,.5,.48)
 for a in range(4):box('Wood',x,55+a*.14,.48,2.5,.12,.08)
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

from glb_materials import preserve_tints
preserve_tints('public/campus.glb',finishes)
