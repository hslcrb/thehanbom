"""Run blender -b tools/Hoops.blend --python-exit-code 1 -P tools/verify_hoops.py"""
import bpy,os,subprocess,json
from mathutils import Vector,Quaternion
from pathlib import Path
from bpy_extras.object_utils import world_to_camera_view

scene=bpy.context.scene
motion=json.loads(subprocess.check_output([os.getenv('NODE','node'),str(Path(__file__).with_name('hoops_motion.mjs'))]))
assert scene.render.fps==motion['fps']==24
assert scene.frame_start==1 and scene.frame_end==366
assert len(bpy.data.libraries)==0
assert all(i.packed_file for i in bpy.data.images if i.source=='FILE' and i.filepath)
assert os.path.getsize(bpy.data.filepath)<20*1024*1024
assert 'Hanbom' in scene.objects
ball=scene.objects['Basketball']
assert abs(ball['radius_m']-.12)<.00001
assert len(ball.animation_data.action.fcurves)==7
assert sum(o.type=='CAMERA' for o in scene.objects)==10
for n,shot in enumerate(motion['shots']):
    net=scene.objects[shot['name']+' net']
    assert (net.location-Vector(shot['hoop'])).length<.0001
    keys=net.data.shape_keys.key_blocks
    assert len(keys)>8
    # The ring attachment points of the first 24 upper cords stay fixed.
    # Inspect the knot centres via their two vertical vertices.
    def knot(k,j):
        i=72*12+6*j
        return (k.data[i].co+k.data[i+1].co)*.5
    movement=0
    for key in list(keys)[1:]:
        assert all((knot(key,j)-knot(keys[0],j)).length<.00001 for j in range(12))
        movement=max(movement,max((knot(key,j)-knot(keys[0],j)).length for j in range(12,48)))
    assert .03<movement<.5,(net.name,movement)
    quats=[]
    q=Quaternion(Vector((.21,.64,.47)).normalized(),.61+n*.275)
    for p in shot['samples']:
        quats.append(q.copy())
        w=Vector(p[3:])
        if w.length>1e-8:q=Quaternion(w.normalized(),w.length/motion['hz'])@q
        q.normalize()
    using=set()
    frames=shot['cuts']
    for frame in range(frames[0][0],frames[-1][0]+1):
        scene.frame_set(frame)
        cam=scene.camera
        using.add(cam.name)
        (a,u),(b,v)=next((p,r) for p,r in zip(frames,frames[1:]) if r[0]>=frame)
        sample=u+(v-u)*(frame-a)/(b-a)
        i=min(int(sample),len(shot['samples'])-2)
        pos=Vector(shot['samples'][i][:3]).lerp(Vector(shot['samples'][i+1][:3]),sample-i)
        q=quats[i].slerp(quats[i+1],sample-i)
        assert (pos-ball.location).length<.0001,(frame,pos[:],ball.location[:])
        assert abs(abs(q.dot(ball.rotation_quaternion))-1)<.00015,frame
        projected=world_to_camera_view(scene,cam,ball.location)
        # Project the full diameter into each camera, allowing for the
        # near tangent of the sphere when the opening shot is close.
        assert projected.z>.18
        r=motion['radius']/(projected.z-motion['radius'])*cam.data.lens/cam.data.sensor_width
        h=r*scene.render.resolution_x/scene.render.resolution_y
        assert r<projected.x<1-r and h<projected.y<1-h,(frame,cam.name,projected[:])
        assert cam.data.dof.focus_object==ball
    assert len(using)==len(frames)-1,using
    print(shot['name'],shot['events'],len(using),'cameras',len(quats),'samples')
print('Verified all 366 frames, three shots, contact animations, camera cuts and embedded textures.')
