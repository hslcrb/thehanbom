import angles from './daylight.json' with {type:'json'}

import lunar from './moon.json' with {type:'json'}

// Apparent centre and angular radius. Only the evening table is needed.
// Before 19:30 the slowly rising Moon stays hidden below the horizon.
export function moonlight(minutes){
 const index=Math.max(0,Math.min(lunar.length-1,Math.round((minutes-1170)/5)))
 const [az,el,radius]=lunar[index].map(n=>n*Math.PI/180)
 return {x:Math.cos(el)*Math.sin(az),y:Math.sin(el),z:-Math.cos(el)*Math.cos(az),radius}
}

// Azimuth is clockwise from north. Three.js uses east = +X and north = -Z.
export function sunlight(minutes){
 const row=Math.max(0,Math.min(angles.length-1,(minutes-360)/10))
 const i=Math.min(angles.length-2,Math.floor(row))
 const [az,el]=angles[i].map((a,j)=>(a+(angles[i+1][j]-a)*(row-i))*Math.PI/180)
 const x=Math.cos(el)*Math.sin(az),z=-Math.cos(el)*Math.cos(az)
 return {x,y:Math.sin(el),z,altitude:el*180/Math.PI,bearing:az*180/Math.PI}
}

// The shareable local clock accepts the same five-minute ticks as the slider.
export function startMinute(value){
 if(!/^\d{2}:\d{2}$/.test(value))return 870
 const [h,m]=value.split(':').map(Number)
 const t=h*60+m
 return m<60&&t>=360&&t<=1260&&t%5===0?t:870
}

export function twilight(altitude){
 function ramp(lo,hi){
  const t=Math.max(0,Math.min(1,(altitude-lo)/(hi-lo)))
  return t*t*(3-2*t)
 }
 return {
  direct:ramp(-.83,3),
  night:1-ramp(-7.6,1.9),
  blue:1-ramp(-5.7,.8),
  dark:1-ramp(-12,-4)
 }
}

export function sunlightPanel(update,visit){
 const panel=document.querySelector('#daylight')
 const slider=document.querySelector('#minute')
 const light=document.querySelector('#light')
 const stamp=document.querySelector('#sun-time')
 const degrees=document.querySelector('#sun-height')
 let timer
 function preview(){
  clearTimeout(timer)
  panel.hidden=false
  light.setAttribute('aria-expanded','true')
  timer=setTimeout(hide,6500)
 }
 function hide(){
  clearTimeout(timer)
  panel.hidden=true
  light.setAttribute('aria-expanded','false')
 }
 function set(minute,share=true){
  slider.value=String(minute)
  const sun=sunlight(minute)
  const hh=String(Math.floor(minute/60)).padStart(2,'0')
  const mm=String(minute%60).padStart(2,'0')
  const display=hh+':'+mm
  if(share){
   const address=new URL(location.href)
   if(minute===870)address.searchParams.delete('time')
   else address.searchParams.set('time',display)
   history.replaceState(null,'',address)
  }
  for(const button of panel.querySelectorAll('[data-time]'))
   button.setAttribute('aria-pressed',String(+button.dataset.time===minute))
  light.querySelector('span').textContent=minute>=1200?'야경':minute>=1080?'노을':minute<720?'아침':'오후'
  light.title='수원 시각 '+display
  light.setAttribute('aria-label','햇빛 시각 조절 · '+display)
  light.setAttribute('aria-pressed',String(minute>=1080))
  stamp.textContent=display
  degrees.textContent='태양 고도 '+sun.altitude.toFixed(1)+'°'
  slider.setAttribute('aria-valuetext',display)
  update(minute,sun)
 }
 const tour=panel.querySelector('#night-view')
 tour.onchange=()=>{
  const slug=tour.value
  if(!slug)return
  tour.value=''
  if(Number(slider.value)<1200)set(1230)
  visit(slug)
  hide()
  light.focus({preventScroll:true})
 }
 slider.oninput=()=>{set(Number(slider.value));preview()}
 light.onclick=()=>{set(Number(slider.value)>=1080?870:1150);preview()}
 panel.onpointerdown=()=>clearTimeout(timer)
 panel.onpointerup=preview
 panel.querySelectorAll('[data-time]').forEach(b=>b.onclick=()=>{set(+b.dataset.time);preview()})
 document.addEventListener('pointerdown',e=>{
  if(!panel.contains(e.target)&&!light.contains(e.target))hide()
 })
 document.addEventListener('keydown',e=>{
  if(e.code==='Escape')hide()
  if(e.code==='KeyL'&&!document.querySelector('dialog[open]')){
   preview();slider.focus()
  }
 })
 set(startMinute(new URLSearchParams(location.search).get("time")),false)
}

// The dial faces south. Both hands rotate clockwise about the centre of the
// imported face, using the same local minutes as the light and shadows.
export function schoolClock(model){
 const hour=model.getObjectByName('HourHand'),minute=model.getObjectByName('MinuteHand')
 return time=>{
  if(hour&&minute){
   hour.rotation.z=-Math.PI*2*(time%720)/720
   minute.rotation.z=-Math.PI*2*(time%60)/60
  }
 }
}
