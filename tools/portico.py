"""Details of the south elevation and the foot of the assembly shelter."""
import math
import random
import bpy
from mathutils import Vector
from school_profile import clock_height, post_top, post_x, post_z, crest

colors = dict(DialRim='8e3948', Rose='ae7785', Siding='eceef1', Walnut='6e5047',
              Peony='c41d63', Leaf='437440', Skylight='82b8b4', Smoke='556970',
              Copper='a0573c', Satin='b3bdbe', Screen='36575d', RoofLiner='aaa9a8',
              Pavers='b76c5a', Slat='845041', Landing='bab5b1', Pot='4b3a39')



def finishes(texture):
    import numpy as np
    rng=np.random.default_rng(2127)
    # The brick path is in running bond. One repeat covers 2 by 2 metres.
    y,x=np.indices((240,240))
    row=y//12
    u=x+(row%2)*12
    pavers=rng.uniform(.73,.99,(20,10))[row,(u//24)%10]
    pavers+=rng.normal(0,.037,x.shape)
    pavers[(y%12==0)|(u%24==0)]*=.45
    pavers[(y%12==1)|(u%24==1)]+=.051
    # Soft lengthwise grain and a darker joint at the edge of each slat.
    y,x=np.indices((128,128))
    slat=.88+rng.normal(0,.053,(128,1))+rng.normal(0,.023,x.shape)
    slat+=.044*np.sin(y*1.17+np.sin(x*math.tau/128)*2)
    slat[y%16==0]=.38
    slab=.93+rng.normal(0,.047,x.shape)
    slab[(x%64==0)|(y%64==0)]*=.6
    return {'Pavers':texture('Offset paving brick',pavers),
            'Slat':texture('Stained seating boards',slat),
            'Landing':texture('Granite tile joints',slab)}


def clock(box, rod, disk, V, F, M, UV, palette):
    disk('DialRim', 0,.582,clock_height,.659,.233)
    disk('Stainless', 0,.699,clock_height,.601,.033)
    disk('Ivory', 0,.722,clock_height,.574,.025)
    # The face lies in Blender's XZ plane. Put the hands' pivots at the axle.
    for i in range(60):
        a=i*math.pi/30
        def point(r):
            return (r*math.sin(a),.743,clock_height+r*math.cos(a))
        rod('Dark',point(.482 if i%5==0 else .516),point(.548),
            .011 if i%5==0 else .005,5)
    curve=bpy.data.curves.new('Dial numerals','FONT')
    curve.align_x='CENTER'
    curve.align_y='CENTER'
    curve.size=.157
    curve.resolution_u=3
    sample=bpy.data.objects.new('Dial numerals',curve)
    bpy.context.collection.objects.link(sample)
    for i in range(1,13):
        a=i*math.pi/6
        curve.body=str(i)
        bpy.context.view_layer.update()
        mesh=sample.to_mesh()
        n=len(V)
        for v in mesh.vertices:
            V.append((.409*math.sin(a)+v.co.x,-.74,clock_height+.409*math.cos(a)+v.co.y))
        for f in mesh.polygons:
            F.append(tuple(n+j for j in f.vertices))
            M.append(list(palette).index('Dark'))
            UV.extend([(0,0)]*len(f.vertices))
        sample.to_mesh_clear()
    bpy.data.objects.remove(sample,do_unlink=True)
    bpy.data.curves.remove(curve)
    for label,depth,width,length,angle in [('HourHand',.762,.044,.331,60),('MinuteHand',.79,.028,.475,0)]:
        n=len(V)
        box('Dark',0,0,-.074,width,.018,length+.074)
        mesh=bpy.data.meshes.new(label)
        mesh.from_pydata(V[n:],[],[[j-n for j in f] for f in F[-6:]])
        mesh.materials.append(bpy.data.materials['Dark'])
        hand=bpy.data.objects.new(label,mesh)
        bpy.context.collection.objects.link(hand)
        hand.location=(0,-depth,clock_height)
        hand.rotation_euler.y=math.radians(angle)
        del V[n:],F[-6:],M[-6:],UV[-24:]
    disk('Copper',0,.81,clock_height,.048,.056)


def entrance(box,rod):
    rng=random.Random(617)
    # Metal and glazed sliding entrance behind two darker pink columns.
    for i in range(-2,3):
        x=i*1.26
        box('Smoke',x,.785,1,1.13,.031,1.96)
        box('Metal',x,.805,1.56,1.21,.056,.072)
        for a in (-1,1):
            box('Frame',x+a*.544,.814,1,.04,.056,1.95)
        if abs(i)==1:
            rod('Stainless',(x*.75,.9,1.71),(x*.75,.9,2.19),.026)
    box('Metal',0,.913,2.98,6.46,.34,.122)
    box('Satin',0,.84,1.53,6.3,.047,.18)
    box('Dark',0,.854,.83,6.3,.041,.128)
    # Stainless shopfront frame, push strips and projecting soffit.
    for j in range(6):
        box('Satin',(j-2.5)*1.26,.86,.955,.072,.059,2.81)
    for z in (.96,2.96,3.73):
        box('Satin',0,.876,z,6.37,.08,.073)
    box('RoofLiner',0,1.08,3.78,6.33,.983,.09)
    for s in (-1,1):
        rod('Rose',(s*3.95,1.45,.8),(s*3.95,1.45,3.92),.39,18)
        rod('DialRim',(s*3.95,1.45,.8),(s*3.95,1.45,1.12),.408,18)
        # Vent slats and the two dark fans of each outside unit.
        for x in (s*12.75,s*26.4):
            box('Frame',x,1.2,.694,1.07,.81,1.79)
            for z in (1.19,2.01):
                rod('Recess',(x,1.6,z),(x,1.622,z),.358,18)
                for k in range(-4,5):
                    box('Satin',x+k*.069,1.653,z-.36,.016,.033,.72)
                box('Satin',x,1.658,z-.027,.77,.03,.054)
    # Low dark deck beneath the permanent frame. Temporary concert equipment omitted.
    box('Walnut',-3.4,51.18,.072,11.78,6.61,.114)
    for j in range(27):
        box('Wood',-3.4,48.01+j*.244,.186,11.76,.227,.032)
    for side in (-1,1):
        x=-3.4+side*6.01
        rod('Ivory',(x,48,.4),(x,54.31,.4),.054,6)


def shelter(box,rod,arc,V):
    """The wide stair pairs face the field, with the two pots by the slim masts."""
    rng=random.Random(815)
    # Brick aisle behind the benches, just below the granite stage.
    box('Stone',-2.6,3.93,.012,69.8,7.7,.617)
    box('Pavers',-2.6,3.93,.629,69.8,7.7,.052)
    box('Landing',0,5,.044,13,9.9,.756)
    box('Landing',0,10.75,.044,8.16,1.6,.756)
    box('Stone',0,11.53,.041,8.24,.153,.746)
    box('Landing',0,11.53,.758,8.26,.198,.054)
    for i in range(-4,5):
        box('Satin',i*.9,11.61,.047,.016,.021,.742)

    for side in (-1,1):
        for j in range(5):
            b=10.11+j*.32
            z=.8-(j+1)*.124
            box('Stone',side*5.29,b,.038,2.41,.32,z-.06)
            box('Landing',side*5.29,b,z-.024,2.41,.325,.024)
            box('Satin',side*5.29,b+.143,z,2.384,.017,.004)
        # Rounded rims, soil and clusters of pink flowers.
        a=2.8*side
        for mat,z,r in [('Pot',.8,.28),('Pot',.89,.375),('Pot',.98,.425),
                         ('Walnut',1.07,.46),('Pot',1.16,.446)]:
            rod(mat,(a,10.63,z),(a,10.63,z+.093),r,16)
        for i in range(32):
            t=math.tau*i/32
            r=rng.uniform(.12,.43)
            u=a+math.cos(t)*r
            v=10.63+math.sin(t)*r
            h=1.31+(.45-r)*.42+rng.uniform(-.06,.045)
            rod('Leaf',(a,10.63,1.11),(u,v,h),.038,5)
            rod('Peony',(u,v,h-.08),(u,v,h+.073),.102,6)
        # Ribbed underside, stainless-steel feet and red protective sleeves.
        x=side*post_x
        for y in (5.7,post_z):
            rod('Stainless',(x,y,.8),(x,y,5.41),.12,14)
            for j,r in enumerate((.245,.205,.172)):
                rod('Satin',(x,y,.8+j*.083),(x,y,.89+j*.083),r,14)
            rod('Copper',(x,y,1.06),(x,y,3.68),.147,14)
            for k in range(9):
                a=k*math.tau/9
                u=x+.144*math.cos(a)
                v=y+.144*math.sin(a)
                rod('Pole',(u,v,1.08),(u,v,3.66),.014,4)
            rod('Stainless',(x,y,4.32),(x+side*.54,y,5.03),.055)
        rod('Stainless',(x,post_z,4.1),(x,post_z,post_top),.064,10)
        for anchor,z in [(0,crest-.09),(side*6.72,3.01)]:
            rod('Stainless',(x,post_z,post_top-.01),(anchor,post_z+.38,z),.034)
        rod('Stainless',(x,post_z,post_top-.01),(x,5.7,5.41),.028)
        # Shoulder panels slope down to meet the lower seating roof.
        for h,mat in [(4.0,'Skylight'),(3.89,'RoofLiner')]:
            box(mat,side*5.29,5.36,h,2.92,9.26,.078)
            for k in range(len(V)-8,len(V)):
                u,v,z=V[k]
                V[k]=(u,v,z-.68*(abs(u)-5.29))
        for z in (3.0,3.16):
            rod('Stainless',(side*3.85,10.04,z+1.96),(side*6.77,10.04,z),.051)
        # Separate accesses beside the stage. The ends of the path
        # are not visible in full, so use matching short steps there.
        end=37.5 if side<0 else 32.3
        for j in range(5):
            h=.681-(j+1)*.106
            box('Landing',side*(end+.137+j*.274),3.93,.03,.274,7.7,h-.03)
            box('Landing',side*7.86,7.948+j*.336,.031,2.51,.336,h-.031)
        for i in range(12 if side<0 else 10):
            a=side*(7.89+i*2.57)
            arc(['Teal','White','Mint','White'][i%4],a,9,2.98,4.42,2.57,.71,True)
            arc('Satin',a-side*1.243,9,2.902,4.42,.078,.71,True)
            box('Satin',a,11.21,2.94,2.57,.057,.108)
            box('Satin',a,6.79,2.94,2.57,.057,.108)
            u=a-side*1.248
            rod('Stainless',(u,7.39,.066),(u,7.39,3.34),.099,9)
            rod('Copper',(u,7.39,.935),(u,7.39,2.66),.124,9)
            rod('Stainless',(u,7.39,3.23),(u,7.39,4.33),.042)
            rod('Stainless',(u,7.39,4.3),(u,11.21,3.0),.024)
            if not i:
                continue
            for j in range(4):
                y=10.42-j*.76
                box('Slat',a,y,.025,2.57,.757,.19+j*.183)
                box('Walnut',a,y+.367,.176+j*.183,2.57,.042,.039)
    # Suspended seams stop the soffit reading as a single plane.
    for y in (1.04,2.82,4.64,6.46,8.28,9.93):
        for side in (-1,1):
            rod('Satin',(side*3.9,y,4.81),(side*6.7,y,2.88),.037)
    # Two flag poles observed in different years. No assumed daily flag.
    for a in (-7.83,-6.64):
        rod('Stainless',(a,6.67,.07),(a,6.67,9.24),.055,10)
        rod('Metal',(a,6.67,9.24),(a,6.67,9.37),.082,10)
    # Keep the crest, face and two suspension rods on the same datum.
    rise=1.12
    eave=crest-rise-.085
    end=post_z+.38
    arc('Skylight',0,(end+.57)/2,eave,7.91,end-.57,rise)
    arc('RoofLiner',0,(end+.57)/2,eave-.11,7.91,end-.57,rise)
    for y in (1,2.85,4.7,6.55,8.4,end):
        arc('Stainless',0,y,eave-.216,7.95,.112,rise)
    for i in range(-3,4):
        x=i*1.04
        h=eave-.09+rise*(1-(x/3.96)**2)
        rod('Satin',(x,.73,h-.03),(x,end-.09,h-.03),.036)
    arc('Satin',0,end+.02,eave-.67,7.95,.078,rise)
    for i in range(-5,6):
        x=i*.664
        z=eave-.41+rise*(1-(x/3.96)**2)
        def point(a):
            return x+math.cos(a)*.207,end+.035,z+math.sin(a)*.207
        for j in range(14):
            rod('Stainless',point(j*math.tau/14),point((j+1)*math.tau/14),.022,5)
