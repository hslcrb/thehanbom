import * as T from 'three'
import {school,stadium} from './places.js'

const radius=.11
const post=.06
const reach=2.25
const step=1/240
const {clamp}=T.MathUtils

// The game uses goal-centred coordinates with the first target to the north.
// Origin offset, goal separation and rotation match the two Blender scripts.
const fields={
 campus:{origin:school,x:-12.5,z:35,angle:school.angle+Math.PI/2,
  half:22.5,width:3.5,side:19,ground:.08,bar:2.46},
 stadium:{origin:stadium,x:0,z:0,angle:.1164,
  half:52.5,width:3.66,side:34,ground:.16,bar:2.41}
}

// Use the 12 vertices and 20 face centres of an icosahedron as panel centres.
// Sampling on the sphere keeps the stitches continuous across the UV seam.
function leather(){
 const geo=new T.IcosahedronGeometry(1)
 const vertices=geo.attributes.position
 const corners=new Map(),faces=[]
 for(let i=0;i<vertices.count;i+=3){
  const sum=new T.Vector3()
  for(let j=0;j<3;j++){
   const v=new T.Vector3().fromBufferAttribute(vertices,i+j)
   corners.set(v.toArray().join(','),v)
   sum.add(v)
  }
  faces.push(sum.normalize())
 }
 geo.dispose()
 const panels=[...corners.values(),...faces]
 const w=384,h=192,pixels=new Uint8Array(w*h*4),v=new T.Vector3()
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const a=(x+.5)*Math.PI*2/w,b=(y+.5)*Math.PI/h
  v.set(-Math.cos(a)*Math.sin(b),-Math.cos(b),Math.sin(a)*Math.sin(b))
  let nearest=-2,second=-2,index=0
  for(let k=0;k<panels.length;k++){
   const d=panels[k].dot(v)
   if(d>nearest){second=nearest;nearest=d;index=k}
   else if(d>second)second=d
  }
  const seam=nearest-second
  const color=index<corners.size?[22,39,55]:[243,241,225]
  const shade=(.4+.6*clamp(seam*90,0,1))*(.964+.036*Math.sin(17*x+31*y))
  const i=(y*w+x)*4
  for(let c=0;c<3;c++)pixels[i+c]=color[c]*shade
  pixels[i+3]=255
 }
 const map=new T.DataTexture(pixels,w,h)
 map.colorSpace=T.SRGBColorSpace
 map.generateMipmaps=true
 map.minFilter=T.LinearMipMapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

function contactShadow(){
 const pixels=new Uint8Array(32*32*4)
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const d=((x-15.5)**2+(y-15.5)**2)/256
  pixels[(y*32+x)*4+3]=255*Math.max(0,1-d)**2
 }
 const map=new T.DataTexture(pixels,32,32)
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
 return new T.Mesh(new T.PlaneGeometry(.54,.54).rotateX(-Math.PI/2),material)
}

