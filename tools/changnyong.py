"""Build Changnyongmun, Suwon. Blender x is north, -y is east. See docs/changnyong.md."""
import json
import os
import sys
from math import pi, cos, sin
import bpy
import numpy as np

bpy.ops.wm.read_factory_settings(use_empty=True)
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
from gate_style import (materials, material, masonry, palette, verts, faces, ids, uv,
                        face, beam, box, portal, parapet, roundel, roof)

material('pavers','ffffff',masonry('Stone path',(153,143,125),18,15,.115,.47))
material('grey','ffffff',masonry('Ash grey',(135,136,132),23,27,.14,1.37))
material('blue','224894')
palette[:]=materials
portal(0,16.8,11.04,5.58,2.07,2.26,'granite')
box('trim',0,0,5.58,17,11.3,.15)
box('pavers',0,0,5.73,16.82,11,.08)
box('pavers',0,.4,.018,5.6,24.9,.064)
box('pavers',3.21,-9.15,.023,10.9,5.6,.05)
box('pavers',13,-7.62,.03,9.94,3.9,.051)
parapet(0,-5.23,5.8,16.8,10)
for s in [-1,1]:
    # Interior stairs run down from the platform on either side of the arch.
    for i in range(27):
        h=5.8*(27-i)/27
        x=s*(8.4+(i+.5)*.32)
        box('granite',x,4.22,-.17,.32,2.54,h+.17)
        box('trim',x,4.22,h-.032,.34,2.63,.043)
    beam('trim',(s*8.45,5.58,5.84),(s*17,5.58,.29),.23,4)
    box('grey',0,s*3.65,5.81,14.29,.53,.97)
    box('tile',0,s*3.65,6.78,14.48,.65,.083)
    box('grey',s*6.98,0,5.81,.47,7.28,.97)
    box('tile',s*6.98,0,6.78,.64,7.29,.083)
    # Through opening and folded doors with ironwork.
    box('plum',s*1.97,1.45,.08,.18,2.09,3.48)
    for k in range(8):
        box('red',s*1.855,.52+.265*k,.08,.05,.24,3.47)
    for j in range(6):
        box('dark',s*1.81,1.45,.27+.58*j,.04,2.09,.084)
        for k in range(6):
            box('gold',s*1.775,.58+.34*k,.293+.58*j,.048,.045,.045)
    box('emerald',0,s*1.38,3.63,3.16,.22,.45)
    for i in range(-3,4):
        roundel(i*.451,s*1.51,3.86,.187,s)
    for x in [-3.1,3.1]:
        box('veil',x,s*5.62,4.94,.47,.52,.29)
    # An open three-bay wooden upper storey. Decorative brackets project
    # from the beam grid out to the lower ends of the rafters.
    for x in (-6.59,-2.21,2.21,6.59):
        box('trim',x,s*3.42,5.8,.61,.59,.43)
        beam('red',(x,s*3.42,6.2),(x,s*3.42,8.36),.208,12)
        box('wood',x,0,8.22,.33,7.5,.4)
    for j in range(-6,7):
        x=j*1.1
        for i,m in enumerate(['turquoise','emerald','red','indigo','emerald']):
            box(m,x,s*(3.46+i*.083),7.86+.156*i,.36+.073*i,.55+.24*i,.145)
        roundel(x,s*4.64,8.47,.208,s)
    for i,m in enumerate(['plum','emerald','turquoise','wood']):
        box(m,0,s*3.47,8.32+.15*i,14.28,.47,.15)
    for i in range(4):
        box('slate',0,s*3.42,6.79+i*.13,13.5,.34,.076)
roof(0,8.98,8.4,5.55,4.46,2.38,.78)

# Orient the outline from the south wall joint to the northern open end.
with open('east-barbican.json') as data:
    ring=np.array(json.load(data))*[1,-1]
def fit(path):
    dist=np.r_[0,np.linalg.norm(np.diff(path,axis=0),axis=1).cumsum()]
    return np.stack([np.interp(np.linspace(0,dist[-1],61),dist,col) for col in path.T],axis=1)
