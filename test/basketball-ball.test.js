import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {basketballBall} from '../basketball-ball.js'
import {basketballCourt} from '../basketball-physics.js'

for(const low of [false,true]){
 const ball=basketballBall(low),geo=ball.geometry
 const {position,normal,color}=geo.attributes
 const mode=low?'compact':'full'
 test(mode+' basketball is a single centred 24 cm mesh with outward faces and normals',()=>{
  assert.ok(ball.isMesh&&ball.position.length()===0&&ball.children.length===0)
  assert.equal(geo.parameters.radius,basketballCourt.radius)
  assert.equal(geo.boundingSphere.radius,.12)
  assert.equal(geo.boundingSphere.center.length(),0)
  assert.ok(geo.index.count/3<(low?9000:19000))
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  let min=1,max=0
  for(let i=0;i<position.count;i++){
   a.fromBufferAttribute(position,i)
   b.fromBufferAttribute(normal,i)
   assert.ok(Math.abs(b.length()-1)<.00001)
   assert.ok(a.dot(b)>.093)
   min=Math.min(min,a.length())
   max=Math.max(max,a.length())
  }
  assert.ok(Math.abs(max-.12)<1e-7&&Math.abs(min-.11864)<1e-7)
  for(let i=0;i<geo.index.count;i+=3){
   a.fromBufferAttribute(position,geo.index.getX(i))
   b.fromBufferAttribute(position,geo.index.getX(i+1))
   c.fromBufferAttribute(position,geo.index.getX(i+2))
   if(b.sub(a).cross(c.sub(a)).dot(a)<=0)assert.fail('degenerate or reversed face')
  }
 })
 test(mode+' dark curved ribs are recessed and the wrap is continuous',()=>{
  const {widthSegments:w,heightSegments:h}=geo.parameters
  const a=new T.Vector3(),b=new T.Vector3()
  for(let i=0;i<=h;i++)for(const attr of [position,normal,color]){
   a.fromBufferAttribute(attr,i*(w+1))
   b.fromBufferAttribute(attr,i*(w+1)+w)
   assert.ok(a.distanceTo(b)<1e-5)
  }
  // Non-equatorial sections meet the upright channel once and both
  // bowed channels farther apart as they approach the opposite side.
  let last=0
  for(const fraction of [.5,.66,.83,1]){
   const col=Math.round(w*.25*fraction),dark=[]
   let inRubber=false
   for(let i=0;i<=h;i++){
    const k=i*(w+1)+col
    if(Math.abs(position.getX(k))>.095)continue
    if(color.getX(k)<.05){
     if(!inRubber)dark.push(position.getX(k))
     inRubber=true
     assert.ok(a.fromBufferAttribute(position,k).length()<.1194)
    }else inRubber=false
   }
   assert.equal(dark.length,3)
   assert.ok(dark[0]>last&&Math.abs(dark[1])<.003&&dark[2]<-.022)
   last=dark[0]
  }
  assert.ok(last>.08)
 })
 test(mode+' grain is anchored to object coordinates and rotates with the normal matrix',()=>{
  const shader={...T.ShaderLib.standard,uniforms:{}}
  assert.ok(ball.material.isMeshStandardMaterial&&ball.material.vertexColors)
  assert.equal(ball.material.metalness,0)
  ball.material.onBeforeCompile(shader)
  const texture=shader.uniforms.grip.value
  assert.equal(texture.image.width,low?96:192)
  assert.ok(texture.generateMipmaps)
  assert.equal(texture.wrapS,T.RepeatWrapping)
  assert.match(shader.vertexShader,/gripPoint=position/)
  assert.match(shader.vertexShader,/normalMatrix/)
  assert.match(shader.fragmentShader,/roughnessFactor\+=/)
  assert.match(shader.fragmentShader,/normal=normalize\(normal\+cover/)
  assert.match(shader.fragmentShader,/#include <lights_fragment_begin>/)
  let released=0
  texture.addEventListener('dispose',()=>released++)
  ball.material.dispose()
  assert.equal(released,1)
 })
}
