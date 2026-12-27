import test from 'node:test'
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
