import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {campusLift,landmarkCollision,spots,school} from '../places.js'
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
 assert.ok(Math.abs(distances[6]-4.873)<.02)
 assert.ok(Math.abs(distances.at(-1)-16.27)<.02)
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
 for(const a of [39,48])for(const b of [62.5,63.8])assert.equal(blocked(a,b),true,'gate pier')
 for(let a=23;a<47;a+=.1)assert.equal(blocked(a,67.5),false)
})

test('the covered aisle and east footpath stay open the length of the bays',()=>{
 for(let b=14.38;b<63;b+=.09){
  assert.equal(blocked(45,b),false,'lane '+b)
  assert.equal(blocked(54.87,b),b>62.72,'pavement and fence '+b)
 }
 for(let a=45;a<55;a+=.1)assert.equal(blocked(a,58),false,"turn to gate at "+a)
 for(const p of [[42.26,51.9],[47.74,44.34],[53.53,36.78],[45,13],[36.08,25],[53.92,31],
    [39.83,17.88],[50.17,22.92],[34,8],[60,63.2]])assert.equal(blocked(...p),true,p.join())
 for(const pt of [[39.83,22.92],[50.17,17.88],[54.87,53.8],[46.21,50.5],[33.9,24]]){
  assert.equal(blocked(...pt),false,pt.join())
 }
})

test('both side stairs reach the rostrum from the turf without crossing a wall',()=>{
 for(const s of [-1,1]){
  for(let b=17;b>9.18;b-=.1)assert.equal(blocked(8.24*s,b),false,b)
  let h=0
  for(let a=8.24;a>=0;a-=.07){
   const next=campusLift(a*s,9.18)
   assert.equal(blocked(a*s,9.18),false,a)
   assert.ok(next>=h&&next-h<=.16)
   h=next
  }
  assert.equal(h,.8)
  assert.ok(blocked(3.6*s,10.46),'planter')
  assert.ok(blocked(4.55*s,5.7),'post')
  assert.ok(blocked(12.75*s,1.2),'outside unit')
 }
 assert.ok(blocked(0,11.32),'front wall')
 assert.ok(blocked(24,19.52)&&blocked(24,48.48),'hoop bases')
 assert.equal(campusLift(-3.4,51.18),.14)
 assert.equal(campusLift(-3.4,46.5),0)
})
