import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {commandPosts,commandBlocked,commandFootprint,commandClear} from '../command-posts.js'

const e={x:4696.795,z:-3151.11},w={x:3567.955,z:-2302.71}
const slope=(x,z)=>x>4100?77.62+.05*(x-e.x)-.025*(z-e.z):135.068-.1*(x-w.x)+.05*(z-w.z)

test('The two command posts and octagonal tower replace precisely five OSM roof polygons',()=>{
 const data=JSON.parse(readFileSync(new URL('../public/suwon.json',import.meta.url)))
 assert.deepEqual(data.filter(commandFootprint).map(row=>row.slice(0,3)).sort(),[
  [9,3563,-2308],[6,4685,-3153],[9,4685,-3153],[13,4709,-3149],[9,3551,-2307]
 ].sort())
 assert.equal(commandBlocked(3560,-2305),false)
 assert.equal(commandClear(3560,-2305),true)
 assert.equal(commandFootprint([-2,w.x,w.z]),false)
 for(const [x,z] of [[e.x,e.z],[w.x,w.z],[3548,-2306],[3553,-2306],[4702,-3143]]){
  assert.ok(commandBlocked(x,z))
  assert.ok(commandClear(x,z))
 }
 for(const [x,z] of [[4713.5,-3131.95],[3587.6,-2307.3],[0,0]]){
  assert.ok(!commandBlocked(x,z))
  assert.ok(!commandClear(x,z))
 }
})
test('Sloped site plinths straddle the ground, both detail levels keep roof heights, culling reuses meshes',()=>{
 const sizes=[]
 for(const low of [true,false]){
  const scene=new Scene(),update=commandPosts(scene,slope,low)
  update({x:0,z:0})
  assert.equal(scene.children.length,0)
  update(e);update(w)
  const models=[...scene.children]
  assert.deepEqual(models.map(m=>m.name),['동장대','서장대','서노대'])
  let triangles=0
  for(const [i,m] of models.entries()){
   const g=m.geometry
   g.computeBoundingBox()
   for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
   assert.ok(m.castShadow&&m.receiveShadow)
   const {min,max}=g.boundingBox
   const {x,y,z}=m.position
   const ground=slope(x,z)
   assert.ok(y+min.y<ground&&y>ground)
   assert.ok(Math.abs(max.y-[7.9,9.6,4.2][i])<.12)
   triangles+=g.index.count/3
  }
  sizes.push(triangles)
  update({x:0,z:0})
  assert.ok(models.every(m=>!m.visible))
  update(w)
  assert.equal(scene.children.length,3)
  assert.ok(scene.children[1]===models[1]&&models[1].visible)
 }
 assert.ok(sizes[0]<sizes[1]*.5&&sizes[1]<65000)
})
