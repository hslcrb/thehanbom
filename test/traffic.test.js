import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene} from 'three'
import {readFileSync} from 'node:fs'
import {traffic,overlaps,signalGap} from '../traffic.js'
import {trafficNetwork} from '../traffic-network.js'
import {buildLine,busTrip} from '../bus-line.js'

const load=name=>JSON.parse(readFileSync(new URL('../public/'+name+'.json',import.meta.url)))
const paths=load('suwon'),meta=load('driveways'),lanes=load('lanes')

test('right-hand lanes follow forward, reverse and two-way OSM roads',()=>{
 const roads=[[-11,-300,0,300,0],[-11,-300,90,300,90],[-6,-300,180,300,180]]
 const routes=trafficNetwork(roads,[[0,1,'',1],[1,-1,'',2],[2,0,'',3]])(0,0)
 const poses=routes.map(r=>r.pose(300))
 assert.equal(poses.length,4)
 assert.ok(poses.some(c=>c.part.id===1&&c.dx===1))
 assert.ok(poses.some(c=>c.part.id===2&&c.dx===-1))
 assert.ok(poses.some(c=>c.dx===1&&c.z===181.5))
 assert.ok(poses.some(c=>c.dx===-1&&c.z===178.5))
})

test('a walker in the lane stops traffic, and a clear lane lets it resume',()=>{
 const scene=new Scene(),cars=traffic(scene,()=>0,true)
 cars.index([[-11,-450,0,450,0]],[[0,1,'',1]])
 const p={x:0,y:1.73,z:0}
 cars.update(p,.1,.1,false,true)
 const approaching=cars.vehicles.filter(c=>c.x<0).sort((a,b)=>b.x-a.x)[0]
 assert.ok(approaching)
 for(let i=1;i<=420;i++){
  cars.update(p,.1,.1*i,false,true)
  assert.ok(!cars.blocks(p.x,p.z))
 }
 assert.equal(approaching.speed,0)
 assert.ok(approaching.x< -3&&approaching.x> -6)
 assert.ok(cars.blocks(approaching.x,approaching.z))
 for(let i=1;i<=45;i++)cars.update({...p,z:4},.1,42+i*.1,false,true)
 assert.ok(approaching.x>0)
})

test('signal stop lines share the simulated 42 second phase and amber interval',()=>{
 const c={s:21,speed:7,route:{signals:[{s:43,shift:0}]}}
 assert.equal(signalGap(c,8),Infinity)
 assert.equal(signalGap(c,17),22)
 assert.equal(signalGap(c,27),22)
 c.s=40
 assert.equal(signalGap(c,17),Infinity)
 c.route.signals[0].shift=21
 assert.equal(signalGap(c,27),Infinity)
 const routes=trafficNetwork(paths,meta,lanes)(2665,-623)
 assert.ok(routes.some(route=>route.signals.length))
})

test('Hanbom roadside traffic stays on mapped lanes, clear of the walker and line 88',()=>{
 const scene=new Scene(),cars=traffic(scene,()=>0,true)
 const eye={x:-47,z:128,y:1.73}
 const trip=busTrip(buildLine(paths,meta),1)
 trip.advance(13,13)
 cars.index(paths,meta,lanes)
 const roads=new Map(meta.map(([i,d,,id])=>[id,[paths[i],d]]))
 const seen=new Set(),gate=new Set()
 for(let i=1;i<=1150;i++){
  const t=i*.1,bus=trip.advance(.1,t)
  const footprint={...bus,dx:-Math.sin(bus.yaw),dz:-Math.cos(bus.yaw)}
  cars.update(eye,.1,t,false,true,bus)
  assert.ok(cars.vehicles.length<=17&&!cars.blocks(eye.x,eye.z))
  for(const c of cars.vehicles){
   const r=Math.hypot(c.x-eye.x,c.z-eye.z)
   if(!seen.has(c))assert.ok(r>(i===1?41:156))
   seen.add(c)
   assert.ok(!overlaps(c,footprint,true))
   for(const other of cars.vehicles)if(c!==other)assert.ok(!overlaps(c,other))
   const [way,dir]=roads.get(c.part.id)
   assert.ok(!dir||dir===c.part.d)
   let best=Infinity
   for(let j=1;j<way.length-2;j+=2){
    const dx=way[j+2]-way[j],dz=way[j+3]-way[j+1]
    if(!dx&&!dz)continue
    const x=c.x-way[j],z=c.z-way[j+1]
    const u=Math.max(0,Math.min(1,(dx*x+dz*z)/(dx*dx+dz*dz)))
    best=Math.min(best,Math.hypot(x-u*dx,z-u*dz))
   }
   assert.ok(best<=-way[0]/2+.01)
   if(c.part.id===472077882&&c.x<57&&c.x>-174){
    assert.ok(c.dx<0)
    gate.add(c)
   }
  }
 }
 assert.ok(gate.size>=3&&cars.vehicles.some(c=>c.speed>2))
 assert.equal(scene.children.length,1)
 const mesh=scene.children[0]
 assert.ok(mesh.isInstancedMesh&&mesh.count===cars.vehicles.length)
 cars.update(eye,.1,116,false,false,null,true)
 assert.equal(mesh.count,0)
 cars.update({...eye,y:360},.1,117,false,false)
 assert.equal(mesh.count,0)
})
