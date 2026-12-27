import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {roomRenderer} from '../classroom-render.js'
import {desks,indoorViews} from '../classroom-layout.js'
import {school,spots} from '../places.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,String([a,b]))
test('room renderer uses the outside camera, opens two bays and restores the campus',async t=>{
 const loader=new GLTFLoader().register(()=>({name:'no browser',loadTexture:async()=>new T.Texture()}))
 const file=readFileSync('public/classroom.glb')
 const {scene:group}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
 const digits=[]
 const noop=()=>{}
 const fake={fillText:text=>digits.push(text),fillRect:noop,save:noop,restore:noop,
  translate:noop,scale:noop,createRadialGradient:()=>({addColorStop:noop})}
 globalThis.document={createElement:()=>({getContext:()=>fake})}
 t.after(()=>{delete globalThis.document})
 const campus=new T.Group(),wall=new T.Mesh()
 campus.add(wall)
 campus.position.set(school.x,42,school.z)
 campus.rotation.y=school.angle
 let roomCam,interior
 const renderer={autoClear:true,clearDepth:noop,render(scene,cam){roomCam=cam;interior=scene}}
 const view=roomRenderer(group,campus,renderer,true,new T.Texture())
 view.enable(true)
 assert.ok(renderer.localClippingEnabled)
 assert.equal(wall.material.clippingPlanes.length,1)
 assert.ok(wall.material.clippingPlanes[0].distanceToPoint(view.origin)<0)
 const materials={},batches=[],curtains=[]
 group.traverse(o=>{
  if(o.isMesh)materials[o.material.name]=o.material
  if(o.isInstancedMesh)batches.push(o)
  if(o.name.startsWith('Curtain')&&o.parent===group)curtains.push(o)
 })
 assert.equal(batches.length,8)
 for(const mesh of batches){
  assert.equal(mesh.count,desks.length)
  for(let i=0;i<mesh.count;i++){
   const matrix=new T.Matrix4()
   mesh.getMatrixAt(i,matrix)
   close(matrix.elements[12],desks[i][0]); close(matrix.elements[14],desks[i][1])
  }
 }
 assert.equal(curtains.length,4)
 const cam=new T.PerspectiveCamera(59,1.47,.16,24000)
 for(const [,slug,[x,z,eye,yaw,pitch]] of indoorViews){
  const [east,south,level,angle,tilt]=spots.find(s=>s[1]===slug)[2]
  cam.position.set(east,level+42,south)
  cam.rotation.set(tilt,angle,0,'YXZ')
  view.render(cam)
  close(roomCam.position.x,x);close(roomCam.position.y,eye);close(roomCam.position.z,z)
  close(roomCam.quaternion.angleTo(new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,0,'YXZ'))),0)
  close(cam.aspect,roomCam.aspect);close(cam.fov,roomCam.fov)
  assert.equal(renderer.autoClear,true)
 }
 const sun=new T.DirectionalLight()
 view.update(2,[870,{x:0,y:.92,z:.4,altitude:64}],sun,true,true)
 assert.ok(curtains.every(o=>o.scale.x>.98))
 assert.ok(materials.RoomLight.emissiveIntensity>0)
 view.update(2,[1230,{x:1,y:-.2,z:-.1,altitude:-10}],sun,false,false)
 assert.deepEqual(digits,['14:30','20:30'])
 close(group.getObjectByName('RoomHour').rotation.z,1230*Math.PI/360)
 assert.ok(curtains.every(o=>o.scale.x<.23))
 assert.equal(materials.BoardLight.emissiveIntensity,0)
 assert.ok(interior.children.filter(o=>o.isPointLight).every(o=>!o.intensity))
 view.enable(false)
 assert.equal(wall.material.clippingPlanes,null)
 assert.equal(renderer.localClippingEnabled,false)
})

test('the school walk reveals the north windows, moves both leaves and preserves the exterior wings',async t=>{
 const loader=new GLTFLoader().register(()=>({name:'no browser',loadTexture:async()=>new T.Texture()}))
 async function scene(name){
  const bytes=readFileSync('public/'+name+'.glb')
  return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene
 }
 const [group,hall]=await Promise.all(['classroom','passage'].map(scene))
 const noop=()=>{}
 const fake={fillText:noop,fillRect:noop,save:noop,restore:noop,
  translate:noop,scale:noop,createRadialGradient:()=>({addColorStop:noop})}
 globalThis.document={createElement:()=>({getContext:()=>fake})}
 t.after(()=>{delete globalThis.document})
 const campus=new T.Group(),wall=new T.Mesh()
 campus.add(wall)
 campus.position.set(school.x,42,school.z)
 campus.rotation.y=school.angle
 campus.updateMatrixWorld(true)
 const renderer={autoClear:true,clearDepth:noop}
 const view=roomRenderer(group,campus,renderer,true,new T.Texture(),hall,new T.Texture())
 view.enable(true)
 const clipped=(x,z)=>wall.material.clippingPlanes.every(p=>p.distanceToPoint(campus.localToWorld(new T.Vector3(x,5,z)))<0)
 assert.ok(wall.material.clipIntersection)
 for(const z of [0,-10,-11.2,-19.85])assert.ok(clipped(0,z))
 for(const [x,z] of [[0,-21],[0,2],[34,-11],[-34,-11]])assert.ok(!clipped(x,z))
 const sun=new T.DirectionalLight()
 const left=group.getObjectByName('ClassDoorWest'),right=group.getObjectByName('ClassDoorEast')
 for(const [u,v] of [[1,0],[.7,0],[0,1],[0,0]]){
  view.update(.1,[865,{x:0,y:.92,z:.4,altitude:64}],sun,true,false,[u,v])
  close(left.position.x,1.205*u);close(right.position.x,-1.205*v)
 }
 const cam=new T.PerspectiveCamera()
 let direction
 renderer.render=(indoor,eye)=>{
  const light=indoor.children.find(o=>o.isDirectionalLight&&o.castShadow)
  const ray=light.position.clone().sub(light.target.position)
  if(!direction)direction=ray
  close(direction.distanceTo(ray),0)
  const local=eye.position.clone().sub(hall.position)
  close(local.x,1.12);close(local.z,-7.47)
 }
 cam.position.copy(campus.localToWorld(new T.Vector3(1.12,8,-7.47)))
 // The screenshot button redraws without another update.
 view.render(cam);view.render(cam)
 view.enable(false)
 assert.equal(wall.material.clipIntersection,false)
 assert.equal(wall.material.clippingPlanes,null)
})
