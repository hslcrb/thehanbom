import * as T from 'three'
import {nightDrive} from './night-drive.js'
import {overpassDriver} from './streetside.js'
import {roadNetwork,drivetrain} from './drive-network.js'

const $=id=>document.getElementById(id)
const clamp=T.MathUtils.clamp

// The model uses local -Z for the nose and +X for each wheel axle.
// Account for the heights under all four tyres instead of moving a level
// vehicle through sloping streets.
export function placeVehicle(model,car,height){
 const c=Math.cos(car.yaw),s=Math.sin(car.yaw)
 const h=(a,b)=>height(car.x+c*a+s*b,car.z-s*a+c*b)
 const fl=h(-.77,-1.335),fr=h(.77,-1.335),rl=h(-.77,1.325),rr=h(.77,1.325)
 model.position.set(car.x,(fl+fr+rl+rr)/4+.025,car.z)
 model.rotation.set(Math.atan((fl+fr-rl-rr)/5.32),car.yaw,Math.atan((fr+rr-fl-rl)/3.08),'YXZ')
 for(const key of ['FL','FR','RL','RR']){
  const wheel=model.getObjectByName('wheel_'+key)
  wheel.rotation.set(car.roll,key[0]==='F'?car.steer:0,0,'YXZ')
 }
}

