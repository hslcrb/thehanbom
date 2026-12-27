// Indoor practice in metres. Serve towards -Z. Positive aim points right.
// FIVB Indoor Rules 1.1, 1.3, 2.1, 2.2, 3.1, 8.3 and 10.2. The ball
// circumference is 66 cm. Drag, spin and impact coefficients are estimates.
export const serveCourt=Object.freeze({
 halfWidth:4.5,halfLength:9,netHeight:2.24,radius:.105,
 startX:0,startY:2.25,startZ:9.6,
 minX:-9,maxX:9,minZ:-15,maxZ:16.5,ceiling:11
})
const {halfWidth,halfLength,netHeight,radius,startX,startY,startZ}=serveCourt
const {minX,maxX,minZ,maxZ,ceiling}=serveCourt
const rate=480,dt=1/rate,tau=2*Math.PI
const gravity=9.80665,pressure=.5*1.2*Math.PI*radius**2/.27
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n))

// Number the six practice regions from the receiving team's perspective.
// Use the first contact point on the floor, including the painted lines.
export function landingZone(x,z){
 if(!(Math.abs(x)<=halfWidth&&z>=-halfLength&&z<0))return null
 if(z< -3)return x< -1.5?1:x>1.5?5:6
 return x< -1.5?2:x>1.5?4:3
}

const sequence=[
 [0,-6.5,1.3,'뒤쪽 중앙'],[-3,-6.9,1.2,'뒤쪽 왼쪽'],
 [2.85,-2.15,1.05,'앞쪽 오른쪽'],[3,-6.9,1.2,'뒤쪽 오른쪽'],
 [-2.85,-2.15,1.05,'앞쪽 왼쪽'],[0,-2.15,1.05,'앞쪽 중앙']
].map(([x,z,radius,label])=>Object.freeze({x,z,radius,label,zone:landingZone(x,z)}))

function launch(aim,elevation,speed,spin){
 const forward=speed*Math.cos(elevation)
 return {x:startX,y:startY,z:startZ,aim,spin,rotation:0,
  vx:forward*Math.sin(aim),vy:speed*Math.sin(elevation),vz:-forward*Math.cos(aim)}
}

// Aerodynamic force scales with speed squared. Lift is transverse to
// velocity; positive topspin bends the outbound flight towards the floor.
function fly(b){
 const speed=Math.hypot(b.vx,b.vy,b.vz)
 const ratio=tau*radius*b.spin/Math.max(.1,speed)
 const drag=.29*pressure*speed
 const lift=pressure*speed*.82*ratio/(1+2.8*Math.abs(ratio))
 const sx=Math.sin(b.aim),cz=Math.cos(b.aim)
 const ax=-drag*b.vx+lift*sx*b.vy
 const ay=-gravity-drag*b.vy+lift*(cz*b.vz-sx*b.vx)
 const az=-drag*b.vz-lift*cz*b.vy
 b.x+=dt*(b.vx+.5*dt*ax);b.vx+=dt*ax
 b.y+=dt*(b.vy+.5*dt*ay);b.vy+=dt*ay
 b.z+=dt*(b.vz+.5*dt*az);b.vz+=dt*az
 b.rotation+=tau*b.spin*dt
 b.spin*=1-.17*dt
}

// Pick a launch angle from the no-drag trajectory with room over the
// tape. Solve for the speed with the same aerodynamics as a normal hit.
// Targets are stationary, so an assist never steers a ball in flight.
function solve({x,z}){
 const aim=Math.atan2(x-startX,startZ-z)
 const distance=Math.hypot(x-startX,startZ-z)
 const fraction=startZ/(startZ-z)
 const rise=netHeight+radius+.29-startY+(startY-radius)*fraction**2
 const angle=Math.atan2(rise,distance*fraction*(1-fraction))
 const elevation=Math.round(angle*360/Math.PI)*Math.PI/360
 const spin=1.5
 let lo=8,hi=26
 for(let i=0;i<14;i++){
  const speed=(lo+hi)/2
  const b=launch(aim,elevation,speed,spin)
  while(b.y>radius&&b.z>z)fly(b)
  if(b.y>radius)hi=speed
  else lo=speed
 }
 return {aim,elevation,speed:Math.round((lo+hi)*50)/100,spin}
}
const presets=new Map(sequence.map(t=>[t,solve(t)]))
export const serveDefaults=Object.freeze({...presets.get(sequence[0])})
export function aimFor(target){
 return {...(presets.get(target)??solve(target))}
}

