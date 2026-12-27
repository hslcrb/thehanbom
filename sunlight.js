import february from './february.json' with {type:'json'}
import angles from './daylight.json' with {type:'json'}

import lunar from './moon.json' with {type:'json'}

export const februaryDate='2023-02-05'

// May's moon rises after 19:30. The February full moon is above the
// Suwon horizon at both ends of the slider. Sample at five-minute ticks
// without interpolating across the azimuth wrap at north.
export function moonlight(minutes,winter=false){
 const table=winter?february.moon:lunar
 const index=Math.max(0,Math.min(table.length-1,Math.round((minutes-(winter?360:1170))/5)))
 const [az,el,radius]=table[index].map(n=>n*Math.PI/180)
 return {x:Math.cos(el)*Math.sin(az),y:Math.sin(el),z:-Math.cos(el)*Math.cos(az),radius}
}

// Azimuth is clockwise from north. Three.js uses east = +X and north = -Z.
export function sunlight(minutes,winter=false){
 const table=winter?february.sun:angles
 const row=Math.max(0,Math.min(table.length-1,(minutes-360)/10))
 const i=Math.min(table.length-2,Math.floor(row))
 const [az,el]=table[i].map((a,j)=>(a+(table[i+1][j]-a)*(row-i))*Math.PI/180)
 const x=Math.cos(el)*Math.sin(az),z=-Math.cos(el)*Math.cos(az)
 return {x,y:Math.sin(el),z,winter,altitude:el*180/Math.PI,bearing:az*180/Math.PI}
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
 const options=[...panel.querySelectorAll('[data-date]')]
 const sunset=panel.querySelector('#sunset-time')
 const params=new URLSearchParams(location.search)
 let winter=params.get('date')===februaryDate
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
  const sun=sunlight(minute,winter)
  sunset.dataset.time=String(winter?1050:1150)
  const night=minute>=(winter?1100:1200)||sun.altitude< -5
  const dusk=minute>=(winter?980:1080)
  for(const button of options)
   button.setAttribute('aria-pressed',String((button.dataset.date===februaryDate)===winter))
  const hh=String(Math.floor(minute/60)).padStart(2,'0')
  const mm=String(minute%60).padStart(2,'0')
  const display=hh+':'+mm
  if(share){
   const address=new URL(location.href)
   if(winter)address.searchParams.set('date',februaryDate)
   else address.searchParams.delete('date')
   if(minute===870)address.searchParams.delete('time')
   else address.searchParams.set('time',display)
   history.replaceState(null,'',address)
  }
  for(const button of panel.querySelectorAll('[data-time]'))
   button.setAttribute('aria-pressed',String(+button.dataset.time===minute))
  light.querySelector('span').textContent=night?'야경':dusk?'노을':minute<720?'아침':'오후'
  light.title='수원 시각 '+display
  light.setAttribute('aria-label','햇빛 시각 조절 · '+display)
  light.setAttribute('aria-pressed',String(dusk||night))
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
 light.onclick=()=>{set(Number(slider.value)>=(winter?980:1080)?870:+sunset.dataset.time);preview()}
 for(const button of options)button.onclick=()=>{
  winter=button.dataset.date===februaryDate
  set(+slider.value)
  preview()
 }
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
 set(startMinute(params.get('time')),false)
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
