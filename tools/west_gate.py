"""Rebuild WestGate.blend and west-gate.glb in Blender 4.3.2.
    blender -b -t 4 --python-exit-code 1 -P tools/west_gate.py
The system python3 generates all textures from scratch. No source photographs used as maps.
"""
from math import sin,cos,pi,atan2,hypot,sqrt
import sys,random,subprocess,tempfile
from pathlib import Path

root=Path(__file__).resolve().parents[1]
seed=random.Random(403)
def paint(directory):
    from PIL import Image,ImageDraw,ImageFont
    import numpy as np
    rng=np.random.default_rng(1796)
    def save(img,f):
        img.save(directory/(f+'.jpg'),quality=87,subsampling=0)
    def field(w,h,n,m=None):
        return np.asarray(Image.fromarray(rng.standard_normal((m or n,n)).astype('f')).resize((w,h),3))
    def patina(img,name,amount=1):
        w,h=img.size
        a=field(w,h,12)*5+field(w,h,43)*3+field(w,h,w,h)*6
        save(Image.fromarray(np.clip(np.asarray(img)+amount*a[:,:,None],0,255).astype('uint8')),name)
    # Granite with mineral grains, seams, mossy damp patches and mismatched repairs.
    n=1024
    def noise(k):return field(n,n,k)
    stone=noise(24)*9+noise(8)*12+noise(120)*7+noise(620)*12+noise(n)*17
    dark=np.maximum(0,noise(13)+noise(170)*.2-.65)
    stain=noise(6)+noise(41)*.3
    rgb=(np.array([190.,174.,149.])+stone[:,:,None]-
         dark[:,:,None]*[39,39,32]+stain[:,:,None]*[6,2,-4])
    save(Image.fromarray(np.clip(rgb,0,255).astype('uint8')),'granite')
    # 16 courses per 6.4 x 1.76 m repeat, rolled lime joints.
    for name,base in [('brick',(111,104,96)),('clay',(152,119,93))]:
        img=Image.new('RGB',(1536,640),(167,154,133))
        d=ImageDraw.Draw(img)
        for j in range(16):
            for i in range(-1,16):
                x,y=96*i+48*(j%2),40*j
                d.rounded_rectangle((x,y+1,x+95,y+37),3,(66,58,53))
                v=seed.gauss(0,13)
                d.rounded_rectangle((x+2,y+4,x+94,y+36),2,tuple(int(c+v) for c in base))
                d.line((x+3,y+36,x+93,y+36),(150,137,121))
        patina(img,name,1.6)
    w,h=768,384
    grain=field(w,h,5,80)*9+field(w,h,24,h)*14+field(w,h,2,14)*14+field(w,h,w,h)*9
    save(Image.fromarray(np.clip(212+grain,0,255).astype('uint8')).convert('RGB'),'grain')
    img=Image.new('RGB',(1024,352),'#dec78f')
    d=ImageDraw.Draw(img)
    for inset,line,c in [(1,20,'#39312b'),(22,5,'#744832'),(35,3,'#8a5530')]:
        d.rectangle((inset,inset,1023-inset,351-inset),outline=c,width=line)
    f=ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc',258,index=1)
    for j,letter in enumerate('門西華'):
        d.text((210+302*j,149),letter,'#231c17',font=f,anchor='mm')
    patina(img,'plaque')
    # One original dragon with five-colour clouds on green boards, looking out.
    img=Image.new('RGB',(1408,1408),'#1a9474')
    d=ImageDraw.Draw(img)
    for i in range(14):
        d.line((i*101,0,i*101,1408),'#154e44',4)
        d.line((i*101+4,0,i*101+4,1408),'#4baa87',2)
    def dot(x,y,r,color):
        d.ellipse((x-r,y-r,x+r,y+r),fill=color)
    def cloud(x,y,s,c1,c2):
        for u,v in ((1,0),(-1,.1),(.6,-.9),(-.6,-.75),(0,.3)):
            a,b=x+u*s,y+v*s
            dot(a,b,s,c1)
            d.line([(a+cos(t*.15)*(1-t/90)*s,b+sin(t*.15)*(1-t/90)*s) for t in range(90)],c2,11)
    for x,y,v in [(207,131,90),(1155,304,107),(394,820,92),(935,1109,114)]:
        cloud(x,y,v,'#b63116','#ffb86c')
    for x,y in [(88,473),(1300,980),(586,1395)]:
        cloud(x,y,119,'#132654','#5292b7')
    for x,y in [(1000,50),(60,1244)]: cloud(x,y,122,'#ad4d18','#f1c633')
    for x,y,dx,dy in [(849,425,368,201),(510,542,-336,46),(407,1050,-253,-139),(767,897,-3,283)]:
        for c,r in [('#152d29',58),('#f3ddac',48),('#126542',39)]:
            d.line([(x,y),(x+dx*.7+41,y+dy*.44),(x+dx,y+dy)],c,r)
        for i in (-1,0,1):
            a,b=x+dx,y+dy
            d.polygon([(a-20,b),(a+20,b),(a+i*70,b+72)],'#f1dfad',outline='#212d2c',width=3)
    # Sweep overlapping scales around a tapering spine along the dragon's body.
    def spine(t):
        a=3.5*pi*t
        q=82*(1-t**3)+10
        u=3.5*pi*350*cos(a)
        return 693+350*sin(a),339+t*957,q,atan2(957,u)
    for offset,color in [(9,'#232723'),(5,'#a13720'),(2,'#f3d396'),(0,'#1a623d')]:
        for i in range(681):
            x,y,q,a=spine(i/680);dot(x,y,q+offset,color)
    t=1
    while t>0:
        x,y,q,a=spine(t)
        ca,sa=cos(a),sin(a)
        def uv(f,g):
            return (x+q*(ca*f-sa*g),y+q*(sa*f+ca*g))
        for row in range(-3,4):
            v=row*.241
            k=.086*(row%2)
            d.polygon([uv(k-.33,v-.11),uv(k+.12,v-.115),uv(k+.23,v),uv(k+.12,v+.115),uv(k-.33,v+.11)],
                     '#ffe9bc',outline='#193627',width=2)
            d.polygon([uv(k-.12,v-.079),uv(k+.091,v-.084),uv(k+.156,v),uv(k+.093,v+.085),uv(k-.12,v+.077)],'#226443')
        d.polygon([uv(-.17,-.986),uv(.048,-1.01),uv(.39,-1.39),uv(.01,-1.27)],
                  '#ecd8bc',outline='#85371d',width=2)
        t-=min(.015,.208*q/(hypot(350*3.5*pi*cos(3.5*pi*t),957)))
    for k in (-1,1):
        d.line([(610,368),(744,228+120*k),(926,260+125*k),(983,172+125*k)],'#f6e6cf',22)
    for i in range(34):
        a=2*pi*i/34
        d.polygon([(669,322),(679+186*cos(a),324+167*sin(a)),(713+239*cos(a),308+206*sin(a))],'#e5dfb4',outline='#33442a',width=2)
    dot(643,337,144,'#254c30')
    dot(628,310,118,'#306f44')
    for j in range(9):
        for k in range(14):
            x=550+j*21;y=204+k*17+7*(j%2)
            if (x-628)**2+(y-310)**2<115**2:
                dot(x,y,11,'#153d29');dot(x-2,y-2,8,'#95ad77')
    def sweep(a,b,c):
        return [tuple(a[j]*(1-t/60)**2+2*b[j]*(t/60)*(1-t/60)+c[j]*(t/60)**2 for j in (0,1)) for t in range(61)]
    mouth=[(399,412),(479,384),(552,351),(532,330),(390,334),(368,305),(403,270),
           (574,307),(679,372),(555,411),(448,467),(399,452)]
    d.polygon(mouth,'#90251b',outline='#ebc475',width=9)
    d.polygon([(385,283),(422,239),(523,287),(628,294),(685,344),(539,314),(424,278)],'#35744a')
    for k in range(6):
        a=408+23*k
        d.polygon([(a,326),(a+20,324),(a+10,346+(k==0)*22)],'#ffefcd')
        d.polygon([(a+10,434-9*k),(a+30,421-9*k),(a+8,406-9*k)],'#ffefcd')
    for k in range(12):
        a=k*7
        d.line(sweep((581,363+a),(658,354+a),(782+33*sin(k),238+a)),('#ebcc83','#fcf2d3','#5c321f')[k%3],5)
        d.line(sweep((498,450-a*.2),(571,409-a*.2),(582+a,556-14*k)),('#ebcc83','#fcf2d3','#5c321f')[k%3],4)
    for x,y,r in [(553,280,37),(416,296,15)]:
        dot(x,y,r+5,'#30231d');dot(x,y,r,'#ffcf86');dot(x-9,y,r*.67,'#0b2321')
        dot(x-13,y-10,r*.19,'#ffffff')
    for k in range(6):
        d.line(sweep((517,276-k*4),(602,246-k*6),(671-12*k,169-k*7)),('#3f331e','#e8dbc1','#a74623')[k%3],6)
    for k in (-1,1):
        d.line([(388-i*1.56,316+k*74*sin(i*.03)) for i in range(173)],'#f7cb73',6)
    dot(244,340,65,'#aa2b14');dot(233,335,52,'#e8591b');dot(218,312,13,'#ffe395')
    patina(img,'dragon',.77)
    # Dancheong painted beam trim and patterned ceiling panels.
    img=Image.new('RGB',(512,128),'#276050')
    d=ImageDraw.Draw(img)
    for j,c in enumerate(('#76391f','#d99445','#f8df93','#89372b','#63948d','#1e3e48')):
        for a in [j*6,122-j*6]:d.rectangle((0,a,512,a+6),fill=c)
    for x in range(0,550,64):
        for j,c in enumerate(('#c78343','#b62c21','#f6e1be','#276358')):
            dot(x,64,26-j*6,c)
    patina(img,'trim')
    img=Image.new('RGB',(544,384),'#959058')
    d=ImageDraw.Draw(img)
    for a,c in enumerate(('#374b3e','#ae7248','#467b68','#6a643c')):
        d.rectangle((8*a,8*a,543-8*a,383-8*a),outline=c,width=8)
    for a in range(44):
        x=seed.uniform(30,510);y=seed.uniform(32,350)
        d.line([(x,y),(x+14,y-14),(x+40,y+13)],'#5d6742',3)
    for x in (136,408):
        for r,c in [(66,'#635d46'),(58,'#ceb680'),(45,'#4e725e'),(24,'#202524')]:
            dot(x,192,r,c)
    patina(img,'towerpanel',2)

