"""blender -b -t 4 -P tools/campus.py"""
import bpy as b,math,os,random
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
random.seed(16)
V=[];F=[];M=[];UV=[]
palette={'Brick':'a86848','Stone':'ded9cc','Metal':'364353','Frame':'d5d9d5','Glass':'456579','Curtain':'82979c','Teal':'397770','Road':'89867c','Gold':'eac584','White':'faf7eb','Clay':'aa4834','Grass':'6a8c47','Wood':'846549','Dark':'202630'}
palette.update(Red='b62f47',Green='08784c',Mint='9ce5db',Blue='4074ac',Navy='253962',Panel='c2c2ca')
textures=dict(Brick='red_brick_03',Stone='concrete_wall_004',Grass='grass_path_2',Road='asphalt_02')
for name,c in palette.items():
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes['Principled BSDF']
 p.inputs['Base Color'].default_value=[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 p.inputs['Roughness'].default_value=.16 if name in ('Glass','Curtain') else .74
 if name in textures:
  n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=b.data.images.load(os.path.abspath('public/'+textures[name]+'.jpg'))
  m.node_tree.links.new(n.outputs[0],p.inputs['Base Color'])
def box(mat,x,y,z,w,d,h):
 i=len(V)
 for k in (0,h):
  for a,c in [(-1,1),(1,1),(1,-1),(-1,-1)]:V.append((x+a*w/2,-y+c*d/2,z+k))
 for f,u,v in [((3,2,1,0),w,d),((4,5,6,7),w,d),((0,1,5,4),w,h),((1,2,6,5),d,h),((2,3,7,6),w,h),((3,0,4,7),d,h)]:
  F.append([i+j for j in f]);M.append(list(palette).index(mat));UV.extend([(0,0),(u/4,0),(u/4,v/4),(0,v/4)])
def wing(x,y,n,d,f):
 w=n*4;h=f*3.64
 box('Panel',x,y-d/2,-.45,w,d,h+.45)
 box('Teal',x,y-d/2,h,w+.45,d+.45,.18)
 for s in [-1,1]:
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
for k in range(5):
 for j in range(-9,10):
  x=j*4
  mat='Red' if abs(j)<=3-k and k<4 else ('White' if k<4 and abs(j)<7 else 'Panel')
  box(mat,x,.24,k*3.64-.14,3.986,.13,.99)
  box(mat,x,.24,k*3.64+2.98,3.986,.13,.49)
  box(mat,x-1.88,.24,k*3.64+.8,.32,.135,2.2)
  for l in (-1,0,1):box('Frame',x+.82*l,.18,k*3.64+.88,.065,.05,2.05)
box('Panel',0,.1,18.1,80,.5,1.7)
for x in range(-39,40,2):box('Metal',x,.36,18.2,.022,.022,1.6)
for j in range(-2,3):box('Red',j*4,.32,3,3.99,.16,1.5)
box('Red',0,.3,7,12,.16,1.1)
box('Red',0,.3,10.25,6,.16,1.5)
box('Dark',0,.42,.01,7,.25,3.1)
for i in range(-2,3):
 box('Glass',i*1.26,.65,.12,1.2,.15,2.8)
 box('Frame',i*1.26+.57,.75,.15,.07,.09,2.81)
def disk(mat,x,y,z,r,depth):
 b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=depth,location=(x,-y,z),rotation=(math.pi/2,0,0))
 b.context.object.data.materials.append(b.data.materials[mat])
disk('Metal',0,.59,11,.79,.21);disk('White',0,.72,11,.71,.07)
box('Dark',0,.78,11,.055,.04,.57);box('Dark',.2,.78,11,.44,.04,.055)
disk('Red',25.8,.54,18.93,.79,.2);disk('White',25.8,.68,18.93,.59,.08)
for i in range(8):
 a=i*math.pi/4
 disk('Red',25.8+.34*math.sin(a),.74,18.93+.34*math.cos(a),.11,.06)
