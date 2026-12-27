"""Blender 4.3.2. Run from root: blender -b -t 4 -P tools/commuter.py
The shared atlas is drawn by a Python interpreter with Pillow and Noto Sans CJK.
Local Y forward, Z up. Both cars have their origin on the centre of the track.
"""
from pathlib import Path
from math import pi, sin, cos, sqrt
import os, sys, tempfile, subprocess, random

# Six shared surfaces. Colour, grain and lettering use one original atlas.
tints = dict(
    shell='caccc9', rib='a6aaae', raised='e4e7e6', roof='909397',
    chrome='d1d6d7', shadow='6e7677', dark='32383b', seal='171c22',
    cab='242b38', blue='1545a1', red='cc2538', lower='273e88',
    enamel='f3f4ee', trim='cbcfc8', floor='c7c5b9', aisle='5286a7',
    cloth='1c417f', burgundy='832837', grille='73777a', white='fffef5',
    lamp='fffde1', tail='e31813', low='616061', sky='6488a3',
    leather='343941', olive='63665c', amber='ffb644', black='0c1013',
    emergency='ac202b', paper='ecebea', teal='50c9bc', screen='123746')
labels = dict(board=(0,4), train=(4,4), map=(0,5), caution=(4,5),
              hud=(0,6), north=(4,6), south=(6,6), beacon=(0,7), blind=(4,7))
