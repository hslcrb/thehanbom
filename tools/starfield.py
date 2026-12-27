"""Reconstruction of Starfield Suwon. Run blender -b -P tools/starfield.py.
Dimensions in metres, horizontal coordinates relative to (1918, -3054).
Source photographs are references only. No network access at generation.
"""
from math import sin,cos,radians,pi,hypot,atan2
from pathlib import Path
from tempfile import TemporaryDirectory
import random
import sys
import subprocess
import numpy as np

BASE=Path(__file__).resolve().parent
C,S=cos(.455),sin(.455)
rng=random.Random(21)

def images(folder):
    from PIL import Image,ImageDraw,ImageFilter
    rnd=np.random.default_rng(20260126)
    def save(name,im,strength=2):
        pixels=np.asarray(im).astype(float)
        pixels+=rnd.normal(0,strength,pixels.shape[:2])[:,:,None]
        Image.fromarray(np.clip(pixels,0,255).astype('uint8')).save(folder/(name+'.jpg'),quality=89 if name in ('Lobby','Glass','HighGlass') else 83,subsampling=0)
    # Glass sheets. The blue value gradient, softly broken horizon reflection
    # and shop fit-out behind the plate glass are generated in texture space.
    for name in ['Glass','HighGlass','Lobby']:
        w,h=1536,768
        top=name=='HighGlass'
        shop=name=='Lobby'
        tile=96 if top else 128
        yy,xx=np.indices((h,w))
        wave=np.sin(xx*.016+yy*.008)*.035+np.sin(xx*.024-yy*.007)*.024
        t=(yy/h + wave).clip(0,1)
        hi=np.array([138,176,203]) if top else np.array([125,161,187])
        lo=np.array([47,85,108]) if top else np.array([51,80,87])
        arr=hi+(lo-hi)*t[:,:,None]
        im=Image.fromarray(arr.astype('uint8'))
        d=ImageDraw.Draw(im,'RGBA')
        for x in range(-32,w,39):
            y=rng.randint(153,404) if shop else rng.randint(292,610)
            r=rng.randint(29,63)
            d.rectangle((x,y,x+r,h),rng.choice([(234,221,199,38),(35,52,68,61),(191,216,218,54)]))
            for j in range(y+6,h,21):
                for i in range(x+2,x+r-10,16):
                    d.rectangle((i,j,i+11,j+11),(21,43,63,rng.randint(33,72)))
        im=im.filter(ImageFilter.GaussianBlur(2.0 if shop else 3.5))
        d=ImageDraw.Draw(im,'RGBA')
        for x in range(0,w,tile):
            for i in range(0,h,192):
                d.rectangle((x,i,x+tile,i+191),rng.choice([(158,214,216,47),(35,43,72,53),(215,223,231,27)]))
        if shop:
            d.rectangle((0,0,w,491),(32,33,35,106))
            # Downlights and fit-out, diffuse through glazing.
            for i in range(40):
                x=rng.randrange(w)
                y=rng.randint(152,337)
                d.ellipse((x,y,x+13,y+4),(255,241,176,193))
            for x in range(0,w,97):
                y=rng.randint(349,422)
                d.rectangle((x,y,x+85,590),(178,128,66,97))
                d.rectangle((x+1,y,x+83,y+8),(255,232,193,178))
                for j in range(4):
                    d.rectangle((x+10,y+30+36*j,x+81,y+52+36*j),(54,41,36,138))
                    for k in range(6):
                        d.rectangle((x+12+11*k,y+32+36*j,x+18+11*k,y+51+36*j),
                                    (255,233,188,rng.randint(32,176)))
            d.rectangle((0,592,w,h),(212,193,150,87))
            im=im.filter(ImageFilter.GaussianBlur(1.85))
            d=ImageDraw.Draw(im,'RGBA')
        elif not top:
            for y in (117,388,666):
                d.rectangle((0,y-31,w,y+7),(21,33,46,106))
                for x in range(0,w,32):
                    if rng.random()<.48:
                        d.line((x,y+16,x+28,y+16),(243,231,180,130),2)
        for x in range(0,w,tile):
            if top:
                h1,h2=(17,56) if (x//tile)%2 else (56,17)
                d.polygon([(x,0),(x+h1,0),(x+h2,h),(x,h)],(202,219,218,154))
                d.polygon([(x+h1,0),(x+tile,0),(x+tile,h),(x+h2,h)],(13,42,74,78))
                d.line((x+h1,0,x+h2,h),(224,235,237,140),1)
            d.rectangle((x,0,x+(1 if top else 4),h),(16,32,41,216))
            d.rectangle((x+4,0,x+5,h),(174,193,201,192))
        for y in ([0,401,750] if shop else range(0,h,96)):
            d.line((0,y,w,y),(26,41,47,216),2 if not shop else 6)
            d.line((0,y+3,w,y+3),(207,210,218,166),1)
        for i in range(72):
            d.line((0,i,w,i),(11,19,22,int((72-i)*1.98)))
        save(name,im,1.9)
    # Irregular flagstones under the stair. Use a periodic Voronoi mosaic
    # with hairline grout and restrained changes in colour from slab to slab.
    n=768
    y,x=np.indices((n,n),dtype='f')*12/n
    cells=rnd.random((12,12,3))*.82+.09
    edge=np.full((n,n),1000.)
    dist=edge.copy()
    warm=edge.copy()
    for i in range(-2,3):
        for j in range(-2,3):
            u,v=x.astype(int)+i,y.astype(int)+j
            a,b,t=np.moveaxis(cells[v%12,u%12],2,0)
            d=np.hypot(x-u-a,y-v-b)
            warm=np.where(d<dist,t,warm)
            edge=np.minimum(edge,np.maximum(dist,d))
            dist=np.minimum(dist,d)
    light=.92+warm*.12-.42*np.exp(-120*(edge-dist))
    save('Plaza',light[:,:,None]*[182,172,154],5)
    for name,col,nx,ny in [('Metal',(185,178,165),6,24),('Stone',(174,168,158),9,10),
                           ('Deck',(143,102,69),4,36),('Plant',(84,115,53),0,0),
                           ('Brick',(162,93,64),13,30),('Roof',(149,154,155),10,10)]:
        im=Image.new('RGB',(1024,512),col)
        d=ImageDraw.Draw(im)
        for j in range(ny):
            y=int(j*512/ny)
            for i in range(-1,nx):
                x=int((i+.5*(j%2 if name not in ['Roof','Metal'] else 0))*1024/nx)
                f=rng.uniform(.93,1.07)
                if name=='Metal' and rng.random()<.28:f+=rng.choice([-.09,.11])
                col2=tuple(int(v*f)for v in col)
                d.rectangle((x,y,x+int(1024/nx),y+int(512/ny)),col2)
                d.line((x,y,x+int(1024/nx),y),tuple(int(v*.6)for v in col))
                d.line((x,y+1,x+int(1024/nx),y+1),tuple(int(v*1.18)for v in col))
                d.line((x,y,x,y+int(512/ny)),tuple(int(v*.73)for v in col))
        if not nx:
            for i in range(32000):
                x,y=rng.randrange(1024),rng.randrange(512)
                f=rng.uniform(.61,1.41)
                d.ellipse((x,y,x+rng.randrange(1,9),y+rng.randrange(3,10)),tuple(int(v*f)for v in col))
        save(name,im,5 if name in ['Plant','Stone','Roof'] else 2)

if __name__=='__main__' and '--textures' in sys.argv:
    images(Path(sys.argv[-1]))
    sys.exit()

import bpy

MATS={}
VERTS,FACES,INDICES,UV=[],[],[],[]
def materials(folder):
    for name,hexcolor,rough,metal in [
        ('Glass','ffffff',.27,.12),('Atrium','f3eee4',.28,.1),('HighGlass','ffffff',.25,.13),('Lobby','ffffff',.29,.06),
        ('Metal','ffffff',.4,.14),('Stone','ffffff',.76,0),('Roof','ffffff',.6,.04),
        ('Plaza','ffffff',.78,0),('Brick','ffffff',.8,0),('Deck','ffffff',.58,0),('Plant','ffffff',.86,0),
        ('Fin','abbab9',.36,.23),('Frame','34434a',.41,.18),('Aluminium','bfb9ae',.37,.17),
        ('Shadow','24292c',.72,.04),('Rail','477482',.27,.18),('Logo','df142a',.36,.07),
        ('Strip','ffdb91',.43,0),('Pin','fff3dc',.5,0),('Wood','966539',.67,0)]:
        m=bpy.data.materials.new('Star'+name)
        m.use_nodes=True
        m.use_backface_culling=True
        n=m.node_tree.nodes['Principled BSDF']
        m.diffuse_color=[(v/255.)**2.2 for v in bytes.fromhex(hexcolor)]+[1]
        n.inputs['Base Color'].default_value=m.diffuse_color
        n.inputs['Roughness'].default_value=rough
        n.inputs['Metallic'].default_value=metal
        path=folder/(('Glass' if name=='Atrium' else name)+'.jpg')
        if path.is_file():
            t=m.node_tree.nodes.new('ShaderNodeTexImage')
            t.location=(-400,220)
            if name=='Atrium':
                t.image=bpy.data.images['Glass.jpg']
            else:
                t.image=bpy.data.images.load(str(path))
                t.image.pack()
                t.image.filepath='//Star'+name+'.jpg'
            m.node_tree.links.new(t.outputs[0],n.inputs['Base Color'])
        MATS[name]=m
    return list(MATS)

def point(x,y,z):
    return (x*C-y*S,x*S+y*C,z)

def face(m,p,uv=None):
    n=len(VERTS)
    VERTS.extend(point(*a)for a in p)
    FACES.append(tuple(range(n,n+len(p))))
    INDICES.append(KEYS.index(m))
    if uv is None:
        x,y,z=p[0]
        w=max(.001,hypot(x-p[1][0],y-p[1][1]))
        uv=[(((a-x)*(p[1][0]-x)+(b-y)*(p[1][1]-y))/w/6,
             (h-z+((b-y)*(p[1][0]-x)-(a-x)*(p[1][1]-y))/w)/3)for a,b,h in p]
    UV.extend(uv)

def box(m,x,y,z,w,d,h,t=0):
    c,s=cos(t),sin(t)
    p=[(x+a*w*c-b*d*s,y+a*w*s+b*d*c,z-h/2)for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]]
    q=[(a,b,z+h/2)for a,b,_ in p]
    face(m,q)
    face(m,p[::-1])
    for i in range(4):
        face(m,[p[i-1],p[i],q[i],q[i-1]])

