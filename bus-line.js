import {signalAxes,litLens} from './crossings.js'
// GBIS 200000107, outbound stops 3–18. Reuse the exact OSM centrelines
// beneath the rendered roads. Only station order, not a live vehicle trace.
import route from './bus-route.json' with {type:'json'}
import crossings from './crossings.json' with {type:'json'}
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const length=Math.hypot
const points=new Map(crossings.stops.map(([x,z,a,name,id])=>[id,[x,z]]))
export const platforms=route.stops.map(([name,id,x,z])=>{
 const [east,south]=points.get(id)??[x,z]
 return {name,id,x:east,z:south}
})
export function buildLine(paths,metadata){
 const ways=new Map(metadata.map(([i,dir,name,id])=>[id,{p:paths[i],dir}]))
 const legs=[]
 for(const [id,x,z,a,b] of route.ways){
  const {p,dir}=ways.get(id)
  const index=(u,v)=>p.findIndex((n,i)=>i%2===1&&n===u&&p[i+1]===v)
  const start=index(x,z),end=index(a,b),step=Math.sign(end-start)
  const prev=legs.at(-1)
  if(start<1||end<1||!step||dir*step<0||prev&&(prev.a!==x||prev.b!==z))throw Error('88 route mismatch '+id)
  for(let j=start;j!==end;j+=step*2){
   const x=p[j],z=p[j+1],a=p[j+step*2],b=p[j+step*2+1]
   const l=length(a-x,b-z)
   if(!l)continue
   const dx=(a-x)/l,dz=(b-z)/l
   const lane=dir?-p[0]/2-2.25:Math.min(3.12,-p[0]*.235)
   legs.push({x,z,a,b,l,dx,dz,lane,id,halfWidth:-p[0]/2})
  }
 }
 // Position joints at the intersection of the two offset lane lines.
 const junctions=legs.map((r,i)=>{
  const p=legs[i-1]??r,cos=p.dx*r.dx+p.dz*r.dz,sin=p.dx*r.dz-p.dz*r.dx
  // Use the centre of a tight right-angle junction before turning.
  // Starting a long bus at the edge of a six-metre lane cuts the curb.
  if(sin>.8)return [r.x,r.z]
  const d=Math.abs(sin)>.58?(p.lane-cos*r.lane)/sin:0
  const offset=Math.abs(sin)>.58?r.lane:(p.lane+r.lane)/2
  return [r.x-r.dz*offset+r.dx*d,r.z+r.dx*offset+r.dz*d]
 })
 const knots=[]
 for(const [i,point] of junctions.entries()){
  const p=legs[i-1],r=legs[i]
  if(p&&p.dx*r.dz-p.dz*r.dx>.8){
   if(p.l>44)knots.push([r.x-24*p.dx-p.dz*p.lane,r.z-24*p.dz+p.dx*p.lane])
   knots.push(point)
   if(r.l>44)knots.push([r.x+24*r.dx-r.dz*r.lane,r.z+24*r.dz+r.dx*r.lane])
  }else knots.push(point)
 }
 const last=legs.at(-1)
 knots.push([last.a-last.dz*last.lane,last.b+last.dx*last.lane])
 const segments=[]
 let distance=0,prev=knots[0]
 function line(x,z){
  const [px,pz]=prev,l=length(px-x,pz-z)
  if(l<.0001)return
  segments.push({s:distance,x:px,z:pz,dx:(x-px)/l,dz:(z-pz)/l,l})
  distance+=l;prev=[x,z]
 }
 for(let i=1;i<knots.length-1;i++){
  const [x,z]=knots[i],a=knots[i-1],b=knots[i+1]
  const first=length(a[0]-x,a[1]-z),second=length(b[0]-x,b[1]-z)
  const cut=Math.min(first*.47,second*.47,12.2)
  const u=cut/first,v=cut/second
  for(let j=0;j<=16;j++){
   const t=j/16
   line(x+(a[0]-x)*u*(1-t)**2+(b[0]-x)*v*t*t,
        z+(a[1]-z)*u*(1-t)**2+(b[1]-z)*v*t*t)
  }
 }
 line(...knots.at(-1))
 function sample(s){
  let lo=0,hi=segments.length
  while(lo+1<hi){
   const mid=(lo+hi)>>1
   if(segments[mid].s<=s)lo=mid
   else hi=mid
  }
  const p=segments[lo],t=s-p.s
  return {x:p.x+p.dx*t,z:p.z+p.dz*t}
 }
 // Ease the vehicle toward the curb on the approach and release it back
 // into the travel lane. A platform marker may be far across a sidewalk.
 // Use the road edge for clearance, independently of that marker.
 function position(s){
  const p=sample(s)
  for(const stop of stops){
   const d=Math.abs(s-stop.s)
   if(d>=37)continue
   const t=clamp((37-d)/30,0,1),blend=t*t*(3-2*t)
   p.x+=stop.shiftX*blend
   p.z+=stop.shiftZ*blend
   break
  }
  return p
 }
 function pose(s){
  // Front/rear axle heading smooths the joints. Positive yaw turns left.
  const f=position(s+2.7),r=position(s-2.7)
  return {...position(s),yaw:Math.atan2(r.x-f.x,r.z-f.z)}
 }
 function nearest(x,z){
  let result,best=Infinity
  for(const p of segments){
   const s=clamp((x-p.x)*p.dx+(z-p.z)*p.dz,0,p.l)
   const d=length(p.x+s*p.dx-x,p.z+s*p.dz-z)
   if(d<best){best=d;result={s:p.s+s,d}}
  }
  return result
 }
 const bends=junctions.slice(1).flatMap(([x,z],i)=>{
  const a=legs[i],b=legs[i+1]
  if(a.dx*b.dx+a.dz*b.dz>.935)return []
  return [nearest(x,z).s]
 })
 const stops=platforms.map(p=>{
  const {s,d}=nearest(p.x,p.z)
  if(d>17)throw Error('Stop off route '+p.id)
  const at=sample(s)
  let road,best=Infinity
  for(const r of legs){
   const u=clamp((p.x-r.x)*r.dx+(p.z-r.z)*r.dz,0,r.l)
   const dist=length(p.x-r.x-u*r.dx,p.z-r.z-u*r.dz)
   if(dist<best){road=r;best=dist}
  }
  const {x,z,dx,dz,halfWidth}=road
  const lane=(at.z-z)*dx-(at.x-x)*dz
  // Stay centred where a bend is tighter than the approach distance.
  const sharp=bends.some(corner=>Math.abs(corner-(s-4.32))<37)
  const shift=sharp?0:clamp(Math.min(halfWidth-1.72-lane,d-2.14),0,1.28)
  return {...p,s:s-4.32,shiftX:-dz*shift,shiftZ:dx*shift}
 })
 for(let i=1;i<stops.length;i++)if(stops[i].s<=stops[i-1].s)throw Error('Out of sequence '+stops[i].id)
 return {stops,legs,bends,nearest,pose,length:distance}
}

