"""Hanbom main stair hall. Metres, Z up, Y towards the fields. See docs/school-stairs.md."""
from math import sin, cos, pi
from pathlib import Path
import inspect
import random
import subprocess
import tempfile
import bpy
from mathutils import Vector

# Distances to the nosings at both doorways, measured along campus Y.
SOUTH, NORTH = 4.4, 8.6
RUN = NORTH-SOUTH
FLOORS = ((.8, 3.12, 5.44, 14), (5.44, 7.26, 9.08, 11))


def paint(path):
    """Generate original tileable aggregate, joinery and graphics, without photos."""
    from PIL import Image, ImageDraw
    from pathlib import Path
    import numpy as np
    import random
    from math import sin, cos, pi
    path = Path(path)
    rng = np.random.default_rng(7113)
    rnd = random.Random(211)

    def grain(im, layers):
        w, h = im.size
        shade = 0
        for nx, ny, amount in layers:
            source = Image.fromarray(rng.normal(0, amount, (ny, nx)).astype('f'))
            shade = shade + np.asarray(source.resize((w, h), 3))
        return Image.fromarray(np.clip(np.asarray(im)+shade[:, :, None], 0, 255).astype('uint8'))

    n = 1024
    mix = Image.new('RGB', (n, n), '#d8cebb')
    draw = ImageDraw.Draw(mix)
    for count, size in ((33000, 2.3), (11800, 4.0), (4500, 6.9)):
        for _ in range(count):
            x, y = rnd.randrange(n), rnd.randrange(n)
            stone = rnd.choice(('#b2a393', '#7f776b', '#f1ebde', '#473f38', '#c1af92',
                                '#a1927c', '#898277', '#706456', '#a39583', '#635e59'))
            sides = rnd.randrange(4, 8)
            radius = size*rnd.uniform(.49, 1.19)
            angle, stretch = rnd.random()*pi, rnd.uniform(.49, 1)
            pts = []
            for k in range(sides):
                a = (k+rnd.uniform(-.26, .26))*2*pi/sides
                r = radius*rnd.uniform(.64, 1.12)
                u, v = cos(a)*r, sin(a)*r*stretch
                pts.append((x+cos(angle)*u-sin(angle)*v, y+sin(angle)*u+cos(angle)*v))
            for dx in (0, n if x < 10 else -n) if min(x,n-x) < 10 else (0,):
                for dy in (0, n if y < 10 else -n) if min(y,n-y) < 10 else (0,):
                    draw.polygon([(u+dx,v+dy) for u,v in pts], stone)
    grain(mix, [(n, n, 5), (160, 160, 3)]).save(path/'Granite.jpg', quality=86)

    atlas = Image.new('RGB', (1536, 1024), '#dbd3c2')
    for x, color in [(0,'#bbaa94'), (512,'#6e4833')]:
        wood = grain(Image.new('RGB', (512, 768), color),
                     [(19, 3, 6), (421, 8, 4), (451, 114, 3), (512, 768, 3)])
        atlas.paste(wood, (x,0))
    atlas.paste(grain(Image.new('RGB',(512,512),'#ebeae0'),
                      [(512,512,3), (181,147,2), (8,5,3)]), (1024,0))
    mat = Image.new('RGB',(1536,100),'#373a3e')
    d = ImageDraw.Draw(mat)
    for direction in (-1,1):
        for x in range(-160,1700,34):
            for y,c in ((0,'#292c2e'), (1,'#484d50')):
                d.line((x,y,x+direction*144,100+y),c)
    for _ in range(105):
        x,y = rnd.randrange(1536),rnd.randrange(100)
        d.ellipse((x,y,x+rnd.randrange(1,5),y+2),'#24262a')
    atlas.paste(grain(mat, [(1536,100,6),(240,12,5)]), (0,768))

    # Original abstract landscape miniatures for the frames and two tall banners.
    d = ImageDraw.Draw(atlas)
    for i in range(4):
        x = 1024+128*i
        bg = ['#f6dd99','#66a2a7','#1662ac','#d8e3d7'][i]
        d.rectangle((x,512,x+127,767), bg)
        d.ellipse((x+36,548,x+91,603), '#f7f1c7' if i!=3 else '#cf7850')
        for j,c in enumerate(('#e79b64','#617788','#2d7266','#203f5a')):
            pts = [(x+k,618+25*j+19*sin(k*.031+1.2*i+2*j)) for k in range(128)]
            d.polygon([(x,767)]+pts+[(x+127,767)], c)
        for k in (0,1,2,3):
            y = 546+k*18
            d.line((x+15,y,x+24,y+3,x+34,y-1),'#fffbed',2)
    for i,c in enumerate(('#edc38c','#67b4c6','#99c5ba','#e8b18b')):
        x, y = i%2*768, 868+i//2*78
        d.rectangle((x,y,x+767,y+77), c)
        for dx in range(4):
            u, v = x+290+dx*62, y+38
            # Alternating leaf, sun and sprout drawings. Keep their proportions
            # on a narrow riser, where ordinary poster motifs would stretch.
            if (dx+i)%3==0:
                d.ellipse((u-14,v-14,u+14,v+14), '#f8eed2')
                for j in range(8):
                    a = j*pi/4
                    d.line((u+17*sin(a),v+17*cos(a),u+23*sin(a),v+23*cos(a)), '#f8eed2', 3)
            else:
                d.line((u,v+18,u,v-5),'#396f73', 3)
                for s in (-1,1):
                    v1 = v + s*7*(-1)**i
                    d.polygon(((u,v1),(u+15*s,v1-1),(u+23*s,v1-16),(u+7*s,v1-13)),
                              '#f8eed2' if s==-1 else '#396f73')
        for dx in (14,560):
            d.line((x+dx,y+37,x+dx+185,y+37),'#f8eed2',2)
    atlas.save(path/'Surfaces.jpg', quality=91, subsampling=0)


