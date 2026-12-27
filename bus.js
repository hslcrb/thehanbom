import * as T from 'three'
import {nightDrive,busLenses} from './night-drive.js'
import {buildLine,busTrip,platforms} from './bus-line.js'
import {landing,local,school} from './places.js'
import {underpassCameraHeight} from './streetside.js'

const $=id=>document.getElementById(id)
const clamp=T.MathUtils.clamp
export function placeBus(group,bus,height){
 const c=Math.cos(bus.yaw),s=Math.sin(bus.yaw)
 const ground=(a,d)=>height(bus.x+c*a+s*d,bus.z-s*a+c*d)
 const left=ground(-1,-2.7)+ground(-1,2.7),right=ground(1,-2.7)+ground(1,2.7)
 const front=ground(-1,-2.7)+ground(1,-2.7)
 const rear=left+right-front
 group.position.set(bus.x,(left+right)/4+.024,bus.z)
 group.rotation.set(Math.atan((front-rear)/10.8),bus.yaw,Math.atan((right-left)/4),'YXZ')
 for(const id of ['FL','FR','RL','RR']){
  const wheel=group.getObjectByName('tyre_'+id)
  wheel.rotation.set(bus.roll,id[0]==='F'?bus.steer:0,0,'YXZ')
 }
 for(const name of ['front','rear'])for(const side of ['A','B']){
  const leaf=group.getObjectByName(name+side)
  const w=name==='front'?1.192:1.347,centre=name==='front'?4.338:-.238
  // The two leaves move out from the body and then clear the opening.
  leaf.position.x=1.223+.133*Math.sin(Math.min(1,bus.doors*4)*Math.PI/2)
  leaf.position.z=-centre+(side==='A'?1:-1)*w*(.25+.49*clamp((bus.doors-.22)/.78,0,1))
 }
}

// Stay on the platform, clear of the map's physical stop sign. Face the
// destination when it is across the road or set back from the pavement.
export function alight(stop,bus,blocked){
 const s=Math.sin(bus.yaw),c=Math.cos(bus.yaw)
 const free=(x,z)=>!blocked(x,z)&&Math.hypot(x-stop.x,z-stop.z)>1.1&&
  (x-bus.x)*c-(z-bus.z)*s>1.95
 const pos=landing(stop.x+1.85*s+.52*c,stop.z+1.85*c-.52*s,(x,z)=>!free(x,z))
 if(!pos)return null
 const target={'02084':[-55,68],'02831':[165,280],'03196':[2725.46,-692.75]}[stop.id]
 const yaw=target?Math.atan2(pos[0]-target[0],pos[1]-target[1]):bus.yaw-Math.PI/2
 return {pos,yaw}
}

// Relative to the vehicle, forward is negative Z. The longer check
// ahead lets the bus yield to a pedestrian crossing the lane.
export function inBusPath(bus,x,z,ahead=0){
 const dx=x-bus.x,dz=z-bus.z,c=Math.cos(bus.yaw),s=Math.sin(bus.yaw)
 const forward=-dx*s-dz*c
 return Math.abs(dx*c-dz*s)<1.53&&forward> -5.78&&forward<5.78+ahead
}

// Check the whole camera arm. The near end passes under the new canopies
// before the first building probe, even if the camera itself is outside.
// Ease in over the metre around each roof so the bus stays in view on exit.
const canopies=[[20,79.35,3.51,1.3,2.96],[29.9,65.13,3.51,1.3,2.96],
                [42.74,64.19,3.51,.88,2.64]]
export function exteriorDistance(p,yaw,desired,blocked){
 const u=Math.sin(yaw),v=Math.cos(yaw)
 for(let i=6;i<desired;i+=.65){
  const x=p.x+u*i,z=p.z+v*i
  if(!blocked(x,z))continue
  // These covered seats and stands block pedestrians at ground level.
  // The vertical clearance calculation handles them for the outside view.
  const [a,b]=local(x,z)
  if(canopies.some(([cx,cz,w,d])=>Math.abs(a-cx)<w+.2&&Math.abs(b-cz)<d+.1))continue
  return Math.max(6,i-.63)
 }
 return desired
}

