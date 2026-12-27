"""One reusable Hanbom classroom workstation. Call build() inside Blender.
Metres, +Z up, desk top centred on the origin. The pupil faces -X.
See docs/pupil-desk.md for the photo evidence and dimensional assumptions.
"""
from math import cos, sin, pi, dist
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import sys

import numpy as np


def textures(directory):
    """Original maple grain, plywood plies and the small school-name marking."""
    from PIL import Image, ImageDraw, ImageFont
    rng = np.random.default_rng(25022024)

    def paint(key, rgb):
        arr = np.clip(rgb, 0, 255).astype('uint8')
        im = Image.fromarray(arr)
        d = ImageDraw.Draw(im)
        if key == 'Panel':
            font = ImageFont.truetype('/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', 27)
            d.text((69, 401), '한봄고등학교', font=font, fill='#6d7074', anchor='lm')
            d.text((72, 426), 'HANBOM HIGH SCHOOL', font=ImageFont.truetype(font.path, 12),
                   fill='#969a9c', anchor='lm')
        if key == 'Top':
            for _ in range(38):
                x, y = rng.integers(0, im.width), rng.integers(0, im.height)
                d.line((x,y,x+rng.integers(-41,42),y+rng.integers(-15,16)),
                       '#dfbb8b' if x%3 else '#c09a6b')
        im.save(directory/('Desk'+key+'.jpg'), quality=94, subsampling=0)

    def veneer(key, w, h, color):
        y,x = np.indices((h,w))
        def field(columns, rows):
            src = Image.fromarray(rng.normal(size=(rows, columns)).astype('f'))
            return np.asarray(src.resize((w,h), Image.Resampling.BICUBIC))

        # Thin summerwood lines bend around broader ovals in the face veneer.
        phase = .48*y + 1.8*np.sin(x*.007+y*.005) + .37*field(5,8)
        phase += 3.1*np.exp(-((x-w*.29)/(.17*w))**2 - ((y-h*.44)/(.08*h))**2)
        phase += 5.4*np.exp(-((x-w*.81)/(.16*w))**2 - ((y-h*.66)/(.13*h))**2)
        pores = np.maximum(field(136,h)-1.12,0)**2
        value = .998 + field(6,26)*.027 + field(7,99)*.021 + field(18,h)*.023
        value += rng.normal(0,.015,value.shape) - .058*np.cos(phase)**14 - .068*pores
        paint(key, value[:,:,None]*color)

    veneer('Top', 1024, 704, [201,157,114])
    veneer('Seat', 512, 512, [179,124,72])
    y,x = np.indices((128,512))
    phase = y + np.sin(.02*x)*.51 + rng.normal(0,.37,x.shape)
    plies = 1 + .165*np.cos(phase*.34) - .21*np.maximum(0,np.cos(phase*.68))**9
    plies += rng.normal(0,.046,x.shape)
    paint('Edge', plies[:,:,None]*[159,106,62])
    paint('Panel', rng.normal(1,.008,(480,1024,1))*[230,230,231])


