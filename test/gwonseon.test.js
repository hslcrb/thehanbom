import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {TextureLoader} from 'three'
import {streets} from '../streets.js'
import {
 gwonseon,gwonseonView,gwonseonWalkView,healthCenterWalkView,
 gwonseonBlocked,gwonseonClear,gwonseonFootprint,gwonseonLocal
} from '../gwonseon.js'

const map=JSON.parse(readFileSync('public/suwon.json'))
function world(u,v){
 const c=Math.cos(.18),s=Math.sin(.18)
 return [gwonseon.x+c*u+s*v,gwonseon.z-s*u+c*v]
}

test('The two named OSM footprints are replaced without hiding the police station',()=>{
 assert.deepEqual(map.filter(gwonseonFootprint).map(p=>p.slice(1,3)),[[105,266],[126,120]])
 assert.equal(gwonseonFootprint([-4,105,266]),false)
 for(const [u,v] of [[6,43],[-48,-91],[78,32]]){
  assert.ok(gwonseonBlocked(...world(u,v)))
  assert.ok(gwonseonClear(...world(u,v)))
 }
 assert.equal(gwonseonClear(188,168),false)
 assert.equal(gwonseonClear(...world(38,-50)),false)
 assert.equal(gwonseonBlocked(...gwonseonView),false)
})

test('Both south-facing entrances are reachable on foot and stop at the doors',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const roads=streets()
 roads.index(map.filter(p=>!gwonseonFootprint(p)))
 for(const [pose,distance,doorU] of [[gwonseonWalkView,49.5,6.72],[healthCenterWalkView,48,-49.08]]){
  const [x,z,,yaw]=pose
  const front=d=>[x-Math.sin(yaw)*d,z-Math.cos(yaw)*d]
  for(let d=0;d<=distance;d+=.125){
   const p=front(d)
   assert.ok(gwonseonClear(...p)&&!gwonseonBlocked(...p)&&!roads.blocked(...p),'blocked at '+d+' m')
  }
  assert.ok(Math.abs(gwonseonLocal(...front(distance))[0]-doorU)<1.32)
  assert.ok(gwonseonBlocked(...front(distance+.25)))
 }
})

test('The lawn and access roads are passable. Parked cars, gatehouse and median have collisions',()=>{
 for(const a of [[68.33,105.27],[-31,1],[2,143],[11,143]]){
  assert.equal(gwonseonBlocked(...world(...a)),false)
 }
 for(const a of [[6.72,95],[6.69,148],[-4.03,78.55],[-41.85,-54.48],[22.68,160.35]]){
  assert.equal(gwonseonBlocked(...world(...a)),true)
 }
 for(let i=0;i<=200;i++){
  const x=77+.16*i,z=239+.885*i
  assert.equal(gwonseonClear(x,z),false)
  assert.equal(gwonseonBlocked(x,z),false)
 }
 assert.equal(gwonseonBlocked(84.3,336.7),false)
})

test('The web model embeds its textures and excludes Blender-only lighting and cameras',()=>{
 const bytes=readFileSync('public/gwonseon.glb')
 assert.equal(bytes.readUInt32LE(0),0x46546c67)
 assert.equal(bytes.readUInt32LE(8),bytes.length)
 assert.ok(bytes.length<12000000)
 const model=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)))
 assert.ok(model.images.length>=15)
 assert.ok(model.images.every(im=>im.bufferView!==undefined&&!im.uri))
 assert.equal(model.meshes.length,1)
 assert.equal(model.cameras,undefined)
 assert.equal(model.extensions?.KHR_lights_punctual,undefined)
})