if '--atlas' in sys.argv:
    paint(Path(sys.argv[-1]))
    sys.exit(0)

import bpy
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
images={}
with tempfile.TemporaryDirectory() as tmp:
    subprocess.run(['python3',__file__,'--atlas',tmp],check=True)
    for path in sorted(Path(tmp).glob('*.jpg')):
        img=bpy.data.images.load(str(path))
        img.pack()
        images[path.stem]=img

# Local frames. Gate u points to viewer's right when looking east at the plaque.
O=(3518.63,-2839.55)
def world(x,z):return Vector((x-O[0],O[1]-z,0))
def frame(o,a):
    ca,sa=cos(a),sin(a)
    return lambda x,y,h:o+Vector((ca*x-sa*y,sa*x+ca*y,h))
gate=frame(world(*O),-pi/2-.0286)
tower=frame(world(3507.9,-2866.635),.417)
mat={}
def material(name,tex,color=(1,1,1),rough=.79):
    m=bpy.data.materials.new(name);m.use_nodes=True
    m.diffuse_color=(*(min(v,1.) for v in color),1.)
    tree=m.node_tree
    shader=tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=rough
    # Multiplicative tint exported as glTF baseColorFactor.
    t=tree.nodes.new('ShaderNodeTexImage');t.image=images[tex];t.location=(-620,280)
    c=t.outputs['Color']
    if color!=(1,1,1):
        mix=tree.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.location=(-335,280)
        mix.inputs[0].default_value=1
        mix.inputs[2].default_value=(*color,1)
        tree.links.new(c,mix.inputs[1]);c=mix.outputs[0]
    tree.links.new(c,shader.inputs[0])
    mat[name]=m
for name in images:material(name,name)
for i,tint in enumerate(((.94,.90,.85),(.76,.74,.72),(.60,.61,.64),(.85,.80,.71),(1.,1.,1.),(.65,.75,.86))):
    material(str(i),'granite',tint)
for name,tint in {'tile':(.069,.076,.087),'cap':(.16,.16,.15),'carbon':(.019,.017,.016),
        'wood':(.31,.075,.04),'oak':(.25,.128,.07),'sage':(.095,.26,.20),
        'copper':(.38,.27,.13),'chalk':(1.05,.97,.83),'paving':(.44,.29,.19)}.items():
    material(name,'grain',tint,.59 if name in ('tile','cap') else .8)
