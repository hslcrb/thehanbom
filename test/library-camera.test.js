import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {measure} from '../tools/measure.mjs'
import gallery from '../library-camera.json' with {type:'json'}
import {libraryViews,libraryAngle,libraryBase} from '../library-path.js'
import {starfieldLocal} from '../starfield.js'
import {Raycaster,Vector3,Texture} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

const data=readFileSync(new URL('../public/library.glb',import.meta.url))
const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
const loader=new GLTFLoader().register(()=>({name:'Atlas',loadTexture:async()=>new Texture()}))
const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
scene.updateMatrixWorld()
const close=(x,y,limit=1e-6)=>assert.ok(Math.abs(x-y)<limit,`${x} vs ${y}`)
test('6F gaming camera recovers the source pose and reproduces the published pixel errors',()=>{
 const [,slug,[x,z,h,yaw,pitch],,fov,aspect]=libraryViews[0]
 assert.equal(slug,'library')
 const [east,north]=starfieldLocal(x,z)
 const pose=[east,-north,h-libraryBase,yaw-libraryAngle,pitch,fov]
 pose.forEach((n,i)=>close(n,gallery.pose[i]))
 close(aspect,743/557)
 const {median,max,marks,checks}=measure([slug,743,557,{...gallery,pose},gallery.labels,gallery.verify])
 const err=list=>list.map(m=>m.error).sort((a,b)=>a-b)
 const stairs=err(marks.slice(0,6)),shelves=err(marks.slice(6))
 assert.equal(marks.length,18)
 close(median,11.18,.005)
 close(max,31.29,.005)
 close((stairs[2]+stairs[3])/2,14.96,.005)
 close((shelves[5]+shelves[6])/2,9.23,.005)
 assert.equal(checks.length,5)
 close(err(checks)[2],16.60,.005)
 close(err(checks).at(-1),35.59,.005)
})
test('the gallery overlooks the staircase and folded shelves without a sculpture blocking a mark',()=>{
 const [x,z,h]=gallery.pose
 const eye=new Vector3(x,h,z)
 for(const [group,delta] of [[gallery.points,.101],[gallery.checks,.18]]){
  for(const [x,z,h] of group){
   const v=new Vector3(x,h,z).sub(eye),len=v.length()
   const ray=new Raycaster(eye,v.normalize(),0,len+.3)
   const hit=ray.intersectObject(scene).find(({object:o})=>!o.material.name.endsWith('Glass'))
   assert.ok(hit&&hit.distance>len-delta,`${x},${z},${h} blocked by ${hit?.object.material.name}`)
   if(group===gallery.checks){
    assert.equal(hit.object.material.name,'ReadingLight')
    close(len-hit.distance,.163,.012)
   }
  }
 }
})
test('daylight reaches four galleries through a gridded roof and fourteen suspended globes',()=>{
 assert.equal(doc.meshes.filter(o=>o.name.startsWith('Suspended globe ')).length,14)
 assert.equal(doc.meshes.filter(o=>o.name.startsWith('Library gallery ')).length,4)
 assert.ok(doc.materials.some(m=>m.name==='AtriumSky'&&m.emissiveFactor[2]>0))
 assert.ok(doc.images.length>=19)
 const faces=doc.meshes.flatMap(m=>m.primitives).reduce((n,p)=>n+doc.accessors[p.indices].count/3,0)
 assert.ok(faces>130000&&faces<165000)
 assert.ok(data.length<16*1024*1024)
})