// A temporary practice net attaches to the two bare frames on the school lawn.
function nets(field){
 const points=[]
 function line(x,y,z,a,b,c){points.push(x,y,z,a,b,c)}
 for(const s of [-1,1]){
  const front=s*field.half,back=front+s*1.8,w=field.width,h=field.bar
  for(let i=0;i<=40;i++){
   const x=(i/20-1)*w
   line(x,h,front,x,h,back);line(x,h,back,x,0,back)
  }
  for(let i=0;i<=14;i++){
   const y=i*h/14
   line(-w,y,back,w,y,back)
   for(const x of [-w,w])line(x,y,front,x,y,back)
  }
  for(let i=1;i<=10;i++){
   const z=front+i*.18*s
   line(-w,h,z,w,h,z)
   for(const x of [-w,w])line(x,h,z,x,0,z)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
 return new T.LineSegments(geo,new T.LineBasicMaterial({color:0xfffafa,transparent:true,opacity:.38,depthWrite:false}))
}

export function football(scene,height){
 const group=new T.Group()
 group.name='Football practice'
 group.visible=false
 scene.add(group)
 const ball=new T.Mesh(new T.SphereGeometry(radius,40,24),new T.MeshStandardMaterial({roughness:.57}))
 ball.name='Football'
 ball.castShadow=ball.receiveShadow=true
 const shadow=contactShadow()
 const net=nets(fields.campus)
 group.add(ball,shadow,net)
 const p=ball.position,v=new T.Vector3(),axis=new T.Vector3(),normal=new T.Vector3()
 let field,score=0,near=false,clock=0,delay=0,scored=false
 function start(site){
  field=fields[site]
  if(!field)throw new Error('Unknown football field')
  if(!ball.material.map){
   ball.material.map=leather()
   ball.material.needsUpdate=true
  }
  const {origin,x,z,angle,ground}=field
  const c=Math.cos(origin.angle),s=Math.sin(origin.angle)
  const cx=origin.x+c*x+s*z,cz=origin.z-s*x+c*z
  group.position.set(cx,height(cx,cz)+ground,cz)
  group.rotation.y=angle
  group.visible=true
  net.visible=site==='campus'
  score=0
  return reset()
 }
 function end(){
  group.visible=false
  field=null
  near=false
 }
 function settle(){
  p.set(0,radius,11-field.half)
  ball.rotation.set(.26,.46,.07)
  v.set(0,0,0)
  delay=0;scored=false
  shade()
 }
 function reset(){
  if(!field)return
  settle()
  clock=0;near=true
  const z=p.z+2
  return [group.position.x+Math.sin(field.angle)*z,group.position.z+Math.cos(field.angle)*z,field.angle,-.29]
 }
 function kick(yaw,pitch){
  if(!field||!near||delay>0)return false
  const turn=yaw-field.angle
  const angle=clamp(.21+(pitch+.29)*.8,.018,.82)
  // Looking down shortens the kick for a controlled dribble.
  const speed=4+16*clamp((pitch+.88)/.46,0,1)
  const horizontal=Math.cos(angle)*speed
  v.set(-Math.sin(turn)*horizontal,speed*Math.sin(angle),-Math.cos(turn)*horizontal)
  near=false
  return true
 }
 function frame(x,y,z){
  normal.set(p.x-x,p.y-y,p.z-z)
  const dist=normal.length()
  if(dist>=radius+post||dist<1e-8)return
  normal.multiplyScalar(1/dist)
  p.addScaledVector(normal,radius+post-dist)
  const approach=normal.dot(v)
  if(approach<0)v.addScaledVector(normal,-1.63*approach)
 }
 function advance(){
  if(delay>0){
   delay-=step
   if(delay<=0){settle();return}
  }
  const before=Math.abs(p.z)
  const {half,width,bar,side}=field
  v.y-=9.81*step
  v.multiplyScalar(1-.009*v.length()*step)
  p.addScaledVector(v,step)
  const horizontal=Math.hypot(v.x,v.z)
  if(horizontal>0){
   axis.set(v.z,0,-v.x).multiplyScalar(1/horizontal)
   ball.rotateOnWorldAxis(axis,step*horizontal/(p.y<radius+.02?radius:.48))
  }
  if(p.y<=radius){
   p.y=radius
   v.y=v.y<-.55?-v.y*.49:0
   if(horizontal>0){
    const loss=Math.max(0,1-2.6*step/horizontal)
    v.x*=loss;v.z*=loss
   }
  }
  const sign=Math.sign(p.z)
  if(Math.abs(Math.abs(p.z)-half)<.2){
   frame(width,clamp(p.y,0,bar),sign*half)
   frame(-width,clamp(p.y,0,bar),sign*half)
   frame(clamp(p.x,-width,width),bar,sign*half)
  }
  // Only count when the entire ball crosses the goal line from the field.
  if(!delay&&before<=half+radius&&Math.abs(p.z)>half+radius){
   scored=Math.abs(p.x)+radius<=width-post&&p.y+radius<=bar-post
   if(scored)score++
   delay=scored?2:1.5
  }
  if(!delay&&Math.abs(p.x)>side+radius)delay=1.5
  if(scored){
   if(Math.abs(p.z)>half+1.7){
    p.z=sign*(half+1.7)
    v.multiplyScalar(.12);v.z*=-.34
   }
   if(Math.abs(p.x)>width-radius){
    p.x=Math.sign(p.x)*(width-radius);v.x*=-.18
   }
  }else if(delay>0){
   v.x*=.955;v.z*=.955
   if(Math.abs(p.z)>half+3){p.z=sign*(half+3);v.z=0}
  }
 }
 function shade(){
  const lift=p.y-radius
  shadow.position.set(p.x,.009,p.z)
  shadow.material.opacity=.62/(1+lift*1.6)
  shadow.scale.setScalar(1+.5*lift)
 }
 function update(dt,player){
  if(!field)return
  clock+=Math.max(0,dt)
  while(clock>=step){advance();clock-=step}
  const c=Math.cos(field.angle),s=Math.sin(field.angle)
  const dx=player.x-group.position.x,dz=player.z-group.position.z
  near=!delay&&p.y<1.12&&v.lengthSq()<100&&Math.hypot(c*dx-s*dz-p.x,s*dx+c*dz-p.z)<=reach
  shade()
 }
 return {start,end,kick,update,reset,get active(){return !!field},get score(){return score},get near(){return near}}
}
