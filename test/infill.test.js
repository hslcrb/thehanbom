import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,TextureLoader,Texture,ShapeUtils,Vector2} from 'three'
import {city} from '../city.js'
import {streets} from '../streets.js'
import {landmarkCollision,keepClear,spots} from '../places.js'
import {cityHallClear} from '../cityhall.js'
import {stationClear} from '../station.js'
const data=JSON.parse(readFileSync('public/infill.json'))

test('supplementary outlines are closed and preserve roof area after triangulation',()=>{
 assert.equal(data.length,9114)
 for(const [h,...p] of data){
  assert.ok([4,7,10,13].includes(h))
  assert.equal(p.length%2,0)
  assert.equal(p[0],p.at(-2))
  assert.equal(p[1],p.at(-1))
  const ring=[]
  for(let i=0;i<p.length-2;i+=2){
   const x=p[i],z=p[i+1]
   assert.ok(x> -5120&&x<15360&&Math.abs(z)<10240)
   assert.equal(landmarkCollision(x,z)||keepClear(x,z)||stationClear(x,z)||cityHallClear(x,z),false)
   ring.push(new Vector2(x,z))
  }
  const area=Math.abs(ShapeUtils.area(ring))
  assert.ok(area>=36&&area<=520)
  const tris=ShapeUtils.triangulateShape(ring,[])
  const covered=tris.reduce((a,t)=>a+Math.abs(ShapeUtils.area(t.map(i=>ring[i]))),0)
  assert.equal(covered,area)
 }
})

test('the supplemental layer blocks walking inside a building and keeps the ground spawns open',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.after(()=>{delete globalThis.document})
 const roads=streets()
 roads.index(data)
 for(const [title,,[x,z,h]] of spots)if(h<=2)assert.equal(roads.blocked(x,z),false,title)
 for(const [,x,z,x1,z1,x2,z2] of data.filter(row=>row.length===11).slice(0,30)){
  assert.ok(roads.blocked((x+x1+x2)/3,(z+z1+z2)/3))
 }
})

test('low-rise stair enclosures and parapets stay finite and are released when the tile recedes',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const scene=new Scene(),building=[7,150,100,172,100,172,120,150,120,150,100]
 const stream=city(scene,()=>17,[building],new Map([[building,1]]))
 stream({x:180,z:145},1500)
 const g=scene.children[0].geometry
 for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite))
 g.computeBoundingBox()
 assert.ok(g.boundingBox.max.y>24)
 assert.ok(g.boundingBox.max.x<=172&&g.boundingBox.min.x>=150)
 stream({x:1220,z:200},1500)
 assert.equal(scene.children.length,1)
 assert.ok(scene.children[0].geometry.attributes.position.count<g.attributes.position.count)
})
