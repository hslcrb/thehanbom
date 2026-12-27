"""Hanbom south gate. Campus coordinates in metres. See docs/gatehouse.md."""
import math

import bpy
import numpy as np

colors = dict(PierGrey='979497', PierPale='f9f7ed', PierCap='c3bdb3',
              Brass='fed484', Enamel='126332', GateSteel='d7d4cb',
              Fence='f6f4ea', Linden='80b657')


def finishes(texture):
    rng = np.random.default_rng(283)
    grains = rng.normal(.87, .105, (160,160))
    mica = rng.uniform(0,1,grains.shape)
    grains -= .43*(mica < .056)
    grains += .21*(mica > .9)
    for axis in (0,1):
        grains += .19*(np.roll(grains,1,axis)-.83)
    slab = texture('Speckled granite',grains)
    return dict(PierGrey=slab, PierPale=slab, PierCap=slab)


def build(box, rod, V, F, M, UV, palette):
    mid = 63.2
    letters = bpy.data.curves.new('Pier lettering','FONT')
    letters.font = bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc')
    letters.align_x = letters.align_y = 'CENTER'
    letters.resolution_u = 2
    letters.extrude = .005
    sample = bpy.data.objects.new('Plaque',letters)
    bpy.context.collection.objects.link(sample)

    def inscription(x,lines):
        for j,word in enumerate(lines):
            z = 1.74 + (2.5-j)*.16
            letters.body = word
            letters.size = .094 if len(word)==2 else .132
            bpy.context.view_layer.update()
            mesh = sample.to_mesh()
            n = len(V)
            # Normalise by the ink box. The CJK font's em includes generous
            # side bearings and ascender space, particularly in Blender.
            xx,yy = ([v.co[i] for v in mesh.vertices] for i in (0,1))
            cx,cy = (max(xx)+min(xx))*.5,(max(yy)+min(yy))*.5
            scale = min((.191 if len(word)==2 else .136)/(max(xx)-min(xx)),.125/(max(yy)-min(yy)))
            for v in mesh.vertices:
                V.append((x+(v.co.x-cx)*scale,-63.992-v.co.z,z+(v.co.y-cy)*scale))
            for f in mesh.polygons:
                F.append(tuple(n+i for i in f.vertices))
                M.append(list(palette).index('Brass'))
                UV.extend([(0,0)]*len(f.vertices))
            sample.to_mesh_clear()

    def arch(x):
        # One stainless upright folded into a U, seen end-on from the street.
        p = (x,mid-.32,.11)
        for i in range(9):
            angle = math.pi*i/8
            q = (x,mid-.32*math.cos(angle),1.29+.32*math.sin(angle))
            rod('GateSteel',p,q,.023,6)
            p = q
        rod('GateSteel',p,(x,mid+.32,.11),.023,6)
        for z in (.17,.96):
            rod('GateSteel',(x,mid-.32,z),(x,mid+.32,z),.017,5)

    for x,direction in ((51,1),(60,-1)):
        # Real recess opening into the drive, with uninterrupted corner tiles.
        for s in (-1,1):
            box('Recess',x,mid+s*.579,0,1.45,.284,2.89)
        box('Dark',x-direction*.608,mid,0,.217,.902,2)
        box('Recess',x,mid,1.96,1.44,.906,.93)
        for i in range(5):
            z = .58*i
            for s in (-1,1):
                for u,width in ((-.6,.3),(0,.9),(.6,.3)):
                    mat = 'PierPale' if u==0 and i%2 else 'PierGrey'
                    box(mat,x+u,mid+s*.731,z,width-.011,.038,.57)
                    if s==direction and u==0 and i<3:
                        continue
                    lower = 1.96 if s==direction and u==0 and i==3 else z
                    box(mat,x+s*.73,mid+u*.947,lower,.039,width*.947-.011,z+.57-lower)
        box('PierCap',x,mid,2.894,1.62,1.62,.126)
        box('Brass',x,63.965,1.195,.252,.035,1.09)
        box('Enamel',x,63.983,1.205,.234,.005,1.07)
        inscription(x,['학교','법인','한','봄','학','원'] if direction==1 else '한봄고등학교')
        for a in (-.25,.25):
            rod('GateSteel',(x+a,mid,3),(x+a,mid,5.35),.034,8)
            for j in range(5):
                r = .063*math.sin((j+.5)*math.pi/5)
                rod('GateSteel',(x+a,mid,5.29+j*.024),(x+a,mid,5.314+j*.024),r,8)
        for j in range(4):
            z = 3.52+j*.5
            rod('GateSteel',(x-.25,mid,z),(x+.25,mid,z),.019,6)
        for j in range(11):
            a = x+direction*(.17+j*.15)
            arch(a)
            for s in (-1,1):
                y = mid+s*.32
                if j<9:
                    for sign in (-1,1):
                        u = y+sign*.023
                        rod('GateSteel',(a,u,.77+sign*.514),(a+direction*.30,u,.77-sign*.514),.0145,5)
                if j%2==0:
                    rod('Dark',(a,y-.032,.105),(a,y+.032,.105),.086,8)
                    box('GateSteel',a,y,.094,.10,.074,.105)
        box('Ivory',x+direction*.95,64.54,.021,.096,2.81,.013)
    bpy.data.objects.remove(sample,do_unlink=True)
    bpy.data.curves.remove(letters)

    # A grated slot across the drive, between the two folded gates.
    box('Recess',55.5,62.23,.021,7.47,.263,.008)
    for y in (62.106,62.35):
        box('Zinc',55.5,y,.031,7.47,.024,.011)
    for j in range(124):
        box('Stainless',51.8+.06*j,62.23,.03,.032,.232,.011)
    for x in (54.28,57.13):
        box('Ivory',x,59.86,.021,.124,2.63,.013)
        end = 61.18 if x<55 else 58.54
        a = 1 if x<55 else -1
        n = len(V)
        V.extend([(x,-end,.036),(x+.407,-end+.795*a,.036),(x-.407,-end+.795*a,.036)])
        F.append((n,n+1,n+2) if a>0 else (n,n+2,n+1))
        M.append(list(palette).index('Ivory'))
        UV.extend([(0,0)]*3)

    # White pickets. Repeating diamonds and ring motifs by the entrance.
    for x in (50.13,60.87):
        box('PierCap',x,mid,.01,.26,.228,.218)
        for z in (.244,1.557):
            box('Fence',x,mid,z,.26,.047,.052)
        box('Fence',x,mid,.236,.023,.026,1.336)
    for i in list(range(-55,50))+[61]:
        box('PierCap' if i>=34 else 'Stone',i+.5,mid,.01,1,.228,.218)
        box('Fence',i,mid,.194,.054,.054,1.48)
        for z in (.244,1.557):
            box('Fence',i+.5,mid,z,1,.047,.052)
        for j in range(1,6):
            box('Fence',i+j/6,mid,.236,.023,.026,1.336)
        if i<34:
            continue
        for c,hue,z in ((.25,'Green',1.29),(.74,'Ocher',.85)) if i%2 else ((.24,'Red',.69),(.75,'Linden',1.19)):
            for w,y,mat in ((.266,mid+.022,'Fence'),(.228,mid+.041,hue)):
                box(mat,i+c,y,z-w/2,w,.018,w)
                for k in range(len(V)-8,len(V)):
                    u,v,h = V[k]
                    a,t = u-i-c,h-z
                    V[k] = (i+c+.707*(a-t),v,z+.707*(t+a))
        for j in range(12):
            def ring(k):
                t = k*math.pi/6
                return (i+.5+.124*math.cos(t),mid+.014,.454+.124*math.sin(t))
            rod('Fence',ring(j),ring(j+1),.012,5)
    # Turn north alongside the shop. Keep the pavement free of pickets.
    box('PierGrey',61.48,59.65,.02,1.09,6.94,.148)
    for z in (.214,1.57):
        box('Fence',62,59.65,z,.049,7.1,.056)
    for i in range(43):
        w = .055 if i%6==0 else .023
        box('Fence',62,63.2-i/6,.186,w,w,1.462)

    # Round dark container visible in several years' views beside the pier.
    def lathe(x,y,mat,profile):
        first = len(V)
        for r,z in profile:
            for j in range(20):
                a = math.tau*j/20
                V.append((x+r*math.cos(a),-y+r*math.sin(a),z))
        for ring in range(len(profile)-1):
            for j in range(20):
                a = first+ring*20+j
                c = first+ring*20+(j+1)%20
                F.append((a,c,c+20,a+20))
                M.append(list(palette).index(mat))
                UV.extend([(0,0)]*4)
        F.append(tuple(range(len(V)-20,len(V))))
        M.append(list(palette).index(mat))
        UV.extend([(0,0)]*20)

    lathe(61.19,63.86,'Dark',[(.333,.013),(.385,.386),(.411,.403),(.411,.448),
          (.359,.466),(.298,.466),(.27,.484),(.18,.484),(.157,.508),(.092,.508)])
    box('Ocher',61.19,64.24,.302,.125,.023,.047)
    # Streetlamp and short reflective bollards on the shop side of the drive.
    for x,y in ((60.94,65.21),(62.46,65.79),(65.65,65.79),(68.55,65.79)):
        for mat,start,end,r in (('Metal',.008,.74,.059),('Ivory',.625,.687,.061),('Dark',.74,.774,.064)):
            rod(mat,(x,y,start),(x,y,end),r,8)
    for mat,start,end,r in (('Metal',0,1.32,.141),('Stainless',1.32,9.53,.071),
                            ('GateSteel',1.27,1.44,.153),('GateSteel',3.62,3.78,.124)):
        rod(mat,(70.68,65.9,start),(70.68,65.9,end),r,10)
    rod('Stainless',(70.68,65.9,9.52),(70.68,67.41,9.86),.053)
    box('Metal',70.68,67.51,9.77,.387,1.062,.14)
    box('Ivory',70.68,67.52,9.73,.363,.99,.045)
    for x in range(-51,34,8):
        box('Brick',x,mid,.02,.61,.54,1.52)
        box('Stone',x,mid,1.54,.68,.64,.1)
