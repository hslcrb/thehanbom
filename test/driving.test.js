import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {roadNetwork,schoolCircuit,drivetrain} from '../drive-network.js'
import {streets} from '../streets.js'
import {spots,landmarkCollision,replaced} from '../places.js'
import {elevation} from '../city.js'
import {water,flattenLakes} from '../water.js'

const load=name=>JSON.parse(readFileSync('public/'+name+'.json'))
const paths=load('suwon'),meta=load('driveways')
const net=roadNetwork(paths,meta,landmarkCollision)

test('a car fits on all four tyres around the campus course without crossing buildings or lakes',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.mock.method(T.TextureLoader.prototype,'load',()=>({}))
 const roads=streets()
 roads.index(paths.filter(p=>!replaced(p)))
 const dem=readFileSync('public/heights.bin')
 const height=elevation(flattenLakes(new Int16Array(dem.buffer,dem.byteOffset,dem.length/2)))
 const lakes=water(new T.Scene(),height)
 const real=roadNetwork(paths,meta,(x,z)=>landmarkCollision(x,z)||lakes.contains(x,z)||roads.blocked(x,z))
 const loop=schoolCircuit(real)
 assert.ok(loop.length>665&&loop.length<710)
 for(let i=0;i<loop.length;i+=.1){
  const {x,z,yaw}=loop.pose(i)
  assert.ok(real.fits(x,z,yaw),'road departure at '+i+'m, '+x+','+z)
 }
 const car=drivetrain(real)
 car.tour()
 for(let i=0;i<1300;i++)car.advance(.1,0,0,false)
 assert.equal(car.car.lap,1)
 assert.equal(car.car.auto,true)
 car.advance(.05,0,1,false)
 assert.equal(car.car.auto,false)
})
test('street metadata, one-way starts and road access from every named viewpoint',()=>{
 for(const [i,dir,name] of meta){
  assert.ok(paths[i][0]<=-6&&[-1,0,1].includes(dir)&&typeof name==='string')
 }
 for(const [name,slug,[x,z,alt,yaw]] of spots){
  const pose=net.spawn(x,z,yaw)
  // The two peaks overlook protected forest. Keep the original 300 m
  // limit in town. Do not let the car spawn on a mountain footpath.
  const roadDistance=Math.hypot(pose.x-x,pose.z-z)
  if(slug==='sirubong'||slug==='chilbo'){
   assert.ok(roadDistance>300)
   const [a,b]=slug==='chilbo'?[-3078,489]:[6421,-8244]
   assert.ok(Math.hypot(pose.x-a,pose.z-b)<2,name)
  }else assert.ok(roadDistance<(alt>9000?800:300),name)
  assert.ok(net.fits(pose.x,pose.z,pose.yaw))
 }
 const directed=roadNetwork([[-6,0,0,100,0],[-6,100,100,0,100]],[[0,1,''],[1,-1,'']],()=>false)
 for(const z of [0,100])assert.equal(directed.spawn(50,z,1).yaw,-Math.PI/2)
})
test('car accelerates east, brakes, reverses, steers right and cannot drive through an obstacle',()=>{
 const car=drivetrain(net)
 const start=car.start
 car.reset(start)
 for(let i=0;i<40;i++)car.advance(.05,1,0,false)
 assert.ok(car.car.speed>6&&car.car.x>start.x+5&&car.car.z<start.z)
 const spin=car.car.roll
 assert.ok(spin<0)
 for(let i=0;i<24;i++)car.advance(.05,0,0,true)
 assert.equal(car.car.speed,0)
 car.advance(.1,-1,0,false)
 assert.ok(car.car.speed<0)
 car.reset(start)
 for(let i=0;i<40;i++)car.advance(.05,1,1,false)
 assert.ok(car.car.yaw<start.yaw)
 assert.ok(car.car.stopped)
 const barrier=drivetrain({...net,fits:(x,z,yaw)=>x<start.x+10&&net.fits(x,z,yaw)})
 barrier.reset(start)
 for(let i=0;i<8;i++)barrier.advance(.5,1,0,false)
 assert.ok(barrier.car.x<start.x+10 && barrier.car.x>start.x+9)
 assert.equal(barrier.car.speed,0)
})