// Sweep the centre against the expanded mesh and its round top and
// bottom edges. A glancing cord hit can continue on to the other side.
function netImpact(b,y,z){
 if(Math.min(Math.abs(z),Math.abs(b.z))>radius+.01&&z*b.z>0)return false
 if(Math.abs(b.x)>4.85+radius)return false
 const dy=b.y-y,dz=b.z-z
 let time=Infinity,ny=0,nz=0,cord=false
 const top=netHeight-.006,bottom=netHeight-1
 if(z*dz<0&&Math.abs(z)>=radius){
  const t=(Math.sign(z)*radius-z)/dz
  const h=y+t*dy
  if(t>=0&&t<=1&&h>=bottom&&h<=top){time=t;nz=Math.sign(z)}
 }
 const a=dy*dy+dz*dz
 for(const up of [true,false]){
  const v=y-(up?top:bottom),r=radius+(up ? .006 : 0)
  const k=v*dy+z*dz,disc=k*k-a*(v*v+z*z-r*r)
  if(k>=0||disc<0)continue
  const t=(-k-Math.sqrt(disc))/a
  if(t<0||t>1||t>=time)continue
  time=t;ny=(v+dy*t)/r;nz=(z+dz*t)/r;cord=up
 }
 if(time>1)return false
 const normal=b.vy*ny+b.vz*nz
 const slide=cord ? .76 : .31,bounce=cord ? .22 : .11
 b.vy=b.vy*slide-(slide+bounce)*normal*ny
 b.vz=b.vz*slide-(slide+bounce)*normal*nz
 b.x-=b.vx*(1-slide)*dt*(1-time)
 b.vx*=slide;b.spin*=slide
 b.y=y+dy*time+ny*.00001+b.vy*dt*(1-time)
 b.z=z+dz*time+nz*.00001+b.vz*dt*(1-time)
 return cord?'cord':'mesh'
}

// Keep the ball on the playable side of the stage and gym walls.
// Contacts before the first bounce remain faults even after a rebound.
function enclosure(b){
 let fault=null
 if(b.y>ceiling-radius){
  b.y=ceiling-radius;b.vy=-.57*Math.abs(b.vy)
  fault='ceiling'
 }
 if(b.x<minX+radius||b.x>maxX-radius){
  b.x=clamp(b.x,minX+radius,maxX-radius);b.vx*=-.56
  fault='wall'
 }
 if(b.z<minZ+radius||b.z>maxZ-radius){
  b.z=clamp(b.z,minZ+radius,maxZ-radius);b.vz*=-.56
  fault='wall'
 }
 return fault
}

function judge(x,z,target,net,clearance,outside,fault){
 const zone=landingZone(x,z)
 let reason,message
 if(fault==='ceiling'){reason=fault;message='아웃 · 천장에 닿았습니다'}
 else if(fault==='wall'){reason=fault;message='아웃 · 벽에 닿았습니다'}
 else if(outside){reason='antenna';message='아웃 · 안테나 사이를 벗어났습니다'}
 else if(clearance!==null&&clearance<0){reason='under';message='아웃 · 네트 아래로 통과했습니다'}
 else if(z>=0||clearance===null){
  reason=net?'net':'short'
  message=net?'네트에 걸렸습니다':'서브가 짧았습니다'
 }else if(Math.abs(x)>halfWidth){reason='wide';message='아웃 · 사이드라인을 벗어났습니다'}
 else if(z< -halfLength){reason='long';message='아웃 · 엔드라인을 넘었습니다'}
 else{
  reason=Math.hypot(x-target.x,z-target.z)<=target.radius?'target':'in'
  message=(net?'네트 터치 후 ':'')+(reason==='target'?'표적 적중':'인')+' · '+zone+'번 구역'
 }
 const inBounds=reason==='in'||reason==='target'
 return Object.freeze({x,z,zone:inBounds?zone:null,net,clearance,inBounds,onTarget:reason==='target',reason,message})
}

