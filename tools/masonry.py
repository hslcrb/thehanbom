"""Generate two wrapping albedo / relief pairs for Hwaseong. Run with numpy, scipy and Pillow."""
from PIL import Image
from scipy.ndimage import gaussian_filter
import numpy as np

n=1024
rng=np.random.default_rng(1796)
y,x=np.indices((n,n))

def field(radius):
    a=gaussian_filter(rng.normal(size=(n,n)),radius,mode='wrap')
    return a/a.std()

def courses(key,nx,ny,brick):
    # One wrap covers a whole number of randomised courses. Give the rough
    # granite a deeper recess and broken corners, the brick a pale pointing.
    stone=not brick
    warp=field(5)*(.45+stone*1.22)+field(.8)*.52
    rows=(y+warp)*ny/n
    i=np.floor(rows).astype(int)%ny
    along=(x+field(3)*(.39+stone*1.3)+field(.9)*.42)*nx/n+rng.uniform(0,1,ny)[i]
    along+=(.08+stone*.101)*np.sin(2*np.pi*along/nx*3+i)
    j=np.floor(along).astype(int)%nx
    u,v=(.5-abs(along%1-.5))*n/nx,(.5-abs(rows%1-.5))*n/ny
    bevel=np.minimum(np.minimum(u,v),(u+v)*.69)+field(.56)*.61
    ridge=np.clip((bevel-1.23)/(.89+stone*2.73),0,1)
    tint=rng.normal(0,1,(ny,nx))[i,j]
    grain=field(.38)*.091+field(2.27)*.04+field(11)*.048+field(45)*.052
    light=(1+tint*.12+grain)*(.89+.11*ridge)
    palette=np.array([104,100,98] if brick else [163,151,131])
    rock=light[:,:,None]*palette+rng.normal(size=(ny,nx,1))[i,j]*[7,0,-8]
    grout=(1+grain[:,:,None])*([191,184,170] if brick else [58,53,45])
    f=np.clip(bevel-1.28,0,1)[:,:,None]
    img=rock*f+grout*(1-f)
    rough=gaussian_filter(ridge,1,mode='wrap')+grain*.9
    normals=np.stack([(np.roll(rough,1,axis)-np.roll(rough,-1,axis))*sign for axis,sign in [(1,.91),(0,-.91)]]+[np.ones_like(rough)],axis=2)
    normal=127.5*(1+normals/np.linalg.norm(normals,axis=2)[:,:,None])
    for suffix,pixels in [('',img),('-n',normal)]:
        Image.fromarray(np.clip(pixels,0,255).astype('uint8')).save('public/'+key+suffix+'.webp',quality=86)

courses('rampart',11,15,False)
courses('battlement',18,33,True)

rng=np.random.default_rng(1796)
# Packed decomposed granite, sparse aggregate and warm worn paths.
dust=field(.51)*.114+field(3)*.038+field(18)*.052+field(47)*.047
base=np.array([175,144,108])
grit=(1+dust[:,:,None])*base
for _ in range(1650):
    i,j=rng.integers(0,n,2)
    r=rng.uniform(.69,3.02)
    u,v=np.ogrid[-4:5,-4:5]
    cover=np.clip(r-np.sqrt((u*.78)**2+(v*1.14)**2),0,1)
    spots=(i+u)%n,(j+v)%n
    grit[spots]*=(1+cover*(rng.uniform(-.41,.33)-.055*u))[:,:,None]
Image.fromarray(np.clip(grit,0,255).astype('uint8')).save('public/tread.webp',quality=87)