V=[];F=[];M=[];UV=[]
def rect(x=0,y=0,w=1,h=1):return [(x,y),(x+w,y),(x+w,y+h),(x,y+h)]
def face(m,pts,uv=None):
    if uv is None:uv=rect()[:len(pts)]
    j=len(V)
    V.extend(pts);F.append(tuple(range(j,len(V))));M.append(m);UV.extend(uv)
def flush(name):
    geom=bpy.data.meshes.new(name)
    geom.from_pydata(V,[],F)
    lookup={}
    for key in M:
        if key not in lookup:
            lookup[key]=len(lookup);geom.materials.append(mat[key])
    geom.polygons.foreach_set('material_index',[lookup[key] for key in M])
    geom.uv_layers.new().data.foreach_set('uv',[v for u in UV for v in u])
    geom.update()
    ob=bpy.data.objects.new(name,geom)
    scene.collection.objects.link(ob)
    print(name,len(V),'verts',len(lookup),'draws')
    V.clear();F.clear();M.clear();UV.clear()
def link(m,a,b):
    for i in range(len(a)):
        j=(i+1)%len(a)
        face(m,[a[i],a[j],b[j],b[i]])
def prism(m,a,b):
    link(m,a,b);face(m,a[::-1]);face(m,b)
def box(t,m,x,y,h,w,d,r):
    a=rect(x-w/2,y-d/2,w,d)
    prism(m,*[[t(u,v,h+z*r/2) for u,v in a] for z in (-1,1)])
def beam(m,a,b,r,s=None,n=4,tip=None):
    z=(b-a).normalized()
    u=z.cross(Vector((0,0,1)))
    if u.length<.01:u=Vector((1,0,0))
    u.normalize();v=z.cross(u)
    if s is None:s=r
    if n==4:d=[u*x*r+v*y*s for x,y in ((-1,-1),(1,-1),(1,1),(-1,1))]
    else:d=[u*cos(2*pi*i/n)*r+v*sin(2*pi*i/n)*s for i in range(n)]
    f=[a+p for p in d];g=[b+p for p in d];link(m,f,g)
    if n==4:face(m,f[::-1]);face(tip or m,g)
    else:
        for i in range(1,n-1):
            face(m,[f[0],f[i+1],f[i]]);face(tip or m,[g[0],g[i],g[i+1]])
def stone(bright=False):return seed.choice('044001' if bright else '00001111223445')

# A surface takes distance along the wall, height, and outward displacement.
def plane(t,x0,y0,dx,dy):
    return lambda s,h,d=0:t(x0+s*dx+d*dy,y0+s*dy-d*dx,h)
def run(points,smooth=False):
    if smooth:
        res=[]
        p=[2*points[0]-points[1],*points,2*points[-1]-points[-2]]
        for a,b,c,d in zip(p,p[1:],p[2:],p[3:]):
            for t in (0,.25,.5,.75):
                res.append(b+((c-a)*t+(2*a-5*b+4*c-d)*t**2+(3*b-a-3*c+d)*t**3)/2)
        points=res+[points[-1]]
    normals=[]
    lengths=[0.]
    for a,b in zip(points,points[1:]):
        v=b-a
        lengths.append(lengths[-1]+v.length)
        normals.append(Vector((v.y,-v.x,0)).normalized())
    normal=[normals[0],*[(a+b).normalized() for a,b in zip(normals,normals[1:])],normals[-1]]
    def at(s,h,d=0):
        i=0
        while i<len(points)-2 and s>lengths[i+1]:i+=1
        t=(s-lengths[i])/(lengths[i+1]-lengths[i])
        return points[i].lerp(points[i+1],t)+Vector((0,0,h))+normal[i].lerp(normal[i+1],t)*d
    return at,lengths[-1]
def panel(f,m,l,r,bot,top,d=0,uv=None):
    if uv is None:
        uv=rect(l/6.4,bot/1.76,(r-l)/6.4,(top-bot)/1.76) if m in ('brick','clay') else rect()
    face(m,[f(l,bot,d),f(r,bot,d),f(r,top,d),f(l,top,d)],uv)
def masonry(f,l,r,bot,top,n,spacing=.81,bright=False,trim=None):
    """Individual chamfered masonry with irregular joints and varied granite UV islands."""
    for row in range(n):
        z=bot+(top-bot)*row/n
        h=(top-bot)/n
        start,end=trim(z,z+h) if trim else (l,r)
        s=start
        while s<end-.001:
            e=s+seed.uniform(.66,1.39)*spacing
            if e>end-spacing*.43:e=end
            if s==start and row%2 and e<end:e-=spacing*.29
            m=stone(bright)
            width=e-s
            bevel=min(seed.uniform(.009,.024),width*.17)
            depth=seed.uniform(.01,.034)
            a=[f(x,y,-.014) for x,y in rect(s,z,width,h)]
            b=[f(x,y,depth) for x,y in rect(s+bevel,z+bevel,width-2*bevel,h-2*bevel)]
            u=seed.random();v=seed.random()
            uv=rect(u,v,width*.27,h*.27)
            for i in range(4):
                j=(i+1)%4
                face(m,[a[i],a[j],b[j],b[i]],[uv[i],uv[j],(uv[j][0]+.004,uv[j][1]+.004),(uv[i][0]+.004,uv[i][1]+.004)])
            face(m,b,uv)
            s=e
def strip(f,m,l,r,z1,z2,d1,d2,step=.76):
    n=max(1,round((r-l)/step))
    for i in range(n):
        a=l+(r-l)*i/n;b=l+(r-l)*(i+1)/n
        face(m,[f(a,z1,d1),f(b,z1,d1),f(b,z2,d2),f(a,z2,d2)],rect(a/6.4,z1/1.76,(b-a)/6.4,(z2-z1)/1.76 if z1!=z2 else .3))
def pierced(f,width,z0,z1,d,holes,material='brick',back=True):
    # Cut-outs are actual returns in the masonry. Sort by course first.
    levels=sorted({z0,z1,*[h for _,_,a,b in holes for h in (a,b)]})
    for bot,top in zip(levels,levels[1:]):
        left=0
        for x,w,a,b in sorted(holes)+[(width,0,z0,z1)]:
            if top>b+.001 or bot<a-.001:continue
            l=x-w/2;r=x+w/2
            if l>left:
                strip(f,material,left,l,bot,top,0,0)
                if back:strip(f,material,left,l,top,bot,-d,-d)
            left=r
    for x,w,a,b in holes:
        l=x-w/2;r=x+w/2
        for k in [l,r]:
            face('cap',[f(k,a),f(k,b),f(k,b,-d),f(k,a,-d)])
        strip(f,'cap',l,r,a,a,0,-d);strip(f,'cap',l,r,b,b,-d,0)
        if not back:panel(f,'carbon',l,r,a,b,-d)
