import {hallViews,walkSchool,footHeight,doorTravel,inClass,tourFrame,tourLength,onStairs} from './passage.js'
import * as T from 'three'
import {roomRenderer} from './classroom-render.js'
import {indoorViews,roomOrigin,nearestSeat,seatView,aisle,desks} from './classroom-layout.js'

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

export function classroom({loader,campus,renderer,low,turn,toSchool,exitLobby,layer,swapWindow}){
 const [a,b]=roomOrigin,angle=campus.rotation.y,c=Math.cos(angle),s=Math.sin(angle)
 let exterior=false,active=false,request,world,p,eye,seat=-1,lights=true,closed=false
 let approached=false
 let guided=false,paused=false,distance=0,zone
 const select=$('seat'),slider=$('passage-seek'),play=$('passage-play')
 for(let i=0;i<desks.length;i++)select.add(new Option((i+1)+'번 자리',i))
 const fromRoom=(x,z)=>({x:x+a,y:-z-b,level:2})
 function locationId(){
  if(inClass(p))return 'classroom'
  if(onStairs(p))return p.y>=8.6?'school-landing':'school-stairs'
  return !p.level?'school-lobby':p.y<7.58?'school-gallery':'school-corridor'
 }
 function controls(){
  const id=locationId(),inside=id==='classroom'&&!guided
  $('class-controls').hidden=!inside
  $('passage-controls').hidden=inside
  play.textContent=guided?paused?'계속':'일시 정지':'처음부터 자동 걷기'
  slider.hidden=$('passage-manual').hidden=!guided
  if(guided||id!==zone){
   const [name,slug]=hallViews.find(v=>v[1]===id)||indoorViews[0]
   $('place').textContent=name
   const hash=guided?'#school-walk':'#'+slug
   if(location.hash!==hash)history.replaceState(null,'',hash)
  }
  zone=id
 }
 function manual(){
  if(!guided)return
  guided=false
  zone=null
  controls()
 }
 function follow(){
  const state=tourFrame(distance)
  p=state.p
  turn(angle+state.yaw,state.pitch)
  slider.value=distance
  if(distance>=tourLength)manual()
  else if(locationId()!==zone)controls()
 }
 function start(){
  distance=0;guided=true;paused=false;eye=1.61
  follow();controls()
 }
 slider.max=tourLength
 slider.oninput=()=>{distance=+slider.value;paused=true;follow();controls()}
 slider.onchange=()=>slider.blur()
 play.onclick=()=>{
  if(!guided){start();return}
  paused=!paused
  controls()
 }
 $('passage-manual').onclick=manual
 $('passage-exit').onclick=toSchool
 function setSeat(i){
  seat=i;select.value=i
  $('sit').textContent=seat<0?'앉기':'일어나기'
 }
 function sit(i){
  if(i<0){
   if(seat<0)return
   p=fromRoom(...aisle(seat))
   eye=1.61
  }else{
   const [x,z,,yaw,pitch]=seatView(i)
   p=fromRoom(x,z)
   turn(angle+yaw,pitch)
  }
  setSeat(i)
 }
 select.onchange=()=>{sit(+select.value);select.blur()}
 $('sit').onclick=()=>sit(seat>=0?-1:nearestSeat(p.x-a,-p.y-b))
 $('lamps').onclick=()=>{
  lights=!lights
  $('lamps').setAttribute('aria-pressed',String(lights))
 }
 $('curtains').onclick=()=>{
  closed=!closed
  $('curtains').setAttribute('aria-pressed',String(closed))
 }
 $('outside').onclick=toSchool
 $('look-out').onclick=()=>swapWindow(exterior)
 function observe(){
  exterior=true
  document.body.classList.add('at-window')
  $('class-controls').hidden=false
  $('look-out').textContent='교실 안'
  load()
 }
 function enter(slug){
  active=true
  document.body.classList.add('indoors')
  const pose=indoorViews.find(v=>v[1]===slug)?.[2]
  p=pose?fromRoom(...pose):hallViews.find(v=>v[1]===slug)[2]
  eye=pose?.[2]??1.61
  zone=locationId()
  setSeat(slug==='class-seat'?12:-1)
  controls()
  load()
 }
 function load(){
  if(world){world.enable(active);return}
  if(request)return
  const textures=new T.TextureLoader()
  request=Promise.all([loader.loadAsync('/classroom.glb'),textures.loadAsync('/class-light.webp'),
                       loader.loadAsync('/passage.glb'),textures.loadAsync('/passage-light.webp')])
  .then(([{scene},field,hall,visibility])=>{
   const view=roomRenderer(scene,campus,renderer,low,field,hall.scene,visibility)
   chalkboard(view.board)
   world=view
   if(active)world.enable(true)
  }).catch(error=>{
   console.error(error)
   if(active||exterior)toSchool()
   $('room-error').hidden=false
   setTimeout(()=>{$('room-error').hidden=true},8000)
  }).finally(()=>{request=null})
 }
 function leave(){
  layer?.hide()
  if(!active&&!exterior)return
  document.body.classList.remove('at-window')
  $('look-out').textContent='창문 밖'
  exterior=false
  active=guided=false
  world?.enable(false)
  $('class-controls').hidden=$('passage-controls').hidden=true
  document.body.classList.remove('indoors')
  if($('blackboard').open)$('blackboard').close()
 }
 function move(side,fwd,yaw){
  if(seat>=0||!world)return
  manual()
  const co=Math.cos(yaw-angle),si=Math.sin(yaw-angle)
  p=walkSchool(p,co*side-si*fwd,si*side+co*fwd)
  if(p.y< -.84){exitLobby(p.x);return}
  if(locationId()!==zone)controls()
 }
 function update(dt,pos,moment,sun){
  if(world&&guided&&!paused){
   distance=Math.min(tourLength,distance+dt*1.52)
   follow()
  }
  pos.set(campus.position.x+p.x*c-p.y*s,campus.position.y+footHeight(p)+(seat>=0?1.19:eye),
          campus.position.z-p.x*s-p.y*c)
  world?.update(dt,moment,sun,lights,closed,doorTravel(p))
 }
 function key(e){
  if(!active&&!exterior)return false
  if(exterior&&e.code==='Space')return false
  const id=e.code==='Escape'?'outside':!$('class-controls').hidden?
   {Space:'sit',KeyF:'lamps',KeyC:'curtains',KeyB:exterior?null:'chalk',KeyX:'look-out'}[e.code]:e.code==='Space'?'passage-play':null
  if(!id)return false
  e.preventDefault()
  if(!e.repeat)$(id).click()
  return true
 }
 function viewFromYard(dt,cam,moment,sun){
  if(active)return
  if(!world){
   if(!approached&&!request&&cam.position.distanceToSquared(campus.position)<27*27){
    const dx=cam.position.x-campus.position.x,dz=cam.position.z-campus.position.z
    const x=c*dx-s*dz,z=s*dx+c*dz,h=cam.position.y-campus.position.y
    const threshold=z>1&&z<7&&Math.abs(x)<4.5&&h<4
    const classroom=z>.38&&z<9&&Math.abs(x-a)<6.5&&Math.abs(h-roomOrigin[2]-1.8)<2.5
    if(threshold||classroom){approached=true;load()}
   }
   return
  }
  if(cam.position.distanceToSquared(world.origin)>65*65){layer.hide();return}
  world.update(dt,moment,sun,lights,closed)
  world.exterior(layer,cam,[moment[0],moment[1].winter].join('/'),lights)
 }
 return {enter,observe,leave,move,update,key,viewFromYard,render:(cam,visitors)=>world?.render(cam,visitors,seat>=0),manual,start,
  get exterior(){return exterior},
  get active(){return active},get pending(){return (active||exterior||approached&&!!request)&&!world}}
}
