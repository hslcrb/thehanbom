import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {tapdongFootprint,tapdongBlocked} from '../tapdong.js'
import {elevation} from '../city.js'
import {school} from '../places.js'
import {TextureLoader} from 'three'
import {streets} from '../streets.js'

test('the four rebuilt Tap-dong buildings retain their street collisions and campus grade',t=>{
 const data=JSON.parse(readFileSync('public/suwon.json')).filter(tapdongFootprint)
 assert.equal(data.length,4)
 assert.equal(tapdongFootprint([-4,-41,247]),false)
 const bytes=readFileSync('public/heights.bin')
 const fn=elevation(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2))
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const ground=streets()
 ground.index(data)
 for(const p of data){
  for(let i=1;i<p.length;i+=2){
   assert.equal(fn(p[i],p[i+1]),fn(school.x,school.z))
  }
 }
 const block=(a,b)=>{
  const c=Math.cos(school.angle),s=Math.sin(school.angle)
  return ground.blocked(school.x+a*c+b*s,school.z-a*s+b*c)
 }
 for(const point of [[-29,161],[-87,113],[-87,155],[27,139],[47,161]])assert.ok(block(...point))
 assert.equal(block(42,140),false,'post office forecourt')
 assert.equal(tapdongBlocked(-74.39,84.39),true)
 assert.equal(tapdongBlocked(-72.8,84.39),false)
})