def parapet(f,width,base,high=1.2,depth=.53,slots=True):
    n=max(1,round(width/1.38))
    holes=[]
    if slots:
        for i in range(n):
            a=(i+.5)*width/n
            if i%3==1:holes.append((a,.18,base+high*.35,base+high*.77))
            else:holes.append((a,.17,base+high*.58,base+high*.76))
    top=base+high
    pierced(f,width,base,top-.12,depth,holes)
    strip(f,'chalk',0,width,top-.12,top-.035,.025,-depth*.17)
    strip(f,'cap',0,width,top-.035,top-.035,-depth*.17,-depth*.83)
    strip(f,'chalk',0,width,top-.035,top-.12,-depth*.83,-depth-.025)
    for x in [0,width]:
        face('brick',[f(x,base),f(x,top-.12),f(x,top-.12,-depth),f(x,base,-depth)],rect(0,0,.11,.56))

def arch():
    # Flanking stonework, two arch rings and the wider room just behind each intrados.
    rad=2.05;spring=2.39;outer=2.52
    def arc(t,r=rad):return (r*cos(t),spring+r*sin(t))
    for side in (-1,1):
        f=plane(gate,0,side*4.45,-side,0)
        for sign in (-1,1):
            def cut(z,h):
                inner=outer-.13 if z<spring else sqrt(max(0,(outer-.12)**2-(z-spring)**2))
                return (inner,7.25) if sign>0 else (-7.25,-inner)
            masonry(f,0,7.25,-.09,5.7,12,.87,False,cut)
            # Fill spandrels behind wedge stones without a horizontal ledge.
            for j in range(10):
                a=arc(pi*j/20);b=arc(pi*(j+1)/20)
                pts=[(sign*a[0],a[1]),(sign*a[0],5.67),(sign*b[0],5.67),(sign*b[0],b[1])]
                face('0',[f(x,z,-.045) for x,z in pts],[(x*.25,z*.25) for x,z in pts])
            g=lambda x,h,d:f(sign*x,h,d+.076)
            masonry(g,rad,outer,-.09,spring,5,.9,True)
            for k in range(5):
                z=-.09+.496*k
                face(stone(True),[f(sign*rad,z,.085),f(sign*rad,z+.496,.085),f(sign*rad,z+.496,-1.41),f(sign*rad,z,-1.41)],rect(.12,z*.21,.4,.107))
            # Red strip and square projecting water spout above either side.
            box(gate,'0',sign*2.61,side*4.61,5.34,.36,.64,.33)
            box(gate,'cap',sign*2.61,side*4.79,5.508,.19,.32,.013)
        for j in range(19):
            a=j*pi/19;b=(j+1)*pi/19
            off=.105 if j==9 else seed.uniform(.055,.084)
            r=outer+(.09 if j==9 else 0)
            shape=[arc(a),arc(a,r),arc(b,r),arc(b)]
            base=[f(x,h,-.053) for x,h in shape]
            edge=[f(x,h,off-.026) for x,h in shape]
            tiles=[arc(a+.004,rad+.01),arc(a+.004,r-.01),arc(b-.004,r-.01),arc(b-.004,rad+.01)]
            front=[f(x,h,off) for x,h in tiles]
            color=stone(True)
            link(color,base,edge);link(color,edge,front)
            face(color,front,rect(.19,.25+j*.012,.164,.093))
            x,y=arc(a);u,v=arc(b)
            face(color,[f(x,y,off-.02),f(u,v,off-.02),f(u,v,-1.41),f(x,y,-1.41)],rect(j*.08,.26,.084,.4))
            face('0',[f(x,y,-1.41),f(u,v,-1.41),f(u,v,-1.41)+Vector((0,0,4.67-v)),f(x,y,-1.41)+Vector((0,0,4.67-y))])
    # Passage walls, plank ceiling and the folded leaves on either side.
    masonry(plane(gate,-2.12,0,0,1),-3.06,3.06,-.08,4.61,10,.92,True)
    masonry(plane(gate,2.12,0,0,-1),-3.06,3.06,-.08,4.61,10,.92,True)
    face('dragon',[gate(x,y,4.53) for x,y in [(-2.15,3.06),(2.15,3.06),(2.15,-2.64),(-2.15,-2.64)]])
    box(gate,'sage',0,-2.88,4.57,4.25,.51,.103)
    box(gate,'wood',0,-2.71,4.34,4.25,.29,.4)
    for side in (-1,1):
        x=side*1.976
        box(gate,'wood',x,-2.71,2.21,.27,.3,4.5)
        for k in range(12):
            y=-2.55+k*.162
            box(gate,'wood',x,y,2.1,.119,.157,4.05)
        for z in (.54,1.89,3.37):
            box(gate,'oak',side*1.89,-1.66,z,.107,1.94,.131)
            for k in range(6):
                y=-2.47+k*.32
                beam('carbon',gate(side*1.84,y,z),gate(side*1.8,y,z),.039,n=6)
        for y in (1.78,3.93):
            box(gate,'wood',side*1.81,y,.427,.41,1.49,.104)
            for j in (-.61,.61):box(gate,'wood',side*1.81,y+j,.21,.395,.084,.41)
    box(gate,'2',0,0,5.205,14.47,8.89,.98)
    for sign in (-1,1):
        box(gate,'1',sign*4.70,0,2.36,5.05,8.81,4.75)
    for j in range(17):
        x=(j-8)*.852
        box(gate,stone(True),x,0,5.711,.848,8.9,.06)
    flush('Hwaseomun • stone arch and painted dragon')

