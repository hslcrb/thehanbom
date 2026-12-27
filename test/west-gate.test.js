import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,Raycaster,Vector3,ShaderLib} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {westGate,westGateBlocked,westGateFootprint,westGateViews,westGateLights} from '../west-gate.js'

const bytes=readFileSync(new URL('../public/west-gate.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({
 name:'Texture stub for geometry inspection',
 async loadTexture(){return new Texture()}
}))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
scene.position.set(westGate.x,0,westGate.z)
scene.updateMatrixWorld()
const ray=(x,y,z,dx,dy,dz)=>new Raycaster(new Vector3(x,y,z),
 new Vector3(dx,dy,dz).normalize()).intersectObject(scene)[0]
const cos=Math.cos(.0286),sin=Math.sin(.0286)
const portal=(u,v)=>[westGate.x+cos*v-sin*u,westGate.z+sin*v+cos*u]
const hit=(u,v,y,dx,dy,dz)=>{
 const [x,z]=portal(u,v)
 return ray(x,y,z,dx,dy,dz)
}

test('Hwaseomun replaces the exact five OSM tower and gate proxies while keeping paths',()=>{
 const records=JSON.parse(readFileSync(new URL('../public/suwon.json',import.meta.url)))
 const removed=records.filter(westGateFootprint)
 assert.equal(removed.length,5)
 assert.ok(removed.every(([h])=>h>0))
 assert.equal(westGateFootprint([-2,3514,-2839]),false)
 assert.equal(westGateFootprint([8,3528,-2839]),false)
 assert.equal(westGateFootprint([8,3499,-2866]),false)
})

test('The entrance through the southern opening and both arches stays walkable',()=>{
 for(let z=-2826;z>=-2839.6;z-=.2)
  assert.equal(westGateBlocked(3509,z),false,'south gap '+z)
 for(const u of [-1.22,0,1.22]){
  for(let v=-13;v<10;v+=.2)assert.equal(westGateBlocked(...portal(u,v)),false)
  for(const h of [.45,1.74,2.32]){
   const cross=hit(u,-13,h,cos,0,sin)
   assert.ok(!cross||cross.distance>23,'GLB protrusion across passage')
  }
 }
 for(const [u,v] of [[2.11,1],[-2.11,-1],[3.35,0],[-4.35,0],[-10,3],[10,3]]){
  assert.equal(westGateBlocked(...portal(u,v)),true)
  assert.ok(hit(u,v,14,0,-1,0),'masonry or stair below')
 }
 for(const [x,z] of [[3508,-2866],[3501,-2839],[3509,-2848],[3514,-2854],[3518,-2865]]){
  assert.equal(westGateBlocked(x,z),true)
  assert.ok(ray(x,17,z,0,-1,0))
 }
})

test('Mesh includes a plaque above the clear arch, painted ceiling and separate clay watchtower',()=>{
 for(const side of [-1,1]){
  const intrados=hit(.03,4.04*side,0,0,1,0)
  assert.ok(intrados.point.y>4.35&&intrados.point.y<4.46)
 }
 const ceiling=hit(0,1,1.7,0,1,0)
 assert.equal(ceiling.object.material.name,'dragon')
 assert.ok(Math.abs(ceiling.point.y-4.53)<.002)
 const plaque=hit(0,-11,7.57,cos,0,sin)
 assert.equal(plaque.object.material.name,'plaque')
 const tower=ray(3496,7.36,-2866.65,1,0,0)
 assert.equal(tower.object.material.name,'clay')
 assert.ok(ray(3507.9,20,-2866.635,0,-1,0).point.y>14)
 assert.ok(bytes.length<12*1024*1024)
})

test('Landmark cameras remain outside solids and the night pass keeps material tints and textures',()=>{
 for(const [,slug,[x,z,h,yaw,pitch],,fov] of westGateViews){
  assert.equal(westGateBlocked(x,z),false,slug)
  const target=ray(x,h,z,-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
  assert.ok(target&&target.distance>1.5,slug+' looks toward the landmark')
  assert.ok(fov>25&&fov<80)
 }
 const night={value:0}
 westGateLights(scene,night)
 const seen=new Map()
 scene.traverse(o=>{
  if(!o.material||seen.has(o.material.name))return
  const m=o.material
  const shader={...ShaderLib.standard,uniforms:{}}
  m.onBeforeCompile(shader)
  assert.equal(shader.uniforms.westNight,night)
  assert.match(shader.vertexShader,/westPos=position/)
  assert.match(shader.fragmentShader,/if\(westNight>0.001\)/)
  assert.ok(m.map)
  seen.set(m.name,m.color)
 })
 assert.ok(seen.get('wood').r>seen.get('wood').g)
 assert.ok(seen.get('sage').g>seen.get('sage').r)
 assert.ok(seen.get('tile').g<.11)
})
