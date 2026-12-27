"""Editable evening lighting for Suwon. Run on an existing daytime .blend.

blender -b tools/Palace.blend -t 4 --python-exit-code 1 -P tools/evening.py
The second scene links the same architecture. A separate camera and the two
hands of the Hanbom clock are local to the evening. See docs/night.md.
"""
from math import sin, cos, radians, pi
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

src = bpy.data.filepath
asset = Path(src).stem
day = bpy.context.scene
title = 'Suwon 20.30 KST'
views = {
    'Paldalmun': ((23,-76,20), (0,-5,8), 42),
    'Palace': ((-27,-9,3.7), (-54,7.7,4.1), 28),
    'Stadium': ((141,-241,132), (0,0,15), 26),
    'Hanbom': ((37.7,-82,2.25), (43,-65,3.2), 21),
}
if asset not in views:
    raise ValueError('Choose one of '+', '.join(views))
if title in bpy.data.scenes:
    raise ValueError('Evening already installed. Rebuild from a daytime source to replace it.')

evening = bpy.data.scenes.new(title)
evening.unit_settings.system='METRIC'
evening.render.engine='CYCLES'
evening.cycles.samples=192
evening.cycles.adaptive_threshold=.018
evening.cycles.sample_clamp_indirect=3.
evening.cycles.use_denoising=False
evening.render.resolution_x=1920
evening.render.resolution_y=1080
evening.render.resolution_percentage=100
evening.render.filepath='//'+asset+'-evening.png'
evening.view_settings.view_transform='AgX'
evening.view_settings.look='AgX - Medium High Contrast'
evening.view_settings.exposure=.35
evening.world=bpy.data.worlds.new('Suwon blue hour')
evening.world.use_nodes=True
background=evening.world.node_tree.nodes.get('Background')
background.inputs['Color'].default_value=(.043,.085,.208,1)
background.inputs['Strength'].default_value=.42
for obj in day.objects:
    if obj.type=='LIGHT':
        continue
    if obj.name in ('HourHand','MinuteHand'):
        angle=255 if obj.name=='HourHand' else 180
        obj=obj.copy()
        obj.rotation_euler.y=radians(angle)
    evening.collection.objects.link(obj)

def place(data, origin, target=None):
    item=bpy.data.objects.new(data.name,data)
    evening.collection.objects.link(item)
    item.location=origin
    if target:
        item.rotation_euler=(Vector(target)-Vector(origin)).to_track_quat('-Z','Y').to_euler()
    return item

eye,aim,lens=views[asset]
evening.camera=place(bpy.data.cameras.new(asset+' evening'),eye,aim)
evening.camera.data.lens=lens
amber=(1.,.58,.26)
cream=(1.,.83,.59)
white=(1.,.94,.86)
blue=(.13,.36,1.)

def spot(name,pos,at,watts,tint,angle=72,size=.16):
    light=bpy.data.lights.new(name,'SPOT')
    light.color=tint
    light.energy=watts
    light.shadow_soft_size=size
    light.spot_size=radians(angle)
    light.spot_blend=.76
    return place(light,pos,at)

def softbox(name,origin,at,watts,size,tint):
    panel=bpy.data.lights.new(name,'AREA')
    panel.shape='DISK'
    panel.size=size
    panel.energy=watts
    panel.color=tint
    place(panel,origin,at)

def lamp_skin(name,origin,scale,tint,globe=False):
    bulb=bpy.data.meshes.new(name)
    bm=bmesh.new()
    if globe:
        bmesh.ops.create_uvsphere(bm,u_segments=20,v_segments=12,radius=1.)
    else:
        bmesh.ops.create_cube(bm,size=1.)
    bm.to_mesh(bulb)
    bm.free()
    mat=bpy.data.materials.get(name)
    if not mat:
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        bsdf=mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Emission Color'].default_value=(*tint,1)
        bsdf.inputs['Emission Strength'].default_value=5
    bulb.materials.append(mat)
    item=place(bulb,origin)
    item.scale=scale
    item.visible_shadow=False

