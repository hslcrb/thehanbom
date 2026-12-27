"""Build the North Floodgate from project root with blender -b -t 4 -P tools/hwahong.py.
Local +Y = north. The GLB excludes the static water, lights and lenses.
"""
import bpy
from mathutils import Vector
from math import sin, cos, pi
import os
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(1795)
scene = bpy.context.scene
materials = {}
vertices, indices, uv, faces = [], [], [], []


def material(name, color, image=None, rough=.81):
    mat = bpy.data.materials.new('hh_' + name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = [*[(c/255)**2.2 for c in bytes.fromhex(color)],1]
    shader.inputs['Roughness'].default_value = rough
    if image:
        tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = image
        mix = mat.node_tree.nodes.new('ShaderNodeMix')
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        mix.inputs[7].default_value = shader.inputs['Base Color'].default_value[:]
        mat.node_tree.links.new(tex.outputs['Color'],mix.inputs[6])
        mat.node_tree.links.new(mix.outputs[2],shader.inputs['Base Color'])
    materials[name] = mat


def texture(name, rgb, cols, rows, seam, grain=.095):
    # Periodic mortar, grain and patina. Zero rows produces uncut granite for the keystones.
    n = 1024 if rows else 384
    y,x = np.indices((n,n))
    row = y*rows//n
    v = y*rows/n
    u = x*cols/n + .5*(row%2)
    if rows and rows < 30:
        u += .18*np.sin((x/n*3 + row*.174)*2*pi)
    f = rng.normal(1,grain,(n,n))
    if rows:
        f *= rng.normal(1,.086,(rows,cols))[row,u.astype(int)%cols]
    for d in (8,24,96):
        # Smoothly interpolated periodic moisture stains.
        xx,yy = x*d/n,y*d/n
        i,j = xx.astype(int),yy.astype(int)
        a,b = xx-i,yy-j
        g = rng.normal(0,grain*.61,(d,d))
        f += (1-b)*((1-a)*g[j,i]+a*g[j,(i+1)%d])+b*((1-a)*g[(j+1)%d,i]+a*g[(j+1)%d,(i+1)%d])
    if rows:
        dist = n*np.minimum(abs(u-np.rint(u))/cols,abs(v-np.rint(v))/rows)
        dist += rng.normal(0,.38,(n,n))
        f[dist<2.8] *= 1.06
        f[dist<1.45] *= seam
    rgba = np.ones((n,n,4),dtype='f')
    rgba[:,:,:3] = np.clip(f[:,:,None]*np.array(rgb)/255,0,1)
    img = bpy.data.images.new(name,n,n,alpha=False)
    img.pixels.foreach_set(rgba.ravel())
    img.pack()
    return img


granite = texture('granite',(182,176,161),12,21,.285,.143)
fresh = texture('dressed',(199,193,175),0,0,0,.148)
timber = texture('timber',(245,245,244),0,0,0,.083)
fired = texture('brick',(83,81,80),25,57,1.63,.08)
for key, color, image in [('stone','ffffff',granite),('vault','c1b7a9',granite),('bed','877f60',granite),
                          ('wall','ffffff',fired),('white','ffffff',fresh),('buff','dfd3c3',fresh),
                          ('gray','bdc1c6',fresh),('deck','ffedd6',fresh)]:
    material(key,color,image)
for key,color in dict(ink='231e1c',slate='30333a',tile='434952',ridge='acac9f',edge='626872',
                      dark='511e1a',red='893128',lacquer='b3412e',gold='df9d37',cream='f6edcf',
                      pine='10443b',jade='196952',aqua='57ab92',screen='74b6ae',blue='324f71',
                      rope='b6b29e',wood='8c5940',floorboard='7d4934',rust='63463d',moss='657744',leaf='475539',
                      reed='938e52',river='455d56',spray='c2d3ca').items():
    painted = key in ('pine','lacquer','aqua','jade','red','dark','slate','tile','wood','floorboard','screen')
    material(key,color,timber if painted else None,rough=.38 if key in ('river','lacquer') else .76)
palette = list(materials)


def face(m, points, coords=None):
    i = len(vertices)
    vertices.extend(points)
    indices.append(palette.index(m))
    faces.append(list(range(i,i+len(points))))
    if coords is None:
        x,y,z = (Vector(p) for p in points[:3])
        a,b,c = map(abs,(y-x).cross(z-x))
        if c >= max(a,b): coords = [(u,v) for u,v,w in points]
        elif b>a: coords = [(u,w) for u,v,w in points]
        else: coords = [(v,w) for u,v,w in points]
    scale = 2.87 if m in ('white','gray','buff','deck') else 8.4
    uv.extend([(a/scale,b/scale) for a,b in coords])


def box(m,x,y,z,w,d,h):
    pts = [(x+s*w/2,y+t*d/2,q) for q in (z,z+h) for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    for row in [(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7),(3,2,1,0)]:
        face(m,[pts[j] for j in row])


def beam(m,p,q,r,n=7,cap=None):
    a,b = Vector(p),Vector(q)
    axis = (b-a).normalized()
    u = axis.orthogonal().normalized()*r
    v = axis.cross(u)
    ring = [u*cos(2*pi*j/n)+v*sin(2*pi*j/n) for j in range(n)]
    for j,e in enumerate(ring):
        f = ring[j-1]
        face(m,[a+f,a+e,b+e,b+f])
    if cap: face(cap,[b+e for e in ring])


def panel(m,x,y,z,w,h):
    face(m,[(x-w/2,y,z),(x+w/2,y,z),(x+w/2,y,z+h),(x-w/2,y,z+h)])


def mesh(name):
    data=bpy.data.meshes.new(name)
    data.from_pydata(vertices,[],faces)
    for mat in materials.values():
        data.materials.append(mat)
    data.polygons.foreach_set('material_index',indices)
    data.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype='f').ravel())
    data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    for a in (vertices,faces,uv,indices): a.clear()
    return obj


