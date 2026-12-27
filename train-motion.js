import {runLength} from './line-one.js'

const maxSpeed=75/3.6,traction=.82,braking=.88,dwell=4.2,slide=1.5
export const railStops=[0,245,1525,runLength]
export function newTrip(index=0){
 const atEnd=index===3,doors=index===0||atEnd
 return {distance:railStops[index],speed:doors?0:maxSpeed,manual:false,wait:doors?dwell:0,
         opened:doors?1:0,arrived:atEnd,protection:false}
}

// One direction. Controls are held to power or brake, neutral coasts.
// A braking curve always protects the end stop, including in manual mode.
function step(state,dt,power){
 if(state.arrived){
  state.wait+=dt
  state.opened=Math.min(1,Math.max(0,(state.wait-.45)/slide))
  return
 }
 if(state.wait>0){
  state.wait=Math.max(0,state.wait-dt)
  state.opened=Math.min(1,state.wait/slide)
  return
 }
 const remaining=runLength-state.distance
 const limit=Math.min(maxSpeed,Math.sqrt(2*braking*remaining))
 const v=state.speed
 const decelerate=limit<maxSpeed&&v>=limit-.0001
 state.protection=state.manual&&decelerate&&power>=0
 const acceleration=state.manual&&power<0?-1.12:decelerate?-braking:
  !state.manual||power>0?traction:-.024-.00007*v*v
 // Solve for the highest exit speed with room to brake after this step.
 const half=braking*dt*.5
 const cap=Math.sqrt(Math.max(0,half*half+2*braking*remaining-2*half*v))-half
 state.speed=Math.max(0,Math.min(v+acceleration*dt,maxSpeed,cap))
 state.distance+=dt*(state.speed+v)*.5
 if(runLength-state.distance<.001){
  state.distance=runLength
  state.arrived=true
  state.protection=false
  state.speed=0
 }
}
export function advance(state,seconds,power=0){
 if(power)state.manual=true
 while(seconds>0){
  const dt=Math.min(seconds,1/60)
  step(state,dt,power)
  seconds-=dt
 }
}
export function doorSide(state){
 const f=state.opened
 return (state.arrived?-1:1)*f*f*(3-2*f)
}