def stair(sign):
    # South stair turns east at a lower four-step landing.
    n=17 if sign==1 else 15
    h0=.94 if sign==1 else 1.97
    dep=.314 if sign==1 else .294
    width=3.19 if sign==1 else 3.62
    x0=7.25
    for i in range(n):
        u=sign*(x0+dep*(i+.5))
        h=5.7-(5.7-h0)*i/n
        box(gate,stone(True),u,1.2+width/2,(h-.1)/2,dep,width,h+.1)
        box(gate,'4',u,1.2+width/2,h+.008,dep+.025,width,.046)
    L=x0+n*dep
    y1=1.2+width
    if sign==1:
        box(gate,'0',L+.71,2.28,h0/2,1.44,2.17,h0)
        for i in range(4):
            h=h0*(1-i/4)
            box(gate,stone(True),L+.71,3.35+.308*(i+.5),h/2,1.44,.308,h)
        beam('4',gate(L+1.38,3.31,h0+.24),gate(L+1.38,4.59,.32),.16,.12)
    else:
        # Retaining wall and terrace at the north flight.
        box(gate,'0',-L-1.28,2.94,.968,2.61,3.9,1.98)
        masonry(plane(gate,0,4.9,-1,0),L,L+2.56,-.12,h0,5,.78)
    end=L+.12
    a=gate(sign*(x0-.12),y1-.077,6.14)
    b=gate(sign*end,y1-.077,h0+.4)
    beam('4',a,b,.152,.14)
    beam('1',a-Vector((0,0,.21)),b-Vector((0,0,.21)),.135,.16)
    box(gate,'0',sign*end,y1-.077,(h0+.46)/2,.46,.41,h0+.46)
    f=plane(gate,0,y1+.035,-1,0)
    def trim(z,z2):
        edge=min(end,x0+dep*n*(6.09-z2)/(5.7-h0))
        return (-edge,-x0) if sign>0 else (x0,edge)
    masonry(f,x0,end,-.15,5.96,13,.68,False,trim)
    # Small covered entrance in the side parapet.
    for v in (2,3.38):
        box(gate,'wood',sign*7.12,v,6.58,.22,.21,1.83)
    for v in (0,3.87):
        lo=-4.45 if v==0 else 3.47
        hi=1.93 if v==0 else 4.45
        f=plane(gate,sign*7.19,lo,0,1)
        if sign<0:f=plane(gate,sign*7.19,hi,0,-1)
        parapet(f,hi-lo,5.74,1.18,.38,False)
    for j in range(12):
        v=1.5+j*.215
        beam('sage',gate(sign*6.7,v,7.31),gate(sign*7.72,v,7.27),.079,n=6,tip='chalk')
        beam('tile',gate(sign*6.7,v,7.53),gate(sign*7.77,v,7.45),.113,.102,n=6,tip='cap')
    box(gate,'trim',sign*7.17,2.67,7.206,.42,2.32,.24)

def curtain(outer,inner):
    f,len1=run([world(*p) for p in outer],True)
    g,len2=run([world(*p) for p in inner],True)
    masonry(f,0,len1,-.19,5.69,13,.87)
    masonry(g,0,len2,-.19,5.69,13,.95)
    for k in range(24):
        a,b=k/24,(k+1)/24
        face('paving',[f(a*len1,5.7),f(b*len1,5.7),g(b*len2,5.7),g(a*len2,5.7)])
    for t in [0,1]:
        q=f(t*len1,0);r=g(t*len2,0)
        p,d=run([q,r])
        if d>.1:masonry(p,0,d,-.16,5.68,13,.91)
    strip(f,'0',0,len1,5.58,5.75,.057,.057)
    parapet(f,len1,5.7)
def walls():
    # Outside wall follows OSM 477619509. Return points describe the walk above.
    curtain([(3508.79,-2863.23),(3511.31,-2858.67),(3512.24,-2856.91),
             (3513.25,-2854.58),(3513.84,-2853.04),(3514.53,-2849.54),(3514.39,-2846.92)],
            [(3512.42,-2864.85),(3515.87,-2858.34),(3517.08,-2854.95),(3517.85,-2850.41),(3518.16,-2846.8)])
    curtain([(3522.94,-2868.98),(3512.42,-2864.85)],
            [(3524.44,-2865.15),(3513.99,-2861.02)])
    # Retained shoulder beside the north staircase.
    p=[(3518.13,-2846.79),(3517.83,-2850.4),(3517.03,-2854.93),
       (3519.93,-2853.66),(3519.98,-2846.77)]
    top=[5.69,5.69,5.69,1.96,5.69]
    ends=[world(*q) for q in p]
    peaks=[q+Vector((0,0,h)) for q,h in zip(ends,top)]
    for j in range(5):
        face('1',[ends[j-1],ends[j],peaks[j],peaks[j-1]])
    for j in [1,2,3]:face('paving',[peaks[0],peaks[j],peaks[j+1]])
    # Sloping masonry shoulder takes the end of the walk to the tower threshold.
    cap=[world(*q) for q in [(3508.76,-2863.23),(3512.44,-2864.89),(3514.1,-2861.03),(3515.88,-2858.36)]]
    high=[q+Vector((0,0,5.68)) for q in cap]
    face('paving',high)
    # Shade thresholds on the blocked stair flanks, retaining the main south road.
    for s in [-1,1]:
        f=plane(gate,7.21*s,0,0,s)
        masonry(f,-4.45,4.45,-.14,5.69,12,.88)
        stair(s)
        g=plane(gate,-7.2*s,-4.39*s,s,0)
        parapet(g,14.4,5.74,1.23,.42,s==1)
    flush('Ramparts • north connection and flanking stairs')

def ongseong():
    outside=[(3514.53,-2849.54),(3511.65,-2849.7),(3506.83,-2849.26),(3502.9,-2847.25),
             (3500.18,-2844.32),(3498.82,-2840.93),(3498.66,-2838.04),(3499.34,-2835.23),
             (3501.14,-2832.32),(3503.45,-2830.29),(3504.88,-2830.26)]
    inside=[(3514.39,-2846.92),(3511.53,-2847.08),(3507.54,-2846.71),(3505.03,-2845.41),
            (3502.83,-2843.46),(3501.65,-2840.8),(3501.41,-2838.41),(3501.65,-2836.52),
            (3502.51,-2834.78),(3503.97,-2833.05),(3505.03,-2832.9)]
    f,w=run([world(*p) for p in outside],True)
    g,v=run([world(*p) for p in inside[::-1]],True)
    # At the outside the masonry slopes in gently up to the parapet ledge.
    batter=lambda s,h,d=0:f(s,h,d+.20-.20*h/3.47)
    holes=[(w*.345,.16,.41,3.14),(w*.676,.159,.41,3.14)]
    pierced(batter,w,.19,3.53,.31,holes,'brick',False)
    masonry(batter,0,w,-.23,.23,1,.69)
    strip(f,'cap',0,w,3.46,3.57,.061,.061)
    parapet(f,w,3.52,1.34,.47)
    # Granite inner face and lower coping facing into the C.
    masonry(g,0,v,-.18,3.53,8,.87,True)
    parapet(g,v,3.52,.91,.39,False)
    for j in range(69):
        a=j/69;b=(j+1)/69
        face('paving',[f(w*a,3.52),f(w*b,3.52),g(v*(1-b),3.52),g(v*(1-a),3.52)],rect(0,0,.29,.86))
    end,l=run([world(*outside[-1]),world(*inside[-1])])
    strip(end,'brick',0,l,.12,3.52,0,0)
    masonry(end,0,l,-.15,.18,1)
    parapet(end,l,3.52,1.15,.44,False)
    # At the top the short flight reaches the northern walk.
    for j in range(12):
        a=j*.27;b=a+.27;z=5.7-.181*j
        p=f(a,z,-.44);q=f(b,z,-.44);r=g(v-b,z,-.37);s=g(v-a,z,-.37)
        face('1',[p,q,r,s]);face('2',[q,q-Vector((0,0,.19)),r-Vector((0,0,.19)),r])
        for u,k in [(p,q),(s,r)]:
            face('brick',[u,k,Vector((k.x,k.y,3.5)),Vector((u.x,u.y,3.5))],rect(a/6,0,.046,(z-3.5)/1.76))
    flush('Ongseong • curved brick curtain')