def tube(m,x,y,z,r,h,n=16):
    p=[(x+r*cos(i*2*pi/n),y+r*sin(i*2*pi/n),z)for i in range(n)]
    q=[(a,b,z+h)for a,b,_ in p]
    for i in range(n):
        face(m,[p[i-1],p[i],q[i],q[i-1]])
    face(m,q)
    face(m,p[::-1])

def arc(x,y,r,a,b,n):
    return [(x+cos(radians(a+(b-a)*i/n))*r,y+sin(radians(a+(b-a)*i/n))*r)for i in range(n+1)]

def wall(m,path,b,t,repeat=24,layers=1):
    # Clockwise plan, with the facade material facing outwards.
    d=0
    for p,q in zip(path,path[1:]):
        w=hypot(q[0]-p[0],q[1]-p[1])
        face(m,[(*p,b),(*p,t),(*q,t),(*q,b)],
             [(-d/repeat,0),(-d/repeat,layers),(-(d+w)/repeat,layers),(-(d+w)/repeat,0)])
        d+=w

def cap(m,path,h,down=False):
    # Winding outward. Concave areas are triangulated by Blender.
    face(m,[(*p,h) for p in (path if down else path[::-1])],
         [(x/12,y/6)for x,y in (path if down else path[::-1])])

def samples(path,step):
    for p,q in zip(path,path[1:]):
        x,y=p
        dx,dy=q[0]-x,q[1]-y
        n=max(1,round(hypot(dx,dy)/step))
        angle=atan2(dy,dx)
        for i in range(n):
            yield x+dx*(i+.5)/n,y+dy*(i+.5)/n,angle