# Seven open stone barrels. Along each arch use radial courses including the
# shoulder wedges, then run the regular horizontal joints continuously above.
north, south = 4.48, -5.24
floor,base = 4.38,1.49
pitch = 3.62
for k in range(-3,4):
    cx = pitch*k
    r = 1.346 if not k else 1.19
    spring = 2.32 if not k else 2.26
    n = 13 if not k else 11
    for j in range(n):
        a,b = pi*j/n,pi*(j+1)/n
        def arc(t,y,dr=0):
            return cx+(r+dr)*cos(t),y,spring+(r+dr)*sin(t)
        face('vault',[arc(a,south),arc(a,north),arc(b,north),arc(b,south)],
             [(y,t*r+spring) for t,y in [(a,south),(a,north),(b,north),(b,south)]])
        for s,y in [(-1,south),(1,north)]:
            p,q = arc(a,y),arc(b,y)
            face('stone',[p,q,(q[0],y,4.34),(p[0],y,4.34)])
            y1 = y+s*rng.uniform(.023,.048)
            da,db = a+.008,b-.008
            thick = .45 if j==n//2 else .388
            col = rng.choice(['white','gray','buff','white'])
            face('rust',[arc(a,y+s*.018),arc(b,y+s*.018),arc(b,y+s*.018,thick+.013),arc(a,y+s*.018,thick+.013)])
            face(col,[arc(da,y1),arc(db,y1),arc(db,y1,thick),arc(da,y1,thick)])
            face('buff',[arc(da,y),arc(db,y),arc(db,y1),arc(da,y1)])
    for s in [-1,1]:
        w = pitch/2-r
        x = cx+s*(r+w/2)
        box('stone',x,(north+south)/2,spring,w,north-south,4.34-spring)
        box('vault',x,(north+south)/2,base-.07,w,north-south,spring-base+.07)
        for y in (north+.019,south-.019):
            box('buff',x,y,base-.07,w,.076,spring-base+.07)
        box('gray',x-s*.028,(north+south)/2,base-.07,w+.056,north-south+.2,.16)
        for y in (north+.04,south-.04):
            box('gray',x,y,spring-.05,w+.04,.12,.08)
        if k != 3 or s<0:
            box('white',x,north+.14,3.93,.23,.29,.22)
