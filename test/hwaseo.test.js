import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hwaseo,hwaseoFootprint,placeTowers} from '../hwaseo.js'
import {city} from '../city.js'
import {Scene,Texture,TextureLoader} from 'three'
const data=JSON.parse(readFileSync('public/suwon.json'))
const levels=readFileSync('public/storeys.bin')
const towers=data.filter(hwaseoFootprint)

test('the fourteen towers keep their individual mapped roof heights, floors and ground levels',()=>{
 const b=readFileSync('public/hwaseo.glb')
 const doc=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
 assert.equal(towers.length,14)
 const children=doc.nodes.map(node=>({userData:node.extras,position:{}}))
 const ground=(x,z)=>42+x*.01-z*.02
 placeTowers({children},ground)
 assert.deepEqual(new Set(doc.nodes.map(o=>o.extras.osmWay)),new Set(towers.map((_,i)=>878591987+i)))
 for(const path of towers){
  const [h,x,z]=path,i=data.indexOf(path)
  const child=children.find(o=>o.userData.x===x&&o.userData.z===z)
  assert.equal(child.userData.storeys,levels[i]&127)
  assert.equal(child.userData.height,h)
  assert.equal(child.position.y,ground(x,z)-ground(hwaseo.x,hwaseo.z))
 }
 const f=children.map(o=>o.userData.storeys)
 assert.deepEqual([Math.min(...f),Math.max(...f)],[20,46])
})
test('the distant skyline leaves no proxy towers inside their Blender models',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const scene=new Scene(),types=new Map(towers.map(p=>[p,0]))
 const stream=city(scene,()=>0,towers,types)
 stream(hwaseo,980,true)
 assert.ok(scene.children.length>0)
 stream(hwaseo,980,false)
 assert.equal(scene.children.length,0)
 stream(hwaseo,980,true)
 assert.ok(scene.children.length>0)
})