# SW corner: an upper suspended crescent and two lobes of recessed glazing
# above a much smaller, inset ground floor. East side has a second recess.
GROUND=[
 (-108,44),(104,44),(109,43),(112,39),(115,10),(110,8),(110,-8),
 (117,-10),(120,-37),(119,-43),(116,-46),(111,-48),(-82,-48),
 (-87,-47),(-90,-44),(-91,-40),(-94,-38),(-106,-26),(-109,-25),
 (-113,-25),(-116,-23),(-118,-19),(-116,0),(-119,24),(-118,34),(-115,41)]
UPPER=[(-108,46.7),(103,46.3)]+arc(103,35.3,11,89,7,9)[1:]+[(122.8,-36.5)]
UPPER+=arc(110,-36.5,12.8,-6,-90,10)
UPPER+=[(21,-50.5),(-11,-50.7),(-65,-51.2)]+arc(-92,-22,29.4,-90,-180,28)
UPPER+=[(-121,-10),(-119,1),(-119.4,9),(-121.5,22),(-121,32)]
UPPER+=arc(-106,31.7,15,176,108,8)
GLASS=[(-108,45),(103,44.9),(108,44),(112,41),(113,38),(116.5,11),
       (116,9),(114,8),(111,7),(111,-7),(116,-8),(118,-9),(119,-11)]
GLASS+=arc(111,-38,10,6,-90,10)+[(100,-49),(91,-49),(-79,-49)]
GLASS+=arc(-84,-41,8,-90,-180,9)+[(-92,-39),(-94,-38),(-106,-26),(-107,-26)]
GLASS+=arc(-111,-18,8,-90,-180,9)+[(-117,0),(-120,23),(-119,34),(-116,41)]
def band(m,path,b,t,rep=24,layers=1):
    wall(m,path+[path[0]],b,t,rep,layers)

