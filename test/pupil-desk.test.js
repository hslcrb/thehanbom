import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {desks,seatView} from '../classroom-layout.js'

const bytes=readFileSync(new URL('../public/classroom.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'skip DOM images',loadTexture:async()=>new Texture()}))
const {scene,parser}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
const desk=scene.getObjectByName('PupilDesk')
assert.ok(desk,'missing classroom desk prototype')
scene.updateMatrixWorld(true)

// Probe the prototype in its Blender coordinate system (pupil faces -X).
function cast(a,b){
 const point=([x,y,h])=>new Vector3(x,h,-y)
 const start=point(a),delta=point(b).sub(start)
 const ray=new Raycaster(start,delta.clone().normalize(),0,delta.length())
 return ray.intersectObject(desk,true)[0]
}

test('Desk prototype retains its metre scale, packed materials and instancing budget',()=>{
 const {min,max}=new Box3().setFromObject(desk,true)
 assert.ok(min.distanceTo(new Vector3(-.225,0,-.325))<.002)
 assert.ok(max.distanceTo(new Vector3(.707,.824,.325))<.002)
 const names=new Set()
 let triangles=0
 for(const child of desk.children){
  assert.ok(child.isMesh&&child.material.name.startsWith('Desk'))
  names.add(child.material.name)
  const g=child.geometry
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const count=g.index?.count??g.attributes.position.count
  triangles+=count/3
  const read=(p,k)=>p.fromBufferAttribute(g.attributes.position,g.index?g.index.getX(k):k)
  for(let i=0;i<count;i+=3){
   read(a,i);read(b,i+1);read(c,i+2)
   assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-15,child.name+' degenerate triangle '+i/3)
  }
 }
 assert.ok(triangles<4800&&desk.children.length<=8)
 const {materials,textures,images}=parser.json
 for(const name of ['DeskTop','DeskEdge','DeskSeat','DeskPanel']){
  assert.ok(names.has(name),name)
  const mat=materials.find(m=>m.name===name)
  const texture=textures[mat.pbrMetallicRoughness.baseColorTexture.index]
  assert.ok(images[texture.source].bufferView!=null,name+' must travel with the GLB')
 }
})

test('The seat, curved back, tabletop and open shelf meet the first-person view',()=>{
 const [dx,dz]=desks[0], [ex,ez,eye]=seatView(0)
 const seat=ex-dx
 assert.ok(Math.hypot(seat-.473,ez-dz)<.001)
 for(const [x,h,material] of [[seat,.440,'DeskSeat'],[0,.730,'DeskTop']]){
  const hit=cast([x,0,eye],[x,0,0])
  assert.equal(hit?.object.material.name,material)
  assert.ok(Math.abs(hit.point.y-h)<.001)
 }
 for(const y of [-.14,0,.14]){
  assert.equal(cast([seat,y,.735],[.74,y,.735])?.object.material.name,'DeskSeat')
  assert.equal(cast([seat,y,.535],[-.14,y,.535]),undefined,'blocked knee space')
  const shelf=cast([.35,y,.65],[-.24,y,.65])
  assert.equal(shelf?.object.material.name,'DeskTray')
  assert.ok(shelf.point.x<-.16,'shelf must open towards the seat')
 }
})

test('Both privacy screen cutouts are open around the metal bag hooks',()=>{
 assert.equal(cast([-.29,0,.51],[0,0,.51])?.object.material.name,'DeskPanel')
 for(const side of [-1,1]){
  const probe=(x,h)=>cast([x,.35*side,h],[x,.298*side,h])?.object.material.name
  assert.equal(probe(.028,.639),undefined)
  assert.equal(probe(.028,.58),'DeskPanel')
  assert.equal(probe(.006,.639),'DeskPlated')
 }
})
