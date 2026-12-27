"""Hanbom's south elevation in metres. See docs/school-cladding.md.

Call install() after building the campus palette, before creating materials.
Call project() after the main block's bay scaling and height correction,
before constructing the remaining campus. No geometry is added.
"""
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

# The tint is separate from the greyscale image, as for the other campus
# finishes. Rose and Siding use the same joint layout and share one image.
roughness = dict(Panel=.49, Rose=.67, Siding=.72, StairClad=.79)
tints = dict(Panel='cbd0d6', Rose='ab7c87', Siding='eeeae5', StairClad='e8e6e3')
patterns = dict(Panel='Silver', Rose='Long', Siding='Long', StairClad='Stair')
BAYS, STOREYS = 3, 2


def bake(folder):
    """Generate periodic joint and weathering maps using NumPy and Pillow."""
    import numpy as np
    from PIL import Image

    rng = np.random.default_rng(198003)
    # Normalised bay and storey coordinates, increasing from the bottom.
    w,h = 576*BAYS,448*STOREYS
    x = (np.arange(w,dtype='f')[None,:]+.5)*BAYS/w
    z = (np.arange(h,dtype='f')[:,None]+.5)*STOREYS/h
    u,v = x%1,z%1

    def noise(nx,ny):
        """Wrap the coarse lattice before interpolating across image edges."""
        n = rng.normal(size=(ny,nx)).astype('f')
        a = np.pad(n,1,mode='wrap')
        return np.asarray(Image.fromarray(a).resize((w,h), Image.Resampling.BICUBIC,
                                                    box=(1,1,nx+1,ny+1)))

    def band(d,width,depth):
        # Dark seal, with a very thin lighter return on one edge. Keep
        # distant self-shadowing and daylight to the scene lights.
        groove = depth*np.clip((width*.68-abs(d))/(width*.42),0,1)
        lip = depth*.18*np.exp(-((d-width*.93)/(width*.46))**2)
        return lip-groove

    def save(key,grey):
        im = Image.fromarray(np.clip(grey[::-1]*255+.5,0,255).astype('uint8'))
        # Single-channel JPEG, packed as-is in the .blend. glTF uses tints.
        if key=='Stair':
            im = im.resize((3*w//4,3*h//4),Image.Resampling.LANCZOS)
        im.save(folder/(key+'.jpg'),quality=90,optimize=True)

    # Approximately 72 cm of combined pier in one 4.63 m window group.
    # Three broad silver panels over the window, then a narrower return
    # between neighbouring openings. There is no joint at the pier centre.
    edge = .078
    third = (1-2*edge)/3
    seams = np.asarray([edge+i*third for i in range(4)],'f')
    col = np.searchsorted(seams,u)
    cell = (x.astype(int)*4+col)%(BAYS*4)
    course = (z.astype(int)*3+np.searchsorted([.255,.75],v))%(STOREYS*3)
    tint = rng.uniform(-.016,.014,(STOREYS*3,BAYS*4))
    silver = .966+tint[course,cell]
    silver += .006*noise(13,7)+.0035*noise(109,5)+.004*noise(w,h)
    for seam in seams:
        silver += band(u-seam,.0044,.52)
    for seam in (0,.255,.75):
        silver += band((v-seam+.5)%1-.5,.0052,.53)
    # Rain trails start at a small number of corner joints and taper
    # downwards. No black lines around the openings or baked canopy shadow.
    def runoff(seams,rate):
        marks = np.zeros((h,w),'f')
        for i in range(BAYS):
            for joint in seams:
                for j in range(STOREYS):
                    if rng.random()>.61:
                        continue
                    dx = (x-i-joint+BAYS/2)%BAYS-BAYS/2
                    down = (j+.255-z)%STOREYS
                    spread = rng.uniform(.003,.009)+down*.009
                    fade = np.exp(-down/rng.uniform(.09,.29))
                    marks += np.exp(-(dx/spread)**2)*fade*rate
        return marks
    silver -= runoff(seams,.051)
    save('Silver',silver)

    # Below the upper silver band the bright and pink bays have far
    # fewer joints. One fine reveal runs just above the heads of the
    # windows, the other is near mid-height of the continuous spandrel.
    long = .969+.005*noise(21,16)+.005*noise(134,9)+.005*noise(w,h)
    pier = np.minimum(u,1-u)-edge
    long += band((v+.5)%1-.5,.006,.44)*np.where(pier<0,.27,1)
    long += band(v-.809,.006,.49)
    long += band(v-.75,.0043,.19)
    long += band(pier,.004,.27)*np.where((v>.255)&(v<.75),.3,1)
    # Small variations in the direction of wash below a window sill.
    damp = np.exp(-((.255-v)%1)/.22)
    long -= damp*.023*np.maximum(0,noise(131,6)-.47)
    long -= runoff((edge,1-edge),.091)
    save('Long',long)

    # Broad, chalkier stair returns. Weak horizontal lines and uneven
    # runoff are visible on the east side, not a grid of square tiles.
    stair = .971+.008*noise(12,10)+.007*noise(192,8)+.006*noise(w,h)
    stair += band((v+.25)%.5-.25,.005,.28)
    stair -= .024*np.maximum(0,noise(52,4)-.65)
    save('Stair',stair)


def install(palette,finishes):
    """Append the stair finish without reordering pre-existing material IDs."""
    import bpy
    palette.update(tints)
    with TemporaryDirectory() as folder:
        subprocess.run(['python3',str(Path(__file__).resolve()),'--bake',folder],check=True)
        images = {}
        for name,key in patterns.items():
            if key not in images:
                path = Path(folder)/(key+'.jpg')
                img = bpy.data.images.load(str(path))
                img.name = 'Hanbom '+key
                img.pack()
                img.filepath = '//Hanbom-'+key+'.jpg'
                images[key] = img
            finishes[name] = images[key]


def project(vertices,faces,indices,uv,palette,bay,lift):
    """Align adjacent boxes to one datum; UVs follow the fitted wall.

    The front of the upper windows is one continuous silver system. The
    return walls use the north axis, rather than a copy of the front UVs.
    Leave white signs, entrance fittings and all non-cladding faces alone.
    """
    from school_profile import profile
    pitch = profile['floor']
    upper = lift+4*pitch+2.73
    roof = lift+19.8
    keys = list(palette)
    ids = {keys.index(name) for name in patterns}
    white = keys.index('White')
    stair = keys.index('StairClad')

    def level(z):
        # Two courses from the fifth-storey head to the parapet coping.
        if z>upper:
            return 4.75+.5*(z-upper)/(roof-upper)
        # The ground floor is taller. Carry its long grooves through the
        # extra height instead of compressing every upper window course.
        if z<lift+pitch:
            start = profile['threshold']+2.73
            if z>start:
                return .75+.25*(z-start)/(lift+pitch-start)
            return (z-profile['threshold'])/pitch
        return (z-lift)/pitch

    start = 0
    for i,face in enumerate(faces):
        offset = start
        start += len(face)
        mat = indices[i]
        if mat!=white and mat not in ids:
            continue
        pts = [vertices[j] for j in face]
        if mat==white:
            if min(abs(x) for x,_,_ in pts)<8*bay-.1:
                continue
            if max(z for _,_,z in pts)-min(z for _,_,z in pts)<12:
                continue
            mat = indices[i] = stair
        width = max(x for x,_,_ in pts)-min(x for x,_,_ in pts)
        depth = max(y for _,y,_ in pts)-min(y for _,y,_ in pts)
        horizontal = max(z for _,_,z in pts)-min(z for _,_,z in pts)<1e-6
        for k,(x,y,z) in enumerate(pts):
            u = x if width>=depth or horizontal else y
            v = (y/pitch if horizontal else
                 (z-lift)/pitch if mat==stair else level(z))
            uv[offset+k] = (u/(bay*BAYS),v/STOREYS)
    if start!=len(uv):
        raise ValueError('Campus UV loop count must match before cladding projection')


if __name__=='__main__' and '--bake' in sys.argv:
    bake(Path(sys.argv[-1]))
