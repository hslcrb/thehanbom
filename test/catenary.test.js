import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {railwaySample,railOffset,throughTracks} from '../line-one.js'
import tracks from '../tracks.json' with {type:'json'}
import {stationLocal} from '../station.js'
import {catenary} from '../catenary.js'

const sample=railwaySample((x,z)=>40-.001*z)
const withinBridge=d=>(d>=440&&d<=585)||(d>=1835&&d<=1868)

function setup(low){
 const scene=new T.Scene()
 const update=catenary(scene,sample,low)
 function visit(d,h=3){
  const {x,z}=sample(d)[0]
  update(x,z,h)
 }
 return {scene,visit,group:scene.children[0]}
}

test('four staggered contact wires stay aligned along the playable line, including both bridge openings',()=>{
 const {scene,visit}=setup(false)
 for(let d=245;d<=2110;d+=200)visit(d)
 const dists=[[],[],[],[]]
 scene.traverse(o=>{
  if(o.name!=='contact and messenger')return
  const xyz=o.geometry.attributes.position
  for(let i=0;i<xyz.count;i++){
   const x=xyz.getX(i),z=xyz.getZ(i),h=xyz.getY(i)-(40-.001*z+.312)
   const [u,v]=stationLocal(x,z),d=-u
   assert.ok(d>244.99&&d<2110.01)
   if(withinBridge(d))assert.ok(h<6.56)
   if(Math.abs(h-5.2)>.001)continue
   const j=[0,1,2,3].find(k=>Math.abs(railOffset(d,k)-v)<.161)
   assert.notEqual(j,undefined)
   dists[j].push(d)
  }
 })
 for(const stations of dists){
  stations.sort((a,b)=>a-b)
  assert.ok(Math.abs(stations[0]-245)<.001)
  assert.ok(Math.abs(stations.at(-1)-2110)<.001)
  for(let i=1;i<stations.length;i++)assert.ok(stations[i]-stations[i-1]<4.001)
 }
})

test('portal foundations clear the four running lines and stay outside bridges and stations',()=>{
 const {scene,visit}=setup(true)
 for(let d=245;d<=2110;d+=200)visit(d)
 const m=new T.Matrix4(),centre=new T.Vector3(),scale=new T.Vector3()
 // Check all drawn siding segments, including the track that peels away
 // to the east just before Suin-ro.
 const lines=throughTracks(tracks)
 let count=0
 scene.traverse(o=>{
  if(!o.isInstancedMesh)return
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,m)
   assert.ok(m.elements.every(Number.isFinite))
   centre.setFromMatrixPosition(m)
   const [u,v]=stationLocal(centre.x,centre.z),d=-u
   assert.ok(!withinBridge(d))
   if(o.name!=='gantries')continue
   scale.setFromMatrixScale(m)
   if(Math.abs(scale.x-.81)>.001)continue
   const west=railOffset(d)-v,east=v-railOffset(d,3)
   assert.ok(d>244.99&&d<2110.01)
   if(d<=1170)assert.ok(west>(d>=674&&d<1040?10.99:16.99)||east>12.29)
   else assert.ok(Math.max(west,east)>4.44)
   for(const row of lines)for(let k=3;k<row.length;k+=2){
    const x=row[k-2]-centre.x,z=row[k-1]-centre.z
    const dx=row[k]-row[k-2],dz=row[k+1]-row[k-1]
    const t=T.MathUtils.clamp(-(x*dx+z*dz)/(dx*dx+dz*dz||1),0,1)
    assert.ok(Math.hypot(x+t*dx,z+t*dz)>4)
   }
   count++
  }
 })
 assert.equal(count,72)
})

test('distant travel allocates no members, hides close detail, and reuses the same tile on return',()=>{
 const {visit,group}=setup(true)
 visit(1700,1000)
 assert.equal(group.children.length,0)
 visit(1700)
 const tile=group.children.find(t=>t.getObjectByName('fence mesh')?.visible)
 const screens=tile?.getObjectByName('fence mesh')
 assert.ok(screens?.visible)
 const near=tile.getObjectByName('insulators')
 assert.ok(near.isInstancedMesh)
 const count=group.children.length
 visit(1700,189)
 assert.equal(screens.visible,false)
 assert.equal(near.visible,false)
 visit(1700,1000)
 assert.ok(group.children.every(o=>!o.visible))
 visit(1700)
 assert.equal(group.children.length,count)
 assert.equal(tile.getObjectByName('insulators'),near)
 assert.ok(near.visible)
})

test('contact strands continue over the train through both station limits',()=>{
 const {scene,visit}=setup(true)
 for(const d of [5,2230])visit(d)
 let count=0
 scene.traverse(o=>{
  if(o.name!=='station contact wire')return
  const xyz=o.geometry.attributes.position
  for(let i=0;i<xyz.count;i++){
   const x=xyz.getX(i),z=xyz.getZ(i),h=xyz.getY(i)-(40-.001*z+.312)
   const [u,v]=stationLocal(x,z)
   assert.ok(Math.abs(railOffset(-u)-v)<.161)
   assert.ok(Math.abs(h-5.2)<.001)
  }
  count++
 })
 assert.equal(count,2)
})
