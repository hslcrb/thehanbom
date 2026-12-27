import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {elevation} from '../city.js'
import {streets} from '../streets.js'
import {TextureLoader} from 'three'

test('terrain is metric, continuous at campus and bounded at edges',()=>{
 const bytes=readFileSync('public/heights.bin')
 assert.equal(bytes.length,513*513*2)
 const h=elevation(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2))
 assert.equal(h(-110,110),h(-55,68))
 assert.ok(h(-55,68)>0&&h(-55,68)<150)
 for(const x of [-5120,15360])for(const z of [-10240,10240])assert.ok(Number.isFinite(h(x,z)))
})
test('Blender export includes sign and embedded texture maps',()=>{
 const b=readFileSync('public/campus.glb')
 assert.equal(b.toString('ascii',0,4),'glTF')
 assert.equal(b.readUInt32LE(8),b.length)
 const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
 assert.ok(gltf.nodes.some(n=>n.name==='Sign'))
 assert.ok(gltf.images.length>=4&&gltf.images.every(i=>i.bufferView!==undefined))
})
test('building collisions work across grid boundaries and exclude pitch',t=>{
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 const s=streets()
 s.index([[7,120,-10,140,-10,140,12,120,12,120,-10],[-11,100,0,160,0]])
 assert.equal(s.blocked(130,0),true)
 assert.equal(s.blocked(125,-1),true)
 assert.equal(s.blocked(145,0),false)
 const data=JSON.parse(readFileSync('public/suwon.json'))
 s.index(data)
 assert.equal(s.blocked(-48,105),false)
 assert.equal(data.filter(p=>p[0]>0).length,55910)
})
