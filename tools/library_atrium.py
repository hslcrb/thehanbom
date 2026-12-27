"""Suwon Starfield Library. Metres, +Y up the bleachers, Z=0 on level four."""
from math import cos,sin,pi,tau,radians
from pathlib import Path
import bpy,sys,random,subprocess,tempfile
import numpy as np
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='Starfield Suwon | 별마당도서관'
scene.unit_settings.system='METRIC'
rng=random.Random(421)
# Batched solids grouped by storey. Geometry stays editable at full size.
verts,faces,keys,uv=[],[],[],[]
def surface(m,points,st=None):
    i=len(verts)
    faces.append(tuple(range(i,i+len(points))))
    verts.extend(points)
    keys.append(m)
    if st is None:
        a,b,c=map(Vector,points[:3])
        u=(b-a).normalized()
        v=(b-a).cross(c-a).normalized().cross(u)
        st=[(u.dot(p)/2.4,v.dot(p)/2.4) for p in points]
    uv.extend(st)

def batch(label):
    geo=bpy.data.meshes.new(label)
    geo.from_pydata(verts,[],faces)
    mats=list(dict.fromkeys(keys))
    for m in mats:
        geo.materials.append(bpy.data.materials['Atrium'+m])
    geo.polygons.foreach_set('material_index',np.array([mats.index(k) for k in keys],dtype='i'))
    geo.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype='f').ravel())
    geo.update()
    obj=bpy.data.objects.new(label,geo)
    scene.collection.objects.link(obj)
    for a in verts,faces,keys,uv:a.clear()
    return obj

def solid(m,base,h):
    top=[(x,y,z+h) for x,y,z in base]
    surface(m,top)
    surface(m,base[::-1])
    for i in range(len(top)):
        surface(m,[base[i-1],base[i],top[i],top[i-1]])

def box(m,x,y,z,w,d,h,a=0):
    solid(m,[(x+i*cos(a)-j*sin(a),y+i*sin(a)+j*cos(a),z)
        for i,j in ((-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2))],h)

def rod(m,a,b,r,n=8,r2=None):
    p,q=Vector(a),Vector(b)
    d=(q-p).normalized()
    u=d.orthogonal().normalized()
    v=d.cross(u)
    rays=[u*cos(t*tau/n)+v*sin(t*tau/n) for t in range(n)]
    lo=[p+k*r for k in rays]
    hi=[q+k*(r2 if r2 is not None else r) for k in rays]
    for i in range(n):surface(m,[lo[i-1],lo[i],hi[i],hi[i-1]])
    surface(m,hi)
    surface(m,lo[::-1])

def mat(name,hexcode,rough=.53,glow=0,metal=0,alpha=1,src=None):
    m=bpy.data.materials.new('Atrium'+name)
    m.use_nodes=True
    tree=m.node_tree
    node=tree.nodes.get('Principled BSDF')
    color=[(c/255)**2.2 for c in bytes.fromhex(hexcode)]+[1]
    m.diffuse_color=node.inputs['Base Color'].default_value=color
    node.inputs['Roughness'].default_value=rough
    node.inputs['Metallic'].default_value=metal
    node.inputs['Alpha'].default_value=alpha
    if glow:
        node.inputs['Emission Strength'].default_value=glow
        node.inputs['Emission Color'].default_value=color
    if src:
        im=bpy.data.images.load(str(src))
        im.name='Atrium'+name+'.jpg'
        im.pack()
        tex=tree.nodes.new('ShaderNodeTexImage')
        tex.image=im
        tree.links.new(tex.outputs[0],node.inputs['Base Color'])
        if glow:tree.links.new(tex.outputs[0],node.inputs['Emission Color'])
    return m

def finishes():
    for m,c,r in [('Plaster','fff8ed',.77),('Stucco','eee9e3',.6),('Liner','635147',.58),
                  ('Kerb','d8c7b7',.48),('Dark','272020',.43),('Frieze','723a20',.41),
                  ('Cushion','4c6757',.65),('Reed','356047',.78),('Leaf','81a14b',.71)]:
        mat(m,c,r)
    mat('Steel','d3d9d5',.28,metal=.54)
    mat('Brass','cd9f68',.31,metal=.51)
    mat('Wire','5c5d5c',.36,metal=.45)
    mat('Glass','b8d2db',.17,alpha=.135)
    mat('Rim','ffdd98',.22,2.9)
    mat('Spot','fff1cc',.27,4.6)
    mat('Sky','c4e6f8',.34,1.92)
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(['python',str(root/'tools/library_patterns.py'),folder],check=True)
        for key,g,r in [('Marble',0,.32),('Boulevard',.59,.42),('Oak',0,.38),('Stone',0,.35)]:
            mat(key,'ffffff',r,g,src=Path(folder)/(key+'.jpg'))

