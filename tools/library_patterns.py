"""Paint the shopping arcade and original globe finishes. No photographic pixels."""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import numpy as np
import random,sys
from math import pi

def make(folder):
    out=Path(folder)
    rng=np.random.default_rng(21340)
    def write(key,field):
        Image.fromarray(np.clip(field,0,255).astype('uint8')).save(out/(key+'.jpg'),quality=91)
    y,x=np.indices((768,768))
    d=rng.normal(0,3,x.shape)
    for i in range(1,6):
        d+=np.sin(i*x*.72+np.cos(.039*x)+np.sin(.024*y)*1.2)*1.5
    d+=rng.normal(0,7,768)[x]+9*np.sin(.012*y+.033*x)
    write('Oak',[171,106,64]+d[:,:,None])
    a=rng.normal(0,2,x.shape)+3*np.sin(.021*(x+y))
    a[(x%256<2)|(y%256<2)]-=26
    write('Stone',[228,219,205]+a[:,:,None])
    # Three-dimensional, seamless longitude bands distorted on the unit sphere.
    # Each tile has its own palette and warp frequencies.
    y,x=np.indices((412,824))
    u=(x/823-.5)*2*pi
    v=(.5-y/411)*pi
    a,b,c=np.cos(u)*np.cos(v),np.sin(u)*np.cos(v),np.sin(v)
    palettes=[
        ('122454','056093','70cfce','f4ddb0','da6934'),
        ('db9551','fff1aa','ab344a','773445','f0ae67'),
        ('1e233f','324675','784e82','eda6a0','eacbae'),
        ('8a3220','d04e36','f19151','fee5a4','28616b'),
        ('29263c','1d3b47','177580','86cdbc','e7d6b0'),
        ('6a485c','c2838b','eed4c8','f7e8c7','e89757')]
    atlas=[]
    for i,palette in enumerate(palettes):
        t=c+.17*np.sin(a*4.3+i)*np.cos(4.8*b-i)
        for j in (5,13,27,58,122):
            t+=.51/j*np.sin((a+b*1.4+t)*j)*np.cos(j*(c-b))
        g=.5+.32*np.sin(9*t+a*2+i)+.14*np.sin(32*t+6*b)+.034*np.cos(93*t)
        col=np.array([list(bytes.fromhex(h)) for h in palette])
        target=np.dstack([np.interp(g,[0,.32,.61,.79,1],vals) for vals in col.T])
        target+=rng.normal(0,4,g.shape)[:,:,None]
        target[np.sin(t*60+2*b)>.988]=[241,193,119]
        for _ in range(24):
            dx,dy,dz=rng.standard_normal(3)
            m=(a*dx+b*dy+c*dz)/np.sqrt(dx**2+dy**2+dz**2)
            target[m>rng.uniform(.997,.99998)]=col[rng.integers(5)]
        atlas.append(target)
    write('Marble',np.concatenate([np.hstack(atlas[:2]),np.hstack(atlas[2:4]),np.hstack(atlas[4:])]))
    im=Image.new('RGB',(1536,768),'#352c26')
    r=random.Random(348)
    brush=ImageDraw.Draw(im)
    font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',23)
    palette=['#afb4ab','#e9d5ad','#8a5444','#e9e5dc','#8e9da1','#c69971','#695a5a','#e6aa78']
    for i,sign in enumerate(['F O L I O','D E S I G N','L I N E','S T U D I O','C A F E','P A P E R']):
        a=i%3*512
        b=i//3*384
        brush.rectangle((a,b,a+511,b+383),r.choice(['#faedca','#966c52','#68625d','#b39b7f']))
        for j in range(4):
            x=a+128*j
            brush.rectangle((x+2,b+78,x+124,b+325),'#493d37')
            for k in range(5):
                y=b+80+k*49
                brush.rectangle((x+5,y,x+122,y+4),'#fffacf')
                brush.rectangle((x+5,y+5,x+122,y+9),'#ce915d')
                for l in range(6):
                    q=x+9+18*l
                    brush.rectangle((q,y+r.randint(12,31),q+r.randint(11,17),y+43),r.choice(palette))
        brush.rectangle((a+88,b+18,a+424,b+59),'#432f2a')
        brush.text((a+256,b+38),sign,font=font,anchor='mm',fill='#fffed8')
    im.filter(ImageFilter.GaussianBlur(.63)).save(out/'Boulevard.jpg',quality=91)
if __name__=='__main__':make(sys.argv[1])
