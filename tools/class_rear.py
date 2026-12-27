"""Rear fittings for the Hanbom classroom. Coordinates in metres, Z up.

The room's east wall is X=4.63. Seen from the blackboard, a positive Y
coordinate is towards the left. Only build() touches the Blender scene.
"""
from math import cos, sin, pi
import inspect
import random
import subprocess
import tempfile
from pathlib import Path


def paint(path):
    """A single, original texture sheet. No photographed notices or names."""
    from PIL import Image, ImageDraw, ImageFont
    import numpy as np
    rng = np.random.default_rng(1830)
    sheet = Image.new('RGB', (2048, 1536), '#304a47')
    fontpath = '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc'

    def text(d, at, caption, size=23, colour='#244361'):
        d.text(at, caption, fill=colour, font=ImageFont.truetype(fontpath, size, index=1), anchor='mm')

    def noise(w, h, nx, ny):
        f = rng.standard_normal((ny, nx)).astype('f')
        return np.asarray(Image.fromarray(f).resize((w, h), 3))

    def surface(x, y, w, h, base, layers):
        f = sum(noise(w, h, u, v)*amount for u, v, amount in layers)
        pixels = np.clip(np.array(base) + f[:, :, None], 0, 255).astype('uint8')
        sheet.paste(Image.fromarray(pixels), (x, y))

    # The noticeboard's felt, shaded return, old pin marks and two tone laminate.
    surface(0, 0, 2048, 512, (23, 94, 78), [(15, 5, 3), (95, 27, 3), (2048, 512, 8)])
    d = ImageDraw.Draw(sheet)
    for i in range(12):
        d.rectangle((i, i, 2047-i, 511-i), outline=(15+i, 47+4*i, 37+4*i))
    for x, y in rng.integers((10, 20), (2036, 500), size=(241, 2)):
        d.line((x, y, x+1, y+1), '#174533')
        d.point((x, y+2), '#87b49b')
    surface(1640, 528, 400, 560, (228, 217, 190), [(8, 5, 2.1), (350, 4, 2.5), (400, 560, 3.1)])
    surface(1640, 1104, 400, 416, (189, 148, 100), [(14, 5, 7), (193, 4, 7), (400, 416, 5)])

    # Generic, unassigned reading and planning forms. No event dates, grades,
    # personal data or contact information are reproduced on any card.
    ink = '#344556'
    for i in range(10):
        col = ['#a6bada', '#efc578', '#e05c65', '#8ac4e2', '#dc734b',
               '#d3bd73', '#586c94', '#84ad87', '#edd7a9', '#9ec7de'][i]
        img = Image.new('RGB', (304, 416), '#fffcf2')
        d = ImageDraw.Draw(img)
        if i == 0:
            d.rectangle((12, 14, 292, 47), '#dae3fa')
            text(d, (152, 31), '주간 계획', 18)
            for k in range(10):
                y = 62 + 33*k
                d.rectangle((13, y, 292, y+32), ('#dde5ee' if k%2 else '#f9fbfe'), '#b5c4d1')
            for k in range(6):
                x = 36 + 51*k
                d.line((x, 63, x, 392), ink)
        elif i == 1:
            d.rectangle((0, 0, 303, 415), '#ffecb3')
            for j, c in enumerate('독서기록'):
                x = 80+j*48
                d.rounded_rectangle((x-19, 13, x+19, 55), 11, ('#ec755a', '#ebb03a', '#52989d', '#52708a')[j])
                text(d, (x, 32), c, 23, 'white')
            for x in (10, 158):
                for y in range(64, 407, 49):
                    d.rounded_rectangle((x, y, x+136, y+44), 6, '#fffbf6')
                    d.rectangle((x+5, y+5, x+19, y+17), col)
                    for j in range(3):
                        d.line((x+29, y+11+11*j, x+126, y+11+11*j), '#c3b9a1', 2)
        elif i == 4:
            d.rectangle((0, 0, 303, 415), col)
            d.rectangle((0, 326, 303, 415), '#927f7f')
            d.rectangle((29, 26, 274, 374), '#fff5e9')
            text(d, (148, 59), '함께 지키는 약속', 25, '#923c2f')
            for j, phrase in enumerate(('서로 존중하기', '경청하기', '내 자리 정리하기', '분리배출하기')):
                y = 127 + j*60
                d.ellipse((51, y-6, 61, y+4), col)
                text(d, (151, y), phrase, 19, '#a64b2c')
                d.line((50, y+23, 250, y+23), '#e0cdba', 2)
        elif i in (2, 3, 9):
            d.rectangle((0, 0, 303, 415), '#ffdf93' if i == 9 else col)
            d.rectangle((14, 14, 289, 401), '#faf9f8')
            text(d, (150, 43), {2:'함께하는 교실', 3:'생활 안내', 9:'오늘의 할 일'}[i], 23)
            for j in range(10):
                y = 90+j*31
                d.rectangle((32, y-6, 46, y+8), outline=ink, width=2)
                d.line((60, y+6, 256, y+6), '#9cabb7', 2)
        else:
            d.rectangle((0, 0, 303, 68), col)
            text(d, (150, 30), {5:'이달의 책', 6:'안전한 교실', 7:'작은 실천', 8:'나의 목표'}[i], 28)
            for j in range(5):
                y = 89+j*62
                d.rounded_rectangle((18, y, 56, y+34), 6, col)
                for k in range(3):
                    d.line((69, y+8+12*k, 283, y+8+12*k), '#b6bbc7', 2)
        sheet.paste(img, (8+326*(i%5), 528+445*(i//5)))
    d = ImageDraw.Draw(sheet)
    for i, phrase in enumerate(('학급 소식', '주간 계획')):
        x = 12 + i*263
        d.rectangle((x, 1412, x+238, 1476), '#f5f3df')
        text(d, (x+119, 1443), phrase, 31, ink)
    # Return-air grille. These dots are small enough to stay on the texture.
    d.rectangle((0, 1492, 1620, 1535), '#dededd')
    for y in range(1497, 1536, 7):
        for x in range(0, 1620, 7):
            d.ellipse((x, y, x+4, y+4), '#777a76')
    sheet.save(path, quality=90, subsampling=0, optimize=True)


class Rear:
    def __init__(self):
        self.verts, self.faces, self.ids, self.uv = [], [], [], []
        self.rng = random.Random(1796)

    def face(self, mat, points, tile=None):
        first = len(self.verts)
        self.verts.extend(points)
        self.faces.append(list(range(first, len(self.verts))))
        self.ids.append(mat)
        if tile:
            x, y, w, h = tile
            self.uv.extend([(u/2048, 1-v/1536) for u, v in
                            ((x,y+h),(x+w,y+h),(x+w,y),(x,y))])
        else:
            self.uv.extend([(0.,0.)]*len(points))

    def link(self, mat, a, b):
        for i in range(len(a)):
            j = (i+1) % len(a)
            self.face(mat, [a[i], a[j], b[j], b[i]])

    @staticmethod
    def rect(x, y, z, w, h, radius=0, segments=2):
        # Front polygons point west, toward the room. +Y is image left.
        if radius <= 0:
            return [(x, y+u*w/2, z+v*h/2) for u, v in ((1,-1),(-1,-1),(-1,1),(1,1))]
        r = min(radius, w*.5-.00001, h*.5-.00001)
        out = []
        for i, (u, v) in enumerate(((1,-1),(-1,-1),(-1,1),(1,1))):
            for j in range(segments+1):
                a = (i+2+j/segments)*pi/2
                out.append((x, y+u*(w/2-r)-r*cos(a), z+v*(h/2-r)+r*sin(a)))
        return out

    def cabinet(self, mat, x, y, z, depth, w, h, r=0, bevel=0):
        """Front X, centre Y, bottom Z. Rounded extrusion with a rolled front lip."""
        a = self.rect(x+depth, y, z+h/2, w, h, r)
        b = self.rect(x+bevel, y, z+h/2, w, h, r)
        self.face(mat, a[::-1])
        self.link(mat, a, b)
        if bevel:
            c = self.rect(x, y, z+h/2, w-2*bevel, h-2*bevel, max(r-bevel, .0001))
            self.link(mat, b, c)
            b = c
        self.face(mat, b)

    def patch(self, mat, x, y, z, w, h, tile=None):
        self.face(mat, self.rect(x, y, z, w, h), tile)

    def tube(self, mat, start, end, radius, sides=8, caps=True):
        from mathutils import Vector
        a, b = Vector(start), Vector(end)
        ray = (b-a).normalized()
        u = ray.orthogonal().normalized()*radius
        v = ray.cross(u)
        ring = [u*cos(2*pi*i/sides)+v*sin(2*pi*i/sides) for i in range(sides)]
        base, top = [a+p for p in ring], [b+p for p in ring]
        self.link(mat, base, top)
        if caps:
            self.face(mat, base[::-1])
            self.face(mat, top)

    def finish(self):
        import bpy
        with tempfile.TemporaryDirectory() as tmp:
            f = str(Path(tmp)/'RearPrint.jpg')
            subprocess.run(['python3', '-', f], input=inspect.getsource(paint)+
                           '\nimport sys\npaint(sys.argv[1])', text=True, check=True)
            sheet = bpy.data.images.load(f)
            sheet.pack()
        colours = {
            'Print':'ffffff', 'Frame':'737e8c', 'Enamel':'e4d9be', 'Satin':'a8a79f',
            'Shadow':'25292a', 'Chrome':'a0a6aa', 'Blue':'356ba9', 'Mirror':'c8d1cd',
            'Plastic':'eeeee7', 'Bezel':'a0a19e', 'Rail':'614338', 'Paper':'edead9',
            'Maple':'c49b71', 'Pin':'cd5840', 'Ink':'2d4962'
        }
        mesh = bpy.data.meshes.new('Rear fittings')
        mesh.from_pydata(self.verts, [], self.faces)
        ids = {}
        for name, colour in colours.items():
            if name not in self.ids:
                continue
            mat = bpy.data.materials.new('Rear'+name)
            mat.use_nodes = True
            tree = mat.node_tree
            p = tree.nodes.get('Principled BSDF')
            mat.diffuse_color = [*((c/255)**2.2 for c in bytes.fromhex(colour)), 1]
            p.inputs['Base Color'].default_value = mat.diffuse_color
            p.inputs['Roughness'].default_value = .74 if name in ('Print','Paper') else .47
            if name in ('Chrome','Satin','Frame','Rail'):
                p.inputs['Metallic'].default_value = .78 if name=='Chrome' else .3
                p.inputs['Roughness'].default_value = .29 if name=='Chrome' else .47
            if name == 'Mirror':
                p.inputs['Metallic'].default_value = .68
                p.inputs['Roughness'].default_value = .12
            if name == 'Print':
                node = tree.nodes.new('ShaderNodeTexImage')
                node.image = sheet
                node.location = (-340,290)
                tree.links.new(node.outputs['Color'],p.inputs['Base Color'])
            ids[name] = len(mesh.materials)
            mesh.materials.append(mat)
        mesh.polygons.foreach_set('material_index', [ids[m] for m in self.ids])
        mesh.uv_layers.new().data.foreach_set('uv', [n for u in self.uv for n in u])
        mesh.update()
        obj = bpy.data.objects.new('Rear fittings', mesh)
        bpy.context.collection.objects.link(obj)
        print('Rear fittings:', len(mesh.vertices), 'vertices,',
              sum(len(f)-2 for f in self.faces), 'triangles,', len(ids), 'materials')
        return obj


def lockers(r):
    # Six 2x2 cabinets in the 2023 exam-room photograph. Legs, shadows and
    # seams between modules make the two-door pitch distinct at desk height.
    pitch = .380
    for module in range(6):
        y = 3.18-(module*2+1)*pitch
        w = pitch*2-.006
        r.cabinet('Frame',4.138,y,.066,.448,w,1.127,.011,.004)
        r.cabinet('Shadow',4.166,y,.026,.391,w-.046,.055)
        for sign in (-1,1):
            r.cabinet('Frame',4.149,y+sign*(w/2-.03),0,.407,.055,.083,.003)
        r.cabinet('Satin',4.117,y,1.19,.479,w,.038,.007,.002)
        for col in (-1,1):
            u = y+col*pitch*.5
            for row in range(2):
                z = .38 + row*.534
                # Recessed shadow gap, ivory powder coat and pale laminate wear.
                r.cabinet('Shadow',4.131,u,z-.266,.013,.366,.531,.004)
                r.cabinet('Enamel',4.113,u,z-.259,.022,.354,.518,.008,.004)
                r.patch('Print',4.1115,u,z,.338,.503,(1651+r.rng.randrange(9),538,361,539))
                # Three columns of punched slots and small folded-metal returns.
                for j in (-1,0,1):
                    for k in (-1,0,1):
                        c = u-.112+.019*j
                        h = z+.164+.035*k
                        r.patch('Shadow',4.1102,c,h,.010,.025)
                        r.face('Satin',[(4.110,c+.006,h+.012),(4.110,c-.006,h+.012),
                                        (4.109,c-.006,h+.009),(4.109,c+.006,h+.009)])
                # Empty label holder, never copy a name or actual locker number.
                r.cabinet('Frame',4.105,u-.021,z+.143,.009,.085,.043,.004)
                r.patch('Paper',4.1033,u-.021,z+.164,.071,.028)
                # Rectangular escutcheon, dark recess, pivot and lock slot.
                c = u+.115
                r.cabinet('Satin',4.101,c,z-.008,.014,.071,.139,.009,.003)
                r.cabinet('Shadow',4.096,c,z+.019,.008,.047,.087,.011)
                r.tube('Chrome',(4.084,c,z+.083),(4.101,c,z+.083),.0165,10)
                r.patch('Shadow',4.082,c,z+.083,.0034,.015)
                r.tube('Frame',(4.086,c,z+.049),(4.09,c,z+.077),.009,6)
                r.tube('Chrome',(4.097,c,z+.124),(4.102,c,z+.124),.003,6)
    # A few books, held upright by two thin dividers on the corridor end.
    for y in (3.13,2.654):
        r.cabinet('Satin',4.22,y,1.227,.257,.009,.209)
    y = 3.113
    for k in range(10):
        w = r.rng.uniform(.026,.047)
        u = y-w/2
        h = .207+r.rng.uniform(-.056,.067)
        x = 4.244+r.rng.uniform(-.018,.022)
        colour = ['Rail','Ink','Pin','Paper','Frame','Blue','Enamel'][k%7]
        r.cabinet('Paper',x+.004,u,1.23,.164,w-.007,h-.004)
        r.cabinet(colour,x,u,1.23,.009,w,h,.003)
        for sign in (-1,1):
            r.cabinet(colour,x,u+sign*(w-.003)*.5,1.23,.174,.003,h)
        r.patch('Paper' if k % 2 else 'Ink',x-.0012,u,1.23+h*.74,w*.86,.013)
        y -= w+.002


def noticeboard(r):
    # Rear wall of the empty examination room, perspective-scaled. A slim
    # brown reflective frame around a green textile board and a lower lip.
    y, z, w, h = -.43, 1.321, 4.99, 1.26
    r.cabinet('Rail',4.564,y,z,.061,w,h,.023,.006)
    r.patch('Print',4.562,y,z+h/2,w-.063,h-.062,(1,1,2045,509))
    for s in (-1,1):
        r.cabinet('Rail',4.545,y+s*(w/2-.018),z+.018,.022,.035,h-.036,.008,.003)
        r.cabinet('Rail',4.543,y,z+h/2+s*(h/2-.018)-.017,.022,w-.035,.034,.005,.003)
        r.cabinet('Satin',4.542,y,z+h/2+s*(h/2-.012)-.002,.004,w-.051,.004)
    for j in range(7):
        r.cabinet('Chrome',4.535,y+(3-j)*.708,2.551,.018,.064,.012,.004)
    r.cabinet('Rail',4.497,y,z+.005,.065,w-.078,.028,.005,.003)
    # Generic copies of forms in the same broad colour blocks and sizes. The
    # right end has to stay clear where the drying rack stands in front.
    def paper(i,u,v,a,b,mat='Paper',tilt=0):
        x = 4.552-r.rng.uniform(0,.002)
        o = []  # slight paper curl free of the felt at the bottom edge
        for dx,dy in ((1,-1),(-1,-1),(-1,1),(1,1)):
            p, q = dx*a/2, dy*b/2
            o.append((x-(.005 if dy<0 else 0),u+p*cos(tilt)-q*sin(tilt),v+q*cos(tilt)+p*sin(tilt)))
        r.face('Print',o,(11+326*(i%5),531+445*(i//5),298,409))
        for s in (-1,1):
            p,q = s*(a/2-.014), b/2-.015
            c,d = u+p*cos(tilt)-q*sin(tilt),v+q*cos(tilt)+p*sin(tilt)
            r.tube(mat,(x-.012,c,d),(4.565,c,d),.007,6)
    # Small sheets on the left, two clipped forms, three large posters.
    for i,u,v,a,b in [
            (7,1.759,2.107,.388,.507),(0,1.243,2.286,.492,.298),
            (5,1.835,1.583,.261,.357),(6,1.584,1.535,.207,.261),
            (8,1.255,1.768,.397,.548),(1,.846,1.947,.357,.303),
            (2,.377,1.996,.287,.424),(3,.056,1.996,.281,.424),
            (4,-.459,1.949,.605,.873),(1,-1.135,1.949,.616,.873),(9,-1.81,1.949,.61,.873)]:
        paper(i,u,v,a,b,'Pin' if i in (0,3,7) else 'Paper',r.rng.uniform(-.017,.017))
    for j in range(4):
        paper((j+6)%10,.901-j*.278,1.562,.263,.313,'Blue')
    for i,u,w in [(0,1.74,.319),(1,1.26,.403)]:
        r.patch('Print',4.55,u,2.485,w,.059,(14+263*i,1414,233,58))
    # Mirror and compact two-lamp wall unit to the left of the board.
    r.cabinet('Chrome',4.555,2.593,1.372,.066,.466,.879,.008,.003)
    r.patch('Mirror',4.553,2.593,1.817,.417,.841)
    r.cabinet('Plastic',4.513,2.378,2.474,.111,.29,.245,.016,.006)
    r.patch('Bezel',4.5118,2.378,2.592,.226,.147)
    for k in range(-3,4):
        r.patch('Shadow',4.5106,2.378,2.59+k*.016,.191,.008)
    for s in (-1,1):
        c = 2.378+s*.064
        r.tube('Bezel',(4.468,c,2.746),(4.584,c,2.746),.058,12)
        r.tube('Plastic',(4.458,c,2.746),(4.468,c,2.746),.047,12)

def cleaning_station(r):
    # The exam-room arrangement has a timber cupboard, a folding wire rack,
    # two cloths, a beige lidded bin and red pail with long cleaning handles.
    y = -2.564
    # The inspection photo shows an open recess for cleaning tool handles
    # in the window end of the worktop. Keep the other half solid for the rack.
    r.cabinet('Maple',4.135,y,.045,.457,.855,1.013,.008,.004)
    r.cabinet('Rail',4.133,y,.053,.012,.843,1.255)
    for s in (-1,1):
        r.cabinet('Maple',4.135,y+s*.416,1.048,.457,.023,.265,.006)
    r.cabinet('Maple',4.564,y,1.052,.028,.854,.254)
    r.cabinet('Shadow',4.156,y-.194,1.064,.406,.399,.022)
    r.cabinet('Maple',4.12,y+.183,1.302,.481,.496,.019,.005)
    for x,d in [(4.12,.047),(4.547,.054)]:
        r.cabinet('Maple',x,y-.248,1.302,d,.366,.019,.005)
    r.cabinet('Maple',4.167,y-.404,1.302,.38,.054,.019,.005)
    for s in (-1,1):
        u = y+s*.213
        r.cabinet('Maple',4.111,u,.057,.023,.421,1.241,.006,.003)
        r.patch('Print',4.1097,u,.677,.41,1.228,(1649,1111,384,402))
        c = y+s*.048
        r.tube('Chrome',(4.085,c,1.136),(4.085,c,1.254),.008,8)
        for h in (1.136,1.254):
            r.tube('Chrome',(4.085,c,h),(4.114,c,h),.0075,8)
        for x in (4.157,4.516):
            r.tube('Shadow',(x,y+s*.345,0),(x,y+s*.345,.048),.025)
    # The rack leans on itself, clear of the lower edge of the felt panel.
    c = -2.376
    for s in (-1,1):
        u = c+s*.191
        for x in (4.164,4.471):
            r.tube('Chrome',(x,u,1.326),(4.348,u,1.807),.009)
        r.tube('Chrome',(4.164,u,1.326),(4.471,u,1.326),.009)
        r.tube('Ink',(4.348,u-.016,1.807),(4.348,u+.016,1.807),.018)
    for h in range(6):
        r.tube('Plastic',(4.348-.022*h,c-.191,1.805-h*.057),(4.348-.022*h,c+.191,1.805-h*.057),.006,6)
    # Drape both sides over different rungs. Model folds rather than a flat decal.
    for u,z,colour,w in [(c+.044,1.805,'Blue',.243),(c-.047,1.634,'Pin',.207)]:
        x = 4.348-.022*round((1.805-z)/.057)
        previous = None
        for i in range(21):
            a = i/20
            v = u+(a-.5)*w
            L = .174+.011*cos(a*6)+.003*cos(a*35)
            dx = .011*sin(26*a)+.005*cos(41*a)
            row = [(x+.013+dx,v,z-.137),(x+.011,v,z+.004),(x,v,z+.012),
                   (x-.013,v,z+.004),(x-.042+dx*.5,v,z-.053),(x-.093+dx,v,z-L+.007),
                   (x-.093+dx,v,z-L)]
            if previous:
                for j in range(len(row)-1):
                    r.face(colour, [previous[j],row[j],row[j+1],previous[j+1]])
            previous = row
    # Open cleaning-tool pockets behind the drying frame.
    for i in range(4):
        u = y-.101-i*.075
        a = (4.403-.042*i,u,1.082)
        b = (a[0]+.038*cos(i*1.4),u+.041*cos(i*3),1.57+.035*cos(i*2))
        r.tube('Satin',a,b,.011)
        r.tube('Frame',(b[0]-.018*cos(i*1.4),b[1]-.018*cos(i*3),b[2]-.199),b,.016)
        r.tube('Ink',(b[0],b[1],b[2]-.022),b,.017)
        ring = [(b[0],b[1]+.011*cos(t*pi/5),b[2]+.011+.014*sin(t*pi/5)) for t in range(10)]
        for t in range(10):
            r.tube('Frame',ring[t-1],ring[t],.004,5,False)

    c = -1.618
    # Pitched lid with three dark insets visible from the aisle.
    r.cabinet('Enamel',4.138,c,0,.406,.456,.353,.012,.005)
    def profile(x):
        return [(x,c+v,h) for v,h in ((.235,.342),(-.235,.342),(-.235,.368),
                                        (-.04,.478),(.04,.478),(.235,.368))]
    a,b = profile(4.125),profile(4.559)
    r.face('Enamel',a)
    r.face('Enamel',b[::-1])
    r.link('Enamel',b,a)
    for i in range(3):
        for sign in (-1,1):
            r.face('Rail',[(4.146+i*.14+x,c+sign*u,.479-(u-.04)*.564)
                           for x,u in ((0,.051),(.116,.051),(.116,.213),(0,.213))])
    # Small bucket sits in the opening between the bin and the cupboard.
    c = -1.991
    def level(x,u,h,dx,dy):
        return [(x+a*dx,u+b*dy,h) for a,b in ((1,1),(-1,1),(-1,-1),(1,-1))]
    for mat,h1,h2,w1,w2 in [('Pin',0,.185,.096,.122),('Shadow',.185,.203,.13,.13),
                          ('Bezel',.203,.215,.119,.118)]:
        a,b = level(4.275,c,h1,w1,w1),level(4.275,c,h2,w2,w2)
        r.link(mat,a,b)
        if h2==.215:
            r.face(mat,b)
    r.cabinet('Shadow',4.193,c,.215,.162,.185,.019)
    for i,(x,a,b,z) in enumerate([(4.361,-2.,-1.864,1.442),(4.293,-2.027,-1.794,1.323),
                                  (4.462,-1.87,-2.031,1.398),(4.486,-1.964,-2.084,1.378)]):
        p,q = (x,a,.23),(x+.015,b,z)
        r.tube('Chrome',p,q,.014)
        r.tube('Shadow' if i%2 else 'Ink',(q[0],b-(b-a)*.11,z-.126),q,.018)
        r.tube('Frame',(x,a,.221),(x+.003,a+(b-a)*.17,.432),.017)


def purifier(r):
    # Freestanding white unit at the window. Two round vents are recessed into
    # a grey surround with pale cylindrical bezels and a small dark panel.
    y = -3.252
    r.cabinet('Shadow',4.182,y,0,.363,.383,.064,.029)
    r.cabinet('Plastic',4.132,y,.063,.431,.458,1.851,.023,.009)
    r.cabinet('Bezel',4.121,y,.086,.018,.447,1.054,.023,.006)
    r.cabinet('Plastic',4.113,y,.091,.022,.444,1.044,.015,.005)
    # 15 columns on each of eight UV strips. Grille holes stay legible at
    # walking distance without adding several hundred more cylinders.
    for j in range(8):
        r.patch('Print',4.1117,y,.168+j*.122,.305,.122,(12,1494,105,42))
    r.cabinet('Plastic',4.113,y,1.143,.023,.446,.77,.018,.005)
    r.cabinet('Bezel',4.105,y,1.199,.012,.251,.655,.065,.005)
    r.patch('Shadow',4.1037,y,1.283,.041,.076)
    r.patch('Ink',4.1024,y,1.291,.032,.046)
    for h in (1.478,1.724):
        r.tube('Plastic',(4.088,y,h),(4.109,y,h),.093,28)
        r.tube('Satin',(4.086,y,h),(4.09,y,h),.077,28)
        for i in (-1,1):
            for sign in (-1,1):
                r.tube('Shadow',(4.081,y+i*.051,h+sign*.031),(4.081,y,h+sign*.056),.005,6)
        for j in (-1,0,1):
            for k in range(9):
                a,b = k/9,(k+1)/9
                def point(t):
                    return (4.081,y+.127*(t-.5),h+.015*j+.006*sin(2*pi*t))
                r.tube('Shadow',point(a),point(b),.0047,5,False)
    # Neutral service label without a reproduced manufacturer mark.
    r.patch('Paper',4.1117,y+.151,1.89,.091,.027)
    for j in range(3):
        r.patch('Bezel',4.1104,y+.151,1.882+j*.007,.076-.007*j,.002)
    for z in (.151,.237,.323,.409,.495):
        r.cabinet('Bezel',4.212,y+.226,z,.255,.004,.036,.004)


def build():
    r = Rear()
    lockers(r)
    noticeboard(r)
    cleaning_station(r)
    purifier(r)
    return r.finish()
