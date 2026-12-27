"""Starfield Suwon high shelves. Blender metres, Z up, 4F at z=0.

build() adds one material-split mesh to the active collection. Source images
aren't read. Run an isolated Pillow process to typeset and pack JPEG atlases.
"""
from math import hypot, sin, cos, pi
from pathlib import Path
from random import Random
import subprocess
import sys
import json
import tempfile

COLS, ROWS = 8, 16
TW, TH = 240, 144
SEED = 240126
# Hand-drawn non-reproducing covers. Titles and spine marks are illustrative.
WORDS = ['빛의 정원','여름의 끝','물의 기억','해와 달','나무 아래','한낮','길과 마음',
         '오래된 창','조용한 방','풍경','여백','해질녘','이야기','숲길','밤하늘','이른 아침',
         '선과 면','푸른 섬','생각의 숲','시선','오후','작은 정원','시간','먼 바다']
LATIN = ['FORM','GARDEN','LIFE','ROOM','ART','BOOKS','COLOUR','NOTES','DESIGN','REVIEW']


def _atlas(folder):
    import numpy as np
    from PIL import Image, ImageFont, ImageDraw, ImageFilter
    rng=Random(SEED)
    noise=np.random.default_rng(SEED)
    pick=rng.choice
    def save(name,im,quality=90):
        im.convert('RGB').save(folder/(name+'.jpg'),quality=quality,subsampling=1,optimize=True)
    fonts={}
    def text(d,x,y,msg,size,color,serif=False,anchor='mm'):
        family='Serif' if serif else 'Sans'
        file=Path('/usr/share/fonts/opentype/noto/Noto'+family+'CJK-Bold.ttc')
        if (family,size) not in fonts:
            fonts[family,size]=ImageFont.truetype(str(file),size,index=1) if file.exists() else ImageFont.load_default(size)
        if not file.exists() and not msg.isascii():
            msg='BOOKS'
        d.text((x,y),msg,font=fonts[family,size],fill=color,anchor=anchor)
    def timber(w,h,rgb):
        y,x=np.indices((h,w))
        u=x*2*pi/w
        grain=noise.normal(0,2,(h,w))
        for k,f in [(17,4),(38,3),(81,4),(145,3),(191,2)]:
            grain+=f*np.sin(2*pi*y*k/h+1.65*np.sin(u+y*.08)+.38*np.sin(4*u+.2*y))
        grain+=noise.normal(0,2,(h,1))
        return np.clip(np.array(rgb)+grain[...,None],0,255).astype('uint8')
    def img(a):
        return Image.fromarray(np.clip(a,0,255).astype('uint8'))
    save('Oak',img(timber(512,512,(154,101,66))),93)
    paper=['#e3dacc','#f8f5eb','#e1e6e9','#e8e8e1','#ddd9cc','#b6aba2','#f5efe0']
    rich=['#bb4a2c','#872c23','#bd6a51','#46798c','#234652','#534741','#42405a',
          '#26655a','#717434','#432d31','#5f7c7a','#284677','#c8984f','#bd8a84']
    dark=['#171d25','#232825','#4c453a','#292526']
    def cover(w,h):
        pale=rng.random()<.48
        ground=pick(paper if pale else rich+dark)
        ink=pick(dark) if pale else pick(paper)
        a=Image.new('RGB',(w,h),ground)
        d=ImageDraw.Draw(a)
        scheme=rng.randrange(7)
        # Original artwork, deliberately not facsimiles of any real covers.
        if scheme==0:
            d.ellipse((w*.09,h*.30,w*.91,h*.30+w*.82),pick(rich))
            d.polygon([(0,h*.88),(w,h*.51),(w,h*.82),(0,h*.95)],pick(paper+rich))
        elif scheme==1:
            for i in range(8):
                dx=w*(i+.5)/9
                d.rectangle((dx,h*.32,dx+w/13,rng.uniform(.48,.8)*h),pick(rich))
        elif scheme==2:
            for k in range(3):
                y=.36+k*.11
                pts=[(0,.84*h)]+[(w*i/6,h*(y+rng.random()*.18)) for i in range(7)]+[(w,.84*h)]
                d.polygon(pts,pick(rich))
            d.ellipse((w*.77,h*.32,w*.89,h*.32+w*.12),pick(paper))
        elif scheme==3:
            d.rectangle((w*.1,h*.31,w*.9,h*.82),pick(rich))
            for _ in range(8):
                x=rng.uniform(.1,.6)*w
                y=rng.uniform(.31,.65)*h
                d.rectangle((x,y,x+w*.17,y+h*.12),pick(dark+paper+rich))
        elif scheme==4:
            d.rectangle((w*.14,h*.3,.86*w,.78*h),outline=ink)
            text(d,w/2,h*.55,pick('ABKMNHV'),int(w*.58),ink,True)
        elif scheme==5:
            for j in range(5):
                d.arc((w*(j*.04),h*.33,w*(.95-j*.04),h*.8),179,360,ink)
        if rng.random()<.5:
            text(d,w*.5,h*.14,pick(WORDS),int(w*.139),ink,pick([True,False]))
        else:
            text(d,w*.5,h*.15,pick(LATIN),int(w*.155),ink,True)
        for i in range(2):
            length=rng.uniform(.09,.34)*w
            d.line((w*.5-length/2,h*.88+2*i,w*.5+length/2,h*.88+2*i),ink)
        d.line((2,0,2,h),ink)
        d.line((0,0,w-1,0),'#ddd8bf')
        return a
    def spine(w,h):
        pale=rng.random()<.68
        ground=pick(paper if pale else rich+dark*2)
        ink=pick(dark) if pale else pick(paper)
        a=Image.new('RGB',(w,h),ground)
        d=ImageDraw.Draw(a)
        size=min(w-3,11)
        for j,c in enumerate(pick(WORDS).replace(' ','')):
            text(d,w/2,10+j*(size+1),c,size,ink,True)
        d.rectangle((1,h-13,w-2,h-6),pick(rich+paper))
        d.line((0,0,0,h),'#513b2e')
        d.line((1,0,1,h),'#bfb9ad')
        return a
    atlas=Image.new('RGB',(TW*COLS,TH*ROWS))
    y,x=np.indices((TH,TW))
    v=y/TH
    edge=np.minimum(x,TW-1-x)/TW
    # Each tile contains one complete box. Lower half is the lit variant.
    sizes=[]
    for j in range(ROWS):
        lit=j>=ROWS//2
        for i in range(COLS):
            base=timber(TW,TH,(159,104,65) if lit else (102,62,42)).astype(float)
            light=(.42+.58*np.minimum(1,edge*6))*(.56+.44*np.minimum(1,v*3.8))
            base*=light[...,None]
            base+=np.array([1,.67,.42])*(55*np.exp(-4*v))[...,None] if lit else 0
            back=img(base)
            books=[]
            if i%2==0:
                for centre in [65,175]:
                    w=rng.randint(67,81)
                    h=rng.randint(93,124)
                    books.append((centre-w//2,cover(w,h)))
            else:
                cursor=10
                while cursor<TW-23:
                    w=rng.randint(9,19)
                    h=rng.randint(85,118)
                    books.append((cursor,spine(w,h)))
                    cursor+=w+rng.randint(0,2)
            sizes.append([(pos,book.width,book.height) for pos,book in books])
            for pos,book in books:
                w,h=book.size
                shadow=Image.new('L',back.size,0)
                ImageDraw.Draw(shadow).rectangle((pos+3,TH-h-10,pos+w+7,TH-2),172)
                back.paste('#130d0a',(0,0,TW,TH),shadow.filter(ImageFilter.GaussianBlur(4)))
            for pos,book in books:
                back.paste(book,(pos,TH-book.height-4))
            a=np.array(back).astype(float)
            side=np.minimum(1.,.65+edge*5)
            a*=(side*(1-.19*np.exp(-24*(1-v))))[...,None]
            if lit:
                a*=np.array([1.18,1.08,.94])
                a+=np.array([1,.68,.42])*(105*np.exp(-4*v)+70*np.exp(-10*(1-v)))[...,None]
            atlas.paste(img(a),(TW*i,TH*j))
    (folder/'rects.json').write_text(json.dumps(sizes))
    save('Titles',atlas,84)
    # Dark recess, glowing lettering. Distinct original vector typography.
    plate=img(timber(1024,220,(77,45,27)))
    layer=Image.new('L',plate.size,0)
    d=ImageDraw.Draw(layer)
    text(d,130,100,'별',184,255,True)
    for j,c in enumerate('마당도서관'):
        text(d,285+j*145,122,c,138,255,True)
    plate.paste('#ed9e41',(0,0,*plate.size),layer.filter(ImageFilter.GaussianBlur(14)))
    plate.paste('#fff4cf',(0,0,*plate.size),layer)
    save('Letter',plate,94)
    screen=Image.new('RGB',(384,1408),'#392126')
    d=ImageDraw.Draw(screen)
    for i in range(150):
        x=rng.randint(0,384)
        y=rng.randint(0,1070)
        r=rng.randint(1,2)
        d.ellipse((x-r,y-r,x+r,y+r),pick(['#8b6a58','#866469','#bc8871']))
    for k in range(6):
        p=70+k*12
        d.arc((192-p,256-p,192+p,256+p),-38+k*44,180+k*44,'#d6a26d',2)
    for j,c in enumerate('별마당도서관'):
        text(d,192,480+85*j,c,68,'#fff7dd',True)
    text(d,192,1068,'SUWON',42,'#e0c9a1',True)
    for j in range(12):
        h=rng.randint(64,175)
        d.rectangle((j*32,1408-h,j*32+29,1408),pick(paper+rich))
    save('Banner',screen)
    badge=Image.new('RGB',(144,208),'#252220')
    d=ImageDraw.Draw(badge)
    text(d,72,66,'4F',67,'#fff4dd')
    d.line((19,120,125,120),'#bd965d',2)
    text(d,72,161,'별마당',26,'#ffefd8')
    save('Level',badge)


if __name__=='__main__' and len(sys.argv)==3 and sys.argv[1]=='--atlas':
    _atlas(Path(sys.argv[2]))
    sys.exit(0)

import bpy
import numpy as np

# Material names remain separate for the daylight and switching lights in Three.
def _materials():
    materials={}
    images={}
    def add(name,color='ffffff',image=None,glow=0.,rough=.58,metal=0,alpha=1.):
        m=bpy.data.materials.new('Shelf'+name)
        materials[name]=m
        m.use_nodes=True
        bsdf=m.node_tree.nodes.get('Principled BSDF')
        rgb=tuple((n/255)**2.2 for n in bytes.fromhex(color))+(1.,)
        m.diffuse_color=rgb
        bsdf.inputs['Base Color'].default_value=rgb
        bsdf.inputs['Roughness'].default_value=rough
        bsdf.inputs['Metallic'].default_value=metal
        bsdf.inputs['Alpha'].default_value=alpha
        if glow:
            bsdf.inputs['Emission Strength'].default_value=glow
            bsdf.inputs['Emission Color'].default_value=rgb
        if image:
            texture=m.node_tree.nodes.new('ShaderNodeTexImage')
            texture.image=images[image]
            for slot in (['Base Color','Emission Color'] if glow else ['Base Color']):
                m.node_tree.links.new(texture.outputs['Color'],bsdf.inputs[slot])
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)
        python='/usr/bin/python3' if Path('/usr/bin/python3').exists() else 'python3'
        subprocess.run([python,'-I',str(Path(__file__).resolve()),'--atlas',tmp],check=True)
        for key in ['Oak','Letter','Titles','Banner','Level']:
            im=bpy.data.images.load(str(path/(key+'.jpg')))
            im.name='Shelf'+key+'.jpg'
            im.pack()
            images[key]=im
        sizes=json.loads((path/'rects.json').read_text())
    add('Elm',image='Oak',glow=.105,rough=.46)
    add('Books',image='Titles',glow=.16,rough=.64)
    add('LitBooks',image='Titles',glow=.91)
    add('Sign',image='Letter',glow=1.44,rough=.39)
    add('Screen',image='Banner',glow=.75)
    add('Level',image='Level',glow=.28)
    add('Shadow','462e20')
    add('Brass','ca9c64',metal=.55,rough=.31)
    add('Edge','b98354',glow=.12)
    add('Page','d8c4a1')
    add('Lamp','ffdeac',glow=3.25,rough=.26)
    add('Ribbon','ffb260',glow=1.83)
    add('Glass','b2c6d0',rough=.12,alpha=.145)
    return materials,sizes


class _Mesh:
    def __init__(self):
        self.mats,self.sizes=_materials()
        self.index={name:i for i,name in enumerate(self.mats)}
        self.pts,self.polys,self.keys,self.uv=[],[],[],[]
        self.corners={}
        self.rng=Random(SEED)

    def face(self,kind,points,st=None):
        indices=[]
        for p in points:
            if p not in self.corners:
                self.corners[p]=len(self.pts)
                self.pts.append(p)
            indices.append(self.corners[p])
        self.polys.append(tuple(indices))
        self.keys.append(self.index[kind])
        self.uv.extend(st if st else [(0.,0.)]*len(indices))

    def link(self):
        geo=bpy.data.meshes.new('Shelf | folded book walls')
        geo.from_pydata(self.pts,[],self.polys)
        for m in self.mats.values():
            geo.materials.append(m)
        geo.polygons.foreach_set('material_index',np.asarray(self.keys,dtype='i'))
        geo.uv_layers.new(name='Shelf atlas').data.foreach_set('uv',np.asarray(self.uv,dtype='f').ravel())
        geo.update()
        ob=bpy.data.objects.new('Shelf | 별마당도서관',geo)
        bpy.context.collection.objects.link(ob)
        return ob


def rect(u=0,v=0,U=1,V=1):
    return [(u,v),(U,v),(U,V),(u,V)]


class _Run:
    """One folded face. U moves right, depth goes away from the reader."""
    def __init__(self,g,a,b):
        self.g=g
        self.x,self.y=a
        dx,dy=b[0]-a[0],b[1]-a[1]
        self.w=hypot(dx,dy)
        self.c,self.s=dx/self.w,dy/self.w

    def face(self,m,points,st=None):
        xyz=[(self.x+self.c*u-self.s*v,self.y+self.s*u+self.c*v,z) for u,v,z in points]
        if st is None and m=='Elm':
            is_end=points[0][0]==points[1][0]==points[2][0]
            is_flat=points[0][2]==points[1][2]==points[2][2]
            st=[((v if is_end else u)/1.28,(v if is_flat else z)/1.1) for u,v,z in points]
        self.g.face(m,xyz,st)

    def plane(self,m,u,U,v,z,Z,st=None):
        self.face(m,[(u,v,z),(U,v,z),(U,v,Z),(u,v,Z)],st)

    def bar(self,m,u,U,v,V,z,Z,sides='frblud'):
        # Omit hidden surfaces where profiles run up against the next piece.
        p=[(a,b,h) for h in (z,Z) for a,b in ((u,v),(U,v),(U,V),(u,V))]
        for label,indices in zip('frblud',[(0,1,5,4),(1,2,6,5),(2,3,7,6),
                                          (3,0,4,7),(4,5,6,7),(3,2,1,0)]):
            if label in sides:
                self.face(m,[p[k] for k in indices])

    def spot(self,u,v,z,r=.043):
        self.face('Lamp',[(u+r*cos(i*pi/4),v-r*sin(i*pi/4),z) for i in range(8)])


def _tile(k,x=1.,y=2.,X=TW-1.,Y=TH-2.):
    # JPEG scanlines are top-down, Blender UV coordinates are bottom-up.
    col,row=k%COLS,k//COLS
    return rect((col+x/TW)/COLS,1-(row+Y/TH)/ROWS,
                (col+X/TW)/COLS,1-(row+y/TH)/ROWS)


def _close_books(r,k,a,b,base,height):
    # Split the nearest rows into physical books and bound volumes.
    # The jacket rectangles are recorded by the exact same Pillow pass.
    items=r.g.sizes[k]
    scale=(b-a)/TW
    display=len(items)==2
    for pos,w,h in items:
        x=a+pos*scale
        X=a+(pos+w)*scale
        y=r.g.rng.uniform(.018,.066) if display else r.g.rng.uniform(.019,.036)
        Y=y+(.038 if display else .14)
        top=base+height*h/TH
        r.plane('Books',x,X,y,base,top,_tile(k,pos+.45,TH-h-3.9,pos+w-.45,TH-4.2))
        r.bar('Page',x+.001,X-.001,y+.001,Y,base,top-.002,'rlu')


def _cases(r,a,b,z,Z,n,rows,lit=(),close=False,label=False):
    g=r.g
    width=(b-a)/n
    pitch=(Z-z)/rows
    # Face the recess with oiled timber. Front lips are continuous so that
    # light catches them along the entire fold, even at glancing angles.
    r.bar('Elm',a,b,.231,.275,z,Z,'rbldu')
    r.plane('Shadow',a,b,.23,z,Z)
    for j in range(rows):
        low=z+pitch*j
        is_lit=j in lit
        foreground=close and low<2.13
        even=g.rng.randrange(2)
        for i in range(n):
            left=a+width*i
            right=left+width
            k=g.rng.randrange(ROWS//2)*COLS+2*g.rng.randrange(COLS//2)+((i+even)%2)
            if foreground:
                _close_books(r,k,left+.016,right-.016,low+.019,pitch-.039)
            else:
                if is_lit:k+=COLS*ROWS//2
                r.plane('LitBooks' if is_lit else 'Books',left+.009,right-.009,.072,
                        low+.015,low+pitch-.015,_tile(k))
        if is_lit:
            r.plane('Ribbon',a,b,.024,low+.019,low+.026)
    for j in range(rows+1):
        h=z+j*pitch
        r.bar('Elm',a,b,-.019,.232,h-.019,h+.019,'fud')
        if close:
            r.plane('Edge',a,b,-.0196,h+.015,h+.019)
    for i in range(n+1):
        u=a+i*width
        t=.014 if 0<i<n else .021
        r.bar('Elm',u-t,u+t,-.023,.233,z-.019,Z+.019,'frl')
    if label:
        u=(a+b)*.5
        size=width*1.49
        h=z+pitch*(rows-2.85)
        r.bar('Shadow',u-size,u+size,-.081,-.019,h-.229,h+.229,'rblud')
        r.plane('Sign',u-size,u+size,-.081,h-.229,h+.229,rect())
        r.bar('Brass',u-size,u+size,-.085,-.021,h-.24,h-.229,'fud')


def _guard(r,z,a,b):
    r.plane('Glass',a,b,.07,z+.56,z+1.13)
    r.bar('Brass',a,b,.048,.09,z+1.124,z+1.145,'fbud')
    for i in range(3):
        u=a+(b-a)*i/2
        r.bar('Brass',u-.007,u+.007,.052,.079,z+.56,z+1.124,'frbl')


def _frame(r,a,b,z,Z,omit=None):
    # Straight lintel with deep jambs, matching the rectangular openings.
    r.bar('Elm',a,b,-.043,.28,Z-.114,Z-.02,'fbd')
    for k,u in enumerate([a+.047,b-.047]):
        if k==omit:continue
        r.bar('Elm',u-.047,u+.047,-.041,.277,z+.02,Z-.114,'frbl')
    if b-a>1.4:
        for u in [a+(b-a)*.22,a+(b-a)*.78]:
            r.spot(u,.10,Z-.116,.032)


def _facet(g,s,i):
    def xy(k):
        return (s*(9.4 if k%2 or k==10 else 6.95),-11.2+2.24*k)
    r=_Run(g,xy(i+1 if s>0 else i),xy(i if s>0 else i+1))
    a,b=.072,r.w-.072
    # Alternating full-height book piers at the projecting corners.
    pillar=i in (1,2,5,6)
    on_left=(i%2==1)==(s>0)
    if pillar:
        _cases(r,a,b,.116,3.67,5,10,close=True)
        r.bar('Shadow',a,b,.006,.278,.011,.097,'frbl')
    elif i in (0,9):
        l,u=(a,a+.59) if on_left else (b-.59,b)
        _cases(r,l,u,.116,3.67,1,10,close=True)
        _frame(r,u if on_left else a,b if on_left else l,0,3.67)
    else:
        _frame(r,a,b,0,3.67,omit=0 if on_left else 1)
    for j,h in enumerate([5.6,11.2,16.8]):
        low=h-1.905
        top=h+.671
        _cases(r,a,b,low,top,5,7,(0,5,6),label=j==0 and i==0)
        _guard(r,h,a,b)
        upper=h+3.67 if j<2 else 19.57
        if pillar or i in (0,9):
            l,u=(a,a+.632) if on_left else (b-.632,b)
            _cases(r,l,u,top+.02,upper,1,8 if j<2 else 6)
            _frame(r,u if on_left else a,b if on_left else l,top,upper)
        else:
            _frame(r,a,b,top,upper,omit=0 if on_left else 1)
    _cases(r,a,b,19.59,20.655,5,3,(1,2))
    r.bar('Elm',a,b,-.043,.291,20.674,20.724,'fbud')


def _corner(g,x,y,s,i):
    # Cap each vertex of the folded plan. The outward folds carry lanterns.
    outer=i%2==0
    r=_Run(g,(x,y),(x,y-s))
    if i in (4,8):
        # The free projecting bays have soffits in lieu of central posts.
        for a,b in [(3.556,6.29),(9.156,11.89),(14.756,17.49),(19.456,20.735)]:
            r.bar('Elm',-.109,.109,-.084,.273,a,b)
            r.face('Elm',[(0,0,a),(-2.24,2.45,a),(2.24,2.45,a)],
                   [(0,0),(-2.24,2.45),(2.24,2.45)])
            r.bar('Elm',-2.24,2.24,2.38,2.45,a,a+.18,'bfu')
            for j in range(3):
                for k in range(-j,j+1):
                    r.spot(k*.66,.62+j*.78,a-.004,.031)
    else:
        r.bar('Elm',-.109,.109,-.084,.273,.001,20.735,'frblu')
    if not outer:
        return
    if i in (2,6):
        # The inward-facing ends carry one additional outward-facing book.
        for j in range(10):
            z=.116+j*.3554
            k=(j%4)*2+((3*i+j)%8)*8
            r.bar('Elm',-.156,.156,-.184,-.028,z-.018,z+.018,'frlud')
            r.plane('Books',-.148,.148,-.108,z+.018,z+.339,_tile(k,8,4,119,141))
            for a in (-.153,.153):
                r.bar('Elm',a-.008,a+.008,-.166,.092,z+.018,z+.339,'frl')
        if i==6:
            r.bar('Shadow',-.147,.147,-.211,-.153,1.57,1.988,'rblud')
            r.plane('Level',-.147,.147,-.212,1.57,1.988,rect())
    r.bar('Brass',-.118,.118,-.093,.19,20.70,20.87,'frblu')
    for u in [-.084,.084]:
        r.bar('Brass',u-.009,u+.009,.046,.064,20.87,21.53,'frbl')
    r.bar('Lamp',-.144,.144,-.094,.194,21.53,21.887)
    for h in [21.53,21.886]:
        r.bar('Brass',-.152,.152,-.102,.202,h-.019,h+.008,'frblud')
    if i==6:
        r.bar('Shadow',-1.055,1.055,-.20,-.088,3.69,11.43,'rblud')
        r.plane('Screen',-1.055,1.055,-.201,3.69,11.43,rect())
        for u in (-1.066,1.066):
            r.bar('Brass',u-.014,u+.014,-.206,-.09,3.68,11.44,'frl')


def _end(g,h):
    # The folding balconies project past the straight landing. Build the
    # underside as one triangular soffit with recessed spots and panel joints.
    p=[(-5.4,11.2),(0,8.6),(5.4,11.2)]
    z=h-.38
    for top,coords in [(h,p),(z,p[::-1])]:
        g.face('Elm',[(x,y,top) for x,y in coords],[(x/1.5,y/1.3) for x,y in coords])
    r=_Run(g,(0,0),(1,0))
    for j in range(4):
        y=8.99+j*.62
        n=int((y-8.6)*5.4/2.6/.84)
        for i in range(-n,n+1):
            r.spot(i*.84,y,z-.002,.036)
        y+=.31
        if y<11.2:
            limit=(y-8.6)*5.4/2.6-.044
            r.bar('Shadow',-limit,limit,y-.007,y+.007,z-.002,z,'d')
    for i in range(-5,6):
        x=(i+.5)*.84
        y=8.6+abs(x)*2.6/5.4+.022
        r.bar('Shadow',x-.007,x+.007,y,11.197,z-.002,z,'d')
    for j in (0,1):
        r=_Run(g,p[j],p[j+1])
        r.bar('Elm',0,r.w,-.055,.045,z,h,'frblu')
        r.bar('Brass',0,r.w,-.062,-.041,z+.028,z+.061,'fu')
        count=5 if h>14 else 7
        height=h+.021+count*.363
        _cases(r,.02,r.w-.02,h+.021,height,10,count,(0,count-2,count-1),label=j==1 and h>14)
        _frame(r,.02,r.w-.02,height,19.68 if h>14 else 16.42,omit=1-j)
        if h>14:
            _cases(r,.02,r.w-.02,19.7,20.68,10,3,(1,2))
    if h>14:
        g.face('Elm',[(x,y,19.568) for x,y in p[::-1]],[(x,y) for x,y in p[::-1]])
        r=_Run(g,(0,0),(1,0))
        for j in range(3):
            for i in range(-j,j+1):
                r.spot(i*1.3,9.22+j*.75,19.565,.038)


def build():
    g=_Mesh()
    for s in (-1,1):
        for i in range(10):
            _facet(g,s,i)
        for i in range(11):
            _corner(g,s*(9.4 if i%2 or i==10 else 6.95),-11.2+2.24*i,s,i)
    for h in (11.2,16.8):
        _end(g,h)
    return g.link()