box('deck',0,(north+south)/2,4.294,25.34,north-south,.086)
for x in (-1,1):
    # Bridge shoulders. Stair landings meet the adjacent city wall at the north end.
    end = 15.15 if x<0 else 15.96
    box('stone',x*(12.67+end)/2,1.13,-.1,end-12.67,6.7,4.48)
    for i in range(24):
        h = floor*(24-i)/24
        box('white' if i%3 else 'buff',x*(12.67+(i+.5)*.31),-3.73,-.07,.31,3.02,h+.07)
    box('wall',x*(5.27+end)/2,4.15,floor,end-5.27,.65,2.25)
    box('wall',x*(5.36+end)/2,3.55,floor,end-5.36,.62,.531)
    box('deck',x*(5.36+end)/2,3.559,4.911,end-5.36,.69,.061)
    box('slate',x*(5.36+end)/2,4.15,6.63,end-5.36,.74,.09)
    for i in range(8):
        for y in (3.814,4.484):
            panel('ink',x*(5.92+1.19*i),y,4.79,.19,.16)
            panel('ink',x*(5.92+1.19*i),y,6.079,.19,.16)
            panel('ink',x*(5.92+1.19*i),3.221,4.661,.19,.137)
# North central parapet and loopholes.
box('wall',0,3.72,floor,10.72,1.52,1.05)
for i in range(-4,5):
    panel('ink',i*1.14,4.489,4.87,.14,.14)
for i in range(-8,9):
    box('rust',i*1.566,-5.11,4.38,.089,.091,1.02)
    box('ink',i*1.566,-5.11,4.38,.121,.126,.143)
for h in (4.58,4.92,5.26):
    beam('rope',(-12.58,-5.116,h),(12.58,-5.116,h),.023)

# Granite dais. The two side stairs face east and west.
box('buff',0,.28,floor,10.4,4.98,1.1)
box('red',0,.28,5.48,10.53,5.06,.17)
for side in (-1,1):
    for i in range(6):
        box('white',side*(5.2+.155+i*.31),-.98,floor,.309,1.98,(6-i)*1.27/6)
for i in range(28):
    box('wood' if i%3 else 'floorboard',0,-2.136+i*.178,5.63,10.26,.176,.03)


def lattice(x,y,side=False):
    def plank(col,a,z,w,h,offset=.0):
        if side:
            q = x+offset*(1 if x>0 else -1)
            face(col,[(q,y+a-w/2,z),(q,y+a+w/2,z),(q,y+a+w/2,z+h),(q,y+a-w/2,z+h)])
        else:
            panel(col,x+a,y+offset*(1 if y>0 else -1),z,w,h)
    plank('ink',0,4.518,2.44,.825)
    for j in range(-5,6):
        for i in range(3):
            a = j*.217
            b = 4.547+i*.252
            plank('cream',a,b,.214,.024,.017)
            plank('cream',a-.09,b,.023,.214,.017)
            plank('cream',a,b+.188,.159,.023,.017)
            plank('cream',a+.059,b+.088,.025,.12,.017)
            plank('cream',a,b+.088,.091,.019,.017)
    plank('cream',0,5.305,2.44,.024,.017)


for s in (-1,1):
    lattice(3.45*s,-2.229)
    lattice(s*5.217,1.59,True)
for i in range(-9,10):
    box('dark',i*.163,-2.246,4.399,.064,.082,1.08)
panel('dark',0,-2.228,4.398,3.22,1.093)
for z in (4.504,4.875,5.28): box('red',0,-2.302,z,3.24,.048,.061)


def flower(p,normal,r):
    n = Vector(normal)
    u,v = n.cross(Vector((0,0,1))),Vector((0,0,1))
    for i,(size,col) in enumerate([(1,'gold'),(.846,'pine'),(.75,'aqua'),(.527,'lacquer'),(.26,'cream')]):
        pts = []
        for j in range(16):
            a = j*pi/8
            scale = r*size*(.78 if j%2 and i in (1,2,3) else 1)
            pts.append(Vector(p)+n*(.002*i)+scale*(u*cos(a)+v*sin(a)))
        for j in range(1,15):
            face(col,[pts[0],pts[j],pts[j+1]])


# Three transverse bays, two deep. Folding shutters are open one third.
for x in (-5.1,-1.7,1.7,5.1):
    for y in (-2.115,2.725):
        box('dark',x,y,4.408,.275,.276,3.413)
        box('red',x,y,4.493,.289,.298,3.217)
        box('pine',x,y,7.58,.32,.309,.295)
    box('jade',x,.305,7.588,.274,5.66,.34)
    box('cream',x,.305,7.581,.212,5.67,.046)
