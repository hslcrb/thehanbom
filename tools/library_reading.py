"""4F reading steps at Starfield Suwon. Metres in Blender XYZ, ascending north.
Photos and measured vs estimated dimensions are documented in docs/library-reading.md.
"""
import bpy
from math import cos, sin, pi
from mathutils import Vector
from pathlib import Path
import inspect
import json
import random
import subprocess
import tempfile

PLAN = json.loads((Path(__file__).resolve().parents[1]/'library-reading.json').read_text())
STAIR = PLAN['stairs']
RUN, TOP = STAIR['run'], STAIR['top']
LOW, HIGH = STAIR['landing']
RISE = TOP/STAIR['count']
TREAD = 2*LOW/STAIR['count']
ROW = LOW/6
SEAT = TOP/12
LEFT, RIGHT = STAIR['left'], STAIR['right']


def paint(folder):
    """Original seamless floor maps, oak veneer, fabric, paper and geometric covers."""
    from PIL import Image, ImageDraw, ImageFont
    from pathlib import Path
    import numpy as np
    from math import sin, cos, pi
    import random
    folder = Path(folder)
    rng = np.random.default_rng(2451)
    rnd = random.Random(71)

    def noise(w,h,nx,ny):
        base = rng.standard_normal((ny,nx)).astype('f')
        return np.asarray(Image.fromarray(base).resize((w,h),3))

    def pixels(color, shade):
        data = np.array(color)+shade[:,:,None]
        return Image.fromarray(np.clip(data,0,255).astype('uint8'))

    def grain(w,h):
        # Cut along the board. Shift the fine fibres gently around growth rings.
        j,i = np.indices((h,w))
        y = j+noise(w,h,4,3)*1.15
        cut = np.cos(.35*y+np.sin(i*.012))*3+noise(w,h,8,h)*3
        center = rnd.uniform(-.45,1.4)*w
        k = np.sqrt(((i-center)*.16)**2+(j+h*.5)**2)
        cut += 4*np.cos(.61*k+noise(w,h,4,2)) + noise(w,h,5,11)*4
        return cut+noise(w,h,w,h)*2.85

    n = 1536
    parquet = Image.new('RGB',(n,n))
    for i in range(4):
        for j in range(4):
            a, b = i*384,j*384
            for k in range(8):
                z = grain(364,48)+rnd.uniform(-13,13)
                z[0] -= 19
                z[-1] += 6
                z[:,0] -= 21
                parquet.paste(pixels((151,104,69),z),(a+10,b+48*k))
            band = grain(384,20)
            band[0] -= 25
            band[-1] -= 21
            band[1] += 8
            band[:,0] -= 14
            band = pixels((135,91,59),band).transpose(Image.Transpose.ROTATE_90)
            parquet.paste(band.crop((10,0,20,384)), (a,b))
            parquet.paste(band.crop((0,0,10,384)), (a+374,b))
    parquet.save(folder/'Parquet.jpg',quality=87)

    n = 768
    y,x = np.indices((n,n))
    surface = noise(n,n,n,n)*5+noise(n,n,92,91)*1.9+noise(n,n,7,7)*1.2
    surface += rng.normal(0,3,(4,16))[y//192,x//48]
    surface[(x%48<2)|(y%192<2)] -= 59
    surface[(x%48==2)|(y%192==2)] += 11
    pixels((216,211,202),surface).save(folder/'Tile.jpg',quality=90)
    # Reflected light from the concealed strips, fading over the last 12 cm.
    glow = np.exp(-np.arange(96)[:,None,None]/22)
    ground = np.array([216,211,202])+surface[8:104,:,None]
    ramp = ground+glow*np.array([65,31,-8])
    Image.fromarray(np.clip(ramp,0,255).astype('uint8')).save(folder/'Wash.jpg',quality=91)
    warm = np.sqrt(glow)*np.array([250,196,129])
    Image.fromarray(np.broadcast_to(warm,(96,16,3)).astype('uint8')).save(folder/'Glow.jpg',quality=95)
    floor = noise(n,n,5,6)*3+noise(n,n,48,48)*1.9+noise(n,n,n,n)*3
    floor[(x%384==0)|(y%384==0)] -= 53
    pixels((222,218,209),floor).save(folder/'Stone.jpg',quality=78)
    pixels((168,112,65),grain(768,512)).save(folder/'Oak.jpg',quality=86)
    fleece = noise(256,256,256,256)*7+noise(256,256,87,87)*3
    pixels((164,150,124),fleece).save(folder/'Leather.jpg',quality=86)
    y,x = np.indices((128,192))
    light = np.exp(-((x-96)/123)**2-y/96)
    back = np.array([95,50,22])+np.array([150,108,58])*light[:,:,None]
    Image.fromarray(back.astype('uint8')).save(folder/'Niche.jpg',quality=87)

    # No scans, real book jackets, faces, event announcements or brand marks.
    # Use original decorative covers sized for physical 21 x 28 cm magazines.
    colors = ['#1a425c','#b84336','#f2e4c8','#5e8282','#e0ac4b','#131d31','#ab633a',
              '#f4ecdb','#6d8342','#91b6d3','#21273e','#df9279','#6e5764','#376457']
    atlas = Image.new('RGB',(1152,1152),'#eee5d5')
    fontpath = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'
    def words(draw,pos,value,size,color):
        font = ImageFont.truetype(fontpath,size,index=1)
        draw.text(pos,value,fill=color,font=font,anchor='mm')
    for k in range(48):
        bg = colors[k%len(colors)]
        fg = '#f6ecda' if k%len(colors) not in (2,4,7,9,11) else '#2f3340'
        cover = Image.new('RGB',(144,192),bg)
        d = ImageDraw.Draw(cover)
        title = ['공간','파도','정원','산책','기록','하루','여행','시선','건축','생활','예술'][k%11]
        words(d,(72,29),title,25+(k%4)*2,fg)
        for i in range(4):
            d.line((16,162+i*4,rnd.randint(68,121),162+i*4),fg)
        for j in range(4):
            c = colors[(k+3*j+4)%len(colors)]
            if k%7==3:
                d.polygon(((13,148-j*12),(74,55+j*11),(133,148-j*12)),c)
            elif k%7==4:
                d.arc((6+13*j,51+4*j,122+13*j,200+4*j),187,336,c,9)
            elif k%7==5:
                d.ellipse((12+j*29,62+31*(j%2),44+j*29,121+31*(j%2)),c)
            elif k%7==6:
                d.polygon([(14,149)]+[(x,78+j*17+19*sin(x*.063+j)) for x in range(14,130)]
                          +[(129,149)],c)
            elif k%7==0:
                d.ellipse((19+12*j,51+10*j,121-9*j,150-10*j),c)
            elif k%7==1:
                d.polygon(((14,153),(14,83+j*13),(45,54+j*19),(91,114+j*6),(130,66+18*j),(130,153)),c)
            else:
                d.rectangle((15+28*j,54+15*((j+k)%4),42+28*j,150),c)
        d.rectangle((110,159,132,179),'#f8f5e9')
        for i in (111,113,116,117,120,123,126,130):
            d.line((i,160,i,175),'#363337')
        atlas.paste(cover,((k%8)*144,(k//8)*192))
    atlas.save(folder/'Book.jpg',quality=89,subsampling=0)

    screen = Image.new('RGB',(800,450),'#1e3647')
    d = ImageDraw.Draw(screen)
    d.ellipse((501,-48,901,352),'#375869')
    d.ellipse((604,108,780,284),'#d69555')
    for j in range(4):
        line = [(x,310+j*38+45*sin(x*.01+j*1.6)) for x in range(800)]
        d.polygon(line+[(800,450),(0,450)],['#deb997','#8e8872','#578577','#486a63'][j])
    for i in range(42):
        x,y = rnd.randint(5,790),rnd.randint(5,312)
        if not (51<x<529 and 101<y<272):
            d.ellipse((x-2,y-2,x+2,y+2),'#ffefd5')
    words(d,(276,192),'별마당도서관',60,'#fff1d8')
    d.line((117,251,432,251),'#e4bf85',2)
    screen.save(folder/'Panel.jpg',quality=93,subsampling=0)


def materials():
    specs = {
        'Parquet': ('ffffff',.34), 'Stone': ('ffffff',.54), 'Tile': ('ffffff',.38),
        'Oak': ('ffffff',.43), 'Book': ('ffffff',.58), 'Leather': ('ffffff',.68),
        'Panel': ('ffffff',.52), 'Niche': ('ffffff',.53), 'Wash': ('ffffff',.38),
        'Brass': ('b68d5b',.27), 'Edge': ('695441',.42),
        'Glass': ('c9e3e3',.12), 'Light': ('ffe2b4',.35), 'Paper': ('e2d7c0',.71),
        'Dark': ('342d2b',.52), 'Ivory': ('f3eee4',.54), 'Steel': ('858079',.38),
        'Linen': ('6e747b',.92), 'Leaf': ('4f6937',.73), 'Sprout': ('84934b',.8),
        'Moss': ('93975e',.87), 'Forest': ('294631',.75), 'Soil': ('463829',.94)}
    result = {}
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['python3','-',tmp],check=True,text=True,
                       input=inspect.getsource(paint)+'\nimport sys\npaint(sys.argv[1])')
        for key,(hexcolor,rough) in specs.items():
            mat = bpy.data.materials.new('Reading'+key)
            mat.use_nodes = True
            tree = mat.node_tree
            node = tree.nodes['Principled BSDF']
            rgba = [(v/255)**2.2 for v in bytes.fromhex(hexcolor)]+[1]
            node.inputs['Base Color'].default_value = mat.diffuse_color = rgba
            node.inputs['Roughness'].default_value = rough
            if key in ('Brass','Steel'):
                node.inputs['Metallic'].default_value = .54
            if key=='Glass':
                node.inputs['Alpha'].default_value = .097
                mat.surface_render_method = 'BLENDED'
                mat.use_transparency_overlap = False
            if key=='Light':
                node.inputs['Emission Color'].default_value = rgba
                node.inputs['Emission Strength'].default_value = 2.25
            path = Path(tmp)/(key+'.jpg')
            if path.exists():
                image = bpy.data.images.load(str(path))
                image.name = 'Reading'+key+'.jpg'
                image.pack()
                tex = tree.nodes.new('ShaderNodeTexImage')
                tex.image = image
                tree.links.new(tex.outputs[0],node.inputs['Base Color'])
                if key=='Wash':
                    lamp = tree.nodes.new('ShaderNodeTexImage')
                    lamp.image = bpy.data.images.load(str(Path(tmp)/'Glow.jpg'))
                    lamp.image.name = 'ReadingGlow.jpg'
                    lamp.image.pack()
                    tree.links.new(lamp.outputs[0],node.inputs['Emission Color'])
                    node.inputs['Emission Strength'].default_value = .85
                if key in ('Panel','Book','Niche'):
                    tree.links.new(tex.outputs[0],node.inputs['Emission Color'])
                    node.inputs['Emission Strength'].default_value = {'Panel':.81,'Book':.072,'Niche':.52}[key]
            result[key] = mat
    return result


class Reading:
    """One baked object, indexed by position and batched by material on export."""
    def __init__(self):
        self.verts, self.faces, self.keys, self.uv = {}, [], [], []
        self.face_keys = set()
        self.rng = random.Random(483)
        self.frame()

    def frame(self, x=0.,y=0.,angle=0.):
        self.placement = x,y,cos(angle),sin(angle)

    def face(self, key, points, uv=None):
        x,y,c,s = self.placement
        tri = []
        for u,v,z in points:
            p = round(x+c*u-s*v,6),round(y+s*u+c*v,6),round(z,6)
            tri.append(self.verts.setdefault(p,len(self.verts)))
        # Adjacent kerbs and shelves share end caps.
        indices = tuple(sorted(tri))
        if indices in self.face_keys:
            return
        self.face_keys.add(indices)
        self.faces.append(tri)
        self.keys.append(key)
        if uv is None:
            if key in ('Tile','Oak','Leather','Parquet','Stone'):
                a,b,d = map(Vector, points[:3])
                normal = (b-a).cross(d-a)
                axis = max(range(3),key=lambda i:abs(normal[i]))
                scale = {'Tile':.96,'Oak':1.18,'Leather':.37,'Parquet':5.4,'Stone':2.4}[key]
                uv = [tuple(v[i]/scale for i in range(3) if i!=axis) for v in points]
            else:
                uv = [(0.,0.)]*len(points)
        self.uv.extend(uv)

    def box(self, key, x,y,z, w,d,h, slope=0):
        v = [(x+i*w/2,y+j*d/2,z+j*d*slope/2+k*h) for k in (0,1)
             for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        for ids in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.face(key,[v[i] for i in ids])

    def rect(self, key, x1,y1,x2,y2,z):
        self.face(key,[(x1,y1,z),(x2,y1,z),(x2,y2,z),(x1,y2,z)])

    def band(self, key, p,q):
        for i in range(len(p)):
            self.face(key,[p[i-1],p[i],q[i],q[i-1]])

    def rod(self, key, a,b,r,n=8, capped=False):
        a,b = Vector(a), Vector(b)
        axis = (b-a).normalized()
        u = axis.orthogonal().normalized()*r
        v = axis.cross(u)
        ring = [cos(i*2*pi/n)*u+sin(i*2*pi/n)*v for i in range(n)]
        p,q = [a+t for t in ring],[b+t for t in ring]
        self.band(key,p,q)
        if capped:
            self.face(key,p[::-1])
            self.face(key,q)

    def cushion(self,x,y,z,w,d=.44,h=.046,material='Leather'):
        def corners(shrink,height):
            pts = []
            r = .022
            for k,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
                for i in range(3):
                    a = k*pi/2+i*pi/4
                    pts.append((x+sx*(w/2-r)+(r-shrink)*cos(a),
                                y+sy*(d/2-r)+(r-shrink)*sin(a),z+height))
            return pts
        last = corners(.007,0)
        self.face('Edge',last[::-1])
        for inset,height in [(0,.008),(0,h-.007),(.009,h)]:
            new = corners(inset,height)
            self.band(material,last,new)
            last = new
        self.face(material,last)

    def cover(self, points):
        i = self.rng.randrange(48)
        x,y = (i%8)*144+4,(i//8)*192+4
        uv = [((x+136*u)/1152,1-(y+184*v)/1152) for u,v in ((0,1),(1,1),(1,0),(0,0))]
        self.face('Book',points,uv)

    def finish(self):
        palette = materials()
        mesh = bpy.data.meshes.new('Reading')
        mesh.from_pydata(list(self.verts), [], self.faces)
        keys = list(dict.fromkeys(self.keys))
        for key in keys:
            mesh.materials.append(palette[key])
        mesh.polygons.foreach_set('material_index',[keys.index(k) for k in self.keys])
        mesh.uv_layers.new().data.foreach_set('uv',[n for uv in self.uv for n in uv])
        mesh.update()
        obj = bpy.data.objects.new('Reading',mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def floor(h):
    # Matching longitudinal divider strips and laid crossboards in the public room.
    h.rect('Parquet',-15.75,-16.9,15.75,17.0,0.)
    for x0,x1 in [(-23,-15.75),(15.75,23)]:
        h.rect('Stone',x0,-26,x1,26,0.)
    for a,b in [(-26,-16.9),(17.,26.)]:
        h.rect('Stone',-15.75,a,15.75,b,0.)
    for sign in (-1,1):
        h.box('Brass',sign*15.75,.05,-.002,.019,33.9,.003)
        h.box('Brass',0,.05+sign*16.95,-.002,31.49,.019,.003)
    for y in (-6.52,-1.89):
        h.box('Brass',.675,y,0,.133,.202,.001)
        h.box('Edge',.675,y,.001,.106,.157,.001)
        h.box('Brass',.675,y,.002,.099,.15,.001)
        h.rod('Dark',(.675,y+.055,.003),(.675,y+.055,.0035),.007)


def riser(h,x1,x2,a,b,base,z):
    """A tiled top, vertical riser, narrow lip and recessed warm skirting light."""
    if abs(b-LOW)<.0001 or abs(b-RUN)<.0001 or abs(z-TOP/2)<.0001:
        h.rect('Tile',x1,a,x2,b,z)
    else:
        h.rect('Tile',x1,a,x2,b-.12,z)
        h.face('Wash',[(x1,b-.12,z),(x2,b-.12,z),(x2,b,z),(x1,b,z)],
               [(x1/.96,.014),(x2/.96,.014),(x2/.96,.993),(x1/.96,.993)])
    h.face('Tile',[(x1,a,base),(x2,a,base),(x2,a,z),(x1,a,z)])
    h.face('Tile',[(x1,a,0),(x1,a,z),(x1,b,z),(x1,b,0)])
    h.face('Tile',[(x2,a,0),(x2,b,0),(x2,b,z),(x2,a,z)])
    # The actual light is under the face. A thin emissive strip keeps the lit
    # edge visible in WebGL without a line of extra real-time point lights.
    h.face('Light',[(x1+.009,a-.001,base+.004),(x2-.009,a-.001,base+.004),
                    (x2-.009,a-.001,base+.021),(x1+.009,a-.001,base+.021)])


def outlet(h,x,y,z):
    h.box('Steel',x,y-.004,z-.059,.078,.01,.118)
    h.box('Ivory',x,y-.01,z-.053,.068,.005,.107)
    h.rod('Edge',(x,y-.012,z-.012),(x,y-.015,z-.012),.019,10,True)
    h.rod('Paper',(x,y-.015,z-.012),(x,y-.016,z-.012),.017,10,True)
    for dx in (-.007,.007):
        h.rod('Dark',(x+dx,y-.016,z-.012),(x+dx,y-.018,z-.012),.003,6,True)
    h.box('Dark',x,y-.014,z+.024,.017,.004,.006)


def paths(h):
    # 16 regular risers, level cross-aisle and another 16 risers along the glass.
    for lower,side in ((True,RIGHT),(False,RIGHT),(False,LEFT)):
        x1,x2 = side
        for i in range(STAIR['count']//2):
            a = (0 if lower else HIGH)+i*TREAD
            z = (0 if lower else TOP/2)+RISE*i
            riser(h,x1,x2,a,a+TREAD,z,z+RISE)
    h.rect('Tile',LEFT[0],LOW,RIGHT[1],HIGH,TOP/2)
    # Six broad reading tiers either side of the central landing. The short
    # inset steps shift sideways at each change of group, unlike the main lane.
    cuts = [None,(-.1,.79),None,None,(-1.70,-.81),(-1.70,-.81),
            (-1.69,-.8),None,(-4.2,-3.31),None,None,None]
    for i,gap in enumerate(cuts):
        base = SEAT*i
        x1,x2 = (LEFT[0] if i<6 else LEFT[1]),RIGHT[0]
        a = (0 if i<6 else HIGH)+(i%6)*ROW
        if gap:
            l,r = gap
            for j in range(3):
                riser(h,l,r,a+j*ROW/3,a+(j+1)*ROW/3,base+j*SEAT/3,base+(j+1)*SEAT/3)
            if l>x1:
                riser(h,x1,l,a,a+ROW,base,base+SEAT)
            riser(h,r,x2,a,a+ROW,base,base+SEAT)
        else:
            riser(h,x1,x2,a,a+ROW,base,base+SEAT)
    # Back wall under the 5F landing.
    h.face('Ivory',[(5.4,RUN,0),(-5.4,RUN,0),(-5.4,RUN,TOP),(5.4,RUN,TOP)])


def rails(h):
    box,rod = h.box,h.rod
    # Straight flights are bridged by horizontal intermediate glass panels.
    for sign in (-1,1):
        x = 5.322*sign
        for y0,y1,z0,z1 in ((0,LOW,0,TOP/2),(LOW,HIGH,TOP/2,TOP/2),(HIGH,RUN,TOP/2,TOP)):
            dy = y1-y0
            slope = (z1-z0)/dy
            # Perimeter fascia beneath a low solid white curb.
            verts = [(x+.075*sign,y0,0),(x+.075*sign,y1,0),(x+.075*sign,y1,z1),(x+.075*sign,y0,z0)]
            h.face('Ivory',verts if z0 else verts[:3])
            box('Ivory',x,(y0+y1)/2,(z0+z1)/2-.0,.152,dy,.245,slope)
            n = 4 if slope else 1
            for i in range(n):
                a,b = y0+i*dy/n,y0+(i+1)*dy/n
                az,bz = z0+i*(z1-z0)/n,z0+(i+1)*(z1-z0)/n
                h.face('Glass',[(x,a,az+.245),(x,b,bz+.245),(x,b,bz+1.31),(x,a,az+1.31)])
                rod('Steel',(x,a,az+.245),(x,a,az+1.31),.003,5)
                rod('Steel',(x,a,az+1.31),(x,b,bz+1.31),.006,6)
                y,z = (a+b)*.5,(az+bz)*.5
                rod('Edge',(x,y,z+.934),(x-sign*.086,y,z+.934),.012)
                rod('Edge',(x-sign*.086,y,z+.934),(x-sign*.086,y,z+1.017),.012)
                rod('Edge',(x-sign*.016,y,z+.934),(x+sign*.016,y,z+.934),.029,8,True)
            rod('Edge',(x-sign*.086,y0,z0+1.017),(x-sign*.086,y1,z1+1.017),.024,10,True)
        rod('Steel',(x,RUN,TOP+.245),(x,RUN,TOP+1.31),.004,5)
    # Interior guards lie south of the landing so visitors can cross all the way.
    for a,b in [(-4.73,-1.88),(-.57,1.67)]:
        y = LOW-.16
        for i in range(4):
            x = a+(b-a)*i/3
            rod('Edge',(x,y,TOP/2),(x,y,TOP/2+.53),.016)
            rod('Edge',(x,y,TOP/2),(x,y,TOP/2+.028),.043,8,True)
        for height,r in ((.15,.008),(.32,.008),(.53,.022)):
            rod('Edge',(a,y,TOP/2+height),(b,y,TOP/2+height),r,8,True)


def lamp(h,x,y,z):
    # Square reading shade on a thin cantilevered shelf with folded vertical back.
    box = h.box
    box('Oak',x,y-.016,z-.397,.282,.036,.546)
    h.cushion(x,y+.092,z+.132,.292,.503,.025,'Oak')
    for i in (-1,1):
        for j in (-1,1):
            box('Edge',x+i*.103,y-.019+j*.103,z+.156,.014,.014,.42)
    box('Light',x,y-.019,z+.356,.202,.202,.206)
    for height in (.353,.56):
        for i in (-1,1):
            box('Edge',x+i*.102,y-.019,z+height,.011,.206,.013)
            box('Edge',x,y-.019+i*.102,z+height,.206,.011,.013)
    for s in (-1,1):
        box('Steel',x+s*.144,y-.016,z-.191,.006,.033,.119)
        box('Ivory',x+s*.148,y-.016,z-.16,.004,.02,.036)


def globe(h,x,y,z,sign,height):
    # Goose-neck globe lights, supported by bronze poles on the tier margins.
    rod = h.rod
    rod('Brass',(x,y,z),(x,y,z+height),.031,10,True)
    rod('Brass',(x,y,z),(x,y,z+.044),.088,14,True)
    p = x,y,z+height-.245
    for k in range(13):
        t = pi*k/12
        q = (x+sign*.207*(1-cos(t)),y,z+height-.194+.283*sin(t))
        rod('Brass',p,q,.012,6)
        p=q
    cx,cz = p[0],p[2]-.154
    rod('Brass',p,(cx,y,cz+.126),.029,10,True)
    verts, rings = 14,9
    for i in range(rings):
        a = -pi/2+.018+(pi-.036)*i/(rings-1)
        ring = [(cx+.163*cos(a)*cos(j*2*pi/verts),y+.163*cos(a)*sin(j*2*pi/verts),cz+.163*sin(a))
                for j in range(verts)]
        if i:
            h.band('Light',previous,ring)
        else:
            h.face('Light',ring[::-1])
        previous=ring
    h.face('Light',ring)


def shrub(h,x,y,z,w=.97,d=.65):
    rng = h.rng
    h.box('Tile',x,y,z,w,d,.248)
    h.box('Soil',x,y,z+.248,w-.165,d-.16,.008)
    for i in range(35):
        x0 = x+rng.uniform(-.37,.37)*w
        y0 = y+rng.uniform(-.30,.30)*d
        z0 = z+.255
        length = rng.uniform(.21,.42)
        dx,dy = rng.uniform(-.14,.14),rng.uniform(-.106,.106)
        h.rod('Forest',(x0,y0,z0),(x0+dx,y0+dy,z0+length),.0038,4)
        for j in range(10):
            a = rng.uniform(0,2*pi)
            t = .17+.82*j/10
            u,v,m = x0+dx*t,y0+dy*t,z0+length*t
            r = rng.uniform(.055,.12)
            p,q = cos(a)*r,sin(a)*r
            rise = rng.uniform(.026,.088)
            tip = (u+p,v+q,m+rise)
            key = rng.choice(('Leaf','Forest','Sprout','Forest'))
            for s in (-.274,.274):
                side = (u+p*.49+q*s,v+q*.49-p*s,m+.61*rise)
                h.face(key,[(u,v,m),side,tip])


def bookshelf(h,x,y,z,n):
    """Two tiers of shallow cubbies, grouped spines and white lending labels."""
    w = n*.407
    box = h.box
    for i in range(3):
        box('Oak',x,y,z+i*.385,w,.338,.021)
    for k in range(n+1):
        box('Oak',x-w/2+k*.407,y,z,.02,.338,.789)
    box('Oak',x,y+.161,z+.018,w,.016,.76)
    for k in range(n):
        for row in range(2):
            center = x-w/2+(k+.5)*.407
            base = z+row*.385+.021
            count = h.rng.randrange(7,13)
            thickness = .023
            left = center+.173-count*thickness
            if h.rng.random()<.45:
                left = center-.173
            for i in range(count):
                a = left+i*thickness
                d = y-.083+h.rng.uniform(-.008,.008)
                top = base+h.rng.uniform(.198,.235)
                h.cover([(a,d,base),(a+.022,d,base),(a+.022,d,top),(a,d,top)])
                h.face('Paper',[(a,d,top),(a+.022,d,top),(a+.022,d+.148,top),(a,d+.148,top)])
                h.face('Paper',[(a,d-.001,base+.011),(a+.022,d-.001,base+.011),
                                (a+.022,d-.001,base+.063),(a,d-.001,base+.063)])
                if i in (0,count-1):
                    u = a if i==0 else a+.022
                    h.cover([(u,d,base),(u,d+.148,base),(u,d+.148,top),(u,d,top)])


def seating(h):
    for i,pads in enumerate((
            [(-4.19,1.08),(-1.08,.93),(-.1,.5),(2.62,1.14)],
            [(-4.63,.94),(-1.50,2.04),(1.57,1.13)],
            [(-4.59,.86),(-2.39,1.05),(1.55,1.14)],
            [(-4.34,1.08),(-2.66,1.05),(.22,2.16),(2.39,1.29)],
            [(-4.52,1.01),(.64,1.47),(2.34,1.26)],
            [(-3.41,1.57),(.26,1.73)],
            [(-3.64,.77),(1.96,1.39)],
            [(-3.41,1.06),(-1.31,1.94),(1.15,1.85)],
            [(-.19,1.22),(1.57,1.52)],
            [(-3.14,1.45),(-1.34,1.13),(1.85,1.1)],
            [(-2.83,1.34),(-.33,1.76),(1.87,1.36)],
            [(-2.47,1.43),(-.04,1.45),(1.58,.83)])):
        y = (0 if i<6 else HIGH)+(i%6)*ROW
        z = (i+1)*SEAT
        for center,w in pads:
            h.cushion(center,y+.264,z,w)
            outlet(h,center+.125,y,z-.212)
    for row,x in [(0,-.485),(1,-1.55),(3,2.16),(6,-3.54),(7,1.07),(8,2.01),(9,1.77)]:
        y = (0 if row<6 else HIGH)+(row%6)*ROW
        lamp(h,x,y,(row+1)*SEAT)
    for row,x,n in [(0,-2.89,3),(6,-2.39,2),(6,.088,4),(9,.059,2)]:
        y = (0 if row<6 else HIGH)+(row%6)*ROW
        bookshelf(h,x,y+.59,(row+1)*SEAT,n)
    for row,x in [(2,2.754),(4,-2.82),(5,2.173),(8,-2.34),(11,2.59)]:
        y = (0 if row<6 else HIGH)+(row%6)*ROW
        shrub(h,x,y+.429,(row+1)*SEAT)
    for x,y,z,height in (
        (-5.09,.38,SEAT,2.52),(-4.89,4.44,TOP/2,2.44),
        (3.165,4.45,TOP/2,2.48),(-3.97,7.75,SEAT*8,2.41),
        (3.195,7.75,SEAT*8,2.42),(-3.96,9.60,11*SEAT,2.25),
        (3.153,8.80,10*SEAT,2.25)):
        globe(h,x,y,z,1 if x<0 else -1,height)


def upright(h,x,y,z,w=.189,height=.246,side=-1):
    """Thin magazine, angled back, readable even when seen from a seated camera."""
    x0,x1 = x+side*w*.5,x-side*w*.5
    a = [(x0,y,z),(x1,y,z),(x1,y-side*.049,z+height),(x0,y-side*.049,z+height)]
    b = [(u,v-side*.017,t) for u,v,t in a]
    h.cover(a)
    h.band('Paper',a,b)
    h.face('Edge',b[::-1])


def niche(h,x,y,z,w,d,side):
    # Recess in the side of a magazine kiosk. The warm back and hidden
    # fluorescent slot provide the falloff visible under the shelf.
    y0 = y-side*d
    h.face('Niche',[(x+side*w/2,y0,z),(x-side*w/2,y0,z),
                    (x-side*w/2,y0,z+.367),(x+side*w/2,y0,z+.367)],
           [(0,0),(1,0),(1,1),(0,1)])
    for k in (-1,1):
        upright(h,x+k*w*.226,y-side*.123,z+.016,.181,.254,side)
    h.box('Light',x,y-side*.043,z+.352,w-.036,.013,.009)


def magazine_table(h,x,y,w,d,angle,has_rack):
    h.frame(x,y,angle)
    box,rod = h.box,h.rod
    box('Dark',0,0,.021,w-.13,d-.13,.105)
    for i in range(3):
        box('Oak',0,0,.107+i*.378,w,d,.03)
    for side in (-1,1):
        box('Oak',side*(w/2-(.201 if has_rack else .013)),0,.126,.026,d,.75)
        edge = w/2-.235
        for j in range(4):
            box('Oak',edge*(2*j/3-1),side*d*.331,.126,.026,d*.335,.75)
        for row in range(2):
            z = .129+row*.378
            for j in range(3):
                u = 2*edge*(j-1)/3
                niche(h,u,side*d*.5,z,2*edge/3,.377,side)
        # Slim, closed corners between the two banks of illuminated shelves.
        for s in (-1,1):
            box('Oak',s*(w/2-.118),side*(d/2-.013),.126,.217,.026,.75)
    if has_rack:
        # Exposed ends also display small volumes at the magazine islands.
        h.frame(x,y,angle+pi/2)
        for side in (-1,1):
            for k in range(3):
                box('Oak',(k-1)*.55,side*(w/2-.092),.126,.027,.184,.754)
            for i in range(2):
                for k in (-1,1):
                    upright(h,k*.256,side*(w/2-.057),.147+i*.378,.181,.252,side)
                box('Light',0,side*(w/2-.025),.475+i*.378,1.076,.017,.008)
        h.frame(x,y,angle)
    # A narrow central display spine between the two banks of reading material.
    if has_rack:
        box('Oak',-.29,0,.893,1.473,.038,.581)
        for i in range(3):
            box('Oak',-.29,0,.893+i*.277,1.52,.222,.023)
        for k in (-1,1):
            box('Oak',-.29+k*.744,0,.895,.028,.218,.573)
            for i in range(2):
                for j in range(7):
                    upright(h,-.29+.206*(j-3),k*.103,.92+i*.277,.192,.238,k)
            for j in range(9):
                for row in range(1 if j<6 else 2):
                    u = .242*(j-4)
                    v = k*(.424-.218*row)
                    z = .894
                    box('Paper',u,v,z,.209,.261,.013)
                    h.cover([(u+.104*a,v+.13*b,z+.0136) for a,b in
                             ((k,k),(-k,k),(-k,-k),(k,-k))])
        x0 = .787
    else:
        box('Oak',0,0,.893,2.05,.203,.1)
        # Freestanding dark reader displays with angled screens and cable slots.
        for k in (-1,1):
            for j in range(4):
                u,v = (j-1.5)*.519,.346*k
                box('Dark',u,v,.894,.164,.123,.016)
                rod('Steel',(u,v,.907),(u,v,.954),.018)
                box('Dark',u,v,.978,.235,.149,.012,-.86*k)
                h.cover([(u+.11*a,v+.063*b,.994-.054*b*k) for a,b in
                         ((k,k),(-k,k),(-k,-k),(k,-k))])
        x0 = .06
    z0 = .893 if has_rack else .993
    rod('Brass',(x0,0,z0),(x0,0,z0+.024),.115,16,True)
    rod('Brass',(x0,0,z0),(x0,0,z0+.212),.021,12)
    rod('Light',(x0,0,z0+.169),(x0,0,z0+.618),.157,26,True)
    rod('Brass',(x0,0,z0+.619),(x0,0,z0+.627),.046,16,True)
    for height in (.163,.613):
        rod('Brass',(x0,0,z0+height),(x0,0,z0+height+.008),.161,26)
    h.frame()


def stage(h,x,y,w,d,angle):
    h.frame(x,y,angle)
    box,rod = h.box,h.rod
    # The presentation platform, screen and open-frame back wall.
    box('Dark',0,.248,0,w-.15,d-.503,.316)
    box('Linen',0,.248,.316,w-.15,d-.503,.052)
    box('Oak',0,-1.264,0,w-.04,.513,1.18)
    for i in range(73):
        box('Oak',(i-36)*.075,-.996,.022,.042,.043,1.12)
    box('Light',0,-.965,1.126,w-.122,.012,.017)
    box('Dark',0,-1.182,1.154,3.31,.181,1.906)
    h.face('Panel',[(1.614,-1.09,1.213),(-1.614,-1.09,1.213),
                    (-1.614,-1.09,3.024),(1.614,-1.09,3.024)],
           [(0,0),(1,0),(1,1),(0,1)])
    for i in range(11):
        u = (i-5)*.542
        box('Edge',u,-1.279,1.171,.032,.302,2.796)
        if abs(u)<1.285: continue
        for j in range(4):
            if (i+j)%5==1:
                continue
            center = u-.271*(1 if u>0 else -1)
            if abs(center)<1.65:
                continue
            upright(h,center,-1.114,1.238+.456*j,.192,.251,1)
    for j in range(7):
        box('Edge',0,-1.28,1.184+.457*j,w-.09,.305,.034)
    # A low lounge chair, footstool, round side table and coffee table. Kept
    # empty: the geometry describes a presentation setup, not a current event.
    for u,v,width,depth in [(-.37,-.315,.796,.742),(.55,-.182,.655,.491)]:
        for s in (-1,1):
            for k in (-1,1):
                box('Dark',u+s*(width*.5-.073),v+k*(depth*.5-.072),.368,.034,.034,.284)
        h.cushion(u,v,.641,width,depth,.142,'Linen' if u<0 else 'Leather')
    h.cushion(-.37,-.649,.679,.811,.157,.514,'Linen')
    for sign in (-1,1):
        h.cushion(-.37+sign*.381,-.293,.68,.117,.673,.28,'Dark')
    rod('Oak',(-1.21,-.234,.871),(-1.21,-.234,.896),.216,18,True)
    for i in range(3):
        a = i*2*pi/3
        rod('Dark',(-1.21+.172*cos(a),-.234+.172*sin(a),.368),
            (-1.21+.13*cos(a),-.234+.13*sin(a),.875),.018)
    for i in (-1,1):
        for j in (-1,1):
            box('Dark',.018+i*.417,.623+j*.189,.368,.022,.022,.283)
    box('Oak',.018,.623,.651,.913,.439,.037)
    h.frame()


def reading_chair(h, x, y, z):
    """Wooden chair with a bowed back and a pale upholstered cushion."""
    box,rod = h.box,h.rod
    for s in (-1,1):
        for t in (-1,1):
            rod('Edge',(x+.226*s,y+.218*t,z),(x+.193*s,y+.178*t,z+.428),
                .017,6)
            if t==1:
                rod('Edge',(x+.193*s,y+.178,z+.415),
                    (x+.204*s,y+.223,z+.742),.018,6)
    box('Edge',x,y,z+.392,.421,.407,.035)
    h.cushion(x,y,z+.416,.447,.423,.054,'Ivory')
    # A light arc wraps around the outside of both rear uprights.
    for i in range(9):
        a = (i-4)*.285
        x0,y0 = x+.267*sin(a), y-.018+.268*cos(a)
        p = x0,y0,z+.713+.041*cos(a)
        if i:
            rod('Edge',q,p,.024,6,i in (1,8))
        q = p
        if i not in (0,8):
            ring = [(x+r*sin(a),y-.018+r*cos(a),z+height)
                    for r,height in ((.257,.614),(.279,.614),(.279,.75),(.257,.75))]
            if i>1:
                h.band('Edge',prev,ring)
            if i==1:
                h.face('Edge',ring[::-1])
            elif i==7:
                h.face('Edge',ring)
            prev = ring


def balcony_desk(h, x, y, angle, side):
    """Plan of a 5F reading recess, with its green bench facing the aisle."""
    h.frame(x,y,angle)
    box,z = h.box,TOP
    # The magazine box and the green seat share a recessed plinth.
    box('Edge',0,-.228,z,3.02,.52,.065)
    box('Oak',0,-.242,z+.065,3.10,.574,.277)
    box('Oak',0,-.021,z+.342,3.10,.132,.638)
    h.cushion(-side*.486,-.301,z+.342,2.123,.454,.102,'Moss')
    u = side*1.067
    box('Oak',u,-.313,z+.342,.966,.452,.212)
    box('Oak',u,-.313,z+.921,.966,.452,.059)
    for k in (-.461,0,.461):
        box('Oak',u+k,-.313,z+.554,.036,.452,.367)
    for k in (-1,1):
        niche(h,u+k*.231,-.538,z+.554,.424,.44,-1)
    # Opposite side has a light oak ledge, a line of power points and three chairs.
    box('Dark',0,.316,z+.641,3.014,.482,.077)
    box('Oak',0,.354,z+.718,3.10,.616,.048)
    for k in (-1,1):
        box('Edge',k*1.487,.342,z,.048,.55,.654)
    for i in (-1,0,1):
        a = i*.954
        box('Steel',a,.049,z+.819,.131,.012,.067)
        for t in (-1,1):
            h.rod('Dark',(a+.031*t,.053,z+.85),(a+.031*t,.061,z+.85),.019,8,True)
        reading_chair(h,a,.918+h.rng.uniform(-.053,.067),z)
    # Squared shade, brass foot and folded stem on top of the narrow panel.
    u = -side*1.196
    box('Brass',u,-.018,z+.98,.19,.13,.013)
    box('Brass',u,-.018,z+.993,.122,.087,.284)
    box('Light',u,-.018,z+1.277,.334,.234,.215)
    for t in (1.274,1.492):
        box('Paper',u,-.018,z+t,.337,.237,.005)
    h.frame()


def balcony(h):
    # Leave escalators and the approach to the public stair clear.
    for s in (-1,1):
        balcony_desk(h,9.1*s,18.45,0,s)
        for j in (-1,1):
            balcony_desk(h,14.6*s,3.5*j,-s*pi/2,j*s)


def build():
    hall = Reading()
    floor(hall)
    paths(hall)
    rails(hall)
    seating(hall)
    for i,desk in enumerate(PLAN['blockers'][:-1]):
        magazine_table(hall,*desk,has_rack=i in (1,2))
    stage(hall,*PLAN['blockers'][-1])
    balcony(hall)
    return hall.finish()