// Only signal heads facing our lane, seen within a few metres of the path.
// Stop before the pole, with room for the front overhang and crossing.
export function routeSignals(line){
 const axes=signalAxes(crossings.signals),lights=[]
 for(const row of crossings.signals){
  const [x,z,a]=row
  const {s,d}=line.nearest(x,z)
  if(d>7.8||Math.cos(line.pose(s).yaw-a*.001)>-.77)continue
  lights.push({s:s-10.5,shift:21*axes.get(row)})
 }
 return lights.sort((a,b)=>a.s-b.s)
}

export function busTrip(line,index=2){
 const {stops,pose,bends}=line
 const lights=routeSignals(line)
 const bus={}
 let dwell=0
 function stop(i){
  const end=i===stops.length-1
  dwell=end?Infinity:6
  Object.assign(bus,pose(stops[i].s),{s:stops[i].s,index:i,speed:0,steer:0,
   roll:0,doors:0,braking:true,state:end?'end':'stop',light:false})
 }
 function advance(dt,clock){
  while(dt>1e-8){
   const tick=Math.min(dt,1/40)
   dt-=tick
   if(dwell>0){
    dwell=Math.max(0,dwell-tick)
    bus.doors=clamp(bus.doors+(dwell>1.35?1:-1)*tick*1.24,0,1)
    if(!dwell)bus.state='road'
    continue
   }
   const dest=stops[bus.index+1].s
   let gap=dest-bus.s,signal=false
   const brakingDistance=bus.speed**2/(2*3.35)
   for(const light of lights){
    const delta=light.s-bus.s
    if(delta<-.01||delta>65||delta>gap)continue
    const phase=(clock-dt+light.shift)%42
    // Commit if the line is too close for comfortable braking at amber.
    if(litLens(phase)===3||phase<19&&delta<brakingDistance)continue
    gap=Math.max(0,delta);signal=true
   }
   let limit=bus.s<stops[3].s+120?8.2:12.8
   for(const corner of bends){
    const d=corner-bus.s
    if(d> -13&&d<65)limit=Math.min(limit,Math.sqrt(16+3.7*Math.max(0,d-14)))
   }
   const target=Math.min(limit,Math.sqrt(3.7*Math.max(0,gap-.06)))
   const v=bus.speed+clamp(target-bus.speed,-tick*3.5,tick*1.43)
   const ds=Math.min(gap,(bus.speed+v)*tick*.5)
   bus.braking=v<bus.speed-.005||v<.25
   bus.s+=ds;bus.speed=v;bus.roll-=ds/.49
   Object.assign(bus,pose(bus.s))
   const next=pose(bus.s+2)
   bus.steer=clamp(Math.atan(2.7*Math.sin(next.yaw-bus.yaw)),-.64,.64)
   bus.light=signal&&gap<.15
   if(gap<.09&&v<.5){
    if(signal)bus.speed=0
    else stop(bus.index+1)
   }
  }
  return bus
 }
 stop(index)
 return {bus,advance,stop,lights}
}