for x in (-5.1,5.1):
    box('red',x,.305,5.512,.32,.285,2.288)
for sx in (-1,1):
    for side in (False,True):
        center = sx*(5.1 if side else 2.42) + (0 if side else .305)
        normal = (sx,0,0) if side else (0,sx,0)
        wide = 5.11 if side else 10.53
        def place(a,b,z):
            return (center+sx*b,.305+a,z) if side else (a,center+sx*b,z)
        def trim(col,a,b,z,w,d,h):
            if d<.045:
                face(col,[place(a-w/2,b,z),place(a+w/2,b,z),place(a+w/2,b,z+h),place(a-w/2,b,z+h)])
            else:
                box(col,*place(a,b,z),d if side else w,w if side else d,h)
        for z,d,h,c in [(7.41,.24,.14,'dark'),(7.55,.27,.16,'jade'),(7.71,.31,.052,'lacquer'),
                        (7.762,.39,.147,'pine'),(7.909,.473,.072,'aqua'),(7.981,.64,.198,'pine')]:
            trim(c,0,0,z,wide,d,h)
        for i in range(2 if side else 3):
            step = 2.42 if side else 3.4
            h = (i-.5)*step if side else (i-1)*step
            if not (side and i==0):
                trim('red',h,0,5.704,step,.141,.104)
                trim('dark',h,0,5.986,step,.176,.111)
                for j in range(10):
                    a = h+step*((j+.5)/10-.5)
                    trim('jade',a,0,5.8,.16,.11,.21)
                    trim('aqua',a,.07,5.869,.191,.047,.092)
            # The recent south view has all shutters closed. Leave the other
            # elevation and the two side entrances open as in the rear view.
            shutters = [h+s*(step/2-.424) for s in (-1,1)]
            if not side and sx<0: shutters = [h+.515*(i-2.5) for i in range(6)]
            for a in shutters:
                trim('screen',a,.048,6.097,.519,.056,1.316)
                for l in range(-3,4):
                    trim('aqua',a+.077*l,.084,6.096,.016,.024,1.312)
                for l in range(9):
                    trim('jade',a,.083,6.123+.157*l,.531,.022,.026)
                trim('pine',a+.256,.1,6.09,.034,.039,1.32)
                trim('pine',a-.256,.1,6.09,.034,.039,1.32)
                trim('ink',a,.098,6.743,.111,.029,.045)
            if side and i==1:
                # Colored panel on the blind northern half.
                trim('red',h,.103,5.604,1.054,.076,1.812)
                trim('jade',h,.148,5.679,.93,.042,1.65)
                flower(place(h,.189,6.589),normal,.431)
        n = 6 if side else 12
        for i in range(n+1):
            a = (i/n-.5)*(wide-.27)
            for j,(c,w,d) in enumerate([('pine',.211,.5),('red',.337,.641),('jade',.466,.831)]):
                trim(c,a,.1,7.509+.14*j,w,d,.144)
            flower(place(a,.534,7.86),normal,.127)
            trim('gold',a,.382,7.933,.147,.379,.064)
        for i in range(3 if side else 6):
            a = ((i+.5)/(3 if side else 6)-.5)*(wide-.38)
            flower(place(a,.157,7.638),normal,.112)

# Transverse purlins support the rising hips. A stepped painted cornice
# closes the gap between the higher rafters and the lintels.
for z,w,d,h,c in [(8.161,10.733,5.58,.142,'jade'),(8.297,10.569,5.482,.13,'dark'),
                  (8.412,10.484,5.398,.162,'pine'),(8.568,10.459,5.286,.306,'jade')]:
    for sign in (-1,1):
        box(c,0,sign*d/2,z,w,.185,h)
        box(c,sign*w/2,0,z,.185,d,h)
for x in (-5.24,5.24):
    box('jade',x,0,8.833,.16,4.86,.291)
    box('dark',x,0,9.094,.179,4.32,.133)
for i in range(-4,5):
    box('jade',i*1.263,0,8.23,.129,6.18,.365)
    box('lacquer',i*1.263,0,8.343,.144,6.189,.051)