font=b.data.curves.new('School name','FONT');font.body='한 봄 고 등 학 교';font.align_x='CENTER';font.size=1.95;font.extrude=.04
font.font=b.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
obj=b.data.objects.new('Sign',font);b.context.collection.objects.link(obj);obj.location=(32.6,-.62,18.36);obj.rotation_euler.x=math.pi/2
obj.data.materials.append(b.data.materials['Red']);b.context.view_layer.objects.active=obj;obj.select_set(True);b.ops.object.convert(target='MESH')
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
box('Road',0,24,-.19,123,92,.2)
box('Brick',0,4,.02,84,8,.04)
for s in (-1,1):
 for i in range(12):
  x=s*(7.5+i*2.65)
  arc(['Teal','White','Mint','White'][i%4],x,9,2.99,4.5,2.65,.71,True)
  box('Wood',x,7.7,0,.125,.125,3.47)
  box('Metal',x,7.7,2.2,.15,.15,1.27)
  for j in range(4):box('Wood',x,10.3-j*.65,0,2.65,.66,.24+j*.22)
 for y in (2,9):
  box('Wood',s*4.5,y,0,.3,.3,4.4)
  box('Frame',s*4.5,y,3.6,.24,.24,2.65)
for i in range(5):box('Stone',0,6,.04+i*.15,12,12-i*.69,.16)
arc('Teal',0,5.7,3.87,11,10.4,1.63)
for y in (1,3,5,7,9,11):arc('Frame',0,y,3.95,11,.14,1.63)
# West gym hall and east wing.
box('Green',-52,35,0,19,40,13.6)
box('White',-52,35,13.6,19.25,40.2,.27)
for j in range(13):
 y=17+j*3
 box('White',-42.44,y,5,0.2,2.99,6.3)
 box('Curtain',-42.3,y,5.15,.15,2.3,5.96)
 for k in range(10):box('Frame',-42.15,y,5.29+k*.59,.1,2.3,.05)
box('Mint',-42,51,0,6,8,11)
for j in range(3):
 for y in (49,52):box('Glass',-38.9,y,1+j*3.5,.2,1.7,2)
box('Panel',45,31,3.4,14,44,7.35)
box('Red',45,31,10.7,14.2,44.2,4.6)
box('White',45,31,15.3,14.35,44.3,.19)
box('Stone',45,31,0,9,44,3.4)
box('Panel',38,5,4,6,10,3)
for j in range(11):
 y=11+j*4
 box('Metal',38,y,0,.45,.46,3.4)
 for z in (4.35,8,11.5):
  box('Glass',37.84,y,z,.18,3.3 if j<6 else 1.3,1.74)
  box('Frame',37.72,y,z,.09,.075,1.74)
for j in range(18):
 box('Red',38+j*.8,53.17,10.8,.07,.14,4.5)
for x in (40,43,46,49):
 box('Glass',x,53.18,11.4,2.35,.11,1.95)
for j in range(8):box('Frame',45,36+j*2,15.51,1.3,1.4,1.1)
# Grass field and blue basketball court.
box('Grass',-3,34,.028,77,43,.05)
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
for j in range(23):box('Green',33,34,.2+j*.244,.025,32,.025)
for x in (-35,10):
 for y in (31.5,38.5):box('White',x,y,.08,.12,.12,2.4)
 box('White',x,35,2.48,.14,7.1,.12)
# Street edge and gate. The exact opening width is approximate.
for x in (39,48):
 box('Metal',x,58,0,1.38,1.3,2.85)
 box('Stone',x,58,2.85,1.53,1.42,.16)
 box('Panel',x,58.67,.76,.95,.05,1.46)
 box('Green',x,58.71,1.02,.39,.04,.95)
 box('Frame',x,58,3,.082,.08,2.1)
for x in range(-55,55):
 if 38<=x<=49:continue
 box('Metal',x,58,0,.055,.055,1.48)
 box('Stone',x,58,0,1.01,.22,.24)
 box('Frame',x,58,1.39,1.01,.054,.066)
 for j in range(1,5):box('Frame',x+j*.2,58,.17,.026,.025,1.22)
for x in range(-38,39,8):
 if abs(x)<8:continue
 for y in (7.7,10.2):box('Wood',x,y,0,.1,.1,3.1)
for x in range(-36,37,12):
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
mesh.polygons.foreach_set('material_index',M)
uv=mesh.uv_layers.new()
uv.data.foreach_set('uv',[c for pair in UV for c in pair])
b.context.collection.objects.link(b.data.objects.new('Hanbom',mesh))
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Hanbom.blend'),relative_remap=True,compress=True)
b.ops.export_scene.gltf(filepath=os.path.abspath('public/campus.glb'),export_image_format='AUTO')
