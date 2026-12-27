import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {
 starfield,starfieldWorld,starfieldLocal,starfieldClear,starfieldBlocked,
 starfieldLift,starfieldFootprint,starfieldViews
} from '../starfield.js'

const bytes=readFileSync(new URL('../public/starfield.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'Skip DOM images',loadTexture:async()=>new Texture()}))
const {scene,parser}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld(true)
function point([u,v,h]){
 const [x,z]=starfieldWorld(u,v)
 return new Vector3(x-starfield.x,h,z-starfield.z)
}
function cast(a,b){
 const p=point(a), d=point(b).sub(p)
 return new Raycaster(p,d.clone().normalize(),0,d.length()).intersectObject(scene,true)[0]
}
function mat(a,b){return cast(a,b)?.object.material.name}
const blocked=(u,v)=>starfieldBlocked(...starfieldWorld(u,v))

test('The mall is anchored to OSM way 916917808, with a self-contained textured exterior',()=>{
 const city=JSON.parse(readFileSync(new URL('../public/suwon.json',import.meta.url),'utf8'))
 const filtered=city.filter(starfieldFootprint)
 assert.equal(filtered.length,1)
 const [h,...vertices]=filtered[0]
 assert.ok(h>0)
 for(let i=0;i<vertices.length;i+=2){
  const [x,z]=vertices.slice(i,i+2)
  assert.ok(starfieldClear(x,z))
  const [u,v]=starfieldLocal(x,z), [a,b]=starfieldWorld(u,v)
  assert.ok(Math.hypot(a-x,b-z)<1e-8)
  // The roof edge should follow each map vertex to within survey rounding.
  assert.ok(mat([u*.97,v*.96,39],[u*1.05,v*1.09,39]) ||
            mat([u*1.05,v*1.09,39],[u*.97,v*.96,39]),'roof edge near '+[x,z])
 }
 assert.ok(bytes.length<7*1024*1024)
 assert.ok(parser.json.images.length>=9&&parser.json.images.every(a=>a.bufferView!==undefined))
 const materials=parser.json.materials.map(m=>m.name)
 for(const name of ['Glass','Atrium','HighGlass','Logo','Lobby','Strip','Pin','Metal','Plant','Plaza']){
  assert.ok(materials.includes('Star'+name))
 }
})

test('Both mapped crossing approaches and all three entrances are clear up to the doors',()=>{
 function walk(a,b){
  const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.125)
  for(let i=0;i<=n;i++){
   const p=a.map((v,j)=>v+(b[j]-v)*i/n)
   assert.ok(!blocked(...p),'walk collision at '+p)
  }
  for(const h of [.24,1.68,2.02])assert.equal(mat([...a,h],[...b,h]),undefined,'obstacle after '+a)
 }
 walk([-110.1,-88.4],[-114.5,-41.1])
 walk([-114.5,-41.1],[-101,-33])
 walk([-121,-51],[-101,-33])
 walk([132.9,-63.4],[125.4,-30.1])
 walk([125.4,-30.1],[122.4,-29.4])
 walk([8,-55],[8,-49])
 walk([122,0],[111,0])
 for(const [u,v,x,y] of [[-101,-33,-100,-32],[8,-49,8,-48],[111,0,110,0]]){
  const floor=cast([u,v,.3],[u,v,-.1])
  assert.ok(Math.abs(floor.point.y-starfieldLift(...starfieldWorld(u,v)))<.02,'floor '+[u,v,floor.point.y])
  assert.ok(blocked(x,y))
  assert.match(mat([u,v,1.5],[x,y,1.5]),/^Star(Lobby|Aluminium|Frame)$/)
 }
})

test('Low planters, canopy supports, stair and the colonnade protect solid geometry',()=>{
 for(const [u,v] of [[-4,-50.8],[20,-50.8],[-78,-59],[99,-59],[-124,-7],
  [-92+31*Math.cos(211*Math.PI/180),-22+31*Math.sin(211*Math.PI/180)],
  [-92+33*Math.cos(258*Math.PI/180),-22+33*Math.sin(258*Math.PI/180)]]){
  assert.ok(blocked(u,v))
  assert.ok(cast([u,v,4.82],[u,v,.2])||cast([u+2,v,.32],[u,v,.32]),'missing collision source at '+[u,v])
 }
 assert.equal(starfieldLift(...starfieldWorld(10,-55)),0)
 assert.ok(!blocked(10,-55))
})

test('Curved corner is layered and the exterior skylight is centred above the library',()=>{
 const radial=h=>mat([-135,-65,h],[-92,-22,h])
 assert.match(radial(36),/^Star(HighGlass|Fin)$/)
 assert.match(radial(23.6),/^Star(Metal|Logo)$/)
 assert.equal(mat([-135,-64.3,13],[-92,-21.3,13]),'StarAtrium')
 assert.equal(radial(30.87),'StarStrip')
 for(const u of [-10.7,.86,10.7])for(const v of [-11,1,11]){
  const glass=cast([u,v,60],[u,v,46])
  assert.equal(glass.object.material.name,'StarRail')
  assert.ok(Math.abs(glass.point.y-49.95)<.005)
 }
 assert.equal(mat([0,0,60],[0,0,46]),'StarAluminium')
})

test('Presets target the building with a clear sightline at pedestrian height',()=>{
 assert.deepEqual(starfieldViews.map(a=>a[1]),['starfield','starfield-entry','starfield-roof'])
 for(const [,slug,[x,z,h,yaw,pitch]] of starfieldViews){
  const p=new Vector3(x-starfield.x,h,z-starfield.z)
  const look=new Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  const hit=new Raycaster(p,look,0,360).intersectObject(scene,true)[0]
  assert.ok(hit&&hit.distance>5,slug)
  if(slug==='starfield-entry'){
   assert.equal(starfieldBlocked(x,z),false)
   const [u,v]=starfieldLocal(x,z)
   assert.match(mat([u,v,h],[-100,-32,1.54]),/^Star(Aluminium|Lobby|Frame)$/)
  }
 }
})