# Painted board reads right to left, type cast from the open Noto font.
box('red',0,-2.815,7.174,2.665,.123,.761)
box('gold',0,-2.89,7.216,2.588,.034,.683)
box('cream',0,-2.917,7.232,2.548,.017,.645)
font=bpy.data.curves.new('Inscription','FONT')
font.body='門 虹 華'
font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
font.align_x='CENTER'
font.align_y='CENTER'
font.size=1.529
font.resolution_u=4
font.extrude=.008
obj=bpy.data.objects.new('Inscription',font)
bpy.context.collection.objects.link(obj)
obj.location=(0,-2.941,7.554)
obj.rotation_euler=(pi/2,0,0)
obj.data.materials.append(materials['ink'])
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.convert(target='MESH')
obj.select_set(False)

# Paljak roof. Swept eaves, gable pediments and a lower hip on each end.
span,depth = 7.36,4.42
knee = .526


def roof_height(x,t):
    return 8.394 + 2.51*max(0,1-t)**1.76 + .24*(1-t)*(x/5.35)**4 + .799*t*(x/span)**4


def width(t):
    return 5.29 + (span-5.29)*max(0,t-knee)/(1-knee)


def rib(p,q,j,n):
    beam('tile' if j%3 else 'edge',p,q,.071,6,'slate' if j==n-1 else None)


for s in (-1,1):
    for side in (False,True):
        def point(u,f,h=0):
            t = knee+(1-knee)*f if side else f
            x,y = (s*width(t),u*t*depth) if side else (u*width(t),s*t*depth)
            return x,y,roof_height(x,t)+h
        steps = [0,.333,.667,1] if side else [0,.146,.298,.429,knee,.692,.848,1]
        m = 18 if side else 31
        for i in range(-m,m+1):
            a,b = i/m,(i+1)/m
            for j,(f0,f1) in enumerate(zip(steps,steps[1:])):
                if i<m:
                    face('slate',[point(a,f0),point(b,f0),point(b,f1),point(a,f1)])
                    face('jade',[point(a,f0,-.124),point(b,f0,-.124),point(b,f1,-.124),point(a,f1,-.124)])
                rib(point(a,f0,.029),point(a,f1,.029),j,len(steps)-1)
            if i<m:
                for c,z,h in [('slate',0,.107),('aqua',-.107,.047),('lacquer',-.154,.045)]:
                    face(c,[point(a,1,z),point(b,1,z),point(b,1,z-h),point(a,1,z-h)])
            # Curved rafters must follow the concave tile courses so that they
            # never break through the underside or emerge above the ridge.
            for j in range(len(steps)-3,len(steps)-1):
                beam('jade',point(a,steps[j],-.225),point(a,steps[j+1],-.225),.081,6,
                     'cream' if j==len(steps)-2 else None)
            if not i%2:
                beam('gold',point(a,.885,-.224),point(a,1.002,-.223),.032,6,'lacquer')
            if not i%3 and not side:
                for f0,f1 in ((0,.298),(.298,knee),(knee,.692)):
                    beam('pine',point(a,f0,-.304),point(a,f1,-.304),.099,7,'red')
        for g in (-1,1):
            for i in range(3):
                f0,f1 = i/3,(i+1)/3
                if side:
                    beam('ridge',point(g,f0,.123),point(g,f1,.123),.117,8,'slate')
                else:
                    a,b = f0*knee,f1*knee
                    face('cream',[point(g,a,-.066),point(g,b,-.066),
                                  (g*5.29,s*depth*b,roof_height(5.29,knee)-.181),
                                  (g*5.29,s*depth*a,roof_height(5.29,knee)-.181)])
                    beam('ridge',point(g,a,.116),point(g,b,.116),.115,8,'slate')
                    beam('lacquer',point(g,a,-.24),point(g,b,-.24),.109,6,'jade')
    for i in range(8):
        x0,x1 = s*5.296*i/8,s*5.296*(i+1)/8
        for z,r,c in [(.19,.197,'ridge'),(.356,.079,'slate')]:
            beam(c,(x0,0,roof_height(x0,0)+z),(x1,0,roof_height(x1,0)+z),r,10,'slate')
    for i in range(3):
        x = s*(5.28-i*.133)
        beam('slate',(x,0,11.282),(x,0,11.716-i*.085),.098,7,'tile')

