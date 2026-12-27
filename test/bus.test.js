import {gwonseonBlocked,gwonseonFootprint} from '../gwonseon.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {TextureLoader} from 'three'
import {buildLine,busTrip} from '../bus-line.js'
import {roadNetwork} from '../drive-network.js'
import {streets} from '../streets.js'
import {landmarkCollision,replaced} from '../places.js'
import {stationBlocked,stationFootprint} from '../station.js'
import {cityHallFootprint} from '../cityhall.js'

const load=name=>JSON.parse(readFileSync('public/'+name+'.json'))
const data=load('suwon'),meta=load('driveways')
const line=buildLine(data,meta)

test('GBIS 88 runs in station order and its door faces each platform',()=>{
 assert.deepEqual(line.stops.map(s=>s.id),['02949','02072','02084','02831','02097','02301','02104','02114','02125','02126','02133','02275','02148','02279','03015','03196'])
 const school=line.stops[2]
 assert.ok(Math.hypot(school.shiftX,school.shiftZ)>1)
 assert.equal(Math.hypot(line.stops[1].shiftX,line.stops[1].shiftZ),0)
 const length=line.stops.at(-1).s-line.stops[0].s
 assert.ok(length>6600&&length<6700)
 for(const {id,s,x,z} of line.stops){
  const p=line.pose(s)
  const dx=x-p.x,dz=z-p.z
  assert.ok(Math.cos(p.yaw)*dx-Math.sin(p.yaw)*dz>1.15,id+' should be on the right')
  assert.ok(Math.abs(Math.sin(p.yaw)*dx+Math.cos(p.yaw)*dz+4.32)<.65,id)
 }
})
test('the bus stays on a carriageway at each axle and clears existing building collision zones',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.after(()=>{delete globalThis.document})
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const net=roadNetwork(data,meta,()=>false),walls=streets()
 walls.index(data.filter(p=>!replaced(p)&&!stationFootprint(p)&&!cityHallFootprint(p)&&!gwonseonFootprint(p)).concat(load('infill')))
 for(let i=line.stops[0].s;i<line.stops.at(-1).s;i+=.5){
  const {x,z,yaw}=line.pose(i),c=Math.cos(yaw),s=Math.sin(yaw)
  for(const a of [-1.24,0,1.24])for(const d of [-5.4,-2.7,0,2.7,5.4]){
   const X=x+a*c+d*s,Z=z-a*s+d*c
   if(Math.abs(d)<3&&!net.at(X,Z))assert.fail('off road at '+i)
   if(landmarkCollision(X,Z)||walls.blocked(X,Z)||stationBlocked(X,Z)||gwonseonBlocked(X,Z))assert.fail('obstacle at '+i)
  }
 }
})
test('doors interlock, every platform is served, signals release and the final stop holds',()=>{
 const trip=busTrip(line,0),visits=new Set()
 let waiting=0
 assert.ok(trip.lights.length>=3)
 for(let j=1;j<=12000;j++){
  const p=trip.advance(.1,j*.1)
  assert.ok(Number.isFinite(p.x+p.z+p.steer+p.roll))
  assert.ok(p.speed>=0&&p.speed<=12.8)
  if(p.light)waiting++
  if(p.doors>0){
   assert.equal(p.speed,0)
   if(p.doors===1)visits.add(p.index)
  }
 }
 assert.ok(waiting>0)
 assert.equal(visits.size,16)
 assert.equal(trip.bus.state,'end')
 trip.stop(2)
 assert.equal(trip.bus.s,line.stops[2].s)
})

import {alight,placeBus,inBusPath} from '../bus.js'
import {Texture} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

test('a passenger never spawns in a signpost, inside the bus or inside a building',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.after(()=>{delete globalThis.document})
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const walls=streets()
 walls.index(data.filter(p=>!replaced(p)&&!stationFootprint(p)&&!cityHallFootprint(p)&&!gwonseonFootprint(p)).concat(load('infill')))
 const obstacle=(x,z)=>landmarkCollision(x,z)||walls.blocked(x,z)||stationBlocked(x,z)||gwonseonBlocked(x,z)
 for(const stop of line.stops){
  const bus=line.pose(stop.s)
  const {pos:[x,z],yaw}=alight(stop,bus,obstacle)
  assert.ok(Number.isFinite(yaw)&&!obstacle(x,z),stop.id)
  assert.ok(Math.hypot(x-stop.x,z-stop.z)>1.1,stop.id)
  assert.ok((x-bus.x)*Math.cos(bus.yaw)-(z-bus.z)*Math.sin(bus.yaw)>1.95,stop.id)
 }
})

test('exported bus wheels, doors, slope and stop lights use the actual scene graph',async()=>{
 const bytes=readFileSync('public/bus88.glb')
 const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 const parts=name=>scene.getObjectByName(name)
 const lamps=new Set()
 scene.traverse(o=>{if(o.material?.emissive)lamps.add(o.material.name)})
 for(const n of ['brake','beam'])assert.ok(lamps.has(n))
 const pose={x:0,z:0,yaw:0,roll:.63,steer:.14,doors:0}
 const height=(x,z)=>10+.02*x-.04*z
 placeBus(scene,pose,height)
 for(const id of ['FL','FR','RL','RR']){
  const wheel=parts('tyre_'+id)
  assert.equal(wheel.rotation.x,pose.roll)
  assert.equal(wheel.rotation.y,id[0]==='F'?pose.steer:0)
 }
 assert.ok(Math.abs(scene.rotation.x-Math.atan(.04))<.0001)
 assert.ok(Math.abs(scene.rotation.z-Math.atan(.02))<.0001)
 const gap=name=>parts(name+'A').position.z-parts(name+'B').position.z
 for(const door of ['front','rear'])assert.ok(gap(door)<.68)
 placeBus(scene,{...pose,doors:1},height)
 for(const door of ['front','rear'])assert.ok(gap(door)>1.7)
})

test('pedestrians on the sidewalk can walk while the bus yields to someone in the lane',()=>{
 for(const stop of line.stops){
  const bus=line.pose(stop.s),c=Math.cos(bus.yaw),s=Math.sin(bus.yaw)
  assert.ok(!inBusPath(bus,stop.x,stop.z,8))
  assert.ok(inBusPath(bus,bus.x,bus.z))
  assert.ok(!inBusPath(bus,bus.x+8*s,bus.z+8*c,8))
  const front=[bus.x-8*s,bus.z-8*c]
  assert.ok(!inBusPath(bus,...front))
  assert.ok(inBusPath(bus,...front,8))
 }
})

test('alighting at AK Plaza faces an unobstructed walk to the station forecourt',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.after(()=>{delete globalThis.document})
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const walls=streets()
 walls.index(data.filter(p=>!stationFootprint(p)).concat(load('infill')))
 const stop=line.stops.at(-1)
 const {pos:[x,z],yaw}=alight(stop,line.pose(stop.s),stationBlocked)
 for(let d=0;d<=171;d+=.25){
  const a=x-d*Math.sin(yaw),b=z-d*Math.cos(yaw)
  assert.ok(!stationBlocked(a,b)&&!walls.blocked(a,b))
 }
 assert.ok(Math.hypot(x-171*Math.sin(yaw)-2725.46,z-171*Math.cos(yaw)+692.75)<1)
})
