import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {landmarkCollision,spots,school} from '../places.js'
import calibration from '../school-camera.json' with {type:'json'}

function position(a,b,h=0){
 const cos=Math.cos(school.angle),sin=Math.sin(school.angle)
 return new Vector3(school.x+a*cos+b*sin,h,school.z-a*sin+b*cos)
}
function blocked(a,b){
 const p=position(a,b)
 return landmarkCollision(p.x,p.z)
}
test('the camera agrees with the Blender frame at the 13 measured image landmarks',()=>{
 const [,,[x,z,h,yaw,pitch],,vertical]=spots.find(([,slug])=>slug==='aerial')
 const cam=new PerspectiveCamera(vertical,640/427,.16,24000)
 cam.position.set(x,h,z)
 cam.rotation.set(pitch,yaw,0,'YXZ')
 cam.updateMatrixWorld()
 const distances=calibration.points.map(([a,b,c,u,v])=>{
  const q=position(a,b,c).project(cam)
  assert.ok(Math.abs(q.z)<1)
  return Math.hypot((q.x+1)*320-u,(1-q.y)*213.5-v)
 }).sort((a,b)=>a-b)
 assert.equal(distances.length,13)
 assert.ok(Math.abs(distances[6]-7.532)<.02)
 assert.ok(Math.abs(distances.at(-1)-19.186)<.02)
})
test('a walk fits between the relocated hall and the annex, and underneath the shade',()=>{
 for(const [a,b] of [[-68,18],[-60,43],[-49.5,33],[-46,45],[-41,54],[-9.8,47.73],[3,54.63]]){
  assert.equal(blocked(a,b),true,a+','+b)
 }
 for(let b=42;b<55;b+=.2)assert.equal(blocked(-50.15,b),false,b)
 for(let b=46;b<56;b+=.2)assert.equal(blocked(-3.4,b),false,b)
 for(const pt of [[-44,30],[-35,35],[10,35],[44,58]])assert.equal(blocked(...pt),false,pt.join())
})

test('school stop roof stays off the driving lane and the entrance stays walkable',()=>{
 for(let b=55;b<80;b+=.1)assert.equal(blocked(43,b),false,'gate at '+b)
 assert.equal(blocked(27.7,64.8),true,'bench')
 assert.equal(blocked(29.9,65.55),true,'middle post')
 assert.equal(blocked(35.6,66.62),true,'lamp')
 assert.equal(blocked(33,63.2),true,'new fence')
 for(let a=23;a<47;a+=.1)assert.equal(blocked(a,67.5),false)
})

test('the south bays of the east wing open to the gate between parking columns',()=>{
 for(let b=42;b<63;b+=.1)assert.equal(blocked(45,b),false,b)
 for(const p of [[43.2,52.54],[47.3,47.38],[51.38,42.2],[45,39],[39,52]])assert.equal(blocked(...p),true)
})
