import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,Group,PerspectiveCamera,Texture,TextureLoader,Raycaster,Vector3} from 'three'
import {streetside,overpassDriver,streetsideLift,streetsideBlocked,streetsideWalkBlocked,
 streetsideView,streetsideClear,deckLane} from '../streetside.js'
import {motoring} from '../motoring.js'
import {buildLine} from '../bus-line.js'
import {trafficNetwork} from '../traffic-network.js'
import {overlaps} from '../traffic.js'
import {roadNetwork} from '../drive-network.js'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'

const file=name=>readFileSync(new URL('../public/'+name,import.meta.url))
const paths=JSON.parse(file('suwon.json')),meta=JSON.parse(file('driveways.json'))
const bytes=file('heights.bin')
const height=elevation(flattenLakes(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)))
const coords=(s,t)=>[s-.3091*t,.325*s-62.5+.951*t]

test('line 88 follows Seobu-ro under the deck with free clearance for body and mirrors',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const root=streetside(new Scene(),height)
 root.updateMatrixWorld()
 const line=buildLine(paths,meta),level=overpassDriver(height)
 const ray=new Raycaster(new Vector3(),new Vector3(0,1,0))
 let points=0
 for(let s=0;s<line.length;s+=1){
  const {x,z,yaw}=line.pose(s)
  if(Math.abs(x-306)>16||Math.abs(z-35)>24)continue
  level.track({x,z,yaw})
  for(const t of [-1.53,0,1.53]){
   const a=x+t*Math.cos(yaw),b=z-t*Math.sin(yaw)
   assert.ok(!streetsideBlocked(a,b)&&!streetsideWalkBlocked(a,b))
   assert.equal(level.surface(a,b),height(a,b))
   if(Math.abs(b-.325*a+62.5)>7.6)continue
   ray.ray.origin.set(a,height(a,b),b)
   const hits=ray.intersectObject(root)
   assert.ok(hits.length&&hits[0].distance>5.1)
   points++
  }
 }
 assert.ok(points>40)
 const [x,z]=streetsideView
 assert.ok(!streetsideClear(x,z))
})

test('the four through lanes climb and descend with the deck, leaving the frontage roads on the ground',()=>{
 const level=overpassDriver(height)
 const roads=roadNetwork(paths,meta,(x,z)=>streetsideBlocked(x,z)||level.blocked(x,z))
 for(const lane of [-5.8,-2.35,2.35,5.8]){
  const yaw=Math.atan2(-Math.sign(lane),-.325*Math.sign(lane))
  let previous
  level.reset()
  for(let step=0;step<=506;step++){
   const s=lane>0?55+step:561-step
   const [x,z]=coords(s,lane)
   level.track({x,z,yaw})
   const lift=level.surface(x,z)-height(x,z)
   assert.ok(roads.fits(x,z,yaw),'car clearance '+s+' '+lane)
   assert.ok(lift>=0)
   if(s<=62||s>=554)assert.ok(lift<.001)
   if(s>240&&s<369)assert.ok(lift>6)
   if(s>66&&s<548&&(s<236||s>372))assert.ok(streetsideWalkBlocked(x,z))
   if(previous!==undefined)assert.ok(Math.abs(height(x,z)+lift-previous)<.15)
   previous=height(x,z)+lift
   assert.equal(streetsideLift(x,z,478557066,height),0)
  }
 }
})

test('ambient through lanes clear barriers and crossing vehicles at different heights do not collide',()=>{
 const routes=trafficNetwork(paths,meta,JSON.parse(file('lanes.json')))(300,35)
 let count=0
 for(const r of routes)for(let s=0;s<r.length;s++){
  const p=deckLane(r.pose(s))
  const {x,z,dx,dz,part}=p
  if(!streetsideLift(x,z,part.id,height))continue
  for(const a of [-2.15,2.15])for(const b of [-.89,.89]){
   assert.ok(!streetsideBlocked(x+a*dx-b*dz,z+a*dz+b*dx),'deck car '+x+' '+z)
  }
  if(x>299&&x<313){
   assert.equal(overlaps(p,{x,z,dx:0,dz:-1},true),false)
   assert.equal(overlaps(p,{...p}),true)
  }
  count++
 }
 assert.ok(count>900)
 const upper={x:240,z:17,dx:1,dz:0,part:{id:1015364882}}
 assert.equal(overlaps(upper,{...upper,x:237,part:{id:1015364881}}),true)
})

