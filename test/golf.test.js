import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,Vector3,PerspectiveCamera} from 'three'
import {golf,golfBlocked,golfClear,golfView} from '../golf.js'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url))
const bytes=read('heights.bin')
const height=elevation(flattenLakes(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)))
const outline=[[646.97,-695.26],[726.30,-735.49],[772.83,-612.65],[731.71,-590.75]]

test('range perimeter blocks walking without closing the adjacent paths or plots',()=>{
 for(const [x,z] of [...outline,[716,-664]]){
  assert.ok(golfBlocked(x,z))
  assert.ok(golfClear(x,z))
 }
 for(const [x,z] of [golfView,[660,-670],[768,-672],[695,-628],[750,-590]]){
  assert.ok(!golfBlocked(x,z))
 }
 for(const [,,a,b,c,d] of JSON.parse(read('farmland.json')).rows){
  for(const t of [0,.5,1])assert.ok(!golfClear((a+(c-a)*t)/10,(b+(d-b)*t)/10))
 }
 for(const file of ['infill.json','suwon.json'])for(const poly of JSON.parse(read(file))){
  if(!(poly[0]>0))continue
  for(let i=1;i<poly.length;i+=2)assert.ok(!golfBlocked(poly[i],poly[i+1]))
 }
})

test('both mesh levels follow the DEM and stay inside the tree exclusion area',()=>{
 const root=golf(new Scene(),height)
 for(const {object} of root.levels){
  const net=object.getObjectByName('방구망')
  assert.ok(net.receiveShadow&&net.material.transparent&&!net.material.depthWrite)
  assert.ok(net.material.alphaMap.generateMipmaps)
  assert.ok(object.getObjectByName('철탑과 타석').castShadow)
  for(const m of object.children){
   const g=m.geometry
   for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
   const vertex=i=>new Vector3().fromBufferAttribute(g.attributes.position,g.index.getX(i)).add(root.position)
   for(let i=0;i<g.index.count;i+=3){
    const a=vertex(i),b=vertex(i+1),c=vertex(i+2)
    for(const p of [a,b,c,a.clone().add(b).add(c).divideScalar(3)]){
     assert.ok(golfClear(p.x,p.z))
     if(m.name==='인조 잔디'){
      const offset=p.y-height(p.x,p.z)
      assert.ok(offset>.04&&offset<.35)
     }
    }
   }
  }
 }
})

test('the photo viewpoint sees the lattice and distant views use a much cheaper silhouette',()=>{
 const root=golf(new Scene(),height,true),camera=new PerspectiveCamera(58,16/9,.16,24000)
 const [x,z,h,yaw,pitch]=golfView
 camera.position.set(x,height(x,z)+h,z)
 camera.rotation.set(pitch,yaw,0,'YXZ')
 camera.updateMatrixWorld()
 root.updateMatrixWorld()
 root.update(camera)
 assert.equal(root.getCurrentLevel(),0)
 const center=root.position.clone().add(new Vector3(0,16,0)).project(camera)
 assert.ok(Math.abs(center.x)<.2&&Math.abs(center.y)<.2)
 camera.position.set(-99,65,170)
 camera.updateMatrixWorld()
 root.update(camera)
 assert.equal(root.getCurrentLevel(),1)
 const [close,far]=root.levels.map(({object})=>object.children.reduce((n,m)=>n+m.geometry.index.count/3,0))
 assert.ok(far<close/5&&far<2000&&close<18000)
})
