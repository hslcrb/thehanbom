"""blender -b -t 4 -P tools/campus.py"""
import bpy as b,math,os,random
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
random.seed(16)
V=[];F=[];M=[];UV=[]
palette={'Brick':'a86848','Stone':'ded9cc','Metal':'364353','Frame':'d5d9d5','Glass':'456579','Curtain':'82979c','Teal':'397770','Road':'89867c','Gold':'eac584','White':'faf7eb','Clay':'aa4834','Grass':'6a8c47','Wood':'846549','Dark':'202630'}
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
 box('Brick',x,y-d/2,-.45,w,d,h+.45)
 box('Teal',x,y-d/2,h,w+.45,d+.45,.18)
 for s in [-1,1]:
  a=y-d/2+s*d/2
  box('Stone',x,a,h,w,.28,.62)
  box('Metal',x,a,h+.62,w+.2,.39,.08)
  for k in range(f):
   z=k*3.64
   box('Stone',x,a,z,w,.24,.34)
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
wing(-53,55,5,40,3)
box('Stone',0,1,0,11,4,20)
box('Metal',0,3.05,.36,8.8,.24,18)
for i in range(7):
 for j in range(9):box('Glass',1.2*(i-3),3.2,.4+j*1.95,1.14,.12,1.87)
box('Dark',0,3.34,14,10,.2,2.65)
font=b.data.curves.new('School name','FONT');font.body='한 봄 고 등 학 교';font.align_x='CENTER';font.size=2.24;font.extrude=.04
font.font=b.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
obj=b.data.objects.new('Sign',font);b.context.collection.objects.link(obj);obj.location=(0,-3.48,14.55);obj.rotation_euler.x=math.pi/2
obj.data.materials.append(b.data.materials['Gold']);b.context.view_layer.objects.active=obj;obj.select_set(True);b.ops.object.convert(target='MESH')
box('Metal',0,5,3.95,14,6,.36)
for x in (-6,6):box('Stone',x,7,0,.5,.5,4)
for i in range(4):box('Stone',0,6,.04+i*.1,13,7-i*.84,.1)
box('Road',0,24,-.19,123,92,.2)
box('Clay',0,35,.016,78,35,.035)
box('Grass',0,35,.052,69,28,.025)
for x in (-33,0,33):box('White',x,35,.08,.12,25,.01)
for y in (22.5,47.5):box('White',0,y,.08,66,.12,.01)
for s in [-1,1]:
 for y in (31.5,38.5):box('White',s*33,y,.08,.12,.12,2.4)
 box('White',s*33,35,2.48,.14,7.1,.12)
 for i in range(4):box('White',0,35+s*(14.5+i*.84),.053,77,.06,.01)
for i in range(-27,28):
 x=i*2
 box('Metal',x,58,0,.09,.09,2.1)
 for j in range(5):box('Frame',x+j*.4,58,0,.034,.035,1.8)
for h in (.25,1.78):box('Metal',0,58,h,110,.07,.08)
for x in range(-36,37,12):
 for y in (13,55):
  for a in [-1,1]:box('Metal',x+a,y,0,.1,.5,.48)
  for a in range(4):box('Wood',x,y+a*.14,.48,2.5,.12,.08)
mesh=b.data.meshes.new('Campus');mesh.from_pydata(V,[],F)
for name in palette:mesh.materials.append(b.data.materials[name])
mesh.polygons.foreach_set('material_index',M)
uv=mesh.uv_layers.new()
uv.data.foreach_set('uv',[c for pair in UV for c in pair])
b.context.collection.objects.link(b.data.objects.new('Hanbom',mesh))
b.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Hanbom.blend'),relative_remap=True,compress=True)
b.ops.export_scene.gltf(filepath=os.path.abspath('public/campus.glb'),export_image_format='AUTO')
