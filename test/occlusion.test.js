import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,MeshStandardMaterial,ShaderLib} from 'three'
import {schoolShade} from '../occlusion.js'
import {schoolWindows} from '../facade.js'

test('the baked floor, ceiling and facade layers fill a 1536 by 2048 WebP',()=>{
 const b=readFileSync(new URL('../public/campus-light.webp',import.meta.url))
 assert.equal(b.toString('ascii',8,16),'WEBPVP8 ')
 assert.equal(b.readUInt16LE(26),1536)
 assert.equal(b.readUInt16LE(28),960+768+320)
})

test('school occlusion preserves window reflections and the previous shader cache partition',()=>{
 const map=new Texture(),shade=schoolShade(map)
 const scene={children:[{material:{uniforms:{skyMap:{},duskMap:{}}}}]}
 const keys=new Set()
 for(const name of ['Glass','Curtain','Brick']){
  const m=new MeshStandardMaterial({name})
  schoolWindows(scene,m,false)
  const key=m.customProgramCacheKey()
  shade(m)
  shade(m)
  const s={...ShaderLib.standard,uniforms:{}}
  m.onBeforeCompile(s)
  assert.equal(s.uniforms.campusLight.value,map)
  assert.equal(map.flipY,false)
  assert.equal(s.fragmentShader.split('uniform sampler2D campusLight;').length,2)
  assert.match(s.vertexShader,/position.z\+8\./)
  assert.match(s.fragmentShader,/reflectedLight.indirectDiffuse\*=/)
  assert.match(s.fragmentShader,/#include <lights_fragment_begin>/)
  if(name!=='Brick')assert.match(s.fragmentShader,/reflectedSky\(outside/)
  assert.equal(m.customProgramCacheKey(),key+'-campus-light')
  keys.add(m.customProgramCacheKey())
 }
 assert.equal(keys.size,3)
})

test('the campus remains usable if the optional light texture is unavailable',()=>{
 const m=new MeshStandardMaterial()
 const original=m.onBeforeCompile
 schoolShade(null)(m)
 assert.equal(m.onBeforeCompile,original)
})