# Three low stepped falls and a timber gallery below the west embankment.
# x limits describe the wetted channel in local coordinates, d increases south.
channel = [(-60,-3.22,8.54),(-48,-3.96,9.1),(-33,-4.28,8.78),(-19,-4.63,9.42),
           (-11,-7.69,10.28),(-6,-11.94,12.03),(-4.48,-12.69,12.69),
           (5.24,-12.69,12.69),(6.41,-11.68,12.69),(7.56,-11.25,12.71),
           (14.04,-10.42,13.02),(14.97,-10.3,13.08),(17.76,-9.98,13.22),
           (18.92,-9.81,13.31),(24,-9.18,13.81),(34,-5.93,12.54),(44,-4.68,11.83),
           (60,-3.44,11.66)]
level = [(-60,1.534),(-4.48,1.534),(5.24,1.534),(6.41,1.515),(7.56,.923),
         (14.04,.878),(14.97,.555),(17.76,.539),(18.92,.135),(60,.119)]


def section(d):
    return tuple(float(np.interp(d,[a[0] for a in channel],[a[i] for a in channel])) for i in [1,2])


def waterline(d):
    return float(np.interp(d,[a[0] for a in level],[a[1] for a in level]))


def ledge(d0,d1,x0,x1,y0,y1,h0,h1,m):
    # x0/x1 = left and right at d0. y0/y1 = left and right at d1.
    pts = [(x0,-d0,h0),(y0,-d1,h1),(y1,-d1,h1),(x1,-d0,h0)]
    face(m,pts)
    for i,j in ((0,1),(1,2),(2,3),(3,0)):
        a,b = pts[i],pts[j]
        face(m,[(*a[:2],-.167),(*b[:2],-.167),b,a])


for d0,d1,n in [(5.24,6.41,1),(6.41,7.56,5),(7.56,14.04,1),(14.04,14.97,3),
                (14.97,17.76,1),(17.76,18.92,4),(18.92,24,1)]:
    for j in range(n):
        a = d0+j*(d1-d0)/n
        b = d0+(j+1)*(d1-d0)/n
        h = waterline(a)-.082
        ledge(a,b,*section(a),*section(b),h,h if n>1 else waterline(b)-.082,'bed')

# Embankments, coping and rods. Keep an opening into the western arch.
for (a,l,r),(b,L,R) in zip(channel,channel[1:]):
    if a<5.24 and b>-4.48: continue
    if a>=5.24:
        z0,z1 = [np.interp(k,[5.24,21,37,60],[4.38,3.74,2.68,.11]) for k in [a,b]]
        for s in (-1,1):
            x0 = l-1.324 if s<0 else r
            x1 = L-1.324 if s<0 else R
            w = .869*s
            ledge(a,b,x0,x0+w,x1,x1+w,z0,z1,'stone')
            beam('white',(x0+w/2,-a,z0),(x1+w/2,-b,z1),.163)
            if a<37:
                for h in (.36,.84):
                    beam('rust',(x0+w/2,-a,z0+h),(x1+w/2,-b,z1+h),.029)
                n = max(1,round((b-a)/2.35))
                for i in range(n):
                    f = i/n
                    box('rust',x0+(x1-x0)*f+w/2,-a-(b-a)*f,z0+(z1-z0)*f,.063,.073,.94)
        z0,z1 = [np.interp(k,[5.24,6.41,7.56,14.04,14.97,17.76,18.92,60],
                         [1.57,1.57,1.037,1.037,.757,.757,.351,.112]) for k in [a,b]]
        n = int((b-a)/.206)+1
        for i in range(n):
            f,g = i/n,(i+.97)/n
            d0,d1 = a+(b-a)*f,a+(b-a)*g
            x0,x1 = l+(L-l)*f,L-(L-l)*(1-g)
            h = z0+(z1-z0)*f
            ledge(d0,d1,x0-1.325,x0,x1-1.325,x1,h,h,'wood' if i%4 else 'rust')
        if a>=14.97:
            for h in (.44,.789):
                beam('rust',(l,-a,z0+h),(L,-b,z1+h),.043)
            n=max(1,round((b-a)/1.8))
            for i in range(n): box('rust',l+(L-l)*i/n,-a-(b-a)*i/n,z0+(z1-z0)*i/n,.077,.083,.895)
    else:
        for s in (-1,1):
            x0,x1 = (l,L) if s<0 else (r,R)
            w = s*1.781
            ledge(a,b,x0,x0+w,x1,x1+w,1.565,1.565,'moss')
            ledge(a,b,x0+w,x0+w*2.09,x1+w,x1+w*2.09,1.565,1.565,'bed')
            ledge(a,b,x0+w*2.09,x0+w*3.2,x1+w*2.09,x1+w*3.2,1.565,1.565,'moss')
