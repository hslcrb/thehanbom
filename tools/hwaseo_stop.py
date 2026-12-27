"""Hwaseo passenger station, metric, run blender -b -t 6 -P tools/hwaseo_stop.py.
Uses Blender 4.3, Pillow, numpy, Noto Sans CJK. Plan © OpenStreetMap contributors
(ODbL). Extents and source links in docs/hwaseo-stop.md. No photo textures.
"""
from math import sin, cos, pi, dist
from pathlib import Path
from PIL import Image, ImageFont, ImageDraw
import bpy
from mathutils import Vector
import numpy as np

root = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rng = np.random.default_rng(154)
S, C = sin(.418), cos(.418)


def world(u, v, z):
    return (S*u+C*v, -C*u+S*v, z)


# Station local u increases toward Suwon. v increases eastwards.
def rail(side, u):
    if side < 0:  # way 770798671
        return -11.3877 + (u+112.658)*2.1722/221.0695
    return 10.07127 + (u+138.94416)*1.46711/210.6389  # 479463959


def edge(u):
    return rail(side,u)+side*1.74


def back(u):
    return -20.2551+(u+116.4024)*1.6535/224.75 if side < 0 else 21.24


def at_stop(d):
    # Convert d=-u in station.js into the .418-radian local basis.
    u = 2227.6912932693-d
    for _ in range(3):
        u = (2227.6912932693-d-sin(.038)*rail(side,u))/cos(.038)
    return u


mats, scale = {}, {}
def mat(key, rgb='ffffff', tex=None, size=4, metal=0, rough=.68, glow=0, alpha=1):
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    node = m.node_tree.nodes['Principled BSDF']
    color = [*(pow(x/255,2.2) for x in bytes.fromhex(rgb)), alpha]
    node.inputs['Base Color'].default_value = color
    node.inputs['Roughness'].default_value = rough
    node.inputs['Metallic'].default_value = metal
    if alpha < 1:
        node.inputs['Alpha'].default_value = alpha
        m.surface_render_method = 'BLENDED'
    if glow:
        node.inputs['Emission Color'].default_value = color
        node.inputs['Emission Strength'].default_value = glow
    if tex is not None:
        h,w,_ = tex.shape
        image = bpy.data.images.new(key,w,h,alpha=False)
        pixels = np.ones((h,w,4),dtype=np.float32)
        pixels[:,:,:3] = np.clip(tex[::-1]/255,0,1)
        image.pixels.foreach_set(pixels.ravel())
        image.pack()
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = image
        m.node_tree.links.new(t.outputs['Color'],node.inputs['Base Color'])
        if glow:
            m.node_tree.links.new(t.outputs['Color'],node.inputs['Emission Color'])
    mats[key],scale[key] = m,size


for name,hexcode in dict(ivory='d8d6cb', shadow='575c5a', seal='20272b', steel='939f9f',
                         turquoise='438e87', green='235856', hand='394641', orange='e3a32d',
                         red='aa3c37', blue='1e497c', wood='905d3b').items():
    mat(name,hexcode,metal=.27 if name=='steel' else .06,rough=.46)
