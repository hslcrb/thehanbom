"""Exterior add-on for the five entrance bays of the Hanbom campus.

Call build() immediately after portico.entrance. All vertices are in campus
metres. The lobby itself belongs to Passage, a separate walkable scene.
"""
import inspect
from math import cos, pi, sin, tau
from pathlib import Path
import subprocess
import tempfile

import bpy
from mathutils import Vector


def _make_film(path):
    """Generate the translucent-looking lower film. No photograph is used."""
    from PIL import Image, ImageChops, ImageDraw, ImageFont
    from pathlib import Path
    from random import Random
    rng = Random(114)
    # A moderately blurred blue-green field, with subtle changes in value near
    # the frame and much less diffusion across the clear central strip.
    w,h = 896,960
    image = Image.new('RGB',(w,h))
    draw = ImageDraw.Draw(image)
    for j in range(h):
        clear = 173 <= j < 296 or 154 <= j < 162 or 308 <= j < 316
        rgb = (61,83,86) if clear else (150,178,173)
        falloff = 12 - 45*(j/h)**1.5 - 14*(j/44+1)**-2
        draw.line((0,j,w,j),fill=tuple(int(v+falloff) for v in rgb))
    edge = Image.new('L',(w,1))
    edge.putdata([int(128+3*i/w-28/(1+min(i,w-i)*67/w)) for i in range(w)])
    grain = Image.new('L',(128,128))
    grain.putdata([round(rng.gauss(128,1.9)) for _ in range(128*128)])
    tone = Image.new('L',(w,h))
    for y in range(0,h,128):
        for x in range(0,w,128):
            tone.paste(grain,(x,y))
    tone = ImageChops.add(tone,edge.resize(tone.size),offset=-128)
    image = ImageChops.add(image,tone.convert('RGB'),offset=-128)
    # Only the school name, freshly set in a public system typeface. Omit the
    # crest and all temporary examination notices and individual identifiers.
    font = Path('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
    if font.is_file():
        draw = ImageDraw.Draw(image)
        for text,y,size in [('한 봄 고 등 학 교',213,50),('H A N B O M   H I G H   S C H O O L',266,19)]:
            draw.text((w//2,y),text,anchor='mm',fill=(234,239,230),
                      font=ImageFont.truetype(str(font),size,index=1))
    image.save(path,quality=91,subsampling=0)


def _material(name, rgb, rough, metal=0., glow=0.):
    mat = bpy.data.materials.new('Threshold'+name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    color = [(n/255)**2.2 for n in bytes.fromhex(rgb)] + [1.]
    mat.diffuse_color = color
    bsdf.inputs['Base Color'].default_value = color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if glow:
        bsdf.inputs['Emission Color'].default_value = color
        bsdf.inputs['Emission Strength'].default_value = glow
    return mat


def _materials():
    film = _material('Film','ffffff',.31,.07)
    python = '/usr/bin/python3' if Path('/usr/bin/python3').exists() else 'python3'
    with tempfile.TemporaryDirectory() as temp:
        path = str(Path(temp)/'ThresholdFilm.jpg')
        subprocess.run([python,'-I','-c',inspect.getsource(_make_film)+'\nimport sys\n_make_film(sys.argv[1])',path],check=True)
        tex = film.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(path)
        tex.image.pack()
        film.node_tree.links.new(tex.outputs['Color'],
                                 film.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return dict(
        Film=film, Steel=_material('Steel','c4c4be',.26,.69),
        Chrome=_material('Chrome','e6e4d9',.19,.54),
        Bronze=_material('Bronze','8d8272',.42,.38),
        Seal=_material('Seal','333839',.53),
        Label=_material('Label','ecd473',.52),
        Diffuser=_material('Diffuser','fffaef',.41,glow=1.26))


class _Doorway:
    """Construct directly in Blender XYZ. The façade faces negative Y."""
    def __init__(self):
        self.verts = {}
        self.polys,self.keys,self.uv,self.smooth = [],[],[],[]
        self.materials = _materials()

    def face(self,key,pts,uv=None,smooth=False):
        def vertex(p):
            return self.verts.setdefault(tuple(round(v,6) for v in p),len(self.verts))
        self.polys.append([vertex(p) for p in pts])
        self.keys.append(key)
        self.smooth.append(smooth)
        self.uv.extend(uv or [(0.,0.)]*len(pts))

    def box(self,key,x,y,z,w,d,h):
        # All centres, including Z. Y is already negative outdoors.
        v = [(x+a*w*.5,y+b*d*.5,z+c*h*.5) for c in (-1,1)
             for a,b in ((-1,-1),(1,-1),(1,1),(-1,1))]
        for f in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
            self.face(key,[v[i] for i in f])

    def band(self,key,lo,hi):
        for i in range(len(lo)):
            self.face(key,[lo[i-1],lo[i],hi[i],hi[i-1]],smooth=True)

    def spindle(self,key,p,q,r,n=12,r2=None):
        a,b = Vector(p),Vector(q)
        axis = (b-a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = [u*cos(i*tau/n)+v*sin(i*tau/n) for i in range(n)]
        lo,hi = [a+r*t for t in ring],[b+(r2 or r)*t for t in ring]
        self.band(key,lo,hi)
        self.face(key,lo[::-1])
        self.face(key,hi)

    def finish(self):
        mesh = bpy.data.meshes.new('Entrance hardware')
        mesh.from_pydata(list(self.verts),[],self.polys)
        if mesh.validate(verbose=True):
            raise ValueError('Unexpected repair of the school entrance')
        for m in self.materials.values():
            mesh.materials.append(m)
        index = {key:i for i,key in enumerate(self.materials)}
        mesh.polygons.foreach_set('material_index',[index[k] for k in self.keys])
        mesh.polygons.foreach_set('use_smooth',self.smooth)
        mesh.uv_layers.new(name='UVMap').data.foreach_set('uv',[a for p in self.uv for a in p])
        mesh.update()
        ob = bpy.data.objects.new('Entrance | 중앙현관',mesh)
        bpy.context.collection.objects.link(ob)
        return ob


def _pull(g,x):
    """Bent stainless pull with continuous elbows and two gasketed feet."""
    y,z,r = -.911,1.89,.069
    section = []
    for sign in (-1,1):
        for i in (range(9) if sign<0 else range(8,-1,-1)):
            a = i*pi/16
            centre = Vector((x,y-r*sin(a),z+sign*(.154+r*cos(a))))
            v = Vector((0,sin(a),-sign*cos(a)))
            ring = [centre+.018*(Vector((cos(t*tau/14),0,0))+v*sin(t*tau/14)) for t in range(14)]
            if section:
                g.band('Chrome',section,ring)
            section = ring
        h = z+sign*(.154+r)
        for key,b,e,radius in [('Seal',.869,.883,.039),('Steel',.883,.898,.036),
                               ('Chrome',.898,.911,.023)]:
            g.spindle(key,(x,-b,h),(x,-e,h),radius,14)
    # A small vertical yellow tab. The writing cannot be read reliably.
    g.box('Label',x,-.875,2.212,.047,.005,.096)


def _front(g):
    b,r = g.box,g.spindle
    # Existing opaque side panes have a maximum rail projection of .8635 m.
    # Keep the sight band flush with the metal door perimeter, just in front.
    for i in range(-2,3):
        x = 1.26*i
        # The fixed centre pane has a shorter unlettered stripe.
        low = .999 if i else 1.525
        u,v = (0,1) if i else (.051,.217)
        bottom = 1-(2.268-low)/1.269
        g.face('Film',[(x-.574,-.87,low),(x+.574,-.87,low),
                       (x+.574,-.87,2.268),(x-.574,-.87,2.268)],
               [(u,bottom),(v,bottom),(v,1),(u,1)])
        # Polished lower kick strip with a dark shadow line below and a
        # narrow return at each end. Transoms continue the original mullions.
        b('Seal',x,-.895,.819,1.218,.05,.026)
        b('Steel',x,-.903,.897,1.21,.048,.132)
        b('Chrome',x,-.93,.957,1.206,.007,.008)
        for sign in (-1,1):
            u = x+sign*.577
            b('Seal',u,-.853,1.974,.022,.063,1.973)
            b('Steel',u+sign*.012,-.877,1.974,.02,.031,1.973)
            b('Chrome',u+sign*.019,-.896,1.974,.005,.008,1.973)
        if not i:
            continue
        sign = -1 if i<0 else 1
        pivot = sign*(.727 if abs(i)==1 else 3.05)
        # Top and bottom patch fittings, small pivot pins and the leading seal.
        for z in (1.018,2.902):
            b('Steel',pivot,-.887,z,.147,.065,.058)
            b('Chrome',pivot,-.923,z+.021,.142,.008,.008)
            r('Bronze',(pivot,-.922,z),(pivot,-.929,z),.009,10)
        b('Seal',x,-.866,2.904,1.005,.043,.017)
        b('Chrome',x,-.906,2.936,1.004,.026,.019)
        # Two pairs of leaves flank a fixed middle light on the old tactile plan.
        _pull(g,sign*(1.89+(-.135 if abs(i)==1 else .135)))
    for i in range(6):
        x = (i-2.5)*1.26
        for z,h in ((1.977,1.961),(3.414,.628)):
            b('Steel',x,-.898,z,.064,.021,h)
            b('Chrome',x-.026,-.911,z,.009,.008,h)
            b('Bronze',x+.026,-.911,z,.008,.008,h)
        for z in (.954,2.933,3.679):
            r('Seal',(x,-.91,z),(x,-.916,z),.0065,8)
    # The old galvanized header projects 1.083 m. Join it at both ends.
    for i in range(-2,3):
        x = i*1.26
        b('Steel',x,-1.089,3.037,1.252,.014,.103)
        b('Chrome',x,-1.098,3.079,1.244,.007,.009)
    b('Seal',0,-1.061,2.975,6.28,.029,.012)
    b('Steel',0,-.926,.8035,6.297,.138,.006)
    b('Bronze',0,-.982,.807,6.285,.009,.003)
    # Two small square plates seen through the high glass. Their function
    # is uncertain. No manufacturer's mark or inferred notice is reproduced.
    for s in (-1,1):
        x = 1.89*s
        b('Bronze',x,-.925,3.492,.201,.025,.195)
        b('Steel',x,-.923,3.657,.008,.009,.143)
        for k in (-1,1):
            r('Chrome',(x+.066*k,-.938,3.49),(x+.066*k,-.949,3.49),.011,10)
    # Compact rectangular wall box beside the east opening.
    b('Seal',.508,-.898,2.079,.113,.058,.178)
    b('Steel',.508,-.93,2.08,.089,.011,.155)
    b('Seal',.508,-.94,2.105,.074,.014,.078)
    b('Bronze',.508,-.949,2.105,.062,.006,.067)


def _soffit(g):
    # Linear metal soffit beneath the existing lintel. The recessed lamps
    # and trim remain well above the pedestrian envelope.
    b,r = g.box,g.spindle
    b('Seal',0,-1.204,3.769,6.264,.701,.021)
    for i in range(70):
        x = (i-34.5)*.089
        b('Bronze',x,-1.205,3.748,.083,.687,.022)
    b('Chrome',0,-1.557,3.748,6.289,.022,.041)
    for x in (-1.89,1.89):
        r('Steel',(x,-1.241,3.742),(x,-1.241,3.721),.105,24,.099)
        r('Seal',(x,-1.241,3.72),(x,-1.241,3.715),.083,24)
        r('Diffuser',(x,-1.241,3.714),(x,-1.241,3.711),.077,24)


def build():
    g = _Doorway()
    _front(g)
    _soffit(g)
    return g.finish()
