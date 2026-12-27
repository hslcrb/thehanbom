// X runs east and Z south. Yaw zero points north, positive angles turn left.
const clamp=(a,b,c)=>Math.max(b,Math.min(c,a))
const length=Math.hypot
const cell=(x,z)=>Math.floor(x/64)*2048+Math.floor(z/64)
const key=(x,z)=>x+','+z
export const dimensions={width:1.8,length:4.5,wheelbase:2.66,tyre:.318}

export function roadNetwork(paths,metadata,blocked){
 const cells=new Map(),segments=[],sides=new Set()
 for(const [i,dir,name] of metadata){
  const road=paths[i]
  if(!road||!(road[0]<=-6))throw Error('Driving map out of sync at '+i)
  for(let j=1;j<road.length-2;j+=2){
   const x=road[j],z=road[j+1],x1=road[j+2],z1=road[j+3]
   const dx=x1-x,dz=z1-z,l=length(dx,dz)
   if(!l)continue
   const segment={x,z,ux:dx/l,uz:dz/l,l,dir,name,r:-road[0]/2}
   segments.push(segment)
   if(dir>=0)sides.add(key(x,z)+'>'+key(x1,z1))
   if(dir<=0)sides.add(key(x1,z1)+'>'+key(x,z))
   const margin=segment.r+4
   for(let a=Math.floor((Math.min(x,x1)-margin)/64);a<=Math.floor((Math.max(x,x1)+margin)/64);a++){
    for(let b=Math.floor((Math.min(z,z1)-margin)/64);b<=Math.floor((Math.max(z,z1)+margin)/64);b++){
     const id=a*2048+b
     if(!cells.has(id))cells.set(id,[])
     cells.get(id).push(segment)
    }
   }
  }
 }
 function project(s,x,z,pad=0){
  return clamp((x-s.x)*s.ux+(z-s.z)*s.uz,pad,s.l-pad)
 }
 function at(x,z){
  let best,distance=Infinity
  for(const s of cells.get(cell(x,z))||[]){
   const t=project(s,x,z)
   const d=(x-s.x-s.ux*t)**2+(z-s.z-s.uz*t)**2
   if(d<distance&&d<=s.r*s.r){distance=d;best=s}
  }
  return best
 }
 // Keep the four tyres on connected carriageways, and check the bumpers
 // independently against mapped buildings, the school fence and open water.
 function fits(x,z,yaw){
  const s=Math.sin(yaw),c=Math.cos(yaw)
  if(blocked(x,z)||!at(x,z))return false
  for(const side of [-.77,.77]){
   for(const end of [-1,1]){
    if(!at(x+c*side+s*1.33*end,z-s*side+c*1.33*end))return false
    if(blocked(x+c*side+s*2.22*end,z-s*side+c*2.22*end))return false
   }
  }
  return true
 }
 function spawn(x,z,heading){
  let best=Infinity,result=null
  for(const s of segments){
   if(s.l<6)continue
   const t=project(s,x,z,2.8)
   const dir=s.dir||(-s.ux*Math.sin(heading)-s.uz*Math.cos(heading)>=0?1:-1)
   const yaw=Math.atan2(-dir*s.ux,-dir*s.uz)
   const offset=dir*(s.dir?0:Math.min(2.45,s.r*.5))
   const a=s.x+t*s.ux-offset*s.uz,b=s.z+t*s.uz+offset*s.ux
   const d=(x-a)**2+(z-b)**2
   if(d>=best||!fits(a,b,yaw))continue
   result={x:a,z:b,yaw};best=d
  }
  return result
 }
 return {at,spawn,fits,connected:(a,b)=>sides.has(a.join(',')+'>'+b.join(','))}
}