def watchtower():
    # The stone platform leans inward, brick levels taper further toward the gallery.
    for i,(ux,uy,vx,vy) in enumerate([(1,0,0,-1),(0,1,1,0),(-1,0,0,1),(0,-1,-1,0)]):
        def surface(s,h,d=0):
            k=1-.091*min(1,h/5.7)-.097*max(0,(h-5.7)/5.02)
            a=(s-3.4)*k;b=3.4*k+d
            return tower(ux*a+vx*b,uy*a+vy*b,h)
        masonry(surface,0,6.8,-.12,5.7,13,.72)
        if i in (2,3,0):
            for x in [2.16,4.64]:
                # Vertical drops in the stone apron. Recessed dark throat with projecting jambs.
                panel(surface,'carbon',x-.154,x+.154,2.43,5.23,.065)
                for sign in (-1,1):
                    a=x+sign*.194
                    beam('0',surface(a,2.43,.07),surface(a,5.29,.07),.035,.052)
                panel(surface,'2',x-.31,x+.31,5.21,5.36,.09)
        holes=[(u,.223,6.33,6.57) for u in (2.16,4.64)]
        for u in (1.25,2.64,4.16,5.55):
            for z in (6.85,9.26,10.42):
                holes.append((u,.224,z,z+.201))
        holes.extend([(2.16,.249,8.58,8.85),(4.64,.249,8.58,8.85)])
        pierced(surface,6.8,5.7,10.82,.33,holes,'clay',False)
        for h in (5.67,8.31,10.04,10.81):
            strip(surface,'cap',0,6.8,h,h+.085,.046,.046)
            strip(surface,'clay',0,6.8,h+.085,h+.101,.046,0)
        if i==0:
            # City-facing entrance with an arched brick header and two weathered leaves.
            center=4.83
            panel(surface,'wood',center-.58,center+.58,5.72,6.72,.085)
            panel(surface,'carbon',center-.011,center+.011,5.72,7.32,.098)
            for j in range(13):
                a=j*pi/13;b=(j+1)*pi/13
                def door(t,r,d):return surface(center+r*cos(t),6.72+r*sin(t),d)
                face('wood',[surface(center,6.72,.085),door(a,.58,.085),door(b,.58,.085)])
                face(stone(),[door(a,.58,.091),door(a,.76,.091),door(b,.76,.091),door(b,.58,.091)])
            for j in range(6):
                for z in [5.94,6.49]:
                    p=surface(center+(j-2.5)*.173,z,.094)
                    beam('carbon',p,p+Vector((.014,-.026,0)),.027,n=5)
            beam('copper',surface(center,6.38,.11),surface(center,6.58,.11),.067,.048)
        for j in [0,1]:
            l=.36+j*3.05
            panel(surface,'towerpanel',l,l+2.93,10.85,12.03,-.53,rect())
    box(tower,'oak',0,0,10.85,5.53,5.53,.12)
    for u in [-2.22,0,2.22]:
        for v in [-2.22,0,2.22]:
            if u==v==0:continue
            beam('wood',tower(u,v,10.83),tower(u,v,12.21),.148,n=8)
    flush('Seobuk Gongsimdon • tapered platform and loopholes')

