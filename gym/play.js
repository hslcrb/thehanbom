import {Vector3,MathUtils} from 'three'
import {servePractice,serveDefaults,aimFor} from '../serve.js'
import {practiceSound} from './sound.js'
import {hall} from './hall.js'
import {presence} from '../presence.js'
import {areas,walkSpeed} from '../presence-protocol.js'
import stage from '../gym-camera.json'

const $=s=>document.querySelector(s)
const {clamp,degToRad,radToDeg}=MathUtils
const pressed=(button,value)=>button.setAttribute('aria-pressed',value)
const canvas=$('#court')
$('#school').href='/'+location.search+'#gym'
const poses={
 end:[-2.9,12.82,2.9,-.222,-.026,53],
 side:[-7.4,2.7,2.6,-1.20,-.08,61],
 stage:stage.pose,
 floor:stage.court.pose,
 gallery:[.3,16.75,4.96,.021,-.126,56]
}

async function start(){
 const {camera,render,resize,path,scene}=await hall(canvas)
 const visitors=presence()
 const game=servePractice(),sound=practiceSound()
 const hit=$('#hit'),speed=$('#speed'),result=$('#result'),guide=$('#guide')
 const keys=new Set(),stick=$('#stick')
 let mode='serve',preset='end',assist=false,predict=true,drag,joy,dx=0,dy=0
 let dirty=true,clock=0,shot=0,landingTime=0
 let params={...serveDefaults}
 const ready=()=>game.phase==='ready'
 const dot=(el,{x,z})=>{
  el.style.left=(50+x*100/9)+'%';el.style.top=(100+z*100/9)+'%'
 }
 function hud(){
  const t=game.target,r=game.result
  $('#goal').textContent=t.zone+'번 · '+t.label
  $('#record').textContent='시도 '+game.attempts+'　인 '+game.ins+'　적중 '+game.hits
  dot($('#mini i'),t)
  $('#mini b').hidden=!r?.inBounds
  if(r?.inBounds)dot($('#mini b'),r)
  result.hidden=!r
  if(r){
   $('#result strong').textContent=r.message
   const gap=r.clearance
   const distance=Math.hypot(r.x-t.x,r.z-t.z)
   $('#result span').textContent=gap!==null&&gap>=0?
    '네트 위 '+gap.toFixed(2)+' m · 중심까지 '+distance.toFixed(2)+' m':
    '발사각 '+radToDeg(params.elevation).toFixed(1)+'° · '+(params.speed*3.6).toFixed(1)+' km/h'
  }
  hit.disabled=game.phase==='flight'
  $('#hit span').textContent=ready()?'서브':r?'다음':'비행 중'
  for(const el of [speed,$('#assist'),$('#predict')])el.disabled=!ready()
  adjust()
 }
 function adjust(){
  pressed($('#assist'),assist)
  pressed($('#predict'),predict)
  speed.value=params.speed
  $('#kmh').textContent=(params.speed*3.6).toFixed(1)+' km/h'
  const aim=radToDeg(params.aim)
  $('#readout').textContent=(Math.abs(aim)<.05?'정면':(aim<0?'좌 ':'우 ')+Math.abs(aim).toFixed(1)+'°')+
   '　높이 '+radToDeg(params.elevation).toFixed(1)+'°　·　드래그로 조준'
  const p=[]
  if(mode==='serve'&&ready()&&predict){
   const guideBall=servePractice()
   guideBall.hit(params)
   for(let i=0;i<56;i++){
    const b=guideBall.update(.046)
    if(guideBall.result||guideBall.fault)break
    p.push([b.x,b.y,b.z])
   }
  }
  path(p)
  dirty=true
 }
 function aim(x,y){
  if(!ready()||mode!=='serve')return
  assist=false
  params.aim=clamp(params.aim+x,-degToRad(28),degToRad(28))
  params.elevation=clamp(params.elevation+y,-degToRad(10),degToRad(55))
  adjust()
 }
 function reset(restart=false){
  if(restart){game.restart();assist=false;params={...serveDefaults}}
  else game.reset()
  if(assist)params=aimFor(game.target)
  shot=landingTime=0
  hud()
 }
 function strike(){
  if(mode!=='serve'||guide.open)return
  if(game.result){reset();return}
  if(game.hit(params)){clock=performance.now();sound.hit();hud()}
 }
 hit.onclick=strike
 $('#reset').onclick=()=>reset()
 $('#assist').onclick=()=>{
  assist=!assist
  if(assist)params=aimFor(game.target)
  adjust()
 }
 $('#predict').onclick=()=>{predict=!predict;adjust()}
 speed.oninput=()=>{params.speed=+speed.value;assist=false;adjust()}
 $('#audio').onclick=async e=>{
  const btn=e.currentTarget
  if(btn.getAttribute('aria-pressed')==='true'){
   sound.disable();pressed(btn,false)
  }else{
   btn.disabled=true
   const ok=await sound.enable()
   pressed(btn,ok)
   btn.disabled=false
   if(ok)sound.bounce(3)
   else btn.title='기기에서 소리를 재생할 수 없습니다.'
  }
 }
 $('#help').onclick=()=>{release();guide.showModal()}
 $('#clear').onclick=()=>{guide.close();reset(true);select('serve')}
 function lens(){
  const angle=mode==='view'?poses[preset][5]:mode==='walk'?65:52
  const ratio=mode==='view'&&['stage','floor'].includes(preset)?1170/878:1.16
  camera.fov=Math.min(118,radToDeg(2*Math.atan(Math.tan(degToRad(angle/2))*Math.max(1,ratio/camera.aspect))))
  camera.updateProjectionMatrix()
  dirty=true
 }
 function select(next,id='end'){
  release()
  mode=next;preset=id
  for(const name of ['serve','walk','view'])pressed($('#'+name),mode===name)
  for(const btn of document.querySelectorAll('[data-place]'))pressed(btn,btn.dataset.place===id)
  $('#board').hidden=$('#play').hidden=mode!=='serve'
  $('#explore').hidden=mode==='serve'
  $('#stick').hidden=$('#directions').hidden=mode!=='walk'
  $('#presets').hidden=mode!=='view'
  if(mode==='view'){
   const [x,z,h,yaw,pitch]=poses[id]
   camera.position.set(x,h,z)
   camera.rotation.set(pitch,yaw,0,'YXZ')
  }else if(mode==='walk'){
   camera.position.set(-3.2,1.64,8.7)
   camera.rotation.set(.058,-.26,0,'YXZ')
  }
  lens();adjust()
  const hash=mode==='view'?id:mode
  history.replaceState(null,'','#'+hash)
 }
 for(const id of ['walk','view','serve'])$('#'+id).onclick=()=>select(id)
 for(const btn of document.querySelectorAll('[data-place]'))btn.onclick=()=>select('view',btn.dataset.place)
 function route(){
  const id=location.hash.slice(1)
  if(Object.hasOwn(poses,id))select('view',id)
  else select(id==='walk'?'walk':'serve')
 }
 addEventListener('hashchange',route)
 addEventListener('resize',()=>{resize();lens()})
 canvas.onpointerdown=e=>{
  if(drag)return
  canvas.setPointerCapture(e.pointerId)
  drag={id:e.pointerId,x:e.clientX,y:e.clientY}
 }
 canvas.onlostpointercapture=()=>{drag=null}
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return
  const x=e.clientX-drag.x,y=e.clientY-drag.y
  drag.x=e.clientX;drag.y=e.clientY
  if(mode==='serve')aim(x/Math.min(innerWidth,940),-y/Math.min(innerHeight,640))
  else{
   camera.rotation.y-=x*.004
   camera.rotation.x=clamp(camera.rotation.x-y*.004,-1.45,1.45)
   dirty=true
  }
 }
 function joystick(e){
  if(e.pointerId!==joy)return
  const r=stick.getBoundingClientRect()
  const x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
  const mag=Math.max(31,Math.hypot(x,y))
  dx=x/mag;dy=y/mag
  stick.firstElementChild.style.transform='translate('+dx*31+'px,'+dy*31+'px)'
 }
 stick.onpointerdown=e=>{
  joy=e.pointerId;stick.setPointerCapture(joy);joystick(e)
 }
 stick.onpointermove=joystick
 function stopStick(){
  joy=undefined;dx=dy=0;stick.firstElementChild.style.transform=''
 }
 stick.onlostpointercapture=stopStick
 function release(){keys.clear();drag=null;stopStick();clock=0}
 addEventListener('blur',release)
 document.addEventListener('visibilitychange',release)
 addEventListener('keyup',e=>keys.delete(e.code))
 let keyboardFocus=false
 addEventListener('pointerdown',()=>{keyboardFocus=false})
 addEventListener('keydown',e=>{
  if(e.code==='Tab')keyboardFocus=true
  if(e.ctrlKey||e.metaKey||e.altKey||guide.open)return
  if(e.code==='Escape'){select('serve');return}
  if(mode==='walk'){keys.add(e.code);return}
  if(mode!=='serve')return
  if(e.code==='Space'){
   if(keyboardFocus&&e.target.matches('button')&&e.target!==hit)return
   e.preventDefault()
   if(!e.repeat)strike()
  }else if(e.code==='KeyR'&&!e.repeat)reset()
  else if(e.code==='KeyA'&&!e.repeat)$('#assist').click()
  else if(e.code==='KeyV'&&!e.repeat)$('#predict').click()
  else if(e.code.startsWith('Arrow')&&e.target!==speed){
   e.preventDefault()
   const f=degToRad(e.shiftKey?.1:.5)
   aim(e.code==='ArrowRight'?f:e.code==='ArrowLeft'?-f:0,e.code==='ArrowUp'?f:e.code==='ArrowDown'?-f:0)
  }
 })
 function walk(dt){
  const f=+keys.has('KeyW')-keys.has('KeyS')-dy,r=+keys.has('KeyD')-keys.has('KeyA')+dx
  if(!(f||r))return
  const angle=camera.rotation.y,c=Math.cos(angle),s=Math.sin(angle)
  const stride=dt*(keys.has('ShiftLeft')?5.3:walkSpeed)/Math.max(1,Math.hypot(f,r))
  const pos=camera.position
  function free(x,z){
   if(Math.abs(x)>8.15||z< -13.82||z>15.16)return false
   if(Math.abs(x)>7.81&&(Math.abs(z-9.4)<1.6||Math.abs(z+9.1)<1.6))return false
   if(x< -5.47&&x> -6.84&&Math.abs(z)<.7)return false
   if(x>7.28&&(Math.abs(z-1.28)<1.52||Math.abs(z+4.1)<1.49))return false
   return Math.abs(z)>.34||Math.abs(x)>5.63
  }
  const x=pos.x+stride*(r*c-f*s),z=pos.z-stride*(f*c+r*s)
  if(free(x,pos.z))pos.x=x
  if(free(pos.x,z))pos.z=z
  dirty=true
 }
 const aimPoint=new Vector3()
 function follow(){
  const b=game.ball,r=game.result
  const t=Math.min(1,shot/1.24),p=t*t*(3-2*t)
  const x=r?r.x:b.x,z=r?r.z:b.z
  const progress=clamp((9.6-z)/15,0,1)
  const height=r?Math.max(0,1-landingTime*2)*.5:b.y
  const narrow=camera.aspect<.9
  camera.position.set(-(narrow?.66:1.32)+p*x*.58,3.1+p*2.75,13.62-p*progress*11.26)
  aimPoint.set(p*x*.91,(1-p)*1.49+p*(height*.88+.35),p*z)
  camera.lookAt(aimPoint)
 }
 function tick(now){
  requestAnimationFrame(tick)
  const dt=clock?Math.min(mode==='serve'?.2:.1,Math.max(0,now-clock)/1000):0;clock=now
  if(guide.open||document.hidden)return
  if(mode==='walk')walk(dt)
  if(mode==='serve'){
   if(!ready()&&game.phase!=='rest'){
    const net=game.net,landed=game.result,vy=game.ball.vy
    shot+=dt;game.update(dt)
    if(game.net&&!net)sound.net()
    if(game.result){
     if(!landed)hud()
     if(vy<0&&game.ball.vy>=0)sound.bounce(vy)
     landingTime+=dt
    }
    dirty=true
   }
   if(dirty)follow()
  }
  if(visitors.frame(scene,camera,areas.gym,mode==='walk'))dirty=true
  if(dirty){
   render(game,mode==='serve');dirty=false
  }
 }
 hud();route()
 tick(performance.now())
 $('#loading').remove()
}
start().catch(error=>{
 console.error(error)
 $('#loading').innerHTML='체육관을 열지 못했습니다.<br>WebGL 2 연결을 확인해 주세요.<br><a href="/#gym">학교로 돌아가기</a>'
})
