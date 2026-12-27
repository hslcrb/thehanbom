"""Details of the south elevation and the foot of the assembly shelter."""
import math
import random
import bpy
from mathutils import Vector

colors = dict(DialRim='8e3948', Rose='a84961', Siding='eceef1', Walnut='6e5047',
              Peony='c41d63', Leaf='437440', Skylight='558988', Smoke='556970',
              Copper='a0573c', Satin='b3bdbe', Screen='36575d')


def clock(box, rod, disk, V, F, M, UV, palette):
    disk('DialRim', 0,.582,11,.659,.233)
    disk('Stainless', 0,.699,11,.601,.033)
    disk('Ivory', 0,.722,11,.574,.025)
    # The face lies in Blender's XZ plane. Put the hands' pivots at the axle.
    for i in range(60):
        a=i*math.pi/30
        def point(r):
            return (r*math.sin(a),.743,11+r*math.cos(a))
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
            V.append((.409*math.sin(a)+v.co.x,-.74,11+.409*math.cos(a)+v.co.y))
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
        hand.location=(0,-depth,11)
        hand.rotation_euler.y=math.radians(angle)
        del V[n:],F[-6:],M[-6:],UV[-24:]
    disk('Copper',0,.81,11,.048,.056)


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
    box('Metal',0,.913,2.98,7.38,.34,.122)
    for s in (-1,1):
        rod('Rose',(s*3.95,1.45,.8),(s*3.95,1.45,3.92),.39,18)
        rod('DialRim',(s*3.95,1.45,.8),(s*3.95,1.45,1.12),.408,18)
        # Vent slats and the two dark fans of each outside unit.
        for x in (s*12.75,s*26.4):
            box('Frame',x,1.2,.078,1.07,.81,1.79)
            for z in (.57,1.39):
                rod('Recess',(x,1.6,z),(x,1.622,z),.358,18)
                for k in range(-4,5):
                    box('Satin',x+k*.069,1.653,z-.36,.016,.033,.72)
                box('Satin',x,1.658,z-.027,.77,.03,.054)
        # Granite landing and access stairs beside the front wall.
        box('Stone',s*5.54,8.65,.06,1.78,3.7,.73)
        for j in range(5):
            box('Stone',s*(6.55+j*.31),9.2,.074,.32,2.48,.602-j*.118)
            box('Satin',s*(6.55+j*.31),9.2,.678-j*.118,.29,2.46,.016)
        for k in range(4):
            x=s*(3.56+k*.235)
            rod('Walnut',(x,10.48,.81),(x,10.48,1.13),.21,10)
            for i in range(11):
                a=math.tau*i/11
                r=rng.uniform(.07,.183)
                u=x+r*math.cos(a)
                v=10.48+r*math.sin(a)
                h=rng.uniform(1.14,1.32)
                rod('Leaf',(x,10.48,1.05),(u,v,h),.035,5)
                rod('Peony',(u,v,h-.042),(u,v,h+.052),.075,6)
        # Seat ends and diagonal supports at the divisions between awnings.
        for i in range(12):
            x=s*(6.175+i*2.65)
            rod('Stainless',(x,7.51,.1),(x,7.51,4.32),.044)
            rod('Stainless',(x,7.51,4.32),(x,11.23,3),.026)
            rod('Satin',(x,6.78,3.03),(x,9,3.78),.032)
            rod('Satin',(x,9,3.78),(x,11.23,3.03),.032)
            if not i:continue
            for j in range(4):
                y=10.53-.65*j
                box('Walnut',x+s*1.325,y,.178+j*.22,2.64,.21,.07)
                box('Satin',x+s*1.325,y+.113,.181+j*.22,2.64,.026,.029)
        # Roof seams, cable supports and gutters.
        for j in range(1,5):
            x=s*1.08*j
            z=3.99+1.63*(1-(x/5.5)**2)
            rod('Stainless',(x,.62,z),(x,10.92,z),.04)
        for y in (1.2,5.7,10.9):
            rod('Copper',(s*4.55,y,1.01),(s*4.55,y,3.36),.15,12)
            rod('Stainless',(s*4.55,y,3.55),(s*4.55,y,4.34),.135,12)
            rod('Stainless',(s*4.55,y,3.77),(s*5.47,y,3.92),.065)
    box('Stone',0,11.33,.047,9.38,.46,.739)
    box('Satin',0,11.34,.79,9.47,.48,.062)
    for i in range(-4,5):box('Granite',i,11.58,.061,.018,.029,.721)
    for y in (11.76,12,12.24):
        box('Granite',0,y,.032,9.7,.187,.013)
    # Low dark deck beneath the permanent frame. Temporary concert equipment omitted.
    box('Walnut',-3.4,51.18,.072,11.78,6.61,.114)
    for j in range(27):
        box('Wood',-3.4,48.01+j*.244,.186,11.76,.227,.032)
    for side in (-1,1):
        x=-3.4+side*6.01
        rod('Ivory',(x,48,.4),(x,54.31,.4),.054,6)
