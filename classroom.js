import * as T from 'three'
import {roomRenderer} from './classroom-render.js'
import {indoorViews,roomOrigin,nearestSeat,seatView,aisle,desks,walkRoom} from './classroom-layout.js'

const $=id=>document.getElementById(id)

// Keep the original chalk smears under a transparent, session-only drawing.
function chalkboard(material){
 const surface=$('chalk-surface'),ctx=surface.getContext('2d')
 const {width:w,height:h}=surface
 const ink=document.createElement('canvas')
 ink.width=w;ink.height=h
 const layer=ink.getContext('2d')
 const base=material.map.image
 const map=new T.CanvasTexture(surface)
 map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 material.map=map
 const refresh=()=>{
  ctx.drawImage(base,0,0,w,h)
  ctx.drawImage(ink,0,0)
  map.needsUpdate=true
 }
 refresh()
 let last,color='#fffff2'
 for(const button of document.querySelectorAll('[data-chalk]'))button.onclick=()=>{
  color=button.dataset.chalk
  for(const b of document.querySelectorAll('[data-chalk]'))b.setAttribute('aria-pressed',String(button===b))
 }
 $('chalk-clear').onclick=()=>{layer.clearRect(0,0,w,h);refresh()}
 function draw(e){
  if(!surface.hasPointerCapture(e.pointerId))return
  const r=surface.getBoundingClientRect()
  const x=(e.clientX-r.left)*w/r.width,y=(e.clientY-r.top)*h/r.height
  layer.globalCompositeOperation=color?'source-over':'destination-out'
  layer.lineCap='round';layer.lineWidth=color?6:62
  layer.strokeStyle=color||'#fff'
  layer.beginPath()
  layer.moveTo(...(last||[x-.01,y]))
  layer.lineTo(x,y);layer.stroke()
  last=[x,y]
  refresh()
 }
 surface.onpointerdown=e=>{
  if(e.isPrimary){last=null;surface.setPointerCapture(e.pointerId);draw(e)}
 }
 surface.onpointermove=draw
 $('chalk').onclick=()=>$('blackboard').showModal()
 $('chalk').disabled=false
}

export function classroom({loader,campus,renderer,low,turn,toSchool}){
 const [a,b,h]=roomOrigin,angle=campus.rotation.y,c=Math.cos(angle),s=Math.sin(angle)
 let active=false,request,world,x,z,eye,seat=-1,lights=true,closed=false
 const select=$('seat')
 for(let i=0;i<desks.length;i++)select.add(new Option((i+1)+'번 자리',i))
 function setSeat(i){
  seat=i;select.value=i
  $('sit').textContent=seat<0?'앉기':'일어나기'
 }
 function sit(i){
  if(i<0){
   if(seat<0)return
   ;[x,z]=aisle(seat)
   eye=1.61
  }else{
   const [a,b,,yaw,pitch]=seatView(i)
   x=a;z=b
   turn(angle+yaw,pitch)
  }
  setSeat(i)
 }
 select.onchange=()=>{sit(+select.value);select.blur()}
 $('sit').onclick=()=>sit(seat>=0?-1:nearestSeat(x,z))
 $('lamps').onclick=()=>{
  lights=!lights
  $('lamps').setAttribute('aria-pressed',String(lights))
 }
 $('curtains').onclick=()=>{
  closed=!closed
  $('curtains').setAttribute('aria-pressed',String(closed))
 }
 $('outside').onclick=toSchool
 function enter(slug){
  active=true
  $('class-controls').hidden=false
  document.body.classList.add('indoors')
  ;[x,z,eye]=indoorViews.find(v=>v[1]===slug)[2]
  setSeat(slug==='class-seat'?12:-1)
  if(world){world.enable(true);return}
  if(request)return
  request=Promise.all([loader.loadAsync('/classroom.glb'),new T.TextureLoader().loadAsync('/class-light.webp')])
  .then(([{scene},field])=>{
   const view=roomRenderer(scene,campus,renderer,low,field)
   chalkboard(view.board)
   world=view
   if(active)world.enable(true)
  }).catch(error=>{
   console.error(error)
   if(active)toSchool()
   $('room-error').hidden=false
   setTimeout(()=>{$('room-error').hidden=true},8000)
  }).finally(()=>{request=null})
 }
 function leave(){
  if(!active)return
  active=false
  world?.enable(false)
  $('class-controls').hidden=true
  document.body.classList.remove('indoors')
  if($('blackboard').open)$('blackboard').close()
 }
 function move(side,fwd,yaw){
  if(seat>=0||!world)return
  const co=Math.cos(yaw-angle),si=Math.sin(yaw-angle)
  ;[x,z]=walkRoom(x,z,co*side-si*fwd,-si*side-co*fwd)
 }
 function update(dt,p,moment,sun){
  p.set(campus.position.x+(a+x)*c+(b+z)*s,campus.position.y+h+(seat>=0?1.19:eye),
        campus.position.z-(a+x)*s+(b+z)*c)
  world?.update(dt,moment,sun,lights,closed)
 }
 function key(e){
  if(!active)return false
  const id={Space:'sit',KeyF:'lamps',KeyC:'curtains',KeyB:'chalk',Escape:'outside'}[e.code]
  if(!id)return false
  e.preventDefault()
  if(!e.repeat)$(id).click()
  return true
 }
 return {enter,leave,move,update,key,render:cam=>world?.render(cam),
  get active(){return active},get pending(){return active&&!world}}
}
