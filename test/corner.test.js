import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Scene,Vector3} from 'three'
import {corner,cornerBlocked} from '../corner.js'
import {elevation} from '../city.js'
import {school} from '../places.js'

function world(a,b){
 const c=Math.cos(school.angle),s=Math.sin(school.angle)
 return [school.x+a*c+b*s,school.z-a*s+b*c]
}

test('both public address pins fall inside a level footprint, clear of the east school drive',()=>{
 for(const [lon,lat] of [[126.9702058,37.2589874],[126.970202858619,37.2590066649055]]){
  assert.ok(cornerBlocked((lon-126.97)*88700,(37.26-lat)*111000))
 }
 const b=readFileSync('public/heights.bin')
 const height=elevation(new Int16Array(b.buffer,b.byteOffset,b.byteLength/2))
 for(const a of [62.4,74.8])for(const z of [51,57]){
  assert.equal(height(...world(a,z)),height(school.x,school.z))
 }
 for(let z=46;z<66;z+=.25)assert.equal(cornerBlocked(...world(61,z)),false)
 for(let x=61;x<76;x+=.25)assert.equal(cornerBlocked(...world(x,60)),false)
 for(const pt of [[65.6,57.6],[66.82,58.34],[71.59,58.34],[73.81,58.34]])assert.ok(cornerBlocked(...world(...pt)))
 assert.equal(cornerBlocked(...world(69.57,57.55)),false)
})

test('corner facade retains its registered height and area estimate in both render modes',t=>{
 const labels=[]
 const previous=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>({fillText:s=>labels.push(s)})})}
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
 for(const low of [true,false]){
  const scene=new Scene()
  const model=corner(scene,()=>30,low)
  assert.equal(model.parent,scene)
  assert.equal(model.rotation.y,school.angle)
  assert.equal(model.position.y,30)
  assert.ok(model.children.length<=4)
  const mesh=model.getObjectByName('Granite')
  // Measure the actual ground footprint, excluding projecting upper cladding.
  const vertices=mesh.geometry.attributes.position
  const box=new Box3()
  for(let i=0;i<vertices.count;i++){
   if(vertices.getY(i)<=0)box.expandByPoint(new Vector3().fromBufferAttribute(vertices,i))
  }
  box.translate(mesh.position)
  assert.ok(Math.abs(box.min.x-62.4)<.01&&Math.abs(box.min.z-51)<.01)
  assert.ok(Math.abs((box.max.x-box.min.x)*(box.max.z-box.min.z)-74.4)<.01)
  assert.ok(Math.abs(new Box3().setFromObject(model,true).max.y-41.6)<.01)
  let triangles=0
  for(const node of model.children){
   for(const attr of Object.values(node.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
   triangles+=node.geometry.index.count/3
  }
  assert.ok(triangles<2500)
 }
 assert.deepEqual(labels,['7-ELEVEN','ATM','7-ELEVEN','ATM'])
})

test('shopfront transmits light over recessed displays, with glass wrapping onto the east wall',t=>{
 const prior=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>({fillText(){}})})}
 t.after(()=>{if(prior)globalThis.document=prior;else delete globalThis.document})
 for(const low of [true,false]){
  const model=corner(new Scene(),()=>0,low)
  const panes=model.getObjectByName('Glass')
  assert.ok(panes.material.transparent)
  assert.equal(panes.material.depthWrite,false)
  const {position,color,normal}=panes.geometry.attributes
  assert.equal(color.itemSize,4)
  const indices=Array.from({length:position.count},(_,i)=>i)
  assert.ok(indices.some(i=>position.getY(i)<3.3&&color.getW(i)<.6))
  assert.ok(indices.some(i=>normal.getX(i)>.9&&position.getX(i)>12.4))
  const trim=model.getObjectByName('Metalwork').geometry.attributes.position
  let behind=0
  for(let i=0;i<trim.count;i++){
   if(trim.getY(i)>1&&trim.getY(i)<2.2&&trim.getZ(i)<-.8&&trim.getZ(i)>-1.3)behind++
  }
  assert.ok(behind>300)
 }
})
