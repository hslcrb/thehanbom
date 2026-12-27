import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import reading from '../library-reading.json' with {type:'json'}
import {chair,insideLibrary,libraryHeight} from '../library-path.js'

const {stairs,seats,blockers}=reading
const data=readFileSync(new URL('../public/library.glb',import.meta.url))
const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
const loader=new GLTFLoader().register(()=>({
 name:'Library geometry inspection',
 async loadTexture(){return new Texture()}
}))
const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
scene.updateMatrixWorld(true)
const meshes=[],all=[]
scene.traverse(o=>{
 if(!o.isMesh)return
 all.push(o)
 if(o.material.name.startsWith('Reading'))meshes.push(o)
})
const close=(a,b,tolerance=.00002)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)
// Use the Blender plan (east in plan, towards the stair, elevation).
function cast(x,y,z,dx,dy,dz,far,parts=meshes){
 const ray=new Raycaster(new Vector3(x,z,-y),new Vector3(dx,dz,-dy),0,far)
 return ray.intersectObjects(parts,false)[0]
}

test('4F public steps meet the landing and 5F at the elevations used by the walker',()=>{
 const n=stairs.count/2,rise=stairs.top/stairs.count
 const [low,high]=stairs.landing
 for(const [lane,start,end,base] of [
  [stairs.right,0,low,0],[stairs.right,high,stairs.run,stairs.top/2],
  [stairs.left,high,stairs.run,stairs.top/2]
 ]){
  const step=(end-start)/n
  const x=(lane[0]+lane[1])/2
  for(let i=0;i<n;i++){
   const y=start+step*(i+.5),z=base+(i+1)*rise
   assert.ok(insideLibrary({x,y,level:4}))
   close(libraryHeight({x,y,level:4}),z)
   const floor=cast(x,y,z+.3,0,0,-1,.4)
   assert.equal(floor?.object.material.name,'ReadingTile')
   close(floor.point.y,z)
   close(cast(x,y-step/2-.05,z-rise/2,0,1,0,.09).distance,.05)
   assert.equal(cast(x,y,z+.016,0,0,1,2.1,all),undefined)
  }
 }
 for(const y of [low+.27,(low+high)/2,high-.27]){
  for(const x of [-4.76,-2.32,.12,2.54,4.32]){
   assert.ok(insideLibrary({x,y,level:4}))
   close(cast(x,y,stairs.top/2+.3,0,0,-1,.4).point.y,stairs.top/2)
   assert.equal(cast(x,y,stairs.top/2+.01,0,0,1,2.1,all),undefined)
  }
 }
})

test('each seat pose is above a cushion and has an unobstructed eye position',()=>{
 assert.equal(seats.length,6)
 for(const [i,[x,y,z,yaw]] of seats.entries()){
  const cushion=cast(x,y,z+.18,0,0,-1,.23)
  assert.equal(cushion?.object.material.name,'ReadingLeather')
  close(cushion.point.y,z,.001)
  const [p,angle,,eye]=chair(i)
  assert.equal(p.x,x);assert.equal(p.y,y)
  close(angle,yaw)
  assert.ok(eye-z>.65&&eye-z<1.01)
  assert.equal(cast(x,y,z+.008,0,0,1,eye-z+.2,all),undefined)
  assert.equal(cast(x,y,eye,-Math.sin(yaw),Math.cos(yaw),0,.41,all),undefined)
 }
})

test('four angled island desks flank an open parquet aisle to the stage',()=>{
 assert.equal(blockers.length,5)
 for(const [x,y,w,d,a] of blockers.slice(0,-1)){
  for(const sign of [-1,1]){
   const u=sign*.36*w,v=sign*.33*d
   const px=x+u*Math.cos(a)-v*Math.sin(a)
   const py=y+u*Math.sin(a)+v*Math.cos(a)
   assert.ok(!insideLibrary({x:px,y:py,level:4}))
   const surface=cast(px,py,1.82,0,0,-1,1.1)
   assert.ok(surface&&surface.point.y>.87)
  }
 }
 for(const y of [-11,-9.25,-5,-3.8,-.49]){
  const ground=cast(0,y,.33,0,0,-1,.41)
  assert.equal(ground?.object.material.name,'ReadingParquet')
  close(ground.point.y,0)
  assert.equal(cast(0,y,.01,0,0,1,2.03,all),undefined)
 }
 const panel=cast(0,-11,2.04,0,-1,0,5)
 assert.equal(panel?.object.material.name,'ReadingPanel')
 assert.ok(panel.object.material.emissiveMap&&panel.uv)
})

test('reading area has packed floor and book maps, transparent glass and a mobile geometry budget',()=>{
 const byName=new Map(meshes.map(m=>[m.material.name,m.material]))
 for(const key of ['Book','Leather','Oak','Parquet','Stone','Tile']){
  assert.ok(byName.get('Reading'+key)?.map,key)
 }
 assert.ok(byName.get('ReadingGlass')?.opacity<.28)
 assert.ok(byName.get('ReadingLight')?.emissiveIntensity>1)
 let triangles=0
 for(const m of meshes)triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3
 assert.ok(triangles>0&&triangles<80000)
 const views=new Set()
 for(const {primitives} of json.meshes){
  for(const p of primitives){
   const m=json.materials[p.material]
   if(!m.name.startsWith('Reading'))continue
   for(const a of [p.indices,...Object.values(p.attributes)]){
    if(a!=null)views.add(json.accessors[a].bufferView)
   }
   for(const t of [m.pbrMetallicRoughness?.baseColorTexture,m.emissiveTexture]){
    if(!t)continue
    const im=json.images[json.textures[t.index].source]
    assert.equal(im.mimeType,'image/jpeg')
    views.add(im.bufferView)
   }
  }
 }
 const bytes=[...views].reduce((v,i)=>v+json.bufferViews[i].byteLength,0)
 assert.ok(bytes<5*1024*1024)
})
