import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {roomOrigin} from '../classroom-layout.js'
import {school,frontageViews,local} from '../places.js'
import {paneFrustum,paneRect,glassDepth,doorRect,doorDepth,windowView,besideWindow} from '../window-view.js'
import {schoolWindows} from '../facade.js'
import {measure} from '../tools/measure.mjs'
import sashes from '../sashes-camera.json' with {type:'json'}

const pivot=new T.Vector3(roomOrigin[0],roomOrigin[2],roomOrigin[1])
const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-school.angle)
const origin=pivot.clone().applyQuaternion(rotation.clone().invert()).add(new T.Vector3(school.x,0,school.z))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b)

test('every glass corner projects to the same texel edge while the visitor moves',()=>{
 const camera=new T.PerspectiveCamera()
 for(const [,slug,[x,z,h]] of frontageViews){
  if(!besideWindow(slug)&&slug!=='entry-close')continue
  const [a,b]=local(x,z)
  const eye=new T.Vector3(a,h,b).sub(pivot)
  const [rect,plane]=besideWindow(slug)?[paneRect,glassDepth]:[doorRect,doorDepth]
  assert.ok(paneFrustum(camera,eye,rect,plane))
  for(const u of [0,.25,.5,1])for(const v of [0,.49,1]){
   const at=new T.Vector3(rect.x+rect.z*u,rect.y+rect.w*v,plane).sub(pivot)
   const behind=at.clone().lerp(eye,-.43)
   const projected=behind.clone().project(camera)
   close(projected.x,2*u-1);close(projected.y,2*v-1)
   assert.ok(Math.abs(projected.z)<1)
   close(projected.unproject(camera).distanceTo(behind),0)
   assert.ok(at.project(camera).z< -1)
  }
 }
 assert.equal(paneFrustum(camera,new T.Vector3()),false)
})

function viewer(slug){
 const [,,[x,z,h,yaw,pitch],,fov]=frontageViews.find(row=>row[1]===slug)
 const camera=new T.PerspectiveCamera(fov,1.6,.16,9000)
 camera.position.set(x,h,z)
 camera.rotation.set(pitch,yaw,0,'YXZ')
 return camera
}
test('the two captures refresh after motion and edits, skip hidden panes, and restore the target',()=>{
 for(const low of [true,false]){
  const initial={},renders=[]
  let target=initial
  const renderer={getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
   render(scene,camera){
    assert.equal(scene,room)
    assert.ok(camera.near>0)
    renders.push(target.texture.name)
   }}
  const room={},layer=windowView(renderer,low)
  const u=layer.uniforms
  const eye=viewer('study-side')
  const draw=(rev=0)=>layer.capture(eye,room,origin,rotation,rev)
  draw();draw()
  assert.deepEqual(renders,['lesson glazing'])
  assert.equal(target,initial)
  assert.equal(u.entryGain.value,0)
  assert.equal(u.lessonGain.value,1)
  eye.rotation.y+=.005;draw()
  assert.equal(renders.length,1)
  eye.position.x+=.1;draw();draw(1)
  assert.equal(renders.length,3)
  eye.position.y+=125;draw()
  assert.equal(u.lessonGain.value,0)
  assert.equal(renders.length,3)
  const door=viewer('entry-close')
  layer.capture(door,room,origin,rotation,1)
  assert.equal(renders.at(-1),'entry glazing')
  assert.equal(u.entryGain.value,1)
  assert.equal(u.lessonGain.value,0)
  layer.hide()
  assert.equal(u.entryGain.value,0)
  renderer.render=()=>{throw Error('interrupted')}
  assert.throws(()=>layer.capture(door,room,origin,rotation,2),/interrupted/)
  assert.equal(target,initial)
 }
})

test('smoked glass and clear transoms receive the same live entrance texture',()=>{
 const lesson=windowView(null,true)
 const scene={children:[{material:{uniforms:{skyMap:{},duskMap:{}}}}],userData:{lesson}}
 for(const name of ['Smoke','Glass','Curtain']){
  const material=new T.MeshStandardMaterial({name})
  schoolWindows(scene,material,true)
  const shader={...T.ShaderLib.standard,uniforms:{}}
  material.onBeforeCompile(shader)
  for(const [name,value] of Object.entries(lesson.uniforms))assert.equal(shader.uniforms[name],value)
  assert.match(shader.fragmentShader,/texture2D\(entryView,uv\)/)
  assert.match(shader.fragmentShader,/texture2D\(lessonView,uv\)/)
 }
})

test('2020 yard camera fits even columns, then projects odd columns independently',()=>{
 const {marks,checks,median,max}=measure(['sashes',800,600,sashes,sashes.labels,sashes.verify])
 assert.equal(marks.length,28)
 assert.equal(checks.length,24)
 assert.equal(median.toFixed(2),'1.80')
 assert.ok(max<3.35)
 const residual=checks.map(m=>m.error).sort((a,b)=>a-b)
 assert.equal(((residual[11]+residual[12])/2).toFixed(2),'1.69')
 assert.ok(residual.at(-1)<2.86)
 for(const [points,parity] of [[marks,0],[checks,1]]){
  assert.equal(new Set(points.map(m=>m.label)).size,points.length)
  for(const m of points)assert.equal(parseInt(m.label.split(' ')[1])%2,parity)
 }
})
