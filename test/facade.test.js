import test from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {MeshStandardMaterial,ShaderLib} from 'three'
import {schoolWindows} from '../facade.js'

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
   const key=[bay,level,col,upper].join()
   panes.set(key,(panes.get(key)||0)+1)
  }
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