export function platformViewHeight(p,yaw,dist,base,wanted){
 if(Math.abs(p.x+10)>60||Math.abs(p.z-135)>52)return wanted
 const [a,b]=local(p.x,p.z)
 const u=Math.sin(yaw-school.angle),v=Math.cos(yaw-school.angle)
 const target=base+1.25
 let slope=(wanted-target)/dist
 for(const [x,z,w,d,h] of canopies){
  const dx=a-x,dz=b-z
  if(Math.abs(dx)>w+dist+1.5||Math.abs(dz)>d+dist+1.5)continue
  for(let t=1.5;t<=dist+1.25;t+=.2){
   const gap=Math.max(Math.abs(dx+u*t)-w,Math.abs(dz+v*t)-d,t-dist,0)
   if(gap>=1.25)continue
   const clearance=h+1.02-1.25-3.9*T.MathUtils.smoothstep(gap,0,1.25)
   slope=Math.max(slope,clearance/t)
  }
 }
 return Math.max(wanted,target+slope*dist)
}

export function busService(scene,loader,height,blocked,drop,loadJSON){
 let resolve,prepared,model,trip,stops,active=false,pending=false,serial=0,request=false
 let attempted=false
 let interior=false,freeze=false,rate=1,orbit=2.22,pitch=.19,range=13.7
 const source=new Promise(r=>{resolve=r}),display=$('rider'),control=$('bus'),menu=$('bus-stop')
 const materials={},look=new T.Vector3()
 const lamps=nightDrive(scene,'bus')
 for(const [i,p] of platforms.entries())menu.add(new Option(p.id+' · '+p.name,i))
 function prepare(){
  if(!prepared)prepared=Promise.all([source,loader.loadAsync('/bus88.glb'),loadJSON('/driveways.json')])
   .then(([paths,gltf,meta])=>{
    const line=buildLine(paths,meta)
    stops=line.stops
    trip=busTrip(line,1)
    trip.advance(13,13)
    model=gltf.scene
    model.traverse(o=>{
     if(!o.isMesh)return
     o.castShadow=!o.material.transparent
     o.receiveShadow=true
     if(o.material.transparent)o.material.depthWrite=false
     materials[o.material.name]=o.material
    })
    busLenses(materials.beam,scene.userData.night)
    model.visible=false
    scene.add(model)
   }).catch(e=>{prepared=null;throw e})
  return prepared
 }
 function text(id,value){const node=$(id);if(node.textContent!==value)node.textContent=value}
 function view(inside){
  interior=inside
  orbit=interior?-.08:2.22
  pitch=interior?-.07:.19
  range=13.7
  text('bus-view',inside?'차량 밖':'차내 보기')
 }
 function pause(flag){
  freeze=flag
  text('bus-pause',freeze?'계속':'일시 정지')
 }
 function seek(i){
  trip.stop(i)
  request=false
  pause(false)
  menu.value=String(i)
  history.replaceState(null,'',i===2?'#bus':'#bus-'+stops[i].id)
 }
 function leave(){
  serial++
  if(pending)$('driveinfo').hidden=true
  pending=false
  if(!active)return
  active=false
  model.visible=false;lamps.hide()
  display.hidden=true
  control.classList.remove('on')
  control.setAttribute('aria-pressed','false')
  document.body.classList.remove('riding')
  if(location.hash.startsWith('#bus'))history.replaceState(null,'',location.pathname+location.search)
 }
 async function start(ref){
  const token=++serial
  pending=true
  $('driveinfo').hidden=false;text('driveinfo','88번 버스 불러오는 중…')
  try{
   await prepare()
   if(token!==serial)return
   active=true;display.hidden=false
   $('driveinfo').hidden=true
   $('fly').classList.remove('on');$('fly').setAttribute('aria-pressed','false')
   control.classList.add('on');control.setAttribute('aria-pressed','true')
   document.body.classList.add('riding')
   const i=stops.findIndex(p=>p.id===ref)
   seek(i<0?2:i);view(false)
   rate=1;text('bus-rate','1×')
  }catch(e){
   if(token!==serial)return
   console.error(e)
   text('driveinfo','버스를 불러오지 못했습니다. 다시 시도하세요.')
  }finally{if(token===serial)pending=false}
 }
 function getOff(){
  const stop=stops[trip.bus.index]
  const dest=alight(stop,trip.bus,blocked)
  if(!dest){text('bus-status','내릴 공간을 찾지 못했습니다');return}
  leave()
  drop(dest.pos,dest.yaw,stop.name)
 }
 menu.onchange=()=>{seek(Number(menu.value));menu.blur()}
 $('bus-view').onclick=()=>view(!interior)
 $('bus-pause').onclick=()=>pause(!freeze)
 $('bus-rate').onclick=()=>{rate=rate===1?3:rate===3?6:1;text('bus-rate',rate+'×')}
 $('bus-exit').onclick=()=>{
  if(trip.bus.state==='road')request=!request
  else getOff()
 }
 function show(p,evening){
  model.visible=true
  placeBus(model,p,height)
  const night=lamps.begin()
  materials.brake.emissiveIntensity=p.braking?5:.32+.89*night
  materials.beam.emissiveIntensity=(evening?1.65:.56)+.45*night
  if(night){
   model.updateMatrix()
   lamps.add(p,model.matrix,height,false,blocked)
   lamps.finish()
  }
 }
 function street(dt,clock,eye,evening,walking,driving){
  if(!model){
   if(!attempted&&!driving&&!pending&&Math.hypot(eye.x+19,eye.z-141)<340&&eye.y-height(eye.x,eye.z)<170){
    attempted=true
    prepare().catch(()=>{}) // Optional traffic asset. Boarding can retry.
   }
   return
  }
  if(driving||pending){model.visible=false;lamps.hide();return}
  const bus=trip.bus
  const yieldToWalker=walking&&inBusPath(bus,eye.x,eye.z,.65+bus.speed*.68)
  if(!yieldToWalker)trip.advance(dt,clock)
  if(Math.hypot(bus.x-eye.x,bus.z-eye.z)>550||eye.y-height(eye.x,eye.z)>310){
   model.visible=false;lamps.hide()
   if(bus.state==='end')trip.stop(0)
  }else show(bus,evening)
 }
 function update(dt,clock,cam,evening){
  const p=trip.advance(dt,clock)
  if(request&&p.state!=='road'&&p.doors>.85){getOff();return}
  show(p,evening)
  const yaw=p.yaw+orbit
  if(interior){
   cam.position.set(-.095,1.91,-2.32).applyQuaternion(model.quaternion).add(model.position)
   cam.rotation.set(pitch+model.rotation.x,yaw,model.rotation.z,'YXZ')
  }else{
   const desired=range*Math.max(1,Math.min(1.45,.87/cam.aspect))
   const dist=exteriorDistance(p,yaw,desired,blocked)
   const x=p.x+Math.sin(yaw)*dist,z=p.z+Math.cos(yaw)*dist
   const wanted=Math.max(height(x,z)+1,model.position.y+1.47+dist*Math.tan(pitch))
   const clear=platformViewHeight(p,yaw,dist,model.position.y,wanted)
   cam.position.set(x,underpassCameraHeight(height,p.x,p.z,x,z,clear),z)
   look.set(p.x,model.position.y+1.25,p.z)
   cam.lookAt(look)
  }
  const moving=p.state==='road'
  const stop=stops[p.index+(moving?1:0)]
  const distance=Math.max(0,Math.round(stop.s-p.s))
  if(menu.value!==String(p.index))menu.value=String(p.index)
  text('place','88번 · '+stop.name)
  text('bus-status',freeze?'일시 정지':p.state==='end'?'체험 구간 종점':moving?(p.light?'신호 대기':'다음 정류장'):(p.doors>.05?'정차 중':'출발 준비'))
  text('bus-speed',Math.round(p.speed*3.6)+' km/h')
  text('bus-dest',stop.name)
  text('bus-code',stop.id+(moving?' · '+distance+' m':''))
  text('bus-exit',moving?(request?'요청 취소':'하차 요청'):'내리기')
  $('bus-exit').setAttribute('aria-pressed',String(request))
  return {alt:cam.position.y-height(cam.position.x,cam.position.z),yaw:cam.rotation.y}
 }
 return {start,leave,update,street,index:resolve,
  blocks:(x,z)=>model?.visible&&inBusPath(trip.bus,x,z),
  get active(){return active},get pending(){return pending},get pace(){return active?freeze?0:rate:1},
  get inside(){return interior},get vehicle(){return trip?.bus},
  rotate(dx,dy){orbit-=dx*.006;pitch=clamp(pitch+dy*(interior?-.004:.004),interior?-1.1:-.03,1.25)},
  zoom(f){range=clamp(range*f,7.25,23)},
  togglePause:()=>pause(!freeze),toggleView:()=>view(!interior)}
}