class Surface:
    """A single glTF primitive. Share corners only within each smooth patch."""
    def __init__(self, key):
        self.name = 'Desk'+key
        self.v, self.faces, self.uv, self.smooth, self.lookup = [], [], [], [], {}

    def face(self, points, uv=None, smooth=False):
        indices = []
        for p in points:
            key = tuple(p)
            if key not in self.lookup:
                self.lookup[key] = len(self.v)
                self.v.append(key)
            indices.append(self.lookup[key])
        self.faces.append(indices)
        self.smooth.append(smooth)
        self.uv.extend(uv if uv is not None else [(0.77,0.73)]*len(points))

    def bridge(self, low, high, v0=0, v1=1, smooth=True):
        length = 0.
        for i in range(len(low)):
            j = (i+1)%len(low)
            end = length + dist(low[i],low[j])
            self.face([low[i],low[j],high[j],high[i]],
                      [(length,v0),(end,v0),(end,v1),(length,v1)], smooth)
            length = end

    def box(self, x,y,z, w,d,h):
        low = [(x+a*w/2,y+b*d/2,z) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        high = [(a,b,z+h) for a,b,_ in low]
        self.face(low[::-1])
        self.face(high)
        self.bridge(low,high,smooth=False)
        self.uv[-16:]=[(.77,.73)]*16

    def tube(self, path, radii, axis=(0,1,0), n=8, caps=False):
        # One fixed transverse direction around a planar bent steel tube.
        points = np.asarray(path, dtype=float)
        axis = np.asarray(axis, dtype=float)
        major, minor = radii if isinstance(radii, tuple) else (radii,radii)
        last = len(points)-1
        for i,p in enumerate(points):
            tangent = points[min(i+1,last)]-points[max(0,i-1)]
            transverse = np.cross(tangent, axis)
            transverse /= np.linalg.norm(transverse)
            ring = [p+major*cos(t)*axis+minor*sin(t)*transverse
                    for t in (2*pi*j/n for j in range(n))]
            if i:
                self.bridge(prev,ring)
            elif caps:
                self.face(ring[::-1])
            prev=ring
        if caps:
            self.face(ring)

    def create(self, parent, collection, folder, rgb, rough, metallic=0):
        import bpy
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v, [], self.faces)
        mesh.polygons.foreach_set('use_smooth', np.array(self.smooth, dtype=bool))
        mesh.uv_layers.new().data.foreach_set('uv', np.asarray(self.uv,dtype='f').ravel())
        mesh.update()
        mat=bpy.data.materials.new(self.name)
        mat.use_nodes=True
        mat.use_backface_culling=False
        mat.diffuse_color=[*[(x/255)**2.2 for x in bytes.fromhex(rgb)],1]
        mat.roughness=rough
        shader=mat.node_tree.nodes['Principled BSDF']
        shader.inputs['Base Color'].default_value=mat.diffuse_color
        shader.inputs['Roughness'].default_value=rough
        shader.inputs['Metallic'].default_value=metallic
        file=folder/(self.name+'.jpg')
        if file.exists():
            tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
            tex.location=(-540,220)
            tex.image=bpy.data.images.load(str(file))
            tex.image.pack()
            tex.image.filepath='//'+file.name
            mat.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(self.name,mesh)
        collection.objects.link(obj)
        obj.parent=parent


def tabletop(top, edge):
    # 650 × 450 × 20 mm nominal. The top and bottom veneer curl over the plies.
    rings=[]
    for inset,z in [(.004,.710),(.0011,.711),(.0,.714),(.0,.726),(.0011,.729),(.004,.730)]:
        p=[]
        for j,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for k in range(6):
                a=(j+k/5)*pi/2
                p.append((sx*.206+(.019-inset)*cos(a),sy*.306+(.019-inset)*sin(a),z))
        if rings:
            edge.bridge(rings[-1],p,(rings[-1][0][2]-.71)/.02,(z-.71)/.02)
        rings.append(p)
    for ring in (rings[0][::-1],rings[-1]):
        top.face(ring,[(.5+y/.65,.5-x/.45) for x,y,z in ring])


def seat_height(u,v):
    return .44+.008*(v/.196)**2-.015*max(0,(-u-.12)/.055)**2+.003*(u/.175)**2


def back_x(y,v):
    return .691+.19*v-.029*(y/.199)**2


