import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {classBlocked} from '../classroom-layout.js'

const bytes=readFileSync(new URL('../public/classroom.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld(true)
const meshes=[]
scene.traverse(o=>{if(o.isMesh&&o.material.name.startsWith('Board'))meshes.push(o)})
const parts=Object.fromEntries(meshes.map(o=>[o.material.name,o]))
const near=(value,expected)=>assert.ok(Math.abs(value-expected)<.0001,`${value} should equal ${expected}`)

test('Writable board runs left to right from a seat and texture rows start at the top',()=>{
 const {BoardChalk}=parts
 assert.ok(BoardChalk.material.map)
 assert.equal(BoardChalk.geometry.attributes.position.count,4)
 for(const u of [.02,.5,.98])for(const v of [.03,.49,.91]){
  const ray=new Raycaster(new Vector3(-1,2.29-1.24*v,1.54-3.08*u),new Vector3(-1,0,0))
  const hit=ray.intersectObjects(meshes,false)[0]
  assert.equal(hit.object.material.name,'BoardChalk')
  near(hit.point.x,-4.563)
  near(hit.uv.x,u)
  near(hit.uv.y,v)
 }
})

test('Display, illuminated strips and clock have independent materials and correct aspect ratios',()=>{
 for(const [mesh,ratio] of [[parts.BoardScreen,16/9],[parts.BoardClock,4]]){
  const {position,uv}=mesh.geometry.attributes
  assert.equal(position.count,4)
  const corners={}
  for(let i=0;i<4;i++)corners[uv.getX(i)+','+uv.getY(i)]=new Vector3().fromBufferAttribute(position,i)
  const a=corners['0,0'],b=corners['1,0'],c=corners['0,1']
  near(a.distanceTo(b)/a.distanceTo(c),ratio)
  assert.ok(b.z<a.z&&c.y<a.y)
 }
 assert.ok(parts.BoardClock.material.map&&parts.BoardClock.material.emissiveMap)
 assert.ok(parts.BoardLight.material.emissiveIntensity>1)
 assert.equal(parts.BoardScreen.material.emissive.getHex(),0)
})

test('Front fixtures stay within the assigned volume and furnished areas block walking',()=>{
 const bounds=new Box3()
 let triangles=0
 for(const m of meshes){
  bounds.expandByObject(m)
  const {index,attributes}=m.geometry
  triangles+=(index?.count??attributes.position.count)/3
  for(const a of Object.values(attributes))assert.ok(a.array.every(Number.isFinite))
 }
 assert.ok(meshes.length<=15&&triangles<30000)
 const {min,max}=bounds
 assert.ok(min.x>=-4.631&&max.x<=-2.53&&min.y>=-.001&&max.y<=2.951)
 assert.ok(min.z>=-3.42&&max.z<=3.50)
 for(const [x,z,h] of [[-3.165,0,1.025],[-3.176,.875,.73],[-4.126,3.218,1.14],[-4.416,-2.664,.87]]){
  const hits=new Raycaster(new Vector3(x,1.5,z),new Vector3(0,-1,0)).intersectObjects(meshes,false)
  assert.ok(hits[0]?.point.y>=h)
  assert.ok(classBlocked(x,z))
 }
 assert.ok(!classBlocked(-3.92,.25))
})