def guard(w,x,y,z,posts):
    box('Steel',x,y,z,w,.061,.084)
    box('Glass',x,y,z+.08,w,.017,1.11)
    for j in range(posts+1):
        box('Steel',x+w*(j/posts-.5),y,z+.075,.019,.026,1.13)
    box('Steel',x,y,z+1.19,w,.055,.038)
    box('Brass',x,y,z+1.218,w,.058,.018)

def bridge(z):
    # The two end galleries flank the stair landing and stage.
    for s in [-1,1]:
        box('Stucco',0,s*18.6,z-1.04,46,14.8,.96)
        box('Stone',0,s*18.6,z-.08,46,14.8,.08)
        # High white fascia hides the slab and receives reflected light.
        for x,w in ([(0,13.9)] if s<0 else [(-7.4,4),(7.4,4)]):
            box('Plaster',x,s*11.18,z-1.105,w,.103,1.16)
            box('Kerb',x,s*11.115,z-.09,w,.035,.027)
            box('Rim',x,s*11.235,z-1.116,w,.044,.019)
            guard(w,x,s*11.21,z,max(1,round(w/1.32)))
            if s>0:
                box('Plaster',x,11.167,z-.085,w,.097,1.027)
                box('Kerb',x,11.111,z+.324,w,.023,.019)
                box('Steel',x,11.167,z+.936,w,.099,.022)
        # Pale soffits over shopping arcades, long linear lighting and pin spots.
        for x in [-18,-13,-8,-3,3,8,13,18]:
            for y in [13,17.4,20.5]:
                rod('Spot',(x,y*s,z-1.062),(x,y*s,z-1.034),.091)
        box('Rim',0,15.18*s,z-1.05,45,.072,.025)
        # Sawtooth slabs meet the timber casework at the photograph's folded line.
        for i in range(10):
            y=-11.2+2.24*i
            a,b=([6.95,9.4] if i%2==0 else [9.4,6.95])
            if i==9:b=9.4
            face=[(s*a,y,z-.15),(s*23,y,z-.15),(s*23,y+2.24,z-.15),(s*b,y+2.24,z-.15)]
            solid('Oak',face[::s],.15)
        box('Stucco',s*17,0,z-.69,12,22.4,.53)
        box('Rim',s*12.55,0,z-.71,.074,22,.026)
        for y in range(-10,11,2):
            rod('Spot',(s*12,y,z-.725),(s*12,y,z-.676),.072)
        for y in (-9.52,9.52):
            box('Oak',s*12.4,y,z,.98,.65,4.93)

