// Metres in the school frame, x east, z south, y above the campus datum.
// tools/basketball.py sets the rim tube centre, not its top, to 3.157 m.
const hoop=(x,z)=>Object.freeze({x,y:3.157,z})
const north=hoop(24,21.58),south=hoop(24,46.42),east=hoop(29.78,14.95)
// Unit vector from each basket to its board in school coordinates.
const frames=[
 {ring:north,dx:0,dz:-1},
 {ring:south,dx:0,dz:1},
 {ring:east,dx:1,dz:0,base:null}
]
export const basketballCourt=Object.freeze({
 floor:.108,radius:.12,rimRadius:.236,wireRadius:.011,rimY:3.157,
 releaseY:2.16,north,south,east
})
const {floor,radius,rimRadius,wireRadius,rimY,releaseY}=basketballCourt
const bore=rimRadius-wireRadius
const tau=Math.PI*2,gravity=9.80665,hz=480,dt=1/hz
const pressure=.5*1.2*Math.PI*radius**2/.62
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x))

export const shotStations=Object.freeze([
 [24,25.84,north,1,'북쪽 자유투'],
 [21.85,23.95,north,2,'북쪽 근거리'],
 [30.88,22.59,north,3,'동쪽 코너 3점'],
 [24,42.16,south,1,'남쪽 자유투'],
 [27.78,43.47,south,2,'남쪽 중거리'],
 [17.12,45.41,south,3,'서쪽 코너 3점'],
 [24,34,north,3,'하프라인'],
 [25.52,14.95,east,1,'연습대 자유투'],
 [22.6,12.5,east,3,'연습대 외곽']
].map(([x,z,hoop,points,label])=>Object.freeze({
 x,z,hoop,points,label,distance:Math.hypot(hoop.x-x,hoop.z-z)
})))

function launch({x,z},yaw,elevation,speed,spin){
 const f=speed*Math.cos(elevation),s=Math.sin(yaw),c=Math.cos(yaw)
 return {x,y:releaseY,z,vx:-s*f,vy:speed*Math.sin(elevation),vz:-c*f,
  wx:tau*spin*c,wy:0,wz:-tau*spin*s,rotation:0}
}

// Quadratic drag and modest Magnus lift. Positive spin is backspin in
// revolutions/second at release. Angular velocity is always in world rad/s.
function fly(b){
 const {vx,vy,vz,wx,wy,wz}=b
 const speed=Math.hypot(vx,vy,vz),omega=Math.hypot(wx,wy,wz)
 const drag=.47*pressure*speed
 const lift=.52*radius*pressure/(1+radius*omega/Math.max(.1,speed))
 const ax=-drag*vx+lift*(wy*vz-wz*vy)
 const ay=-gravity-drag*vy+lift*(wz*vx-wx*vz)
 const az=-drag*vz+lift*(wx*vy-wy*vx)
 b.x+=dt*(vx+.5*dt*ax);b.vx+=dt*ax
 b.y+=dt*(vy+.5*dt*ay);b.vy+=dt*ay
 b.z+=dt*(vz+.5*dt*az);b.vz+=dt*az
 b.rotation+=omega*dt
 const decay=1-.066*dt
 b.wx*=decay;b.wy*=decay;b.wz*=decay
}

// Solve the free-flight range at rim height by bracketing release speed.
// No path or velocity correction is applied once the ball leaves the hand.
const guides=new WeakMap()
export function shotGuide(station=shotStations[0],elevation){
 const {x,z,hoop,distance}=station
 const yaw=Math.atan2(x-hoop.x,z-hoop.z)
 const rise=hoop.y-releaseY
 const angle=Number.isFinite(elevation)?clamp(elevation,-Math.PI/2,Math.PI/2):
  Math.atan(1.15+2*rise/distance)
 const cached=guides.get(station)
 if(cached?.elevation===angle)return {...cached}
 // Aim 2 cm short of dead centre for clearance over the low mounting
 // bracket on the backboard side of the rim.
 const reach=distance-.02
 let lo=0,hi=22
 for(let i=0;i<17;i++){
  const speed=(lo+hi)/2
  const b=launch(station,yaw,angle,speed,2)
  let ahead=0,above=false
  while(ahead<reach&&(b.vy>0||b.y>rimY)){
   const before=ahead,y=b.y
   fly(b)
   ahead=Math.hypot(b.x-x,b.z-z)
   if(ahead>=reach)above=y+(b.y-y)*(reach-before)/(ahead-before)>rimY
  }
  if(above)hi=speed
  else lo=speed
 }
 const result={yaw,elevation:angle,speed:(hi+lo)/2}
 guides.set(station,result)
 return {...result}
}

