"""Street furniture outside Hanbom. Local metres, b positive towards the road.
Dimensions inferred from photographs, see docs/frontage.md.
"""
import math
import numpy as np

colors = dict(Interlock='8a927e', Tactile='e5b950', Livery='234b82',
              Tyre='26282a', Rack='54575c', FrameRed='b93c32', Cabinet='878578')


def finishes(texture):
    rng = np.random.default_rng(323)
    j,i = np.indices((256,256))
    # Staggered concrete units with inset pale squares, worn edges and pores.
    u = (i + 16*(j//16 % 2)) % 256
    val = rng.uniform(.64,.93,(16,8))[j//16,u//32]
    val[(i%64<13) & (j%64<13)] = 1
    val[(j%16==0) | (u%32==0)] *= .43
    val[(j%16==1) | (u%32==1)] *= 1.17
    val += rng.normal(0,.07,i.shape)
    return dict(Interlock=texture('Footway', val))


def road(x):
    return 73.02 - (x+5.71)*(.0528 if x< -5.71 else .04466)


def pavement(box,V,UV):
    # A slab follows each road edge. Drop it to street level at the driveways
    # and zebra crossings. Keep the paver pattern continuous across joints.
    for side,cuts in [(-1,[-36,-18,-17,-11,-10,-5.71,0,1,6,7,49,50,61,62,85,86,94,95,97]),
                      (1,[-28,-18,-17,-11,-10,-9,-2,0,1,6,7,39,40,48,49,85,86,94,95,97])]:
        ramps = [(-17,-11),(1,6),(86,94),(50,61) if side<0 else (40,48)]

        def top(x):
            return .105-.079*max(0,1-min(max(l-x,x-r,0) for l,r in ramps))

        def edge(x):
            return road(x)+side*5.53

        def strip(mat,l,r,offset,width,z,h):
            box(mat,(l+r)*.5,0,z,r-l,width,h)
            for k in range(len(V)-8,len(V)):
                x,y,t = V[k]
                V[k] = x,y-edge(x)-side*offset,t+top(x)
            if mat=='Interlock':
                UV[-20:-16] = [(V[k][0]/2.56,V[k][1]/2.56) for k in range(len(V)-4,len(V))]
        for l,r in zip(cuts,cuts[1:]):
            if (side<0 and l==50) or (side>0 and l==-9):
                continue
            # Preserve the public pavement between the fence and the curb.
            width = 3.58 if side>0 else (4.45 if l<7 else 2.65 if l<49 else 1.37)
            strip('Interlock',l,r,width*.5+.18,width,-.19,.19)
            n = round((r-l)/1.03)
            for i in range(n):
                p = l+(r-l)*i/n
                strip('PierPale',p,p+(r-l)/n-.009,.09,.18,-.19,.193)
        for l,r in ramps:
            for i in range(round((r-l)/.3)):
                x=l+.15+i*.3
                strip('Tactile',x-.148,x+.148,.363,.3,0,.012)
                # Highlight the domes with a small raised grid.
                for d in (.277,.362,.447):
                    strip('Gold',x-.12,x+.12,d,.036,.012,.005)
        for l,r in ([(8,23),(33.6,39),(46.4,49),(71,84)] if side<0 else [(8,15),(25,39),(49,85)]):
            strip('Tactile',l,r,.79,.26,0,.011)
            for d in (.705,.762,.819,.876):
                strip('Gold',l,r,d,.031,.011,.006)


def cycle(rod,box):
    # Oblique parking within the canopy. The crank and chain sit to one
    # side of the frame, the fork and stays straddle the two wheel planes.
    def pos(u,h,t=0):
        return (44.15+.78*u-.626*t,64.19+.626*u+.78*t,.105+h)
    def tube(mat,p,q,r,sides=6):
        rod(mat,pos(*p),pos(*q),r,sides)
    def ring(mat,u,h,radius,wire,n,t=0):
        def at(i):
            a=i*math.tau/n
            return (u+radius*math.cos(a),h+radius*math.sin(a),t)
        for i in range(n):
            tube(mat,at(i),at(i+1),wire)
    for u in (-.531,.531):
        ring('Tyre',u,.333,.309,.024,32)
        ring('Stainless',u,.333,.28,.011,32)
        tube('Rack',(u,.333,-.077),(u,.333,.077),.025)
        for i in range(20):
            a=i*math.pi/10
            tube('Stainless',(u,.333,.04*(-1)**i),(u+.28*math.cos(a),.333+.28*math.sin(a)),.0027,4)
    pedal=(-.1,.28)
    seat=(-.222,.757)
    head=(.327,.78)
    for t in (-.055,.055):
        for point in (pedal,seat):
            tube('FrameRed',(-.531,.333,t),point,.013)
        tube('Rack',(.531,.333,t),(.394,.592,t),.02)
        tube('FrameRed',(.394,.592,t),head,.018)
    for a,b in [(pedal,seat),(pedal,(.381,.643)),(seat,head),((.381,.643),head)]:
        tube('FrameRed',a,b,.024)
    tube('Stainless',seat,(-.27,.941),.017)
    tube('Tyre',(-.376,.945),(-.141,.929),.043)
    tube('Rack',head,(.31,.935),.017)
    tube('Stainless',(.31,.935),(.42,.97),.014)
    for t in (-1,1):
        tube('Stainless',(.42,.97),(.41,1,.24*t),.013)
        tube('Tyre',(.41,1,.22*t),(.365,1,.33*t),.019)
        tube('Rack',(*pedal,.06*t),(-.1,.28+.16*t,.06*t),.012)
        tube('Tyre',(-.1,.28+.16*t,.06*t),(-.1,.28+.16*t,.15*t),.022)
        tube('Dark',(-.531,.333+.034*t,.064),(-.1,.28+.084*t,.064),.006)
    ring('Metal',*pedal,.083,.011,14,.06)
    box('Red',*pos(-.32,.84),.042,.067,.034)


def build(box,rod,arc,V,F,M,UV,palette):
    from bus_shelter import lettering
    pavement(box,V,UV)
    # Permanent headboard above the fence. The temporary lower banners
    # change with the school year and are left off their tension rails.
    for x in (39.54,46.61):
        rod('GateSteel',(x,63.49,0),(x,63.49,6.29),.068,10)
        for h in (2.81,3.77,5.46,6.21):
            box('Rack',x,63.49,h,.16,.16,.076)
    for h in (2.84,3.8,5.49,6.24):
        rod('Stainless',(39.54,63.49,h),(46.61,63.49,h),.038)
    box('GateSteel',43.075,63.49,5.49,6.99,.105,.74)
    box('Livery',43.97,63.548,5.541,5.12,.02,.636)
    for x,z,w,h,text,mat in [(40.52,5.87,1.47,.3,'한봄고등학교','Livery'),
                             (43.95,5.86,4.9,.243,'더불어 배우며 미래를 향해 나아가는 행복한 학교','Ivory')]:
        lettering(text,x,63.563,z,w,h,mat,V,F,M,UV,palette)
    # Low dark canopy separate from the bus platform, with braced supports.
    arc('Rack',42.74,64.19,2.377,1.66,6.89,.128,True)
    for x in (39.5,42.74,45.98):
        box('Rack',x,63.87,.054,.15,.16,2.414)
        box('Metal',x,63.87,.096,.208,.218,.205)
        box('Metal',x,64.16,2.31,.113,1.714,.091)
        rod('Rack',(x,63.89,1.92),(x,64.6,2.356),.043)
    for b in (63.37,65.01):
        box('Metal',42.74,b,2.332,6.94,.077,.104)
    for x in (39.96,43.55):
        box('Frame',x+1.01,64.56,2.31,1.45,.163,.077)
    for x in (39.78,43.04):
        for b in (63.78,64.36):
            box('Rack',x+1.31,b,.124,2.83,.056,.066)
        for i in range(5):
            u=x+.66*i
            for b in (63.78,64.36):
                rod('GateSteel',(u,b,.179),(u,b,.38),.018)
            def bend(k):
                angle=k*math.pi/7
                return u,64.07+.29*math.cos(angle),.38+.29*math.sin(angle)
            for k in range(7):
                rod('GateSteel',bend(k),bend(k+1),.018,6)
    cycle(rod,box)
    # Utility cabinet on a concrete base, vent louvres, hinges and latch.
    x,y=40.87,65.02
    for mat,z,w,d,h in [('PierGrey',0,.788,.6,.485),('Rack',.476,.817,.559,.085),
                         ('Cabinet',.54,.793,.528,.908),('Rack',1.445,.87,.62,.079),
                         ('Cabinet',1.522,.92,.661,.059)]:
        box(mat,x,y,z,w,d,h)
    box('Metal',x,y+.272,.611,.69,.024,.788)
    box('Cabinet',x,y+.289,.629,.657,.019,.747)
    box('Ivory',x,y+.305,.93,.371,.01,.35)
    box('Clay',x,y+.316,1.16,.337,.015,.088)
    box('Rack',x+.251,y+.324,.968,.033,.055,.126)
    for j in range(4):
        box('Metal',x,y+.31,.693+.041*j,.512,.022,.018)
    for z in (.72,1.29):
        box('GateSteel',x-.346,y+.301,z,.035,.047,.083)
    # A hanging globe below the separate arm for the carriageway. The pole
    # beside the gate is compressed into the available OSM pavement width.
    for x,side in [(-20,-1),(-10,1),(47.5,-1),(83.25,1)]:
        y=road(x)+5.98*side
        for mat,z,h,r in [('GateSteel',0,.19,.195),('Rack',.19,.33,.134),
                          ('Stainless',.33,8.94,.081),('GateSteel',3.47,3.77,.106)]:
            rod(mat,(x,y,z),(x,y,h),r,10)
        def arch(i):
            a=i*math.pi/10
            return x-.417+.417*math.cos(a),y,4.272+.43*math.sin(a)
        for i in range(10):
            rod('Rack',arch(i),arch(i+1),.022,6)
        rod('Rack',(x,y,4.272),(x-.834,y,4.272),.013,6)
        rod('Rack',(x-.834,y,4.272),(x-.834,y,4.1),.04)
        rod('Metal',(x-.834,y,4.1),(x-.834,y,4.014),.122,12)
        for i in range(10):
            n=len(V)
            rod('Ivory',(x-.834,y,3.637+.04*i),(x-.834,y,3.677+.04*i),.218,12)
            for k in range(n,len(V)):
                u,v,t=V[k]
                f=math.sqrt(max(.001,1-((t-3.837)/.205)**2))
                V[k]=x-.834+(u-x+.834)*f,-y+(v+y)*f,t
        def arm(i):
            return x,y-side*.256*i,8.89+.51*math.sin(i*.29)
        for i in range(8):
            rod('Stainless',arm(i),arm(i+1),.041)
        rod('Stainless',(x,y,8.48),arm(4),.033)
        box('Rack',x,y-side*2.31,9.067,.331,.81,.204)
        box('Ivory',x,y-side*2.31,9.018,.286,.74,.061)
    for x,side in [(48.66,-1),(49.32,-1),(84.6,1),(86.65,1),(89.01,1),(92.12,1),(94.6,1)]:
        y=road(x)+5.81*side
        for mat,z,h,r in [('Metal',0,.792,.061),('Ivory',.676,.719,.064),
                          ('Tyre',.792,.832,.067),('Rack',.83,.851,.053)]:
            rod(mat,(x,y,z),(x,y,h),r,10)

    # Round 30 km/h sign facing the approach by the corner shop.
    def speed_sign(x,y,angle):
        n=len(V)
        for z in (2.234,2.53):
            box('Rack',x,y+.124,z,.104,.24,.055)
        rod('Zinc',(x,y+.193,2.415),(x,y+.253,2.415),.382,32)
        for mat,r,b in [('FrameRed',.379,y+.254),('Ivory',.308,y+.258)]:
            first=len(V)
            for i in range(32):
                theta=i*math.tau/32
                V.append((x+r*math.cos(theta),-b,2.415+r*math.sin(theta)))
            F.append(tuple(range(first,first+32)))
            M.append(list(palette).index(mat))
            UV.extend([(0,0)]*32)
        lettering('30',x,y+.265,2.415,.434,.28,'Dark',V,F,M,UV,palette)
        for k in range(n,len(V)):
            east,south,h=V[k]
            u,w=east-x,-south-y
            V[k]=(x+u*math.cos(angle)+w*math.sin(angle),
                  -y+u*math.sin(angle)-w*math.cos(angle),h)
    speed_sign(91.68,62.37,1.615)
    speed_sign(89.92,75.13,-1.5266)