// The six survey vertices are shared by OSM ways 472077882, 393914110,
// 471670539 and 471670540. A driving line inside the right lane is an
// approximation. Cut each corner with a quadratic tangent to both roads.
export function schoolCircuit(roads){
 const nodes=[[-174,168],[-49,141],[57,119],[77,239],[-30,261],[-151,280]]
 for(let i=0;i<nodes.length;i++){
  if(!roads.connected(nodes[i],nodes[(i+1)%nodes.length]))throw Error('Campus route needs updated geometry')
 }
 const lane=[[-172,170.25],[-48.6,143.45],[56,121.75],[72,218],[76.55,238.7],[56.7,241.6],[-30.2,259.52],[-130.4,275.23],[-150.6,279.5],[-153.7,259.5]]
 const points=[]
 for(let i=0;i<lane.length;i++){
  const [x,z]=lane[i]
  function arm([a,b]){
   const d=6.5/length(a-x,b-z)
   return [(a-x)*d,(b-z)*d]
  }
  const start=arm(lane[(i+lane.length-1)%lane.length]),end=arm(lane[(i+1)%lane.length])
  for(let j=0;j<=28;j++){
   const t=j/28
   points.push([x+start[0]*(1-t)**2+end[0]*t*t,z+start[1]*(1-t)**2+end[1]*t*t])
  }
 }
 points.push(points[0])
 let total=0
 const segments=points.slice(1).map(([x,z],i)=>{
  const [a,b]=points[i],len=length(x-a,z-b)
  total+=len
  return {end:total,x:a,z:b,dx:(x-a)/len,dz:(z-b)/len,len}
 })
 function sample(distance){
  const t=((distance%total)+total)%total
  const part=segments.find(p=>p.end>t) || segments[0]
  const offset=part.len+t-part.end
  return {x:part.x+offset*part.dx,z:part.z+offset*part.dz,yaw:Math.atan2(-part.dx,-part.dz)}
 }
 function pose(s){
  const {x,z}=sample(s)
  const a=sample(s-1.33),b=sample(s+1.33)
  return {x,z,yaw:Math.atan2(a.x-b.x,a.z-b.z)}
 }
 return {pose,length:total}
}

export function drivetrain(roads){
 const loop=schoolCircuit(roads)
 let home,arc,car
 function reset(origin){
  home=origin||home
  arc=42
  car={...home,speed:0,steer:0,distance:0,roll:0,auto:false,braking:false,stopped:false,lap:0}
  return car
 }
 function tour(){
  reset(loop.pose(42))
  car.auto=true
  return car
 }
 function advance(dt,throttle,turn,brake){
  const c=car
  if(throttle||turn||brake)c.auto=false
  const steps=Math.max(1,Math.ceil(dt*120))
  dt/=steps
  for(let n=0;n<steps;n++){
   const v=c.speed
   let next,step,speed
   if(c.auto){
    const bend=[3,9,18].some(d=>Math.cos(loop.pose(arc+d).yaw-c.yaw)<.97)
    const target=bend?4.2:8.3
    speed=v+clamp(target-v,-3*dt,2*dt)
    step=(v+speed)*.5*dt
    next=loop.pose(arc+step)
    const ahead=loop.pose(arc+1)
    c.steer=clamp(Math.atan(2.66*Math.sin(ahead.yaw-c.yaw)),-.6,.6)
   }else{
    const limit=Math.min(.58,Math.atan(2.66*7.8/Math.max(1,v*v)))
    const target=-clamp(turn,-1,1)*limit
    c.steer+=clamp(target-c.steer,-dt*1.55,dt*1.55)
    const drag=.48+.009*v*v
    if(brake||!throttle){
     speed=Math.sign(v)*Math.max(0,Math.abs(v)-(brake?8.5:drag)*dt)
    }else{
     const force=throttle*v<0?7.5:throttle>0?3.6:2.6
     speed=clamp(v+(throttle*force-Math.sign(v)*drag)*dt,-5.5,17.8)
    }
    step=(v+speed)*.5*dt
    const beta=Math.atan(1.325/2.66*Math.tan(c.steer))
    const angle=step*Math.cos(beta)*Math.tan(c.steer)/2.66
    const mid=c.yaw+.5*angle+beta
    next={x:c.x-step*Math.sin(mid),z:c.z-step*Math.cos(mid),yaw:c.yaw+angle}
   }
   c.braking=!!brake||Math.abs(speed)<Math.abs(v)-dt*1.5
   if(!step){c.speed=speed;continue}
   if(!roads.fits(next.x,next.z,next.yaw)){
    c.speed=0;c.stopped=true;c.braking=true;c.auto=false;break
   }
   if(c.auto){arc+=step;c.lap=Math.floor((arc-42)/loop.length)}
   Object.assign(c,next)
   c.stopped=false
   c.speed=speed
   c.distance+=Math.abs(step)
   c.roll=(c.roll-step/dimensions.tyre)%(2*Math.PI)
  }
  return c
 }
 return {reset,tour,advance,start:loop.pose(42),length:loop.length,get car(){return car}}
}