export function servePractice(){
 const ball=launch(0,0,0,0)
 let phase,attempts=0,ins=0,hits=0,result,clock,net,cord,clearance,outside,fault
 function reset(){
  Object.assign(ball,launch(0,0,0,0))
  phase='ready';clock=0;result=null;net=cord=outside=false;clearance=fault=null
  return ball
 }
 function restart(){
  attempts=ins=hits=0
  return reset()
 }
 function target(){return sequence[(attempts-(result?1:0))%sequence.length]}
 function hit({aim=serveDefaults.aim,elevation=serveDefaults.elevation,
               speed=serveDefaults.speed,spin=serveDefaults.spin}={}){
  if(phase!=='ready'||![aim,elevation,speed,spin].every(Number.isFinite)||speed<=0)return false
  Object.assign(ball,launch(clamp(aim,-Math.PI/2,Math.PI/2),clamp(elevation,-Math.PI/2,Math.PI/2),
                            Math.min(speed,35),clamp(spin,-12,12)))
  phase='flight'
  return true
 }
 function advance(){
  const b=ball,{x,y,z}=b
  if(y===radius&&b.vy===0){
   const speed=Math.hypot(b.vx,b.vz)
   if(speed<=.02){
    b.vx=b.vz=b.spin=0
    phase='rest'
    return
   }
   const drag=Math.max(0,1-1.65*dt/speed)
   b.vx*=drag;b.vz*=drag
   b.x+=dt*b.vx;b.z+=dt*b.vz
   enclosure(b)
   b.spin=(b.vx*Math.sin(b.aim)-b.vz*Math.cos(b.aim))/(tau*radius)
   b.rotation+=tau*b.spin*dt
   return
  }
  fly(b)
  const contact=netImpact(b,y,z)
  const impact=enclosure(b)
  if(!result){
   if(!fault)fault=impact
   if(contact)net=true
   if(contact==='cord')cord=true
   if(z>0&&b.z<=0){
    const t=z/(z-b.z)
    clearance=y+t*(b.y-y)-radius-netHeight
    outside=Math.abs(x+t*(b.x-x))+radius>halfWidth
   }
  }
  if(b.y>radius)return
  const t=(y-radius)/(y-b.y)
  if(!result){
   result=judge(x+t*(b.x-x),z+t*(b.z-z),target(),net,clearance,outside,fault)
   attempts++
   if(result.inBounds)ins++
   if(result.onTarget)hits++
   phase='landed'
  }
  b.y=radius
  b.vy=b.vy<-.64?-b.vy*.64:0
  b.vx*=.71;b.vz*=.71
  b.spin=.55*b.spin+.45*(b.vx*Math.sin(b.aim)-b.vz*Math.cos(b.aim))/(tau*radius)
 }
 function update(seconds){
  if(phase==='ready'||phase==='rest'||!(seconds>0&&Number.isFinite(seconds)))return ball
  clock+=seconds*rate
  const steps=Math.floor(clock+1e-9)
  clock-=steps
  for(let i=0;i<steps&&phase!=='rest';i++)advance()
  return ball
 }
 reset()
 return {ball,hit,update,reset,restart,
  get target(){return target()},get phase(){return phase},get result(){return result},
  get attempts(){return attempts},get ins(){return ins},get hits(){return hits},
  get fault(){return fault},get net(){return net},get cord(){return cord},get clearance(){return clearance}}
}
