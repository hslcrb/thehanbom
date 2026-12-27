import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Texture,Triangle,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import calibration from '../classroom-camera.json' with {type:'json'}
import {classBlocked,classroomViews,indoorViews} from '../classroom-layout.js'

const {pose,points,checks}=calibration
const [x,z,h,yaw,pitch,fov]=pose
const width=895,height=512
const camera=new PerspectiveCamera(fov,width/height,.024,14)
camera.position.set(x,h,z)
camera.rotation.set(pitch,yaw,0,'YXZ')
camera.updateMatrixWorld(true)

function residuals(marks){
 const errors=marks.map(([a,b,c,u,v])=>{
  const p=new Vector3(a,c,b).project(camera)
  assert.ok(Math.abs(p.x)<1&&Math.abs(p.y)<1&&Math.abs(p.z)<1)
  return Math.hypot((1+p.x)*width/2-u,(1-p.y)*height/2-v)
 }).sort((a,b)=>a-b)
 const n=errors.length
 return [(errors[Math.floor((n-1)/2)]+errors[Math.floor(n/2)])/2,errors.at(-1)]
}

test('The classroom photograph is approached from a free rear aisle and the fit retains all 14 marks',()=>{
 assert.equal(classBlocked(x,z),false)
 assert.deepEqual(indoorViews.find(v=>v[1]==='class-board')[2],pose)
 const view=classroomViews((...args)=>args).find(v=>v[1]==='class-board')
 assert.equal(view[4],fov)
 assert.equal(view[5],width/height)
 assert.equal(points.length,14)
 const [median,max]=residuals(points)
 assert.ok(median<4&&max<13.1,`fit median ${median}, max ${max} px`)
})

test('The five independent screen, lectern and clock points are reported separately',()=>{
 assert.equal(checks.length,5)
 const [median,max]=residuals(checks)
 assert.ok(median<26&&max<37,`held out median ${median}, max ${max} px`)
})

test('All marks correspond to surfaces in the exported classroom, including the joints between light strips',async()=>{
 const bytes=readFileSync(new URL('../public/classroom.glb',import.meta.url))
 const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 scene.updateMatrixWorld(true)
 const targets=[...points,...checks].map(([a,b,c])=>new Vector3(a,c,b))
 const distances=targets.map(()=>Infinity)
 const triangle=new Triangle(),nearest=new Vector3()
 scene.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.material.name.startsWith('Board'))return
  const {index,attributes:{position}}=mesh.geometry
  const count=index?.count??position.count
  for(let i=0;i<count;i+=3){
   triangle.setFromAttributeAndIndices(position,index?index.getX(i):i,index?index.getX(i+1):i+1,index?index.getX(i+2):i+2)
   triangle.a.applyMatrix4(mesh.matrixWorld)
   triangle.b.applyMatrix4(mesh.matrixWorld)
   triangle.c.applyMatrix4(mesh.matrixWorld)
   targets.forEach((p,k)=>{
    triangle.closestPointToPoint(p,nearest)
    distances[k]=Math.min(distances[k],p.distanceTo(nearest))
   })
  }
 })
 // The two joins are centred in 20 mm gaps between luminous strips.
 distances.forEach((d,i)=>assert.ok(d<.011,`mark ${i} is ${d} m away from the model`))
})
