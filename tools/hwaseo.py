"""Photo-guided façades on 14 mapped apartment towers by Hwaseo Station.
Run with Blender 4.3 after tools/map.py. Metric, east/north/up.
© OpenStreetMap contributors, ODbL 1.0. See docs/hwaseo.md.
"""
import bpy as b
import numpy as np
import json
from pathlib import Path
from math import hypot
from mathutils import Vector

b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
scene=b.context.scene
scene.unit_settings.system='METRIC'
random=np.random.default_rng(104)
materials=[]
def material(name,hexcode,pattern=None,rough=.6):
    m=b.data.materials.new(name)
    m.use_nodes=True
    bsdf=m.node_tree.nodes['Principled BSDF']
    m.diffuse_color=[*((np.array(list(bytes.fromhex(hexcode)))/255)**2.2),1]
    bsdf.inputs['Base Color'].default_value=m.diffuse_color
    bsdf.inputs['Roughness'].default_value=rough
    if pattern is not None:
        h,w=pattern.shape[:2]
        im=b.data.images.new(name,w,h,alpha=False)
        rgb=np.ones((h,w,4),dtype='f')
        rgb[:,:,:3]=np.clip(pattern/255,0,1)
        im.pixels.foreach_set(rgb.ravel())
        im.pack()
        tex=m.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image=im
        m.node_tree.links.new(tex.outputs[0],bsdf.inputs['Base Color'])
    materials.append(m)
    return len(materials)-1

def panels(wide,trim,glass):
    # Eight floors, four bays. The lower UV edge is at a floor slab.
    im=np.zeros((1024,512,3))+trim
    im[::128]*=.71
    im[1::128]*=1.09
    for bay in range(4):
        for row in range(8):
            x=bay*128
            y=row*128
            def region(a,c,d,e):
                return im[y+c:y+e,x+a:x+d]
            if wide:
                region(5,0,123,128)[:]=[121,155,166]
                region(6,5,122,25)[:]=[87,125,142]
                region(0,0,4,128)[:]=232
                region(120,0,124,128)[:]=150
                region(9,20,118,119)[:]=[44,62,75]
                panes=[(12,39),(42,85),(88,115)]
                start,stop=24,113
            else:
                region(3,0,6,128)[:]*=.87
                region(34,34,97,102)[:]=[47,60,70]
                panes=[(37,64),(67,94)]
                start,stop=38,97
            for a,d in panes:
                t=region(a,start,d,stop)
                t[:]=np.array(glass)*random.uniform(.69,1.28)
                t[:]*=np.linspace(1.04,.83,stop-start)[:,None,None]
                if random.random()<.46:
                    region(a,random.integers(start,stop-5),d,stop)[:]=random.integers(121,186)
                t[-4:]*=.5
                t[:2]*=1.24
                t[:,:3]*=.66
            if wide:
                region(6,45,121,48)[:]=[43,60,76]
                region(8,22,118,45)[:,::7]*=.58
                region(8,79,118,81)[:]=[53,74,83]
    im+=random.normal(0,2,im.shape[:2])[:,:,None]
    return im

balcony=material('Enclosed balconies','708492',panels(True,[223,227,218],[102,153,177]),.32)
room=material('Living rooms','d8d8ce',panels(False,[216,214,205],[85,114,140]))
blue=material('Blue stairwells','668fa0',panels(False,[89,151,170],[65,99,114]))
ivory=material('Ivory concrete','efeee6')
slate=material('Stone base','686969')
cap=material('Coping','b0b7b5')
louver=material('Louvres','3d5667')
roof=material('Membrane','87a69d')
V,F,UV,M=[],[],[],[]
def face(m,points,uv=None):
    n=len(V)
    V.extend(points)
    F.append(tuple(range(n,n+len(points))))
    M.append(m)
    UV.extend(uv or [(0,0)]*len(points))