mat('lamp','fffbe6',glow=1.5)
mat('glass','7aa3a5',alpha=.17,rough=.17)
mat('aqua','42878b',alpha=.71,rough=.22,metal=.14)
mat('windows','2f5459',rough=.21,metal=.28)
y,x = np.indices((256,256))
def noise(rgb,x=x,y=y):
    n = rng.normal(1,.047,x.shape)
    for k in (8,32,64):
        n += rng.normal(0,.023,(k,k))[y*k//256,x*k//256]
    return n[:,:,None]*rgb


for name,base,step,size in [('floor',[149,149,142],32,4), ('joint',[197,194,181],64,5),
                             ('brick',[135,83,67],16,1.4)]:
    t = noise(base)
    i = x+(y//16%2)*16 if name=='brick' else x
    w = 32 if name=='brick' else step
    t[(i%w==0)|(y%step==0)] *= .65
    t[(i%w==1)|(y%step==1)] *= 1.12
    mat(name,tex=t,size=size)
for name,base in [('canopy',[68,119,169]),('zinc',[161,174,174]),('soffit',[118,145,133])]:
    t = noise(base)*(1+.18*np.sin((x/8)*pi))[:,:,None]
    mat(name,tex=t,size=3,metal=.23,rough=.44)
t = noise([235,174,50])
r = (x%32-16)**2 + (y%32-16)**2
t[r<109] *= .54
t[(x%32-14)**2+(y%32-14)**2<88] *= 1.15
mat('tactile',tex=t,size=.47)
t = noise([132,166,149])
r = abs(x%64-32)+abs(y%64-32)
t[(x%64<2)|(y%64<2)|((r>=34)&(r<=35))|((r>=39)&(r<=40))] *= .52
mat('matting',tex=t,size=2.4)

# One packed atlas of our own type layouts. Each row contains a bilingual sign.
atlas = Image.new('RGB',(1024,1024))
draw = ImageDraw.Draw(atlas)
signs = {}
def label(key,lines,bg,fg):
    i = len(signs)
    signs[key] = i
    draw.rectangle([0,i*128,1023,i*128+127],fill=bg)
    for text,font_size,offset in lines:
        font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',font_size,index=1)
        draw.text((512,i*128+offset),text,fill=fg,anchor='mm',font=font)


for east in (False,True):
    places = '←   수원      P155           화서   P154        성균관대' if east else '←   성균관대         화서   P154          수원    P155'
    english = 'Suwon                         Hwaseo                    Sungkyunkwan Univ.' if east else 'Sungkyunkwan Univ.               Hwaseo                         Suwon'
    label('psd'+str(east),[(places,43,39),(english,25,92)],'#e1dfd4','#253952')
label('2',[('2     서울역  ·  청량리  ·  광운대    ↑',52,40),('Seoul Station          Cheongnyangni          Kwangwoon Univ.',25,94)],'#16417d','#ffffff')
label('1',[('1       병점   ·   천안   ·   신창       ↑',52,40),('Byeongjeom                Cheonan                Sinchang',25,94)],'#16417d','#ffffff')
label('exit',[('↑     나가는 곳      Exit',61,58)],'#f7b723','#18232b')
label('name',[('화    서    역',70,36),('H w a s e o   S t a t i o n',33,96)],'#1c3559','#fcfdf0')
label('warn',[('△     무리한 승차 금지',66,61)],'#f2b432','#412115')

mat('wayfinding',tex=np.array(atlas),glow=.27)

# Material batches, with just two extra moving batches for the west PSD leaves.
meshes = {k:([],[],[],[]) for k in ('Hwaseo P154','HwaseoPSDN','HwaseoPSDS')}
batch = 'Hwaseo P154'
def quad(name,p,uv=None):
    vs,fs,ms,uvs = meshes[batch]
    n = len(vs)
    vs.extend(world(*a) for a in p)
    fs.append(list(range(n,n+len(p))))
    ms.append(name)
    a,b = dist(p[0],p[1])/scale[name],dist(p[1],p[2])/scale[name]
    uvs.extend(uv or [(0,0),(a,0),(a,b),(0,b)][:len(p)])


def box(m,u,v,z,w,d,h,slope=0,dz=0):
    p = [(u+i*w*.5,v+j*d*.5+i*w*.5*slope,z+i*dz*.5)
          for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    q = [(a,b,c+h) for a,b,c in p]
    quad(m,p[::-1])
    quad(m,q)
    for i in range(4):
        quad(m,[p[i-1],p[i],q[i],q[i-1]])


def rod(m,a,b,r,n=6):
    a,b = Vector(a),Vector(b)
    axis = (b-a).normalized()
    x = axis.orthogonal().normalized()
    y = axis.cross(x)
    ring = [r*(x*cos(2*pi*i/n)+y*sin(2*pi*i/n)) for i in range(n)]
    for i,t in enumerate(ring):
        s = ring[i-1]
        quad(m,[a+s,a+t,b+t,b+s])


def face(key,u,v,z,w,h,du,dv):
    a,b = u-du*w/2,v-dv*w/2
    c,d = u+du*w/2,v+dv*w/2
    k = signs[key]
    top,bot = 1-(k+.025)/8,1-(k+.975)/8
    quad('wayfinding',[(a,b,z),(c,d,z),(c,d,z+h),(a,b,z+h)],[(0,bot),(1,bot),(1,top),(0,top)])


def panel(a,b,moving):
    # Widths over 1.5 m split into fixed individual emergency panels.
    u,w = (a+b)/2,b-a
    v = edge(u)+side*(.146 if moving else .061)
    for s in (-1,1):
        x = u+s*(w-.048)/2
        box('steel',x,v+s*(w-.048)*slope/2,1.414,.048,.068,2.17)
    for z,h in [(1.414,.094),(2.30,.064),(3.50,.084)]:
        box('seal',u,v,z,w-.096,.055,h,slope)
    quad('glass',[(a+.024,v-w*slope/2,1.50),(b-.024,v+w*slope/2,1.50),
                  (b-.024,v+w*slope/2,3.5),(a+.024,v-w*slope/2,3.5)])
    if not moving:
        box('steel',u,v,2.415,w-.09,.048,.071,slope)
    if moving:
        box('red',u,v,2.12,w-.094,.045,.065,slope)
        face('warn',u,v+side*.031,1.56,w-.13,.091,-side,-side*slope)


def screen_doors():
    global batch
    # Vehicle spacing is arc length. Project each opening onto the platform
    # 1.886 m off-centre, perpendicular to the carriage, not the map axes.
    head = at_stop(2320)
    offset = -side*(1.74+.146)*slope
    doors = [head+(i*20-o+offset)/(1+slope*slope)**.5
             for i in range(10) for o in (6.75,2.25,-2.25,-6.75)]
    a,b = doors[0]-2.16,doors[-1]+2.16
    u = (a+b)/2
    for z,h,d,m in [(3.584,.53,.29,'ivory'),(3.61,.025,.31,'blue'),(4.114,.08,.325,'steel')]:
        box(m,u,edge(u)+side*.13,z,b-a,d,h,slope)
    for u,t in ((a,-1),(b,1)):
        end = (-116.4 if side<0 else -104.24) if t<0 else (108.34 if side<0 else 111.13)
        # End railings beyond the 40 pairs of leaves.
        x = (u+end)*.5
        for h in (1.71,2.08,2.46):
            box('steel',x,edge(x)+side*.165,h,abs(end-u),.052,.047,slope)
        for x in np.linspace(u,end,7):
            box('steel',x,edge(x)+side*.165,1.41,.069,.092,1.09)
        box('steel',end,edge(end)+side*1.35,2.43,.06,2.44,.064)
        box('steel',end,edge(end)+side*2.54,1.41,.067,.067,1.08)
    for center in doors+[b+.65]:
        p = center-.65
        n = max(1,round((p-a)/1.29))
        for j in range(n):
            panel(a+(p-a)*j/n,a+(p-a)*(j+1)/n,False)
        if center>b:
            break
        for sign in (-1,1):
            if side<0:
                batch = 'HwaseoPSDN' if sign<0 else 'HwaseoPSDS'
            panel(center+(sign-1)*.325,center+(sign+1)*.325,True)
            batch = 'Hwaseo P154'
        face('psd'+str(side>0),center,edge(center)+side*.285,3.675,1.88,.32,-side,-side*slope)
        face('name',center,edge(center)-side*.022,3.682,1.65,.31,side,side*slope)
        box('red',center,edge(center)+side*.3,3.652,.32,.046,.033)
        box('tactile',center,edge(center)+side*.874,1.411,1.27,.47,.018,slope)
        a = center+.65


def canopy():
    # Slight folded V, with exposed rafters under the blue corrugated sheets.
    start = -89 if side<0 else -75
    end = 101
    length = end-start
    for q in (-1,1):
        v0,v1 = 3.87,3.87+q*3.49
        for m,z in [('canopy',5.45),('soffit',5.356)]:
            quad(m,[(start,edge(start)+side*v0,z),(end,edge(end)+side*v0,z),
                    (end,edge(end)+side*v1,z+.31),(start,edge(start)+side*v1,z+.31)])
        mid = (start+end)*.5
        box('turquoise',mid,edge(mid)+side*v1,5.55,length,.095,.214,slope)
        box('green',mid,edge(mid)+side*(3.87+q*.51),5.065,length,.11,.355,slope)
        box('steel',mid,edge(mid)+side*(3.87+q*1.84),5.17,length,.18,.18,slope)
    for i in range(32):
        u=start+(i+.5)*length/32
        v=edge(u)+side*3.87
        box('turquoise',u,v,1.41,.274,.29,3.72)
        if i%6==3:
            for k in range(3):
                box('orange' if k!=1 else 'seal',u,v,2.47+k*.087,.28,.294,.086)
        box('green',u,v,1.41,.36,.37,.12)
        rod('steel',(u+.19,v,1.47),(u+.19,v,5.24),.056)
        box('green',u,v,5.032,.15,6.98,.126)
        for q in (-1,1):
            rod('turquoise',(u,v,4.98),(u,v+q*3.45,5.42),.105,4)
        box('lamp',u+1.86,v-side*1.84,5.126,2.65,.126,.047,slope)
        if i%5==2:
            exit_sign=i<4
            box('orange' if exit_sign else 'blue',u,v-side*1.5,4.204,.104,2.09,.522)
            for s in (-1,1):
                face('exit' if exit_sign else ('2' if side<0 else '1'),u+s*.057,v-side*1.5,
                     4.22,2.06,.485,0,s)
                box('steel',u,v-side*1.50+s*.79,4.726,.032,.036,.362)
        if i%6==3:
            # Back-to-back wooden benches at alternate bays.
            for q in (-1,1):
                box('steel',u+2.72+q*.91,v,1.42,.12,.76,.39)
            for j in range(8):
                box('wood',u+2.72,v+(j-3.5)*.12,1.805,2.61,.108,.067)
            box('wood',u+2.72,v,1.876,2.61,.081,.38)


def arch(a,b,v,r,h0,h1,m,beams='steel'):
    """Barrel vault between two sections with an optional step in height."""
    def section(u,z,t):
        return (u,v+r*cos(t),z+r*.7*sin(t))
    for i in range(12):
        t0,t1 = i*pi/12,(i+1)*pi/12
        quad(m,[section(a,h0,t0),section(a,h0,t1),section(b,h1,t1),section(b,h1,t0)])
    n = max(1,round(abs(b-a)/2.28))
    for j in range(n+1):
        u,z = a+(b-a)*j/n, h0+(h1-h0)*j/n
        for i in range(12):
            t0,t1 = i*pi/12,(i+1)*pi/12
            quad(beams,[section(u-.034,z+.028,t0),section(u-.034,z+.028,t1),
                        section(u+.034,z+.028,t1),section(u+.034,z+.028,t0)])


def stairs():
    # Keep >1.8 m between the railway-side stair wall and the platform edge.
    # Paired stairs to the bridge, next to the direct gates on platform level.
    top = -116.4 if side<0 else -104.24
    base = -89 if side<0 else -75
    v = edge(top)+side*4.23
    g = v+side*3.59
    floor = 1.41
    for i in range(4):
        a = top+i*(base-top)*.25
        b = a+(base-top)*.25
        d = (b-a)*.74
        for j in range(10):
            box('joint',a+d*(j+.5)/10,v,floor,d/10,3.84,(40-10*i-j)*.17)
            box('steel',a+d*(j+.96)/10,v,8.213-(i*10+j)*.17,.042,3.8,.012)
        if i!=3:
            box('joint',(a+d+b)/2,v,floor,b-a-d,3.84,(30-10*i)*.17)
        for x,y,h,k in ((a,a+d,8.21-i*1.7,6.51-i*1.7),(a+d,b,6.51-i*1.7,6.51-i*1.7)):
            u = (x+y)*.5
            box('joint',u,v,(h+k)*.5+3.27,y-x,4.37,.27,0,k-h)
            for s in (-1,1):
                wall = v+s*1.99
                if s!=side:
                    box('ivory',u,wall,.04,y-x,.18,min(h,k)+.67)
                box('ivory',u,wall,(h+k)*.5-.98,y-x,.18,2.04,0,k-h)
                box('windows',u,wall,(h+k)*.5+1.06,y-x,.14,2.21,0,k-h)
                box('ivory',x,wall,h-.07,.23,.31,3.42)
                rod('steel',(x,wall-.15*s,h+.85),(y,wall-.15*s,k+.85),.047)
                rod('green',(x,wall,h+1.75),(y,wall,k+1.75),.038)
            box('lamp',u,v,(h+k)*.5+3.21,(y-x)*.64,.089,.064,0,k-h)
    # Covered level passage and metal fare gates (visible only).
    arch(top,base,g,1.56,4.43,4.43,'canopy','green')
    box('joint',(top+base)*.5,g,-.39,base-top,3.11,1.795)
    box('tactile',(top+base)*.5,g,1.411,base-top,.29,.018)
    for i in range(14):
        u=top+(base-top)*i/14
        box('green',u,g+side*1.495,2.55,.073,.106,1.89)
    for dc in (-1,1):
        wall = g+dc*1.49
        box('ivory',(top+base)*.5,wall,1.41,base-top,.134,1.16)
        box('windows',(top+base)*.5,wall,2.56,base-top,.067,1.88)
        box('green',(top+base)*.5,wall,3.34,base-top,.14,.08)
        rod('steel',(top,wall-.17*dc,2.33),(base,wall-.17*dc,2.33),.041)
    for j in range(4):
        t = g+(j-1.5)*.85
        box('steel',top+6,t,1.41,1.29,.264,.914)
        box('seal',top+6,t,2.324,1.29,.263,.095)
        box('blue',top+6.66,t,2.18,.034,.20,.18)
        box('ivory',top+6.66,t,1.58,.034,.19,.53)
        box('lamp',top+6.68,t,2.25,.008,.09,.036)
    box('ivory',top+.17,g,1.41,.29,3.8,6.03)
    for u,key in ((base+.16,'exit'),(top+7.11,'2' if side<0 else '1')):
        box('orange' if key=='exit' else 'blue',u,g,3.89,.131,2.36,.46)
        face(key,u+.071,g,3.9,2.33,.44,0,1)
        box('steel',u,g,4.35,.04,.04,1.34)


for side in (-1,1):
    slope = rail(side,1)-rail(side,0)
    a,b = (-116.4,108.34) if side<0 else (-104.24,111.13)
    p = [(a,edge(a)),(b,edge(b)),(b,back(b)),(a,back(a))]
    for k in range(4):
        x,y1 = p[k-1]
        u,v = p[k]
        quad('shadow',[(x,y1,-.69),(u,v,-.69),(u,v,1.4),(x,y1,1.4)])
    quad('floor',[(x,v,1.41) for x,v in (p if side>0 else p[::-1])])
    mid = (a+b)/2
    box('joint',mid,edge(mid)+side*.151,1.098,b-a,.30,.315,slope)
    start = -89 if side<0 else -75
    ss = (back(b)-back(a))/(b-a)
    center = (start+b)*.5
    if side>0:
        box('matting',center,edge(center)+side*5.35,1.411,b-start,2.42,.006,slope)
    if side<0:
        box('brick',center,back(center)+.071,1.41,b-start,.214,1.24,ss)
        box('joint',center,back(center)+.071,2.65,b-start,.27,.085,ss)
        for i in range(4):
            box('hand',center,back(center)+.071,2.86+i*.21,b-start,.035,.032,ss)
    else:
        box('tactile',center,back(center)-.43,1.411,b-start,.305,.017,ss)
        for i in range(3):
            box('steel',center,back(center)-.13,1.72+i*.37,b-start,.047,.047,ss)
    for u in np.linspace(start,b,74):
        box('hand' if side<0 else 'steel',u,back(u)-side*.09,1.41,.061,.071,2.16 if side<0 else 1.09)
    screen_doors()
    canopy()
    stairs()


# Elevated hall. Two distinct gables and steps in the footprint (way 479479094).
def hall(a,b,c,d):
    u,v = (a+b)*.5,(c+d)*.5
    box('joint',u,v,7.48,b-a,d-c,.73)
    box('ivory',u,v,8.21,b-a,d-c,1.27)
    box('windows',u,v,9.48,b-a-.08,d-c-.07,1.91)
    box('joint',u,v,11.39,b-a+.24,d-c+.29,.41)
    for i in (-1,1):
        wall = v+i*(d-c)*.5
        for x in np.linspace(a+.12,b-.12,13):
            box('green',x,wall,9.48,.075,.091,1.91)
        box('green',u,wall,10.58,b-a,.11,.06)
        fac = u+i*(b-a)*.5
        for y1 in np.linspace(c+.06,d-.06,13):
            box('green',fac,y1,9.48,.088,.067,1.91)
        box('green',fac,v,10.56,.095,d-c,.067)
        for t in (-1,1):
            box('ivory',u+t*(b-a-.42)*.5,wall,7.49,.44,.36,3.94)
        y1 = wall+i*.38
        quad('zinc',[(a-.35,v,13.23),(b+.35,v,13.23),(b+.35,y1,11.8),(a-.35,y1,11.8)])
        quad('ivory',[(fac,v,13.23),(fac,y1,11.80),(fac,v,11.80)])
        rod('steel',(a-.35,y1,11.78),(b+.35,y1,11.78),.114)
        rod('steel',(fac+i*.34,v,13.23),(fac+i*.34,y1,11.78),.104)
    for x in (a+.56,b-.56):
        for v in (c+.4,d-.4):
            if abs(v)>12.5 or abs(v)<2.5:
                box('joint',x,v,-.47,.66,.63,7.96)


hall(-126.42,-116.4,-20.20,1.51)
hall(-126.66,-104.24,1.51,21.24)
box('joint',-132.57,20.0,7.48,11.83,4.47,.73)
box('windows',-132.57,20.0,8.21,11.83,4.47,3.17)
box('joint',-132.57,20.0,11.38,11.83,4.47,.30)
for u in np.linspace(-138.36,-126.96,8):
    box('ivory',u,17.77,8.2,.18,.18,3.25)
for v in (-20.65,21.70):
    u = -121.45 if v<0 else -116
    for q in (-1,1):
        box('steel',u+q*3.68,v,11.58,.152,.14,2.77)
    # Blue raised lettering and a smaller English name on truss supports.
    for h in (12.16,13.29):
        box('steel',u,v,h,8.51,.085,.083)
    font = bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
    sign = 1 if v>0 else -1
    for line,h,size in [('화   서   역',13.79,1.72),('Hwaseo Station',12.62,.69)]:
        curve=bpy.data.curves.new(line,'FONT')
        curve.body,curve.font,curve.align_x,curve.align_y = line,font,'CENTER','CENTER'
        curve.size,curve.extrude,curve.resolution_u = size,.049,3
        curve.materials.append(mats['blue'])
        obj=bpy.data.objects.new(line,curve)
        bpy.context.collection.objects.link(obj)
        obj.rotation_euler=(pi/2,0,.418+sign*pi/2)
        obj.location=world(u,v+sign*.16,h)
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        bpy.ops.object.convert(target='MESH')
        obj.select_set(False)


def entrance(side,v,north,landing,south):
    """Arched translucent cover on the two street stair flights."""
    a,b = landing-2.48,landing+2.48
    for start,end,low,high in [(north,a,.14,8.21),(a,b,8.21,8.21),(b,south,8.21,.14)]:
        direction = 1 if low<high else -1
        width = end-start
        u,h = (start+end)*.5,(low+high)*.5
        if low!=high:
            for i in range(46):
                x = start+width*(i+.5)/46
                z = low+(high-low)*(i+.5)/46
                box('joint',x,v,z-.47,width/46,4.06,.53)
        box('ivory',u,v,h-.98,width,4.22,.77,0,high-low)
        for q in (-1,1):
            y1=v+q*2.03
            box('joint',u,y1,h-.28,width,.19,1.34,0,high-low)
            box('aqua',u,y1,h+1.06,width,.089,1.30,0,high-low)
            box('green',u,y1,h+2.36,width,.105,.092,0,high-low)
            rod('steel',(start,y1-.14*q,low+.83),(end,y1-.14*q,high+.83),.05)
            n = max(1,round(width/2.28))
            for x,z in zip(np.linspace(start,end,n+1),np.linspace(low,high,n+1)):
                box('turquoise',x,y1,z+1.05,.07,.11,1.36)
        arch(start,end,v,2.13,low+2.44,high+2.44,'aqua')
        if low!=high:
            box('joint',u,v,-.47,.71,3.42,h-.45)
            box('joint',u+width*.29*direction,v,-.47,.71,3.42,h+1.88)
    for u,sign in ((north,-1),(south,1)):
        x = u-sign*.91
        box('blue',x,v,2.72,.113,2.39,.43)
        face('name',x+sign*.061,v,2.735,2.21,.395,0,sign)
        box('green',x,v,3.15,.043,.049,.93)
    box('joint',landing,v,-.45,3.99,4.11,8.67)
    box('ivory',landing,(v+side*19.7)/2,7.48,4.95,abs(v)-19.5,.73)
    box('windows',landing,(v+side*19.7)/2,8.21,4.88,abs(v)-19.5,2.75)
    box('zinc',landing,(v+side*19.7)/2,10.96,5.13,abs(v)-19.45,.34)
    box('windows',landing-7.58,side*21.61,-.57,3.41,3.24,12.34)
    box('joint',landing-7.58,side*21.61,11.77,3.51,3.35,.48)
    for x in (landing-9.24,landing-7.58,landing-5.92):
        box('green',x,side*23.23,.02,.12,.132,11.75)


entrance(-1,-24.91,-148.24,-121.5,-90.4)
entrance(1,26.67,-148.62,-119.6,-74.68)

# A planted strip between the two sets of tracks, as seen from the footbridge.
foliage = noise([64,97,54])
foliage *= rng.normal(1,.23,(256,256,1))
mat('foliage',tex=foliage,size=3)
mat('grass',tex=noise([110,132,70]))
box('grass',3,.73,-.17,190,6.11,.303,.007)


def bush(u,v,h,radius,height):
    def ring(r,i):
        t=2*pi*i/8+.23*r
        ra=radius*rng.uniform(.68,1.31)*[.68,.99,.78,.001][r]
        z=height*[-.01,.42,.82,.98][r]*(rng.uniform(.75,1.12) if r<3 else 1)
        return u+ra*cos(t),v+ra*sin(t),h+z
    p=[[ring(r,i) for i in range(8)] for r in range(4)]
    for r in range(3):
        for i in range(8):
            quad('foliage',[p[r][i-1],p[r][i],p[r+1][i],p[r+1][i-1]])


for i in range(168):
    u=rng.uniform(-90,94)
    v=.74+u*.007+rng.choice([-1,1])*rng.uniform(1.47,2.47)
    bush(u,v,.014,rng.uniform(.66,1.18),rng.uniform(.84,1.71))
for i in range(13):
    u,v=rng.normal(53,.88),rng.normal(1,.59)
    bush(u,v,rng.uniform(0,1.24),rng.uniform(.84,1.56),rng.uniform(1.88,3.04))


for name,(vertices,faces,material_names,uv) in meshes.items():
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    used=list(dict.fromkeys(material_names))
    for key in used:
        mesh.materials.append(mats[key])
    mesh.polygons.foreach_set('material_index',[used.index(m) for m in material_names])
    mesh.uv_layers.new().data.foreach_set('uv',np.asarray(uv,dtype=np.float32).ravel())
    bpy.context.collection.objects.link(bpy.data.objects.new(name,mesh))

scene=bpy.context.scene
scene.world=bpy.data.worlds.new('Spring morning')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.56,.71,.88,1)
bpy.ops.object.light_add(type='SUN',location=world(32,62,85))
sun=bpy.context.object
sun.rotation_euler=Vector(world(-32,-62,-85)).to_track_quat('-Z','Y').to_euler()
sun.data.energy=3.7
sun.data.angle=.064


def camera(name,eye,target,lens):
    bpy.ops.object.camera_add(location=world(*eye))
    cam=bpy.context.object
    cam.name=name
    cam.rotation_euler=(Vector(world(*target))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    return cam


camera('East stairs',(-23,90,42),(-95,2,6),39)
camera('Northbound', (148,-8.85,3.08),(-5,-11,3.4),32)
scene.camera=camera('Platform 2',(5.22,-14.844,3.14),(.7,-12.023,3.17),19)
scene.render.engine='CYCLES'
scene.cycles.samples=18
scene.cycles.use_denoising=False
scene.render.resolution_x,scene.render.resolution_y=1440,810
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(root/'tools/HwaseoStop.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'public/hwaseo-stop.glb'),export_image_format='JPEG',
                          export_jpeg_quality=91,export_cameras=False,export_lights=False)
