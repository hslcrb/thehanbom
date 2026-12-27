import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,ShaderLib} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {stationLights} from '../night-station.js'

async function load(){
 const loader=new GLTFLoader()
 // Parse the actual exported objects and material sharing without a DOM.
 loader.register(()=>({name:'skipImageDecode',loadTexture:()=>Promise.resolve(new Texture())}))
 const b=readFileSync(new URL('../public/station.glb',import.meta.url))
 const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
 const body={},labels={}
 scene.traverse(o=>{
  if(!o.isMesh)return
  if(o.userData.name)labels[o.userData.name]=o
  else body[o.material.name]=o
 })
 return {scene,body,labels}
}
function compile(o){
 const s={...ShaderLib.standard,uniforms:{}}
 o.material.onBeforeCompile(s)
 return s
}

test('station name and logos do not illuminate similarly coloured seats, fare gates or dividers',async()=>{
 const {scene,body,labels}=await load()
 const letters=[['수 원 역','sign'],['Suwon Station   水原驛','sign'],['AK PLAZA','white'],['AK&','dark']]
 for(const [name,finish] of letters)assert.equal(labels[name].material,body[finish].material)
 const night={value:1}
 stationLights(scene,night)
 for(const [name,finish] of letters){
  const label=labels[name],other=body[finish]
  assert.notEqual(label.material,other.material)
  assert.deepEqual(label.material.color,other.material.color)
  const {uniforms}=compile(label)
  assert.equal(uniforms.stationNight,night)
  assert.equal(uniforms.stationZone.value,finish==='sign'?11:12)
 }
 assert.equal(compile(body.white).uniforms.stationZone.value,7)
 for(const m of [body.dark,body.sign,body.roof,body.track])
  assert.equal(compile(m).uniforms.stationNight,undefined)
})

test('the local station uses one clock and keeps its meshes, lamps and daytime finishes',async()=>{
 const {scene,body}=await load()
 const before=[]
 scene.traverse(o=>before.push([o,o.geometry,o.material?.map,o.material?.emissive.clone()]))
 const night={value:0}
 scene.position.set(2665,55,-623)
 stationLights(scene,night)
 const after=[]
 scene.traverse(o=>after.push([o,o.geometry,o.material?.map,o.material?.emissive]))
 assert.equal(after.length,before.length)
 for(let i=0;i<after.length;i++){
  for(let k=0;k<3;k++)assert.equal(after[i][k],before[i][k])
  assert.deepEqual(after[i][3],before[i][3])
 }
 const zones={sandstone:1,panels:1,curtain:2,glass:3,platform:4,plaza:5,marble:6,steel:7,shop:8,sky:9,lit:10}
 const programs=new Set()
 const shaders=Object.entries(zones).map(([finish,id])=>{
  const obj=body[finish],s=compile(obj)
  programs.add(obj.material.customProgramCacheKey())
  assert.equal(s.uniforms.stationNight,night)
  assert.equal(s.uniforms.stationZone.value,id)
  assert.match(s.vertexShader,/dot\(position.xz,trackAxis\)/)
  assert.match(s.fragmentShader,/#include <emissivemap_fragment>\s+if\(stationNight>0\.\)/)
  assert.match(s.fragmentShader,/mix\(totalEmissiveRadiance,light,stationNight\)/)
  return s
 })
 assert.equal(programs.size,1)
 for(const clock of [.52,1,0]){
  night.value=clock
  for(const s of shaders)assert.equal(s.uniforms.stationNight.value,clock)
 }
})
