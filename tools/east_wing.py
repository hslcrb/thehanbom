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
    # Give the light-coloured walls genuine window reveals. Align the ribs
    # over the heads and aprons by projecting from a common corner.
    south=[(x,1.21 if i in (0,5) else 1.411)
           for i,x in enumerate((38.31,41.97,44.06,46.15,48.24,51.9))]
    west=[(y,1.31) for y in (36.64,39.18,41.81,44.91,48.17)]
    box('Fluted',37.6,5,3.45,3.6,10,3.71)
    box('Fluted',45.59,27.66,3.22,18.82,49.32,4.03)
    def reveal(side,start,end,windows,sill):
        def panel(a,b,z,h):
            if side:
                box('Fluted',36.09,(a+b)/2,z,.18,b-a,h)
            else:
                box('Fluted',(a+b)/2,52.41,z,b-a,.18,h)
            for i,face in enumerate(F[-6:]):
                if i!=(5 if side else 4):continue
                for k,index in enumerate(face):
                    x,y,t=V[index]
                    UV[-24+i*4+k]=(y/4 if side else x/4,t/4)
        panel(start,end,3.22,sill-3.22)
        panel(start,end,sill+1.83,7.25-(sill+1.83))
        left=start
        for c,w in windows:
            panel(left,c-w/2-.08,sill,1.83)
            left=c+w/2+.08
        panel(left,end,sill,1.83)
    reveal(0,36,55,south,4.49)
    reveal(-1,3,52.32,west,4.46)
    box('Metal',45.5,27.75,3.2,19.06,49.55,.08)
    box('Red',45.5,15,7.25,19,24,4.19)
    box('Red',45.5,39.75,7.25,19,25.5,3.11)
    box('Stone',45.5,39.75,10.36,18.69,25.18,.1)
    for x in (36.1,54.9):box('Red',x,39.75,10.36,.2,25.5,.99)
    for y in (27.1,52.4):box('Red',45.5,y,10.36,18.6,.2,.99)
    # In the school prospectus, the stairhead is well south of the gable.
    # Keep the base footprint and eaves. Taper the return to the parapet.
    box('Red',37.81,38.97,7.25,4.22,4.22,5.11)
    box('Red',37.81,43.04,7.25,4.22,3.92,4.10)
    for i in range(len(V)-4,len(V)):
        x,y,z=V[i]
        V[i]=(x,y,z+1.01*(45+y)/3.92)
    box('Metal',37.81,38.97,12.36,4.32,4.28,.054)
    box('Panel',37.81,38.97,12.414,4.19,4.15,.026)
    for x in (35.69,39.93):
        rod('Metal',(x,41.08,12.39),(x,45,11.38),.041,6)
    for x in (36.1,54.9):
        box('Dusty',x,39.75,11.35,.248,25.57,.046)
        box('Frame',x+(1 if x<40 else -1)*.11,39.75,10.46,.035,25.22,.79)
        for j in range(20):
            box('Zinc',x+(1 if x<40 else -1)*.145,28+j*1.24,10.78,.039,.038,.54)
    for y in (27.1,52.4):
        box('Dusty',45.5,y,11.35,18.74,.261,.047)
        box('Frame',45.5,y+(1 if y<30 else -1)*.11,10.46,18.52,.035,.79)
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
        F.append((n,n+1,n+2) if end==27 else (n+2,n+1,n))
        M.append(list(palette).index('Red'));UV.extend([(0,0),(4.75,0),(2.375,.41)])
    # Four dark front grilles and a partially screened rear bank. Inset
    # fan guards are modelled, without labels or pasted photographs.
    for x,y0,count in ((48.4,30.72,4),(50.55,29.94,3)):
        cy=y0+(count-1)*.5875
        for a in (-.43,.43):
            box('Metal',x+a,cy,10.46,.109,count*1.175,.19)
        for i in range(count):
            y=y0+i*1.175
            box('Frame',x,y,10.65,1,1.12,1.71)
            box('Recess',x-.509,y,10.72,.04,1.026,1.417)
            for k in range(8):
                box('Granite',x-.536,y,10.81+k*.165,.025,1.01,.025)
            box('Metal',x-.533,y,10.71,.029,.026,1.441)
            n=len(V)
            for j in range(12):
                u=math.tau*j/12
                V.append((x+.41*math.cos(u),-y+.41*math.sin(u),12.375))
            F.append(tuple(range(n,n+12)))
            M.append(list(palette).index('Recess'))
            UV.extend([(0,0)]*12)
            for k in (-2,-1,0,1,2):
                box('Zinc',x+.14*k,y,12.375,.023,.84-.056*k*k,.02)
    box('Frame',47.55,30.36,10.46,.54,.96,1.04)
    box('Zinc',47.55,30.36,11.5,.636,1.06,.066)
    box('Fluted',52,36.2,10.46,1.57,1.48,1.04)
    box('Zinc',52,36.2,11.50,1.72,1.66,.096)
    for x,y in ((49.65,36.36),(49.91,36.04)):
        rod('Stainless',(x,32.1,10.59),(x,y,10.59),.093)
        rod('Stainless',(x,y,10.59),(51.25,y,10.59),.093)
    # Broad sheet-metal duct elbows in the open area behind the parapet.
    def elbow(x,y):
        start=len(V)
        for i in range(7):
            u=math.pi*i/12
            for r,dy in ((.32,-.46),(.95,-.46),(.95,.46),(.32,.46)):
                V.append((x-r*math.cos(u),-y+dy,10.71+r*math.sin(u)))
        for i in range(6):
            for j in range(4):
                a=start+4*i+j
                c=start+4*i+(j+1)%4
                F.append((a+4,c+4,c,a))
                M.append(list(palette).index('Stainless'))
                UV.extend([(0,0)]*4)
        box('Zinc',x-.635,y,10.46,.63,.92,.25)
        box('Stainless',x+1.08,y,11.03,2.16,.92,.63)
        for a in (0,1.1,2.16):
            box('Zinc',x+a,y,11.008,.042,.96,.674)
    for x,y in ((42.49,45.15),(47.41,47.26)):
        elbow(x,y)
        box('Stainless',x+2.46,y,10.46,.6,.92,1.2)
        box('Zinc',x+2.26,y-2.68,10.46,.94,6.3,.684)
        box('Stainless',x+2.26,y-2.68,11.144,.956,6.3,.053)
        for j in range(6):
            box('Granite',x+2.26,y-5.77+1.22*j,10.54,1,.045,.685)
    box('Stainless',51.77,40.91,10.46,5.7,1.04,.751)
    box('Zinc',54.05,46.14,10.46,1.14,9.45,.751)
    # Projecting ribs break at the windows. The flat section has horizontal
    # panel joints, interrupted at the glazed stairwell and its splayed return.
    groups=((10.17,16.94),(18.96,25.57),(28.40,34.24))
    for j in range(39):
        y=3.24+j*.62
        z=9.03 if any(a-.13<y<b+.13 for a,b in groups) else 7.25
        box('Red',35.91,y,z,.206,.079,11.44-z)
    for j in range(8):
        y=37.03+j*.544
        if 38.41<y<40.39:
            box('Red',35.6,y,7.25,.219,.097,1.83)
            box('Red',35.6,y,11.28,.219,.097,1.08)
        else:
            box('Red',35.6,y,7.25,.219,.097,5.11)
    for y in (43.23,43.86,44.49):
        box('Red',35.60,y,7.25,.23,.113,4.1)
    for j in range(17):
        box('Red',44.96+.609*j,52.594,7.25,.096,.214,4.096)
    box('Pole',45.5,52.517,7.241,18.98,.084,.08)
    box('Pole',35.937,27.75,7.241,.146,49.5,.08)
    for i in range(1,6):
        for a,b in ((27,36.86),(41.08,52.5)):
            box('Pole',35.994,(a+b)/2,7.25+i*.681,.017,b-a,.017)
        box('Pole',40.51,52.508,7.25+i*.681,9.02,.017,.017)
    # Build the returns around each pane instead of stamping a single strip
    # over every bay. A side of 0 denotes the wall facing the gate.
    def opening(side,c,z,w,h,n,*,wall=None,vent=False,upper=False,door=False):
        if wall is None:wall={-1:36,0:52.5,1:55}[side]
        def trim(mat,offset,depth,dz,width,thick,height):
            if side:box(mat,wall+side*depth,c+offset,z+dz,thick,width,height)
            else:box(mat,c+offset,wall+depth,z+dz,width,thick,height)
        trim('Recess',0,.033,0,w+.139,.099,h)
        pitch=w/n
        for i in range(n):
            u=(i+.5-n/2)*pitch
            trim('Curtain' if upper and n>3 and i==1 else 'Glass',
                 u,.092,.066,pitch-.054,.028,h-.132)
            if i:trim('Metal',u-pitch/2,.123,.057,.04,.056,h-.114)
            if upper and n>3 and i%2==0:
                trim('Metal',u,.125,h-.431,pitch,.046,.043)
                trim('Metal',u,.124,.71,pitch,.045,.036)
            if door:
                trim('Stainless',u,.129,.32,pitch,.027,.072)
                trim('Zinc',u-math.copysign(.34,u),.17,.84,.036,.082,.38)
        if vent:trim('Metal',0,.133,h-.455,w,.055,.063)
        for a in (-1,1):
            trim('Pole' if upper else 'Fluted',a*(w+.112)/2,.096,0,.083,.195,h)
        trim('Dusty' if upper else 'Frame',0,.083,-.061,w+.239,.248,.063)
        trim('Pole' if upper else 'Metal',0,.134,h-.028,w+.189,.139,.051)
    for a,b in groups:opening(-1,(a+b)/2,7.30,b-a,1.731,7,upper=True)
    opening(-1,39.415,9.08,1.74,2.2,1,wall=35.7,upper=True)
    for y in (10.25,19.6):opening(1,y,7.78,7.86,1.83,6,vent=True)
    for y in (8,16.25,24.5):opening(1,y,4.46,7.2,1.83,6,vent=True)
    for y in (32.9,36.65,40.4,44.15,47.9):opening(1,y,4.46,1.44,1.83,2,vent=True)
    for y,w in west:opening(-1,y,4.46,w,1.83,2,wall=36.19,vent=True)
    for y in (13.88,20.13,25.075):
        opening(-1,y,3.55,5.72 if y<22 else 3.22,2.43,6 if y<22 else 4,vent=True)
    opening(-1,27.83,3.36,1.81,2.595,2,vent=True,door=True)
    for x,w in south:opening(0,x,4.49,w,1.83,2,wall=52.31,vent=True)
    # The smaller upper pane and adjacent wider opening project below the
    # colour break. Four small projecting fittings are visible above them.
    opening(0,38.92,7.02,1.79,2.02,1,upper=True)
    opening(0,42.72,7.02,3.65,2.02,3,upper=True)
    for x,z in ((39.51,5.91),(50.63,5.91),(38.64,9.2),(39.41,9.2),(42.99,9.2),(44.21,9.2)):
        box('Granite',x,52.585,z,.179,.211,.153)
        box('Ivory',x,52.712,z+.024,.15,.054,.091)
    for y,z in ((18,5.98),(31.63,9.2),(33.51,9.2),(44.74,5.95)):
        box('Metal',35.939,y,z,.241,.166,.184)
        box('Stainless',35.805,y,z+.048,.038,.152,.113)
    # Drainage doglegs are visible in the ground view down the west walk.
    # Ground contacts are also used by the parking collision model.
    for side in (-1,1):
        for y in (4,13.4 if side>0 else 10.44,29.2,45.96,51.8):
            x=45.5+9.69*side
            end=11.32 if side>0 else 6.87
            path=[(x,y,.15),(x,y,2.85),(x+.169*side,y,3.16),(x+.169*side,y,end)]
            if side<0 and y in (29.2,45.96):
                c=27.34 if y==29.2 else 43.86
                path.extend([(x+.169*side,c,7.11),(x+.169*side,c,10.67)])
                box('Red',x-.127,c,7.22,.186,.124,3.495)
            elif side<0 and y==10.44:
                path[2:]=[(x-.169,10.44,3.19),(x-.169,10.44,5.81),(x-.169,9.22,6.81),(x-.169,9.22,11.34)]
            for a,b in zip(path,path[1:]):rod('Zinc',a,b,.059)
            for h in (1.2,3.48,5.61):
                box('Metal',x+(.169*side if h>3 else 0),y,h,.146,.146,.046)
    # Stair rises south to the gallery. Stop the concrete slab at its top
    # landing, leaving the sloping run open all the way to the first tread.
    start=4.7525
    end=start+19*.295
    for i in range(19):
        y=start+i*.295
        z=.062+(i+1)*.172
        box('Stone',34.69,y+.1475,0,1.71,.295,z-.024)
        box('Granite',34.69,y+.14,z-.024,1.737,.31,.024)
        box('Zinc',34.69,y+.031,z,1.625,.031,.006)
    for x in (33.88,35.49):
        rod('Stainless',(x,start,1.217),(x,end,4.354),.035)
        rod('Zinc',(x,start,.392),(x,end,3.529),.022)
        for k in range(39):
            h=.15+k*.08255
            w=.045 if k%6==0 else .024
            box('Stainless',x,start+k*.1475,h,w,w,1.066)
    middle=(end+28.88)/2
    span=28.88-end
    box('Stone',34.99,middle,3.13,2.5,span,.2)
    box('Metal',34.99,middle,2.938,2.54,span,.192)
    for j in range(11):
        box('Metal',34.99,end+.058+(span-.116)*j/10,2.791,2.51,.112,.157)
    for x1,y1,x2,y2,n in ((33.81,end,33.81,28.83,126),
                          (33.81,28.83,35.92,28.83,14),
                          (35.49,end,35.91,end,3)):
        for z,r in ((4.354,.036),(3.431,.021)):
            rod('Stainless',(x1,y1,z),(x2,y2,z),r)
        for j in range(n+1):
            w=.053 if j%14==0 or j==n else .022
            box('Stainless',x1+(x2-x1)*j/n,y1+(y2-y1)*j/n,3.32,w,w,1.036)
    # Short blue-grey boxed visor above the door at the southern end.
    box('Metal',35.312,27.393,6.032,1.44,3.018,.785)
    for j in range(3):
        box('Granite',34.584,26.395+j,6.051,.045,.975,.739)
    box('Frame',35.299,27.393,6.817,1.485,3.064,.049)
    box('Stainless',34.75,26.11,3.33,.067,.067,2.72)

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
    # Short screen at the south-west corner in the gate and aerial photos.
    # Its inner edge is beyond the last bay stripe at b=51.9.
    box('Fluted',38.2,52.41,.061,4.4,.18,3.15)
    box('Fluted',36.09,50.66,.061,.18,3.32,3.15)
    box('Pole',38.2,52.477,3.084,4.405,.099,.073)
    box('Granite',38.2,52.425,.062,4.405,.173,.09)
    for x,bays in ((36.08,20),(53.92,22)):
        length=1.75*bays
        box('Granite',x,14+length/2,.064,.16,length-.01,.1)
        for z in (.196,1.135):rod('Stainless',(x,14,z),(x,14+length,z),.033)
        for j in range(bays+1):box('Zinc',x,14+j*1.75,.14,.049,.047,1)
        for j in range(4*bays):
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
