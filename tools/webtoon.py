"""Canopied east passage and Webtoon Lab wayfinding. See docs/webtoon.md."""
import math

import bpy

colors = dict(LabRoof='848c98', LabPane='325c59', LabFilm='48899b',
              LabPlum='732e59', LabBark='79432c', LabSoil='503e33')


def build(box,rod,V,F,M,UV,palette):
    # The east end of the main block steps back to b=-4.49. The lab sign
    # faces east on the projecting return. The glass entrance faces south.
    box('White',38.70,-2.51,0,3.32,4,3.43)
    box('White',43.21,-3.81,0,5.7,1.40,3.43)
    box('Satin',41.55,-2.50,3.43,9.09,4.13,.061)
    for z in (5.42,9.06,12.70,16.34):
        box('Panel',41.55,-4.481,z,8.98,.028,.031)
    for a in (39.90,42.88):
        box('Panel',a,-4.482,3.51,.03,.03,15.86)

    # Sliding glazing and the transoms in the four-leaf side light.
    box('Dark',41.43,-3.063,.056,2.16,.15,2.78)
    for s in (-1,1):
        x=41.43+s*.51
        box('LabPane',x,-2.969,.15,.984,.048,1.984)
        box('Glass',x,-2.969,2.19,.981,.048,.557)
        box('Stainless',x,-2.932,.125,1.01,.036,.111)
        box('Satin',x,-2.93,2.13,1.01,.045,.051)
        box('Stainless',x+s*.49,-2.94,.12,.028,.052,2.64)
        rod('Stainless',(41.43+s*.102,-2.855,.821),(41.43+s*.102,-2.855,1.35),.018)
        for z in (.863,1.313):
            box('Satin',41.43+s*.102,-2.903,z,.029,.105,.029)
    box('Granite',41.48,-2.44,.067,2.13,1.16,.024)
    box('Frame',44.13,-3.074,.93,2.84,.134,1.72)
    for i in range(4):
        x=43.116+.676*i
        box('LabPane',x,-2.991,1.004,.614,.047,1.039)
        box('Glass',x,-2.991,2.115,.614,.047,.463)
    box('Granite',44.28,-3.055,.052,3.56,.142,.127)
    for i in range(3):
        for z,h in ((.944,1.03),(2.044,.546)):
            box('LabFilm',46.07,-3.34-i*.454,z,.079,.409,h)
    for a in (37.72,38.82):
        box('Glass',a,-.486,1.01,1.024,.088,1.63)

    # East stair glazing is divided vertically into two lights. The panes
    # beside the corner return have blue film behind the planting.
    box('Frame',46.403,-12.43,1.10,.061,.04,18.14)
    for b in (-11.77,-13.08):
        box('Frame',46.405,b,1.1,.052,.044,18.16)
    for j in range(4):
        box('Curtain',46.359,-12.43,6.07+3.64*j,.055,1.27,.753)
    for z in (4.27,6.07,7.99,9.71,11.63,13.35,15.27,16.99,18.91):
        box('Panel',46.184,-16.02,z,.024,5.86,.026)
    # Small bed at the corner, below the pine. No temporary screening signs.
    box('LabSoil',39.51,-.17,.059,1.94,.68,.067)
    box('Granite',39.51,.12,.058,1.94,.1,.114)
    for x in (38.59,40.43):
        box('Granite',x,-.21,.058,.1,.608,.114)
    box('Frame',38.97,-.219,.137,.72,.491,1.36)
    box('Ivory',38.97,-.219,1.497,.742,.502,.069)
    box('Satin',39.342,-.219,.223,.042,.375,1.17)
    for j in range(12):
        box('Zinc',39.368,-.219,.25+.095*j,.022,.358,.023)

    # Pale wall on the south side, boxed fascia and panelled soffit.
    box('White',45.48,2.979,.01,18.91,.114,3.166)
    for i in range(16):
        box('Panel',36.24+1.21*i,2.915,.061,.022,.017,2.67)
    box('Metal',38.22,2.884,.06,1.82,.092,2.69)
    for x in (37.818,38.622):
        box('Glass',x,2.821,.151,.737,.06,2.44)
    box('Metal',38.22,2.768,1.29,1.78,.176,.24)
    box('Ceiling',41.57,2.418,2.731,8.89,1.086,.106)
    box('Smoke',41.57,1.921,2.80,8.89,.165,.693)
    for i in range(8):
        box('Metal',37.18+i*1.249,1.827,2.793,.021,.024,.7)
    for x in (39.28,42.18,45.08):
        box('Ivory',x,2.39,2.712,.146,.146,.025)

    # Arched steelwork. Share the vertices along the tightly curved roof
    # and fit the transverse braces between concentric chords.
    beams=(40.36,43.57,45.98,48.39,50.69)
    def roof(x,i,dz=0):
        u=i/8-1
        return x,-.225+2.705*u,3.348+.676*(1-u*u)+dz
    for x in beams[:-1]:
        for y in (-2.93,2.48):
            if x==40.36 and y<0:continue
            if y>0 and x in (43.57,45.98):continue
            rod('Stainless',(x,y,.06),(x,y,3.36),.084,10)
            rod('LabBark',(x,y,.273),(x,y,1.724),.095,10)
            rod('Satin',(x,y,.058),(x,y,.104),.134,10)
    for y in (-2.93,2.48):
        for z in (3.03,3.35):
            rod('Stainless',(40.36,y,z),(51.15,y,z),.034,4)
        for x,x2 in zip(beams,beams[1:]):
            for i in range(6):
                a=x+i*(x2-x)/6
                c=x+(i+1)*(x2-x)/6
                rod('Satin',(a,y,3.03+.32*(i%2)),(c,y,3.35-.32*(i%2)),.019,4)
                if i%2:rod('Stainless',(a,y,3.03),(a,y,3.35),.018,4)
    for x in beams:
        for i in range(16):
            for h in (0,-.32):
                rod('Stainless',roof(x,i,h),roof(x,i+1,h),.034,4)
            rod('Stainless',roof(x,i,-.32*(i%2)),roof(x,i+1,-.32*(1-i%2)),.022,4)
            if not i%2:
                rod('Satin',roof(x,i),roof(x,i,-.32),.019,4)
    for i in range(0,17,2):
        rod('Satin',roof(40.33,i),roof(51.14,i),.029,4)
    for i in range(16):
        n=len(V)
        for h in (.034,.075):
            for x,j in ((40.28,i),(40.28,i+1),(51.14,i+1),(51.14,i)):
                a,d,z=roof(x,j,h)
                V.append((a,-d,z))
        for face in ((3,2,1,0),(4,5,6,7),(3,7,6,2),(0,1,5,4)):
            F.append(tuple(n+j for j in face))
            M.append(list(palette).index('LabRoof'))
            UV.extend([(0,0)]*4)
    # Sloped silver panel at the end of the arch and small drain elbow.
    box('Satin',40.37,-1.76,2.715,.086,2.52,.929)
    for j in range(len(V)-4,len(V)):
        x,y,z=V[j]
        V[j]=(x,y,z-.272*(y-.51))
    box('Granite',40.425,-1.747,3.092,.027,2.482,.016)
    box('Granite',40.426,-1.759,2.714,.029,.017,.592)
    pipe=((40.737,-2.81,3.12),(40.737,-2.81,2.69),(40.701,-2.81,2.582),
          (40.601,-2.81,2.518),(40.36,-2.81,2.518))
    for a,b in zip(pipe,pipe[1:]):
        rod('Stainless',a,b,.067)

    # The dotted tiles mark two 90-degree turns from the transverse path.
    box('Landing',44.36,.024,.006,21.36,5.958,.054)
    UV[-24:]=[(u*2.333,v*2.333) for u,v in UV[-24:]]
    box('Frame',43.65,1.54,.063,19.71,.215,.007)
    for b in (1.468,1.612):
        box('Zinc',43.65,b,.07,19.71,.009,.004)
    for x,y,w,d in ((44.04,-.55,2.37,.3),(45.38,1.259,.3,3.32),(42.697,-1.794,.3,2.216)):
        box('Pips',x,y,.062,w,d,.017)
        for j in (-.108,-.036,.036,.108):
            box('Ocher',x+(j if d>w else 0),y+(j if w>d else 0),.079,
                .037 if d>w else w,.037 if w>d else d,.009)
    for x in (42.697,45.38):
        box('Pips',x,-.55,.062,.323,.323,.017)
        for j in range(5):
            for i in range(5):
                box('Ocher',x-.116+i*.058,-.666+j*.058,.079,.032,.032,.009)

    # Match the photographed wayfinding panel, including the floor number.
    box('Dark',40.386,-1.762,1.943,.062,1.528,.681)
    for b,w in ((-1.25,.102),(-1.56,.192),(-1.98,.081),(-2.107,.112),(-2.46,.064)):
        box('Pole',40.429,b,2.027,.026,w,.59)
    box('Recess',40.446,-1.75,2.074,.012,1.24,.287)
    font=bpy.data.curves.new('Lab wayfinding','FONT')
    font.font=bpy.data.fonts.load('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',check_existing=True)
    font.resolution_u=1
    obj=bpy.data.objects.new('Lettering',font)
    bpy.context.collection.objects.link(obj)
    def letters(text,y,z,w,h,mat):
        font.body=text
        bpy.context.view_layer.update()
        mesh=obj.to_mesh()
        n=len(V)
        xx,yy=([v.co[i] for v in mesh.vertices] for i in (0,1))
        left,width=min(xx),max(xx)-min(xx)
        low,height=min(yy),max(yy)-min(yy)
        for u,v in zip(xx,yy):
            V.append((40.46,-y+w*((u-left)/width-.5),
                       z+h*((v-low)/height-.5)))
        for face in mesh.polygons:
            F.append(tuple(n+j for j in face.vertices))
            M.append(list(palette).index(mat))
            UV.extend([(0,0)]*len(face.vertices))
        obj.to_mesh_clear()
    letters('웹툰창작체험관',-1.762,2.212,1.18,.23,'Ivory')
    letters('SUWON WEBTOONLAB',-1.27,1.974,.462,.048,'Satin')
    letters('5층',-2.416,1.973,.081,.051,'Satin')
    bpy.data.objects.remove(obj,do_unlink=True)
    bpy.data.curves.remove(font)

    # Raised plum-coloured roundel on the east wall north of the stair glass.
    for i in range(48):
        n=len(V)
        for j in (i,i+1):
            t=j*math.tau/48
            for x,r in ((46.13,1.56),(46.32,1.56),(46.32,1.429),(46.13,1.429)):
                V.append((x,16+r*math.cos(t),16.52+r*math.sin(t)))
        for k in range(3):
            F.append((n+k,n+k+4,n+k+5,n+k+1))
            M.append(list(palette).index('LabPlum'))
            UV.extend([(0,0)]*4)
    for u,v,w,h in ((-.39,.64,.97,.13),(-.42,.87,.14,.37),(-.42,.48,.17,.22),
                    (.31,.65,.14,.67),(.52,.93,.32,.143),(-.06,.12,1.39,.142),
                    (-.695,.258,.12,.25),(.57,.16,.138,.352),(.57,-.12,.138,.28),
                    (.059,-.22,1.104,.131),(-.44,-.424,.131,.433),(.086,-.582,1.18,.137),
                    (.608,-.782,.14,.44),(.065,-.967,1.141,.139),(-.485,-.84,.14,.244)):
        box('LabPlum',46.241,-16-u,16.52+v-h*.5,.197,w,h)
