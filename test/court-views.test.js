import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3,Raycaster,Texture} from 'three'
import fence from '../fence-camera.json' with {type:'json'}
import apron from '../apron-camera.json' with {type:'json'}
import tiles from '../tiles-camera.json' with {type:'json'}
import {local,school,spots,campusLift,landmarkCollision} from '../places.js'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import layout from '../court-layout.json' with {type:'json'}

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

test('both February cameras can see the same seven painted junctions past the bleachers',async()=>{
 const file=readFileSync(new URL('../public/campus.glb',import.meta.url))
 const loader=new GLTFLoader().register(()=>({name:'No DOM',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
 scene.updateMatrixWorld(true)
 for(const [i,pt] of apron.points.entries()){
  assert.deepEqual(tiles.points[i].slice(0,3),pt.slice(0,3))
  const target=new Vector3(pt[0],pt[2],pt[1])
  for(const data of [tiles,apron]){
   const [x,z,y]=data.pose
   const start=new Vector3(x,y,z),distance=start.distanceTo(target)
   const ray=new Raycaster(start,target.clone().sub(start).normalize(),.02,distance-.08)
   const hit=ray.intersectObject(scene).find(h=>!['CourtLine','CourtGlass'].includes(h.object.material.name))
   assert.equal(hit?.object.material.name,undefined,'obstruction at point '+(i+1))
  }
 }
 const below=(x,z)=>new Raycaster(new Vector3(x,.85,z),new Vector3(0,-1,0)).intersectObject(scene)[0]
 assert.equal(below(30.15,10.48).object.name,'North_apron_inspection_cover')
 assert.equal(below(31.6,11.5).object.material.name,'Grass')
 assert.equal(below(32.36,17).object.material.name,'Zinc')
 assert.equal(below(34,17).object.material.name,'Slabs')
})

test('the north strip connects to the walkway and the short external braces stop a walker',()=>{
 const collision=(x,z)=>{
  const at=new Vector3(x,0,z).applyAxisAngle(new Vector3(0,1,0),school.angle)
  return landmarkCollision(school.x+at.x,school.z+at.z)
 }
 for(let x=10;x<34;x+=.1)assert.equal(collision(x,11.5),false)
 for(let z=11.5;z<54;z+=.1)assert.equal(collision(34,z),false)
 for(const [i,z] of layout.posts.entries()){
  assert.ok(collision(layout.fenceX,z))
  assert.equal(collision(layout.fenceX+.5,z),i%2===0)
 }
})
