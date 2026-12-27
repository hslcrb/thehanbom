import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,Scene,Texture,TextureLoader,Vector3} from 'three'
import {rear,rearBlocked,rearClear,rearView} from '../rear.js'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'

const file=name=>readFileSync(new URL('../public/'+name,import.meta.url))
const bytes=file('heights.bin')
const height=elevation(flattenLakes(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)))
function scene(t,low=false){
 const previous=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>({fillText(){},strokeText(){}})})}
 t.after(()=>{if(previous)globalThis.document=previous;else delete globalThis.document})
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const site=rear(new Scene(),height,low)
 site.updateMatrixWorld()
 return site
}
function at(site,u,v){
 const p=new Vector3(u,0,v).applyMatrix4(site.matrixWorld)
 return [p.x,p.z]
}

test('the three address markers are indoors while the eastern aisle, street and fields stay clear',()=>{
 for(const [lon,lat] of [[126.971496449096,37.2607142792357],[126.971775468,37.2606874950077],[126.971957530484,37.2606815913872]]){
  const x=(lon-126.97)*88700,z=(37.26-lat)*111000
  assert.ok(rearBlocked(x,z)&&rearClear(x,z))
 }
 for(let x=100;x<=210;x++){
  const center=-47+(x-88)*39/123
  for(const offset of [-5.5,0,5.5])assert.equal(rearBlocked(x,center+offset),false)
 }
 const {rows,tunnels}=JSON.parse(file('farmland.json'))
 for(const [,,a,b,c,d] of rows){
  for(const f of [0,.5,1])assert.equal(rearBlocked((a+(c-a)*f)/10,(b+(d-b)*f)/10),false)
 }
 for(const [a,b,c,d] of tunnels)assert.ok(!rearBlocked(a,b)&&!rearBlocked(c,d))
 assert.equal(rearBlocked(...rearView),false)
})

test('clipped apron triangles and bay paint stay above the triangulated city terrain',t=>{
 const site=scene(t)
 const mesh=site.getObjectByName('권선로 주차면'),g=mesh.geometry
 const vertex=i=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i)).applyMatrix4(mesh.matrixWorld)
 for(let i=0;i<g.index.count;i+=3){
  const a=vertex(i),b=vertex(i+1),c=vertex(i+2)
  const mid=a.clone().add(b).add(c).divideScalar(3)
  for(const p of [a,b,c,mid]){
   const clearance=p.y-height(p.x,p.z)
   assert.ok(clearance>.03&&clearance<.09,'paint or paving offset '+clearance)
  }
 }
})

test('foundations touch all four corners and parked vehicles share collision coordinates',t=>{
 const site=scene(t,true),shell=site.getObjectByName('외장석').geometry
 const data=shell.attributes.position
 const areas=[]
 for(let i=0;i<data.count;i+=24){
  const points=Array.from({length:24},(_,k)=>new Vector3().fromBufferAttribute(data,i+k))
  const span=key=>Math.max(...points.map(q=>q[key]))-Math.min(...points.map(q=>q[key]))
  if(span('y')<12)continue
  areas.push(span('x')*span('z'))
  const low=Math.min(...points.map(q=>q.y))
  for(const p of points.filter(q=>q.y===low)){
   p.applyMatrix4(site.matrixWorld)
   assert.ok(p.y<height(p.x,p.z))
  }
 }
 assert.deepEqual(areas.map(v=>+v.toFixed(2)),[238.68,239.05,386.84])
 const fleet=site.children.find(m=>m.isInstancedMesh)
 assert.equal(fleet.count,11)
 for(let i=0;i<fleet.count;i++){
  const matrix=new Matrix4()
  fleet.getMatrixAt(i,matrix)
  const p=new Vector3().setFromMatrixPosition(matrix).applyMatrix4(site.matrixWorld)
  assert.ok(rearBlocked(p.x,p.z)&&rearClear(p.x,p.z))
 }
 for(let v=-16;v<52;v+=.5)assert.equal(rearBlocked(...at(site,27,v)),false)
 for(const mesh of site.children){
  assert.ok(mesh.geometry.getAttribute('position').array.every(Number.isFinite))
 }
 assert.ok(site.children.length<=7)
})