def materials():
    with tempfile.TemporaryDirectory() as folder:
        subprocess.run(['python3', '-', folder], text=True, check=True,
                       input=inspect.getsource(paint)+'\nimport sys\npaint(sys.argv[1])')
        images = {}
        for name in ('Granite','Surfaces'):
            image = bpy.data.images.load(str(Path(folder)/(name+'.jpg')))
            image.name = 'Stairs'+name+'.jpg'
            image.pack()
            images[name] = image
    result = {}
    for key, color, rough, metal in (
            ('Granite','ffffff',.32,0), ('Finish','ffffff',.54,0), ('Grip','ffffff',.83,0),
            ('Steel','c7c7c5',.25,.69), ('Brass','c8a884',.34,.45), ('Bronze','88633e',.38,.27),
            ('Post','322928',.36,.35), ('Belt','914941',.52,0), ('Shade','574a43',.57,0),
            ('Ivory','f5f1e7',.41,0), ('Green','319258',.47,0), ('Light','f2f8ff',.24,0)):
        material = bpy.data.materials.new('Stairs'+key)
        material.use_nodes = True
        tree = material.node_tree
        node = tree.nodes['Principled BSDF']
        rgba = [(v/255)**2.2 for v in bytes.fromhex(color)]+[1]
        node.inputs['Base Color'].default_value = material.diffuse_color = rgba
        node.inputs['Roughness'].default_value = rough
        node.inputs['Metallic'].default_value = metal
        if key in ('Finish', 'Grip', 'Granite'):
            tex = tree.nodes.new('ShaderNodeTexImage')
            tex.image = images['Granite' if key=='Granite' else 'Surfaces']
            tree.links.new(tex.outputs['Color'], node.inputs['Base Color'])
        if key=='Light':
            node.inputs['Emission Color'].default_value = rgba
            node.inputs['Emission Strength'].default_value = 1.55
        result[key] = material
    return result


# Insets are inside the painted area to keep atlas seams out of the mipmaps.
PLASTER = (1036,12,488,488)
RUBBER = (6,772,1524,92)


