import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {TextureLoader} from 'three'
import {cityHall,cityHallFootprint,cityHallWalkView,cityHallBlocked,cityHallLocal,cityHallClear} from '../cityhall.js'
import {streets} from '../streets.js'

test('Only city hall occupies the untagged outlines at the main building and annex',()=>{
 const map=JSON.parse(readFileSync('public/suwon.json'))
 assert.equal(map.filter(cityHallFootprint).length,0)
 assert.equal(cityHallFootprint([4,5160,-426]),true)
 assert.equal(cityHallFootprint([-4,5160,-426]),false)
 assert.equal(cityHallClear(cityHall.x,cityHall.z),true)
 assert.equal(cityHallBlocked(cityHall.x,cityHall.z),true)
 assert.equal(cityHallClear(5270,-293),false) // Homeplus across Hyowon-ro 249
 assert.equal(cityHallBlocked(5270,-293),false)
 assert.equal(cityHallBlocked(5216,-434),true)
 assert.equal(cityHallBlocked(5207,-258),false)
})

test('The south approach stays open all the way through the portico to the doors',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const roads=streets()
 roads.index(JSON.parse(readFileSync('public/suwon.json')).filter(p=>!cityHallFootprint(p)))
 const [x,z,,yaw]=cityHallWalkView
 const front=d=>[x-Math.sin(yaw)*d,z-Math.cos(yaw)*d]
 for(let d=0;d<=49;d+=.125){
  const a=front(d)
  assert.ok(!cityHallBlocked(...a)&&!roads.blocked(...a),'blocked at '+d+' m')
  assert.ok(cityHallClear(...a))
 }
 assert.ok(Math.abs(cityHallLocal(...front(49))[1]-21.6)<.12)
 assert.ok(cityHallBlocked(...front(50)))
})

test('The self-contained City Hall GLB embeds textures within the asset budget',()=>{
 const data=readFileSync('public/cityhall.glb')
 assert.equal(data.readUInt32LE(8),data.length)
 const gltf=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)))
 assert.ok(data.length<10*1024*1024)
 assert.ok(gltf.images.length>=8)
 assert.ok(gltf.images.every(image=>image.bufferView!=null))
})
