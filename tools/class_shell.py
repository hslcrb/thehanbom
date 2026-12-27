"""General classroom interior. Dimensions and photographic sources in docs/classroom.md."""
from pathlib import Path
import json
import bpy
from math import pi, cos, sin
from mathutils import Vector
import numpy as np
from school_profile import bay

plan = json.loads((Path(__file__).resolve().parents[1]/'classroom-plan.json').read_text())
scene = bpy.context.scene
rng = np.random.default_rng(2049)
D, H = plan['halfDepth'], plan['ceiling']
# Local Y points towards the hallway. Boxes start at the given base height.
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

def finishes():
    for name, color in dict(Trim='d3cdc1', Rubber='343234', Fascia='f7f4e8',
                            Reveal='757777', Vent='363941', Louver='999a98',
                            Frost='a2b0b9', Frame='ddc6ad', Aluminium='95989a',
                            Rim='413c3a', Paper='fffcf4', Black='1c2128',
                            RedHand='be4028', Switch='eceae2', Rail='abaeaf').items():
        pigment('Room'+name, color, .34 if name=='Rail' else .54,
                glow=.16 if name=='Frost' else 0,metal=.55 if name=='Rail' else 0)
    pigment('RoomLight','f6faff',.26,3.8)
    # Terrazzo: chipped, irregular mineral inclusions in four sizes in a grey binder.
    # A 2.4 m repeat with four 60 cm tile joints. All source patterns are synthetic.
    n = 1536
    y,x = np.indices((n,n))
    ground = rng.normal(139,9,(n,n))
    for size,fraction in ((3,.52),(5,.6),(8,.46),(12,.28)):
        count = (n+size-1)//size
        X,Y = x%size/size,y%size/size
        ii,jj = x//size,y//size
        def chip(lo,hi):
            return rng.uniform(lo,hi,(count,count))[jj,ii]
        radius = ((X-chip(.35,.65))**2+((Y-chip(.35,.65))*chip(.72,1.3))**2)
        chosen = (radius+rng.normal(0,.027,x.shape)<chip(.068,.245))&(chip(0,1)<fraction)
        ground[chosen] = chip(77,239)[chosen]
        ground[chosen & (ground>131)] += 17
    ground += 5*np.cos(x*.021+y*.017)+rng.normal(0,3,x.shape)
    ground[(x%384<2)|(y%384<2)] *= .58
    ground[(x%384==2)|(y%384==2)] += 14
    pigment('RoomTerrazzo','fff4e3',.36,tex=ground[:,:,None]/255)

    y,x = np.indices((768,768))
    acoustic = rng.normal(.93,.022,x.shape)
    pits = rng.random(x.shape)<.024
    acoustic[pits] *= .54
    acoustic[np.roll(pits,1,0)|np.roll(pits,1,1)] *= .81
    acoustic[(x%192==0)|(y%96==0)] *= .79
    acoustic[(x%192==1)|(y%96==1)] *= 1.03
    pigment('RoomTex','f4f2ee',tex=acoustic[:,:,None])
    paint = rng.normal(.98,.012,x.shape)+.006*np.cos(x*.08+y*.04)
    pigment('RoomPlaster','f7f5ed',tex=paint[:,:,None])
    pigment('RoomMint','b2d3c2',.42,tex=paint[:,:,None])
    weave = .94+.04*(x%2)-.03*(y%2)+rng.normal(0,.012,x.shape)
    pigment('RoomFabric','d8db74',.86,tex=weave[:,:,None])

