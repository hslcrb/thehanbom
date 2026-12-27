// Blender world metres and angles. Only camera and lens move automatically.
// Keep the player's light switch, writing, curtain position and time of day.
import samples from './window-track.json' with {type:'json'}
import {school} from './places.js'

const rate=6,c=Math.cos(school.angle),s=Math.sin(school.angle)
export const duration=(samples.length-1)/rate
export function windowFrame(seconds){
 const t=Math.max(0,Math.min(seconds,duration))*rate
 const i=Math.min(samples.length-2,Math.floor(t))
 const [a,b,alt,yaw,pitch,fov]=samples[i].map((v,k)=>v+(samples[i+1][k]-v)*(t-i))
 return {x:school.x+c*a+s*b,z:school.z-s*a+c*b,alt,yaw:school.angle+yaw,pitch,fov}
}

export function windowTour(play,seek,show){
 let active=false,paused=false,time=0
 seek.max=duration
 function sync(){
  play.textContent=active?paused?'계속':'일시 정지':'창가 이동'
  seek.hidden=!active
 }
 function apply(){
  seek.value=time
  show(windowFrame(time))
 }
 function start(){
  active=true;paused=false;time=0
  apply();sync()
 }
 function stop(){
  if(!active)return
  active=false
  sync()
 }
 function update(dt){
  if(!active||paused||dt===0)return
  time=Math.min(time+dt,duration)
  apply()
  if(time>=duration)stop()
 }
 function toggle(){
  if(!active){start();return}
  if(paused&&time===duration)time=0
  paused=!paused
  sync()
 }
 play.onclick=toggle
 seek.oninput=()=>{time=+seek.value;paused=true;apply();sync()}
 seek.onchange=()=>seek.blur()
 return {start,stop,toggle,update,get active(){return active}}
}
