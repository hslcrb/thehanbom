import angles from './daylight.json' with {type:'json'}

// Azimuth is clockwise from north. Three.js uses east = +X and north = -Z.
export function sunlight(minutes){
 const row=Math.max(0,Math.min(angles.length-1,(minutes-360)/10))
 const i=Math.min(angles.length-2,Math.floor(row))
 const [az,el]=angles[i].map((a,j)=>(a+(angles[i+1][j]-a)*(row-i))*Math.PI/180)
 const x=Math.cos(el)*Math.sin(az),z=-Math.cos(el)*Math.cos(az)
 return {x,y:Math.sin(el),z,altitude:el*180/Math.PI,bearing:az*180/Math.PI}
}

export function sunlightPanel(update){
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
 function set(minute){
  slider.value=String(minute)
  const sun=sunlight(minute)
  const hh=String(Math.floor(minute/60)).padStart(2,'0')
  const mm=String(minute%60).padStart(2,'0')
  const display=hh+':'+mm
  light.querySelector('span').textContent=minute>=1080?'노을':minute<720?'아침':'오후'
  light.title='수원 시각 '+display
  light.setAttribute('aria-label','햇빛 시각 조절 · '+display)
  light.setAttribute('aria-pressed',String(minute>=1080))
  stamp.textContent=display
  degrees.textContent='태양 고도 '+sun.altitude.toFixed(1)+'°'
  slider.setAttribute('aria-valuetext',display)
  update(minute,sun)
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
 set(870)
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