def enclosure():
    box('RoomTerrazzo',0,0,-.07,bay*2,2*D,.07)
    box('RoomTex',0,0,H,2*bay,2*D,.08)
    sections = [('RoomRubber',0,.13),('RoomMint',.13,.95),('RoomPlaster',.95,H)]
    for mat,a,b in sections:
        for s in (-1,1):
            box(mat,s*(bay+.06),0,a,.12,2*D,b-a)
        for l,r in ((-bay,-4.38),(-3.14,3.02),(4.26,bay)):
            box(mat,(l+r)/2,D+.055,a,r-l,.11,min(2.255,b)-a)
    # Two sets of sliding clerestory lights above a painted corridor wall.
    for l,r in ((-bay,-3),(-.43,.43),(3,bay)):
        box('RoomPlaster',(l+r)/2,D+.055,2.255,r-l,.11,H-2.255)
    for l in (-3,.43):
        for j in range(4):
            x0 = l+2.57*j/4
            box('RoomTrim',x0,D+.013,2.255,.041,.096,.586)
            box('RoomFrost',x0+.317,D+.04,2.264,.644,.015,.56)
            box('RoomLouver',x0+.317,D+.026,2.721,.644,.015,.021)
            box('RoomFascia',x0+.317,D+.026,2.725,.644,.016,.004)
        box('RoomTrim',l+2.57,D+.013,2.255,.041,.096,.586)
        box('RoomPlaster',l+1.285,D+.045,2.828,2.57,.13,H-2.828)
        box('RoomTrim',l+1.285,D,2.795,2.57,.12,.035)
    box('RoomReveal',0,D-.063,2.157,2*bay,.057,.077)
    box('RoomTrim',0,D-.048,2.177,2*bay,.151,.099)
    for x,s in ((-3.76,-1),(3.64,1)):
        box('RoomTrim',x,D,.003,1.24,.25,.009)
        for i in (-1,1):
            box('RoomTrim',x+i*.609,D+.05,0,.049,.124,2.21)
        finish('Corridor wall')
        # The recessed pull, the vertical vision panel and the door travel together.
        # The leaf slides on the classroom side, clear of both jambs and switches.
        box('RoomPlaster',x,D-.079,.012,1.216,.048,2.153)
        q = x+s*.377
        for face in (-1,1):
            y = D-.079+face*.024
            box('RoomAluminium',q,y,1.21,.175,.024,.728)
            box('RoomFrost',q,y+face*.014,1.222,.152,.013,.703)
            box('RoomAluminium',q+s*.052,y,.857,.05,.018,.158)
            box('RoomVent',q+s*.052,y+face*.01,.874,.032,.008,.128)
            box('RoomRail',q+s*.052,y+face*.013,1.05,.026,.015,.026)
        finish('ClassDoorWest' if s<0 else 'ClassDoorEast')
    for x in (-2.865,2.79):
        box('RoomSwitch',x,D-.01,1.214,.138,.025,.138)
        for j in range(3):
            box('RoomTrim',x,D-.024,1.226+.039*j,.105,.011,.032)
            box('RoomRedHand',x+.035,D-.031,1.238+.039*j,.009,.004,.004)

def windows():
    width = 4.2*bay/5
    for mat,z,h in [('RoomRubber',0,.13),('RoomMint',.13,.82),('RoomPlaster',2.73,H-2.73)]:
        box(mat,0,-D-.087,z,2*bay,.174,h)
    post = (bay-width)/2
    for x,w in [(-bay+post/2,post),(0,2*post),(bay-post/2,post)]:
        box('RoomPlaster',x,-D-.087,.95,w,.174,1.78)
    for c in (-bay/2,bay/2):
        box('RoomMint',c,-D-.018,.938,width,.345,.04)
        for z,h in [(.971,.049),(2.313,.06),(2.659,.071)]:
            box('RoomFrame',c,-D-.064,z,width,.117,h)
            box('RoomReveal',c,-D-.003,z,width,.011,.008)
        for j in range(-2,3):
            x = c+j*(width-.056)/4
            box('RoomFrame',x,-D-.063,1.017,.062,.111,1.3)
            box('RoomFrame',x,-D-.063,2.368,.048,.111,.293)
            if j:
                box('RoomReveal',x-.028,-D-.005,1.021,.007,.016,1.283)
            if abs(j)==1:
                box('RoomTrim',x,-D+.022,1.51,.036,.043,.127)
                box('RoomAluminium',x,-D+.046,1.546,.015,.009,.062)
        for z in (1.237,1.548):
            rod('RoomRail',(c-width/2-.035,-D+.227,z),(c+width/2+.035,-D+.227,z),.0175,16)
            for s in (-1,1):
                x = c+s*(width/2+.03)
                rod('RoomRail',(x,-D,z),(x,-D+.227,z),.018)
                box('RoomAluminium',x,-D+.009,z-.052,.058,.023,.104)
        box('RoomAluminium',c,-D+.144,H-.048,width+.23,.043,.033)
        for side in (-1,1):
            if V: finish("South joinery")
            drape(c,side,width)
    # Analogue dial on the central pier. Hands follow the KST daylight control.
    for r,y,mat in [(.171,.018,'RoomRim'),(.158,.04,'RoomPaper')]:
        rod(mat,(0,-D+.004,2.32),(0,-D+y,2.32),r,64)
    for i in range(60):
        u,v = sin(i*pi/30),cos(i*pi/30)
        r = .127 if i%5==0 else .143
        rod('RoomBlack',(u*r,-D+.041,2.32+v*r),(u*.149,-D+.041,2.32+v*.149),.003 if i%5==0 else .0013)
    rod('RoomBlack',(0,-D+.042,2.32),(0,-D+.06,2.32),.009)
    box('RoomPaper',0,-D+.004,1.77,.229,.005,.311)
    for j in range(6):
        for i in range(7):
            box('RoomLouver' if i!=0 else 'RoomRedHand',.085-.028*i,-D+.008,1.94-j*.027,.015,.003,.01)