def shell():
    # Pavement does not extend onto the service loop along Suseong-ro.
    for x,y,w,d in [(-1,-.5,252,101),(-86,-57,82,12),(93,-57,64,12)]:
        box('Stone',x,y,-.08,w,d,.34)
    band('Lobby',GROUND,.06,5.5,22)
    band('Frame',GROUND,5.5,5.78)
    # Only the inner face in the corner recess is lit as an atrium at
    # night. The two lobes and the rest of the perimeter stay reflective.
    k=GLASS.index((-94,-38))
    wall('Glass',GLASS[k+1:]+GLASS[:k+1],5.78,21.3,23.5)
    wall('Atrium',GLASS[k:k+2],5.78,21.3,21.2)
    for h in [8.76,11.7,14.65,17.62,20.56]:
        box('Frame',-100.08,-32.08,h,17.04,.097,.066,-pi/4)
    cap('Metal',GLASS,5.78,True)
    # Lighter spandrel panels in the long wall bays flanking the portal.
    for a,b in [(-76,-7),(23,90)]:
        k=(a+b)/2
        w=b-a
        box('Metal',k,-49.26,18.95,w,.61,4.8)
        box('Shadow',k,-49.43,16.56,w,.52,.15)
        box('Frame',k,-49.13,5.89,w,.33,.37)
        for i in range(4):
            u=a+i*w/3
            tube('Aluminium',u,-49.43,16.45,.4,4.99,12)
            box('Frame',u,-49.09,11.35,.17,.35,10.25)
        for j in range(1,36):
            box('Frame',a+j*w/36,-49.08,11.22,.058,.17,10.2)
    # Mullions give actual relief on the curved glazing as well.
    for x,y,a in samples(GLASS+[GLASS[0]],2.21):
        if (-77<x<91 and y<0) or abs(x+y+132)<.01:continue
        box('Frame',x,y,13.51,.052,.14,15.46,a)
    for x,y,a in samples(GROUND+[GROUND[0]],1.9):
        box('Frame',x,y,2.83,.084,.16,5.48,a)
    # The two rounded wings read lighter than the glass down inside
    # the entrance. Separate recessed panes under the long soffit.
    wall('Rail',[(-94.22,-38.22),(-106.22,-26.22)],5.85,6.57,14)
    cap('Metal',UPPER,21.32,True)
    band('Shadow',UPPER,21.3,21.5)
    band('Strip',UPPER,21.5,21.62)
    band('Metal',UPPER,21.62,30.3,19)
    band('Shadow',UPPER,30.3,30.81)
    band('Strip',UPPER,30.81,30.98)
    band('HighGlass',UPPER,30.98,47.4,31)
    band('Fin',UPPER,47.4,47.65)
    cap('Roof',UPPER,47.65)
    for x,y,a in samples(UPPER+[UPPER[0]],1.95):
        dx,dy=-sin(a),cos(a)
        box('Fin',x+dx*.093,y+dy*.093,39.19,.083,.25,16.42,a)
        wall('Pin',[(x+dx*.26-dy*t,y+dy*.26+dx*t) for t in (-.049,.049)],43.37,47.34)
    # Central glazed lantern. Top and side glazing are separate from the
    # wall behind it. The ground floor steps back beneath this lantern.
    box('Frame',8,-49.6,5.91,25,7.7,.44)
    box('Strip',8,-53.34,5.91,25,.28,.093)
    wall('Glass',[(20.4,-47.9),(20.4,-53.4),(-4.4,-53.4),(-4.4,-47.9)],
         6.13,30.78,24)
    for i in range(26):
        box('Fin',-4.4+i*24.8/25,-53.47,18.41,.083,.23,24.63)
    box('Shadow',8,-51.6,30.75,25,4.1,.19)
    for x in [-4,20]:
        tube('Frame',x,-50.8,.08,.32,5.7)

def door(x,y,t):
    def at(m,u,v,h,w,d,z):
        box(m,x+u*cos(t)-v*sin(t),y+u*sin(t)+v*cos(t),h,w,d,z,t)
    # Slim silver door frames, lintels, low guide rails and dark sensors.
    a=x+.21*sin(t)
    b=y-.21*cos(t)
    wall('Lobby',[(a+6*cos(t),b+6*sin(t)),(a-6*cos(t),b-6*sin(t))],.1,4.95,15)
    for i in range(-4,5):
        at('Aluminium',i*1.5,-.29,1.52,.083,.18,2.86)
        at('Frame',i*1.5,-.265,3.88,.055,.12,1.86)
    for i in [-3,3]:
        at('Shadow',i,-.405,2.85,.35,.073,.089)
    at('Aluminium',0,-.28,2.9,12.15,.23,.22)
    at('Aluminium',0,-.28,.15,12.15,.22,.09)
    at('Shadow',0,-.28,4.94,12.15,.25,.105)
    for i in [-4.5,4.5]:
        at('Logo',i,-.397,1.06,2.93,.034,.056)
    for i in [-1.5,1.5]:
        at('Aluminium',i,-.413,1.12,.065,.065,.67)
    sign('Starfield',x+.41*sin(t),y-.41*cos(t),3.92,3.45,1.24,t)

