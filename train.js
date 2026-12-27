import * as T from 'three'
import {trainDisplays} from './train-displays.js'
import {commuter,platformDoors} from './commuter.js'
import {runLength} from './line-one.js'
import {advance,doorSide,newTrip} from './train-motion.js'

const views=['train','train-car','train-window','train-front','train-air','train-door']
export const trainView=hash=>views.indexOf(hash.slice(1))
const $=id=>document.getElementById(id)
const clamp=T.MathUtils.clamp
const text=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}

export function railService(scene,loader,height,stations,viewAngle,exit){
 let train,displays,trip,waiting=false,running=false,serial=0
 let tilt,spin,view,rate,paused,power
 const journey=$('rail'),button=$('train'),camera=$('rail-view')
 const pause=$('rail-pause'),control=$('rail-control'),stop=$('rail-seek')
 function reset(i){
  spin=tilt=0
  camera.selectedIndex=view=i
  viewAngle([71,67,56,56,50,63][view],1.18)
  history.replaceState(null,'','#'+views[view])
 }
 function jump(i){
  trip=newTrip(i)
  stop.selectedIndex=0
  power=0
 }
 const switchView=()=>reset((view+1)%views.length)
 camera.onchange=()=>{reset(camera.selectedIndex);camera.blur()}
 stop.onchange=()=>{if(stop.value)jump(+stop.value);stop.blur()}
 function togglePause(){
  if(trip.arrived&&trip.opened===1){jump(0);paused=false}
  else paused=!paused
 }
 pause.onclick=togglePause
 $('rail-rate').onclick=()=>{rate=rate===1?3:rate===3?6:1}
 control.onclick=()=>{trip.manual=!trip.manual;power=0}
 for(const [id,a] of [['accelerate',1],['slow',-1]]){
  const key=$(id)
  key.onpointerdown=e=>{key.setPointerCapture(e.pointerId);power=a}
  key.onlostpointercapture=()=>{if(power===a)power=0}
 }
 window.addEventListener('blur',()=>{power=0})
 $('rail-exit').onclick=()=>exit(trip.distance>runLength/2)
 function leave(){
  serial++
  if(waiting)$('driveinfo').hidden=true
  waiting=false
  if(!running)return
  running=false
  train.root.visible=false
  platformDoors(stations,0)
  document.body.classList.remove('onrail')
  button.classList.remove('on')
  button.setAttribute('aria-pressed','false')
  journey.hidden=true
  if(trainView(location.hash)>=0)history.replaceState(null,'',location.pathname+location.search)
 }
 async function start(view=0){
  const token=++serial
  waiting=true
  text('driveinfo','1호선 전동차를 불러오는 중…')
  $('driveinfo').hidden=false
  try{
   if(!train){
    const model=await loader.loadAsync('/commuter.glb')
    if(token!==serial)return
    train=commuter(model.scene,height)
    displays=trainDisplays(train)
    scene.add(train.root)
   }
   running=true;paused=false;rate=1
   train.root.visible=true
   jump(0);reset(view)
   $('driveinfo').hidden=true
   document.body.classList.add('onrail')
   button.classList.add('on')
   button.setAttribute('aria-pressed','true')
   $('fly').classList.remove('on')
   $('fly').setAttribute('aria-pressed','false')
   journey.hidden=false
   text('place','1호선 수원역 → 화서역')
  }catch(e){
   if(token!==serial)return
   console.error(e)
   text('driveinfo','전동차를 불러오지 못했습니다. 전철을 다시 눌러 주세요.')
  }finally{if(token===serial)waiting=false}
 }
 function info(){
  const remaining=runLength-trip.distance
  let label=trip.protection?'정차 제동':trip.manual?'수동 운전':'자동 운전'
  if(trip.arrived)label=trip.opened?'화서 · 왼쪽 문':'화서역 도착'
  else if(trip.wait)label=trip.wait>1.5?'수원 · 오른쪽 문':'출입문 닫힘'
  else if(!trip.manual&&remaining<247)label='화서역 진입'
  text('rail-state',label)
  text('rail-kph',Math.round(trip.speed*3.6)+' km/h')
  text('rail-left',Math.round(remaining)+' m')
  $('rail-progress').value=trip.distance/runLength
  text('rail-rate',rate+'×')
  text('rail-pause',trip.arrived&&trip.opened===1?'다시 탑승':paused?'계속':'정지')
  text('rail-control',trip.manual?'자동으로':'수동으로')
  text('rail-exit',trip.distance>runLength/2?'화서역 하차':'수원역 하차')
 }
 const eye=new T.Vector3(),rotation=new T.Quaternion(),rot=new T.Euler(0,0,0,'YXZ')
 function update(dt,acceleration,cam){
  // Hold at the station while its GLB loads, including deep links.
  if(!paused&&dt&&(!trip.wait||stations.station||stations.unavailable))advance(trip,dt*rate,power||acceleration)
  const side=doorSide(trip)
  train.update(trip.distance,side,scene.userData.night.value)
  platformDoors(stations,side)
  displays(trip)
  info()
  let angle=0,pitch=0
  let at=train.front
  if(view===0){
   eye.set(.3,2.74,-8.48)
   pitch=-.17
  }else if(view===1){
   at=train.cars[1].pivot
   eye.set(.22,2.67,6.7)
   pitch=-.113;angle=.025
  }else if(view===2||view===5){
   // Stand just inside the second car. Look across the sliding door
   // towards the boarding side at Suwon and the exit side at Hwaseo.
   at=train.cars[1].pivot
   const left=T.MathUtils.smoothstep(trip.distance,1040,1120)
   if(view===2)eye.set(.77*(1-2*left),2.46,-.07)
   else eye.set(.33-.66*left,2.53,-2.25)
   pitch=-.042;angle=(2*left-1)*1.49
  }else if(view===3){
   const x=T.MathUtils.lerp(-3.51,3.6,T.MathUtils.smoothstep(trip.distance,runLength-413,runLength-331))
   eye.set(x,2.77,-17)
   angle=Math.atan2(x,-11)
   pitch=-.071
  }else{
   // Look along the track from above the adjacent running lines.
   // The lower western angle puts the train behind the park treetops.
   at=train.cars[4].pivot
   eye.set(21,91,-155)
   angle=Math.atan2(21,-155)
   pitch=-.61
  }
  cam.position.copy(eye).applyQuaternion(at.quaternion).add(at.position)
  cam.quaternion.copy(at.quaternion).multiply(rotation.setFromEuler(rot.set(pitch+tilt,angle+spin,0)))
  return {alt:eye.y+.312,yaw:cam.rotation.y}
 }
 return {start,leave,switchView,togglePause,update,
  rotate(dx,dy){spin-=dx*.004;tilt=clamp(tilt-dy*.004,-1,1.13)},
  get active(){return running},get pending(){return waiting},
  get pace(){return paused?0:rate},get nearHwaseo(){return trip.distance>runLength/2}}
}