function release(station,settings){
 const guide=shotGuide(station,settings.elevation)
 const {yaw=guide.yaw,elevation=guide.elevation,speed=guide.speed,spin=2}=settings
 if(![yaw,elevation,speed,spin].every(Number.isFinite)||speed<=0)return null
 return launch(station,yaw,clamp(elevation,-Math.PI/2,Math.PI/2),Math.min(22,speed),clamp(spin,-8,8))
}

// A hollow sphere has inertia 2/3 m r². Cancel slip at the point of
// contact unless limited by dry friction, exchanging spin and translation.
function impact(b,nx,ny,nz,bounce,friction){
 const vn=b.vx*nx+b.vy*ny+b.vz*nz
 if(vn>=0)return false
 const normal=-(1+bounce)*vn
 const tx=b.vx-vn*nx-radius*(b.wy*nz-b.wz*ny)
 const ty=b.vy-vn*ny-radius*(b.wz*nx-b.wx*nz)
 const tz=b.vz-vn*nz-radius*(b.wx*ny-b.wy*nx)
 const amount=Math.min(.4,friction*normal/Math.max(1e-10,Math.hypot(tx,ty,tz)))
 b.vx+=normal*nx-amount*tx
 b.vy+=normal*ny-amount*ty
 b.vz+=normal*nz-amount*tz
 const k=1.5*amount/radius
 b.wx+=k*(ny*tz-nz*ty)
 b.wy+=k*(nz*tx-nx*tz)
 b.wz+=k*(nx*ty-ny*tx)
 return true
}

// With 480 steps/s the ball cannot traverse its radius in one step, even
// at the fastest release. At edges use the closest point for the normal.
function push(b,x,y,z,r,restitution,friction){
 const dx=b.x-x,dy=b.y-y,dz=b.z-z
 const d2=dx*dx+dy*dy+dz*dz
 if(d2>=r*r||d2<1e-16)return false
 const d=Math.sqrt(d2),nx=dx/d,ny=dy/d,nz=dz/d
 b.x=x+r*nx;b.y=y+r*ny;b.z=z+r*nz
 return impact(b,nx,ny,nz,restitution,friction)
}

function box(b,x,y,z,w,h,d,e){
 return push(b,clamp(b.x,x-w/2,x+w/2),clamp(b.y,y,y+h),clamp(b.z,z-d/2,z+d/2),
  radius,e,.33)
}

function bar(b,x,y,z,ex,ey,ez,r){
 const dx=ex-x,dy=ey-y,dz=ez-z
 const t=clamp(((b.x-x)*dx+(b.y-y)*dy+(b.z-z)*dz)/(dx*dx+dy*dy+dz*dz),0,1)
 return push(b,x+dx*t,y+dy*t,z+dz*t,radius+r,.49,.35)
}

function fixture(b){
 if(b.x>32.74&&b.x<33.26&&b.z>=10.73&&b.z<=50.2&&b.y<4.81){
  const i=b.z<14.45 ? -1 : clamp(Math.round((b.z-18)/4),0,8)
  const post=i<0 ? 10.9 : 18+4*i
  const r=i>=0&&i<8&&b.y<1.803 ? .098 : .067
  if(bar(b,33,.054,post,33,4.665,post,r)||
     push(b,33,clamp(b.y,.113,4.62),clamp(b.z,10.9,52.5),radius+.0042,.26,.45))return 'fence'
 }
 if(b.y>4.22)return null
 for(const frame of frames){
  const {ring,dx,dz}=frame
  const ax=b.x-ring.x,az=b.z-ring.z
  const x=ax*dz-az*dx,z=ax*dx+az*dz
  if(Math.abs(x)>1.05||z<-.37||z>3.38)continue
  // Local +z always points through the board toward the counterweight.
  const p={x,y:b.y,z,vx:b.vx*dz-b.vz*dx,vy:b.vy,vz:b.vx*dx+b.vz*dz,
   wx:b.wx*dz-b.wz*dx,wy:b.wy,wz:b.wx*dx+b.wz*dz}
  const hit=basketContact(p,frame)
  b.x=ring.x+p.x*dz+p.z*dx;b.y=p.y;b.z=ring.z-p.x*dx+p.z*dz
  b.vx=p.vx*dz+p.vz*dx;b.vy=p.vy;b.vz=p.vz*dz-p.vx*dx
  b.wx=p.wx*dz+p.wz*dx;b.wy=p.wy;b.wz=p.wz*dz-p.wx*dx
  if(hit)return hit
 }
 return null
}