inner,outer=fit(ring[:10]),fit(ring[:9:-1])
arc=0
for i in range(60):
    span=np.linalg.norm(outer[i+1]-outer[i])
    def point(t,f,h):
        return (*((1-f)*inner[i+t]+f*outer[i+t]),h)
    def strip(m,f,g,h,k):
        face(m,[point(0,f,h),point(1,f,h),point(1,g,k),point(0,g,k)],arc,h)
    def cap(t,f,g,h,k):
        face('bricks',[point(t,f,h),point(t,g,h),point(t,g,k),point(t,f,k)])
    for f in [0,1]:
        strip('bricks',f,f,-.23,4.03)
        strip('granite',f,1.026 if f else -.015,-.25,.46)
        strip('veil',f,1.035 if f else -.02,3.88,4.05)
    strip('pavers',0,1,4.03,4.03)
    for f in [0,.79]:
        strip('grey',f,f+.21,4.04,4.04)
        if i%6==5:continue
        for v in [f,f+.21]:
            strip('grey',v,v,4.,5.02)
        strip('trim',f-.02,f+.23,5.11,5.11)
        for v in [f-.02,f+.23]:
            strip('veil',v,v,5.01,5.11)
        if i%6 in (0,4):cap(int(i%6==4),f,f+.21,4,5.08)
    if i in (0,59):cap(int(i==59),0,1,-.2,4.03)
    if i%6==2:
        for y,w,h in [(1.34,.12,2.13),(4.32,.31,.28)]:
            a,b=point(0,1.007,y),point(1,1.007,y)
            c,d=np.array(a),np.array(b)
            e=(d-c)/span*w/2
            v=(c+d)/2
            face('dark',[v-e,v+e,v+e+[0,0,h],v-e+[0,0,h]])
    arc+=span

def flag(x,y,h):
    beam('plum',(x,y,h),(x,y,h+3.91),.048)
    def corner(i,j):
        return (x+.93*i,y+.17*sin(7*i+1.5*j),h+3.75-.88*j-.12*i+.07*sin(i*8+j))
    for i in range(8):
        for j in range(5):
            face('red' if j in (0,4) or i==7 else 'blue',
                 [corner(a/8,b/5) for a,b in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]])
for i in (5,29,52):
    flag(*((inner[i]+outer[i])*.5),4.04)
for s in [-1,1]:
    for i in (9.76,12.31,15.29):
        flag(s*i,-4,5.55)