def box(m,centre,axis,a,d,z,w,l,h):
    cross=Vector((-axis.y,axis.x))
    ring=[centre+axis*(a+i*w/2)+cross*(d+j*l/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    face(m,[(*pt,z+h) for pt in ring])
    face(m,[(*pt,z) for pt in ring[::-1]])
    for i,p in enumerate(ring):
        q=ring[(i+1)%4]
        face(m,[(*p,z),(*q,z),(*q,z+h),(*p,z+h)])

# OSM first vertices and centres of large inscribed circles for the roof cores.
# [building number, x, z, stair x, stair z, available radius].
buildings=[
 (109,2217,-3286,2209,-3246,9),(110,2189,-3350,2181,-3310,8.8),
 (113,2161,-3409,2153,-3369,8.8),(114,2142,-3471,2134,-3431,9.2),
 (102,2107,-3373,2084,-3349,8),(103,2134,-3314,2112,-3291,8.2),
 (101,2081,-3435,2058,-3412,8.2),(104,2159,-3255,2137,-3232,8.2),
 (112,2201,-3415,2235,-3420,8.2),(111,2228,-3361,2261,-3366,8.2),
 (108,2260,-3293,2294,-3298,8),(107,2273,-3235,2281,-3229,5.2),
 (106,2215,-3207,2223,-3201,5.1),(105,2150,-3187,2165,-3174,6.7)]
counts=Path('public/storeys.bin').read_bytes()
paths=json.loads(Path('public/suwon.json').read_text())
mapped={(p[1],p[2]):(p,counts[i]) for i,p in enumerate(paths) if isinstance(p[0],int) and p[0]>0}
def pt(x,z):return Vector((x-2180,-z-3300))
for number,x0,z0,rx,rz,r in buildings:
    p,flags=mapped[x0,z0]
    floors=flags&127
    assert flags&128 and 20<=floors<=46
    peak=p[0]
    height=peak-3.75
    pts=[pt(x,z) for x,z in zip(p[1:-2:2],p[2:-2:2])]
    if sum(a.x*c.y-c.x*a.y for a,c in zip(pts,pts[1:]+pts[:1]))<0:pts.reverse()
    edges=list(zip(pts,pts[1:]+pts[:1]))
    face(roof,[(*q,height) for q in pts])
    longest=max((q-a for a,q in edges),key=lambda v:v.length).normalized()
    for i,(a,q) in enumerate(edges):
        w=(q-a).length
        if w==0:continue
        axis=(q-a).normalized()
        bays=max(1,round(w/3.3))
        base=height/floors
        face(slate,[(*a,-7),(*q,-7),(*q,0),(*a,0)])
        # Strong vertical piers separate the balconies, rooms and stair core.
        for j in range(bays):
            left=a+axis*(w*j/bays)
            right=a+axis*(w*(j+1)/bays)
            style=ivory if w<2.6 else (blue if w<6.1 and i%3==0 else room)
            if w>=8.5:
                if j in (0,bays-1) or (j+2)%5 in (0,1):style=balcony
                elif bays>=9 and j==bays//2:style=blue
            u=(j+i+number)%4/4
            face(style,[(*left,0),(*right,0),(*right,height),(*left,height)],
                 [(u,0),(u+.25,0),(u+.25,floors/8),(u,floors/8)])
            if w>8 and (j==0 or j%3==1 or j==bays-1):
                box(ivory,left,axis,.13,-.078,0,.31,.26,height+.45)
        if w>5:
            box(ivory,a,axis,w*.5,0,height-.12,w,.35,.74)
            box(cap,a,axis,w*.5,0,height+.62,w,.41,.1)
            if w>=12:
                for k in range(6,floors,9):
                    box(ivory,a,axis,w*.5,-.085,k*base-.11,w,.24,.22)
                box(slate,a,axis,w*.5,-.14,0,w,.32,.71)
    c=pt(rx,rz)
    box(ivory,c,longest,0,0,height,1.35*r,r,3.5)
    box(cap,c,longest,0,0,height+3.5,r*1.43,r*1.08,.25)
    for side in [-1,1]:
        box(louver,c,longest,0,side*.506*r,height+1.36,r*.93,.13,1.52)
        for stripe in range(4):
            box(cap,c,longest,0,side*(r*.506+.07),height+1.47+stripe*.36,r*.94,.08,.049)
    mesh=b.data.meshes.new('Tower '+str(number))
    mesh.from_pydata(V,[],F)
    for m in materials:mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',M)
    mesh.uv_layers.new().data.foreach_set('uv',[v for uv in UV for v in uv])
    mesh.update()
    o=b.data.objects.new(str(number)+' dong',mesh)
    o['x']=x0
    o['z']=z0
    o['height']=peak
    o['storeys']=floors
    o['osmWay']=878591987+buildings.index((number,x0,z0,rx,rz,r))
    scene.collection.objects.link(o)
    for a in [V,F,UV,M]:a.clear()

b.ops.export_scene.gltf(filepath=str(Path('public/hwaseo.glb').resolve()),export_extras=True)
b.ops.wm.save_as_mainfile(filepath=str(Path('tools/Hwaseo.blend').resolve()),compress=True)
