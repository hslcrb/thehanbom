import test from 'node:test'
import assert from 'node:assert/strict'
import {classBlocked,walkRoom,desks,seatView,indoorViews,aisle,nearestSeat,roomOrigin} from '../classroom-layout.js'
import profile from '../school-profile.json' with {type:'json'}

test('room aligns with two full south bays and a floor above the taller entrance',()=>{
 assert.equal(roomOrigin[0]/profile.bay,3)
 assert.equal(roomOrigin[1],-3.76)
 assert.ok(Math.abs(roomOrigin[2]-9.08)<.001)
 for(const [,slug,[x,z]] of indoorViews)assert.equal(classBlocked(x,z),slug==='class-seat',slug)
})
test('each chair faces the board and connects to the back aisle on foot',()=>{
 assert.equal(desks.length,25)
 for(let i=0;i<desks.length;i++){
  const [x,z,eye,yaw]=seatView(i)
  assert.ok(eye<1.3&&Math.abs(z-(4.56+x)/Math.tan(yaw))<.00001)
  assert.ok(classBlocked(x,z))
  const [a,b]=aisle(i)
  assert.ok(!classBlocked(a,b))
  assert.ok(Math.abs(seatView(nearestSeat(a,b))[1]-b)<.7)
  const [back]=walkRoom(a,b,3.64-a,0)
  assert.ok(Math.abs(back-3.64)<.001)
  assert.ok(Math.abs(walkRoom(back,b,0,-2.08-b)[1]+2.08)<.001)
 }
})
test('walking stops at a desk, the lectern and south sill even for long steps',()=>{
 assert.ok(walkRoom(.28,.68,0,-5)[1]>=.49)
 assert.ok(walkRoom(-2.49,0,-4,0)[0]>=-2.67)
 const [x,z]=walkRoom(3.61,0,0,10)
 assert.ok(z<3.55&&z>3.2&&!classBlocked(x,z))
})
