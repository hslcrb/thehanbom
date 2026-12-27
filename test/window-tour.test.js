import test from 'node:test'
import assert from 'node:assert/strict'
import {frontageViews,local,school} from '../places.js'
import {duration,windowFrame,windowTour} from '../window-tour.js'
import {roomOrigin} from '../classroom-layout.js'

test('the camera reaches each Blender marker and stays south of the 3F wall',()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b)
 for(const [t,slug] of [[0,'study-window'],[7,'study-side'],[16,'study-desks'],[24,'study-window']]){
  const [,,pose,,fov]=frontageViews.find(row=>row[1]===slug)
  const frame=windowFrame(t)
  for(const [i,key] of ['x','z','alt','yaw','pitch','fov'].entries())near(frame[key],[...pose,fov][i])
 }
 assert.equal(duration,24)
 for(let i=0;i<=576;i++){
  const {x,z,alt,yaw,pitch,fov}=windowFrame(i/24)
  const [a,b]=local(x,z)
  assert.ok(b>1.5&&b<7&&a>9.26&&a<18.52)
  const hit=a-b*Math.tan(yaw-school.angle)
  assert.ok(Math.abs(hit-roomOrigin[0])<4.34)
  assert.ok(alt>10.9&&alt<11.6&&fov>45&&fov<66&&pitch<0)
 }
})

test('window playback supports scrubbing, pause, a manual interruption and replay',()=>{
 const button={},seek={},seen=[]
 const tour=windowTour(button,seek,pose=>seen.push(pose))
 button.onclick();tour.update(0)
 assert.deepEqual(seen,[windowFrame(0)])
 assert.equal(seek.hidden,false)
 tour.update(7);tour.toggle()
 tour.update(2)
 assert.deepEqual(seen.at(-1),windowFrame(7))
 seek.value='16';seek.oninput();tour.update(.5)
 assert.deepEqual(seen.at(-1),windowFrame(16))
 tour.toggle();tour.update(8.1)
 assert.equal(tour.active,false)
 assert.equal(seek.hidden,true)
 assert.deepEqual(seen.at(-1),windowFrame(24))
 tour.start();tour.update(2);tour.stop();tour.update(1)
 assert.deepEqual(seen.at(-1),windowFrame(2))
})
