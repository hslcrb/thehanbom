import stage from '../stage-camera.json' with {type:'json'}
import {schoolPlantingBlocked} from '../landscape.js'
import portal from '../gate-camera.json' with {type:'json'}
import assembly from '../assembly-camera.json' with {type:'json'}
import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {campusLift,landmarkCollision,spots,school} from '../places.js'
import field from '../front-camera.json' with {type:'json'}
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
 assert.ok(Math.abs(distances[6]-5.16)<.02)
 assert.ok(Math.abs(distances.at(-1)-11.57)<.02)
})
test('a walk fits between the relocated hall and the annex, and underneath the shade',()=>{
 for(const [a,b] of [[-68,18],[-60,43],[-49.5,33],[-46,45],[-41,54],[-6.03,49.12],[6.03,49.12],[-6.11,54.19],[6.11,54.19]]){
  assert.equal(blocked(a,b),true,a+','+b)
 }
 for(let b=42;b<55;b+=.2)assert.equal(blocked(-50.15,b),false,b)
 for(let b=46;b<56;b+=.2)assert.equal(blocked(-3.4,b),false,b)
 for(const pt of [[-44,30],[-35,35],[10,35],[44,58]])assert.equal(blocked(...pt),false,pt.join())
})

test('school stop roof stays off the driving lane and the entrance stays walkable',()=>{
 for(let b=55;b<80;b+=.1)assert.equal(blocked(55.5,b),false,'gate at '+b)
 assert.equal(blocked(27.7,64.8),true,'bench')
 assert.equal(blocked(29.9,65.55),true,'middle post')
 assert.equal(blocked(47.5,64.66),true,'lamp')
 assert.equal(blocked(33,63.2),true,'new fence')
 for(const a of [51,60])for(const b of [62.5,63.8])assert.equal(blocked(a,b),true,'gate pier')
 for(let a=23;a<47;a+=.1)assert.equal(blocked(a,67.5),false)
})

test('cycle stands, the opposite platform and lamp posts leave room for walking',()=>{
 for(const p of [[39.5,63.87],[44.2,64.35],[40.87,65.02],[48.66,64.78],[20,78.93],
   [19.7,79.62],[89.92,75.13],[91.68,62.37]])assert.ok(blocked(...p),p.join())
 for(const p of [[35.6,66.62],[22.07,78.5],[47,64.48],[45.79,66.62],[70.68,65.9]]){
  assert.ok(!blocked(...p),p.join())
 }
 for(let a=23;a<97;a+=.11)for(const d of [-5,5]){
  assert.equal(blocked(a,73.02-.04466*(a+5.71)+d),false,a)
 }
})

test('the covered aisle and east footpath stay open the length of the bays',()=>{
 for(let b=14.38;b<62.6;b+=.09){
  assert.equal(blocked(45,b),false,'lane '+b)
  assert.equal(blocked(54.87,b),false,'pavement '+b)
 }
 for(let a=45;a<55;a+=.1)assert.equal(blocked(a,58),false,"turn to gate at "+a)
 for(const p of [[42.26,51.9],[47.74,44.34],[53.53,36.78],[45,13],[36.08,25],[53.92,31],
    [39.83,17.88],[50.17,22.92],[34,8],[60,63.2],[38.67,52.4]])assert.equal(blocked(...p),true,p.join())
 for(const pt of [[39.83,22.92],[50.17,17.88],[54.87,53.8],[46.21,50.5],[33.9,24]]){
  assert.equal(blocked(...pt),false,pt.join())
 }
})

test('walk from the gate into the east path or turn towards the covered bays',()=>{
 for(let b=70.96;b>52.4;b-=.1)assert.equal(blocked(54.87,b),false)
 for(let a=45;a<57;a+=.1)assert.equal(blocked(a,58),false)
 for(const a of [43,50,51.3,52.55,58.46,60.5,61.4])assert.equal(blocked(a,63.2),true)
 for(const slug of ['gate-sign','entrance','portal']){
  const [x,z]=spots.find(s=>s[1]===slug)[2]
  assert.equal(landmarkCollision(x,z),false,slug)
 }
})

test('the stone landing looks south across the field to all three canopy ribs and the raised deck',()=>{
 const [,,[x,z,h,yaw,pitch],,vertical,aspect]=spots.find(s=>s[1]==='shade')
 assert.equal(aspect,16/9)
 const cam=new PerspectiveCamera(vertical,aspect,.16,24000)
 cam.position.set(x,h+campusLift(...stage.pose),z)
 cam.rotation.set(pitch,yaw,0,'YXZ')
 cam.updateMatrixWorld()
 const errors=stage.points.map(([a,b,c,u,v])=>{
  const p=position(a,b,c).project(cam)
  assert.ok(Math.abs(p.z)<1)
  return Math.hypot((p.x+1)*672-u,(1-p.y)*378-v)
 }).sort((a,b)=>a-b)
 assert.equal(errors.length,14)
 assert.ok(Math.abs((errors[6]+errors[7])/2-.94)<.02)
 assert.ok(Math.abs(errors.at(-1)-2.03)<.02)
 for(const s of [-1,1]){
  assert.equal(blocked(s*5.14,51.5),true)
  assert.equal(blocked(s*4.2,54.2),true)
  for(let b=47;b<56;b+=.05){
   assert.equal(blocked(s*2.3,b),false)
   assert.ok(Math.abs(campusLift(s*2.3,b)-campusLift(s*2.3,b-.05))<.08)
  }
 }
})

