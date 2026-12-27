import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'
import {stationLocal} from '../station.js'
import tracks from '../tracks.json' with {type:'json'}
import {chainage,railOffset,railPoint,railwaySample,runLength,throughTracks,trainPose} from '../line-one.js'

const h=elevation(flattenLakes(new Int16Array(readFileSync('public/heights.bin').buffer)))
test('four running tracks continue through the two elevated crossings and past both Hwaseo platforms',()=>{
 const paths=throughTracks(tracks)
 for(const [id,...coords] of paths.slice(-4)){
  assert.ok(id>0)
  for(let i=0;i<coords.length;i+=2){
   const [u,v]=stationLocal(coords[i],coords[i+1])
   assert.ok(Math.abs(u+216+2*i)<.0001)
   if(i)assert.ok(Math.hypot(coords[i]-coords[i-2],coords[i+1]-coords[i-1])<4.1)
   if(i===coords.length-2)assert.ok(Math.abs(u+2460)<.0001)
   assert.ok(v>=-27&&v<85)
  }
 }
 const sample=railwaySample(h)
 for(let d=216;d<=2400;d++){
  const a=sample(d)
  for(let i=1;i<4;i++)assert.ok(railOffset(d,i)-railOffset(d,i-1)>3.4)
  for(const p of a)assert.ok(Math.abs(p.y-a[0].y)<.025)
 }
})
test('lead car stops within both platforms and the train fits the full length',()=>{
 assert.ok(runLength>2152.9&&runLength<2153.2)
 assert.equal(chainage(0),170)
 assert.ok(Math.abs(chainage(runLength)-2320)<1e-8)
 for(const [end,min,max,level] of [[0,-47,178.5,34],[runLength,2120,2344,42.75]]){
  for(let i=0;i<10;i++){
   const b=trainPose(end-i*20,h)
   const [u,v]=stationLocal(b.x,b.z)
   assert.ok(-u-8>min&&-u+8<max&&Math.abs(b.y-level-.312)<.001)
   assert.ok(Math.abs(railOffset(-u)-v)<.01)
  }
 }
})
test('grade and curvature are gentle, both bogies follow the rail and articulated ends stay together',()=>{
 let a=trainPose(0,h)
 for(let d=.5;d<=runLength;d+=.5){
  const b=trainPose(d,h)
  assert.ok(Math.abs(b.pitch)<.01&&Math.abs(b.yaw-a.yaw)<.0014)
  const p=railPoint(chainage(d),h)
  assert.ok(Math.abs(p.y-b.y)<.005)
  const c=trainPose(d-20,h)
  assert.ok(Math.hypot(b.x+10*Math.sin(b.yaw)-c.x+10*Math.sin(c.yaw),
                       b.z+10*Math.cos(b.yaw)-c.z+10*Math.cos(c.yaw))<.11)
  a=b
 }
})