def roof(t,a,b,c,z,rise,up,small=False):
    """Hip & gable, four continuous pitches meeting at diagonals, curled eaves and a short ridge."""
    v=b*.488
    def main(x,y):return z+rise*max(0,1-abs(y)/b)**1.72+up*(abs(x)/a)**3*(.6+.4*(abs(y)/b)**2)
    def end(x,y):
        side=v+(abs(x)-c)*(b-v)/(a-c)
        return main(x,side)-.173*(1-(y/side)**2)
    def ridge(points,w,h):
        prev=None
        for j,p in enumerate(points):
            q=points[min(j+1,len(points)-1)]-points[max(j-1,0)]
            d=Vector((q.y,-q.x,0)).normalized()*w/2
            h1=Vector((0,0,h))
            ring=[p-d,p+d,p+d+h1,p-d+h1]
            if prev:link('chalk',prev,ring)
            else:face('chalk',ring)
            if j==len(points)-1:face('chalk',ring[::-1])
            prev=ring
        for p,q in zip(points,points[1:]):
            beam('cap',p+h1,q+h1,w*.55,.043)
    def ornament(p,theta):
        # Short ridge-end finial with a dark, upturned silhouette.
        d=Vector((cos(theta),sin(theta),0))
        u=Vector((0,0,1))
        beam('tile',p-.19*d+.06*u,p+.09*d+.09*u,.095,n=6)
        beam('tile',p+.05*d+.09*u,p+.16*d+.247*u,.085,n=6)
        beam('cap',p+.13*d+.237*u,p+.237*d+.207*u,.042,n=5)
    # Each facet covers a rectangle followed by a triangle at either end.
    # Raised tile ribs are a continuous 3-sided loft, with individual circular ends.
    for side in (-1,1):
        for endface in [False,True]:
            w=b if endface else a
            r=v if endface else c
            count=round(w*2/(.273 if small else .258))
            def roofpoint(x,l,h=0):
                s=max(0,(abs(x)-r)/(w-r))
                if endface:
                    y=c+(a-c)*(s+(1-s)*l)
                    return t(y*side,x,end(y,x)+h)
                # The cheek begins behind the end gable where the two
                # roof slopes meet. Running over the gable exposes free
                # tile ends in silhouette.
                start=0 if abs(x)<=r else v+(b-v)*s
                y=start+(b-start)*l
                return t(x,y*side,main(x,y)+h)
            for k in range(count):
                left=(2*k/count-1)*w;right=(2*(k+1)/count-1)*w
                for j in range(5):
                    u=j/5;s=(j+1)/5
                    pts=[roofpoint(left,u),roofpoint(right,u),roofpoint(right,s),roofpoint(left,s)]
                    face('tile',pts,rect(left*.33,u,right*.33-left*.33,.2))
                p=roofpoint(left,1);q=roofpoint(right,1)
                delta=Vector((0,0,.144))
                face('cap',[p,q,q-delta,p-delta])
                for u,vv in [(1,.79),(.79,.60),(.6,.4)]:
                    face('sage',[roofpoint(left,u,-.144),roofpoint(right,u,-.144),roofpoint(right,vv,-.144),roofpoint(left,vv,-.144)])
            axis=t(0,1,0)-t(0,0,0) if endface else t(1,0,0)-t(0,0,0)
            down=t(side,0,0)-t(0,0,0) if endface else t(0,side,0)-t(0,0,0)
            upvec=Vector((0,0,1))
            for j in range(count):
                x=(2*(j+.5)/count-1)*w
                prev=None
                for k in range(6):
                    p=roofpoint(x,k/5,.024)
                    ring=[p+axis*d+upvec*h for d,h in [(-.076,-.032),(-.037,.071),(.037,.071),(.076,-.032)]]
                    if prev:
                        for i in range(3):
                            face('tile',[prev[i],prev[i+1],ring[i+1],ring[i]],rect(j*.111,k*.24,.038,.25))
                    prev=ring
                face('tile',ring)
                beam('tile',p-.04*down,p+.052*down,.087,n=7,tip='cap')
                # Two overlapping courses of fan-shaped rafters with painted ends.
                q=roofpoint(x,.99,-.217)
                inner=roofpoint(x*.80,.53,-.494)
                beam('sage',inner,q,.063,.064,tip='chalk')
                if not small:
                    beam('oak',inner-.11*upvec,q-.21*down-.12*upvec,.072,.076,n=6,tip='sage')
            # Fascia edge in shadow.
            for k in range(14):
                p=roofpoint(w*(k/7-1),1,-.117);q=roofpoint(w*((k+1)/7-1),1,-.117)
                beam('oak',p,q,.038,.031)
    pts=[t(c*(i/8-1),0,z+rise+.26*(i/8-1)**4) for i in range(17)]
    ridge(pts,.27,.30)
    for side in (-1,1):
        ornament(pts[0 if side<0 else -1]+Vector((0,0,.33)),pi if side<0 else 0)
        for sign in (-1,1):
            # Triangular gable with pale plaster and red knee braces.
            for j in range(7):
                y1=sign*v*j/7;y2=sign*v*(j+1)/7
                aa,bb=t(c*side,y1,main(c,y1)),t(c*side,y2,main(c,y2))
                face('chalk',[aa,bb,t(c*side,y2,end(c,y2)-.06),t(c*side,y1,end(c,y1)-.06)])
                beam('wood',aa,bb,.081,.108)
            pts=[]
            for i in range(7):
                y=v*sign*i/6
                pts.append(t(side*c,y,main(c,y)+.04))
            ridge(pts,.16,.16)
            pts=[]
            for i in range(9):
                u=i/8
                x=c+(a-c)*u;y=v+(b-v)*u
                pts.append(t(side*x,sign*y,main(x,y)))
            ridge(pts,.197,.232)
            ornament(pts[-1]+Vector((0,0,.256)),atan2(sign,side))
            ornament(pts[0]+Vector((0,0,.217)),atan2(sign,side))
            # Diagonal corner carrying beam and corner rafters.
            beam('sage',pts[0]-Vector((0,0,.26)),pts[-1]-Vector((0,0,.19)),.116,.138,tip='trim')

def pavilion():
    # Three bays along the long elevation, two along the short one.
    for x in (-5.56,-2.16,2.16,5.56):
        for y in (-2.34,0,2.34):
            if abs(x)<4 and y==0:continue
            beam('1',gate(x,y,5.73),gate(x,y,5.96),.286,n=8)
            beam('wood',gate(x,y,5.92),gate(x,y,7.84),.199,n=10)
            for z,r,m in [(6.01,.21,'oak'),(7.29,.21,'sage'),(7.42,.22,'trim'),(7.54,.248,'wood')]:
                beam(m,gate(x,y,z),gate(x,y,z+.103),r,n=8)
            for k in range(3):
                box(gate,('sage','trim','sage')[k],x,y,7.674+k*.168,.61+k*.214,.61+k*.218,.159)
            for i in (-1,1):
                if y!=0 and i*y>0:
                    for j in range(2):
                        p=gate(x,y+i*.24,7.61+.19*j);q=gate(x,y+i*(.82+.23*j),7.86+.19*j)
                        beam('sage',p,q,.127,.077,tip='trim')
    for sign in [-1,1]:
        for h,size,m in [(7.49,.223,'wood'),(7.695,.18,'trim'),(8.09,.259,'sage'),(8.315,.18,'trim')]:
            box(gate,m,0,sign*2.34,h,11.78,.25,size)
            box(gate,m,sign*5.56,0,h,.25,5.11,size)
        for k in range(-10,11):
            x=k*.506
            box(gate,'sage',x,sign*2.34,7.866,.247,.239,.24)
            box(gate,'wood',x,sign*2.34,7.966,.345,.288,.076)
        for k in range(-9,10):
            x=k*.572
            beam('sage',gate(x,0,9.97),gate(x,sign*2.72,8.294),.071,n=6)
        beam('sage',gate(-5.9,sign*2.99,8.16),gate(5.9,sign*2.99,8.16),.114,n=8)
    for x in (-5.56,-2.16,2.16,5.56):
        beam('oak',gate(x,-2.77,8.22),gate(x,2.77,8.22),.14,.22)
        beam('sage',gate(x,0,8.32),gate(x,0,9.89),.115,n=8)
    box(gate,'oak',0,-2.81,7.58,2.347,.178,.837)
    panel(plane(gate,0,-2.91,1,0),'plaque',-1.118,1.118,7.209,7.953)
    roof(gate,8.45,4.91,4.27,8.69,2.24,.728)
    flush('Hwaseomun • paljak eaves and plaque')
    for side in [-1,1]:
        for h,m in [(11.92,'trim'),(12.117,'sage')]:
            box(tower,m,0,side*2.262,h,5.19,.264,.185)
            box(tower,m,side*2.262,0,h,.264,5.19,.185)
        for k in range(-3,4):
            x=k*.661
            box(tower,'sage',x,side*2.38,12.167,.182,.71,.245)
            box(tower,'sage',side*2.38,x,12.167,.71,.182,.245)
    roof(tower,4.03,3.98,1.309,12.43,1.588,.366,True)
    flush('Seobuk Gongsimdon • tiled gallery')