function basketContact(b,{front=.38,base=2.06}){
 if(Math.abs(b.y-rimY)<radius+wireRadius){
  // Project onto the nearest point of the *circle*. This also handles
  // impacts on the inside, underside and upper edge of the hollow rim.
  const r=Math.hypot(b.x,b.z)
  if(r>0&&push(b,rimRadius*b.x/r,rimY,rimRadius*b.z/r,radius+wireRadius,.72,.31))return 'rim'
  if(box(b,0,3.102,front-.093,.163,.062,.185,.64))return 'rim'
 }
 if(b.y>2.85){
  if(box(b,0,3.013,front,1.78,1.04,.018,.75)||
     box(b,0,4.043,front,1.81,.039,.05,.63)||
     box(b,0,2.978,front,1.83,.048,.062,.46))return 'board'
  const side=b.x>0?1:-1
  if(box(b,side*.892,2.99,front,.033,1.08,.056,.64)||
     box(b,side*.892,2.99,front-.013,.047,.32,.066,.45))return 'board'
 }
 if(base===null){
  // Cantilever arms run east to the fence. No cart under this basket.
  const x=b.x>0 ? .79 : -.79
  const postRadius=b.y<1.91 ? .088 : .059
  if(bar(b,x,3.02,.41,x,3.02,3.18,.035)||
     bar(b,x,3.99,.41,x,3.99,3.18,.035)||
     bar(b,x,3.02,.41,x,3.99,3.18,.027)||
     bar(b,x,.054,3.18,x,4.62,3.18,postRadius)||
     bar(b,-.79,3.26,.42,.79,3.26,.42,.036)||
     bar(b,0,3.22,.42,0,3.99,3.18,.032))return 'base'
 }else if(b.z>front){
  const t=clamp((b.y-.23)/1.71,0,1)
  if(box(b,0,.23,base-.72+.25*t,1.13*(1-.41*t),1.71,.23,.32)||
     box(b,0,.22,base,1.19,.30,1.67,.54))return 'base'
  const x=b.x>0 ? .28 : -.28
  if(bar(b,x,.46,base+.28,x,3.28,base-.36,.082)||
     bar(b,x,.46,base+.78,x,2.31,base-.14,.044)||
     bar(b,x,3.28,base-.36,x,3.28,front+.06,.073)||
     bar(b,x,3.07,base-.34,x,3.22,front+.08,.034)||
     bar(b,x,3.24,base-.32,x*2.23,3.78,front+.064,.026))return 'base'
 }
 return null
}

// Tile heights including the painted keys. Ignore individual stripes.
function ground(x,z){
 const dx=Math.abs(x-24),dz=Math.abs(z-34)
 if(z<19){
  const depth=Math.abs(z-14.95),key=Math.abs(x-28.46)
  if(key<=2.885&&depth<=2.08)return .118
  if(key<=2.9&&depth<=2.45)return .113
  if(dx<=7.36&&depth<=3.61)return floor
  if(dx<=7.8&&depth<=4.05)return .102
  if(dx<=7.93&&Math.abs(z-14.86)<=4.14)return .084
 }
 if(dx<=2.08&&Math.abs(dz-11.1)<=2.885)return .118
 if(dx<=2.45&&Math.abs(dz-11.1)<=2.9)return .113
 if(dx<=7.36&&dz<=14)return floor
 if(dx<=7.8&&dz<=15)return .102
 if(dx<=7.93&&dz<=15.18)return .084
 if(x>=33.495)return .093
 return .01
}

const escaped=b=>b.x<15.7||b.x>33.4||b.z<10.5||b.z>49.5
const point=b=>({x:b.x,y:b.y,z:b.z})
export function previewShot(station=shotStations[0],settings={}){
 const b=release(station,settings)
 if(!b)return []
 const path=[point(b)]
 while(true){
  for(let i=0;i<hz/30;i++){
   const y=b.y
   fly(b)
   if(fixture(b)||escaped(b)||b.y<=ground(b.x,b.z)+radius||y>rimY&&b.y<=rimY){
    path.push(point(b))
    return path
   }
  }
  path.push(point(b))
 }
}

function miss(station,p){
 const {x,z,hoop,distance}=station
 const dx=p.x-hoop.x,dz=p.z-hoop.z
 const range=(dx*(hoop.x-x)+dz*(hoop.z-z))/distance
 const lateral=(dx*(hoop.z-z)-dz*(hoop.x-x))/distance
 if(Math.abs(lateral)>Math.abs(range))return ['wide','방향이 빗나갔습니다']
 return range<0?['short','슛이 짧았습니다']:['long','슛이 길었습니다']
}

