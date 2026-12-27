import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {classBlocked,walkRoom} from '../classroom-layout.js'

// Use the delivered classroom. The generic asset suite verifies the image
// payloads. Here only geometry, UVs and materials need to be decoded.
const data=readFileSync(new URL('../public/classroom.glb',import.meta.url))
const {scene}=await new GLTFLoader().register(()=>({
 name:'Room textures without DOM',
 async loadTexture(){return new Texture()}
})).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
scene.updateMatrixWorld(true)
const rear=[]
scene.traverse(node=>{
 if(node.isMesh&&node.material.name.startsWith('Rear'))rear.push(node)
})
// From the aisle, look east. The functions take Blender Y (north) and Z (up).
function shot(north,h){
 const ray=new Raycaster(new Vector3(3.81,h,-north),new Vector3(1,0,0))
 const hit=ray.intersectObjects(rear,false)[0]
 assert.ok(hit,'rear assembly missing at '+[north,h])
 return hit
}

test('rear fittings leave the rear entrance and the aisle clear',()=>{
 assert.ok(rear.length>0&&rear.length<=15)
 const bounds=new Box3()
 let triangles=0
 for(const mesh of rear){
  bounds.expandByObject(mesh,true)
  triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3
 }
 assert.ok(triangles>0&&triangles<30000)
 assert.ok(bounds.min.x>=4.07&&bounds.max.x<=4.63)
 assert.ok(bounds.min.z>=-3.18&&bounds.max.z<=3.5)
 assert.ok(bounds.min.y>=0&&bounds.max.y<2.95)
 for(const z of [-3.11,-2.09,0,1.15,2.6,3.21]){
  assert.equal(classBlocked(3.64,z),false)
  assert.equal(classBlocked(4.23,z),true)
  const [x]=walkRoom(3.64,z,2,0)
  assert.ok(x>3.8&&x<bounds.min.x)
 }
 assert.equal(classBlocked(3.72,-3.36),false)
})

test('six paired locker bodies have two tiers, a key slot and a clear blank label holder',()=>{
 for(let col=0;col<12;col++){
  const y=3.18-(col+.5)*.38
  for(const h of [.38,.914]){
   const door=shot(y,h)
   assert.equal(door.object.material.name,'RearPrint')
   assert.ok(door.object.material.map&&door.uv)
   const lock=shot(y+.115,h+.083)
   assert.equal(lock.object.material.name,'RearShadow')
   assert.ok(door.distance-lock.distance>.02)
   assert.equal(shot(y-.021,h+.164).object.material.name,'RearPaper')
   assert.equal(shot(y-.112,h+.164).object.material.name,'RearShadow')
  }
 }
})

test('posted sheets sit proud of the felt and the window corner has a cupboard and circular outlets',()=>{
 const felt=shot(-2.67,2.01)
 const sheet=shot(.34,2.01)
 assert.equal(felt.object.material.name,'RearPrint')
 assert.equal(sheet.object.material.name,'RearPrint')
 assert.ok(felt.distance>sheet.distance+.006)
 assert.equal(shot(2.6,1.57).object.material.name,'RearMirror')
 assert.equal(shot(-2.4,1.).object.material.name,'RearPrint')
 for(const h of [1.478,1.724]){
  assert.equal(shot(-3.252,h).object.material.name,'RearShadow')
  assert.equal(shot(-3.168,h).object.material.name,'RearPlastic')
 }
 assert.equal(shot(-3.252,.575).object.material.name,'RearPrint')
})