# A new blue dragon motif on painted planks. Its axial curves, scales, plumage,
# five-colour clouds and brush wear are drawn locally, without a photo texture.
def blue_dragon(filename):
    from math import cos,sin,pi
    import numpy as np
    from PIL import Image,ImageDraw
    seed=np.random.default_rng(1796)
    art=Image.new('RGB',(2400,2400),'#17896d')
    d=ImageDraw.Draw(art)
    ink='#202631'
    cream='#ffdfab'
    cinnabar='#a33715'
    def point(p):
        return tuple(round(2*q) for q in p)
    def poly(points,paint,edge=ink,w=1):
        pts=list(map(point,points))
        d.polygon(pts,paint)
        if edge:d.line(pts+pts[:1],edge,round(w*2),joint='curve')
    def spot(x,y,r,paint,edge=ink):
        d.ellipse([point((x-r,y-r)),point((x+r,y+r))],paint,edge,3)
    def curve(points):
        # Catmull-Rom interpolant, also used for variable-width limbs.
        p=np.array([points[0],*points,points[-1]],float)
        t=np.arange(18)[:,None]/18
        q=[b+.5*t*((c-a)+t*(2*a-5*b+4*c-e+t*(3*b-a-3*c+e)))
           for a,b,c,e in zip(p,p[1:],p[2:],p[3:])]
        return np.vstack([*q,p[-1]])
    def stroke(points,c,w):
        d.line(list(map(point,curve(points))),c,round(2*w),joint='curve')
    def flame(points,rim=ink,colour='#db5725',inside='#f7ce8d',width=12):
        q=curve(points)
        for k,c in enumerate((rim,colour,inside)):
            for i,(a,b) in enumerate(zip(q,q[1:])):
                r=(1-i/len(q))**.67*width*(1-.37*k)
                d.line([point(a),point(b)],c,max(1,round(2*r)))
    # Clouds range from tightly wound dark blue spirals to large orange lobes.
    def cloud(x,y,r,style):
        edge,low,mid,hi=[
            ('#192543','#162559','#224d9a','#4e93bf'),
            ('#193932','#136756','#18a686','#63e4ce'),
            ('#57281b','#983612','#e16d26','#ffb56a'),
            ('#64381c','#a26923','#e1a231','#ffd77a')
        ][style]
        for a,b,k in [(-1,.2,.83),(-.4,-.82,.69),(.74,-.49,.76),(.64,.52,.75),(0,0,.99)]:
            u=x+a*r
            v=y+b*r
            for f,c in ((1,edge),(.937,low),(.82,mid)):
                spot(u,v,r*k*f,c,None)
            q=[(u+cos(t)*(1-t/11)*r*k*.83,v+sin(t)*(1-t/11)*r*k*.83) for t in np.arange(.0,10,.093)]
            for offset,c,w in [(0,edge,.096),(-.058,hi,.055)]:
                d.line([point((px,py+offset*r)) for px,py in q],c,round(r*w*2))
    for c in [(469,346,49,3),(596,989,57,1),(63,99,80,1),(904,103,108,0),(594,65,81,2),
              (33,534,87,3),(274,679,106,1),(1114,741,112,2),
              (25,915,104,0),(776,565,83,3),(1100,342,74,1),
              (571,1249,121,0),(824,1119,85,1),(829,904,69,0)]:
        cloud(*c)

    def scales(path,rows=7,belly=True):
        # Lay scales by travelled distance, so a bend does not stretch the pattern.
        q=curve(path)
        lengths=np.r_[0,np.linalg.norm(np.diff(q[:,:2],axis=0),axis=1).cumsum()]
        def sample(s):
            return np.array([np.interp(s,lengths,c) for c in q.T])
        L=lengths[-1]
        for k,col in [(1.04,ink),(1.,'#123f77')]:
            axis=np.gradient(q[:,:2],axis=0)
            edge=np.stack([-axis[:,1],axis[:,0]],axis=1)
            edge*=q[:,2:]*k/np.linalg.norm(edge,axis=1)[:,None]
            l,r=q[:,:2]-edge,q[:,:2]+edge
            for a,b,c,e in zip(l,l[1:],r,r[1:]):
                poly([a,b,e,c],col,None)
        s=0
        j=0
        while s<L:
            x,y,r=sample(s)
            dx,dy=(sample(min(s+3,L))-sample(max(0,s-3)))[:2]
            a,b=dx/np.hypot(dx,dy),dy/np.hypot(dx,dy)
            def at(f,g):
                return x+r*(a*f-b*g),y+r*(b*f+a*g)
            if belly:
                # Striped belly, jade edging and red dorsal spines.
                for v,c in [(-.9,cream if j%2 else '#953f27'),(-.723,'#298779')]:
                    poly([at(-.196,v-.104),at(.116,v-.094),at(.211,v+.145),at(-.115,v+.139)],c)
                poly([at(.21,.782),at(-.136,.919),at(-.44,1.29),at(-.02,1.054),at(.2,1.)],
                     '#b64319',ink,1.2)
            step=(1.56 if belly else 1.92)/rows
            for i in range(rows):
                g=(-.675 if belly else -.925)+step*(i+.5)
                k=.098*(i%2)
                def sh(f,p):
                    return at(k+f,g+p*step)
                poly([sh(.15,.59),sh(-.079,.61),sh(-.166,.4),sh(-.21,0),
                      sh(-.166,-.4),sh(-.079,-.61),sh(.15,-.59)],'#66bad1','#182f57')
                col=('#14459c','#1d60c9','#246dd8','#193985')[int(seed.integers(4))]
                poly([sh(.19,.52),sh(-.068,.52),sh(-.158,.15),sh(-.13,-.27),sh(-.055,-.48),sh(.19,-.43)],col,None)
                poly([sh(-.12,-.33),sh(-.014,-.36),sh(-.076,.18)],'#62c1ea',None)
            s+=max(2.7,r*.207)
            j+=1

    # Tail folds around the smaller cloud. The rear and front paws pass behind
    # different turns of the body. White claws and red streamers echo the eaves.
    def paw(path,heading):
        scales(path,4,False)
        x,y,r=path[-1]
        for i in range(-2,3):
            a=heading+i*.55
            def p(f,g):
                return (x+r*(f*cos(a)-g*sin(a)),y+r*(g*cos(a)+f*sin(a)))
            poly([p(.52,-.21),p(1.45,-.27),p(2.21,.44),p(1.26,.216),p(.68,.23)],
                 '#f8eacf',ink,1.5)
            stroke([p(.6,0),p(1.3,-.08),p(2.,.32)],'#a3ad9e',2)
        spot(x,y,r*.76,'#21549f')
        for k in range(7):
            spot(x+r*.49*cos(k*.9),y+r*.47*sin(k*.9),r*.23,'#3093d0')
        spot(x-3,y-5,r*.33,'#3093d0')
    scales([(1022,1083,6),(973,1010,18),(834,885,28),(728,908,32),
            (785,980,34),(919,966,39),(965,866,47),(880,804,45),(684,783,46)],5)
    for j in range(-3,4):
        flame([(949+j*7,1015-j*6),(988+j*7,1037-j*10),(1039+j*9,1103-j*15)],ink,'#94aea9',cream,12)
    paw([(733,378,41),(842,415,36),(888,500,30),(932,515,35)],1.1)
    paw([(683,596,49),(534,572,37),(565,458,35)],-2.1)
    scales([(538,481,62),(652,553,57),(694,766,47),(807,751,52),(1011,564,58),(1034,446,54),(944,401,59),
            (691,422,63),(574,288,82),(392,127,85),(247,191,90),(235,385,90)])
    paw([(208,321,57),(341,515,42),(429,441,42),(513,474,39)],.22)
    paw([(203,209,45),(94,294,37),(183,470,30),(121,514,33)],2.14)
    scales([(221,343,89),(235,385,90),(301,517,87),(517,555,82),(624,470,83),(638,248,85),
            (745,198,79),(793,301,81),(696,482,84),(474,627,79),(359,704,73),(394,841,69)])
    for q in [[(350,568),(283,507),(273,462),(72,276)],[(497,621),(549,553),(598,550),(763,454)],
              [(805,738),(727,759),(684,739),(603,691)],[(723,302),(663,295),(647,239),(615,53)]]:
        flame(q,width=22)
        x,y=q[0]
        spot(x,y,18,'#a73818')
        spot(x+1,y+1,12,'#ec823b')

    # Head in profile, with paired golden eyes, antlers, a vermilion pearl and
    # fine tapering streamers. The drawing uses original brush contours.
    for k in range(2):
        x=375+k*99
        q=[(x,852),(x-51,738),(x-129,703),(x-194,532)]
        flame(q,ink,'#ba4f19','#f1ba6e',29)
        flame([q[1],(x+3,663),(x-19,598)],ink,'#e4863d',cream,16)
    for j in range(61):
        a=j/60
        x=314+145*sin(a*pi)
        y=801+a*199
        flame([(x,y),(x+81+23*cos(30*a),y+46),(568-360*a+37*sin(14*a),931+a*180),
                   (555-380*a+48*cos(a*14),967+a*200+58*sin(18*a))],
                  '#19382b','#208474','#91d4a1',13)
    scales([(366,735,59),(373,776,61),(402,844,85),(350,898,104),(241,929,64)],7,False)
    for i in range(11):
        x=344-8*i
        flame([(x,789+5*i),(x+65,737+7*i),(x+125,720+12*i),(x+184,711+9*i)],
              '#472c23','#de563c',cream,11)
    poly([(170,969),(252,899),(403,948),(346,986),(231,1051),(132,1021)],'#b44624',ink,4)
    poly([(173,969),(247,925),(365,948),(221,1006)],'#64221d')
    for j in range(7):
        x=191+21*j
        poly([(x,957-j*3),(x+16,951-j*3),(x+7,982-j*6)],'#f1daae')
        poly([(x+17,1016-j*9),(x+33,1004-j*9),(x+11,988-j*9)],'#e5d6ae')
    for j in range(10):
        sweep=6*j
        stroke([(172,1003),(227,1040+sweep*.2),(383,952+sweep),(489,903+sweep)],
               (cream,'#8b4121','#a65a23')[j%3],4)
    for x,y,r in [(292,852,37),(395,903,42)]:
        for a,c in [(1.12,'#42281b'),(.97,'#d88b23'),(.75,'#f4cb5c')]:
            spot(x,y,r*a,c,None)
        spot(x-r*.34,y-r*.05,r*.27,ink)
        spot(x-r*.39,y-r*.10,r*.109,'#fff6c8',None)
        for i in range(4):
            flame([(x-r,y-r*.27),(x,y-r*1.25),(x+75,y-46-i*15),(x+123,y-115+i*7)],
                  ink,'#3f9985','#8ec49d',13)
        for k in range(9):
            a=.17+k*.28
            stroke([(x+.78*r*cos(a),y+.78*r*sin(a)), (x+.97*r*cos(a),y+.97*r*sin(a))],'#80231d',2)
    for i in range(7):
        flame([(326+i*3,917),(418,939+3*i),(461+i*16,922+8*i),(498+i*14,843+9*i)],
              ink,'#e3f0cb','#cee79d',9)
    for x,y in [(210,918),(253,902)]:
        spot(x,y,44,cinnabar)
        spot(x+3,y-2,39,'#f48642')
        stroke([(x+7,y-28),(x+24,y-7),(x+17,y+11),(x-8,y+19),(x+1,y+3)],'#92371f',9)
        stroke([(x-23,y-5),(x-20,y-22),(x-2,y-23)],'#f9c965',8)
    for j in range(2):
        flame([(201,909),(122,881+j*106),(136,753+j*266),(216,675+j*445)],ink,'#d57241',cream,12)
    for i in range(7):
        x=110+19*i
        flame([(154,1006),(x,1015+i*9),(x-82,1082+i*7)],ink,'#e6471a','#fcc55f',14)
    spot(137,1023,42,cinnabar)
    spot(139,1019,36,'#ff932b',None)
    spot(131,1008,12,'#ffe59c',None)

    # Age the pigments with grain along the planks, worn board edges and dry brush.
    n=1408
    def field(nx,ny):
        a=seed.standard_normal((ny,nx)).astype('f')
        return np.asarray(Image.fromarray(a).resize((n,n),3))
    img=np.asarray(art.resize((n,n),1),float)
    # The slight meander of a painted line across weathered wood.
    y,x=np.indices((n,n))
    img=img[np.clip(y+(field(143,131)*1.6).astype(int),0,n-1),
            np.clip(x+(field(127,106)*1.45).astype(int),0,n-1)]
    a=field(12,13)*.072+field(42,66)*.067+field(15,n)*.052+field(n,n)*.081
    flecks=np.clip(field(318,337)*.58+field(n,n)*.55-1.08,0,.81)
    painted=img*(1+a[:,:,None])+flecks[:,:,None]*[106,80,43]
    result=Image.fromarray(np.clip(painted,0,255).astype('uint8'))
    result.resize((1280,1280),1).save(filename,quality=89,subsampling=1,optimize=True)

