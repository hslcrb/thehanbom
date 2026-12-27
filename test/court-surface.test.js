import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MeshStandardMaterial,Raycaster,ShaderLib,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {courtSurface} from '../court-surface.js'
import {schoolShade} from '../occlusion.js'

const surfaces=['SportBlue','SportKey','SportRust','SportEdge']

test('the main and side courts share the local projection, including the transverse joint',async()=>{
 const b=readFileSync(new URL('../public/campus.glb',import.meta.url))
 const loader=new GLTFLoader().register(()=>({name:'skip decoding',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
 const materials=new Set(),slabs=[]
 scene.traverse(o=>{
  if(!o.isMesh||!surfaces.includes(o.material.name))return
  materials.add(o.material.name)
  slabs.push(o)
  courtSurface(o.material,true)
 })
 assert.deepEqual(materials,new Set(surfaces))
 scene.updateMatrixWorld(true)
 for(const [x,z,name] of [
  [18,12,'SportBlue'],[28.46,14.95,'SportKey'],[28.46,12.65,'SportRust'],
  [16.45,16,'SportEdge'],[20,19.04,'SportEdge'],[18,33,'SportBlue'],
  [24,22.3,'SportKey'],[24,45.7,'SportKey'],[26.3,22.3,'SportRust'],[30,48.5,'SportEdge']
 ]){
  const hit=new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0),0,1).intersectObjects(slabs)[0]
  assert.equal(hit?.object.material.name,name,'floor at '+x+', '+z)
  assert.ok(hit.normal.y>.98)
  assert.ok(hit.point.y>.10&&hit.point.y<.12)
 }
})

test('wear and filtered perforations preserve baked shade, sky light, source texture and cache keys',()=>{
 const keys=new Set()
 for(const low of [true,false])for(const baked of [true,false])for(const name of surfaces){
  const map=new Texture(),light=baked?new Texture():null
  const mat=new MeshStandardMaterial({name,map,roughness:.74})
  schoolShade(light)(mat)
  const key=mat.customProgramCacheKey()
  courtSurface(mat,low)
  const hook=mat.onBeforeCompile
  courtSurface(mat,low)
  assert.equal(mat.onBeforeCompile,hook)
  assert.ok(mat.customProgramCacheKey().startsWith(key))
  keys.add(mat.customProgramCacheKey())
  const shader={...ShaderLib.standard,uniforms:{}}
  mat.onBeforeCompile(shader)
  assert.equal(mat.map,map)
  assert.equal(mat.roughness,.74)
  assert.equal(Boolean(mat.defines.COURT_RELIEF),!low)
  assert.deepEqual(Object.keys(shader.uniforms),baked?['campusLight']:[])
  if(baked)assert.equal(shader.uniforms.campusLight.value,light)
  assert.match(shader.vertexShader,/courtPoint=vec3\(position.xz,normal.y\)/)
  const f=shader.fragmentShader
  assert.equal(f.split('float courtRand(').length,2)
  assert.match(f,/fwidth\(pCourt\)/)
  assert.match(f,/1\.-smoothstep\(.004,.014,footprintCourt\)/)
  assert.match(f,/#include <map_fragment>/)
  assert.match(f,/#include <lights_fragment_begin>/)
  assert.equal(f.includes('campusProbe.z'),baked)
 }
 assert.equal(keys.size,4)
})

test('court paint, backboards and other campus materials keep their original finish',()=>{
 for(const name of ['Grass','CourtLine','CourtGlass','Zinc','Sport','Granite']){
  const m=new MeshStandardMaterial({name})
  const hook=m.onBeforeCompile,key=m.customProgramCacheKey()
  courtSurface(m,false)
  assert.equal(m.onBeforeCompile,hook)
  assert.equal(m.customProgramCacheKey(),key)
 }
})
