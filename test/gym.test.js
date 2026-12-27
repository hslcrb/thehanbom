import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,DoubleSide,PerspectiveCamera,Raycaster,Texture,Triangle,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import view from '../gym-camera.json' with {type:'json'}

// Parse the actual Blender export, skipping only the DOM image decoder.
const bytes=readFileSync(new URL('../public/gym.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld()
scene.traverse(o=>{if(o.isMesh)o.material.side=DoubleSide})

const [x,z,h,yaw,pitch,vfov]=view.pose
const camera=new PerspectiveCamera(vfov,1170/878,.043,78)
camera.position.set(x,h,z)
camera.rotation.set(pitch,yaw,0,'YXZ')
camera.updateMatrixWorld()
const point=([a,b,c])=>new Vector3(a,c,b)

test('the court and main active display retain their metric dimensions',()=>{
 const floor=new Box3(),screen=new Box3()
 scene.traverse(o=>{
  if(o.material?.name==='Apricot')floor.expandByObject(o)
  if(o.material?.name==='Landscape')screen.expandByObject(o)
 })
 assert.ok(floor.getSize(new Vector3()).setY(0).distanceTo(new Vector3(9,0,18))<.001)
 assert.ok(Math.abs(floor.max.y)<.001)
 // The enclosure is larger than the specified 10.5 × 4.5 m display.
 assert.ok(screen.getSize(new Vector3()).distanceTo(new Vector3(10.5,4.5,0))<.001)
})

test('the 1170 × 878 stage view keeps its ten controls separate from three comparison marks',()=>{
 function error(row){
  const p=point(row).project(camera)
  assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1)
  return Math.hypot((1+p.x)*585-row[3],(1-p.y)*439-row[4])
 }
 const errors=view.points.map(error).sort((a,b)=>a-b)
 assert.equal(errors.length,10)
 assert.equal(((errors[4]+errors[5])/2).toFixed(2),'2.79')
 assert.equal(errors.at(-1).toFixed(2),'7.23')
 assert.deepEqual(view.checks.map(error).map(n=>n.toFixed(2)),['5.41','7.26','3.16'])
})

// A ray exactly on a triangle corner can miss that triangle. Check that
// each target still exists separately from testing the path to it.
function onSurface(mesh,target){
 const {index,attributes:{position}}=mesh.geometry
 const local=mesh.worldToLocal(target.clone())
 const triangle=new Triangle(),nearest=new Vector3()
 for(let i=0;i<(index?.count??position.count);i+=3){
  triangle.setFromAttributeAndIndices(position,index?index.getX(i):i,
   index?index.getX(i+1):i+1,index?index.getX(i+2):i+2)
  if(triangle.closestPointToPoint(local,nearest).distanceTo(local)<.001)return true
 }
 return false
}

test('the exported gym leaves the sightlines to all thirteen stage marks open',()=>{
 const ray=new Raycaster()
 const materials=['Landscape','Landscape','Landscape','Landscape','Oak','Oak',
  'Welcome','Welcome','Welcome','Welcome','Chalk','Rubber','Rubber']
 const stage=scene.getObjectByName('Hanbom_stage_and_display')
 assert.ok(stage)
 const rows=[...view.points,...view.checks]
 assert.equal(rows.length,materials.length)
 rows.forEach((row,i)=>{
  const target=point(row),name=materials[i]
  const mesh=stage.children.find(o=>o.material?.name===name)
  const label=name+' at '+target.toArray().join(', ')
  assert.ok(mesh,label)
  // The shield centre is in the space inside its stitched outline.
  if(name==='Chalk'){
   const centre=new Box3().setFromObject(mesh).getCenter(new Vector3())
   assert.ok(centre.distanceTo(target)<.02,label)
  }else assert.ok(onSurface(mesh,target),label)
  const delta=target.clone().sub(camera.position)
  ray.far=delta.length()-.001
  ray.set(camera.position,delta.normalize())
  const [hit]=ray.intersectObject(scene,true)
  assert.ok(!hit,label+' hidden by '+hit?.object.material.name)
 })
})

test('a second camera predicts both end line corners with the original stage held fixed',()=>{
 const {points,checks,pose:[x,z,h,yaw,pitch,vfov]}=view.court
 assert.deepEqual(points.map(r=>r.slice(0,3)),[...view.points,...view.checks].map(r=>r.slice(0,3)))
 const cam=new PerspectiveCamera(vfov,1170/878,.043,78)
 cam.position.set(x,h,z);cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld()
 const error=row=>{
  const p=point(row).project(cam)
  return Math.hypot((1+p.x)*585-row[3],(1-p.y)*439-row[4])
 }
 assert.deepEqual(checks.map(r=>r.slice(0,3)),[[-4.5,-9,0],[4.5,-9,0]])
 assert.deepEqual(checks.map(r=>error(r).toFixed(2)),['24.77','38.65'])
 assert.equal(points.map(error).sort((a,b)=>a-b)[6].toFixed(2),'4.12')
})
