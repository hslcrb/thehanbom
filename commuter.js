import * as T from 'three'
import {trainPose} from './line-one.js'
import {hwaseoStopDoors} from './hwaseo-stop.js'

export function platformDoors(stations,side){
 const distance=.69*Math.max(0,side)
 const suwon=stations.station
 if(suwon){
  const s=Math.sin(.456),c=Math.cos(.456)
  for(const [name,sign] of [['SuwonSouth',1],['SuwonNorth',-1]]){
   const du=distance*sign,dv=-.0193*du
   suwon.getObjectByName(name).position.set(s*du+c*dv,0,c*du-s*dv)
  }
 }
 hwaseoStopDoors(stations['hwaseo-stop'],Math.max(0,-side))
}

export function commuter(model,height){
 const root=new T.Group()
 const cars=Array.from({length:10},(_,i)=>{
  const name=i===0||i===9?'Front':'Trailer'
  const body=model.getObjectByName(name).clone()
  const pivot=new T.Group()
  pivot.add(body);root.add(pivot)
  if(i===9){
   body.rotation.y=Math.PI
   body.getObjectByName('NorthID').visible=false
   body.getObjectByName('SouthID').scale.setScalar(1)
  }
  if(name==='Trailer')body.getObjectByName('Pantograph').visible=[1,3,6,8].includes(i)
  const inside=body.getObjectByName(name+'Interior')
  const doors=[]
  for(const side of ['Left','Right'])for(const half of ['Fore','Aft']){
   const part=body.getObjectByName(name+side+half)
   doors.push({part,dx:(side==='Left'?-1:1)*(i===9?-1:1),dz:half==='Fore'?-.65:.65})
  }
  body.traverse(o=>{
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   const m=o.material
   if(m.name==='Glazing'){
    m.transparent=true;m.depthWrite=false;m.forceSinglePass=true
    o.castShadow=false
   }
   if(i===9&&(m.name==='Headlamp'||m.name==='Taillamp')){
    o.material=m.clone()
    o.material.emissiveIntensity=m.name==='Taillamp'?2.6:0
   }
  })
  inside.traverse(o=>{
   if(!o.isMesh||!['Steel','Finish'].includes(o.material.name))return
   const m=o.material=o.material.clone()
   m.emissive.set(0xfff9f3)
   m.emissiveMap=m.map
   m.emissiveIntensity=.54
  })
  return {pivot,inside,doors}
 })
 const front=cars[0].pivot
 const beam=new T.SpotLight(0xfff5dc,0,112,.41,.87,1.65)
 beam.position.set(0,1.22,-10)
 beam.target.position.set(0,.12,-38)
 front.add(beam,beam.target)
 const update=(distance,opening,night)=>{
  for(const [i,{pivot,doors,inside}] of cars.entries()){
   const point=trainPose(distance-i*20,height)
   pivot.position.set(point.x,point.y,point.z)
   pivot.rotation.set(point.pitch,point.yaw,0,'YXZ')
   for(const {part,dx,dz} of doors)part.position.z=dz*Math.max(0,opening*dx)
   inside.visible=i<4
  }
  beam.visible=night>.04
  beam.intensity=40+night*650
 }
 return {root,cars,front,update}
}
