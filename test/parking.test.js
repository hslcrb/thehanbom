import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Matrix4,Vector3} from 'three'
import {parking} from '../parking.js'
import {parked,gateParking,school,landmarkCollision} from '../places.js'
import {paints} from '../traffic-car.js'

const bays=[...parked,...gateParking]
function setup(low){
 const group=new Group()
 group.position.set(school.x,17,school.z)
 group.rotation.y=school.angle
 const update=parking(group,low)
 const near=group.getObjectByName('Parked saloons')
 const far=group.getObjectByName('Suwon traffic')
 const world=(a,b,h=1.7)=>group.localToWorld(new Vector3(a,h,b))
 const view=(...args)=>update(world(...args))
 return {group,near,far,view,world}
}
const close=(x,y)=>assert.ok(Math.abs(x-y)<.0001,`${x} differs from ${y}`)

test('near parked cars stay within the original parking envelopes',()=>{
 const {near}=setup(false)
 const {min,max}=near.geometry.boundingBox
 close(min.y,0)
 assert.ok(max.y>1.40&&max.y<1.58)
 assert.ok(min.x>=-1.14&&max.x<=1.14&&max.x>1)
 assert.ok(min.z>=-2.4&&max.z<=2.4&&max.z>2.19)
 assert.ok(near.geometry.index.count/3<8000)
 for(const key of ['position','normal','color','surface']){
  const attrib=near.geometry.attributes[key]
  assert.equal(attrib.count,near.geometry.attributes.position.count)
  assert.ok(attrib.array.every(Number.isFinite))
 }
})

for(const low of [false,true])test('parked vehicles switch batches once per bay, preserving location, bearing and paint, low='+low,()=>{
 const {near,far,world,view}=setup(low)
 const matrix=new Matrix4()
 const nearBays=new Set()
 for(const {a,b} of bays){
  view(a,b)
  assert.ok(near.visible&&near.count>0)
  assert.ok(near.count<=(low?5:9))
  const seen=new Set()
  for(const mesh of [near,far]){
   const colors=mesh.geometry.getAttribute('paint')
   for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,matrix)
    const p=new Vector3().setFromMatrixPosition(matrix)
    const bay=bays.find(m=>Math.hypot(m.a-p.x,m.b-p.z)<.001)
    assert.ok(bay&&!seen.has(bay))
    seen.add(bay)
    if(mesh===near)nearBays.add(bay)
    const w=world(p.x,p.z)
    assert.ok(landmarkCollision(w.x,w.z))
    close(p.y,.083)
    const nose=new Vector3(0,0,-1).transformDirection(matrix)
    close(nose.x,bay.dx);close(nose.z,bay.dz)
    const c=paints[bay.tint]
    close(colors.getX(i),c.r);close(colors.getY(i),c.g);close(colors.getZ(i),c.b)
   }
  }
  assert.equal(seen.size,bays.length)
 }
 assert.equal(nearBays.size,bays.length)
 const version=near.instanceMatrix.version
 view(bays.at(-1).a+.14,bays.at(-1).b)
 assert.equal(near.instanceMatrix.version,version)
 view(46,50,150)
 assert.equal(near.visible,false)
 assert.equal(far.count,bays.length)
 view(66,61)
 assert.ok(near.visible&&near.count>0)
})