def chair_pan(seat,edge,back):
    # The seat is shallowly dished and rolls off at the front. The back
    # slants away from the sitter and curves inward under the shoulder blades.
    w,d,r = (.398,.172,.021) if back else (.35,.392,.028)
    def coords(width,count):
        limit=width/2-r
        return [-width/2,-limit-r*.71,*np.linspace(-limit,limit,count),limit+r*.71,width/2]
    us=coords(w,5)
    vs=coords(d,3 if back else 5)
    def shape(u,v,inset,t):
        p=np.maximum(np.abs((u,v))-(np.array([w,d])/2-r),0)
        a=np.linalg.norm(p)
        if a:
            u,v=np.array([u,v])+np.sign([u,v])*p*(max(p)/r*(r-inset)/a-1)
        if back:
            return back_x(u,v)+t,u,.735+v+.004*(u/.199)**2
        return .473+u,v,seat_height(u,v)+t
    def boundary(rows):
        return (rows[0][:-1]+[row[-1] for row in rows[:-1]]+
                rows[-1][:0:-1]+[row[0] for row in rows[:0:-1]])
    # Round-over on each side is 1.7 mm. The plywood line crosses the full rim.
    for i,(inset,t) in enumerate(((.0017,-.013),(0,-.0113),(0,-.0017),(.0017,0))):
        rows=[[shape(u,v,inset,t) for u in us] for v in vs]
        ring=boundary(rows)
        if i:
            edge.bridge(prev,ring,(prev_t+.013)/.013,(t+.013)/.013)
        prev,prev_t=ring,t
        if i not in (0,3):
            continue
        for j in range(len(vs)-1):
            for k in range(len(us)-1):
                p=[rows[j][k],rows[j][k+1],rows[j+1][k+1],rows[j+1][k]]
                if not i:
                    p.reverse()
                uv=[(.5+y/w,.5+(z-.735)/d) if back else (.5+y/d,.5+(x-.473)/w) for x,y,z in p]
                seat.face(p,uv,True)


def foot(metal,rubber,x,y,length):
    # Oblong metal skid, resting on two grey shoes with flat soles.
    def section(x,width,height,bottom):
        return [(x,y+width*a,bottom+height*b) for a,b in
                ((-.83,0),(.83,0),(1,.16),(1,.59),(.74,.88),(.37,1),(-.37,1),(-.74,.88),(-1,.59),(-1,.16))]
    metal.bridge(*[section(x+s*(length/2-.019),.021,.029,.005) for s in (-1,1)])
    for s in (-1,1):
        a=x+s*length/2
        rings=[section(a-s*.033,.0225,.036,0),section(a-s*.004,.0225,.036,0),
               section(a,.020,.032,.002)]
        if s<0:
            rings.reverse()
        for i in (0,1):
            rubber.bridge(rings[i],rings[i+1])
        rubber.face(rings[-1])
        rubber.face(rings[0][::-1])


def furniture_frame(metal, rubber, plated):
    for s in (-1,1):
        y=s*.27
        foot(metal,rubber,0,y,.416)
        # Lower and upper sections of the telescoping upright.
        metal.tube([(0,y,.027),(0,y,.417)],(.0145,.022),n=12,caps=True)
        metal.tube([(0,y,.403),(0,y,.697)],(.013,.020),n=12)
        metal.tube([(0,y,.025),(0,y,.038)],(.0165,.024),n=10,caps=True)
        metal.box(.0,y,.682,.342,.028,.028)
        for z in (.328,.358,.388):
            rubber.tube([(0,y+s*.014,z),(0,y+s*.015,z)],.0037,(1,0,0),6,True)

        y=s*.168
        foot(metal,rubber,.47,y,.456)
        metal.tube([(.466,y,.027),(.466,y,.417)],(.014,.019),n=10)
        bend=[(.633+.034*sin(a),y,.452-.034*cos(a)) for a in (j*pi/10 for j in range(6))]
        metal.tube([(.309,y,.418),*bend,(.667,y,.65),(.695,y,.803)],.011,n=10,caps=True)
        # Recessed screw centres and dark pads between the seat and the frame.
        for z in (.677,.788):
            x=back_x(y,z-.735)-.013
            plated.tube([(x-.003,y,z),(x+.017,y,z)],.0075,n=10,caps=True)
            rubber.tube([(x-.0036,y,z),(x,y,z)],.0028,n=6,caps=True)
        for x in (.332,.58):
            z=seat_height(x-.473,y)
            rubber.tube([(x,y,.423),(x,y,z-.011)],.009,n=8,caps=True)
            plated.tube([(x,y,z-.003),(x,y,z+.0017)],.0069,n=10,caps=True)
            rubber.tube([(x,y,z),(x,y,z+.0023)],.0024,n=6,caps=True)

    # The side posts join a rounded U shaped footrest in front of the desk.
    path=[(0,-.27,.133)]
    for s in (-1,1):
        for j in range(6):
            a=(j if s<0 else 5-j)*pi/10
            path.append((-.115-.043*sin(a),s*(.227+.043*cos(a)),.133))
    path.append((0,.27,.133))
    metal.tube(path,.0097,(0,0,1))
    for x,z,r in [(.466,.145,.009),(.346,.417,.009),(.572,.417,.009)]:
        metal.tube([(x,-.168,z),(x,.168,z)],r,(0,0,1))