def flags():
    material('indigo','grain',(.026,.075,.28))
    for side in (-1,1):
        for j in range(3):
            # Six white field flags on either flank of the west gate.
            p=gate(side*(8.53+j*1.95),-2.69,5.7)
            if side<0:p-=Vector((.07*j*j,0,0))
            beam('wood',p,p+Vector((0,0,4.22)),.034,n=6)
            beam('copper',p+Vector((0,0,4.05)),p+Vector((0,0,4.36)),.051,n=6)
            def fold(t,u):
                return p+Vector((.76*t+.23*sin(t*6+j+u*.54),-1.14*t+.129*sin(t*6+u*2),4.08-u*1.41-.22*t+.083*sin(t*7+j+u)))
            for k in range(10):
                a=k/10;b=(k+1)/10
                for l,r in [(0,.12),(.12,.48),(.48,.9),(.9,1)]:
                    face('indigo' if l==0 or l==.9 or k==9 else 'chalk',[fold(a,l),fold(b,l),fold(b,r),fold(a,r)])
                for v in (0,1):
                    face('indigo',[fold(a,v),fold(b,v),fold(b,v+.063*(2*v-1))])
    flush('White pennants')

arch()
walls()
ongseong()
watchtower()
pavilion()
flags()
bpy.ops.export_scene.gltf(filepath=str(root/'public/west-gate.glb'),export_image_format='AUTO')
sys.path.insert(0,str(root/'tools'))
sys.dont_write_bytecode=True
from glb_materials import preserve_tints
preserve_tints(root/'public/west-gate.glb',mat)
# The streaming city supplies the adjacent wall. Complete the display cut in Blender.
curtain([(3513.97,-2832.43),(3513.82,-2826.86),(3513.04,-2822.87)],
        [(3518.16,-2832.30),(3518.09,-2826.6),(3517.09,-2822.15)])
flush('Approach • adjoining city wall for Blender only')

# Standalone, packed daylight study. Ground and cameras stay out of the WebGL file.
scene.unit_settings.system='METRIC'
scene.render.engine='CYCLES'
scene.cycles.samples=44;scene.cycles.use_denoising=False
scene.render.resolution_percentage=100
scene.render.resolution_x=1792;scene.render.resolution_y=1024
scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.32
scene.world=bpy.data.worlds.new('Late afternoon')
scene.world.use_nodes=True
tree=scene.world.node_tree;bg=tree.nodes.get('Background')
sky=tree.nodes.new('ShaderNodeTexSky');sky.sky_type='NISHITA'
sky.sun_disc=False;sky.sun_rotation=2.22;sky.sun_elevation=.683
sky.air_density=1.14;sky.dust_density=1.88
tree.links.new(sky.outputs['Color'],bg.inputs['Color'])
bg.inputs[1].default_value=.336
light=bpy.data.lights.new('Low west sun','SUN');light.energy=4.6;light.angle=.049
light.color=(1,.855,.694)
sun=bpy.data.objects.new('West key',light)
scene.collection.objects.link(sun)
sun.rotation_euler=Vector((.86,.46,-.827)).to_track_quat('-Z','Y').to_euler()

light=bpy.data.lights.new('Skylight from gate','AREA')
light.energy=116;light.shape='RECTANGLE';light.size=3;light.size_y=4
light.color=(1,.934,.801)
bounce=bpy.data.objects.new('Threshold bounce',light)
scene.collection.objects.link(bounce)
bounce.location=(3.66,.05,1.03)
bounce.rotation_euler=Vector((-1.42,0,1.32)).to_track_quat('-Z','Y').to_euler()

def cam(name,xyz,target,lens):
    c=bpy.data.cameras.new(name);c.lens=lens;c.clip_end=2000
    o=bpy.data.objects.new(name,c);scene.collection.objects.link(o)
    o.location=Vector(xyz)
    o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
    return o
scene.camera=cam('Hwaseomun',(-38,-24,10.1),(-6.69,8.19,5.32),30)
cam('Gongsimdon',(-30.13,40.95,3.1),(-9.91,26.57,7.37),27)
cam('Painted passage',(-12.72,.364,1.73),(-1.24,.04,5.03),21)
cam('The city side',(22.9,-18.3,2.52),(.76,.1,5.41),25)
cam('Courtyard',(-31.3,-23.48,28.2),(-6.71,9.65,4.2),29)
dragon_cam=cam('Dragon',(.22,0,.5),(.22,0,4.53),17)
dragon_cam.rotation_euler=(pi,0,0)
cam('Gate plaque',(-15.3,1.21,6.76),(-.31,.24,7.4),21)
bpy.ops.mesh.primitive_plane_add(size=235,location=(0,0,-.035))
ground=bpy.context.object
ground.name='Study ground • omitted in web scene'
material('Study lawn','granite',(.33,.41,.162))
ground.data.materials.append(mat['Study lawn'])
for loop in ground.data.uv_layers[0].data:loop.uv*=38
underlay=[(3514.39,-2846.92),(3511.53,-2847.08),(3507.54,-2846.71),(3505.03,-2845.41),
          (3502.83,-2843.46),(3501.65,-2840.8),(3501.41,-2838.41),(3501.65,-2836.52),
          (3502.51,-2834.78),(3503.97,-2833.05),(3505.03,-2832.9),(3514,-2831.17)]
for a,b in zip(underlay,underlay[1:]+[underlay[0]]):
    p=[world(*u)+Vector((0,0,-.014)) for u in ((3509,-2839),a,b)]
    face('0',p,[(v.x/6,v.y/6) for v in p])
def path(points,level=-.018):
    p=[world(*u)+Vector((0,0,level)) for u in points]
    face('0',p,[(v.x/6,v.y/6) for v in p])
path([(3504.91,-2833.5),(3514.1,-2833.5),(3511.4,-2816),(3505.4,-2816)])
path([(3513.72,-2842.15),(3524,-2841.8),(3524,-2836.8),(3513.72,-2837.1)])
path([(3523.35,-2852),(3535,-2850),(3532,-2824),(3523.25,-2824)],-.009)
path([(3531,-2840.57),(3576,-2839.52),(3576,-2834.37),(3530,-2835.46)])
flush('Study • decomposed granite approach')
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/WestGate.blend'),compress=True)
