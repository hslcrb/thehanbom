import test from 'node:test'
import assert from 'node:assert/strict'
import {schoolClock,sunlight} from '../sunlight.js'

test('May 31 KST sun rises in the northeast and sets in the northwest of the Suwon grid',()=>{
 const morning=sunlight(360),noon=sunlight(750),late=sunlight(1150)
 assert.ok(morning.x>0&&morning.z<0&&Math.abs(morning.altitude-7.465)<.01)
 assert.ok(Math.abs(noon.x)<.003&&noon.z>0&&Math.abs(noon.altitude-74.648)<.01)
 assert.ok(late.x<0&&late.z<0&&Math.abs(late.altitude-5.597)<.01)
 for(let m=360;m<=1170;m++){
  const {x,y,z,bearing}=sunlight(m)
  assert.ok(y>0&&Math.abs(Math.hypot(x,y,z)-1)<1e-10)
  if(m>360)assert.ok(bearing>sunlight(m-1).bearing)
 }
})

test('the physical hands on the imported dial follow the sun control in local time',()=>{
 const hands={HourHand:{rotation:{}},MinuteHand:{rotation:{}}}
 const set=schoolClock({getObjectByName:name=>hands[name]})
 set(12*60)
 assert.equal(Math.abs(hands.HourHand.rotation.z),0)
 assert.equal(Math.abs(hands.MinuteHand.rotation.z),0)
 set(14*60+30)
 assert.ok(Math.abs(hands.HourHand.rotation.z+Math.PI*5/12)<1e-6)
 assert.ok(Math.abs(hands.MinuteHand.rotation.z+Math.PI)<1e-6)
 set(19*60+15)
 assert.ok(Math.abs(hands.MinuteHand.rotation.z+Math.PI/2)<1e-6)
})

import {twilight,startMinute} from '../sunlight.js'

test('the solar centre sinks below the horizon between 19:40 and 19:45 KST',()=>{
 assert.ok(sunlight(1180).altitude>0&&sunlight(1185).altitude<0)
 assert.ok(Math.abs(sunlight(1260).altitude+12.90853)<.0001)
 let prev=twilight(sunlight(1150).altitude)
 for(let t=1151;t<=1260;t++){
  const next=twilight(sunlight(t).altitude)
  for(const key of ['night','blue','dark'])assert.ok(next[key]>=prev[key]&&next[key]<=1)
  assert.ok(next.direct<=prev.direct&&next.direct>=0)
  prev=next
 }
 assert.deepEqual(prev,{night:1,blue:1,dark:1,direct:0})
 assert.equal(twilight(sunlight(1190).altitude).direct,0)
 assert.equal(twilight(sunlight(1170).altitude).night,0)
})
test('shareable times are Suwon clock readings on the five-minute slider',()=>{
 for(const [v,t] of [['06:00',360],['19:10',1150],['20:30',1230],['21:00',1260]])assert.equal(startMinute(v),t)
 for(const v of ['05:55','18:60','20:58','21:05','6:00','today',null])assert.equal(startMinute(v),870)
})

import {moonlight} from '../sunlight.js'

test('nearly full Moon rises in the southeast with a real half-degree diameter',()=>{
 assert.ok(moonlight(1200).y<0&&moonlight(1205).y>0)
 const {x,y,z,radius}=moonlight(1260)
 assert.ok(x>0&&z>0&&Math.abs(Math.asin(y)*180/Math.PI-7.75)<.01)
 assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-6)
 assert.ok(radius>.004&&radius<.0046)
})

test('February uses the shorter day and both visible intervals of the moon at Hanbom',()=>{
 const winter=true
 assert.ok(sunlight(440,winter).altitude<0&&sunlight(460,winter).altitude>0)
 assert.ok(Math.abs(sunlight(770,winter).altitude-36.70879)<.0001)
 assert.ok(sunlight(1075,winter).altitude>0&&sunlight(1080,winter).altitude<0)
 assert.ok(moonlight(360,winter).y>0&&moonlight(450,winter).y<0)
 assert.ok(moonlight(1040,winter).y<0&&moonlight(1045,winter).y>0)
 for(let m=360;m<=1260;m+=5){
  const {x,y,z,radius}=moonlight(m,winter)
  assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-8&&radius>.004&&radius<.005)
  assert.ok(sunlight(m,winter).altitude<sunlight(m).altitude)
 }
})
