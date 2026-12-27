"""Connect two landings to the upper gallery. Reconstructed dimensions, metres.
The art is original scenery. It does not reproduce student work from the photographs.
"""
from math import pi,sin,cos
from pathlib import Path
import subprocess, sys, tempfile

def graphics(folder):
    from PIL import Image, ImageDraw, ImageFont
    import random
    rng=random.Random(2020)
    font='/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    def draw_type(pos,text,size,color):
        pen.text(pos,text,font=ImageFont.truetype(font,size,index=1),fill=color,anchor='mm')
    # Four illustrated seasons on the same ridge, in a single printable atlas.
    palettes=[
      ('수원, 봄','f5dcce','fa925c','cea6b1','879286','394b44','e9a4a8'),
      ('여름빛','72c5d6','ffdc9d','6ba490','37776f','153845','c4d884'),
      ('가을날','edc895','fff7bd','b35f4b','994b38','432e33','f7a335'),
      ('겨울밤','192942','fff4c6','475e78','294361','0e1c31','c1dcea')]
    sheet=Image.new('RGB',(4*384,544))
    for k,(name,sky,sun,haze,hill,base,leaf) in enumerate(palettes):
        image=Image.new('RGB',(384,544),'#'+sky)
        pen=ImageDraw.Draw(image)
        sx,sy=115+52*k,154
        pen.ellipse((sx-50,sy-50,sx+50,sy+50),'#'+sun)
        for i,color in enumerate((haze,hill,base)):
            ridge=[(x,251+i*76+28*sin(x/74+i*3)+13*cos(x/46+k)-rng.uniform(0,6)) for x in range(0,389,4)]
            pen.polygon(ridge+[(384,544),(0,544)],'#'+color)
        for j in range(4):
            x=rng.randint(30,335)
            y=rng.randint(69,129)
            pen.line([(x-9,y-2),(x-3,y),(x,y+4),(x+3,y-2),(x+10,y-6)],fill='#'+leaf,width=2)
        # A stylised pavilion and the outlines of the walls.
        for x in (141,163,220,242):
            pen.rectangle((x,310,x+5,386),'#'+base)
        for w,y in ((178,312),(123,271)):
            pen.rectangle((154,y-20,230,y+39),'#'+base)
            for j in range(-2,3):
                x=190+j*14
                pen.rectangle((x,y+6,x+6,y+22),'#'+sun)
            pen.polygon([(192-w/2,y-12),(166,y-30),(218,y-30),(192+w/2,y-12),
                         (192+w/2,y-5),(192,y+3),(192-w/2,y-5)],'#'+base)
            pen.line([(192-w/2,y-10),(192,y),(192+w/2,y-10)],'#'+leaf,3)
        pen.polygon([(0,438),(156,375),(227,375),(384,431),(384,455),(0,455)],'#'+base)
        for side in (-1,1):
            for j in range(330):
                x=192+side*abs(rng.gauss(179,46))
                y=444-abs(rng.gauss(0,89))
                r=rng.uniform(1,8)
                pen.ellipse((x-r,y-r,x+r,y+r),'#'+rng.choice((leaf,hill,base)))
        draw_type((192,489),name,26,'#'+sun)
        sheet.paste(image,(k*384,0))
    sheet.save(folder/'Seasons.jpg',quality=90)
    signs=['2층','3층','교실','한봄','수원 · 사계','교실  →']
    image=Image.new('RGB',(384,128*len(signs)),'#7a284a')
    pen=ImageDraw.Draw(image)
    for i,s in enumerate(signs):
        if i==4:pen.rectangle((0,i*128,384,i*128+127),'#e5e0d5')
        draw_type((192,i*128+62),s,62,'#42352d' if i==4 else '#fff4dc')
    image.save(folder/'Signs.png')

if __name__=='__main__' and '--textures' in sys.argv:
    graphics(Path(sys.argv[-1]))
    sys.exit(0)

import bpy
from class_shell import face,box,rod,pigment,finish

def art():
    with tempfile.TemporaryDirectory() as temp:
        subprocess.run(['python3',str(Path(__file__).resolve()),'--textures',temp],check=True)
        for path in sorted(Path(temp).iterdir()):
            name='Gallery'+path.stem
            pigment(name,'ffffff',.39)
            mat=bpy.data.materials[name]
            tree=mat.node_tree
            t=tree.nodes.new('ShaderNodeTexImage')
            t.image=bpy.data.images.load(str(path))
            t.image.pack()
            t.image.filepath='//'+path.name
            tree.links.new(t.outputs['Color'],tree.nodes['Principled BSDF'].inputs['Base Color'])
    pigment('GalleryMetal','8e8580',.31,metal=.48)
    pigment('GalleryMat','eee7d6',.78)
    pigment('GalleryDoor','f7f3ea',.52)
    pigment('GalleryEdge','653b29',.29)

def placard(x,y,z,w,h,index,normal=1):
    # Faces north or south. A printed card mounted on a narrow metal carrier.
    box('GalleryMetal',x,y,z-h/2,w+.02,.027,h+.02)
    u,v=(1+index)/6,index/6
    a=w/2*normal
    face('GallerySigns',[(x+i*a,y+normal*.015,z+j*h/2)
        for i,j in [(1,1),(-1,1),(-1,-1),(1,-1)]],
        [(.002,1-v-.002),(.998,1-v-.002),(.998,1-u+.002),(.002,1-u+.002)])

