import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {city} from '../city.js'
import {facade} from '../facade.js'

function compile(material){
 const shader={...T.ShaderLib.lambert,uniforms:{}}
 material.onBeforeCompile(shader)
 return shader
}

function block(x){
 return [64,x,190,x+29,190,x+29,212,x,212,x,190]
}

function setup(t){
 t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
 const scene=new T.Scene()
 const row=block(4150),night={value:0}
 scene.userData.night=night
 const sky=new T.Mesh(new T.BoxGeometry(),new T.ShaderMaterial({
  uniforms:{skyMap:{value:null},duskMap:{value:null},night}
 }))
 scene.add(sky)
 const tick=city(scene,()=>14,[row],new Map([[row,0]]),new Map([[row,20]]),true)
 const at=x=>{
  tick({x,z:200},1000,true)
  const meshes=scene.children.filter(m=>m!==sky&&m.visible)
  assert.equal(meshes.length,1)
  return meshes[0]
 }
 return {scene,at,night}
}

test('clock and filtered light map survive both directions of the tower handoff',t=>{
 const {at,night}=setup(t)
 const far=at(0),outer=compile(far.material)
 assert.equal(far.name,'수원 원경')
 night.value=.68
 const near=at(4120),inner=compile(near.material)
 const oldUV=near.geometry.attributes.uv.array.slice()
 assert.equal(near.geometry.attributes.band.getX(0),0)
 assert.equal(near.geometry.attributes.uv.getY(1),10)
 for(const shader of [outer,inner]){
  assert.equal(shader.uniforms.windowNight,night)
  assert.equal(shader.uniforms.windowNight.value,.68)
  assert.equal(shader.uniforms.windowMap.value,outer.uniforms.windowMap.value)
  assert.match(shader.vertexShader,/cityPoint=position;/)
  assert.match(shader.fragmentShader,/if\(windowNight>0\.\)/)
  assert.match(shader.fragmentShader,/n\.y>max\(n\.x,n\.z\)/)
  assert.match(shader.fragmentShader,/textureGrad\(windowMap/)
  assert.match(shader.fragmentShader,/towerFog/)
 }
 assert.match(inner.fragmentShader,/opening\*\(1\.-rail\)\*\(1\.-frame\)/)
 assert.match(inner.fragmentShader,/cityLight\(lowPass\*visibility\)/)
 assert.match(outer.fragmentShader,/cityLight\(1\.\)/)
 assert.equal(inner.uniforms.night,night)
 night.value=1
 assert.equal(at(0),far)
 night.value=0
 const rebuilt=at(4120)
 assert.deepEqual(rebuilt.geometry.attributes.uv.array,oldUV)
 assert.equal(rebuilt.material,near.material)
 assert.equal(inner.uniforms.windowNight.value,0)
 assert.equal(outer.uniforms.windowNight.value,0)
})

test('window map has dark gaps and independent, mip-filterable warm and cool cohorts',t=>{
 const {at}=setup(t)
 const {value:map}=compile(at(0).material).uniforms.windowMap
 assert.ok(map.isDataTexture&&map.generateMipmaps)
 assert.equal(map.minFilter,T.LinearMipmapLinearFilter)
 assert.equal(map.magFilter,T.LinearFilter)
 assert.equal(map.wrapS,T.RepeatWrapping)
 assert.equal(map.wrapT,T.RepeatWrapping)
 assert.equal(map.colorSpace,T.NoColorSpace)
 assert.equal(map.premultiplyAlpha,false)
 const {width,height,data}=map.image
 assert.ok(data.byteLength<=512*1024)
 const counts=[0,0,0,0]
 let cores=0
 for(let x=0;x<width;x+=8){
  let active=0
  for(let y=0;y<height;y+=8){
   const channels=new Set()
   for(let v=0;v<8;v++)for(let u=0;u<8;u++){
    const i=4*((y+v)*width+x+u)
    for(let c=0;c<4;c++){
     if(!data[i+c])continue
     assert.ok(v>0&&v<7&&u>0&&u<7,'light leaked through a wall')
     channels.add(c)
    }
   }
   assert.ok(channels.size<=1,'each room has a single switch and colour')
   for(const c of channels){counts[c]++;active++}
  }
  if(active===0)cores++
 }
 const rooms=width*height/64,lit=counts.reduce((a,b)=>a+b)
 assert.ok(cores>0&&cores<width/16)
 assert.ok(counts.every(n=>n>lit*.1))
 assert.ok(lit>rooms*.15&&lit<rooms*.5)
})

test('a standalone daytime facade stays dark and does not inherit another scene’s clock',t=>{
 const {at,night}=setup(t)
 night.value=1
 const active=compile(at(4120).material)
 const day=new T.Scene(),unlit=compile(facade(day))
 assert.equal(unlit.uniforms.windowNight.value,0)
 assert.equal(active.uniforms.windowNight.value,1)
 assert.equal(active.uniforms.windowMap.value,unlit.uniforms.windowMap.value)
 assert.equal(day.userData.night,undefined)
})