def screen(panel, tray, plated):
    # Flexible, three-sided privacy board. Its two side openings pass all
    # the way through; the bag hooks are visible behind them.
    panel.box(-.202,0,.43,.0025,.62,.279)
    panel.uv[-4:]=[(0,0),(1,0),(1,1),(0,1)]  # -X face only
    for s in (-1,1):
        def point(x,z,layer=0):
            return x,s*(.3076+layer*.0024),z
        def hole(i,layer=0):
            a=i*pi/10
            return point(.006+.051*cos(a),.639+.0295*sin(a),layer)
        # Connect the oval to concentric rectangular bounds without alpha masks.
        def rim(i,layer):
            a=i*pi/10
            if i in (2,8,12,18):
                return point(.006+(.068 if cos(a)>0 else -.068),.639+(.049 if sin(a)>0 else -.049),layer)
            k=min(.068/max(abs(cos(a)),.0001),.049/max(abs(sin(a)),.0001))
            return point(.006+k*cos(a),.639+k*sin(a),layer)
        for i in range(20):
            j=(i+1)%20
            for layer in (0,1):
                loop=[hole(i,layer),hole(j,layer),rim(j,layer),rim(i,layer)]
                panel.face(loop if layer==(s>0) else loop[::-1])
            loop=[hole(i),hole(i,1),hole(j,1),hole(j)]
            panel.face(loop if s<0 else loop[::-1])
        for left,right,base,h in [(-.20075,-.062,.43,.279),(.074,.11,.43,.279),
                                  (-.062,.074,.43,.16),(-.062,.074,.688,.021)]:
            panel.box((left+right)/2,s*.3088,base,right-left,.0024,h)
        hook=[(.006,s*.283,.663),(.006,s*.297,.631),(.006,s*.308,.629),(.006,s*.318,.634),
              (.006,s*.319,.649)]
        plated.tube(hook,.0036,(1,0,0),n=6,caps=True)
    # Open book tray. The reader sees the dark rolled edge at the seat side.
    tray.box(.004,0,.61,.369,.497,.008)
    tray.box(-.178,0,.617,.008,.498,.094)
    for s in (-1,1):
        tray.box(.004,s*.247,.617,.369,.007,.092)
        tray.box(.004,s*.261,.695,.369,.027,.014)
    tray.tube([(.189,-.25,.616),(.189,.25,.616)],.006,(0,0,1))


def build():
    """Add the prototype to the active collection. The caller owns placement."""
    import bpy
    collection=bpy.context.collection
    parent=bpy.data.objects.new('PupilDesk',None)
    collection.objects.link(parent)
    parent.empty_display_size=.12
    with TemporaryDirectory() as temp:
        subprocess.run(['python3',str(Path(__file__).resolve()),'--textures',temp],check=True)
        top,seat,edge,frame,caps,panel,tray,plated=[Surface(key) for key in
            ('Top','Seat','Edge','Frame','Caps','Panel','Tray','Plated')]
        tabletop(top,edge)
        chair_pan(seat,edge,False)
        chair_pan(seat,edge,True)
        furniture_frame(frame,caps,plated)
        screen(panel,tray,plated)
        for surface,rgb,roughness,metallic in [
            (top,'c99d72',.32,0),(seat,'b37c48',.39,0),(edge,'9f6a3e',.45,0),
            (frame,'b6b9b0',.4,.23),(caps,'656874',.71,0),(panel,'e6e6e7',.31,0),
            (tray,'434546',.54,.12),(plated,'d6d3c9',.28,.71)]:
            surface.create(parent,collection,Path(temp),rgb,roughness,metallic)
    return parent


if __name__=='__main__' and '--textures' in sys.argv:
    textures(Path(sys.argv[sys.argv.index('--textures')+1]))
