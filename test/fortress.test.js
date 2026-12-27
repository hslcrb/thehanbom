import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'
import {flightPath} from '../wall-tour.js'
import {fortressViews,fortressFootprint,fortressBlocked,fortressLift,foundations} from '../fortress.js'
import {traces} from '../rampart-path.js'

const dem=readFileSync('public/heights.bin')
const height=elevation(flattenLakes(new Int16Array(dem.buffer,dem.byteOffset,dem.length/2)))
test('all walkable starting points, Suwoncheon landings and gate foundations are clear',()=>{
 for(const [name,id,[x,z,h]] of fortressViews){
  if(h<=2||id==='hwahong-bridge')assert.equal(fortressBlocked(x,z),false,name)
 }
 for(const [point,r] of foundations){
  const {x,z}=point
  for(let i=0;i<20;i++){
   const radius=r-56
   assert.ok(Math.abs(height(x,z)-height(x+radius*Math.cos(i),z+radius*Math.sin(i)))<.002)
  }
 }
 let y=0
 for(let i=-222;i<=222;i++){
  const x=4222.7+i*.1,z=-3050.92
  if(Math.abs(i)<73)continue // the projecting pavilion is reached via its own steps
  const h=fortressLift(x,z,y,height)
  assert.ok(Math.abs(y-h)<.1)
  y=h
 }
 assert.equal(y,0)
 for(const row of [[9,4261,-3060],[6,3705,-1901],[9,4882,-3076]])assert.ok(fortressFootprint(row))
 assert.equal(fortressFootprint([-9,4261,-3060]),false)
})
test('three gates can be traversed on foot and the north trail stays on the crest',()=>{
 const line=(x,z,a,b,lo,hi,initial=0)=>{
  let y=initial
  for(let i=lo;i<hi;i+=.12){
   const u=x+a*i,v=z+b*i
   assert.ok(!fortressBlocked(u,v,y),[x,z,i])
   const next=fortressLift(u,v,y,height)
   assert.ok(Math.abs(next-y)<.25,[x,z,i,y,next])
   y=next
  }
 }
 line(4887.78,-3084.62,1,0,-18,12)
 line(4895.38,-3084.62,0,-1,0,11)
 line(4895.38,-3095.62,1,0,0,15)
 line(3518.63,-2839.55,1,.0286,-12,12)
 line(3922.65,-3200.62,-Math.sin(.59),-Math.cos(.59),-12,10)
 for(let d=305;d<=405;d+=.25){
  const {x,z}=traces[0].at(d,2.35)
  assert.ok(!fortressBlocked(x,z,5.52),String(d))
  assert.ok(fortressLift(x,z,5.52,height)>5)
 }
})

test('aerial tour completes a continuous clockwise circuit with eight chapter landings',()=>{
 const path=flightPath(height)
 assert.equal(path.chapters.length,8)
 assert.ok(path.length>4400&&path.length<5900)
 for(const [i,c] of path.chapters.entries())assert.equal(path.pose(c.d+.1).chapter,i)
 let prev=path.pose(0)
 for(let d=1;d<path.length+2;d+=1){
  const p=path.pose(d)
  const delta=Math.hypot(p.x-prev.x,p.z-prev.z)
  assert.ok(delta<1.1&&delta>.55)
  assert.ok(p.alt>=20&&p.alt<96)
  assert.ok(Math.cos(p.yaw-prev.yaw)>.997)
  assert.ok(Math.abs(p.pitch-prev.pitch)<.08)
  prev=p
 }
 assert.deepEqual(path.pose(0),path.pose(path.length))
})
