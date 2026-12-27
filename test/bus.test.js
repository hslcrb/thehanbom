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
 walls.index(data.filter(p=>!replaced(p)&&!stationFootprint(p)&&!cityHallFootprint(p)).concat(load('infill')))
 for(let i=line.stops[0].s;i<line.stops.at(-1).s;i+=.5){
  const {x,z,yaw}=line.pose(i),c=Math.cos(yaw),s=Math.sin(yaw)
  for(const a of [-1.24,0,1.24])for(const d of [-5.4,-2.7,0,2.7,5.4]){
   const X=x+a*c+d*s,Z=z-a*s+d*c
   if(Math.abs(d)<3&&!net.at(X,Z))assert.fail('off road at '+i)
   if(landmarkCollision(X,Z)||walls.blocked(X,Z)||stationBlocked(X,Z))assert.fail('obstacle at '+i)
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