class Hall:
    def __init__(self):
        self.verts, self.faces, self.slots, self.uv = [], [], [], []
        self.random = random.Random(571)

    def face(self, key, vertices, area=None):
        i = len(self.verts)
        self.verts.extend(vertices)
        self.faces.append(range(i,len(self.verts)))
        self.slots.append(key)
        if key=='Granite':
            # One 1.02 m repeat. Keep the scale constant also on the vertical faces.
            a, b, c = map(Vector, vertices[:3])
            axis = max(range(3), key=lambda j: abs((b-a).cross(c-a)[j]))
            self.uv.extend([tuple(v[j]/1.02 for j in range(3) if j!=axis) for v in vertices])
        elif area:
            x,y,w,h = area
            self.uv.extend([((x+w*u)/1536,1-(y+h*v)/1024) for u,v in ((0,1),(1,1),(1,0),(0,0))])
        else:
            self.uv.extend([(0,0)]*len(vertices))

    def box(self, mat, x,y,z, w,d,h, slope=0., area=None):
        # z is the bottom height at y, slope is dz/dy.
        vertices = [(x+i*w/2,y+j*d/2,z+j*d*slope/2+k*h)
                    for k in (0,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        for ids in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.face(mat, [vertices[i] for i in ids], area)

    def rod(self, key, a, b, radius, n=8, caps=False):
        a,b = Vector(a),Vector(b)
        axis = (b-a).normalized()
        u = axis.orthogonal().normalized()*radius
        v = axis.cross(u)
        ring = [cos(i*2*pi/n)*u+sin(i*2*pi/n)*v for i in range(n)]
        for i,p in enumerate(ring):
            q = ring[(i+1)%n]
            self.face(key, [a+p,a+q,b+q,b+p])
        if caps:
            self.face(key,[a+p for p in reversed(ring)])
            self.face(key,[b+p for p in ring])

    def finish(self):
        palette = materials()
        mesh = bpy.data.meshes.new('Stairs')
        mesh.from_pydata(self.verts, [], self.faces)
        keys = list(dict.fromkeys(self.slots))
        for m in keys:
            mesh.materials.append(palette[m])
        mesh.polygons.foreach_set('material_index',[keys.index(m) for m in self.slots])
        mesh.uv_layers.new().data.foreach_set('uv',[n for pair in self.uv for n in pair])
        mesh.update()
        obj = bpy.data.objects.new('Stairs', mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def steps(hall, side, start, end, count):
    """Local positive v goes uphill. The entry and return flights differ by 180°."""
    rise = (end-start)/count
    tread = RUN/count
    y0 = SOUTH if side==1 else NORTH

    def point(u,v,h):
        return (side*(.10+u),y0+side*v,h)

    # The underside is a continuous slope, with a 16 cm throat at each corner.
    # Do not fill in the headroom over the stair below with full-depth boxes.
    def underside(v):
        return max(.8, start+v*(end-start)/RUN-.16)

    for k in range(count):
        a, b = k*tread, (k+1)*tread
        lo, hi = start+k*rise, start+(k+1)*rise
        x,y,_ = point(1.05,a,0)
        # Small polished chamfer at the upper edge of the terrazzo riser.
        hall.face('Granite',[point(0,a,lo),point(2.1,a,lo),point(2.1,a,hi-.005),point(0,a,hi-.005)])
        hall.face('Granite',[point(0,a,hi-.005),point(2.1,a,hi-.005),
                             point(2.1,a+.005,hi),point(0,a+.005,hi)])
        hall.face('Granite',[point(0,a+.005,hi),point(2.1,a+.005,hi),point(2.1,b,hi),point(0,b,hi)])
        hall.face('Finish',[point(0,a,underside(a)),point(0,b,underside(b)),
                            point(2.1,b,underside(b)),point(2.1,a,underside(a))],PLASTER)
        for u in (0,2.1):
            edge = [point(u,a,underside(a)),point(u,a,hi-.005),point(u,a+.005,hi),
                    point(u,b,hi),point(u,b,underside(b))]
            hall.face('Granite', edge if u==0 else edge[::-1])
        # Raised strips and narrow light aluminium edges around a
        # separate cross-hatched rubber insert. The ends stop short of the wall.
        length = 1.82
        cy = y+side*.061
        def pad(sx,sy,h):
            return [(x+dx*sx,cy+dy*sy,hi+h) for dx,dy in ((-1,-1),(1,-1),(1,1),(-1,1))]
        outside = pad(length/2+.008,.042,0)
        rim = pad(length/2+.006,.040,.004)
        insert = pad(length/2,.033,.004)
        for i in range(4):
            for p,q in ((outside,rim),(rim,insert)):
                hall.face('Steel',[p[i-1],p[i],q[i],q[i-1]])
        hall.face('Grip',insert,RUBBER)
        if k%3==1 or k==count-1:
            # Colour strips, no reproduction of the source's characters or text.
            i = (k//3+count+(side<0))%4
            motif = (8+768*(i%2),877+78*(i//2),752,60)
            hall.face('Finish',[point(u,a-.001,z) for u,z in
                                ((.28,lo+.026),(1.82,lo+.026),(1.82,hi-.028),(.28,hi-.028))],motif)
    for v,height in ((0,start),(RUN,end)):
        under = underside(v)
        if height>under:
            cap = [point(0,v,under),point(2.1,v,under),point(2.1,v,height),point(0,v,height)]
            hall.face('Granite', cap if v==0 else cap[::-1])


def railing(hall, side, start, end, count):
    box, rod = hall.box, hall.rod
    x = side*.085
    y0,y1 = SOUTH+.062, NORTH-.062
    rise, slope = (end-start)/count, side*(end-start)/RUN

    def height(y):
        return ((start+end)/2+slope*(y-6.5)) + rise*.5

    # Paired dark perimeter posts with a flared base and pyramidal caps.
    for y in (y0,y1):
        h = height(y)
        box('Post',x,y,h-.096,.088,.088,1.069)
        box('Post',x,y,h+.94,.101,.101,.048)
        box('Steel',x,y,h+.936,.093,.093,.006)
        box('Post',x,y,h-.085,.102,.102,.205)
        box('Steel',x,y,h+.118,.099,.099,.009)
        corners = [(x+i*.05,y+j*.05,h+.988) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
        for i,p in enumerate(corners):
            hall.face('Post',[corners[i-1],p,(x,y,h+1.009)])

    # Extruded profiles with rounded edge facets. The long axis follows the
    # wood grain, while baluster axes remain vertical on the sloping stringer.
    for profile in ([(-.027,.083),(-.027,.149),(.027,.149),(.027,.083)],
                    [(-.036,.855),(-.036,.901),(-.030,.911),(-.017,.917),
                     (.017,.917),(.030,.911),(.036,.901),(.036,.855)]):
        def corner(i, y):
            dx,dz = profile[i]
            return (x+dx,y,height(y)+dz)
        for i in range(len(profile)):
            hall.face('Finish',[corner(i-1,y0),corner(i,y0),corner(i,y1),corner(i-1,y1)],
                      (533+i*34,12,40,744))
    box('Post',x,6.5,height(6.5)+.847,.049,y1-y0,.012,slope)
    for i in range(1,44):
        y = y0+(y1-y0)*i/44
        h = height(y)
        rod('Steel',(x,y,h+.15),(x,y,h+.849),.011,8)
        for z in (h+.138,h+.813):
            rod('Post',(x,y,z),(x,y,z+.046),.017,6,True)
    for k in range(1,count-1,3):
        y = SOUTH+(k+.5)*RUN/count
        h = height(y)
        box('Post',x,y,h-.107,.034,.06,.217)
        box('Steel',side*.098,y,h-.055,.016,.107,.052)
        for dy in (-.035,.035):
            rod('Shade',(side*.094,y+dy,h-.029),(x,y+dy,h-.029),.005,6,True)


def wainscot(hall, side, a,b, low,high, count):
    """Woodgrain below the cream plaster with a terracotta kick and sloped cap."""
    slope = (high-low)/(b-a)
    width = (b-a)/count
    box = hall.box
    cy,cz = (a+b)*.5,(low+high)*.5
    box('Shade',side*2.195,cy,cz,.013,b-a,.89,slope)
    for k in range(count):
        y = a+(k+.5)*width
        x0 = hall.random.randrange(10,286)
        tile = (x0,hall.random.randrange(10,138),205,610)
        box('Finish',side*2.187,y,cz+slope*(y-cy)+.03,.018,width-.006,.77,slope,tile)
    box('Belt',side*2.183,cy,cz,.024,b-a,.214 if slope else .088,slope)
    box('Finish',side*2.18,cy,cz+.792,.026,b-a,.126,slope,(12,246,481,48))
    box('Finish',side*2.18,cy,cz+.918,.031,b-a,.008,slope,(12,20,481,10))


def landing(hall, z, lintel):
    box, rod = hall.box, hall.rod
    # Raised sill and stainless safety rail are on the interior side of the glazing.
    box('Granite',0,9.73,z-.16,4.4,2.26,.16)
    box('Finish',0,9.73,z-.205,4.4,2.26,.046,area=PLASTER)
    for x in (-1.92,-.96,0,.96,1.92):
        box('Brass',x,9.45,z+.0001,.006,1.37,.0008)
    for y in (8.765,10.135):
        box('Brass',0,y,z+.0001,3.846,.006,.0008)
    box('Belt',0,10.54,z,4.4,.64,.10)
    box('Ivory',0,10.546,z+.10,4.4,.628,.027)
    rod('Steel',(-2.2,10.25,z+.97),(2.2,10.25,z+.97),.024,12)
    for h in (.305,.515,.725):
        rod('Steel',(-2.2,10.25,z+h),(2.2,10.25,z+h),.008,8)
    for i in range(10):
        x = (i-4.5)*.45
        rod('Steel',(x,10.25,z+.128),(x,10.25,z+.97),.011)
        rod('Steel',(x,10.25,z+.127),(x,10.25,z+.142),.028,8,True)
    # Four lights across, including a lower band and shorter clerestory.
    # Leave the panes open to the live campus, never billboard a photo.
    base = z+.127
    for x in (-2.16,-1.08,0,1.08,2.16):
        box('Bronze',x,10.793,base,.062,.126,lintel-base)
        box('Brass',x,10.723,base,.035,.02,lintel-base)
        for s in (-1,1):
            box('Shade',x+s*.033,10.806,base,.008,.033,lintel-base)
    for h in (base+.03,z+1.035,lintel-.61,lintel-.03):
        box('Bronze',0,10.794,h-.028,4.4,.118,.056)
        box('Brass',0,10.724,h-.017,4.4,.016,.034)
        box('Shade',0,10.806,h+.028,4.4,.034,.007)
    # Headers and surface-mounted rectangular light on the soffit.
    box('Finish',0,10.575,lintel,4.4,.57,.36,area=PLASTER)
    for s in (-1,1):
        box('Finish',s*2.185,10.704,base,.03,.31,lintel-base,area=PLASTER)
    top = 7.26-.205 if z<5 else 12.25
    box('Ivory',0,9.26,top-.046,1.28,.275,.046)
    box('Light',0,9.26,top-.055,1.216,.239,.009)


def fittings(hall, z, level):
    box,rod = hall.box,hall.rod
    # Fret-framed abstract card on the west, wood-framed print on the east.
    for s in (-1,1):
        center = 9.46 if s<0 else 9.02
        w,h = (.56,.72) if s<0 else (.89,.62)
        h0 = z+(1.18 if s<0 else 1.78)
        box('Ivory' if s<0 else 'Post',s*2.186,center,h0,.025,w,h)
        box('Ivory',s*2.17,center,h0+.023,.009,w-.046,h-.046)
        tile = (1031+128*((level+(s>0))%2),523,114,232)
        hall.face('Finish',[(s*2.163,center-s*i*(w-.117)/2,h0+h/2+j*(h-.103)/2)
                            for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))],tile)
        for i in (-1,1):
            for j in (-1,1):
                y, height = center+i*(w-.036)/2,h0+h/2+j*(h-.036)/2
                rod('Steel',(s*2.184,y,height),(s*2.164,y,height),.009,8,True)
        # Recessed wall switches in the timber below.
        box('Shade',s*2.175,9.54,z+.37,.019,.257,.179)
        box('Ivory',s*2.163,9.54,z+.38,.012,.243,.159)
        for k in range(3):
            box('Ivory',s*2.156,9.54+(k-1)*.07,z+.399,.01,.053,.117)
        box('Ivory',s*2.18,9.54,z+.632,.025,.148,.119)
    rod('Ivory',(2.2,9.96,z+2.49),(2.158,9.96,z+2.49),.095,16,True)
    rod('Shade',(2.158,9.96,z+2.49),(2.153,9.96,z+2.49),.058,16,True)

    # Slender banner stand behind the rail. Only colours and silhouette are
    # based on the photographs. Landscapes and nature motifs are original.
    x = 1.668 if level else -1.668
    def at(u,v):
        return (x+u,10.38+(u if level else -u)*.275+v*.041,z+.165+v)
    hall.face('Finish',[at(u,v) for u,v in ((-.273,0),(.273,0),(.273,1.57),(-.273,1.57))],
              (1288+128*level,520,112,240))
    for dx in (-.259,.259):
        p,q = at(dx,0),at(-dx,1.57)
        rod('Post',(p[0],p[1]+.013,z+.127),(q[0],q[1]+.013,q[2]),.006)
        for v in (.013,1.555):
            p = at(dx,v)
            rod('Post',p,(p[0],p[1]-.008,p[2]),.013,7,True)


def wall_trail(hall, low, high):
    """Simple green botanical medallions following the west stair."""
    def height(y):
        return high+(low-high)*(y-SOUTH)/RUN+1.47
    hall.box('Green',-2.197,6.339,height(6.339)-.019,.008,3.49,.038,(low-high)/RUN)
    for i in range(4):
        y = 4.77+1.06*i
        z = height(y)
        hall.rod('Green',(-2.195,y,z),(-2.192,y,z),.158,30,True)
        hall.rod('Ivory',(-2.192,y,z),(-2.189,y,z),.131,30,True)
        hall.rod('Green',(-2.187,y,z-.072),(-2.187,y,z+.044),.006,5)
        for j in range(3):
            s,k = (-1)**(i+j), z-.035+.036*j
            shape = [(y,k),(y+s*.024,k+.041),(y+s*.079,k+.058),(y+s*.055,k+.012)]
            hall.face('Green',[(-2.185,a,b) for a,b in (shape if s<0 else shape[::-1])])


def build():
    hall = Hall()
    for s in (-1,1):
        hall.box('Finish',s*2.26,7.63,.8,.12,6.46,11.45,area=PLASTER)
    hall.face('Granite',[(-2.2,4.4,.8),(2.2,4.4,.8),(2.2,10.86,.8),(-2.2,10.86,.8)])
    hall.face('Finish',[(-2.2,4.4,12.25),(-2.2,10.86,12.25),
                        (2.2,10.86,12.25),(2.2,4.4,12.25)],PLASTER)
    # Rear spandrels at the sill and above the last set of windows.
    hall.box('Finish',0,10.8,.8,4.4,.12,2.19,area=PLASTER)
    hall.box('Finish',0,10.8,11.18,4.4,.12,1.07,area=PLASTER)
    for level,(start,mid,end,count) in enumerate(FLOORS):
        steps(hall,1,start,mid,count)
        steps(hall,-1,mid,end,count)
        railing(hall,1,start,mid,count)
        railing(hall,-1,mid,end,count)
        wainscot(hall,1,SOUTH,NORTH,start,mid,16)
        wainscot(hall,-1,SOUTH,NORTH,end,mid,16)
        for s in (-1,1):
            wainscot(hall,s,NORTH,10.71,mid,mid,8)
        landing(hall,mid,10.85 if level else 6.70)
        fittings(hall,mid,level)
        wall_trail(hall,mid,end)
    return hall.finish()
