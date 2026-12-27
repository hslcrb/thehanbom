"""The two dark ribbed pots at the ends of the assembly landing.

See docs/shade.md for the foreground reference. Individual flowers and leaves
are synthetic. Colours are interpolated on the mesh, including in the GLB.
"""
from math import cos, sin, tau
from random import Random
import bpy
from mathutils import Vector


def build():
    points,faces,tones=[],[],[]
    rng=Random(815)
    uniform=rng.uniform
    up=Vector((0,0,1))

    def point(pos,tone,gain=1):
        points.append(tuple(pos))
        tones.extend([min(1,v*gain) for v in tone]+[1])
        return len(points)-1

    def connect(first,second):
        for i in range(len(first)):
            faces.append((first[i-1],first[i],second[i],second[i-1]))

    def radial(t):
        return Vector((cos(t),sin(t),0))

    def flower(origin,axis,size):
        # A deep throat flares out into five rounded lobes. Alternating
        # vertices lift away from the plane of the mouth.
        side=axis.orthogonal().normalized()
        along=axis.cross(side)
        tone=rng.choice([(.77,.017,.21),(.62,.005,.126),(.96,.048,.303)])
        root=point(origin,(.126,.002,.027))
        inner,outer=[],[]
        for i in range(15):
            a=tau*i/15
            d=side*cos(a)+along*sin(a)
            inner.append(point(origin+(axis*.37+d*.41)*size,tone,.64))
            radius=.76 if i%3==0 else 1
            pos=origin+(axis*uniform(.35,.57)+d*radius)*size
            outer.append(point(pos,tone,uniform(.85,1.2)))
        for i in range(15):
            faces.append((root,inner[i-1],inner[i]))
        connect(inner,outer)

    def sprig(center,i):
        a=i*2.39996+uniform(-.15,.15)
        r=.39*((i+.5)/92)**.5
        d=radial(a)
        low=center+d*(.78*r)+up*1.17
        high=center+d*r+up*(1.48-.42*r+uniform(-.043,.035))
        mid=low.lerp(high,.58)+radial(a+1.4)*uniform(-.04,.04)
        stem=(.048,.125,.012)
        prev=[]
        for p in (low,mid,high):
            ring=[point(p+radial(a+j*tau/3)*.0036,stem) for j in range(3)]
            if prev:connect(prev,ring)
            prev=ring
        for j in range(5):
            root=mid.lerp(high,.21*j)
            k=a+j*2.4+uniform(-.32,.32)
            tip=radial(k)*uniform(.056,.106)
            wing=radial(k+tau*.25)*uniform(.013,.026)
            hinge=root+tip*.53+up*uniform(.012,.034)
            hue=rng.choice([(.068,.196,.020),(.023,.116,.008),(.127,.237,.025)])
            gain=.48+.135*j
            b=point(root,hue,gain*.45)
            l=point(hinge+wing,hue,gain*.84)
            c=point(hinge+up*.008,hue,gain*1.27)
            e=point(hinge-wing,hue,gain)
            t=point(root+tip+up*uniform(-.016,.047),hue,gain)
            faces.extend([(b,e,c),(b,c,l),(e,t,c),(c,t,l)])
        if rng.random()<.63:
            axis=(up+radial(a+uniform(-1.7,1.7))*uniform(.15,1.72)).normalized()
            flower(high,axis,uniform(.027,.045))

    for x in (-2.8,2.8):
        center=Vector((x,-10.63,0))
        prev=[]
        # Turn the belly, scoring and overhanging lip in one continuous profile.
        for radius,z,light in [(.26,.8,.4),(.282,.818,.68),(.339,.887,.91),
                (.397,.983,.96),(.426,1.055,1),(.433,1.093,1),
                (.43,1.096,.52),(.434,1.10,1.07),(.438,1.132,1),
                (.435,1.135,.6),(.438,1.138,1.14),(.438,1.151,1),
                (.435,1.154,.57),(.438,1.157,1.14),(.429,1.215,1),
                (.446,1.218,.8),(.445,1.232,1.4),(.408,1.234,1.12),
                (.402,1.178,.48),(.38,1.173,.39)]:
            ring=[point(center+radial(i*tau/48)*radius+up*z,
                        (.115,.072,.056),light*uniform(.91,1.09)) for i in range(48)]
            if prev:connect(prev,ring)
            prev=ring
        faces.append(tuple(prev))
        for i in range(92):
            sprig(center,i)

    mesh=bpy.data.meshes.new('Landing garden')
    mesh.from_pydata(points,[],faces)
    if mesh.validate(verbose=True):
        raise ValueError('Invalid planter geometry')
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    colors=mesh.color_attributes.new(name='Petals',type='BYTE_COLOR',domain='POINT')
    colors.data.foreach_set('color',tones)
    material=bpy.data.materials.new('Landing garden')
    material.use_nodes=True
    material.use_backface_culling=False
    graph=material.node_tree
    color=graph.nodes.new('ShaderNodeVertexColor')
    color.layer_name=colors.name
    shader=graph.nodes['Principled BSDF']
    shader.inputs['Roughness'].default_value=.52
    graph.links.new(color.outputs['Color'],shader.inputs['Base Color'])
    mesh.materials.append(material)
    bpy.context.collection.objects.link(bpy.data.objects.new('Landing garden',mesh))
