import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { stationLocal, station } from '../station.js'
import { railway, railwayClear } from '../tracks.js'
import lines from '../tracks.json' with {type:'json'}

test('mapped approaches avoid the station GLB, bridges and underground rail',()=>{
 const ids=new Set(lines.map(row=>row[0]))
 for(const id of [473928806,625376935])assert.ok(ids.has(id))
 for(const id of [481143129,495631977,481148293,833822469,471664442])assert.ok(!ids.has(id))
 for(const [, ...xy] of lines){
  assert.ok(xy.length>=4&&xy.length%2===0)
  const north=stationLocal(xy[0],xy[1])[0]<0
  for(let i=0;i<xy.length;i+=2){
   const [u,v]=stationLocal(xy[i],xy[i+1])
   assert.ok(north?u<=-220:u>=240)
   assert.ok(Math.abs(v)<=130.01)
   assert.ok(railwayClear(xy[i],xy[i+1]))
  }
 }
 assert.equal(railwayClear(station.x,station.z),false)
})

test('nearby ties follow terrain, then cull with altitude and release geometry',()=>{
 const scene=new Scene(),update=railway(scene,()=>42,true)
 const group=scene.children[0], [,x,z]=lines[0]
 update({x:0,y:44,z:0})
 assert.equal(group.children.length,0)
 update({x,y:44,z})
 const detail=group.getObjectByName('detail')
 const bed=group.getObjectByName('bed')
 assert.ok(detail.visible&&bed.visible&&bed.material.map.isDataTexture)
 detail.geometry.computeBoundingBox()
 const {min,max}=detail.geometry.boundingBox
 assert.ok(Math.abs(max.y-42.312)<.001&&Math.abs(min.y-42.125)<.001)
 let disposed=false
 detail.geometry.addEventListener('dispose',()=>{disposed=true})
 update({x,y:342,z})
 assert.ok(disposed&&bed.visible)
 assert.ok(group.children.every(c=>c.name==='bed'))
 update({x,y:1042,z})
 assert.equal(group.children.length,0)
})
