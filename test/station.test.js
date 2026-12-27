import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {TextureLoader} from 'three'
import {station,stationFootprint,stationWalkView,stationLift,stationHallView,stationBlocked} from '../station.js'
import {streets} from '../streets.js'
import {elevation} from '../city.js'

test('Suwon Station replaces three mapped buildings and connects the east plaza with the elevated hall',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const paths=JSON.parse(readFileSync('public/suwon.json'))
 assert.equal(paths.filter(stationFootprint).length,3)
 const roads=streets()
 roads.index(paths.filter(p=>!stationFootprint(p)))
 const bytes=readFileSync('public/heights.bin')
 const h=elevation(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2))
 const [x,z,,yaw]=stationWalkView
 let rise=0
 for(let i=0;i<=488;i++){
  const a=x-Math.sin(yaw)*i*.25,b=z-Math.cos(yaw)*i*.25
  assert.ok(!stationBlocked(a,b)&&!roads.blocked(a,b),'blocked at '+i*.25+' m')
  const top=stationLift(a,b)
  assert.ok(top>=rise&&top-rise<.065)
  if(top>0)assert.ok(Math.abs(h(a,b)-h(station.x,station.z))<.001)
  rise=top
 }
 assert.equal(rise,6.3)
 assert.equal(stationLift(...stationHallView),6.3)
 assert.equal(stationBlocked(...stationHallView),false)
})
