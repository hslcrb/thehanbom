import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {walkable,walkSchool} from '../passage.js'

const bytes=readFileSync(new URL('../public/passage.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld(true)
const lobby=[]
scene.traverse(o=>{if(o.isMesh&&o.material.name.startsWith('Lobby'))lobby.push(o)})
const near=(a,b)=>assert.ok(Math.abs(a-b)<.0001,`${a} should equal ${b}`)

// Use campus (east,north,height) metres for all probes, including directions.
function first(x,y,h,dx,dy,dh,distance){
 const ray=new Raycaster(new Vector3(x,h,-y),new Vector3(dx,dh,-dy),0,distance)
 return ray.intersectObjects(lobby,false)[0]
}

test('Lobby has a continuous centre exit and opens behind the sign to the stair hall',()=>{
 for(const s of [-1,1]){
  for(const h of [.83,1.60,2.41,2.86]){
   for(const x of [0,.30,.59])assert.ok(!first(s*x,-.50,h,0,-1,0,.75))
   assert.ok(first(s*.63,-.50,h,0,-1,0,.75))
   for(const x of [0,1.2,2.15])assert.ok(!first(s*x,3.54,h,0,1,0,1.3))
   assert.ok(first(s*2.5,3.54,h,0,1,0,1.3))
  }
 }
 const sign=first(.423,0,2.41,0,1,0,3)
 assert.equal(sign.object.material.name,'LobbyGlass')
 near(sign.distance,2.65)
 assert.ok(!walkable({x:.423,y:2.72,level:0}))
 for(const [y,top] of [[1.12,3.94],[3.6,4.90]]){
  const floor=first(.56,y,2.41,0,0,-1,2)
  assert.equal(floor.object.material.name,'LobbyFloor')
  near(floor.point.y,.8)
  const ceiling=first(.56,y,2.41,0,0,1,3)
  assert.equal(ceiling.object.material.name,'LobbyAcoustic')
  near(ceiling.point.y,top)
 }
})

test('Both sides of the bookcases and mint panel leave pedestrian clearance',()=>{
 for(const s of [-1,1]){
  let p={x:0,y:-1,level:0}
  for(const [x,y] of [[0,1.22],[s*3.19,1.22],[s*3.19,3.66],[1.12,3.66],[1.12,4.45]]){
   const dx=x-p.x,dy=y-p.y,len=Math.hypot(dx,dy)
   for(const h of [.85,1.6,2.41,2.70])for(const offset of [-.19,0,.19]){
    assert.ok(!first(p.x-dy/len*offset,p.y+dx/len*offset,h,dx/len,dy/len,0,len))
   }
   p=walkSchool(p,dx,dy)
   near(p.x,x)
   near(p.y,y)
   assert.equal(p.level,0)
  }
  assert.ok(!walkable({x:s*4.35,y:1.2,level:0}))
 }
})

test('Lobby lighting is independent and the packed meshes and textures stay within budget',()=>{
 const materials=new Map(lobby.map(o=>[o.material.name,o.material]))
 assert.ok(materials.get('LobbyLight').emissiveIntensity>1)
 for(const name of ['Floor','Birch','Acoustic','Paint','Glass'])assert.ok(materials.get('Lobby'+name).map)
 let triangles=0
 for(const m of lobby){
  const {attributes,index}=m.geometry
  triangles+=(index?.count??attributes.position.count)/3
  for(const a of Object.values(attributes))assert.ok(a.array.every(Number.isFinite))
 }
 assert.ok(triangles>0&&triangles<=30000)
 const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
 const images=json.images.filter(i=>i.name.startsWith('Lobby'))
 assert.equal(images.length,5)
 assert.ok(images.reduce((n,i)=>n+json.bufferViews[i.bufferView].byteLength,0)<1.5*1024*1024)
})

test('the east rack camera fits 16 visible joints, with six further points measured separately',async()=>{
 const {default:photo}=await import('../lobby-camera.json',{with:{type:'json'}})
 const {measure}=await import('../tools/measure.mjs')
 const {passageViews}=await import('../passage.js')
 const {pose,points,labels,verify}=photo
 const [x,z,h,yaw,pitch,fov]=pose
 const view=passageViews((...a)=>a).find(v=>v[1]==='school-shelf')
 for(const [i,v] of [x,z,h,yaw,pitch].entries())near(view[2][i],v)
 near(view[4],fov);near(view[5],4/3)
 const fit=measure(['school-shelf',960,720,photo,labels,verify])
 assert.equal(fit.marks.length,16)
 assert.equal(fit.checks.length,6)
 assert.ok(fit.median<5.2&&fit.max<13)
 assert.ok(fit.checks.every(m=>m.error<38))
 for(const [a,b,c] of points){
  const d=new Vector3(a-x,c-h,b-z)
  const hit=new Raycaster(new Vector3(x,h,z),d.clone().normalize()).intersectObjects(lobby,false)[0]
  assert.equal(hit.object.material.name,'LobbyDark')
  near(hit.distance,d.length())
 }
})
