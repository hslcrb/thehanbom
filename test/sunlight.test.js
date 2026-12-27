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