# Use system Python for Pillow, then pack the original JPEG into the .blend.
import tempfile,inspect,subprocess
with tempfile.TemporaryDirectory() as tmp:
    path=os.path.join(tmp,'Cheongnyong.jpg')
    subprocess.run(['python3','-',path],text=True,check=True,
                   input=inspect.getsource(blue_dragon)+'\nimport sys\nblue_dragon(sys.argv[1])')
    mural=bpy.data.images.load(path)
    mural.pack()
material('Cheongnyong','ffffff',mural)
palette[:]=materials
# Image left faces south from the east-dragon camera. The stone vault clips
# the ceiling beyond 1.18 m from its axis. Each board has a narrow dark joint.
box('wood',0,0,3.967,2.55,2.57,.032)
for i in range(13):
    y0=-1.28+2.56*i/13
    y1=y0+2.56/13-.004
    h=3.949+.0025*cos(i*2.4)
    face('Cheongnyong',[(1.183,y0,h),(-1.183,y0,h),(-1.183,y1,h),(1.183,y1,h)],
         0,9*i/13,(9,9/13))

box('gold',0,-4.73,7.61,3.48,.19,.98)
box('black',0,-4.79,7.65,3.38,.16,.9)
font=bpy.data.curves.new('East tablet','FONT')
font.body='門 龍 蒼'
font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
font.align_x='CENTER'
font.size=1.02
font.extrude=.012
obj=bpy.data.objects.new('Changnyong inscription',font)
bpy.context.collection.objects.link(obj)
obj.location=(0,-4.89,7.845)
obj.rotation_euler=(pi/2,0,0)
obj.data.materials.append(materials['ivory'])
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.convert(target='MESH')
obj.select_set(False)

mesh=bpy.data.meshes.new('Changnyongmun')
mesh.from_pydata(verts,[],faces)
for mat in materials.values():
    mesh.materials.append(mat)
mesh.polygons.foreach_set('material_index',ids)
mesh.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
obj=bpy.data.objects.new('Changnyongmun',mesh)
bpy.context.collection.objects.link(obj)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('tools/Changnyong.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/changnyong.glb'),export_image_format='JPEG',export_jpeg_quality=87)
