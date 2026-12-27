"""Four bays of Hanbom's upper corridor. Campus coordinates in metres.
build() creates the hall in the current scene. Call south() separately for
the remaining room-side infill, leaving out the two operable doors.
"""
from math import sin, cos, pi
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import sys
import numpy as np

X0, X1, BAY = 4.63, 23.15, 4.63
S, N = 7.64, 10.86
Z, H = 9.08, 2.95


def textures(folder):
    """Make the veneer, parquet, acoustic tile and clock artwork from scratch."""
    from PIL import Image, ImageDraw, ImageFont
    rng = np.random.default_rng(20230703)

    def save(key, a, quality=88):
        if not isinstance(a, Image.Image):
            a = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
        a.save(folder/(key+'.jpg'), quality=quality, subsampling=0)

    def noise(w,h,n,m):
        im=Image.fromarray(rng.normal(size=(m,n)).astype('f'))
        return np.asarray(im.resize((w,h),Image.Resampling.BICUBIC))

    # The photographed finish is made of staggered boards, each carrying a
    # finer print of short dark and light sticks. All long edges run E–W.
    w,h = 1840,1280
    rgb=np.zeros((h,w,3),'f')
    for row in range(16):
        i=row*80
        for j in range(8):
            x=-rng.integers(15,65)
            while x<w:
                end=x+rng.integers(67,277)
                warm=rng.normal(0.,3)
                tint=rng.uniform(.69,1.31)
                base=(np.array([107,89,77])+[warm,0,-warm])*tint
                patch=rgb[i+j*10:i+j*10+10,max(0,x):end]
                patch[:]=base
                patch[0]*=.91
                patch[-1]*=1.05
                patch[:,0]*=.9
                x=end
        # Divisions in the larger glued planks, including the tiny bevel.
        for x in range(115*(row%4),w,w//4):
            rgb[i:i+80,x]*=.59
            rgb[i:i+80,x+1]*=1.36
        rgb[i]*=.62
        rgb[i+1]*=1.27
    sheen=1+.065*noise(w,h,51,h)+.029*noise(w,h,14,47)+.044*rng.normal(size=(h,w))
    surface=Image.fromarray(np.clip(rgb*sheen[:,:,None],0,255).astype('uint8'))
    draw=ImageDraw.Draw(surface,'RGBA')
    for _ in range(930):
        x,y=rng.integers(0,w),rng.integers(0,h)
        draw.line((x,y,x+rng.integers(-62,63),y+rng.integers(-19,20)),
                  (233,221,212,rng.integers(9,42)))
    save('Floor',surface,91)

    # Warm vertical paper grain, ash wall panelling and the cross-grain cap.
    w,h=512,1024
    y,x=np.indices((h,w))
    for key,color,contrast in [('Wall',[229,217,197],.57),('Panel',[173,145,115],1)]:
        phase=x*.37+noise(w,h,3,6)*1.05+.5*np.sin(y*.014)
        v=1+contrast*(.038*noise(w,h,41,6)+.039*noise(w,h,w,14)
            -.031*np.cos(phase)**8+.016*rng.normal(size=(h,w)))
        im=v[:,:,None]*color
        save(key,im)
        if key=='Panel':
            save('Trim',im.transpose(1,0,2)*1.035)

    # Four-by-two grid of staggered flecked lay-in panels per repeat.
    im=Image.fromarray(np.clip(rng.normal(1,.013,(720,720,1))*[218,217,206],0,255).astype('uint8'))
    d=ImageDraw.Draw(im)
    for row in range(4):
        y=row*180
        d.line((0,y,719,y),'#98968c')
        for x in range(180*(row%2),720,360):
            d.line((x,y,x,y+180),'#a6a299')
    for y in range(6,720,10):
        for x in range(4,720,10):
            if rng.random()<.27: continue
            a=x+rng.integers(-2,3)
            b=y+rng.integers(-2,3)
            d.line((a,b,a+rng.integers(-1,2),b+rng.integers(1,4)),
                   '#858381' if rng.random()<.55 else '#a4a096')
    save('Ceiling',im,90)

    clock=Image.new('RGB',(384,384),'#f3f1e7')
    d=ImageDraw.Draw(clock)
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',37)
    def polar(i,r):
        return 192+r*sin(i*pi/30),192-r*cos(i*pi/30)
    for i in range(60):
        d.line([polar(i,163 if i%5==0 else 173),polar(i,181)],'#22282f',5 if i%5==0 else 2)
        if i%5==0:
            d.text(polar(i,133),str(i//5 or 12),'#182024',font=font,anchor='mm')
    save('Dial',clock,93)


def materials():
    import bpy
    def add(key,color,rough=.6,metal=0,glow=0):
        name='Corridor'+key
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        node=mat.node_tree.nodes['Principled BSDF']
        c=[(v/255.)**2.2 for v in bytes.fromhex(color)]+[1]
        mat.diffuse_color=c
        node.inputs['Base Color'].default_value=c
        node.inputs['Roughness'].default_value=rough
        node.inputs['Metallic'].default_value=metal
        if glow:
            node.inputs['Emission Color'].default_value=c
            node.inputs['Emission Strength'].default_value=glow
        image=folder/(key+'.jpg')
        if image.exists():
            src=mat.node_tree.nodes.new('ShaderNodeTexImage')
            src.image=bpy.data.images.load(str(image))
            src.image.pack()
            src.image.filepath='//'+name+'.jpg'
            src.location=(-530,220)
            mat.node_tree.links.new(src.outputs['Color'],node.inputs['Base Color'])
    with TemporaryDirectory() as temp:
        folder=Path(temp)
        subprocess.run(['python3',str(Path(__file__).resolve()),'--textures',temp],check=True)
        add('Floor','705d50',.31)
        add('Wall','e5d9c5')
        add('Panel','ad9173')
        add('Trim','ae9578',.47)
        add('Ceiling','dad9ce',.84)
        add('Oak','b38e6d')
        add('Frame','cfb69a',.4)
        add('Frost','97abae',.37)
        add('Dial','f2f2ed',.42)
        add('Dark','2e2c2b',.7)
        add('Seam','726152')
        add('Seal','474849')
        add('White','e4e2d7',.42)
        add('Light','f4faff',.3,0,3.65)
        add('Rails','c0c1bd',.25,.76)
        add('Steel','898680',.42,.35)
        add('Hand','a5311d')
        add('Exit','3eab8e',.45,0,.54)


class Assembly:
    """One mesh, material groups within it. z arguments are relative to 3F."""
    def __init__(self):
        self.verts,self.faces,self.uv,self.keys,self.smooth=[],[],[],[],[]

    def patch(self,key,indices,uv=None,smooth=False):
        self.faces.append(indices)
        self.uv.extend(uv or [(0,0)]*len(indices))
        self.keys.append(key)
        self.smooth.append(smooth)

    def box(self,k,x,y,z,w,d,h):
        i=len(self.verts)
        self.verts.extend((x+sx*w/2,y+sy*d/2,Z+z+dz*h) for dz in (0,1)
                           for sx,sy in [(-1,-1),(1,-1),(1,1),(-1,1)])
        for ids,axis in [((3,2,1,0),'xy'),((4,5,6,7),'xy'),((0,1,5,4),'xz'),
                         ((1,2,6,5),'yz'),((2,3,7,6),'xz'),((3,0,4,7),'yz')]:
            pts=[i+n for n in ids]
            uv=[]
            for p in pts:
                a,b,c=self.verts[p]
                if k=='Floor':
                    uv.append((a/BAY,(b-S)/(N-S)))
                elif k=='Ceiling':
                    uv.append((a/1.2,b/1.2))
                else:
                    u,v=(a,b) if axis=='xy' else (a if axis=='xz' else b,c-Z)
                    scale=(2.4,.76) if k=='Trim' else (1.15,2.30)
                    uv.append((u/scale[0],v/scale[1]))
            self.patch(k,pts,uv)

    def rod(self,k,a,b,r,n=12):
        from mathutils import Vector
        start=len(self.verts)
        direction=(Vector(b)-Vector(a)).normalized()
        u=direction.orthogonal().normalized()
        v=direction.cross(u)
        for p in (a,b):
            center=Vector(p)+Vector((0,0,Z))
            for i in range(n):
                q=2*pi*i/n
                self.verts.append(tuple(center+r*(u*cos(q)+v*sin(q))))
        for i in range(n):
            p,q=start+i,start+(i+1)%n
            self.patch(k,[p,q,q+n,p+n],smooth=True)
        self.patch(k,list(reversed(range(start,start+n))))
        self.patch(k,list(range(start+n,start+2*n)))

    def finish(self,name):
        import bpy
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.verts,[],self.faces)
        ids={k:i for i,k in enumerate(dict.fromkeys(self.keys))}
        for key in ids:
            mesh.materials.append(bpy.data.materials['Corridor'+key])
        mesh.polygons.foreach_set('material_index',np.asarray([ids[k] for k in self.keys],dtype='i'))
        mesh.polygons.foreach_set('use_smooth',np.asarray(self.smooth,dtype=bool))
        mesh.uv_layers.new().data.foreach_set('uv',np.asarray(self.uv,dtype='f').ravel())
        mesh.update()
        o=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(o)
        return o


def dado(a,l,r,y,s):
    """Veneered boards with narrow, recessed joints and a projecting cap."""
    if r<=l:
        return
    x,w=(l+r)/2,r-l
    cap=y+s*.004
    a.box('Seam',x,y-s*.006,0,w,.004,.94)
    n=max(1,round(w/.302))
    step=w/n
    for i in range(n):
        mid=l+(i+.5)*step
        a.box('Panel',mid,y-s*.002,.063,step-.003,.004,.726)
        if i%7==2:
            a.box('Seam',mid,y+s*.0006,.677,.016,.001,.016)
    for k,z,h,t in [('Dark',0,.022,.005),('Trim',.022,.061,.011),
                    ('Seam',.781,.008,.009),('Trim',.789,.151,.015),
                    ('Oak',.94,.008,.017)]:
        a.box(k,x,cap,z,w,t,h)


def south(x1,x2,windows=()):
    """Add an independent veneer over the 7.63 m classroom wall.

    windows holds the pairs of campus X extents of the room's high lights.
    Their recessed glass comes from the classroom, not this cover.
    """
    if x2<=x1:
        raise ValueError('south() needs a wall span of positive length')
    a=Assembly()
    def wall(l,r,z,top):
        if r>l:
            a.box('Wall',(l+r)/2,S-.005,z,r-l,.01,top-z)
    dado(a,x1,x2,S,1)
    wall(x1,x2,.94,2.255)
    wall(x1,x2,2.828,H)
    cursor=x1
    for l,r in sorted(windows):
        if not cursor<=l<r<=x2:
            raise ValueError('transom falls outside this wall')
        wall(cursor,l,2.255,2.828)
        # Anodised aluminium lips, track and alternating sliding leaves.
        for z,k,h in [(2.255,'Steel',.037),(2.292,'Seal',.007),
                      (2.775,'Seal',.007),(2.782,'Steel',.046)]:
            a.box(k,(l+r)/2,S-.023,z,r-l,.053,h)
        step=(r-l)/4
        for j in range(5):
            x=l+step*j
            a.box('Steel',x,S-.021,2.291,.038,.052,.491)
            a.box('Seal',x+.011,S+.006,2.295,.004,.002,.481)
            if j%2:
                a.box('Dark',x-.014,S+.008,2.34,.009,.014,.045)
        cursor=r
    wall(cursor,x2,2.255,2.828)
    a.box('Steel',(x1+x2)/2,S+.004,H-.022,x2-x1,.01,.022)
    return a.finish('Corridor South')


def neighbours(a):
    # For the two adjacent rooms only a single opaque layer is needed beyond
    # the veneer. The central room actually connects through its two doors.
    for l in (X0,X1-BAY):
        r=l+BAY
        a.box('Frost',(l+r)/2,S-.066,0,BAY,.108,H)
        south(l,r,[(l+1.1,l+3.67)])


def sash(a,x,y,z,w,h):
    """Outer ash band, stepped rebate, narrow dark seals and recessed pulls."""
    k='Frame'
    for sign in (-1,1):
        u=x+sign*(w/2-.026)
        a.box(k,u,y,z,.052,.052,h)
        a.box(k,x,y,z+(h-.052 if sign>0 else 0),w-.104,.052,.052)
        a.box('White',u-sign*.029,y+.002,z+.051,.006,.041,h-.102)
        a.box('Seal',u-sign*.034,y+.004,z+.051,.004,.027,h-.102)
        a.box('Seal',x,y+.004,z+(.052 if sign<0 else h-.057),w-.113,.026,.005)


def north(a):
    # The field of view is deliberately clear: no baked view in the panes.
    a.box('Wall',(X0+X1)/2,N+.07,0,X1-X0,.14,.953)
    a.box('Wall',(X0+X1)/2,N+.07,2.853,X1-X0,.14,H-2.853)
    a.box('Steel',(X0+X1)/2,N-.006,H-.026,X1-X0,.013,.026)
    dado(a,X0,X1,N-.01,-1)
    for j in range(4):
        x=X0+BAY*(j+.5)
        w=4.02
        for s in (-1,1):
            a.box('Wall',x+s*(w+BAY)/4,N+.07,.953,(BAY-w)/2,.14,1.9)
            a.box('White',x+s*(w/2-.024),N+.081,.958,.048,.112,1.893)
            a.box('Frame',x+s*(w/2-.066),N+.066,.972,.039,.084,1.833)
        a.box('White',x,N+.008,.949,w+.026,.254,.024)
        a.box('Oak',x,N-.117,.946,w+.026,.009,.012)
        for z,h in [(.973,.045),(2.244,.065),(2.802,.049)]:
            a.box('Frame',x,N+.077,z,w-.09,.12,h)
        for y in (N+.029,N+.098):
            a.box('Steel',x,y,1.018,w-.166,.009,.007)
        a.box('Frame',x,N+.077,1.018,.068,.122,1.784)
        for s in (-1,1):
            # Two transom panes per opening above four sliding sashes.
            cx=x+.975*s
            for k in (-1,1):
                a.box('Seal',cx,N+.061,2.309+(.481 if k>0 else 0),1.881,.035,.012)
                a.box('Seal',cx+k*.937,N+.061,2.321,.011,.035,.47)
            shift=[.0,.235,.0,.082][j] if s>0 else 0
            sash(a,x+s*.518,N+.034,1.025,.982,1.216)
            sash(a,x+s*(1.453-shift),N+.093,1.025,.956,1.216)
            pull=x+s*(1.903-shift)
            a.box('Steel',pull,N+.062,1.436,.026,.011,.118)
            a.box('Dark',pull,N+.055,1.448,.012,.005,.094)
            if not shift:
                a.box('Seal',x+s*1.904,N+.084,1.026,.026,.025,1.213)
        # Continuous polished guard rails in front of the sliding tracks.
        for h in (1.303,1.598):
            a.rod('Rails',(x-w/2-.04,N-.078,h),(x+w/2+.04,N-.078,h),.019,16)
            for s in (-1,1):
                u=x+s*(w/2+.021)
                a.box('Steel',u,N-.047,h-.045,.041,.1,.09)
                a.rod('Rails',(u-.024,N-.078,h),(u+.024,N-.078,h),.033,14)
                for dz in (-.03,.03):
                    a.rod('Dark',(u,N-.101,h+dz),(u,N-.094,h+dz),.0034,6)
            a.box('Steel',x,N-.021,h-.057,.027,.076,.114)
            for dz in (-.039,.039):
                a.rod('Seal',(x,N-.066,h+dz),(x,N-.057,h+dz),.004,8)


def end_wall(a):
    """Closed frosted doors at the east limit of the playable hall."""
    mid=(S+N)/2
    front=X1+.068
    back=front+.09
    # Inset the doors so that their pulls never enter the walking area.
    a.box('Floor',(X1+back)/2,mid,-.07,back-X1,N-S,.07)
    a.box('Ceiling',(X1+back)/2,mid,H,back-X1,N-S,.063)
    for y in (S-.04,N+.04):
        a.box('Wall',(X1+back)/2,y,0,back-X1,.08,H)
    a.box('Wall',(front+back)/2,mid,2.43,.09,N-S,H-2.43)
    for s in (-1,1):
        a.box('Wall',(front+back)/2,mid+s*1.26,0,.09,.70,2.43)
    a.box('Wall',back+.075,mid,0,.14,N-S,H)
    for s in (-1,1):
        y=mid+s*1.251
        a.box('Panel',front-.002,y,0,.006,.708,.943)
        a.box('Trim',front-.005,y,.795,.008,.715,.153)
        a.box('Dark',front-.002,y,0,.009,.713,.055)
    # Each leaf, frame and handle sits entirely behind the end stop.
    a.box('Seal',back+.002,mid,0,.004,1.82,2.44)
    for s in (-1,1):
        y=mid+s*.442
        a.box('Frost',back-.001,y,.17,.001,.815,2.1)
        for t in (-1,1):
            a.box('Steel',back-.004,y+t*.414,.03,.014,.042,2.38)
        for z,h in [(.02,.155),(.85,.078),(2.267,.131)]:
            a.box('Steel',back-.005,y,z,.017,.835,h)
        a.rod('Rails',(back-.073,mid+s*.104,.809),(back-.073,mid+s*.104,1.16),.012)
        for z in (.833,1.139):
            a.rod('Rails',(back-.073,mid+s*.104,z),(back,mid+s*.104,z),.01)
    a.box('White',front-.019,mid,2.555,.056,.385,.16)
    a.box('Exit',front-.049,mid,2.567,.006,.351,.135)
    # Simple arrow on the wayfinding panel, no campus names or room numbers.
    a.box('White',front-.054,mid,2.621,.005,.208,.024)
    for s in (-1,1):
        a.rod('White',(front-.058,mid+.104,2.633),(front-.058,mid+.061,2.633+s*.044),.009,8)


def overhead(a):
    mid=(S+N)/2
    a.box('Floor',(X0+X1)/2,mid,-.072,X1-X0,N-S,.072)
    a.box('Ceiling',(X0+X1)/2,mid,H,X1-X0,N-S,.063)
    for i in range(6):
        x=X0+(i+.5)*(X1-X0)/6
        a.box('Steel',x,mid,H-.018,1.229,.365,.018)
        a.box('White',x,mid,H-.037,1.203,.34,.019)
        a.box('Light',x,mid,H-.041,1.15,.28,.004)
        for s in (-1,1):
            a.box('Steel',x,mid+s*.163,H-.039,1.206,.007,.002)
        if i in (1,4):
            # Shallow service grille and stepped ceiling sensor.
            for y,r in [(mid-.306,.058),(mid,.107)]:
                x0=x+1.25
                a.rod('White',(x0,y,H-.021),(x0,y,H),r,18)
                if r>.1:
                    a.rod('Steel',(x0,y,H-.023),(x0,y,H-.019),.084,18)
                    for k in range(-5,6):
                        a.box('White',x0,y+k*.014,H-.028,.156-.0029*k*k,.007,.006)
                else:
                    a.rod('White',(x0,y,H-.039),(x0,y,H-.019),.043,14)


def clock(a,x):
    """Wall-mounted unit. The dial and hands are a static interpretation."""
    h=2.474
    a.box('White',x,S+.035,h-.192,.383,.066,.395)
    for side in (-1,1):
        for i in range(7):
            a.box('Steel',x+side*.184,S+.072,h-.146+i*.013,.011,.006,.005)
    a.rod('Steel',(x,S+.068,h),(x,S+.097,h),.169,40)
    a.rod('Dark',(x,S+.095,h),(x,S+.101,h),.155,40)
    indices,uv=[],[]
    for i in range(48):
        t=i*pi/24
        indices.append(len(a.verts))
        a.verts.append((x-.151*cos(t),S+.102,Z+h+.151*sin(t)))
        uv.append((.5+.5*cos(t),.5+.5*sin(t)))
    a.patch('Dial',indices,uv)
    for k,m,r,w,offset in [('Dark',50.7,.073,.006,.108),('Dark',10,.113,.004,.115),
                            ('Hand',33,.134,.0018,.122)]:
        a.rod(k,(x,S+offset,h),(x-r*sin(m*pi/30),S+offset,h+r*cos(m*pi/30)),w,8)
    a.rod('Dark',(x,S+.12,h),(x,S+.127,h),.009,12)
    a.box('White',x,S+.035,h+.265,.201,.065,.108)
    for i in range(5):
        a.box('Steel',x,S+.069,h+.282+i*.015,.145,.004,.005)


def build():
    """Create the hall in the active collection without touching other objects."""
    materials()
    a=Assembly()
    neighbours(a)
    north(a)
    overhead(a)
    end_wall(a)
    clock(a,19.04)
    return a.finish('Corridor')


if __name__=='__main__' and '--textures' in sys.argv:
    textures(Path(sys.argv[sys.argv.index('--textures')+1]))