def shops(z):
    # Original, softly illuminated display cases behind the central library.
    for s in (-1,1):
        for axis in [0,1]:
            width,depth=(46,25.4) if axis==0 else (51,22.6)
            pos=lambda u,v:(u,s*v) if not axis else (s*v,u)
            def beam(m,u,v,h,w,d,t):
                box(m,*pos(u,v),z+h,w if not axis else d,d if not axis else w,t)
            beam('Liner',0,depth+.12,0,width,.23,5.65)
            beam('Oak',0,depth-1.53,3.64,width,1.88,.64)
            beam('Rim',0,depth-2.49,3.62,width,.045,.062)
            beam('Liner',0,depth-2.44,0,width,.16,.074)
            n=8
            for i in range(n):
                u=width*((i+.5)/n-.5)
                w=width/n
                beam('Frieze',u-w*.5,depth-2.28,0,.33,.52,4.45)
                for j in [-.33,0,.33]:beam('Steel',u+j*w,depth-2.18,0,.032,.041,3.72)
                k=rng.randrange(6)
                coords=[(a,b) for a,b in ((-1,0),(1,0),(1,1),(-1,1))]
                if (s<0)!=bool(axis):coords.reverse()
                surface('Boulevard',[(*pos(u+a*w/2,depth-.03),z+b*4.52) for a,b in coords],
                        [((k%3+.5+.498*a)/3,(k//3+.002+.996*b)/2) for a,b in coords])
                beam('Glass',u,depth-2.15,.09,w-.34,.018,3.52)
                for j in [-1,1]:
                    beam('Stucco',u+j*.73,depth-1.54,.01,1.08,.73,rng.uniform(.31,.79))
                    beam('Liner',u+j*.73,depth-1.54,.824,.77,.53,.08)
        if z>16:continue
        # The upward run behind the staircase, seen through the V-shaped gap.
        for i in range(29):
            x=(i-14)*.365*(-1 if s>0 else 1)
            box('Dark',x,s*18.65,z+i*.1931-.29,.37,1.86,.28)
            box('Steel',x,s*18.65,z+i*.1931-.012,.37,1.86,.012)
        for sign in (-1,1):
            y=s*18.65+.94*sign
            rod('Dark',(5.27*s,y,z+.92),(-5.27*s,y,z+6.52),.051)
            rod('Steel',(5.27*s,y,z-.18),(-5.27*s,y,z+5.42),.134)
            for i in range(5):
                x=s*(5.27-2.635*i)
                rod('Steel',(x,y,z+i*1.4-.2),(x,y,z+i*1.4+.9),.024)

def roof():
    for s in (-1,1):
        box('Stucco',s*17.3,0,21.64,11.4,52,1.26)
        box('Stucco',0,s*19,21.64,23.2,14,1.26)
        box('Rim',s*11.76,0,21.6,.064,24,.042)
        box('Rim',0,s*12.16,21.6,23.46,.064,.042)
        box('Liner',s*11.57,0,22.32,.06,24,.102)
        box('Liner',0,s*11.97,22.32,23.16,.06,.102)
    # Steel lantern, with a lower horizontal tie and thin secondary mullions.
    for i in range(-6,7):
        x=i*1.93
        box('Stucco',x,0,22.67,.105,24,.25)
        if not i%3:
            box('Plaster',x,0,21.97,.174,24,.29)
            for k in range(-5,6):
                rod('Steel',(x,2*k,22.17),(x,2*k+1,22.81),.039)
    for i in range(-6,7):
        box('Plaster',0,i*2,22.45,23.18,.116,.225)
    box('Sky',0,0,22.95,23.4,24.2,.04)
    for s in (-1,1):
        for j in range(-5,6):
            box('Spot',s*12.9,j*2,21.62,.13,.13,.04)
            box('Spot',j*2,s*13.1,21.62,.13,.13,.04)
    batch('Skylight')

def lamps_and_plants():
    for z in (5.6,11.2,16.8):
        for x in (-5.91,5.91):
            y=12.03
            rod('Plaster',(x,y,z),(x,y,z+.68),.30,14,.394)
            rod('Liner',(x,y,z+.671),(x,y,z+.70),.37,14)
            for i in range(35):
                a=rng.random()*tau
                r=rng.uniform(.18,.73)
                p=Vector((x,y,z+.645))
                t=Vector((cos(a),sin(a),0))
                b=p+t*r*.62+Vector((0,0,rng.uniform(.48,1.1)))
                tip=b+t*.36+Vector((0,0,rng.uniform(-.46,.1)))
                v=Vector((-sin(a)*.077,cos(a)*.077,.037))
                for pts in ((p,b+v,b),(p,b,b-v),(b-v,b,tip),(b,b+v,tip)):
                    surface('Reed' if i%3 else 'Leaf',pts)
    batch('Atrium greenery')

def sculpture():
    # Observed overlapping suspended globes. Surface patterns and rings are original.
    # Centres of six visible globes unprojected from the gallery photograph.
    # Their depth and the other globes above the crop are estimates.
    planets=[(-4.05,-4.61,15.01,1.16,0),(4.6,-1.3,16.37,1.02,4),
       (3.51,-3.02,14.99,.56,0),(5.87,-.60,15.68,.24,2),
       (5.54,-3.04,14.83,.35,4),(2.63,4.47,17.0,.24,0),
       (.33,-2.71,18.74,1.49,5),(-4.74,2.47,19.65,.98,4),
       (3.5,5.6,20.61,.73,1),(-2.97,5,20.36,.47,3),
       (-.38,4.53,21.40,.42,4),(-1.53,2.81,19.82,.38,0),
       (3.7,-6.6,17.19,.49,1),(-4.03,-3.37,17.81,.59,2)]
    for k,(x,y,z,r,key) in enumerate(planets):
        rod('Wire',(x,y,z+r*.94),(x,y,22.83),.0105,6)
        rod('Brass',(x,y,z+r*.96),(x,y,z+r+.06),.054)
        n,m=(44,24) if r>.8 else (28,16)
        def globe(i,j):
            a=i*tau/n+k*2.57
            b=pi*(j/m-.5)
            return ((x+r*cos(a)*cos(b),y+r*sin(a)*cos(b),z+r*sin(b)),
                    ((key%2+.003+.994*i/n)/2,(2-key//2+.004+.992*j/m)/3))
        for j in range(m):
            for i in range(n):
                poly=[globe(i,j),globe(i+1,j),globe(i+1,j+1),globe(i,j+1)]
                if j==0:poly.pop(0)
                if j==m-1:poly.pop()
                points,coords=zip(*poly)
                surface('Marble',points,coords)
        obj=batch('Suspended globe %02d'%k)
        mesh=obj.data
        for p in mesh.polygons:
            if mesh.materials[p.material_index].name=='AtriumMarble':p.use_smooth=True
        normals=[(v.co-Vector((x,y,z))).normalized() if p.use_smooth else p.normal
                 for p in mesh.polygons for v in (mesh.vertices[i] for i in p.vertices)]
        mesh.normals_split_custom_set(normals)
        if k in (6,7,8,10,11,12):
            def ring(i):
                t=tau*i/56
                return (x+r*1.53*cos(t),y+r*1.46*sin(t),z+.43*r*sin(t+.71*k))
            for i in range(56):rod('Brass',ring(i),ring(i+1),.018,6)
            batch('Orbital band %02d'%k)

def desks():
    # Slim reading ledges and stools along the recessed side stacks.
    for s in (-1,1):
        for cy in (-4.48,4.48):
            x=s*7.55
            box('Oak',x,cy,.735,.74,2.04,.071)
            for y in (cy-.87,cy+.87):
                box('Dark',x,y,.025,.63,.051,.72)
                box('Dark',x,y,0,.72,.073,.038)
            for j in (-1,0,1):
                y=cy+j*.635
                box('Cushion',x-s*.64,y,.43,.421,.446,.056)
                box('Cushion',x-s*.85,y,.621,.036,.445,.179)
                for a in (-1,1):
                    for b in (-1,1):
                        rod('Dark',(x-s*.64+a*.191,y+b*.2,.03),
                            (x-s*.64+a*.17,y+b*.181,.45 if s*a>0 else .74),.014,6)
            for d in (-1,.1):
                rod('Brass',(x+s*.25,cy+d,.798),(x+s*.25,cy+d,1.35),.013)
                box('Brass',x+s*.25,cy+d+.245,1.35,.05,.51,.041)
                box('Spot',x+s*.25,cy+d+.245,1.339,.047,.47,.011)
    batch('Study desks')

def place(name,data,position):
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=position
    return obj

def native():
    scene.world=bpy.data.worlds.new('North light')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.48,.72,.90,1.)
    for x,y,z,power,r,color in [(0,0,21.71,5100,16,(.78,.87,1.)),
                    (0,1,9.8,780,9,(1.,.81,.61)),(0,-10,8.9,700,9,(1.,.81,.61))]:
        l=bpy.data.lights.new('Diffuser','AREA')
        l.energy,l.size,l.color=power,r,color
        place(l.name,l,(x,y,z))
    for z in (3.26,8.56,14.16,20.06):
        for y in (-13.86,13.86):
            l=bpy.data.lights.new('Arcade','AREA')
            l.energy,l.size,l.color=374,9,(1.,.78,.49)
            place(l.name,l,(0,y,z))
    import json
    x,south,z,bearing,tilt,fov=json.loads((root/'library-camera.json').read_text())['pose']
    gallery=(x,-south,z,bearing,tilt)
    for label,f,x,y,z,yaw,pitch in [
            ('Gallery',1,*gallery),('Atrium',97,0,-8.6,1.61,0,.40),
            ('Skylight',193,.32,-4.88,1.61,.04,1.13),('Landing',289,0,11.93,7.21,pi,-.26),
            ('Mezzanine',385,0,-11.46,18.41,0,-.385)]:
        data=bpy.data.cameras.new(label)
        if f==1:
            data.sensor_fit='VERTICAL'
            data.angle_y=radians(fov)
        else:data.lens=16.5
        data.clip_start=.03
        cam=place(label,data,(x,y,z))
        cam.rotation_euler=(pi/2+pitch,0,yaw)
        scene.timeline_markers.new(label,frame=f).camera=cam
        if f==1:scene.camera=cam
    scene.render.fps=24
    scene.frame_end=480
    scene.frame_set(1)
    scene.render.engine='CYCLES'
    scene.cycles.samples=48
    scene.cycles.use_denoising=False
    scene.render.resolution_x,scene.render.resolution_y=1486,1114
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/Library.blend'),compress=True)

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
finishes()
for i in range(4):
    if i:bridge(5.6*i)
    shops(5.6*i)
    batch('Library gallery %dF'%(i+4))
roof()
lamps_and_plants()
desks()
sculpture()
if '--alone' not in args:
    import library_shelves,library_reading
    library_shelves.build()
    library_reading.build()
for ob in scene.objects:
    if ob.type=='MESH' and ob.data.validate():raise ValueError('Mesh repair '+ob.name)
(root/'public').mkdir(exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/library.glb'),export_image_format='AUTO')
if '--web' not in args:native()
