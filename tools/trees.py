"""Create the near leaf atlas, seamless bark and three distant tree cutouts."""
import math
from random import Random
import numpy as np
from PIL import Image, ImageDraw

rand = Random(110)
uniform = rand.uniform

def bark():
    # Periodic noise with increasingly fine vertical furrows and warped grain.
    rng = np.random.default_rng(246)
    y, x = np.mgrid[0:512, 0:256]
    def noise(width, height):
        u, v = x * width / 256, y * height / 512
        n = rng.standard_normal((height, width))
        i, j = u.astype(int), v.astype(int)
        du, dv = u - i, v - j
        a = (1-du)*n[j, i] + du*n[j, (i+1)%width]
        b = (1-du)*n[(j+1)%height, i] + du*n[(j+1)%height, (i+1)%width]
        return a*(1-dv)+b*dv
    warp = (noise(9, 5)*3 + noise(28, 15) + noise(85, 66)*.65).astype(int)
    grain = noise(70, 10) + noise(32, 5)*.6 + noise(110, 20)*.45
    grain = grain[y, (x+warp)%256]
    fissures = np.clip((-grain-.7)*2, 0, 1)
    shade = grain*10 - 27*fissures + 15*np.roll(fissures, 1, axis=1)
    shade += noise(10, 8)*11 + noise(37, 29)*9 + noise(256, 512)*9
    rgb = shade[..., None] + np.array([107, 96, 82])
    Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).save('public/tree-bark.webp', quality=84)

def move(x, y, a, length):
    return x + math.sin(a)*length, y - math.cos(a)*length

def color(base, light):
    return tuple(min(255, int(c*light)) for c in base)

def leaf(d, x, y, a, length, base, light):
    # A pointed blade, with unequal light on the two faces of the midrib.
    tip = move(x, y, a, length)
    mid = move(x, y, a, length*.47)
    w = length*uniform(.14, .36)
    for side in (-1, 1):
        p = move(*mid, a + side*2.1, w*.93)
        q = move(*mid, a + side*.99, w)
        d.polygon([(x,y),p,q,tip], color(base, light*(1+side*.095)))
    d.line([(x,y),move(x,y,a,length*.76)],color(base, light*1.27),1)

def atlas():
    atlas = Image.new('RGBA',(768,768))
    for i in range(4):
        tile = Image.new('RGBA',(768,768))
        d = ImageDraw.Draw(tile)
        twigs = []
        def branch(x, y, a, length, depth):
            u,v = move(x,y,a,length)
            d.line((x,y,u,v), (95+depth*3,96-depth*6,51), 2*depth+1)
            if depth:
                for side in (-1, 0, 1):
                    t = uniform(.46,.86) if side else 1
                    angle = a*.78+side*uniform(.53,1.09)+uniform(-.2,.2)
                    branch(x+(u-x)*t,y+(v-y)*t,angle,length*uniform(.58,.80),depth-1)
            else:
                twigs.append((x,y,a,length))
        branch(384,728,uniform(-.12,.12),225,4)
        for x,y,a,length in sorted(twigs,key=lambda t:-t[1]):
            light = uniform(.65,1.14)*(1.25-y/1600)
            hue = rand.choice([(108,147,68),(99,141,73),(132,156,65)])
            for k in range(9):
                u,v = move(x,y,a,length*(k+1)/9)
                direction = a + (-1)**k*uniform(.5,1.85)
                leaf(d,u,v,direction,uniform(23,52),hue,light*uniform(.72,1.29))
        # Keep transparent gutters around each tile at lower mip levels.
        x0,y0,x1,y1 = tile.getbbox()
        radius = max(384-x0,x1-384)
        tile = tile.crop((384-radius,y0,384+radius,y1)).resize((346,346),Image.Resampling.LANCZOS)
        atlas.paste(tile,(384*(i%2)+19,384*(i//2)+19))
    atlas.save('public/leaf-cluster.webp',quality=84)

def distant(i):
    # Irregular ascending forks leave windows between sprays, including at LOD.
    image = Image.new('RGBA',(1920,1536))
    d = ImageDraw.Draw(image)
    sprays = []
    def branch(x,y,a,length,r,depth):
        u,v = move(x,y,a,length)
        d.line((x,y,u,v),fill=(84,74,60),width=round(r))
        if depth:
            for j in (-1,0,1):
                angle = a*.61+j*uniform(.40,.98)+uniform(-.26,.26)
                t = uniform(.58,1) if j and depth<6 else 1
                branch(x+t*(u-x),y+t*(v-y),angle,length*uniform(.59,.85),r*.64,depth-1)
        else:
            sprays.append((u,v))
    branch(960,1535,0,280,41,6)
    for x,y in sorted(sprays,key=lambda p:-p[1]):
        light=uniform(.62,1.05)*(1.48-y/1400)
        for _ in range(58):
            t=uniform(0,math.tau)
            u,v=move(x,y,t,uniform(0,68))
            f=light*uniform(.65,1.39)*(1+(y-v)/158)
            base=[(126,151,58),(99,145,65),(145,166,65)][i]
            leaf(d,u,v,t,uniform(8,22),base,f)
    x0,y0,x1,y1=image.getbbox()
    radius = max(960-x0,x1-960)
    box=960-radius,y0,960+radius,y1
    image=image.crop(box).resize((492,502),Image.Resampling.LANCZOS)
    frame=Image.new('RGBA',(512,512))
    frame.paste(image,(10,10))
    frame.save('public/tree%d.webp'%i,quality=78)

if __name__=='__main__':
    bark()
    atlas()
    for i in range(3):
        distant(i)
