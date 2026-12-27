"""South stage of the Hanbom playing field. See docs/shade.md."""
import math
import numpy as np
from stage_profile import deck, rib

colors = dict(Fabric='fbf6db', Liner='f0dfb4', Birch='fcf9ea',
              Board='a57959', BoardEdge='6f4c39', Cleat='87867a')


def finishes(texture):
    rng = np.random.default_rng(291)
    # Long grooved planks in pairs across each transverse joist. Each unit
    # spans one board across, and two joist spacings along the wood grain.
    y,x = np.indices((160,160))
    grain = .83+rng.normal(0,.053,(1,160))+rng.normal(0,.028,x.shape)
    grain += .029*np.sin(x*math.tau/9+1.4*np.sin(y*math.tau/160))
    grain[:,[0,1,-1]] *= .53
    for bolt in (23,137):
        # Anamorphic UVs keep the twin recessed screw heads round.
        d = np.hypot(x-bolt, (y%80-40)*5.4)
        grain[d<7] *= .53
        grain[d<5] = .94
        grain[(d<3)&(abs(x-bolt)<1.8)] = .4
    u,v = np.indices((96,96))
    cloth=.953+.018*np.cos(u*math.pi)+.009*np.cos(v*math.pi)+rng.normal(0,.012,u.shape)
    cover=texture('Woven shade',cloth)
    return dict(Board=texture('Deck boards and paired countersinks',grain),Fabric=cover,Liner=cover)


def build(box,rod,V,F,M,UV,palette):
    half,front,back,h = deck
    middle=(front+back)*.5
    box('BoardEdge',0,middle,.052,half*2,back-front,h-.087)
    for i in range(3):
        box('Walnut' if i==1 else 'BoardEdge',0,front-.008,.08+i*.148,half*2,.031,.14)
    # In the festival view the boards run from the field to the back edge.
    count=66
    w=2*half/count
    for i in range(count):
        x=-half+w*(i+.5)
        box('Board',x,middle,h-.036,w-.004,back-front,.036)
        # Rotate the top UVs to put the plank grooves along the long edge.
        UV[-20:-16]=[(0,0),(1,0),(1,7),(0,7)]
    for sign in (-1,1):
        x=sign*5.14
        for t in (-1,1):
            box('Wood',x,middle+t*1.21,.421,.407,2.4,.056)
            for j in (-.82,.82):
                y=middle+t*1.21+j
                rod('Metal',(x,y,.105),(x,y,.423),.038)
                box('Metal',x,y,.086,.348,.065,.04)
        for k in (0,2):
            side,base,_=rib(k,sign*math.pi/2)
            box('Stone',side,base,.038,.684,.708,.077)
            box('Cleat',side,base,.112,.41,.37,.024)
            for i in (-1,1):
                for j in (-1,1):
                    box('Stainless',side+i*.162,base+j*.133,.135,.043,.045,.027)

    # Two deep arches with diagonal webs share the forward support pads.
    # The rear bow carries the lower end of the membrane.
    n=36
    angle=lambda i: math.pi*(i/n-.5)
    for k in range(3):
        for i in range(n):
            a,b=angle(i),angle(i+1)
            rod('Birch',rib(k,a),rib(k,b),.071 if k==2 else .061,8)
            if k==2:
                continue
            rod('Birch',rib(k,a,True),rib(k,b,True),.071,8)
            if i%2==0:
                rod('Birch',rib(k,a,i%4==0),rib(k,angle(i+2),i%4!=0),.033,6)
        for i in (9,18,27):
            rod('Cleat',rib(k,angle(i)),rib(k,angle(i),True),.041,6)
    for i in (5,9,18,27,31):
        a=angle(i)
        for k in (0,1):
            rod('Birch',rib(k,a),rib(k+1,a),.053,8)
            if i in (5,31):
                rod('Birch',rib(k,a),rib(k+1,angle(i+(-2 if i==5 else 2))),.038,7)
    for s in (-1,1):
        for k in (0,1):
            rod('Birch',rib(k,s*math.pi/2),rib(k+1,s*math.pi*.3472),.054,8)

    # Tensioned panels. The two layers have opposite normals so the
    # underside can take a warmer tint than the surface facing the sky.
    def skin(i,j):
        k=min(j//8,1)
        t=(j-8*k)/8
        a=angle(i)
        x,y,z=[(1-t)*u+t*v for u,v in zip(rib(k,a),rib(k+1,a))]
        ridge=abs(i-18)
        hem=max(0,1-min(ridge,abs(ridge-9))/4)**2
        sag=.13*math.sin(math.pi*t)*(.55+.45*math.cos(a*4)**2)
        z+=.071+.181*hem*max(1-j/8,0)-sag
        y-=.125*hem*max(1-j/4,0)
        return x,y,z

    for i in range(5,31):
        for j in range(16):
            idx=len(V)
            for u,v in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]:
                x,y,z=skin(u,v)
                V.append((x,-y,z))
            V.extend((x,y,z-.018) for x,y,z in V[idx:idx+4])
            F.extend([(idx+3,idx+2,idx+1,idx),(idx+4,idx+5,idx+6,idx+7)])
            M.extend([list(palette).index('Fabric'),list(palette).index('Liner')])
            UV.extend([(0,0),(.5,0),(.5,.5),(0,.5)]*2)
        for j in (0,16):
            rod('Birch',skin(i,j),skin(i+1,j),.024,6)
    for i in (5,9,18,27,31):
        for j in range(16):
            rod('Canvas',skin(i,j),skin(i,j+1),.022,5)
        end=skin(i,0)
        rod('Cleat',rib(0,angle(i)),end,.037,8)
        x,y,z=end
        box('Stainless',x,y,z-.044,.107,.127,.081)
