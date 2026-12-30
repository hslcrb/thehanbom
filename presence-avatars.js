import * as T from 'three'
import {maxPeople} from './presence-protocol.js'

const palette=[0x21b9a4,0x578dd6,0xd9624f,0x9381e9,0xb34070,0xe99042,0x16818f]
const skin=[0xf7bd95,0xab6546,0xd88e6d,0x7f503e]
const eyeHeight=[0,1.73,1.61,1.61,1.64]
export function meetingSpot(slot){
 // Neighbours in the arrival order can immediately see one another.
 const angle=.16+2*Math.PI*((slot*15)%maxPeople)/maxPeople
 return [-48+4.2*Math.sin(angle),105+4.2*Math.cos(angle),angle]
}

// All visitors use the same two instanced meshes. No downloads or user textures.
export function avatars(){
 const peers=new Map(),group=new T.Group(),part=new T.Object3D(),ink=new T.Color()
 const material=new T.MeshLambertMaterial({emissive:0x17181c})
 function batch(shape,capacity){
  const mesh=new T.InstancedMesh(shape,material,capacity*maxPeople)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.count=0
  group.add(mesh)
  return mesh
 }
 const boxes=batch(new T.BoxGeometry(),18),round=batch(new T.SphereGeometry(.5,12,8),6)
 const target=new T.Vector3(),world=new T.Object3D(),matrix=new T.Matrix4()
 function draw(mesh,color,x,y,z,w,h,d,bend=0){
  part.position.set(x,y,z)
  part.scale.set(w,h,d)
  part.rotation.x=bend
  part.updateMatrix()
  mesh.setMatrixAt(mesh.count,matrix.multiplyMatrices(world.matrix,part.matrix))
  mesh.setColorAt(mesh.count++,ink.setHex(color))
 }
 function person({position,yaw,seed,phase,stride,sitting},far){
  const jacket=palette[seed%palette.length],face=skin[(seed>>4)%skin.length]
  const dark=0x253146,white=0xfff8e9,trim=0xffcd57
  const swing=sitting?0:Math.sin(phase)*stride
  world.position.copy(position)
  world.position.y+=Math.abs(swing)*.045
  world.rotation.y=yaw
  world.updateMatrix()
  draw(boxes,jacket,0,-.46,0,.435,.608,.292)
  draw(round,face,0,-.025,-.018,.411,.434,.414)
  draw(round,dark,0,.084,.02,.448,.327,.451)
  if(far){
   draw(boxes,dark,0,-1.17,0,.37,.846,.21)
   return
  }
  // Knit cap, scarf, two-tone school bag, eyes and shoes.
  draw(round,jacket,0,.176,.012,.468,.27,.479)
  draw(round,trim,0,.316,.012,.102,.102,.102)
  draw(boxes,trim,0,-.207,0,.444,.089,.348)
  draw(boxes,dark,0,-.457,.197,.351,.425,.175)
  draw(boxes,trim,0,-.493,.292,.212,.05,.012)
  for(const side of [-1,1]){
   draw(boxes,0x262338,side*.076,-.02,-.212,.034,.054,.026)
   const a=.48*side*swing,b=-a*.72
   draw(boxes,jacket,.278*side,-.267-.274*Math.cos(b),-.274*Math.sin(b),.139,.55,.166,b)
   draw(round,face,.278*side,-.267-.59*Math.cos(b),-.59*Math.sin(b),.144,.165,.164)
   const x=.108*side
   if(sitting){
    draw(boxes,dark,x,-.746,-.16,.166,.17,.488)
    draw(boxes,dark,x,-.948,-.34,.157,.411,.155)
    draw(boxes,white,x,-1.13,-.394,.18,.119,.29)
   }else{
    draw(boxes,dark,x,-.716-.399*Math.cos(a),-.399*Math.sin(a),.166,.798,.176,a)
    draw(boxes,white,x,-.716-.823*Math.cos(a),-.823*Math.sin(a)-.056,.183,.134,.303,a)
   }
  }
 }
 function update(id,[,area,x,y,z,angle,seated]){
  if(!area){remove(id);return}
  const sitting=!!seated,heading=angle/1000
  target.set(x/100,y/100,z/100)
  if(!sitting)target.y+=1.61-eyeHeight[area]
  const old=peers.get(id)
  if(old?.area===area&&old.sitting===sitting&&old.heading===heading&&old.target.equals(target))return
  moving=true
  if(!old||old.area!==area||old.position.distanceToSquared(target)>25){
   peers.set(id,{position:target.clone(),target:target.clone(),yaw:heading,heading,sitting,
    area,phase:0,stride:0,seed:parseInt(id.slice(0,6),16)})
  }else{
   old.target.copy(target)
   old.heading=heading
   old.sitting=sitting
  }
 }
 // Keep the gym's on-demand renderer idle when nobody is moving.
 let wasVisible=false,moving=false,previousArea
 const eye=new T.Vector3()
 function remove(id){if(peers.delete(id))moving=true}
 function frame(scene,area,camera,dt){
  if(!moving&&area===previousArea&&eye.equals(camera.position))return false
  previousArea=area
  eye.copy(camera.position)
  moving=false
  const damp=1-Math.exp(-dt*19)
  boxes.count=round.count=0
  for(const peer of peers.values()){
   if(peer.area!==area)continue
   const drift=peer.position.distanceTo(peer.target)
   const delta=peer.heading-peer.yaw
   const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
   peer.yaw+=turn*damp
   peer.position.lerp(peer.target,damp)
   peer.phase+=dt*11
   peer.stride+=(Math.min(1,drift*5)-peer.stride)*damp
   moving||=drift>.001||Math.abs(turn)>.001||peer.stride>.01
   const d=peer.position.distanceToSquared(camera.position)
   if(d<1.05*1.05||d>145*145)continue
   person(peer,d>48*48)
  }
  const visible=!!boxes.count
  if(visible){
   if(group.parent!==scene)scene.add(group)
   for(const mesh of group.children)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
  }else group.removeFromParent()
  const dirty=visible||wasVisible
  wasVisible=visible
  return dirty
 }
 return {update,remove,frame}
}
