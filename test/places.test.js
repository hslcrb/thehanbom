import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {spots,school,gate,stadium,replaced,landing,landmarkCollision,step} from '../places.js'
import {elevation} from '../city.js'
import {water,flattenLakes} from '../water.js'
import * as T from 'three'
const dem=readFileSync('public/heights.bin')
const h=elevation(flattenLakes(new Int16Array(dem.buffer,dem.byteOffset,dem.length/2)))
const lakes=water(new T.Scene(),h)
test('landmarks stand on level ground including off-grid positions',()=>{
 for(const [site,r] of [[school,85],[gate,30],[stadium,143]]){
  for(let i=0;i<360;i++){
   const rad=i*Math.PI/180
   assert.ok(Math.abs(h(site.x+r*Math.sin(rad),site.z+r*Math.cos(rad))-h(site.x,site.z))<.0001)
  }
 }
})
test('OSM roof proxies are removed, unrelated shop across roundabout is kept',()=>{
 const data=JSON.parse(readFileSync('public/suwon.json'))
 assert.equal(data.filter(replaced).length,19)
 assert.equal(replaced([13,4173,-1987]),false)
 assert.equal(replaced([-14,4135,-1960]),false)
})
test('walking permits the arch, stadium pitch, and boardwalk but excludes walls and open water',()=>{
 assert.equal(landmarkCollision(4148,-1954),false)
 assert.equal(landmarkCollision(4156,-1954),true)
 assert.equal(landmarkCollision(stadium.x,stadium.z),false)
 assert.equal(landmarkCollision(stadium.x+74,stadium.z),true)
 assert.equal(lakes.deckHeight(8153,-1818),.65)
 assert.equal(lakes.contains(8153,-1818),false)
 assert.equal(lakes.contains(8230,-2100),true)
 const [x,z]=landing(8230,-2100,lakes.contains)
 assert.equal(lakes.contains(x,z),false)
})
test('sprinting cannot jump fences but slides alongside them',()=>{
 const [x,z]=step(0,0,3,4,x=>x>1&&x<1.5)
 assert.ok(x<=1)
 assert.ok(Math.abs(z-4)<1e-7)
})
test('viewpoints have unique permalinks and walkable ground spawns',()=>{
 assert.equal(new Set(spots.map(s=>s[1])).size,spots.length)
 for(const [name,,[x,z,alt]] of spots){
  if(alt>2)continue
  assert.equal(landmarkCollision(x,z)||lakes.contains(x,z),false,name)
 }
})