if asset=='Paldalmun':
    for i in range(24):
        a=i*pi/12
        if abs(cos(a))<=.15:
            continue
        x,y=cos(a),sin(a)
        spot('Barbican wash',(27*x,-5+27*y,.44),(17*x,-5+17*y,3.9),
             1250 if y<0 else 1930,(.78,1.,.94) if y<0 else cream,78)
    # The inner eave blocks a steep ray from ground level. Light both
    # tiers separately, then highlight the crown of the outer arch.
    for side in (-1,1):
        softbox('Upper gallery',(0,side*15,14.4),(0,0,14.7),2800,12,cream)
        softbox('Lower gallery',(0,side*13,10),(0,0,9.3),2300,9,cream)
        softbox('Arch',(side*4,-33,1),(side*3,-28,4),540,3,white)
        spot('Ongseong eave',(side*3,-32,6.7),(side*2,-27,8.5),430,cream,87)
    softbox('Coping',(2,-6,32),(0,-8,10),2500,16,(.69,.82,1))
    for sign in (-1,1):
        for x in (-9,-4,0,4,9):
            spot('Pavilion fascia',(x,sign*8.3,8.45),(x,sign*3.4,14.2),795,cream,53)
        for y in (-31,-11):
            spot('Arch reveal',(sign*1.87,y,.35),(sign*2.43,y+5,2.2),125,amber,69)
elif asset=='Palace':
    softbox('Evening courtyard',(-34,-12,16),(-53,7,1),2350,16,cream)
    # Match the local footprint transform in palace.py.
    def frame(x,z,u,v,h):
        return (x-3870+v*cos(.06)-u*sin(.06),-z-2428-u*cos(.06)-v*sin(.06),h)
    for x,z,w,d,bays in [(3816,-2435.7,20.4,10.7,6),(3936,-2428,12,8.9,4),
                         (3879,-2432,9.9,5.1,3),(3852.5,-2433.9,10.3,5.1,3)]:
        for k in range(bays+1):
            u=(k/bays-.5)*w
            spot('Column wash',frame(x,z,u,d/2+2.4,.27),frame(x,z,u,d/2-.2,3.95),
                 358 if x!=3936 else 465,amber,62)
            spot('Eaves',frame(x,z,u,d/2+3.4,.36),frame(x,z,u,d/2+.32,7.2 if x==3936 else 5.1),294,cream)
    for side in (-1,1):
        for i in range(7):
            y=7.7+side*(8+3.8*i)
            spot('Arcade',(-45,y,.27),(-51,y,2.53),445,amber)
elif asset=='Hanbom':
    for x,side in [(-20,-1),(-10,1),(47.5,-1),(83.25,1)]:
        y=-(73.02-(x+5.71)*(.0528 if x< -5.71 else .04466)+side*5.98)
        spot('Carriageway',(x,y+side*2.31,8.98),(x,y+side*4.6,0),880,white,119,.23)
        lamp_skin('Diffuser',(x,y+side*2.31,9.013),(.284,.732,.013),white)
        lamp_skin('Opal',(x-.834,y,3.837),(.222,.222,.211),cream,True)
        # A point just below the opaque globe avoids self-shadowing.
        light=bpy.data.lights.new('Footway','POINT')
        light.energy=148
        light.color=cream
        light.shadow_soft_size=.23
        place(light,(x-.834,y,3.56))
    lamp_skin('Diffuser',(70.68,-65.27,9.725),(.36,.985,.015),white)
    softbox('Road bounce',(25,-93,15),(39,-63,1),2950,16,(.65,.79,1.))
    spot('Corner shop',(70.68,-65.27,9.68),(70.68,-67,0),935,white,117,.23)
    for j in range(3):
        y=-20.5-12.7*j
        spot('Parking',(45,y,3.05),(45,y,0),97,white,128,.53)
else:
    def pitch(x,y,h):
        a=.1164
        return (x*cos(a)-y*sin(a),y*cos(a)+x*sin(a),h)
    place(bpy.data.cameras.new('Corner flag'),pitch(31,-50,1.65),pitch(-1,4,10)).data.lens=20
    for side in (-1,1):
        softbox('South stand',pitch(0,side*136,36),pitch(0,side*89,12),33500,45,cream)
        for y in range(-60,61,20):
            softbox('Roof edge',pitch(side*92,y,69),pitch(side*83,y,44),13200,15,blue)
            softbox('Upper stand',pitch(side*37,y,36),pitch(side*70,y,23),10000,15,white)
            spot('Pitch flood',pitch(side*43,y,38),pitch(-side*7,y*.77,0),53100,white,59,1.4)
            spot('Canopy wash',pitch(side*86,y,32),pitch(side*84,y,52),11200,blue,103,1.8)
            spot('Concourse wash',pitch(side*114,y,5),pitch(side*92,y,19),18700,amber,92,.9)

print('Evening rig',asset,len([o for o in evening.objects if o.type=='LIGHT']))
bpy.ops.wm.save_as_mainfile(filepath=src,compress=True)