test('the east passage connects the entrance to the stands, clear of the pillars and planter',()=>{
 for(const p of [[38,-1],[40.34,-1.6],[39.5,-.12],[46.05,-3.27],[40.36,2.48],
   [48.39,2.48],[43.57,-2.93],[45.98,-2.93],[48.39,-2.93]])assert.ok(blocked(...p),p.join())
 for(const p of [[37.21,-.08],[41.32,-2.73],[47.5,2.59],[35.68,4]])assert.ok(blocked(...p),p.join())
 const route=[[48.22,-.74],[45.38,-.74],[45.38,1.7],[34,1.7],[34,3.9],[30,3.9]]
 for(let i=1;i<route.length;i++){
  const [a,b]=route[i-1],[u,v]=route[i]
  for(let j=0;j<=120;j++){
   const p=position(a+(u-a)*j/120,b+(v-b)*j/120)
   assert.ok(!landmarkCollision(p.x,p.z)&&!schoolPlantingBlocked(p.x,p.z))
  }
 }
 for(let a=33.9;a<55;a+=.06)assert.equal(blocked(a,1.7),false,a)
 for(let a=41;a<50;a+=.06)assert.equal(blocked(a,-.74),false,a)
 for(const slug of ['shade','deck','webtoon']){
  const [x,z]=spots.find(s=>s[1]===slug)[2]
  assert.equal(landmarkCollision(x,z),false,slug)
 }
})

test('the street camera projects both granite piers and four crossbars',()=>{
 const [,,[x,z,h,yaw,pitch],,vertical,aspect]=spots.find(s=>s[1]==='portal')
 assert.equal(aspect,800/580)
 const cam=new PerspectiveCamera(vertical,aspect,.16,24000)
 cam.position.set(x,h,z)
 cam.rotation.set(pitch,yaw,0,'YXZ')
 cam.updateMatrixWorld()
 const errors=portal.points.map(([a,b,c,u,v])=>{
  const q=position(a,b,c).project(cam)
  assert.ok(Math.abs(q.z)<1)
  return Math.hypot((q.x+1)*400-u,(1-q.y)*290-v)
 }).sort((a,b)=>a-b)
 assert.equal(errors.length,14)
 assert.ok(Math.abs((errors[6]+errors[7])/2-2.37)<.02)
 assert.ok(Math.abs(errors.at(-1)-6.14)<.02)
 const shop=position(62.4,57).project(cam)
 assert.ok(Math.abs(Math.hypot((1+shop.x)*400-406,(1-shop.y)*290-489)-20.57)<.02)
})

for(const [view,photo,median,max] of [['field',field,3.73,7.31],['assembly',assembly,2.38,4.33]])
test('the '+view+' photo view agrees with the 12 image reference points',()=>{
 const [,,[x,z,h,yaw,pitch],,vertical,aspect]=spots.find(([,slug])=>slug===view)
 const cam=new PerspectiveCamera(vertical,aspect,.16,24000)
 cam.position.set(x,h,z)
 cam.rotation.set(pitch,yaw,0,'YXZ')
 cam.updateMatrixWorld()
 assert.equal(aspect,800/450)
 const errors=photo.points.map(([a,b,c,u,v])=>{
  const q=position(a,b,c).project(cam)
  return Math.hypot((q.x+1)*400-u,(1-q.y)*225-v)
 }).sort((a,b)=>a-b)
 assert.equal(errors.length,12)
 assert.ok(Math.abs((errors[5]+errors[6])/2-median)<.02)
 assert.ok(Math.abs(errors.at(-1)-max)<.02)
})

test('both south-facing flights reach the stage and leave the rear brick path open',()=>{
 for(const s of [-1,1]){
  let h=0
  for(let b=17;b>8.1;b-=.04){
   const next=campusLift(5.3*s,b)
   assert.equal(blocked(5.3*s,b),false,b)
   assert.ok(next>=h&&next-h<=.16)
   h=next
  }
  assert.equal(h,.8)
  for(let a=5.3;a>=0;a-=.06){
   assert.equal(blocked(a*s,8.1),false)
   assert.equal(campusLift(a*s,8.1),.8)
  }
  for(let a=7;a<31;a+=.15)assert.equal(blocked(a*s,5.13),false)
  assert.ok(blocked(2.8*s,10.63),'planter')
  assert.ok(blocked(3.42*s,5.7)&&blocked(3.42*s,9.66),'post')
  assert.ok(blocked(12.75*s,1.2),'outside unit')
  assert.ok(blocked(6.5*s,9.3),'side wall')
  assert.ok(blocked(4.08*s,10.37),'stair edge')
 }
 assert.ok(blocked(-7.83,6.67),'flag pole')
 assert.ok(blocked(0,11.32),'front wall')
 assert.ok(blocked(24.9,26.34)&&blocked(24.9,48.46),'hoop bases')
 assert.equal(campusLift(-3.4,51.18),.56)
 assert.equal(campusLift(-3.4,46.5),0)
})

