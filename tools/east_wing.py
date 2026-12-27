"""Hanbom east annex in the campus frame. See docs/east.md for reference dates."""
import math
import numpy as np

colors=dict(Fluted='dedbd5', Slabs='b1aaa4', BayLine='fffceb', Ceiling='d7d5d1',
            Soffit='77757a', Chequer='e9e8e4', Hazard='ffd143', Granite='77777d',
            Pips='eeb340', Zinc='9aa1a4', Ocher='f7c240')

def finishes(texture):
    # Keep rain marks and aggregate in the UVs at metre scale. No photo data.
    rng=np.random.default_rng(8031)
    y,x=np.indices((256,256))
    def grit(s):
        return rng.normal(0,s,x.shape)
    course=(x+(y//16%2)*16)%32
    tile=.89+grit(.055)+rng.normal(0,.034,(16,8))[y//16,(x+(y//16%2)*16)//32%8]
    tile[(course==0)|(y%16==0)]*=.62
    tile[(course==1)|(y%16==1)]*=1.07
    paving=texture('Bonded pavers',tile)
    grid=.972+grit(.009)
    grid[(x%64==0)|(y%64==0)]*=.65
    grid[((x+32)%64-32)**2+((y+32)%64-32)**2<4]=1
    board=texture('Suspended tiles',grid)
    check=texture('Path soffit',grid*np.where((x//64+y//64)%2,.47,1.))
    folded=.959+.035*np.cos(x*math.pi/2)+grit(.013)+rng.normal(0,.018,(1,256))
    folded[(x%128==0)|(y==0)]*=.59
    ribs=texture('Pressed ribs',folded)
    stripe=texture('Corner protectors',np.where((3*x-2*y)%256<128,.95,.084)+grit(.018))
    return dict(Slabs=paving,BayLine=paving,Ceiling=board,Soffit=board,Chequer=check,
                Fluted=ribs,Hazard=stripe)

def annex(box,rod,V,F,M,UV,palette):
    def scaled(mat,x,y,z,w,d,h,period):
        box(mat,x,y,z,w,d,h)
        UV[-24:]=[(4*u/period,4*v/period) for u,v in UV[-24:]]
    # Approximate footprint 19 x 49.5. The covered lane is open up to the north core.
    box('Recess',45.5,8.45,0,18.93,10.9,3.18)
    box('Fluted',45.5,13.95,0,19,.17,3.16)
    box('Fluted',37.4,5,3.45,4,10,3.71)
    box('Fluted',45.5,27.75,3.22,19,49.5,4.03)
    box('Metal',45.5,27.75,3.2,19.06,49.55,.08)
    box('Red',45.5,15,7.25,19,24,4.19)
    box('Red',45.5,39.75,7.25,19,25.5,3.11)
    box('Stone',45.5,39.75,10.36,19,25.5,.1)
    for x in (36.1,54.9):box('Red',x,39.75,10.46,.2,25.5,.89)
    for y in (27.1,52.4):box('Red',45.5,y,10.46,19,.2,.89)
    # Raised red stairhead and the narrow, recessed west window.
    box('Red',37.81,30.6,9.74,4.22,4.72,2.62)
    box('Glass',35.66,30.88,10.36,.13,2.09,1.61)
    for i in range(5):box('Red',35.61,28.4+i*.15,9.75,.21,.096,2.64)
    for side in (-1,1):
        for idx in range(50):
            base=idx==0
            box('Dusty' if base else 'Red',45.5+side*4.8,15 if base else 2.96+(idx-1)*.5,
                11.45 if base else 11.58,9.6,24.42 if base else .042,.125 if base else .043)
            for k in range(len(V)-8,len(V)):
                x,y,z=V[k]
                V[k]=(x,y,z+1.65*(1-abs(x-45.5)/9.6))
        box('Zinc',45.5+side*9.64,15,11.38,.12,24.52,.17)
    for end in (3,27):
        n=len(V)
        V.extend([(36,-end,11.44),(55,-end,11.44),(45.5,-end,13.1)])
        F.append((n,n+1,n+2) if end==3 else (n+2,n+1,n))
        M.append(list(palette).index('Red'));UV.extend([(0,0),(4.75,0),(2.375,.41)])
    for j in range(7):
        y=31+j*2.9
        box('Frame',45.5,y,10.46,1.6,1.76,1.22)
        for k in range(5):box('Metal',44.68,y,10.58+k*.16,.05,1.48,.075)
        for x in (44.96,46.04):box('Zinc',x,y,11.68,.74,.78,.06)
    for j in range(96):
        y=3.125+j*.25
        box('Red',35.92,y,9.68,.2,.068,1.76)
        if j<10 or j>85:box('Red',35.92,y,7.25,.18,.07,2.48)
    for j in range(29):
        box('Dusty',47.56+j*.248,52.55,7.28,.049,.098,3.92)
    # Six isolated openings (1 + 4 + 1) photographed from the pavement.
    for level,xs in enumerate([(38.31,41.97,44.06,46.15,48.24,51.9),(38.44,40.21,41.98)]):
        for j,x in enumerate(xs):
            z=4.49+level*3.3
            w=1.21 if j in (0,5) or level else 1.57
            box('Metal',x,52.545,z,w+.16,.144,1.83)
            for a in (-1,1):
                box('Curtain' if (j+a)%6==0 else 'Glass',x+a*w*.253,52.63,z+.072,w*.468,.058,1.67)
            box('Metal',x,52.674,z+1.42,w+.05,.064,.079)
            box('Frame',x,52.63,z-.055,w+.22,.31,.065)
        for x in (39.46,50.76):
            box('Dark',x,52.56,z+1.5,.192,.2,.15)
            box('Ivory',x,52.67,z+1.53,.164,.06,.081)
    # Recessed ribbon glazing towards the east driveway and the basketball court.
    def ribbon(side,y,z,count,w):
        x=45.5+9.5*side
        box('Recess',x+side*.034,y,z,.12,w*count+.24,1.83)
        for i in range(count):
            cy=y+w*(i+.5-count/2)
            box('Curtain' if (i+int(y))%7==0 else 'Glass',x+side*.105,cy,z+.1,.043,w-.083,1.63)
            box('Frame',x+side*.144,cy+w/2,z+.06,.07,.061,1.71)
        box('Metal',x+side*.15,y,z+1.39,.12,w*count+.08,.078)
        box('Frame',x+side*.187,y,z-.055,.39,w*count+.32,.068)
        box('Metal',x+side*.148,y,z+1.82,.31,w*count+.42,.138)
    for y in (8,16.25,24.5):
        ribbon(1,y,4.46,6,1.2)
        ribbon(-1,y,4.46,7,1.13)
    for y in (10.25,19.6):
        ribbon(-1,y,7.78,6,1.31)
        ribbon(1,y,7.78,6,1.31)
    for y in (32.9,36.65,40.4,44.15,47.9):
        for side in (-1,1):ribbon(side,y,4.46,2,.72)
    for side in (-1,1):
        for y in (4,13.4,29.2,45.96,51.8):
            x=45.5+9.69*side
            rod('Zinc',(x,y,.15),(x,y,11.32),.069)
            for h in (1.2,3.48,6.78,9.85):box('Metal',x,y,h,.16,.16,.041)
    box('Stone',34.99,16.18,3.19,2.5,25.4,.2)
    for j in range(26):box('Stainless',33.8,3.66+j,3.37,.046,.046,1.14)
    for j in range(5):box('Stainless',33.8,16.18,3.51+j*.24,.046,25.4,.045)

    # Photos IMG_0933/34/37: paired ranks of wheel stops, central strip of
    # dark tiles and a separate checked ceiling only above the footpath.
    scaled('Slabs',45.5,33.25,.014,19,38.5,.047,2.56)
    for x,w,mat in [(39,6,'Ceiling'),(45,6,'Soffit'),(51,6,'Ceiling'),(54.5,1,'Chequer')]:
        scaled(mat,x,33.25,3.15,w,38.5,.062,2)
    for x in (42.26,47.74):
        scaled('BayLine',x,33.25,.062,.12,38.5,.01,2.56)
    for i in range(16):
        y=14.1+2.52*i
        for x in (39.41,50.59):
            scaled('BayLine',x,y,.063,5.57,.119,.01,2.56)
        if i==15:break
        for x in (37.43,52.57):
            for offset in (-.56,.56):
                box('Dark',x,y+1.26+offset,.063,.153,.613,.106)
                for d in (-.164,.164):
                    box('Ocher',x,y+1.26+offset+d,.168,.16,.085,.015)
    for x in (36.47,42.26,47.74,53.53):
        for j in range(6):
            y=14.1+j*7.56
            box('Granite',x,y,.074,.491,.491,3.09)
            box('Hazard',x,y,.085,.512,.512,1.1)
            # Local UVs keep the diagonal stripes continuous around each corner.
            UV[-16:]=[(0,0),(2/3,0),(2/3,1),(0,1)]*4
            for a in (-.25,.25):
                for b in (-.25,.25):box('Dark',x+a,y+b,.077,.034,.034,1.132)
    for x in (39.5,45.25,50.5,54.52):
        for i in range(8):
            y=16.35+4.7*i
            box('Metal',x,y,3.12,.143,.143,.031)
            box('Ivory',x,y,3.109,.115,.115,.012)
    # Circular guardrail with slim U-shaped uprights. Share vertices along
    # each bent profile so the GLB stays within the static asset budget.
    def hoop(x,y,z,r,start=0,span=math.tau,steps=12):
        n=len(V)
        for i in range(steps+1):
            theta=start+span*i/steps
            for dx,dr in ((.014,.014),(-.014,.014),(-.014,-.014),(.014,-.014)):
                V.append((x+dx,-y+(r+dr)*math.cos(theta),z+(r+dr)*math.sin(theta)))
        for i in range(steps):
            for j in range(4):
                a=n+4*i+j;b=n+4*i+(j+1)%4
                F.append((a,b,b+4,a+4));M.append(list(palette).index('Stainless'));UV.extend([(0,0)]*4)
    for x in (36.08,53.92):
        box('Granite',x,33.25,.064,.16,38.49,.1)
        for z in (.196,1.135):rod('Stainless',(x,14,z),(x,52.5,z),.033)
        for j in range(23):box('Zinc',x,14+j*1.75,.14,.049,.047,1)
        for j in range(88):
            y=14.21875+.4375*j
            h=.66+(.076 if j%2 else -.076)
            hoop(x,y,h,.205)
            if j%2==0:
                hoop(x,y,.9,.1,math.pi,math.pi,6)
                for d in (-.1,.1):box('Stainless',x,y+d,.9,.019,.019,.24)
            else:
                hoop(x,y,.421,.1,0,math.pi,6)
                for d in (-.1,.1):box('Stainless',x,y+d,.197,.019,.019,.226)
    # East footpath, channel grate, zebra and turning arrows.
    scaled('Slabs',54.82,33.25,.062,1.6,38.5,.066,2.56)
    box('Pips',54.77,33.25,.128,.301,38.48,.01)
    for j in range(4):box('Ocher',54.665+j*.07,33.25,.138,.036,38.47,.009)
    box('Zinc',54.81,52.47,.063,1.64,.14,.059)
    box('Pips',54.76,52.27,.13,.9,.28,.013)
    box('Zinc',50.27,52.87,.023,19.42,.325,.027)
    for j in range(240):box('Dark',40.7+j*.08,52.87,.05,.031,.204,.009)
    for j in range(7):box('White',54.8,53.45+j*.7,.023,1.77,.33,.012)
    for x in (42.62,47.46):box('White',x,55.09,.021,.115,4.03,.012)
    def stripe(x1,y1,x2,y2,width):
        length=math.hypot(x2-x1,y2-y1)
        x=(x1+x2)/2;y=(y1+y2)/2
        box('White',x,y,.024,length,width,.011)
        a=(x2-x1)/length;b=(y2-y1)/length
        for i in range(len(V)-8,len(V)):
            u,v,h=V[i]
            V[i]=(x+(u-x)*a+(v+y)*b,-y-(u-x)*b+(v+y)*a,h)
    for a,y in ((-1,54.44),(1,56.69)):
        stripe(50.33,y,53.27,y,.122)
        x=50.33 if a==-1 else 53.27
        stripe(x,y,x+.54*a,y-.8,.135)
        for b in (-1,1):stripe(x+.54*a,y-.8,x+.54*a-b*.34-.18*a,y-.26+b*.16*a,.122)
    for y in (14.12,43.64):box('White',55.98,y,.021,.097,17.34,.012)
    # Continue the asphalt to the planted verge. Keep the one-way lane
    # open to the street. The shop sits just beyond the verge.
    box('Road',60.789,19.1,-.17,1.59,87.8,.18)
    box('Granite',61.25,19.24,.01,.18,59.5,.15)
    box('Grass',62,19.24,0,1.34,59.5,.12)
