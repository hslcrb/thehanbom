"""Hanbom gym study. From project root: blender -b -t 4 -P tools/gym.py"""
import os
from math import pi, cos, sin
import bpy
from mathutils import Vector
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
rng = np.random.default_rng(622)
# Model in Blender Z-up. Y increases towards the stage (web -Z).
V, F, M, UV = [], [], [], []

def face(name, vs, uv=None):
    start = len(V)
    V.extend(vs)
    F.append(range(start, len(V)))
    M.append(name)
    UV.extend(uv or [(0,0)]*len(vs))

def finish(label):
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(V, [], F)
    mats = list(dict.fromkeys(M))
    for name in mats:
        mesh.materials.append(bpy.data.materials[name])
    mesh.polygons.foreach_set('material_index', np.array([mats.index(n) for n in M],dtype='i'))
    mesh.uv_layers.new().data.foreach_set('uv',np.asarray(UV,dtype='f').ravel())
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    scene.collection.objects.link(obj)
    for a in V,F,M,UV: a.clear()
    return obj

def box(name,x,y,z,w,d,h):
    v = [(x+sx*w/2, y+sy*d/2, z+dz*h) for dz in (0,1)
         for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    for ids,a,b in [((3,2,1,0),w,d),((4,5,6,7),w,d),((0,1,5,4),w,h),
                    ((1,2,6,5),d,h),((2,3,7,6),w,h),((3,0,4,7),d,h)]:
        face(name,[v[i] for i in ids],[(0,0),(a/2.4,0),(a/2.4,b/2.4),(0,b/2.4)])

def rod(name,a,b,r,n=8):
    a,b = Vector(a),Vector(b)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()*r
    v = axis.cross(u)
    ring = [cos(t*2*pi/n)*u+sin(t*2*pi/n)*v for t in range(n)]
    for i,q in enumerate(ring):
        p = ring[i-1]
        face(name,[a+p,a+q,b+q,b+p])
    face(name,[a+p for p in reversed(ring)])
    face(name,[b+p for p in ring])

def pigment(name, color, rough=.6, glow=0, tex=None, metal=0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    node = tree.nodes['Principled BSDF']
    c = [(x/255)**2.2 for x in bytes.fromhex(color)]+[1]
    node.inputs['Base Color'].default_value = mat.diffuse_color = c
    node.inputs['Roughness'].default_value = rough
    node.inputs['Metallic'].default_value = metal
    if glow:
        node.inputs['Emission Color'].default_value = c
        node.inputs['Emission Strength'].default_value = glow
    if tex is not None:
        h,w = tex.shape[:2]
        im = bpy.data.images.new(name, width=w, height=h, alpha=False)
        pix = np.ones((h,w,4),dtype='f')
        pix[:,:,:3] = np.clip(tex*np.array(c[:3])**(1/2.2),0,1)
        im.pixels.foreach_set(pix.ravel())
        im.update()
        im.pack()
        photo = tree.nodes.new('ShaderNodeTexImage')
        photo.image = im
        tree.links.new(photo.outputs[0],node.inputs['Base Color'])
        if glow:
            tree.links.new(photo.outputs[0],node.inputs['Emission Color'])

for name, color in dict(Ivory='ebe9de',Trim='d9d8cc',Lintel='cfaaa5',Steel='8899a2',
    Ceiling='68787f',Rim='4b545a',Rubber='19222c',Ash='afb6ba',Shadow='132e2d',
    Baffle='458d36',Folds='564b51',Velour='872337',Garnet='4e0c1a',Gold='f1c570',
    Chalk='fffef9',Pad='d22536',Sage='d7d4c3',Cord='15151e',Chair='aa3036').items():
    pigment(name,color)
pigment('Chrome','c1cccb',.35,metal=.55)
pigment('Light','fff9ee',.4,6)
pigment('Day','e2f5fc',.28,1.5)
pigment('Sky','c9e6ec',.28,.85)
pigment('Exit','49ebba',.5,1.5)
pigment('Text','fcffed',.5,1.35)

def noise(n,m):
    # Periodic value noise
    v = rng.standard_normal((m,n))
    x,y = np.indices((512,512))[::-1]
    a,b = x*n/512,y*m/512
    i,j = a.astype(int),b.astype(int)
    u,t = a-i,b-j
    return ((1-u)*v[j,i]+u*v[j,(i+1)%n])*(1-t)+((1-u)*v[(j+1)%m,i]+u*v[(j+1)%m,(i+1)%n])*t

grain = .985+.014*noise(12,14)+.018*noise(60,66)+.026*noise(412,408)
grain[:,0] *= .8
grain[:,-1] *= .91
pigment('Apricot','ffa781',.305,tex=grain[:,:,None])
pigment('Turquoise','30b6bc',.325,tex=grain[:,:,None])
pigment('Oak','bc8351',.43,tex=(.97+.052*noise(6,156)+.03*noise(13,480))[:,:,None])
panel = .99+.009*noise(160,160)+.008*noise(28,24)
panel[::128,:] *= .75
panel[:,::128] *= .75
pigment('Panel','f5eed9',tex=panel[:,:,None])
# Broken silhouettes through the low windows. The exact view of trees and
# sky beyond each pane is unknown, keep it diffuse and unlabelled.
y,x = np.indices((512,512))/512
canopy = noise(9,7)*.14+noise(26,24)*.1+noise(78,80)*.087+noise(215,191)*.056
height = .4+.18*np.sin(5*x+1.4)+canopy
trees = np.clip((height-y)*12,0,1)
a = np.clip(.68+.11*noise(19,24)+.08*noise(9,11)+.12*noise(100,124),0,1)
rgb = (1-trees[:,:,None])*(np.array([.85,.93,.96])-.085*y[:,:,None])+trees[:,:,None]*(
      np.array([.22,.29,.26])+a[:,:,None]*[.37,.46,.26])
for i in range(4):
    rgb = .5*rgb+.125*sum(np.roll(rgb,s,k) for k in (0,1) for s in (-1,1))
pigment('Canopy','ffffff',.21,.38,rgb)
pigment('Seats','f6a742',.35)
# A drawn landscape for the display. No third-party photography or video.
y,x = np.mgrid[0:360,0:840]/360
d = np.hypot(x-1.38,y-.38)
rgb = np.array([.23,.46,.75])+np.exp(-1.9*d[:,:,None])*[.89,.22,-.09]
rgb += np.exp(-55*d[:,:,None]**2)*[.6,.36,.18]
for j in range(5):
    curve = np.interp(x,np.linspace(0,2.34,20),rng.random(20))*.11+.075*np.sin(9*x+2*j)
    top = curve +.4-j*.081 + .023*np.sin(23*x+j) + rng.normal(0,.005,x.shape)
    rgb[y<top] = [.38-.07*j,.43-.072*j,.56-.08*j]
rgb[d<.048] = [1,1,.9]
pigment('Landscape','ffffff',.45,.54,rgb)
pigment('Welcome','237649',.4,.5,tex=(.88+noise(13,114)*.1)[:,:,None])

# The court boundary is measured to the outside of the 50 mm lines.
for side in (-1,1):
    box('Turquoise',side*6.9,0,-.12,4.8,39,.12)
    box('Turquoise',0,side*14.25,-.12,9,10.5,.12)
box('Apricot',0,0,-.12,9,18,.12)
finish('Seamed sports flooring')
for side in (-1,1):
    box('Chalk',4.475*side,0,0,.05,18,.002)
    box('Chalk',0,8.975*side,0,8.9,.05,.002)
    box('Chalk',0,2.975*side,0,8.9,.05,.002)
    for end in (-1,1):
        box('Chalk',4.475*side,9.275*end,0,.05,.15,.002)
box('Chalk',0,0,0,8.9,.05,.002)
finish('Nine by eighteen metres')

def drape(color,a,b,low,high,step,depth,trim=False):
    a,b = Vector(a),Vector(b)
    v = b-a
    front = Vector((v.y,-v.x,0)).normalized()
    n = max(6,int(v.length/step)*6)
    for i in range(n+1):
        t = i/n
        amp = depth*(sin(i*pi/3)+.33*cos(.93*i)+.2*sin(i*.18))
        q = a+t*v
        z = low+.018*sin(i*.13)+.009*cos(i*.76)
        bottom = q+front*amp+Vector((0,0,z))
        top = q+front*(amp*.66)+Vector((0,0,high))
        if i:
            face(color,[pb,bottom,top,pt])
            if trim:
                up = Vector((0,0,.065))
                face('Gold',[pb-up,bottom-up,bottom,pb])
        pb,pt = bottom,top

def blocks(a,b,h,w,rows,cols):
    a,b = Vector(a),Vector(b)
    v = (b-a).normalized()
    step = Vector((0,0,h))
    for j in range(rows):
        for i in range(cols):
            p = a+v*(i*w+.009)+Vector((0,0,h*j+.009))
            q = p+v*(w-.018)
            up = step-Vector((0,0,.018))
            face('Day' if rng.random()<.68 else 'Sky',[p,q,q+up,p+up])

for s in (-1,1):
    box('Ivory',9.13*s,0,0,.26,39,12)
    box('Panel',8.995*s,0,3,.024,39,3.65)
    box('Lintel',8.97*s,0,6.6,.05,39,.56)
    box('Shadow',8.945*s,0,0,.1,39,2.04)
    box('Oak',8.84*s,0,2.02,.22,39,.075)
    for i in range(391):
        box('Baffle',8.875*s,-19.5+.1*i,.09,.105,.087,1.93)
    for j in range(-3,4):
        y = j*4.92-.44
        box('Ivory',8.8*s,y-2.46,2.1,.4,.44,9.77)
        box('Ivory',8.96*s,y,2.11,.09,4.4,1.65)
        box('Rim',8.9*s,y,2.15,.09,3.92,1.28)
        for i in range(4):
            a = 8.835*s
            d = y+s*(i-1.5)*.966
            lo,hi = d-.465*s,d+.465*s
            u = j*.3+i*.22
            face('Canopy',[(a,lo,2.206),(a,hi,2.206),(a,hi,3.376),(a,lo,3.376)][::-1],
                 [(u,.01),(u+.21,.01),(u+.21,.99),(u,.99)][::-1])
            box('Ash',8.82*s,lo,2.19,.036,.028,1.2)
        if s==1 and j!=0:
            drape('Folds',(8.73*s,y-1.79,0),(8.73*s,y+1.79,0),2.155,3.48,.094,.041)
        box('Trim',8.795*s,y,3.49,.05,4.01,.33)
        box('Lintel',8.81*s,y,3.52,.08,4.04,.24)
        for side in (-1,1):
            yz = y+1.78*side
            drape('Folds',(8.76*s,yz-s*.165,0),(8.76*s,yz+s*.165,0),2.15,3.48,.079,.044)
        box('Steel',8.92*s,y,7.16,.1,4.42,3.84)
        if s==-1 or j in (-2,-1,0,1):
            for k in (-1,1):
                yy = y+k*1.23
                blocks((8.84*s,yy-.8*s,7.16),(8.84*s,yy+.8*s,7.16),.24,.2,16,8)
            box('Ivory',8.832*s,y,7.15,.07,.88,3.86)
            for k in (-1,1):
                yy = y+1.94*k
                drape('Folds',(s*8.68,yy-.18*s,0),(s*8.68,yy+.18*s,0),7.05,11.1,.091,.05)
        else:
            drape('Folds',(8.67*s,y-2.2*s,0),(8.67*s,y+2.2*s,0),7.03,11.1,.113,.047)
    finish(('Right' if s>0 else 'Left')+' wall and high windows')
# Looking south at the stage. Five steps lead up from the apron on either side.
box('Ivory',0,19.4,0,18,.3,12)
box('Oak',0,17.48,0,13.48,3.36,.91)
box('Oak',0,17.45,.91,13.6,3.42,.09)
box('Garnet',0,15.58,7.19,12,.37,1.65)
for x in np.arange(-6.7,6.71,.075):
    box('Oak',x,15.78,.05,.046,.051,.84)
for s in (-1,1):
    box('Ivory',s*7.47,16.65,0,3.04,1.21,11.4)
    box('Shadow',s*7.7,15.99,0,1.34,.18,2.24)
    box('Ash',s*7.7,15.86,0,1.18,.09,2.12)
    box('Steel',s*7.7,15.81,.02,.032,.04,2.1)
    box('Exit',s*7.7,15.83,2.26,.36,.15,.15)
    for j in range(5):
        box('Oak',s*6.28,14.465+j*.29,0,1.02,.29,.2*(j+1))
        box('Oak',s*6.28,14.325+j*.29,.15+.2*j,1.04,.08,.05)
    drape('Garnet',(s*5.36-.64,15.88,0),(s*5.36+.64,15.88,0),.98,7.29,.152,.072)
    for j in range(6):
        box('Rubber',s*6.07,14.60+j**2*.004,4.3+j*.335,.73,.51,.32)
        box('Rim',s*6.07,14.337+j**2*.004,4.46+j*.335,.59,.028,.017)
    rod('Rubber',(s*6.07,14.67,6.25),(s*6.07,14.67,9.43),.026)
    rod('Rubber',(s*4.45,15.63,6.49),(s*4.45,15.82,8.46),.018)
box('Rubber',0,18.18,1.07,10.7,.42,4.7)
face('Landscape',[(-5.25,17.96,1.17),(5.25,17.96,1.17),(5.25,17.96,5.67),(-5.25,17.96,5.67)],
     [(0,0),(1,0),(1,1),(0,1)])
box('Rubber',0,15.69,5.59,11.75,.26,1.04)
box('Welcome',0,15.5275,5.66,11.6,.055,.9)
drape('Velour',(-9,14.4,0),(9,14.4,0),8.3,11.83,.142,.033,True)
# Outline on the valance. The flower is a simplified study.
shield = [(-.46,.44),(0,.56),(.46,.44),(.46,-.17),(.39,-.36),(.2,-.51),(0,-.59),(-.2,-.51),(-.39,-.36),(-.46,-.17)]
for i,(x,z) in enumerate(shield):
    a,c = shield[i-1]
    rod('Chalk',(a,14.32,10.4+c),(x,14.32,10.4+z),.019)
for j in range(8):
    for i in range(10):
        def petal(t):
            a = pi*j/4
            u,v = .176+.125*cos(t*pi/5),.065*sin(t*pi/5)
            return (cos(a)*u-sin(a)*v,14.31,10.52+sin(a)*u+cos(a)*v)
        rod('Chalk',petal(i),petal(i+1),.009,5)
finish('Hanbom stage and display')

def text(label,y,z,w,material):
    letters = bpy.data.curves.new('Lettering','FONT')
    letters.body = label
    letters.font = bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',check_existing=True)
    letters.align_x = letters.align_y = 'CENTER'
    letters.materials.append(bpy.data.materials[material])
    obj = bpy.data.objects.new(label,letters)
    scene.collection.objects.link(obj)
    obj.location = (0,y,z)
    obj.rotation_euler.x = pi/2
    bpy.context.view_layer.update()
    obj.scale = [w/obj.dimensions.x]*3
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target='MESH')

text('한봄고등학교 방문을 환영합니다.',15.49,6.11,8.88,'Text')
text('HANBOM',14.31,10.044,.384,'Chalk')
for font in list(bpy.data.fonts):
    if font.filepath!='<builtin>': bpy.data.fonts.remove(font)

# Opposite balcony, folded chairs and side benches in the 2022 training photograph.
box('Ivory',0,-19.26,0,18,.36,12)
box('Shadow',0,-18.92,0,18,.26,2.42)
box('Lintel',0,-17.72,2.41,18,3.7,.73)
for j in range(6):
    x = j*3-7.5
    box('Baffle',x,-18.76,.055,2.97,.11,2.36)
    box('Steel',x,-19,7,.08,2.46,3.83)
    blocks((x+1.2,-18.92,7),(x-1.2,-18.92,7),.24,.2,16,12)
    for k in (-1,1):
        xx = x+k*1.24
        drape('Folds',(xx+.125,-18.8,0),(xx-.125,-18.8,0),6.85,10.94,.083,.04)
for j in range(3):
    box('Baffle',0,-16.53-j*.75,3.14,8.1,1,.32+j*.3)
for x in np.arange(-8.75,9,.875):
    rod('Chrome',(x,-15.96,3.14),(x,-15.96,4.13),.023)
for z in [3.41,3.7,4.1]:
    rod('Chrome',(-9,-15.96,z),(9,-15.96,z),.027)
for k in (-1,1):
    for j in range(7):
        x = (4.58+j*.57)*k
        for i in range(5):
            z = 3.57+i*.135
            box('Chair' if j%3 else 'Ivory',x,-17,z,.48,.47,.073)
            box('Chair' if j%3 else 'Ivory',x,-17.28-i*.05,z,.46,.05,.46)
            for s in (-1,1):
                rod('Chrome',(x+s*.21,-16.76,z-.42),(x+s*.19,-16.8,z),.014)
    for y in (-9.4,9.1):
        box('Oak',8.44*k,y,0,.55,2.45,.52)
        box('Oak',8.43*k,y,.52,.61,2.5,.066)
finish('North gallery')

box('Ceiling',0,0,11.79,18.35,39,.27)
for y in np.arange(-17.55,17,3.9):
    for z in (10.98,11.66):
        box('Steel',0,y,z,18.1,.091,.082)
    for j in range(20):
        x = -9+j*.9
        rod('Steel',(x,y,11.04+.61*(j%2)),(x+.9,y,11.65-.61*(j%2)),.036)
        if j%2==0:
            rod('Steel',(x,y,11.06),(x,y,11.68),.032)
for x in np.arange(-8.5,9,1.7):
    box('Steel',x,0,11.64,.085,38.1,.15)
for x in (-5.4,0,5.4):
    for s in (-1,1):
        box('Steel',x+.192*s,-.7,10.9,.03,34.2,.095)
    for i in range(68):
        box('Steel',x,-17.6+i*.5,10.9,.4,.03,.033)
    for y in np.arange(-15.6,16,3.9):
        rod('Rubber',(x,y,10.33),(x,y,10.92),.022)
        rod('Rim',(x,y,10.35),(x,y,10.5),.122,16)
        rod('Steel',(x,y,10.29),(x,y,10.36),.255,24)
        rod('Light',(x,y,10.26),(x,y,10.29),.227,24)
finish('Open web roof trusses and high bays')

for s in (-1,1):
    rod('Chrome',(5.25*s,0,0),(5.25*s,0,2.56),.053,18)
    rod('Pad',(5.25*s,0,.018),(5.25*s,0,1.91),.133,24)
    for z in (.12,.72,1.32,1.8):
        rod('Garnet',(5.25*s,0,z),(5.25*s,0,z+.022),.136,24)
    for z in (1.265,1.665,2.205):
        rod('Chalk',(4.85*s,0,z),(5.25*s,0,z+.03),.008)
    box('Chalk',4.475*s,0,1.24,.05,.009,1)
    for j in range(18):
        rod('Pad' if j%2 else 'Chalk',(4.506*s,0,1.24+j*.1),(4.506*s,0,1.34+j*.1),.011)
for j in range(98):
    box('Cord',-4.85+j*.1,0,1.27,.004,.004,.935)
for j in range(9):
    box('Cord',0,0,1.34+j*.1,9.7,.004,.004)
box('Chalk',0,0,1.24,9.7,.011,.05)
box('Chalk',0,0,2.17,9.7,.011,.07)
finish('Women 2.24m')

# Match furniture visible in the 2023 school competition photograph.
# Referee ladder on the field side, seats and table opposite.
for side in (-1,1):
    x = -6.14+.34*side
    for y in (-.36,.36):
        rod('Trim',(x,y,.04),(x,y,1.91),.024)
        rod('Rubber',(x,y,0),(x,y,.065),.036)
    rod('Trim',(x,-.36,1.91),(x,.36,1.91),.024)
    for z in (.29,.86,1.23):
        rod('Trim',(x,-.36,z),(x,.36,z),.023)
for j in range(5):
    rod('Trim',(-6.48,-.36,.22+j*.25),(-6.48,.36,.22+j*.25),.024)
box('Trim',-6.14,0,1.18,.78,.79,.066)
box('Ash',-6.29,0,1.22,.093,.092,.39)
box('Seats',-6.26,0,1.59,.44,.445,.063)
box('Seats',-6.46,0,1.62,.049,.44,.31)
box('Rubber',8.01,-1.28,.04,.79,2.33,.76)
box('Rim',8.01,-1.28,.8,.82,2.37,.044)
box('Rubber',7.91,-1.28,.844,.22,.57,.21)
for j in range(4):
    y = -1.28+(j-1.5)*.132
    box('Rim',7.797,y,.866,.015,.123,.174)
    for q in (-1,1):
        box('Ivory',7.788,y+.034*q,.893,.005,.012,.113)
        box('Ivory',7.788,y,.947+.057*q,.005,.077,.012)
        rod('Chrome',(7.8,y+.031*q,1.05),(7.83,y+.031*q,1.08),.007)
for j in range(3):
    y = 4.1+(j-1)*.67
    box('Ivory',8.033,y,.17,.68,.66,.25)
    box('Ivory',8.33,y,.415,.221,.66,.43)
    for q in (-1,1):
        rod('Rim',(7.83,y+.25*q,0),(7.83,y+.25*q,.17),.023)
for q in (-1,1):
    box('Oak',8.051,4.1+q*1.05,.12,.715,.09,.47)
# Unit beside stage and a smaller speaker above the side windows.
box('Ivory',6.21,16.13,1,.58,.51,1.95)
for j in range(9):
    box('Steel',6.21,15.87,1.13+j*.061,.47,.031,.025)
for j in range(4):
    box('Rim',6.21,15.87,2.64+j*.061,.47,.031,.034)
box('Rubber',8.41,2.03,3.49,.26,.35,.59)
for z in (3.69,3.91):
    rod('Rim',(8.27,2.03,z),(8.25,2.03,z),.114,14)
finish('Referee stand and score table')

def light(name,pos,power,size,tone,look):
    data = bpy.data.lights.new(name,'AREA')
    data.energy,data.size,data.color = power,size,tone
    obj = bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = Vector(look).to_track_quat('-Z','Y').to_euler()

for x in (-5.4,0,5.4):
    for y in (-11.7,-3.9,3.9,11.7):
        light('Court light',(x,y,10.1),520,1.2,(1,.957,.9),(0,0,-1))
for y in (-12,-4,4,12):
    for side in (-1,1):
        light('Window',(8.43*side,y,8.78),730 if side<0 else 380,4.2,(.72,.88,1),(-side,0,-.78))
for x in (-5,0,5):
    light('Curtain wash',(x,13.4,10.62),110,.48,(1,.77,.67),(0,1,-.7))

camera = bpy.data.objects.new('Service line',bpy.data.cameras.new('Service lens'))
scene.collection.objects.link(camera)
camera.location = (-2.9,-12.82,2.9)
camera.rotation_euler = (Vector((0,0,2.56))-camera.location).to_track_quat('-Z','Y').to_euler()
camera.data.lens = 22
scene.camera = camera
scene.render.engine = 'CYCLES'
scene.cycles.samples = 48
scene.cycles.use_denoising = False
scene.render.resolution_x,scene.render.resolution_y = 1600,900
scene.render.resolution_percentage = 100
scene.view_settings.exposure = -.73
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.region_3d.view_perspective='CAMERA'
            space.overlay.show_overlays=False
            space.shading.color_type='TEXTURE'
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Gym.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/gym.glb'),export_cameras=False,export_lights=False)
