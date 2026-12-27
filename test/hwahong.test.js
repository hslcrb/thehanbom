import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Raycaster,Scene,ShaderLib,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {hwahong,hwahongBlocked,hwahongFootprint,hwahongLift,hwahongLights,
        hwahongViews,hwahongWater} from '../hwahong.js'

const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const data=readFileSync(new URL('../public/hwahong.glb',import.meta.url))
const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
const meshes=[]
scene.updateMatrixWorld(true)
scene.traverse(o=>{if(o.isMesh)meshes.push(o)})
const ray=new Raycaster()
function trace(x,y,z,dy,dz,range){
 ray.set(new Vector3(x,y,z),new Vector3(0,dy,dz))
 ray.far=range
 return ray.intersectObjects(meshes,false)[0]
}
const ground=(x,z,h=8)=>trace(x,h,z,-1,0,9)?.point.y
const blocked=(x,z)=>hwahongBlocked(x+hwahong.x,z+hwahong.z)
const lift=(x,z)=>hwahongLift(x+hwahong.x,z+hwahong.z)

test('seven open barrels, wider central span, six solid piers and a continuous deck',()=>{
 for(let i=-3;i<=3;i++){
  const x=i*3.62
  assert.equal(trace(x,2.19,5.53,0,-1,10.4),undefined)
  assert.equal(trace(x-.98,2.43,-4.72,0,1,10.4),undefined)
  assert.equal(!!trace(x+1.264,2.23,5.53,0,-1,10.4),i!==0)
  assert.ok(trace(x,3.93,5.53,0,-1,2))
  if(i<3)assert.ok(trace(x+1.81,2.18,5.53,0,-1,1))
  assert.ok(Math.abs(ground(x,3.62)-4.38)<.003)
 }
 assert.ok(hwahongFootprint([6,4223,-3055]))
 assert.ok(!hwahongFootprint([0,4223,-3055]))
 assert.ok(!hwahongFootprint([4,4210,-3016]))
})

test('the step ramps follow the stair treads and lead to the raised timber floor',()=>{
 for(let j=-204;j<=204;j+=2){
  const x=j*.1,z=3.68
  assert.equal(blocked(x,z),false)
  const h=ground(x,z)??0
  assert.ok(Math.abs(h-lift(x,z))<.186,`approach ${x}: ${h}`)
 }
 for(let j=-110;j<=110;j+=2){
  const x=j*.1,z=.97
  assert.equal(blocked(x,z),false)
  const h=ground(x,z,7.24)
  assert.ok(Math.abs(h-lift(x,z))<.216,`pavilion ${x}: ${h}`)
 }
 for(const [x,d] of [[-7,5.04],[0,-3.56],[5.1,2.1],[0,12],[0,-32]])assert.ok(blocked(x,d))
 assert.ok(!blocked(18,-2)&&!blocked(22,9))
 assert.equal(lift(55,0),0)
 const [x,z,h]=hwahongViews.find(([,slug])=>slug==='hwahong-bridge')[2]
 assert.ok(!hwahongBlocked(x,z))
 assert.ok(Math.abs(h-hwahongLift(x,z)-1.73)<.001)
})

test('tile, timber and stone retain the GLB tints and share one continuous lighting control',()=>{
 const night={value:0}
 hwahongLights(scene,night)
 const byName=new Map(meshes.map(o=>[o.material.name,o.material]))
 for(const name of ['hh_jade','hh_tile','hh_screen','hh_stone','hh_vault']){
  const mat=byName.get(name)
  assert.ok(mat.map)
  const original=mat.onBeforeCompile
  hwahongLights(scene,night)
  assert.equal(mat.onBeforeCompile,original)
  const shader={...ShaderLib.standard,uniforms:{}}
  mat.onBeforeCompile(shader)
  assert.equal(shader.uniforms.hwaNight,night)
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\+=hwaNight/)
 }
 const green=byName.get('hh_jade').color
 assert.ok(green.g>green.r&&green.g>green.b)
 assert.ok(byName.get('hh_tile').color.b<.17)
 assert.ok(byName.get('hh_vault').color.r<byName.get('hh_stone').color.r)
})

test('the river falls south across three stone terraces without rebuilding the mesh',()=>{
 let first
 for(const low of [true,false]){
  const world=new Scene()
  const update=hwahongWater(world,()=>34,low)
  const [river]=world.children,[spray]=river.children
  assert.ok(spray.isPoints&&!spray.material.depthWrite)
  assert.equal(river.position.y,34)
  const {position}=river.geometry.attributes
  if(low)first=position.count
  else assert.ok(first<position.count)
  const levels=new Map()
  for(let i=0;i<position.count;i++)levels.set(position.getZ(i),position.getY(i))
  const observed=[5.24,7.56,14.97,18.92].map(d=>levels.get(Math.fround(d)))
  assert.ok(observed[0]>1.56&&observed[1]<1&&observed[1]>.95)
  assert.ok(observed[2]<.64&&observed[2]>.59&&observed[3]<.21)
  for(const [d,y] of levels){
   if(d<5.25||d>20)continue
   const bed=ground(0,d,2)
   assert.ok(y>bed-.012,`water at ${d}: ${y}, bed ${bed}`)
  }
  update(hwahong,31.4,{value:.63})
  assert.ok(river.visible&&spray.visible)
  assert.equal(river.material.uniforms.night.value,.63)
  assert.equal(spray.material.uniforms.secs.value,31.4)
  update({x:hwahong.x-135,z:hwahong.z},32,0)
  assert.ok(river.visible&&!spray.visible)
  assert.equal(river.material.uniforms.night.value,0)
  assert.equal(river.geometry.attributes.position,position)
  update({x:0,z:0},33,0)
  assert.equal(river.visible,false)
 }
})

test('all seven mouths are inside each river view in the reference aspect ratio',()=>{
 for(const [,slug,[x,z,h,yaw,pitch],,fov] of hwahongViews){
  if(slug==='hwahong-bridge')continue
  const cam=new PerspectiveCamera(fov,640/427,.16,24000)
  cam.position.set(x,h,z)
  cam.rotation.set(pitch,yaw,0,'YXZ')
  cam.updateMatrixWorld()
  const face=hwahong.z+(z<hwahong.z?-4.48:5.24)
  for(let i=-3;i<=3;i++){
   const p=new Vector3(hwahong.x+3.62*i,2.41,face).project(cam)
   assert.ok(Math.abs(p.x)<.92&&Math.abs(p.y)<.95&&Math.abs(p.z)<1,slug)
   if(i===0)assert.ok(Math.abs(p.x)<.07,slug)
  }
 }
})
