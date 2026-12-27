import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {doors,levels} from '../passage.js'

const bytes=readFileSync(new URL('../public/passage.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'skip DOM images',loadTexture:async()=>new Texture()}))
const {scene,parser}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld(true)

// Ray endpoints are in the campus Blender frame with heights relative to 3F.
const point=([x,y,h])=>new Vector3(x,levels[2]+h,-y)
function cast(a,b){
 const start=point(a),delta=point(b).sub(start)
 const ray=new Raycaster(start,delta.clone().normalize(),0,delta.length())
 return ray.intersectObject(scene,true)[0]
}
const material=(a,b)=>cast(a,b)?.object.material.name
const bays=Array.from({length:4},(_,i)=>(1.5+i)*4.63)

test('The straight third-floor route has a flush floor, clear headroom and six light panels',()=>{
 for(const y of [7.78,9.25,10.6]){
  for(const h of [.08,.95,1.7,1.98]){
   assert.equal(material([4.64,y,h],[23.14,y,h]),undefined,'blocked at '+[y,h])
  }
  for(let i=0;i<30;i++){
   const x=4.68+.632*i
   const floor=cast([x,y,.3],[x,y,-.1])
   assert.equal(floor?.object.material.name,'CorridorFloor')
   assert.ok(Math.abs(floor.point.y-9.08)<.0001)
  }
 }
 for(let i=0;i<6;i++){
  const x=4.63+(i+.5)*18.52/6
  const light=cast([x,9.25,2.65],[x,9.25,3])
  assert.equal(light?.object.material.name,'CorridorLight')
  assert.ok(Math.abs(light.point.y-11.989)<.001)
  assert.equal(material([x,9.74,2.65],[x,9.74,3]),'CorridorCeiling')
 }
})

test('Two metal guards span each northern opening and leave views through both sashes and transoms',()=>{
 for(const center of bays)for(const dx of [-1.66,-.36,.37,1.28]){
  const x=center+dx
  const north=h=>material([x,10.61,h],[x,11.01,h])
  for(const h of [1.303,1.598])assert.equal(north(h),'CorridorRails')
  for(const h of [1.43,1.73,2.56])assert.equal(north(h),undefined,'blocked view at '+[x,h])
  assert.equal(north(2.274),'CorridorFrame')
  assert.equal(north(.863),'CorridorTrim')
 }
 for(const x of bays){
  const panel=cast([x,10.61,.53],[x,11,.53])
  assert.equal(panel?.object.material.name,'CorridorPanel')
  assert.ok(-panel.point.z<10.855,'north lining must stand clear of the backing wall')
 }
})

test('The veneer meets the upper window tracks and the eastern end doors stay beyond the route',()=>{
 for(const x of [6.21,21.08]){
  const south=h=>material([x,7.77,h],[x,7.51,h])
  assert.equal(south(.48),'CorridorPanel')
  assert.equal(south(.83),'CorridorTrim')
  assert.equal(south(1.59),'CorridorWall')
  assert.equal(south(2.271),'CorridorSteel')
  assert.equal(south(2.52),'CorridorFrost')
 }
 for(const y of [8.97,9.53]){
  const door=cast([22.78,y,1.61],[23.45,y,1.61])
  assert.equal(door?.object.material.name,'CorridorFrost')
  assert.ok(door.point.x>23.15)
 }
})

test('Both door frames leave the route to the classroom clear before adding sliding leaves',()=>{
 for(const center of doors){
  for(const dx of [-.54,0,.54])for(const h of [.06,1.2,2.055]){
   const x=center+dx
   assert.equal(material([x,8,h],[x,7.42,h]),undefined,'blocked door at '+[x,h])
  }
  for(const x of [center-.64,center+.64]){
   assert.equal(material([x,7.79,1.5],[x,7.48,1.5]),'CorridorOak')
  }
 }
})

test('Original corridor maps are embedded and stay within two MiB',()=>{
 const {materials,textures,images,bufferViews}=parser.json
 let size=0,triangles=0
 const {meshes,accessors}=parser.json
 for(const mesh of meshes){
  if(mesh.name==='Corridor'||mesh.name.startsWith('Corridor South')){
   for(const p of mesh.primitives)triangles+=accessors[p.indices].count/3
  }
 }
 assert.ok(triangles>0&&triangles<30000)
 for(const k of ['Floor','Wall','Panel','Trim','Ceiling','Dial']){
  const mat=materials.find(m=>m.name==='Corridor'+k)
  const texture=textures[mat.pbrMetallicRoughness.baseColorTexture.index]
  const image=images[texture.source]
  assert.ok(image.bufferView!=null,k)
  size+=bufferViews[image.bufferView].byteLength
 }
 assert.ok(size<2*1024*1024)
})