export function motoring(scene,loader,height,blocked,loadJSON){
 let source,ready,net,game,model,active=false,pending=false,token=0
 let orbit=0,pitch=.235,range=6.75,cameraYaw,held=false
 const level=overpassDriver(height)
 const lamps=nightDrive(scene,'car')
 const materials={},brake=$('brake')
 const status=$('driveinfo')
 function prepare(){
  if(!ready){
   ready=Promise.all([loader.loadAsync('/vehicle.glb'),loadJSON('/driveways.json'),source])
    .then(([asset,metadata,paths])=>{
     net=roadNetwork(paths,metadata,(x,z)=>blocked(x,z)||level.blocked(x,z))
     game=drivetrain(net)
     model=asset.scene
     model.traverse(o=>{
      if(!o.isMesh)return
      o.castShadow=o.receiveShadow=true
      materials[o.material.name]=o.material
     })
     model.visible=false
     scene.add(model)
    }).catch(err=>{ready=null;throw err})
  }
  return ready
 }
 let resolveSource
 source=new Promise(resolve=>{resolveSource=resolve})
 function show(on){
  active=on
  document.body.classList.toggle('driving',on)
  $('dashboard').hidden=!on
  $('drive').classList.toggle('on',on)
  $('drive').setAttribute('aria-pressed',String(on))
  if(model)model.visible=on
  if(!on)lamps.hide()
  if(on){
   $('fly').classList.remove('on')
   $('fly').setAttribute('aria-pressed','false')
  }
 }
 function resetView(){
  orbit=0;pitch=.235;range=6.75;cameraYaw=game.car.yaw
 }
 function circuit(){
  level.reset(game.tour())
  resetView()
  history.replaceState(null,'','#drive-tour')
 }
 async function start(x,z,yaw,tour){
  const id=++token
  pending=true
  status.hidden=false
  status.textContent='자동차 불러오는 중…'
  try{
   await prepare()
   if(token!==id)return
   level.reset()
   const origin=Math.hypot(x+55,z-68)<155?game.start:net.spawn(x,z,yaw)
   if(!origin)throw Error('No accessible road')
   level.reset(game.reset(origin))
   if(tour)circuit()
   else history.replaceState(null,'','#drive')
   resetView()
   show(true)
   const offset=Math.hypot(origin.x-x,origin.z-z)
   if(!tour&&offset>300){
    status.textContent='가장 가까운 주행 도로로 '+Math.round(offset).toLocaleString('ko')+'m 이동했습니다.'
    setTimeout(()=>{if(token===id)status.hidden=true},3600)
   }else status.hidden=true
  }catch(e){
   if(token!==id)return
   console.error(e)
   status.textContent='자동차를 불러오지 못했습니다. 운전을 눌러 다시 시도하세요.'
  }finally{if(token===id)pending=false}
 }
 function leave(){
  token++
  held=false;pending=false
  if(active&&location.hash.startsWith('#drive'))history.replaceState(null,'',location.pathname+location.search)
  status.hidden=true
  show(false)
 }
 function reset(){
  level.reset(game.reset());resetView()
  history.replaceState(null,'','#drive')
 }
 function toggleTour(){
  if(game.car.auto){
   game.car.auto=false
   history.replaceState(null,'','#drive')
  }else circuit()
 }
 $('tour').onclick=toggleTour
 $('restart').onclick=reset
 $('recentre').onclick=resetView
 brake.onpointerdown=e=>{brake.setPointerCapture(e.pointerId);held=true}
 brake.onlostpointercapture=()=>{held=false}
 window.addEventListener('blur',()=>{held=false})

 const lookAt=new T.Vector3()
 function drive(dt,throttle,turn,slow,camera,evening){
  const wasAuto=game.car.auto
  const car=dt>0?game.advance(dt,clamp(throttle,-1,1),turn,held||slow):game.car
  if(wasAuto&&!car.auto)history.replaceState(null,'','#drive')
  level.track(car)
  placeVehicle(model,car,level.surface)
  const night=lamps.begin()
  if(materials.Headlamp)materials.Headlamp.emissiveIntensity=(evening?2.1:.33)+1.21*night
  if(materials.TailLamp)materials.TailLamp.emissiveIntensity=(evening?1.4:.45)+.58*night
  if(materials.BrakeLamp)materials.BrakeLamp.emissiveIntensity=car.braking?11:.78+.72*night
  if(night){
   model.updateMatrix()
   lamps.add(car,model.matrix,level.surface,level.upper,blocked)
   lamps.finish()
  }
  const delta=car.yaw-cameraYaw
  cameraYaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*7))
  const angle=cameraYaw+orbit
  let distance=range
  // Shorten the boom in narrow alleys instead of looking through a wall.
  for(let r=2.5;r<=range;r+=.45){
   if(blocked(car.x+Math.sin(angle)*r,car.z+Math.cos(angle)*r)){distance=Math.max(2.3,r-.5);break}
  }
  const x=car.x+Math.sin(angle)*distance,z=car.z+Math.cos(angle)*distance
  const ground=height(x,z)
  const high=Math.max(ground+1.25,model.position.y+1.28+distance*Math.tan(pitch))
  const ceiling=Math.min(level.ceiling(x,z),level.ceiling(car.x,car.z),level.ceiling((x+car.x)/2,(z+car.z)/2))
  camera.position.set(x,Math.min(high,ceiling),z)
  lookAt.set(car.x-Math.sin(angle)*1.8,model.position.y+.96,car.z-Math.cos(angle)*1.8)
  camera.lookAt(lookAt)
  const road=net.at(car.x,car.z)
  const close=Math.hypot(car.x+55,car.z-68)<245
  const label=car.auto?'한봄고 순환 · '+(car.lap+1)+'바퀴째':level.upper?'권선구청고가차도':road?.name||(close?'한봄고 주변':'수원 일대')
  const hud=[['roadname',label],['kph',String(Math.round(Math.abs(car.speed)*3.6))],
   ['gear',car.speed<-.01?'R':car.auto?'AUTO':'D'],
   ['trip',car.stopped?'도로 경계 · 후진 또는 재시작':car.distance<1000?Math.floor(car.distance)+' m':(car.distance/1000).toFixed(2)+' km'],
   ['tour',car.auto?'수동 운전':'한봄고 자동 주행']]
  for(const [field,value] of hud)if($(field).textContent!==value)$(field).textContent=value
  return {yaw:angle,alt:camera.position.y-ground,car}
 }
 return {
  index:resolveSource,start,leave,drive,reset,toggleTour,
  get active(){return active},get pending(){return pending},
  get car(){return game?.car},
  rotate:(x,y)=>{orbit-=x*.006;pitch=clamp(pitch+y*.004,.025,1.05)},
  zoom:f=>{range=clamp(range*f,4.3,12)}
 }
}
