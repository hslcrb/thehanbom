import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import fence from '../fence-camera.json' with {type:'json'}
import apron from '../apron-camera.json' with {type:'json'}
import tiles from '../tiles-camera.json' with {type:'json'}
import {local,school,spots,campusLift} from '../places.js'

for(const [slug,data,median,worst,checks] of [
 ['fence',fence,.98,3.61,[2.18,19.63,6.52,3.14]],
 ['tiles',tiles,9.99,26.96,[60.82,15.97]],
 ['apron',apron,2.92,8.90,[73.03,50.01]]
])test(slug+' projects the published marks from the actual walking pose',()=>{
 const [,,[x,z,h,yaw,tilt],,vfov,aspect]=spots.find(s=>s[1]===slug)
 const cam=new PerspectiveCamera(vfov,aspect,.16,24000)
 const [a,b]=local(x,z)
 cam.position.set(a,h+campusLift(a,b),b)
 cam.rotation.set(tilt,yaw-school.angle,0,'YXZ')
 cam.updateMatrixWorld()
 const width=slug==='fence'?1200:900
 function project([x,z,y,u,v]){
  const p=new Vector3(x,y,z).project(cam)
  assert.ok([p.x,p.y,p.z].every(n=>Math.abs(n)<1))
  return Math.hypot((1+p.x)*width/2-u,(1-p.y)*width/aspect/2-v)
 }
 const distances=data.points.map(project).sort((a,b)=>a-b),half=distances.length/2
 assert.ok(Math.abs((distances[Math.floor(half)]+distances[Math.ceil(half)-1])/2-median)<.006)
 assert.ok(Math.abs(distances.at(-1)-worst)<.006)
 assert.deepEqual(data.checks.map(p=>Number(project(p).toFixed(2))),checks)
})
