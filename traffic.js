import {aboveJunction,deckLane,separateLevels} from './streetside.js'
import {litLens} from './crossings.js'
import {trafficNetwork} from './traffic-network.js'
import {fleet} from './traffic-car.js'

const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function inCar(c,x,z){
 if(aboveJunction(c))return false
 const u=x-c.x,v=z-c.z
 return Math.abs(c.dx*u+c.dz*v)<2.55&&Math.abs(c.dx*v-c.dz*u)<1.32
}

// Separating axes of both oriented footprints, including the side mirrors.
// Do not make the opposing lane stop just because the centres are nearby.
export function overlaps(c,b,bus=false){
 const x=b.x-c.x,z=b.z-c.z
 if(Math.abs(x)>10||Math.abs(z)>10||separateLevels(c,b))return false
 const l=bus?5.82:2.29,w=bus?1.53:1.025
 const dot=Math.abs(c.dx*b.dx+c.dz*b.dz),cross=Math.abs(c.dx*b.dz-c.dz*b.dx)
 return Math.abs(x*c.dx+z*c.dz)<2.29+l*dot+w*cross&&
  Math.abs(z*c.dx-x*c.dz)<1.025+w*dot+l*cross&&
  Math.abs(x*b.dx+z*b.dz)<l+2.29*dot+1.025*cross&&
  Math.abs(z*b.dx-x*b.dz)<w+1.025*dot+2.29*cross
}

function free(c,blocked){
 if(blocked(c.x,c.z))return false
 for(const a of [-2.15,2.15])for(const b of [-.89,.89]){
  if(blocked(c.x+c.dx*a-c.dz*b,c.z+c.dz*a+c.dx*b))return false
 }
 return true
}

function gap(c,b,halfLength,halfWidth){
 const u=b.x-c.x,v=b.z-c.z
 const ahead=u*c.dx+v*c.dz
 if(ahead<0||ahead>42||separateLevels(c,b))return Infinity
 const side=Math.abs(v*c.dx-u*c.dz)
 const dot=Math.abs(c.dx*b.dx+c.dz*b.dz),cross=Math.abs(c.dx*b.dz-c.dz*b.dx)
 if(side>1.17+halfWidth*dot+halfLength*cross)return Infinity
 return Math.max(0,ahead-halfLength*dot-halfWidth*cross-3.72)
}

export function signalGap(c,time){
 let space=Infinity
 for(const {s,shift} of c.route.signals){
  const d=s-c.s
  if(d<-.01||d>42)continue
  const lens=litLens(time+shift)
  if(lens===3||lens===2&&d<c.speed*c.speed/7)continue
  space=Math.min(space,Math.max(0,d))
 }
 return space
}