def sign(text,x,y,z,w,h,t=0,curve=0,material='Logo'):
    """Freshly typeset raised letters. On the curved ribbon each glyph
    follows the same radius as the cladding below it."""
    data=bpy.data.curves.new('Type','FONT')
    data.body=text
    data.align_x='CENTER'
    data.align_y='CENTER'
    data.resolution_u=3
    data.extrude=.011
    data.font=SCRIPT if text=='Starfield' else SANS
    obj=bpy.data.objects.new('Lettering',data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    mesh=bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    co=np.asarray([v.co[:] for v in mesh.vertices])
    size=np.ptp(co,axis=0)
    mid=(co.max(axis=0)+co.min(axis=0))/2
    for v,(a,b,d) in zip(mesh.vertices,co-mid):
        u=a*w/size[0]
        depth=d*min(6,h*1.9)/size[1]
        if curve:
            u,depth=(curve+depth)*sin(u/curve),(curve+depth)*cos(u/curve)-curve
        v.co=point(x+u*cos(t)+depth*sin(t),y+u*sin(t)-depth*cos(t),z+b*h/size[1])
    mesh.update()
    mesh.materials.append(MATS[material])
    ob=bpy.data.objects.new('Raised '+text,mesh)
    bpy.context.collection.objects.link(ob)
    bpy.data.objects.remove(obj,do_unlink=True)

def sw(radius,degrees):
    return (-92+radius*cos(radians(degrees)),-22+radius*sin(radians(degrees)))

def sector(m,r1,r2,a,b,bottom,top,n=1):
    inn=arc(-92,-22,r1,a,b,n)
    out=arc(-92,-22,r2,a,b,n)
    wall(m,out[::-1],bottom,top,14)
    wall(m,inn,bottom,top,14)
    wall(m,[inn[-1],out[-1]],bottom,top,14)
    wall(m,[out[0],inn[0]],bottom,top,14)
    for i in range(n):
        pts=[inn[i],out[i],out[i+1],inn[i+1]]
        face(m,[(*p,top)for p in pts],[(x/8,y/4)for x,y in pts])
        face(m,[(*p,bottom)for p in pts[::-1]],[(x/8,y/4)for x,y in pts[::-1]])

def balustrade(r,a,b,h,steps):
    # Slim catches, narrow tint and an open air gap between the rails.
    sector('Rail',r-.043,r+.043,a,b,h+.08,h+.81,steps)
    sector('Aluminium',r-.056,r+.056,a,b,h+1.18,h+1.25,steps)
    for x,y in arc(-92,-22,r,a,b,steps):
        box('Frame',x,y,h+.6,.055,.055,1.2)

def terrace():
    # An irregular stone inset continues behind the columns to the doors.
    for i in range(24):
        a,b=195+3*i,198+3*i
        pts=[sw(12,a),sw(33,a),sw(33,b),sw(12,b)]
        face('Plaza',[(*p,.094)for p in pts],[(x/6,y/6)for x,y in pts])
    # A real opening in the elevated walk above the ground-floor doors.
    sector('Metal',13.9,18.5,172,276,4.93,6.26,32)
    sector('Metal',18.4,32.7,172,204,4.92,6.25,12)
    sector('Metal',18.4,28.3,244,276,4.92,6.25,12)
    sector('Metal',26.8,32.7,204,230,4.93,6.26,12)
    sector('Metal',26.8,30.5,230,244,4.93,6.26,6)
    sector('Metal',32.7,35.4,222,230,4.86,6.26,4)
    for r,a,b,n in [(32.7,172,222,25),(35.4,222,230,4),
                    (30.5,230,244,7),(28.3,244,276,16),
                    (26.8,204,244,19),(18.5,204,244,12)]:
        balustrade(r,a,b,6.26,n)
    for a,r1,r2 in [(222,32.7,35.4),(230,30.5,30.8),(244,28.3,30.5),
                    (204,18.5,26.8),(244,18.5,26.8)]:
        x,y=sw((r1+r2)*.5,a)
        box('Rail',x,y,6.71,r2-r1,.08,.74,radians(a))
        box('Aluminium',x,y,7.48,r2-r1,.09,.08,radians(a))
    # Sweep down beside the piazza. A longer tread after each flight.
    def slope(mat,r1,r2,start,end,z1,z2,d1,d2):
        # Continuous folded soffit, nosing and rail. Quads track the slope
        # of the stringer while the treads above stay horizontal.
        left,right=sw(r1,start),sw(r2,start)
        a,b=sw(r1,end),sw(r2,end)
        bot=[(*left,z1+d1),(*right,z1+d1),(*b,z2+d1),(*a,z2+d1)]
        top=[(*left,z1+d2),(*right,z1+d2),(*b,z2+d2),(*a,z2+d2)]
        face(mat,bot[::-1])
        face(mat,top)
        for j in (1,3):
            face(mat,[bot[j],bot[(j+1)%4],top[(j+1)%4],top[j]])
    a=230
    for i in range(36):
        h=6.26-(i+1)*(6.26-.09)/36
        b=a+(.86 if i not in (11,23) else 2.88)
        z=h+(6.26-.09)/36
        sector('Stone',30.76,35.17,a,b,h-.3,h)
        sector('Strip',30.84,35.11,b-.07,b+.02,h-.05,h+.011)
        slope('Metal',30.73,35.27,a,b,z,h,-1.37,-.19)
        for r in (30.8,35.18):
            slope('Aluminium',r-.105,r+.105,a,b,z,h,-1.4,.16)
            slope('Rail',r-.034,r+.034,a,b,z,h,.16,.51)
            slope('Frame',r-.055,r+.055,a,b,z,h,1.09,1.17)
            for j in range(3):
                u,v=sw(r,a+(b-a)*j/3)
                box('Frame',u,v,z+.64-(z-h)*j/3,.04,.04,1.02)
        a=b
    for r in [30.8,35.18]:
        pos=sw(r,230)
        box('Aluminium',*pos,5.62,.22,.22,1.73)
    for r,d in [(29,188),(31,211),(31,231),(18,198),(18,251),(27,266)]:
        x,y=sw(r,d)
        tube('Aluminium',x,y,.085,.74,4.9,24)
        tube('Frame',x,y,.085,.78,.17,24)
        for h in (1.65,3.25,4.81):
            tube('Metal',x,y,h,.747,.036,24)
    for r,a,b,n in [(16,188,260,14),(29.6,179,227,16),(24,247,269,5)]:
        for x,y in arc(-92,-22,r,a,b,n):
            tube('Frame',x,y,4.897,.171,.049,10)
            tube('Pin',x,y,4.891,.146,.011,10)
    # Reveal a dark threshold and the lighter metal return above it.
    box('Frame',-100.69,-32.69,.103,12.27,1.1,.015,-pi/4)
    box('Aluminium',-100.69,-32.69,4.88,12.27,1.1,.14,-pi/4)
    for i in range(13):
        v=(i-6)*.63
        tube('Pin',-100.72+v,-32.72-v,4.79,.081,.03,8)
    # Vertical bars and an overhanging soffit above the entrance.
    for i in range(17):
        x,y=-106+i*.75,-26-i*.75
        box('Frame',x,y,13.52,.089,.22,15.52,-pi/4)
    for i in range(13):
        x,y=sw(22,204+i*3.5)
        tube('Pin',x,y,21.27,.147,.08,8)

def lettering():
    door(-100,-32,-pi/4)
    door(8,-48,0)
    door(110,0,pi/2)
    sign('Starfield',*sw(29.72,225),25.91,14.2,5.3,-pi/4,29.72)
    sign('Starfield',8,-53.89,22.05,14.7,5.7)
    sign('Starfield',111.37,0,11.65,10.4,3.46,pi/2)
    for text,x,w in [('SHINSEGAE FACTORY STORE',-63.8,16.0),
                     ('ZARA',-48.5,3.7),('H&M',-43.5,3.0),('COS',-38,3.4),
                     ('STARBUCKS',-12.9,7.8),('HANSSEM',42,6.2)]:
        sign(text,x,-49.77,17.45,w,.72,material='Logo' if text=='H&M' else 'Frame')

def garden(x,y):
    # Brick garden edge with arched glazing and an open slatted shelter.
    h=47.65
    box('Stone',x,y,h+.055,49,31,.11)
    box('Brick',x,y+12,h+2.75,49,7,5.5)
    box('Roof',x,y+12,h+5.51,49.4,7.4,.28)
    for j in range(10):
        u=x-21.6+j*4.8
        a=arc(u,h+2.77,1.83,180,0,10)
        for i in range(10):
            p,b=a[i]
            q,t=a[i+1]
            face('Rail',[(p,y+8.45,h+.37),(q,y+8.45,h+.37),(q,y+8.45,t),(p,y+8.45,b)])
        box('Frame',u,y+8.4,h+2.35,.11,.2,4.52)
    for u,v,r in [(-14,-5,6),(14,-3,7),(1,1,4)]:
        tube('Plant',x+u,y+v,h+.11,r,.13,28)
        for i in range(19):
            t=rng.random()*2*pi
            k=rng.random()*.79*r
            tube('Plant',x+u+k*cos(t),y+v+k*sin(t),h+.24,rng.uniform(.3,.8),rng.uniform(.25,.81),7)
    for u,v in [(-15,4),(0,-10),(15,5)]:
        b=x+u
        d=y+v
        box('Deck',b,d,h+.21,10,4.7,.23)
        for i in (-4.6,4.6):
            for j in (-1.9,1.9):
                box('Frame',b+i,d+j,h+1.79,.15,.15,3.27)
        for i in (-1.88,1.88):
            box('Frame',b,d+i,h+3.29,9.8,.17,.23)
        for i in range(29):
            box('Wood',b-4.9+i*.35,d,h+3.46,.23,4.61,.11)
        for i in (-3,0,3):
            box('Deck',b+i,d,h+.79,2,.54,.38)
    for v in [-15.2,7.5]:
        for i in range(33):
            box('Frame',x-24+i*1.5,y+v,h+.65,.055,.055,1.24)
        box('Frame',x,y+v,h+1.23,48,.075,.11)

def roof():
    h=47.65
    for a,b in zip(UPPER,UPPER[1:]+UPPER[:1]):
        x,y=(a[0]+b[0])/2,(a[1]+b[1])/2
        w=hypot(a[0]-b[0],a[1]-b[1])
        box('Fin',x,y,h+.37,w+.05,.31,.77,atan2(b[1]-a[1],b[0]-a[0]))
    for x,y,w,d,t in [(-80,0,21,61,4.9),(-42,35,51,10,4.3),
                       (63,35,69,9,4.6),(67,-39,52,11,4.8),
                       (98,-6,14,34,5.3),(-19,-35,41,12,4.2)]:
        box('Metal',x,y,h+t/2,w,d,t)
        box('Roof',x,y,h+t,w+.28,d+.28,.34)
        for i in range(7):
            box('Frame',x,y-d/2-.09,h+1.35+i*.26,w*.85,.23,.15)
    # Group ducts with clearly separated exhaust grilles, fans and covers.
    for x,y,n in [(-107,3,3),(-104,-14,3),(-57,-26,3),(-56,0,4),
                  (-53,15,5),(-28,17,4),(23,-17,3),(50,21,5),
                  (82,19,3),(44,-22,4),(16,36,4),(76,-21,3)]:
        box('Metal',x,y,h+.21,n*4.6,7.6,.38)
        box('Fin',x,y-4.2,h+1.02,n*4.8,1.47,1.38)
        for j in range(n):
            u=x+(j-n*.5+.5)*4.6
            box('Roof',u,y,h+1.42,3.86,6.3,2.6)
            for k in (-1.42,1.42):
                tube('Aluminium',u,y+k,h+2.68,1.31,.31,10)
                tube('Shadow',u,y+k,h+2.98,1.18,.05,10)
                for t in (-pi/4,pi/4):
                    box('Frame',u,y+k,h+3.08,2.41,.12,.13,t)
            for i in range(4):
                box('Frame',u,y+3.18,h+1+i*.33,3.24,.14,.17)
    garden(60,-1.2)
    # A low monitor, not an independent tower.
    box('Aluminium',0,0,h+1.07,23.3,24.1,2.15)
    box('Rail',0,0,h+2.21,23.2,24,.18)
    for j in range(13):
        box('Aluminium',-11.6+j*23.2/12,0,h+2.37,.16,24.12,.21)
        box('Aluminium',0,-12+j*2,h+2.37,23.3,.11,.19)

def service_side():
    # The back-of-house side has more metal panels, fewer windows, dark
    # grille strips and a small canopy over the recessed service level.
    wall('Metal',[(-95,45.23),(102,45.22)],7.6,21.31,18,1.4)
    wall('Metal',[(-73,47.03),(53,46.88)],30.97,47.41,20,1.4)
    for i in (-73,-19,53):
        box('Shadow',i,45.6,13.49,1.24,1.49,15.7)
        box('Frame',i,46.82,25.91,1.24,.54,9.93)
    for x in [-62,-39,-17,19,42,65,87]:
        box('Shadow',x,44.12,2.42,14,.24,4.67)
        for j in range(8):
            box('Frame',x,44.31,.59+j*.5,14,.15,.18)
    box('Frame',0,46.21,5.21,202,4.32,.5)
    box('Aluminium',0,48.43,5.28,202,.12,.45)
    # Local west elevation is seen from the Hwaseo station approach.
    wall('Metal',[(-121.01,25),(-118.8,-4),(-119.5,-13),(-117,-13)],13.24,21.29,19)
    box('Frame',-118.7,-12.5,13.24,1.59,1.07,.11)
    box('Metal',-121.3,-3,5.7,6.7,41,1.12)
    for i in range(15):
        box('Frame',-124.4,-22+i*2.72,6.84,.066,.066,1.2)
        box('Aluminium',-121.48,-22+i*2.72,10.17,6.21,.1,.22)
    for i in range(6):
        box('Fin',-123.44,-21+i*7.2,8.29,.23,.23,3.95)
    box('Frame',-124.41,-3,7.41,.12,41,.11)
    box('Aluminium',-124.49,-3,10.24,.24,41,.33)
    box('Rail',-121.48,-3,10.31,6,41,.095)
    # Setbacks in the aluminium ribbon and steel edge reveal.
    for z in [23.04,25.13,27.18,29.4]:
        path=[(x*1.00038,y*1.0015)for x,y in UPPER]
        band('Frame',path,z,z+.033)

def plantings():
    def bush(x,y,r,z=.41):
        # Uneven convex crowns with soft-edged leaves in the albedo layer.
        rings=[]
        for level,rad in [(0,.79),(.48,1),(.98,.66)]:
            row=[]
            for i in range(7):
                k=2*pi*i/7
                f=r*rad*rng.uniform(.86,1.1)
                row.append((x+cos(k)*f,y+sin(k)*f,z+r*(level+rng.uniform(-.09,.09))))
            rings.append(row)
        for low,high in zip(rings,rings[1:]):
            for i in range(7):
                face('Plant',[low[i-1],low[i],high[i],high[i-1]])
        for i in range(7):
            face('Plant',[rings[-1][i-1],rings[-1][i],(x,y,z+r*1.28)])
    for x,y,w,d in [(-78,-59,15,2.2),(-57,-59,15,2.2),(74,-59,19,2.2),
                    (99,-59,19,2.2),(-124,-7,2,17),(-124,20,2,14),(119,21,2,14)]:
        box('Stone',x,y,.28,w,d,.39)
        box('Frame',x,y,.46,w-.25,d-.25,.052)
        box('Plant',x,y,.5,w-.37,d-.37,.07)
        length=max(w,d)
        for i in range(round(length)):
            a=i+.5-length*.5
            b=rng.uniform(-.33,.33)
            u,v=(a,b) if w>d else (b,a)
            bush(x+u,y+v,rng.uniform(.46,.81))
    # Low curved seat inside the stair sweep, separate from the door route.
    sector('Stone',25.1,26.29,237,250,.084,.48,10)
    sector('Deck',25.08,26.31,237,250,.48,.59,10)
    sector('Strip',25.05,25.12,237,250,.24,.31,10)

def camera(name,eye,target,lens):
    from mathutils import Vector
    data=bpy.data.cameras.new(name)
    data.lens=lens
    data.clip_end=1400
    ob=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(ob)
    ob.location=point(*eye)
    ob.rotation_euler=(Vector(point(*target))-ob.location).to_track_quat('-Z','Y').to_euler()
    return ob

def lighting():
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=18
    scene.cycles.use_denoising=False
    scene.render.resolution_x=1600
    scene.render.resolution_y=1000
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Suwon daylight')
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes['Background']
    bg.inputs[0].default_value=(.58,.76,1,1)
    bg.inputs[1].default_value=.91
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.camera=camera('Across Suseong-ro',(-148,-109,8.4),(-78,-37,26),25)
    camera('SW entrance',(-121,-51,1.76),(-100,-32,7.0),21)
    camera('Roof garden',(161,-126,138),(22,0,35),23)
    bpy.ops.object.light_add(type='SUN',location=(-85,-105,95))
    sun=bpy.context.object
    sun.data.energy=4.35
    sun.data.color=(1,.898,.77)
    sun.data.angle=.046
    sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
    for x,y,z,w in [(-100,-36,4.57,13),(6,-50,5.35,22)]:
        bpy.ops.object.light_add(type='AREA',location=point(x,y,z))
        area=bpy.context.object.data
        area.color=(1,.81,.58)
        area.energy=w*48
        area.shape='DISK'
        area.size=w*.5

def build():
    global KEYS,SCRIPT,SANS
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    SCRIPT=bpy.data.fonts.load('/usr/share/fonts/opentype/urw-base35/Z003-MediumItalic.otf')
    SANS=bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf')
    with TemporaryDirectory() as d:
        subprocess.run(['python3',__file__,'--textures',d],check=True)
        KEYS=materials(Path(d))
    shell()
    terrace()
    service_side()
    plantings()
    lettering()
    roof()
    mesh=bpy.data.meshes.new('Starfield Suwon shell')
    mesh.from_pydata(VERTS,[],FACES)
    for m in MATS.values():mesh.materials.append(m)
    mesh.polygons.foreach_set('material_index',INDICES)
    mesh.uv_layers.new(name='Map').data.foreach_set('uv',np.asarray(UV,dtype=np.float32).ravel())
    mesh.update()
    if mesh.validate(verbose=True):raise ValueError('Invalid geometry')
    ob=bpy.data.objects.new('Suwon | facade, terraces & roof',mesh)
    bpy.context.collection.objects.link(ob)
    bpy.context.view_layer.objects.active=ob
    ob.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(BASE.parent/'public/starfield.glb'),export_format='GLB',
                              export_cameras=False,export_lights=False,export_yup=True)
    lighting()
    bpy.ops.wm.save_as_mainfile(filepath=str(BASE/'Starfield.blend'),compress=True)

if __name__=='__main__':build()
