import assert from 'node:assert/strict'
import test from 'node:test'
import {doorTravel,doors,footHeight,hallViews,inClass,levels,onStairs,tourFrame,tourLength,walkable,walkSchool} from '../passage.js'
import {indoorViews,roomOrigin} from '../classroom-layout.js'

const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)

test('indoor viewpoints spawn on traversable ground or in the centre chair',()=>{
 for(const [,slug,p] of hallViews)assert.ok(walkable(p),slug)
 for(const [,slug,[x,z]] of indoorViews){
  const p={x:roomOrigin[0]+x,y:-roomOrigin[1]-z,level:2}
  assert.ok(inClass(p));assert.equal(walkable(p),slug!=='class-seat')
 }
})
test('the full school visit fits each opening and can be walked backwards without changing floors early',()=>{
 const frames=Array.from({length:1601},(_,i)=>tourFrame(i/1600*tourLength))
 const samples=new Set()
 let lastH=levels[0],lastYaw=0
 for(const {p,yaw,pitch} of frames){
  assert.ok(walkable(p))
  const h=footHeight(p)
  assert.ok(h>=lastH-1e-6&&h<=lastH+.043)
  lastH=h
  assert.ok(Math.cos(lastYaw-yaw)>.97&&Math.abs(pitch)<.35)
  lastYaw=yaw
  samples.add(p.level+(onStairs(p)?'.stairs':'.level'))
  if(p.y>7.19&&p.y<7.87&&Math.abs(p.x-doors[0])<.37)assert.equal(doorTravel(p)[0],1)
 }
 assert.equal(samples.size,5)
 let q=frames.at(-1).p
 assert.ok(inClass(q))
 close(q.x,11.42);close(q.y,5.86)
 for(const {p} of frames.reverse()){
  q=walkSchool(q,p.x-q.x,p.y-q.y)
  assert.equal(q.level,p.level);close(q.x,p.x);close(q.y,p.y)
 }
})
test('flights cannot be crossed through the handrail or the underside from a landing',()=>{
 for(const level of [0,1]){
  const a=walkSchool({x:1,y:3.7,level},0,2)
  assert.ok(onStairs(a))
  assert.ok(walkSchool(a,-3,0).x>=.34)
  assert.ok(walkSchool(a,0,17).y<=10.02)
  const b=walkSchool(a,0,3.55)
  close(footHeight(b),(levels[level]+levels[level+1])/2)
  const c=walkSchool(walkSchool(b,-2,0),0,-5.6)
  assert.equal(c.level,level+1)
  close(footHeight(c),levels[level+1])
 }
 assert.ok(walkSchool({x:-1,y:3.7,level:0},0,3).y<4.4)
 assert.ok(walkSchool({x:1,y:3.7,level:2},0,3).y<4.4)
 assert.ok(walkSchool({x:0,y:1,level:0},0,10).y<2.45)
})
test('each classroom door opens on approach and the solid wall blocks a sprint',()=>{
 for(const [i,x] of doors.entries()){
  const p={x,y:9.4,level:2}
  const q=walkSchool(p,0,-2.5)
  assert.ok(inClass(q))
  close(doorTravel(q)[i],1);close(doorTravel(q)[1-i],0)
  close(walkSchool(q,0,2.5).y,p.y)
  assert.deepEqual(doorTravel({...p,level:1}),[0,0])
 }
 assert.ok(walkSchool({x:13,y:9.5,level:2},0,-8).y>=7.87)
})
