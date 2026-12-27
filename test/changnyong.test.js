import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {changnyong as c,changnyongLift,changnyongBlocked} from '../changnyong.js'

test('Changnyongmun arch exits through the north gap, below a separate walkable landing',async()=>{
 const bytes=readFileSync('public/changnyong.glb')
 const {scene}=await new GLTFLoader().register(()=>({name:'Mock image',loadTexture:async()=>new Texture()}))
  .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 scene.updateMatrixWorld(true)
 const ray=(x,y,z,dx,dy,dz)=>new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz)).intersectObject(scene)[0]
 assert.ok(ray(0,1.7,-12,0,0,1).distance>24)
 assert.ok(ray(3,1.7,-12,0,0,1).distance<7)
 assert.ok(!ray(0,1.7,7.6,1,0,0))
 assert.ok(ray(0,1.7,7.6,-1,0,0).distance<9)
 assert.ok(ray(0,1.7,0,0,1,0).distance>2)
 for(let b=-12;b<=12;b+=.12)assert.ok(!changnyongBlocked(c.x+b,c.z))
 for(let a=0;a<=14;a+=.12)assert.ok(!changnyongBlocked(c.x+7.6,c.z-a))
 assert.ok(changnyongBlocked(c.x+7.6,c.z+10))
 assert.ok(changnyongBlocked(c.x+14,c.z))
 let h=0
 for(let a=17;a>0;a-=.16){
  const z=c.z-a,x=c.x-4.45
  assert.ok(!changnyongBlocked(x,z,h))
  const next=changnyongLift(x,z,h)
  assert.ok(next>=h&&next-h<.18)
  h=next
 }
 assert.equal(h,5.81)
 assert.equal(changnyongLift(c.x-4.45,c.z),0)
})
