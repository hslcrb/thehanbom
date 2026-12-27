import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const data=readFileSync(new URL('../public/library.glb',import.meta.url))
const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
scene.updateMatrixWorld(true)
const shelves=[]
scene.traverse(m=>{if(m.isMesh&&m.material.name.startsWith('Shelf'))shelves.push(m)})
const parts=new Map(shelves.map(m=>[m.material.name,m]))
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,`${a} should equal ${b}`)

// Probe in Blender coordinates. Three.js loads (x, height, -y).
function first(x,y,h,dx,dy,dh,far){
 const ray=new Raycaster(new Vector3(x,h,-y),new Vector3(dx,dh,-dy).normalize(),0,far)
 return ray.intersectObjects(shelves,false)[0]
}

test('Folded shelves flank the open atrium with inset displays and a clear fourth-floor path',()=>{
 for(const s of [-1,1]){
  for(const y of [-10.9,-6.72,-3.12,2.24,5.4,10.9]){
   assert.ok(!first(0,y,1.61,s,0,0,6.48))
  }
  const screen=first(0,2.24,7.2,s,0,0,8)
  assert.equal(screen.object.material.name,'ShelfScreen')
  near(screen.distance,6.749)
  assert.equal(first(0,2.24,1.75,s,0,0,8).object.material.name,'ShelfLevel')
  const corner=first(0,-6.72,1.61,s,0,0,8)
  assert.equal(corner.object.material.name,'ShelfBooks')
  for(const y of [-2.24,6.72]){
   assert.ok(!first(0,y,2.23,s,0,0,9.1))
   assert.ok(first(s*7.45,y,2.23,0,0,1,1.5))
  }
 }
})

test('The two illuminated V-shaped balcony decks project over the head of the stairs only',()=>{
 for(const z of [11.2,16.8]){
  for(const x of [-1.16,.55,1.16]){
   const deck=first(x,10,z+.22,0,0,-1,.72)
   const soffit=first(x,10,z-.61,0,0,1,.5)
   near(deck.point.y,z)
   near(soffit.point.y,z-.38)
   assert.ok(!first(x,-10,z+.22,0,0,-1,1))
  }
  const light=first(0,8.99,z-.6,0,0,1,.5)
  assert.equal(light.object.material.name,'ShelfLamp')
 }
})

test('Shared book atlas, separate light strips, near-field pages and packed JPEG budgets',()=>{
 const mesh=k=>parts.get('Shelf'+k)
 for(const key of ['Books','LitBooks','Screen','Sign','Level']){
  const m=mesh(key).material
  assert.ok(m.map&&m.emissiveMap)
 }
 assert.ok(mesh('LitBooks').material.emissive.r>mesh('Books').material.emissive.r)
 assert.ok(mesh('Lamp').material.emissiveIntensity>1&&mesh('Ribbon').material.emissiveIntensity>1)
 const pages=new Box3().setFromObject(mesh('Page'))
 assert.ok(pages.min.x< -6.7&&pages.max.x>6.7&&pages.max.y<2.6)
 const box=new Box3()
 let triangles=0
 for(const m of shelves){
  box.expandByObject(m)
  const {index,attributes}=m.geometry
  for(const attr of Object.values(attributes))assert.ok(attr.array.every(Number.isFinite))
  triangles+=(index?.count??attributes.position.count)/3
 }
 assert.ok(triangles<100000&&parts.size<=16)
 assert.ok(box.min.y>=0&&box.max.y>20.7&&box.max.y<22.4)
 assert.ok(box.min.x> -9.8&&box.max.x<9.8)
 const ids=new Set()
 for(const m of json.materials.filter(m=>m.name.startsWith('Shelf'))){
  const t=m.pbrMetallicRoughness?.baseColorTexture
  if(t)ids.add(json.textures[t.index].source)
 }
 assert.equal(ids.size,5)
 let bytes=0
 for(const i of ids){
  const image=json.images[i]
  assert.equal(image.mimeType,'image/jpeg')
  bytes+=json.bufferViews[image.bufferView].byteLength
 }
 assert.ok(bytes<1.6*1024*1024)
})