export function traffic(scene,height,low,blocked=()=>false){
 const capacity=low?17:31,limit=low?253:307
 const render=fleet(scene,capacity,height,blocked)
 let near,routes=[],cars=[],ref={x:Infinity,z:Infinity},spawn=0,seed=821
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)

 function replenish(p,initial,bus){
  const slots=[]
  for(const route of routes){
   // Require somewhere to go. Never respawn at a dead end or turn a car
   // around when its mapped approach runs out.
   if(range(route.pose(route.length),p)<128)continue
   for(let s=5+random()*76;s<route.length-87;s+=56+random()*58){
    const here=route.pose(s),r=range(here,p)
    if(r<(initial?43:159)||r>limit-12)continue
    const closer=range(route.pose(s+79),p)
    if(!initial&&closer>r-14)continue
    slots.push({...here,s,route,r,score:r+random()*68+(here.part.width<11?12:0)})
   }
  }
  slots.sort((a,b)=>a.score-b.score)
  let added=0
  for(const c of slots){
   if(cars.length>=capacity||(!initial&&added>=3))break
   if(bus&&range(c,bus)<26)continue
   if(cars.some(other=>range(c,other)<(initial?34:27)))continue
   if(!free(c,blocked)||!free(c.route.pose(c.s+12),blocked))continue
   c.pace=.83+random()*.19
   c.speed=c.pace*(c.part.width<11?5.8:8.4)
   c.age=0;c.idle=0;c.fade=1;c.alpha=0;c.tint=Math.floor(random()*9)
   cars.push(c);added++
  }
 }

 function advance(c,dt,time,person,bus){
  let space=Math.min(c.route.length-3-c.s,signalGap(c,time))
  if(person)space=Math.min(space,gap(c,person,.4,.4))
  if(bus)space=Math.min(space,gap(c,bus,5.82,1.53))
  for(const b of cars)if(b!==c)space=Math.min(space,gap(c,b,2.29,1.025))
  const turn=c.route.pose(c.s+9)
  const bend=turn.dx*c.dx+turn.dz*c.dz<.96
  const cruise=(bend?4.3:c.part.width<11?6.6:c.part.width<14?8.3:11.5)*c.pace
  const target=Math.min(cruise,Math.sqrt(5.7*Math.max(0,space-.08)))
  const speed=c.speed+clamp(target-c.speed,-dt*4.8,dt*1.86)
  const step=Math.max(0,Math.min(space,(speed+c.speed)*.5*dt))
  const next=c.route.pose(c.s+step)
  c.braking=speed<c.speed-.025||speed<.5
  if(!step||person&&inCar(next,person.x,person.z)||bus&&overlaps(next,bus,true)||
    cars.some(other=>other!==c&&overlaps(next,other))||!free(next,blocked)){
   c.braking=true;c.speed=0
   return
  }
  c.speed=speed;c.s+=step
  Object.assign(c,next)
 }

 function update(p,dt,elapsed,evening,walking,vehicle,hidden){
  const altitude=p.y-height(p.x,p.z)
  if(!near||hidden||altitude>310){
   if(cars.length){cars=[];render(cars,evening)}
   ref.x=Infinity;return
  }
  const distance=range(p,ref)
  const initial=distance>limit
  if(distance>118){
   routes=near(p.x,p.z)
   for(const route of routes){
    const sample=route.pose
    route.pose=s=>deckLane(sample(s))
   }
   ref={x:p.x,z:p.z}
   if(initial){cars=[];spawn=0}
  }
  const person=walking||altitude<2.8?{x:p.x,z:p.z,dx:0,dz:1}:null
  const bus=vehicle&&{x:vehicle.x,z:vehicle.z,dx:-Math.sin(vehicle.yaw),dz:-Math.cos(vehicle.yaw)}
  // The bus can be moved directly to a stop, independently of physics.
  // Where a teleport overlaps an ambient car, always give the bus priority.
  cars=cars.filter(c=>c.fade>0&&range(c,p)<limit&&!(bus&&overlaps(c,bus,true))&&!(person&&inCar(c,p.x,p.z)))
  spawn-=dt
  if(cars.length<capacity&&spawn<=0){
   replenish(p,initial,bus)
   spawn=1.1
  }
  // Match the render loop's 100 ms cap; shorter collision steps through bends.
  for(let remaining=Math.min(.1,dt);remaining>1e-7;){
   const tick=Math.min(.05,remaining)
   remaining-=tick
   for(const c of cars)advance(c,tick,elapsed-remaining,person,bus)
  }
  for(const c of cars){
   c.age+=dt
   const distance=range(c,p)
   c.idle=c.speed>.2?0:c.idle+dt
   // Release distant cars before they form a permanent queue at the cut
   // end of a road. Keep nearby cars, including those held at a red light.
   if(c.fade<1||distance>108&&(c.route.length-c.s<18||c.idle>30))c.fade=Math.max(0,c.fade-dt*.86)
   c.alpha=clamp(Math.min(c.fade,c.age/.93,(limit-distance)/34,(310-altitude)/42),0,1)
  }
  render(cars,evening,p,vehicle)
 }
 return {
  index(paths,metadata,lanes){near=trafficNetwork(paths,metadata,lanes);ref.x=Infinity},
  blocks(x,z){return cars.some(c=>inCar(c,x,z))},
  update,
  get vehicles(){return cars}
 }
}
