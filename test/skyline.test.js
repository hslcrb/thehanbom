import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {city} from '../city.js'
import {skyline} from '../skyline.js'

function block(x,h){
 return [h,x,200,x+26,200,x+26,225,x,225,x,200]
}
function setup(t,enable,paths){
 t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
 const scene=new T.Scene()
 const tick=city(scene,()=>23,paths,new Map(paths.map(p=>[p,0])),new Map(),enable)
 return {scene,move:(x,on=true)=>tick({x,z:200},1000,on)}
}
const distant=scene=>scene.children.filter(m=>m.name==='수원 원경'&&m.visible)
const local=scene=>scene.children.filter(m=>m.name!=='수원 원경'&&m.visible)

test('old distance limit is retained by default',t=>{
 const {scene,move}=setup(t,undefined,[block(4150,58)])
 move(0)
 assert.equal(scene.children.length,0)
 move(850)
 assert.equal(local(scene).length,1)
})

test('a 400 m tile hands off inside a shared batch with no duplicates or holes',t=>{
 const {scene,move}=setup(t,true,[block(4150,40),block(4510,85),block(4550,39)])
 move(0)
 const [batch]=distant(scene)
 assert.equal(distant(scene).length,1)
 const g=batch.geometry
 assert.equal(g.drawRange.count,60)
 assert.equal(g.attributes.position.count,16)
 assert.equal(g.attributes.position.getY(1),63)
 assert.equal(g.attributes.position.getY(9),108)
 assert.ok(batch.material.flatShading&&!batch.castShadow)
 const version=g.index.version
 move(11)
 assert.equal(g.index.version,version)
 move(800)
 assert.equal(g.drawRange.count,30)
 assert.ok(g.index.array.slice(0,30).every(i=>i>=8&&i<16))
 assert.equal(local(scene).length,1)
 move(510) // A small backtrack leaves the nearer tile in its high-detail band.
 assert.equal(g.drawRange.count,30)
 move(1200)
 assert.equal(distant(scene).length,0)
 assert.equal(local(scene).length,2)
 move(0)
 assert.equal(g.drawRange.count,60)
 assert.equal(local(scene).length,0)
 move(-9000)
 assert.equal(distant(scene).length,0)
 move(0)
 assert.equal(distant(scene)[0],batch)
 move(0,false)
 assert.equal(distant(scene).length,0)
})

test('concave roofs retain the mapped outline and share the facade haze',t=>{
 const ring=[51,4210,103,4232,103,4232,114,4219,114,4219,126,4210,126,4210,103]
 const {scene,move}=setup(t,true,[ring])
 move(0)
 const [batch]=distant(scene)
 const g=batch.geometry,p=g.attributes.position
 assert.equal(g.drawRange.count,48)
 for(let i=0;i<6;i++){
  assert.equal(p.getX(2*i),ring[1+i*2])
  assert.equal(p.getZ(2*i),ring[2+i*2])
 }
 let area=0
 for(let k=36;k<48;k+=3){
  const [a,b,c]=g.index.array.slice(k,k+3)
  const points=[a,b,c].map(i=>new T.Vector3().fromBufferAttribute(p,i))
  area+=new T.Triangle(...points).getArea()
 }
 assert.equal(area,22*11+9*12)
 move(900)
 for(const material of [batch.material,local(scene)[0].material]){
  const s={...T.ShaderLib.lambert,uniforms:{}}
  material.onBeforeCompile(s)
  assert.match(s.fragmentShader,/towerFog/)
 }
})

test('the Suwon layer remains bounded and caches neighbourhoods',()=>{
 const rows=JSON.parse(readFileSync('public/suwon.json'))
 const groups=new Map()
 for(const p of rows){
  if(!(p[0]>=25))continue
  const x=Math.floor(p[1]/400)*400+200,z=Math.floor(p[2]/400)*400+200
  const id=x+z*100
  if(!groups.has(id))groups.set(id,{x,z,towers:[]})
  groups.get(id).towers.push(p)
 }
 const scene=new T.Scene(),p={x:3556,z:-2282}
 const tick=skyline(scene,()=>13,groups.values(),new T.MeshLambertMaterial())
 for(let i=0;i<100;i++)tick(p,true)
 const meshes=distant(scene)
 assert.ok(meshes.length>40&&meshes.length<120)
 let size=0
 for(const m of meshes){
  const g=m.geometry
  assert.ok(g.index.array.slice(0,g.drawRange.count).every(i=>i<g.attributes.position.count))
  size+=2*g.index.array.byteLength+g.attributes.color.array.byteLength+g.attributes.position.array.byteLength
 }
 assert.ok(size<7000000)
 tick(p,true)
 assert.deepEqual(distant(scene),meshes)
})