def atlas(path):
    from PIL import Image, ImageDraw, ImageFont
    tex=Image.new('RGB',(1024,1024))
    rng=random.Random(311095)
    for i,(name,color) in enumerate(tints.items()):
        rgb=bytes.fromhex(color)
        grain=10 if name=='cloth' else 6 if name in ['aisle','floor','shell','roof'] else 2
        pixels=[]
        for y in range(128):
            value=rng.gauss(0,2) if name in ['chrome','shell','rib'] else 0
            if name=='grille': value=20 if y%8<3 else -45
            for x in range(128):
                dv=value+rng.gauss(0,grain)
                if name=='cloth':
                    dv+=5*sin(x*2+y*2)+17*sin(pi*x/128)*sin(pi*y/128)-8
                pixels.append(tuple(max(0,min(255,round(c+dv))) for c in rgb))
        tile=Image.new('RGB',(128,128))
        tile.putdata(pixels)
        tex.paste(tile,(i%8*128,i//8*128))
    for name,(a,b) in labels.items():
        tile=Image.new('RGB',(512,128),'#10191e' if name in ['board','hud','train','beacon'] else '#f3f3ee')
        d=ImageDraw.Draw(tile)
        def text(x,y,msg,n,color):
            font=ImageFont.truetype(os.environ.get('CJK_FONT','/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'),n,index=1)
            d.text((x,y),msg,fill=color,font=font,anchor='mm')
        if name=='board':
            text(110,59,'K656',60,'#ffb44a')
            text(390,59,'광 운 대',57,'#ff9d41')
        elif name=='train':
            text(255,45,'광운대 방면',56,'#ffb149')
            text(255,95,'For Kwangwoon Univ.',28,'#73eba8')
        elif name=='map':
            d.line((14,60,496,60),'#284689',10)
            for i,station in enumerate(['세류','수원','화서','성균관대','의왕','당정']):
                x=55+80*i
                d.ellipse([x-10,50,x+10,70],'white','#284689',5)
                text(x,32,station,19,'#163170')
            text(251,90,'1 호 선     |     서 울   방 면     →',19,'#334488')
        elif name=='caution':
            text(255,43,'출 입 문 에  기 대 지  마 세 요',30,'#a6171d')
            text(255,83,'Keep clear of the doors',24,'#42525e')
        elif name=='hud':
            for i,x in enumerate((103,261,419)):
                d.arc((x-48,22,x+48,118),130,404,'#83caca',6)
                d.line((x,70,x-23+13*i,53-7*i),'#ee7030',4)
                for j in range(6):d.rectangle((x-28+10*j,83,x-21+10*j,89),'#75c8a6')
        elif name in ('north','south'):
            text(255,57,'311995' if name=='north' else '311095',98,'#15377b')
            tile=tile.resize((256,128), Image.Resampling.LANCZOS)
        elif name=='beacon':
            text(259,61,'광 운 대',78,'#ffa350')
        else:
            d.rectangle((12,14,499,50),'#264478')
            text(254,31,'비상시 출입문 개방 방법',22,'white')
            for j in range(4):
                for k in (0,1):d.line((26+k*235,65+10*j,215+k*235,65+10*j),'#677487',2)
        if name in ('train','board','beacon'):
            for x in range(0,512,4):d.line((x,0,x,128),'#482618')
            for y in range(0,128,4):d.line((0,y,512,y),'#482618')
        tex.paste(tile,(a*128,b*128))
    tex.save(path)
if '--atlas' in sys.argv:
    atlas(sys.argv[-1])
    sys.exit()

import bpy as b
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
b.context.preferences.filepaths.save_version=0
scene=b.context.scene
scene.unit_settings.system='METRIC'
with tempfile.TemporaryDirectory() as td:
    path=os.path.join(td,'Commuter.png')
    subprocess.run([os.environ.get('PYTHON','python3'),str(Path(__file__).resolve()),'--atlas',path],check=True)
    tex=b.data.images.load(path)
    tex.pack()

mats={}
def mat(name,rough,metal=0,emit=0,alpha=1):
    m=b.data.materials.new(name)
    m.use_nodes=True
    s=m.node_tree.nodes['Principled BSDF']
    s.inputs['Roughness'].default_value=rough
    s.inputs['Metallic'].default_value=metal
    if alpha<1:
        m.surface_render_method='BLENDED'
        s.inputs['Alpha'].default_value=alpha
        s.inputs['Base Color'].default_value=(.035,.145,.18,1)
    else:
        t=m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image=tex
        m.node_tree.links.new(t.outputs[0],s.inputs['Base Color'])
        if emit:
            m.node_tree.links.new(t.outputs[0],s.inputs['Emission Color'])
            s.inputs['Emission Strength'].default_value=emit
    mats[name]=m
mat('Finish',.55,.025,.11)
mat('Steel',.32,.52)
mat('Glazing',.115,.12,alpha=.29)
mat('CabinLight',.4,emit=1.06)
mat('Headlamp',.12,emit=2.0)
mat('Taillamp',.12,emit=.15)
def material(c):
    if c in ('shell','raised','chrome','rib','roof','shadow','grille'):return 'Steel'
    if c in ('board','white','hud','train','beacon'):return 'CabinLight'
    return dict(glass='Glazing',lamp='Headlamp',tail='Taillamp').get(c,'Finish')
V,F,M,UV,slots=[],[],[],[],[]
def face(c,*p,uv=None):
    # Rounded jambs meet a sharp outer corner. Collapse the coincident
    # outside vertices to a triangle, retaining a non-zero face normal.
    if len(p)==4 and uv is None:
        if p[0]==p[1]:p=p[1:]
        elif p[2]==p[3]:p=p[:3]
    slot=material(c)
    if slot not in slots:slots.append(slot)
    M.append(slots.index(slot))
    F.append(tuple(range(len(V),len(V)+len(p))))
    V.extend(p)
    if c in labels:
        x,y=labels[c]
        w=2 if c in ['north','south'] else 4
    else:
        i=list(tints).index(c) if c!='glass' else 0
        x,y,w=i%8,i//8,1
    if uv is None:
        uv=[(0,0),(1,0),(1,1),(0,1)] if len(p)==4 else [(.5,.5)]*len(p)
    UV.extend(((x+.0625+u*(w-.125))/8,1-(y+.9375-v*.875)/8) for u,v in uv)
def flush(name,parent=None):
    mesh=b.data.meshes.new(name+'Mesh')
    mesh.from_pydata(V,[],F)
    for s in slots:mesh.materials.append(mats[s])
    mesh.polygons.foreach_set('material_index',M)
    mesh.uv_layers.new().data.foreach_set('uv',[v for point in UV for v in point])
    mesh.update()
    obj=b.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent=parent
    for arr in (V,F,M,UV,slots):arr.clear()
    return obj
def box(c,x,y,z,w,d,h):
    a=[(x+i*w/2,y+j*d/2,z-h/2) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    b=[(u,v,z+h/2) for u,v,_ in a]
    face(c,*a[::-1]);face(c,*b)
    for i in range(4):face(c,a[i-1],a[i],b[i],b[i-1])
def rod(c,a,b,r,n=6,cap=False):
    a,b=Vector(a),Vector(b)
    u=(b-a).orthogonal().normalized()*r
    v=(b-a).cross(u).normalized()*r
    loop=[cos(2*pi*i/n)*u+sin(2*pi*i/n)*v for i in range(n)]
    for i,q in enumerate(loop):
        p=loop[i-1];face(c,a+p,a+q,b+q,b+p)
    if cap:
        face(c,*[a+p for p in loop[::-1]])
        face(c,*[b+p for p in loop])
def tube(c,points,r,n=6):
    for a,b in zip(points,points[1:]):rod(c,a,b,r,n)
def side(c,x,y,z,w,h,sign=1):
    face(c,*[(x,y+u*w*.5*sign,z+v*h*.5) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])
def end(c,x,y,z,w,h,sign=1):
    face(c,*[(x-u*w*.5*sign,y,z+v*h*.5) for u,v in [(-1,-1),(1,-1),(1,1),(-1,1)]])
def pane(s,x,y,z,w,h,r,depth=.103):
    # Three rounded rectangular rings. No opaque polygons across the opening.
    def loop(x,w,h,r):
        return [(s*x,y+i*(w/2-r)+r*cos((k+t)*pi/2),z+j*(h/2-r)+r*sin((k+t)*pi/2))
            for k,(i,j) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in [0,.333,.667,1]]
    wall=loop(x,w,h,0)
    old=wall
    for color,offset,margin in [('raised',.008,.016),('seal',0,.049),('dark',-.041,.051),('enamel',-depth,.016)]:
        ring=loop(x+offset,w-2*margin,h-2*margin,r-margin)
        for j,a in enumerate(ring):
            face(color,old[j-1],old[j],a,ring[j-1])
        if color=='dark':face('glass',*ring)
        old=ring
    for j in range(16):
        a,b=wall[j-1],wall[j]
        face('enamel',(a[0]-s*depth,*a[1:]),(b[0]-s*depth,*b[1:]),old[j],old[j-1])

doors=[-6.75,-2.25,2.25,6.75]
def bays(front):
    out=[(-9.74,-7.46)]+[(y-1.54,y+1.54) for y in (-4.5,0,4.5)]
    return out+[(7.46,7.94 if front else 9.74)]
def doorway(s,y):
    # Outer leaf sits in a shallow pocket. The door glazing and its gasket
    # are narrower than the red stripe across both leaves.
    box('seal',s*1.475,y,3.13,.11,1.38,.055)
    for j in (-1,1):
        box('seal',s*1.54,y+j*.685,2.13,.013,.05,1.99)
        box('seal',s*1.442,y+j*.685,2.13,.014,.05,1.99)
    box('chrome',s*1.495,y,1.147,.15,1.415,.028)
    for k in range(3):
        box('dark',s*(1.493+k*.025),y,1.163,.009,1.31,.004)
    side('red',s*1.557,y,3.303,.877,.364)
    box('enamel',s*1.434,y,3.236,.09,1.421,.216)
    side('map',s*1.387,y,3.238,.863,.171,-s)

def door_leaf(s,y,j):
    # Red at the centre, bare stainless at the edges. Leave a real hole.
    center=y+j*.329
    wy=y+j*.318
    for z,h in [(1.579,.845),(3.018,.185)]:
        side('shell',s*1.525,center,z,.657,h)
        side('rib',s*1.463,center,z,.657,h)
    side('lower',s*1.527,y+j*.22,1.551,.44,.772)
    side('red',s*1.527,y+j*.22,1.97,.44,.066)
    side('red',s*1.527,y+j*.22,3.018,.44,.185)
    for k,col,mid,width in [(-1,'red',.046,.092),(1,'shell',.605,.106)]:
        side(col,s*1.526,y+j*mid,2.464,width,.928)
        side('rib',s*1.463,y+j*mid,2.464,width,.928)
    pane(s,1.525,wy,2.464,.462,.929,.115,.062)
    side('raised',s*1.533,y+j*.041,1.431,.01,.063)
    side('caution',s*1.461,center,1.888,.409,.081,-s)

def body(front):
    lo=-9.74;hi=7.95 if front else 9.74
    length=hi-lo
    mid=(hi+lo)/2
    box('low',0,mid,1.047,3.035,length,.185)
    box('floor',0,mid,1.141,2.96,length,.018)
    face('aisle',(-.585,lo,1.151),(.585,lo,1.151),(.585,hi,1.151),(-.585,hi,1.151))
    box('enamel',0,mid,3.456,2.734,length,.082)
    for s in (-1,1):
        # Sills, cant rail and tapered shoulder
        side('roof',s*1.52,mid,1.047,length,.183)
        side('seal',s*1.523,mid,.986,length,.036)
        side('shell',s*1.553,mid,3.304,length,.37)
        side('enamel',s*1.46,mid,3.291,length,.356)
        for z in (3.196,3.371,3.423):
            side('rib',s*1.555,mid,z,length,.018)
            side('raised',s*1.555,mid,z+.012,length,.006)
        for y in doors:
            doorway(s,y)
        for a,b in bays(front):
            center=(a+b)/2;span=b-a
            if span<1:
                side('shell',s*1.553,center,2.136,span+.003,1.973)
                side('enamel',s*1.45,center,2.136,span+.003,1.973)
                continue
            w=2.01 if span>3 else .777
            for z,h in [(1.562,.844),(3.012,.216)]:
                side('shell',s*1.553,center,z,span,h)
                side('enamel',s*1.45,center,z,span,h)
            for j in (-1,1):
                my=center+j*(span+w)/4
                side('shell',s*1.553,my,2.444,(span-w)/2,.924)
                side('enamel',s*1.45,my,2.444,(span-w)/2,.924)
                if span>3:
                    side('blind',s*1.447,my,2.728,.452,.193,-s)
                    side('trim',s*1.447,my,2.614,.456,.019,-s)
            pane(s,1.553,center,2.444,w,.923,.139)
            for z in (1.27,1.436,1.602,1.768,1.945):
                side('rib',s*1.555,center,z,span,.021)
                side('raised',s*1.556,center,z+.013,span,.008)
        for y in [-4.5,4.5]:
            side('seal',s*1.557,y,3.033,.575,.149)
            side('beacon',s*1.559,y,3.033,.546,.128,s)
        for x,z in [(1.513,3.492),(1.235,3.698)]:
            box('shadow',s*x,mid,z,.039,length,.04)
        contour=[(1.553,3.485),(1.541,3.533),(1.486,3.593),(1.385,3.65),(1.221,3.712),(.96,3.75),(.49,3.777),(0,3.789)]
        for (x,z),(u,h) in zip(contour,contour[1:]):
            face('roof',(s*x,lo,z),(s*x,hi,z),(s*u,hi,h),(s*u,lo,h))
        for x in (.924,1.012,1.095):
            box('rib',s*x,mid,3.759-(x-.924)*.16,.028,length,.031)
    for k in [-1,1]:
        if k==1 and front:continue
        # Vestibule portal and concertina. The central opening remains clear.
        y=k*9.686
        for s in (-1,1):
            box('enamel',s*.961,y,2.291,1.003,.105,2.3)
            box('seal',s*.49,y,2.16,.061,.193,2.03)
            box('dark',s*.533,k*9.858,2.162,.073,.272,2.04)
            for i in range(3):
                box('seal',s*.581,k*(9.778+.078*i),2.18,.047,.039,2.137)
            side('chrome',s*.458,k*9.622,2.129,.152,1.969)
            end('blind',s*.812,k*9.631,2.55,.521,.255,-k)
            if s==k:
                box('emergency',s*.815,k*9.584,1.509,.216,.115,.356)
                rod('dark',(s*.818,k*9.53,1.667),(s*.818,k*9.53,1.764),.037)
            else:
                rod('burgundy',(s*.897,k*9.605,1.935),(s*1.254,k*9.605,1.935),.046)
        box('shell',0,y,3.417,2.918,.107,.403)
        contour=[(1.553,3.485),(1.541,3.533),(1.486,3.593),(1.385,3.65),(1.221,3.712),(.96,3.75),(.49,3.777),(0,3.789)]
        for s in (-1,1):
            for (x,z),(u,h) in zip(contour,contour[1:]):
                face('rib',(s*x,k*9.74,3.468),(s*u,k*9.74,3.468),(s*u,k*9.74,h),(s*x,k*9.74,z))
            end('rib',s*1.501,k*9.74,2.305,.105,2.338,k)
        box('seal',0,k*9.85,3.209,1.187,.291,.122)
        box('rib',0,k*9.852,1.087,1.196,.292,.131)
        for i in range(3):box('shadow',0,k*(9.772+i*.076),1.159,1.039,.029,.013)

def equipment():
    for j in (-1,1):
        y=j*4.68
        box('shadow',0,y,3.835,1.703,3.718,.129)
        box('rib',0,y,3.943,1.592,3.612,.153)
        box('raised',0,y,4.029,1.524,3.533,.021)
        for k in (-1,1):
            q=y+k*.941
            box('grille',0,q,4.044,1.382,1.432,.018)
            rod('seal',(0,q,4.051),(0,q,4.061),.49,24,True)
            rod('shadow',(0,q,4.059),(0,q,4.072),.119,12,True)
            for u in range(-6,7):
                a=u*.068
                box('roof',a,q,4.081,.012,.99,.015)
            side('grille',k*.798,y,3.943,2.876,.104)
        # Two axles per bogie, tread at 717.5 mm either side of track centre.
        y=j*6.89
        box('dark',0,y,.704,1.876,2.903,.347)
        for s in (-1,1):
            box('low',s*.973,y,.559,.188,2.807,.218)
            for h in [.73,.812,.894]:
                rod('seal',(s*.971,y,h-.038),(s*.971,y,h+.038),.217,10)
        for k in (-1,1):
            v=y+k*1.049
            rod('dark',(-1.04,v,.43),(1.04,v,.43),.119,8)
            for s in (-1,1):
                for a,b,r,c,n in [(.646,.787,.43,'shadow',18),(.786,.795,.39,'dark',18),(.923,1.109,.164,'low',10),(1.109,1.131,.096,'dark',8)]:
                    rod(c,(a*s,v,.43),(s*b,v,.43),r,n,True)
                box('dark',s*1.007,v,.477,.17,.46,.276)
                for q in (-1,1):
                    rod('shadow',(s*.977,v+q*.299,.592),(s*.977,v+q*.299,.866),.083,7)
                    for h in (.634,.695,.756,.817):
                        rod('dark',(s*.977,v+q*.299,h),(s*.977,v+q*.299,h+.027),.101,7)
    for i,(y,w,h) in enumerate([(-4.109,1.227,.514),(-2.56,1.714,.563),(-.495,2.218,.641),(1.37,1.272,.555),(3.283,2.226,.493)]):
        box('low',0,y,.965-h/2,2.227,w,h)
        for s in (-1,1):
            side('grille' if i%2==1 else 'shadow',s*1.116,y,.955-h/2,w-.085,h-.093)
            for k in (-1,1):
                box('dark',s*1.13,y+k*(w/2-.109),.965-h/2,.041,.049,h-.046)
    for s in (-1,1):
        rod('dark',(s*1.317,-9.195,.87),(s*1.317,9.195,.87),.047,6)

def collector(parent):
    y=-7.392
    for s in (-1,1):
        for dx in (-.452,.452):
            rod('trim',(s*.509,y+dx,3.758),(s*.509,y+dx,3.963),.055,7)
            for i in range(3):
                rod('dark',(s*.509,y+dx,3.8+i*.056),(s*.509,y+dx,3.82+i*.056),.088,7)
        box('low',s*.5,y,3.976,.085,1.205,.06)
        for k in (-1,1):
            tube('dark',[(s*.398,y,3.977),(s*.398,y+k*.779,4.524),(s*.351,y,5.1205)],.029)
            rod('chrome',(s*.397,y+k*.767,4.517),(0,y,5.101),.015)
        rod('dark',(-.414,y+s*.779,4.524),(.414,y+s*.779,4.524),.026)
        y0=y+s*.137
        tube('shadow',[(-1.012,y0,5.0315),(-.799,y0,5.1705),(.799,y0,5.1705),(1.012,y0,5.0315)],.025)
        box('dark',0,y0,5.1895,1.482,.059,.021)
        box('dark',s*.339,y,5.1335,.058,.408,.049)
    flush('Pantograph',parent)

def door_groups(parent):
    # A pocket between the inner liner and the stainless finish accepts each
    # sliding leaf. Batch all four associated leaves in a single geometry.
    for s,side_name in [(-1,'Left'),(1,'Right')]:
        for j,half in [(-1,'Aft'),(1,'Fore')]:
            for y in doors:
                door_leaf(s,y,j)
                box('seal',s*1.494,y+j*.012,2.132,.055,.024,1.972)
                side('raised',s*1.529,y+j*.014,2.139,.006,1.94)
            # Merge steel and trim for sliding parts.
            finish=slots.index('Finish')
            for i,m in enumerate(M):
                if slots[m]=='Steel':M[i]=finish
            flush(parent.name+side_name+half,parent)

def cabin(parent,front):
    hi=7.934 if front else 9.617
    mid=(hi-9.61)/2
    length=hi+9.61
    for i in range(-7,8):
        box('shadow',i*.041,mid,3.411,.023,length,.014)
    for s in (-1,1):
        box('trim',s*.748,mid,3.388,.326,length,.074)
        box('shadow',s*.748,mid,3.348,.253,length,.021)
        for i in range(8):
            box('white',s*.748,-9.61+(i+.5)*length/8,3.329,.235,length/8-.046,.025)
        for x in (.391,.493,1.043,1.222):
            box('trim',s*x,mid,3.397,.023,length,.045)
        rod('chrome',(s*.92,-9.585,2.991),(s*.92,hi,2.991),.019,8)
        for a,b in bays(front):
            if b-a<1:continue
            n=7 if b-a>3 else 3
            w=.424
            cy=(a+b)/2
            length_seats=n*w
            # Heater intake and cantilever base beneath the cushions
            box('trim',s*1.237,cy,1.351,.332,length_seats-.217,.209)
            side('grille',s*1.069,cy,1.352,length_seats-.293,.139,-s)
            box('dark',s*1.131,cy,1.483,.494,length_seats,.084)
            # Cross sections follow the rounded front, bucket and raked back.
            profile=[(.877,1.494),(.841,1.532),(.842,1.593),(.874,1.624),
                     (.971,1.635),(1.221,1.598),(1.283,1.637),
                     (1.326,1.929),(1.358,2.021),(1.425,2.024),(1.439,1.484)]
            for i in range(n):
                y=cy+w*(i-(n-1)/2)
                prev=None
                for t in [-.5,-.396,.396,.5]:
                    loop=[]
                    for k,(x,z) in enumerate(profile):
                        if abs(t)==.5:
                            if k in (1,2,3,6,7,8):x+=.015
                            if k in (2,3,4,5,8,9):z-=.012
                        loop.append((s*x,y+t*w,z))
                    if prev:
                        for j in range(1,len(loop)):
                            face('cloth',prev[j-1],loop[j-1],loop[j],prev[j])
                    prev=loop
            # Pale seat-end cheek and stanchions bowed out toward the aisle.
            for k in [-1,1]:
                y=cy+k*length_seats/2
                edge=[(.806,1.524),(.806,1.687),(.845,1.796),(.942,1.911),
                      (1.165,2.019),(1.408,2.053),(1.442,1.438),(.904,1.439)]
                near=[(s*x,y,z) for x,z in edge]
                far=[(s*x,y+k*.029,z) for x,z in edge]
                face('enamel',*near);face('enamel',*far[::-1])
                for j in range(len(edge)):
                    face('trim',near[j-1],near[j],far[j],far[j-1])
                tube('chrome',[(s*.838,y,1.725),(s*.791,y,2.015),(s*.831,y,2.537),
                               (s*.932,y,2.997),(s*1.19,y,3.36)],.019,7)
            if n==7:
                y=cy+.64
                tube('chrome',[(s*.938,y,1.447),(s*.807,y,1.45),(s*.776,y,1.507),
                               (s*.777,y,2.163),(s*.829,y,2.796),(s*1.412,y,2.796)],.016,7)
            # Ribbed luggage rack
            box('trim',s*1.243,cy,2.986,.415,length_seats,.035)
            rod('chrome',(s*1.027,cy-length_seats/2,2.991),(s*1.027,cy+length_seats/2,2.991),.022)
            for i in range(n*2):
                box('rib',s*1.234,cy+(i-(n*2-1)/2)*w/2,2.965,.301,.016,.008)
            for i in range(n+1):
                y=cy+(i-n/2)*length_seats/(n+1)
                box('shadow',s*.919,y,2.951,.036,.041,.116)
                box('burgundy',s*.919,y,2.844,.018,.035,.141)
                tube('burgundy',[(s*.919,y,2.79),(s*.919,y-.073,2.67),
                                 (s*.919,y+.073,2.67),(s*.919,y,2.79)],.014,5)
    for y in (-4.5,4.5):
        box('trim',0,y,3.183,1.173,.201,.426)
        for s in (-1,1):
            for x,c in [(-.279,'train'),(.279,'map')]:
                end('black',s*x,y+s*.104,3.172,.541,.301,s)
                end(c,s*x,y+s*.106,3.174,.516,.232,s)
            rod('chrome',(s*.921,y,2.993),(s*.582,y,3.189),.018)
    flush(parent.name+'Interior',parent)

# Formed nose by shared cross sections. Glass replaces the middle faces
# of this loft so the driver's view passes through the actual curved windscreen.
def skin(t,z,bias=0):
    crown=max(z-2.31,0)
    sill=max(1.15-z,0)
    return (t*(1.552-.052*crown*crown-.153*sill),
            9.819-.129*t*t-.361*t**14-.159*crown**2-.083*sill+bias,z)
def line(c,coords,r):
    tube(c,[skin(x,z,.018) for x,z in coords],r)
def nose():
    fractions=[0,.08,.16,.24,.32,.4,.48,.56,.62,.68,.73,.77,.8,.82,.841,.852,.875,.905,.935,.965,.981,.993,1]
    def profile(t):
        q=t
        t=min(t,.871)
        sill=1.311+.21*t*t+.51*t**5+.46*t**11
        stripe=1.574+.239*t*t+.553*t**5+.36*t**11
        mask=1.796+.295*t*t+.618*t**5+.212*t**11
        edge=max(mask+.097,2.16+.076*t*t+.239*min(t/.821,1)**11+.312*max(0,t-.841))
        return [.414,.504,.997,1.136,sill,stripe,mask,edge-.049,edge,
                2.745,3.128,3.165,3.363,3.508-.057*q**4,3.621-.122*q**4,3.72-.219*q**4]
    for s in (-1,1):
        for t,u in zip(fractions,fractions[1:]):
            heights=profile(t)
            others=profile(u)
            for i,z in enumerate(heights[:-1]):
                c=['shadow','rib','shell','shell','red','blue','cab','seal','glass','glass','seal','cab','cab','cab','cab'][i]
                if t>=.82 and c in ('glass','seal'):c='cab'
                if t>=.852 and i>=5:c='blue'
                if t>=.905 or (i==4 and t>=.875):c='shell'
                if i==4 and .852<=t<.905:c='blue'
                if i in (1,2) and t<.4:c='black'
                face(c,skin(s*t,z),skin(s*u,others[i]),skin(s*u,others[i+1]),skin(s*t,heights[i+1]))
            # Roof transitions from the stainless shell to the lower brow.
            def crown(t):
                return (1.553*s*t,7.94,3.789-.081*t**2-.223*t**10)
            face('roof',crown(t),crown(u),skin(s*u,others[-1]),skin(s*t,heights[-1]))
        for z,h in zip(profile(1),profile(1)[1:]):
            def flank(a):
                return (s*(1.553-.153*max(1.15-a,0)),8.866,a)
            face('shell',flank(z),skin(s,z),skin(s,h),flank(h))
        face('shell',(s*1.553,7.94,3.485),(s*1.553,8.866,3.501),skin(s,profile(1)[-1]))
        for z,h in [(1.041,.199),(1.636,.998),(3.228,.547)]:
            box('shell',s*1.51,8.405,z,.084,.924,h)
        box('shell',s*1.51,8.017,2.554,.084,.152,.858)
        box('shell',s*1.51,8.779,2.554,.084,.174,.858)
        pane(s,1.553,8.392,2.551,.604,.833,.093)
        for y in (8.008,8.785):
            box('dark',s*1.555,y,2.178,.008,.013,2.071)
        side('seal',s*1.56,8.397,3.208,.79,.011,s)
        box('chrome',s*1.577,8.105,1.923,.047,.035,.183)
        side('seal',s*1.557,8.105,1.923,.063,.216)
        box('rib',s*1.523,8.391,1.129,.117,.883,.046)
        # Paired signal lamps recessed in a dark lens surround
        for t,z,r,c in [(.631,1.866,.126,'lamp'),(.738,2.057,.086,'tail')]:
            x,y,_=skin(s*t,z)
            for shade,r1,d0,d1 in [('seal',1.35,-.08,.028),('chrome',1.116,.029,.054),('dark',1,.054,.067),(c,.866,.067,.071)]:
                rod(shade,(x,y+d0,z),(x,y+d1,z),r*r1,24,True)
            if c=='lamp':
                for j in range(12):
                    a=j*pi/6
                    x0=x+cos(a)*.074;z0=z+sin(a)*.074
                    rod('trim',(x0,y+.071,z0),(x0,y+.076,z0),.011,6,True)
        # Slatted anti-climber blocks and flexible service hoses
        box('shadow',s*.838,9.782,1.044,.362,.116,.279)
        for j in range(4):
            box('rib',s*.838,9.861,.935+j*.067,.346,.093,.035)
        box('seal',s*1.107,9.757,.911,.193,.053,.229)
        rod('low',(s*1.107,9.754,.909),(s*1.107,9.826,.909),.065,10,True)
        face('rib',(s*1.446,8.866,.414),(s*1.519,8.866,.95),(s*1.027,8.866,.95),(s*1.027,8.866,.414))

        line('dark',[(.546*s,2.144),(.551*s,2.303),(.728*s,2.769)],.008)
    # Destination aperture, central lamp, split cab access seam and wiper
    for i in range(-10,10):
        a=i*.05;b=(i+1)*.05
        h=lambda x:3.252+.332*sqrt(1-(x/.505)**2)
        face('dark',skin(a,3.196,.012),skin(b,3.196,.012),skin(b,h(b),.012),skin(a,h(a),.012))
        face('board',skin(b,3.251,.024),skin(a,3.251,.024),skin(a,3.467,.024),skin(b,3.467,.024),
             uv=[(.5-b,0),(.5-a,0),(.5-a,1),(.5-b,1)])
    line('seal',[(.444,3.145),(.444,2.198),(.444,1.615),(.444,1.223),(.821,1.223),(.821,2.31),(.821,3.128)],.007)
    line('dark',[(-.04,2.014),(-.06,2.05),(-.433,2.536)],.022)
    line('black',[(-.184,2.289),(-.594,2.774)],.014)
    rod('shadow',(-.054,9.819,2.021),(-.054,9.868,2.021),.029,8,True)
    rod('dark',(0,9.644,3.357),(0,9.708,3.357),.063,10,True)
    rod('trim',(0,9.709,3.357),(0,9.717,3.357),.044,10,True)
    # Coupling shank, head, protective skirt and cable loop
    box('black',0,9.361,.802,1.502,.717,.503)
    box('low',0,9.807,.843,.406,.266,.309)
    box('dark',.072,9.923,.864,.218,.104,.178)
    rod('seal',(-.094,9.946,.837),(-.094,9.98,.837),.064,12,True)
    tube('seal',[(-.715,9.861,.906),(-.548,9.93,.621),(-.392,9.951,.521),(-.218,9.952,.493),
                 (.185,9.94,.531),(.398,9.87,.798)],.038,8)
    tube('dark',[(1.125,9.821,.885),(1.061,9.847,.619),(.996,9.842,.543),(.882,9.851,.558),(.839,9.876,.907)],.022)
    box('dark',0,8.918,.426,2.509,1.557,.049)
    box('roof',0,8.491,3.818,1.177,.926,.162)
    for x in (-1.187,1.187):
        rod('shadow',(x,8.767,3.574),(x,8.767,3.916),.042,6,True)

def cab():
    # Occupied cab depth with a closed rear partition, open forward sight line.
    box('low',0,8.671,1.082,2.898,1.471,.144)
    box('enamel',0,7.99,2.296,2.951,.106,2.338)
    box('rib',-.627,7.917,2.157,.763,.054,2.012)
    end('seal',-.627,7.886,2.521,.411,.653,-1)
    end('dark',-.627,7.881,2.521,.367,.606,-1)
    end('blind',.651,7.934,2.493,.577,.271,-1)
    box('emergency',.516,7.874,1.494,.283,.139,.383)
    box('trim',0,8.608,3.433,2.607,1.303,.103)
    box('dark',0,9.454,1.646,2.617,.328,.971)
    box('leather',.189,9.387,2.083,2.141,.546,.151)
    box('seal',.348,9.52,2.199,1.653,.231,.181)
    for i,x in enumerate((-.169,.375,.918)):
        box('black',x,9.397,2.213,.488,.035,.195)
        if i==1:
            end('hud',x,9.375,2.213,.437,.158,-1)
        elif i==0:
            end('olive',x,9.375,2.213,.419,.144,-1)
            for j in range(8):
                for k in range(3):
                    shade='low' if (j*5+k*3)%5 not in (0,1) else 'amber' if j==2 else 'teal'
                    end(shade,x+(j-3.5)*.049,9.372,2.213+(k-1)*.043,.038,.026,-1)
        else:
            end('screen',x,9.375,2.213,.397,.159,-1)
            for j in range(10):
                end('teal',x+(j-4.5)*.033,9.373,2.223,.027,.046,-1)
                end('dark',x+(j-4.5)*.033,9.372,2.229,.018,.026,-1)
            end('teal',x,9.373,2.172,.302,.004,-1)
            for j in range(5):
                end('shadow',x+.221,9.369,2.213+(j-2)*.031,.022,.018,-1)
        for j in range(6):
            box(['teal','amber','trim','emergency','olive','teal'][j],x-.127+j*.051,9.272,2.163,.033,.051,.016)
    for x in (-.129,.806):
        rod('chrome',(x,9.169,2.151),(x,9.169,2.251),.031,10,True)
        rod('seal',(x,9.169,2.234),(x,9.127,2.283),.032,8,True)
    box('dark',.366,8.275,1.493,.331,.296,.658)
    box('leather',.366,8.446,1.842,.47,.523,.114)
    box('leather',.366,8.198,2.136,.484,.114,.635)

for front in [True,False]:
    body(front)
    equipment()
    if front:
        nose()
        cab()
    parent=flush('Front' if front else 'Trailer')
    door_groups(parent)
    cabin(parent,front)
    if not front:
        collector(parent)
    else:
        # Both cab identities travel with the template. Switch only for
        # the rotated end car, without cloning the shared colour atlas.
        for c in ['north','south']:
            for side_sign in (-1,1):
                side(c,side_sign*1.557,5.714,2.983,.51,.135,side_sign)
            end(c,0,9.829,1.419,.686,.144)
            end(c,0,7.925,3.343,.557,.139,-1)
            plate=flush(c.title()+'ID',parent)
            if c=='south':plate.scale=(0,0,0)

b.ops.export_scene.gltf(filepath=str(Path('public/commuter.glb').resolve()),export_image_format='AUTO')
# Both prototypes must export at zero. Lay the second one out behind the
# first in the source file for inspection without z-fighting.
parent.location.y=-20
import runpy
runpy.run_path(str(Path(__file__).with_name('commuter_scene.py')))
b.ops.wm.save_as_mainfile(filepath=str(Path('tools/Commuter.blend').resolve()),compress=True)