export function basketballPractice(start=0){
 const ball={}
 let index,station,phase,result,rim,board,fence,base,bounces,clock,crossed,nearest,ticks
 let attempts=0,makes=0,score=0
 function reset(i=index){
  if(!Number.isInteger(i)||!shotStations[i])throw new RangeError('Invalid shot station')
  index=i;station=shotStations[i]
  Object.assign(ball,launch(station,0,0,0,0))
  ticks=clock=bounces=0
  rim=board=fence=base=crossed=false
  nearest=result=null
  phase='ready'
  return ball
 }
 function restart(i=0){
  reset(i)
  attempts=makes=score=0
  return ball
 }
 function shoot(settings={}){
  if(phase!=='ready')return false
  const shot=release(station,settings)
  if(!shot)return false
  Object.assign(ball,shot)
  phase='flight'
  attempts++
  return true
 }
 function finish(made,under=false){
  const points=made?station.points:0
  let reason,message
  if(made){
   reason=board?'bank':rim?'rim':'swish'
   const type=board?'뱅크 슛':rim?'림을 맞고 성공':'클린 슛'
   message=type+' · '+points+'점'
   score+=points;makes++
  }else if(under){reason='under';message='림 아래에서 올라온 공입니다'}
  else if(fence){reason='fence';message='펜스에 맞았습니다'}
  else if(rim){reason='rim';message='림을 맞고 나왔습니다'}
  else if(board){reason='board';message='백보드를 맞고 나왔습니다'}
  else if(base){reason='base';message='지지대에 맞았습니다'}
  else [reason,message]=miss(station,nearest??ball)
  result=Object.freeze({made,points,reason,message,rim,board})
 }
 function stop(){
  phase='rest'
  ball.vx=ball.vy=ball.vz=ball.wx=ball.wy=ball.wz=0
 }
 function step(){
  const b=ball,{x,y,z}=b,{hoop}=station
  fly(b)
  const hit=fixture(b)
  const groundY=ground(b.x,b.z)+radius
  if(!result){
   if(hit==='rim')rim=true
   if(hit==='board')board=true
   if(hit==='base')base=true
   if(hit==='fence')fence=true
   if(++ticks>8*hz){
    // The bracket can trap a ball between the rim and glass.
    finish(false);stop();return
   }
   if(y>rimY&&b.y<=rimY||y<rimY&&b.y>=rimY){
    const t=(y-rimY)/(y-b.y)
    const px=x+(b.x-x)*t,pz=z+(b.z-z)*t
    const clear=Math.hypot(px-hoop.x,pz-hoop.z)<=bore-radius+.00001
    if(y<rimY&&clear)finish(false,true)
    if(y>rimY){
     nearest={x:px,z:pz}
     crossed=clear
    }
   }
   if(b.y>rimY)crossed=false
   // A ball that pops back up out of the cylinder hasn't gone through.
   if(crossed&&b.y<=rimY-radius&&b.vy<0)finish(true)
   else if(b.y<=groundY||escaped(b))finish(false)
  }
  // Once through the rim, the flexible cords slow the descending ball.
  // No attraction or other assistance while the shot is still undecided.
  if(result?.made&&!bounces&&b.y>rimY-.42){
   const dx=b.x-hoop.x,dz=b.z-hoop.z,r=Math.hypot(dx,dz)
   const cord=.158-.019*clamp((rimY-b.y-.14)/.14,0,1)
   if(r+radius>cord){
    const expansion=Math.max(0,(b.vx*dx+b.vz*dz)/r)
    const deceleration=dt*(650*(r+radius-cord)+62*expansion)/r
    b.vx-=deceleration*dx;b.vz-=deceleration*dz
   }
   b.vy*=1-4*dt
  }
  if(b.y>groundY)return
  b.y=groundY
  if(b.vy<-.63){
   phase='landed';bounces++
   impact(b,0,1,0,.804,.55)
  }else{
   impact(b,0,1,0,0,.55)
   b.vy=0
   const speed=Math.hypot(b.vx,b.vz)
   if(speed<.025){stop();return}
   const drag=Math.max(0,1-dt*.86/speed)
   b.vx*=drag;b.vz*=drag
   b.wx=b.vz/radius;b.wz=-b.vx/radius
  }
  if(escaped(b))stop()
 }
 function update(seconds){
  if(!(seconds>0&&Number.isFinite(seconds))||phase==='ready'||phase==='rest')return ball
  clock+=seconds*hz
  const count=Math.floor(clock+1e-9)
  clock-=count
  for(let i=0;i<count&&phase!=='rest';i++)step()
  return ball
 }
 reset(start)
 return {ball,update,shoot,reset,restart,
  get station(){return station},get index(){return index},
  get phase(){return phase},get result(){return result},get bounces(){return bounces},
  get score(){return score},get makes(){return makes},get attempts(){return attempts},
  get rim(){return rim},get board(){return board},get fence(){return fence},get base(){return base}}
}
