import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'
import {stationLocal} from '../station.js'
import {railwaySample} from '../line-one.js'
import {railBridges,seohoBridgeView} from '../rail-bridges.js'

const h=elevation(flattenLakes(new Int16Array(readFileSync('public/heights.bin').buffer)))
const sample=railwaySample(h)
const scene=new T.Scene(),groups=railBridges(scene,h,false)
scene.updateMatrixWorld(true)

test('bridge pivots coincide with the OSM structures and geometry is batched',()=>{
 for(const low of [true,false]){
  const models=low?railBridges(new T.Scene(),h,true):groups
  assert.equal(models.length,2)
  for(const [i,g] of models.entries()){
   const [u,v]=stationLocal(g.position.x,g.position.z)
   assert.ok(Math.abs(u+(i?516.55:1851.755))<.01)
   assert.ok(Math.abs(v-(i?22:89.09))<.01)
   assert.equal(g.children.length,2)
   const [body,mesh]=g.children
   assert.ok(body.isMesh&&mesh.isLineSegments)
   assert.ok(body.geometry.index.count/3<50000)
   for(const obj of [body,mesh])for(const attr of Object.values(obj.geometry.attributes)){
    assert.ok(attr.array.every(Number.isFinite))
    assert.equal(attr.count,obj.geometry.attributes.position.count)
   }
  }
 }
})
test('both structures clear the railhead by 7.4m along each running track',()=>{
 for(const [i,g] of groups.entries()){
  const start=i?490:1848,stop=i?550:1856
  const hits=[0,0,0,0]
  for(let d=start;d<=stop;d++)for(const [track,{x,y,z}] of sample(d).entries()){
   const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,1,0))
   const [hit]=ray.intersectObject(g.children[0])
   if(hit){
    hits[track]++
    assert.ok(hit.distance>=7.4,g.name+' '+d+' '+track+' '+hit.distance)
   }
  }
  assert.ok(hits.every(n=>n>=(i?21:3)))
 }
})
test('Seoho view is at eye level, with uninterrupted headroom under both arches',()=>{
 const [x,z,dy,yaw]=seohoBridgeView
 const g=groups[0]
 const eye=g.worldToLocal(new T.Vector3(x,h(x,z)+dy,z))
 assert.ok(Math.abs(eye.y-1.7)<.03&&Math.abs(eye.z)<1.2)
 assert.ok(Math.sin(yaw-g.rotation.y)>.99)
 for(let x=-49;x<=49;x+=.5){
  const p=g.localToWorld(new T.Vector3(x,.1,0))
  const [hit]=new T.Raycaster(p,new T.Vector3(0,1,0)).intersectObject(g.children[0])
  if(hit)assert.ok(hit.distance>2.4)
 }
})
