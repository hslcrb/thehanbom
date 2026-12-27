import test from 'node:test'
import assert from 'node:assert/strict'
import {sunlight} from '../sunlight.js'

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