def drape(c,side,width):
    # Each pleated panel hangs from its outer jamb. The web player and Blender
    # animation move the same edge by scaling along the track.
    def sample(i,j):
        u,v = i/128,j/12
        phase = u*16*pi+.2*sin(2*pi*v+u*7)+.57*sin(u*11+v)
        lift = .008*sin(phase)+.014*cos(13*u)
        return (-side*(width/2+.065)*u,
                .032*sin(phase)+.005*sin(3*phase+.32)+.012*sin(u*27+v*2),
                -(1.888+lift)*v)
    for i in range(128):
        for j in range(12):
            corners = [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]
            if side<0: corners.reverse()
            face('RoomFabric',[sample(a,b) for a,b in corners],[(a/128,1-b/12) for a,b in corners])
    for i in range(17):
        box('RoomTrim',-side*(width/2+.065)*i/16,0,0,.026,.016,.037)
    panel = finish('Curtain')
    panel.location = (c+side*(width/2+.079),-D+.14,H-.073)
    panel.scale.x = .22

# Centre estimates from the ceiling projection in docs/classroom.md.
lamp_rows = (-2.48,.98,3.25)
lamp_columns = (-3.05,-.46,2.14)

def projector():
    x,y = -.48,.96
    rod('RoomRim',(x,y,H-.129),(x,y,H),.032,16)
    box('RoomAluminium',x,y,H-.02,.185,.142,.02)
    box('RoomVent',x,y,H-.145,.21,.24,.042)
    box('RoomTrim',x,y,H-.249,.274,.359,.103)
    box('RoomFascia',x,y,H-.261,.259,.345,.018)
    box('RoomVent',x+.138,y-.045,H-.227,.013,.206,.051)
    for i in range(19):
        box('RoomAluminium',x+.146,y-.141+.0104*i,H-.225,.006,.003,.048)
    for side in (-1,1):
        for i in range(11):
            box('RoomLouver',x-.107+.011*i,y+side*.18,H-.22,.006,.004,.047)
    for mat,dx,r in [('RoomRim',.177,.047),('RoomBlack',.182,.035),('RoomFrost',.185,.024)]:
        rod(mat,(x-.136,y-.083,H-.194),(x-dx,y-.083,H-.194),r,18)
    for cable in range(3):
        last = (x+.14,y-.084,H-.196)
        for i in range(17):
            t = i*pi/16
            q = (x+.068+.12*sin(t)+cable*.019,y+.056*cos(t)+cable*.021,H-.033-.063*(1+cos(t)))
            rod('RoomBlack',last,q,.006,6)
            last = q

def ceiling():
    for x in lamp_rows:
        for y in lamp_columns:
            box('RoomReveal',x,y,H-.025,1.57,.326,.025)
            box('RoomAluminium',x,y,H-.036,1.55,.32,.017)
            box('RoomLight',x,y,H-.04,1.48,.265,.01)
    projector()
    finish("Ceiling lights and projection")
    # Cassette air conditioner and four outlet vanes.
    box('RoomTrim',0,0,H-.078,.911,.911,.078)
    box('RoomFascia',0,0,H-.086,.855,.855,.01)
    box('RoomVent',0,0,H-.09,.564,.564,.016)
    for i in range(-13,14):
        box('RoomLouver',i*.021,0,H-.098,.006,.56,.009)
        box('RoomLouver',0,i*.021,H-.098,.56,.006,.009)
    for s in (-1,1):
        for mat,w,d,h in [('RoomVent',.672,.07,.088),('RoomLouver',.662,.023,.095)]:
            box(mat,0,s*.363,H-h,w,d,.012)
            box(mat,s*.363,0,H-h,d,w,.012)
    ac = finish('Air conditioner')
    ac.location = (-.24,-.98,0)
    for x,y in [(-.68,-3.12),(2,1.2),(.055,.278)]:
        for mat,r,z in [('RoomTrim',.123,.023),('RoomLouver',.105,.028),('RoomFascia',.068,.055)]:
            rod(mat,(x,y,H-z),(x,y,H),r,28)
    for x in (-1.98,1.86):
        box('RoomTrim',x,-1.13,H-.018,.35,.343,.02)
        box('RoomFascia',x,-1.13,H-.023,.305,.297,.006)

def build():
    finishes()
    enclosure()
    finish('Walls and clerestory')
    windows()
    finish('Clock and calendar')
    for name,mat,length,r,angle in [('Hour','RoomBlack',.085,.005,-75),
                                    ('Minute','RoomBlack',.117,.0035,-180)]:
        rod(mat,(0,0,-.023),(0,0,length),r)
        hand = finish('Room'+name)
        hand.location = (0,-D+.051,2.32)
        hand.rotation_euler.y = angle*pi/180
    ceiling()
    finish('Ceiling outlets')