def artwall(x,y,z,n,skip):
    for i in range(n):
        a=x+(i-(n-1)/2)*1.04
        t=z+1.58
        box('GalleryMetal',a,y,t-.495,.736,.039,.99)
        box('GalleryMat',a,y+.022,t-.469,.709,.012,.938)
        u=(i+skip)%4
        face('GallerySeasons',[(a+.29*j,y+.030,t+.411*k)
            for j,k in [(1,1),(-1,1),(-1,-1),(1,-1)]],
            [(u/4+.001,1),((u+1)/4-.001,1),((u+1)/4-.001,0),(u/4+.001,0)])
    placard(x,y,z+2.38,.725,.215,4)

def plank(a,b,l,r,z):
    box('CorridorSeam',(a+b)*.5,(l+r)*.5,z-.105,b-a,r-l,.104)
    verts=[(a,l,z),(b,l,z),(b,r,z),(a,r,z)]
    face('CorridorFloor',verts,[(x/4.63,(y-7.64)/3.22) for x,y,_ in verts])

def wall(x,y,w,d,z):
    box('CorridorWall',x,y,z,w,d,3.17)
    box('CorridorPanel',x,y,z,w+.014,d+.014,.94)
    box('CorridorTrim',x,y,z+.932,w+.044,d+.044,.056)
    box('CorridorDark',x,y,z,w+.023,d+.023,.082)

def door_frames():
    for x,s in [(10.13,-1),(17.53,1)]:
        for j in (-1,1):
            box('CorridorOak',x+j*.639,7.615,9.08,.107,.112,2.22)
            box('CorridorWhite',x+j*.591,7.584,9.08,.014,.15,2.17)
        box('CorridorOak',x,7.619,11.217,1.385,.113,.107)
        box('CorridorWall',x,7.584,11.323,1.248,.123,.707)
        box('CorridorSeal',x,7.583,9.08,1.173,.131,.015)
        box('CorridorRails',x,7.583,9.094,1.172,.063,.004)
        placard(x,7.69,11.271,.39,.11,2)
        # The protruding wing sign is deliberately generic.
        if s<0:
            q=x+.72
            box('CorridorSeam',q,7.843,11.111,.032,.416,.189)
            for a in (-1,1):
                face('GallerySigns',[(q+a*.017,7.844+j*a*.2,11.205+k*.086)
                 for j,k in [(-1,-1),(1,-1),(1,1),(-1,1)]],
                 [(.004,.502),(.996,.502),(.996,.666),(.004,.666)])

def build():
    art()
    import school_corridor
    school_corridor.south(9.26,9.51)
    school_corridor.south(10.75,16.91,[(10.89,13.46),(14.32,16.89)])
    school_corridor.south(18.15,18.52)
    door_frames()
    finish('Classroom threshold')
    # Close the unused lower flight. The rails above guard the opposite drop.
    wall(-1.1,4.464,2.2,.123,.8)
    for i in range(18):
        x=.035+.125*i
        rod('CorridorRails',(x,4.395,9.08),(x,4.395,10.157),.019 if i%5 else .032)
    rod('GalleryEdge',(.03,4.395,10.171),(2.21,4.395,10.171),.047,16)
    rod('CorridorRails',(.03,4.395,9.238),(2.21,4.395,9.238),.027)
    box('CorridorSeal',0,-1.,.79,6.36,.31,.01)
    # Close the height difference between the lobby soffit and the first return.
    box('CorridorWhite',0,4.38,4.90,4.44,.04,.54)
    for z,r,count in [(5.44,2.2,3),(9.08,4.63,4)]:
        w=r+2.2
        x=(r-2.2)/2
        plank(-2.2,r,1.68,4.4,z)
        wall(x,1.625,w,.11,z)
        wall(-2.258,3.04,.116,2.72,z)
        wall(r+.058,3.04,.116,2.72,z)
        artwall(x,1.718,z,count,0 if count==4 else 1)
        box('CorridorCeiling',x,3.04,z+2.95,w,2.74,.127)
        for q in [-1,1]+([3.44] if count==4 else []):
            box('CorridorSeal',q,3.06,z+2.916,1.204,.296,.034)
            box('CorridorLight',q,3.06,z+2.909,1.156,.256,.014)
        # Trim between the two storey heights and the taller stair shaft.
        box('CorridorWhite',0,4.415,z+2.95,4.45,.084,.69)
        placard(-1.868,1.733,z+2.37,.48,.153,0 if count==3 else 1)
        if count==4:placard(3.43,1.733,z+2.37,.78,.235,5)
    plank(2.32,4.63,4.4,10.86,9.08)
    wall(4.69,6.02,.12,3.24,9.08)
    wall(3.475,10.93,2.31,.14,9.08)
    box('CorridorCeiling',3.475,7.63,12.03,2.31,6.46,.13)
    for y in (5.76,8.98):
        box('CorridorSeal',3.48,y,11.996,.296,1.204,.034)
        box('CorridorLight',3.48,y,11.989,.256,1.156,.014)
    # Various frosted side doors seen in the corridor. Their locations are approximate.
    for z in (5.44,9.08):
        box('CorridorOak',-2.164,3.025,z,.082,1.575,2.53)
        for j in (-1,1):
            q=3.025+j*.366
            box('GalleryDoor',-2.111,q,z+.02,.061,.712,2.417)
            box('CorridorFrost',-2.071,q,z+1.052,.03,.57,1.29)
            rod('CorridorRails',(-2.038,q-j*.246,z+.93),(-2.038,q-j*.246,z+1.25),.014)
        for i in range(2):
            rod('GalleryMetal',(-2.189,2.02,z+1.377+i*.067),(-2.149,2.02,z+1.377+i*.067),.023)
    finish('Upper gallery')