# Keep a bed behind both reach boundaries, also from outside the study area.
# The southern lip reaches almost to grade. Sloped planting at the head of
# the upper reach eases its edge into the surrounding flat terrain.
ledge(-66.2,-60,-8.92,14.24,-8.92,14.24,-.038,1.519,'moss')
ledge(-60,-58.5,-3.22,8.54,-3.32,8.636,1.519,1.41,'bed')
ledge(58.5,60,-3.56,11.73,-3.44,11.66,.082,.117,'bed')
# Exposed rocks and reeds are concentrated outside the stronger midstream flow.
for i in range(790):
    d = rng.uniform(-55,-5) if i<462 else rng.uniform(7.6,56)
    a,b = section(d)
    s = -1 if i%2 and d<0 else 1
    x = (a if s<0 else b) + s*rng.uniform(-.83,1.347 if d<0 else .008)
    h = waterline(d)
    if i%4:
        r = rng.uniform(.058,.289)
        pts = [(x+r*cos(j*pi/3),-d+r*sin(j*pi/3),h-.036) for j in range(6)]
        for j in range(6):
            face(rng.choice(['bed','moss','gray','bed']),[pts[j-1],pts[j],(x,-d,h+r*.583)])
    else:
        for j in range(8):
            a = rng.uniform(0,pi*2)
            q = rng.uniform(.131,.401)
            face(rng.choice(['reed','moss','leaf']),[(x,-d,h),(x+.073,-d+.051,h),
                                (x+q*cos(a),-d+q*sin(a),h+rng.uniform(.281,.863))])
# Trailing ivy on the eastern retaining wall.
for i in range(198):
    d = rng.uniform(5.75,34)
    z = np.interp(d,[5.24,21,37],[4.38,3.74,2.68])
    t = rng.uniform(.61,2.47)
    for j in range(9):
        x = section(d)[1]-rng.uniform(.061,.196)
        y = -d+rng.uniform(-.104,.104)
        h = z-t*j/9+rng.uniform(-.083,.151)
        q = rng.uniform(-.161,.126)
        face(rng.choice(['leaf','moss','leaf','moss']),[(x+q,y-.226,h+.046),(x-.076,y,h-.298),
                                                         (x-q,y+.226,h+.024),(x+.069,y+q,h+.167)])

gate = mesh('Hwahongmun')
target = os.path.abspath('public/hwahong.glb')
bpy.ops.export_scene.gltf(filepath=target,export_image_format='JPEG',export_jpeg_quality=89,export_yup=True)

# Static reference for opening the native scene offline.
for (a,l,r),(b,L,R) in zip(channel,channel[1:]):
    z0,z1 = waterline(a)+.054,waterline(b)+.054
    face('river' if abs(z0-z1)<.12 else 'spray',[(l,-a,z0),(L,-b,z1),(R,-b,z1),(r,-a,z0)])
mesh('Suwoncheon · offline water')
scene.world=bpy.data.worlds.new('Afternoon')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs['Color'].default_value=(.515,.659,.834,1)
scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value=.656
bpy.ops.object.light_add(type='SUN',location=(6,-8,16))
bpy.context.object.data.energy=3.1
bpy.context.object.data.angle=.14
bpy.context.object.rotation_euler=(.474,-.363,.178)
for name,p,q in [('East bank',(17,-25,5.45),(0,-3,4.61)),('North',(-1,31,4.89),(0,4,5.46)),
                 ('South',(-4,-32,4.92),(0,-4,4.92))]:
    bpy.ops.object.camera_add(location=p)
    cam=bpy.context.object
    cam.name=name
    cam.rotation_euler=(Vector(q)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=30
    scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=10
scene.render.resolution_x=1440
scene.render.resolution_y=900
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Hwahong.blend'),compress=True)