test('raised brick path links both stands with stairs at all four aisle ends',()=>{
 for(let a=-37;a<32;a+=.06){
  assert.equal(blocked(a,4.62),false,a)
  const h=campusLift(a,4.62)
  assert.ok(h>.67&&h<=.8)
  assert.ok(Math.abs(campusLift(a+.14,4.62)-h)<.15)
 }
 for(const s of [-1,1]){
  const end=s<0?37.5:32.3
  for(let j=0;j<5;j++){
   const drop=.575-j*.106
   for(const [x,z] of [[7.86,7.948+j*.336],[end+.137+j*.274,4.01]]){
    assert.equal(blocked(s*x,z),false,s*x)
    assert.ok(Math.abs(campusLift(s*x,z)-drop)<1e-5)
   }
  }
 }
})

test('both school goals admit walkers through the mouth and stop them at the posts, sides and back',()=>{
 for(const [a,d] of [[-35,-1],[7,1]]){
  const check=(depth,offset,expected)=>{
   assert.equal(blocked(a+d*depth,35+offset),expected,
    'goal '+a+', depth '+depth+', lateral offset '+offset)
  }
  for(const offset of [-1,0,1]){
   for(const depth of [-.5,0,.45])check(depth,offset,false)
   check(1.05,offset,true)
   check(1.8,offset,false)
  }
  for(const side of [-1,1]){
   for(const depth of [0,.55]){
    check(depth,side*1.56,true)
    check(depth,side*2.05,false)
   }
  }
 }
})

test('the west door has clearance under its curved visor and a solid entrance',()=>{
 for(let x=-43.5;x< -38.8;x+=.15)assert.equal(blocked(x,2.4),false)
 assert.equal(blocked(-41.13,1.34),true)
 assert.equal(blocked(-41.13,1.79),false)
 assert.equal(blocked(-43.8,1.13),true)
})

test('the gate forecourt has a walking line past the cars and the shop planting',()=>{
 for(const [a,b] of [[41,60.6],[48.4,59.6],[65.89,61.87],[72.37,62.27],
                    [61.45,58.5],[61.19,63.86],[62.46,64.15],[70.68,63.65]]){
  assert.equal(blocked(a,b),true,a+','+b)
 }
 for(let a=55.5;a<74;a+=.1)assert.equal(blocked(a,64.56),false,a)
 for(let b=58;b<65;b+=.1)assert.equal(blocked(62.95,b),false,b)
})

test('the southwest view keeps the street checks separate from the 16 campus landmarks',async()=>{
 const {default:view}=await import('../southwest-camera.json',{with:{type:'json'}})
 const [,,[x,z,h,yaw,pitch],,vertical,aspect]=spots.find(s=>s[1]==='southwest')
 const camera=new PerspectiveCamera(vertical,aspect,.16,24000)
 camera.position.set(x,h,z)
 camera.rotation.set(pitch,yaw,0,'YXZ')
 camera.updateMatrixWorld()
 const error=([a,b,c,u,v])=>{
  const q=position(a,b,c).project(camera)
  assert.ok(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<1)
  return Math.hypot((q.x+1)*350-u,(1-q.y)*227.5-v)
 }
 const fit=view.points.map(error).sort((a,b)=>a-b)
 assert.equal(fit.length,16)
 assert.equal(((fit[7]+fit[8])/2).toFixed(2),'5.33')
 assert.equal(fit.at(-1).toFixed(2),'16.36')
 assert.deepEqual(view.checks.map(error).map(n=>n.toFixed(2)),['19.53','36.01'])
})

test('the café encloses its address pin, with both east walkways open at street level',()=>{
 const x=(126.9703525-126.97)*88700,z=(37.26-37.2591179)*111000
 assert.equal(landmarkCollision(x,z),true)
 for(const [a,b] of [[88.66,36.71],[89.62,39.67],[81.65,58.97],[86.81,58.97]])assert.ok(blocked(a,b))
 for(let b=32;b<62;b+=.12)for(const a of [77.1,91,94.14]){
  assert.equal(blocked(a,b),false)
  const p=position(a,b)
  assert.equal(schoolPlantingBlocked(p.x,p.z),false)
 }
 for(const b of [29.83,38.64,47.35,56.01]){
  const p=position(97.312,b)
  assert.ok(schoolPlantingBlocked(p.x,p.z))
 }
})