test('a turn or reverse over the crossing retains the entry level until departure or reset',()=>{
 const level=overpassDriver(height)
 const [x,z]=coords(304,4)
 const yaw=Math.atan2(-1,-.325)
 level.reset({x,z,yaw})
 assert.ok(level.upper)
 const upper=level.surface(x,z)
 for(let i=0;i<=36;i++){
  level.track({x,z,yaw:yaw+i*Math.PI/18})
  assert.ok(level.upper)
  assert.equal(level.surface(x,z),upper)
  assert.equal(level.ceiling(x,z),Infinity)
 }
 for(const t of [-8.1,0,8.1])assert.ok(level.blocked(...coords(304,t)))
 level.reset({x,z,yaw:0})
 assert.ok(!level.upper)
 for(let i=0;i<=36;i++){
  level.track({x,z,yaw:i*Math.PI/18})
  assert.equal(level.surface(x,z),height(x,z))
  assert.ok(level.ceiling(x,z)<upper-1.9)
 }
 for(const t of [-8.1,0,8.1])assert.ok(!level.blocked(...coords(304,t)))
 assert.ok(level.blocked(...coords(237,4)))
})

test('manual driving and reset keep all four wheels on the right deck through camera changes',async t=>{
 const el={classList:{remove(){},toggle(){}},setAttribute(){}}
 const stubs={document:{body:el,getElementById:()=>el},window:{addEventListener(){}},history:{replaceState(){}}}
 for(const [name,value] of Object.entries(stubs)){
  const previous=globalThis[name]
  globalThis[name]=value
  t.after(()=>{if(previous===undefined)delete globalThis[name];else globalThis[name]=previous})
 }
 const model=new Group()
 for(const name of ['FL','FR','RL','RR']){
  const wheel=new Group();wheel.name='wheel_'+name;model.add(wheel)
 }
 const game=motoring(new Scene(),{loadAsync:async()=>({scene:model})},height,streetsideBlocked,async()=>meta)
 const camera=new PerspectiveCamera()
 game.index(paths)
 await game.start(...coords(160,4),-1.89,false)
 const frame=()=>game.drive(0,0,0,false,camera,false)
 frame()
 const startHeight=model.position.y
 assert.ok(startHeight>height(game.car.x,game.car.z)+2)
 // Drive into the crossing, rotate there and back out on the original level.
 for(let n=0;n<300&&game.car.x<302;n++){
  game.drive(.1,1,0,false,camera,false)
  assert.ok(!game.car.stopped)
 }
 assert.ok(game.car.x>=302)
 const heading=game.car.yaw
 const top=model.position.y
 for(let i=0;i<=36;i++){
  game.car.yaw=i*Math.PI/18
  frame()
  assert.ok(Math.abs(model.position.y-top)<.001)
  assert.ok(Math.abs(model.rotation.x)<.001&&Math.abs(model.rotation.z)<.001)
 }
 game.car.yaw=heading
 game.car.speed=0
 for(let n=0;n<200&&game.car.x>220;n++){
  game.drive(.1,-1,0,false,camera,false)
  assert.ok(!game.car.stopped)
  assert.ok(top-model.position.y<.65)
 }
 assert.ok(game.car.x<=220)
 game.reset();frame()
 assert.equal(model.position.y,startHeight)
 await game.start(312,57,0,false)
 game.rotate(0,190)
 Object.assign(game.car,{x:309,z:38,yaw:-1.89})
 frame()
 assert.ok(model.position.y<top-6)
 assert.ok(camera.position.y<top-1.9)
})
