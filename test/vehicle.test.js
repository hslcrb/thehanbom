import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {dimensions} from '../drive-network.js'
import {placeVehicle} from '../motoring.js'

const bytes=readFileSync(new URL('../public/vehicle.glb',import.meta.url))
// Use the actual scene graph and materials. Only browser image decoding is stubbed.
const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const close=(value,target,tolerance=.001)=>assert.ok(Math.abs(value-target)<tolerance,
 value+' differs from '+target+' by at least '+tolerance)

test('the sedan fits the driving envelope and has emissive lights on the correct ends',()=>{
 const bounds=new Box3().setFromObject(scene,true)
 const size=bounds.getSize(new Vector3())
 close(bounds.min.y,0)
 close(size.z,dimensions.length,.08) // number plates protrude
 close(size.x,dimensions.width,.26) // includes both wing mirrors
 close(size.y,1.5,.12)
 const lamps=new Set()
 scene.traverse(o=>{
  if(!o.isMesh)return
  const {name,emissive}=o.material
  if(!['Headlamp','TailLamp','BrakeLamp'].includes(name))return
  assert.ok(emissive.r>0,name+' is dark')
  const z=new Box3().setFromObject(o,true).getCenter(new Vector3()).z
  assert.ok(name==='Headlamp'?z<0:z>0,name+' is at the wrong end')
  lamps.add(name)
 })
 assert.equal(lamps.size,3)
})

test('terrain samples match the exported tyre pivots during a steering manoeuvre',()=>{
 const model=scene.clone()
 const car={x:23,z:-9,yaw:.82,roll:-1.2,steer:.38}
 const wheels=['FL','FR','RL','RR'].map(key=>{
  const wheel=model.getObjectByName('wheel_'+key)
  assert.ok(wheel,'missing wheel_'+key)
  const box=new Box3().setFromObject(wheel,true)
  close(box.min.y,0)
  close(box.max.y,2*dimensions.tyre)
  close(box.max.z-box.min.z,2*dimensions.tyre)
  close(wheel.position.x,key[1]==='L'?-.77:.77)
  close(wheel.position.y,dimensions.tyre)
  close(wheel.position.z,key[0]==='F'?-1.335:1.325)
  return wheel
 })
 close(wheels[2].position.z-wheels[0].position.z,dimensions.wheelbase)
 const samples=[]
 placeVehicle(model,car,(x,z)=>{samples.push({x,z});return 12})
 for(const [i,wheel] of wheels.entries()){
  const p=wheel.getWorldPosition(new Vector3())
  assert.ok(samples.some(({x,z})=>Math.hypot(x-p.x,z-p.z)<.001),wheel.name+' off sample')
  close(p.y-12,dimensions.tyre,.04)
  assert.equal(wheel.rotation.order,'YXZ')
  close(wheel.rotation.x,car.roll)
  close(wheel.rotation.y,i<2?car.steer:0)
 }
})

test('the chassis pitches and banks with the road under the tyres',()=>{
 const model=scene.clone()
 const road=(x,z)=>.07*x-.11*z+5
 placeVehicle(model,{x:0,z:0,yaw:0,steer:0,roll:0},road)
 const up=new Vector3(0,1,0).applyQuaternion(model.quaternion)
 close(up.angleTo(new Vector3(-.07,1,.11)),0)
})
