import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {MeshStandardMaterial,ShaderLib} from 'three'
import {schoolWindows} from '../facade.js'
import {schoolShade} from '../occlusion.js'

test('school panes share the sky dome’s live light settings in both rendering modes',()=>{
 const uniforms={skyMap:{value:{}},duskMap:{value:{}},glow:{value:0},spin:{value:0},haze:{value:{}}}
 const scene={children:[{material:{uniforms}}]}
 for(const low of [true,false]){
  for(const name of ['Curtain','Glass','Smoke']){
   const mat=new MeshStandardMaterial({name})
   schoolWindows(scene,mat,low)
   const shader={...ShaderLib.standard,uniforms:{}}
   mat.onBeforeCompile(shader)
   assert.equal(shader.uniforms.fabric.value,Number(name==='Curtain'))
   assert.match(shader.vertexShader,/panePosition=position/)
   assert.match(shader.fragmentShader,/reflectedSky\(outside/)
   assert.equal(mat.defines.FACADE_SKY,1)
   for(const key in uniforms)assert.equal(shader.uniforms[key],uniforms[key])
  }
 }
 const stone=new MeshStandardMaterial({name:'Stone'})
 const original=stone.onBeforeCompile
 schoolWindows(scene,stone,false)
 assert.equal(stone.onBeforeCompile,original)
 const window=new MeshStandardMaterial({name:'Glass'})
 schoolWindows({children:[]},window,true)
 assert.equal(window.onBeforeCompile,original)
})


test('the south classroom mask fits both glass bands of every existing bay',()=>{
 const bytes=readFileSync(new URL('../public/campus.glb',import.meta.url))
 const n=bytes.readUInt32LE(12),gltf=JSON.parse(bytes.toString('utf8',20,20+n))
 const attribute=i=>{
  const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView]
  const Type={5123:Uint16Array,5125:Uint32Array,5126:Float32Array}[a.componentType]
  return new Type(bytes.buffer,bytes.byteOffset+28+n+(v.byteOffset||0)+(a.byteOffset||0),
    a.count*(a.type==='VEC3'?3:1))
 }
 const panes=new Map()
 // The shader uses the real bay width for curtain placement. A single
 // opening spans both the lower panes and their narrower top lights.
 const rooms=new Map()
 for(const mesh of gltf.meshes)for(const prim of mesh.primitives){
  const name=gltf.materials[prim.material].name
  if(!['Curtain','Glass','Smoke'].includes(name))continue
  const pos=attribute(prim.attributes.POSITION),norm=attribute(prim.attributes.NORMAL)
  for(const index of attribute(prim.indices)){
   const i=index*3,x=pos[i]*5/4.63,y=pos[i+1]-(pos[i+1]<5.44?.8:1.8),z=pos[i+2]
   if(norm[i+2]<=.99||Math.abs(z-.1075)>=.017||Math.abs(x)>=40)continue
   const bay=Math.floor(x/5),level=Math.floor(y/3.64)
   const pitch=level===4?.832:1.04
   const slot=Math.floor((x-(bay+.5)*5)/pitch+(level===4?2.5:2))
   if(level===4)assert.notEqual(slot,2,'solid centre insert')
   const col=slot-Number(level===4&&slot>2)
   const upper=y-level*3.64>2.34
   assert.ok(bay>=-8&&bay<8&&level>=0&&level<5&&col>=0&&col<4)
   const u=x-((bay+.5)*5+(slot-(level===4?2:1.5))*pitch),v=y-level*3.64-(upper?2.36:1)
   assert.ok(Math.abs(Math.abs(u)-(pitch-.03)/2)<.002)
   assert.ok(Math.min(Math.abs(v),Math.abs(v-(upper ? .29 : 1.32)))<.002)
   const id=bay+8+16*level
   if(!rooms.has(id))rooms.set(id,{x:new Set(),y:new Set()})
   const opening=rooms.get(id)
   opening.x.add((pos[i]-(bay+.5)*4.63).toFixed(3))
   opening.y.add((y-level*3.64).toFixed(3))
   const key=[bay,level,col,upper].join()
   panes.set(key,(panes.get(key)||0)+1)
  }
 }
 assert.equal(rooms.size,16*5)
 for(const opening of rooms.values()){
  assert.equal(opening.x.size,8)
  assert.ok(Math.abs(Math.max(...opening.x)-1.912)<.002)
  assert.ok(Math.abs(Math.min(...opening.x)+1.912)<.002)
  assert.deepEqual([...opening.y].sort(),['1.000','2.320','2.360','2.650'])
 }
 assert.equal(panes.size,16*5*4*2)
 for(const count of panes.values())assert.equal(count,6)
})

test('school glass keeps directional shading and filters fine folds at a distance',()=>{
 const uniforms={skyMap:{value:{}},duskMap:{value:{}}}
 const mat=new MeshStandardMaterial({name:'Glass',metalness:.44,roughness:.16})
 schoolWindows({children:[{material:{uniforms}}]},mat,true)
 const s={...ShaderLib.standard,uniforms:{}}
 mat.onBeforeCompile(s)
 assert.match(s.vertexShader,/flat varying vec3 paneSeed/)
 assert.match(s.vertexShader,/position.z-.1075/)
 assert.match(s.fragmentShader,/pane-slope/)
 assert.match(s.fragmentShader,/fwidth\(along\)/)
 assert.match(s.fragmentShader,/#include <lights_fragment_begin>/)
 assert.equal(mat.roughness,.16)
 assert.equal(mat.metalness,.44)
 assert.equal(mat.map,null)
})

test('both glass finishes keep the baked shading and existing night uniforms without a reflection texture',()=>{
 const shared={skyMap:{value:{}},duskMap:{value:{}},night:{value:0},haze:{value:{}},glow:{value:0},spin:{value:0}}
 const map={},shade=schoolShade(map)
 for(const low of [true,false])for(const name of ['Curtain','Glass']){
  const mat=new MeshStandardMaterial({name})
  schoolWindows({children:[{material:{uniforms:shared}}]},mat,low)
  shade(mat)
  const s={...ShaderLib.standard,uniforms:{}}
  mat.onBeforeCompile(s)
  assert.equal(s.uniforms.night,shared.night)
  assert.equal(s.uniforms.campusLight.value,map)
  assert.deepEqual(Object.keys(s.uniforms).sort(),[...Object.keys(shared),'fabric','skyWeight','campusLight'].sort())
  assert.match(s.vertexShader,/metricPane=vec4\(position.xy/)
  assert.match(s.fragmentShader,/schoolYard\(courtyard,metricPane.xy/)
  assert.match(s.fragmentShader,/campusProbe.z\*\(1.-skyAccess\)/)
  assert.match(s.fragmentShader,/onDuty\*contact\*falloff\*aperture/)
 }
})
