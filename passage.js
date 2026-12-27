// Horizontal coordinates in the Blender campus frame: east, north, elevation.
// Never infer the level from horizontal position. The two flights overlap in plan.
import {classBlocked,roomOrigin} from './classroom-layout.js'
import shelf from './lobby-camera.json' with {type:'json'}
import profile from './school-profile.json' with {type:'json'}

export const levels=[profile.threshold,profile.threshold+profile.firstExtra+profile.floor,roomOrigin[2]]
export const doors=[roomOrigin[0]-3.76,roomOrigin[0]+3.64]
export const threshold=7.58
const clamp=t=>Math.max(0,Math.min(1,t))
const round=t=>t*t*(3-2*t)
const south=4.4,north=8.6
export function onStairs({x,y}){return y>=south&&Math.abs(x)<2.2}
export function inClass({x,y,level}){
 return level===2&&x>9.26&&x<18.52&&y<threshold
}
export function footHeight(p){
 const {level,x,y}=p
 if(!onStairs(p))return levels[level]
 const n=level===0?14:11
 // Keep the centre of a tread level, but blend the rise across the nosing.
 const t=clamp((y-south)/(north-south))*n
 const step=x>0?t:n-t
 // At the lower edge the first half tread takes the entire first rise.
 const r=Math.min(n,step+Math.min(step,.5))
 const i=Math.floor(r)
 const climb=(i+round(r-i))/n
 const h=(levels[level+1]-levels[level])/2
 return levels[level]+h*((x>0?0:1)+climb)
}
export function doorTravel({x,y,level}){
 return doors.map(a=>level===2?round(clamp((2.05-Math.hypot(x-a,y-threshold))/.97)):0)
}
function floorFree({x,y,level}){
 const w=Math.abs(x)
 if(level===0){
  if(y<-.61)return w<.405&&y>=-1.65
  if(w>3.81||y>=4.4)return false
  if(y>2.43&&y<3.06&&w<2.56)return false
  return y<=4.16||x>=.34&&x<=1.95
 }
 if(level===2&&x>9.26&&x<18.52&&y<7.19)return !classBlocked(x-roomOrigin[0],-y-roomOrigin[1])
 if(y<1.91||x< -1.87)return false
 if(level===1)return x<=1.96&&y<4.4&&(y<=4.16||w>=.34)
 if(y<=4.16)return x<4.40
 if(x<2.54)return y<4.4&&x<=-.34
 if(x<4.4)return y<=10.58
 if(x>22.89||y>10.58)return false
 if(y>=7.87)return true
 if(y>=7.19)return doors.some(a=>Math.abs(x-a)<.37)
 return false
}
export function walkable(p){
 if(!Number.isInteger(p.level)||p.level<0||p.level>2)return false
 if(!onStairs(p))return floorFree(p)
 return p.level<2&&p.y<=10.02&&Math.abs(p.x)<=1.95&&
   (p.y>=8.86||Math.abs(p.x)>=.34)
}
function tryStep(p,x,y){
 const q={x,y,level:p.level}
 if(onStairs(p)!==onStairs(q)){
  if(Math.max(y,p.y)>south+.08)return p
  if(x<0)q.level+=y>p.y?-1:1
 }
 return walkable(q)?q:p
}
export function walkSchool(position,dx,dy){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.06))
 let p=position
 for(let i=0;i<n;i++){
  p=tryStep(p,p.x+dx/n,p.y)
  p=tryStep(p,p.x,p.y+dy/n)
 }
 return p
}

export const hallViews=[
 ['본관 로비','school-lobby',{x:1.40,y:-.48,level:0},1.003,.005,68],
 ['로비 선반 사진 시점','school-shelf',{x:shelf.pose[0],y:-shelf.pose[1],level:0},...shelf.pose.slice(3),4/3],
 ['계단과 난간','school-stairs',{x:1.08,y:3.25,level:0},0,.19],
 ['계단참 너머 들판','school-landing',{x:1.12,y:7.47,level:1},.32,-.05],
 ['복도 전시','school-gallery',{x:-1.09,y:4.05,level:2},-2.61,-.025],
 ['교실 앞 복도','school-corridor',{x:3.63,y:9.22,level:2},-1.57,-.085],
 ['미닫이문 앞','class-door',{x:10.68,y:9.34,level:2},2.87,-.09]
]
export function passageViews(campusView){
 return hallViews.map(([name,slug,p,yaw,pitch,vertical,aspect=16/9])=>[
  name,slug,campusView(p.x,-p.y,footHeight(p)+1.61,yaw,pitch),null,vertical,aspect
 ])
}

// An optional guided walk follows the same collision and height rules as WASD.
// Each rounded turn lies inside an open landing. The visitor can take over at any time.
const path=[
 [0,-.32],[0,1.22],[3.19,1.22],[3.19,3.66],
 [1.12,3.66],[1.12,9.43],[-1.12,9.43],[-1.12,3.29],
 [1.12,3.29],[1.12,9.43],[-1.12,9.43],[-1.12,3.29],
 [3.42,3.29],[3.42,9.23],[10.13,9.23],[10.13,6.88],[11.42,6.88],[11.42,5.86]
]
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
function samplePath(){
 const result=[]
 let arc=0
 function add([x,y]){
  const prev=result.at(-1)
  const p=prev?walkSchool(prev.p,x-prev.p.x,y-prev.p.y):{x,y,level:0}
  if(prev)arc+=Math.hypot(x-prev.p.x,y-prev.p.y,footHeight(p)-footHeight(prev.p))
  result.push({p,arc})
 }
 function straight(to){
  const {x,y}=result.at(-1).p
  const n=Math.ceil(distance([x,y],to)/.052)
  for(let i=1;i<=n;i++)add(mix([x,y],to,i/n))
 }
 add(path[0])
 for(let k=1;k<path.length-1;k++){
  const pivot=path[k],r=k>=15?.26:.56
  const towards=other=>mix(pivot,other,Math.min(.44,r/distance(pivot,other)))
  const a=towards(path[k-1]),b=towards(path[k+1])
  straight(a)
  for(let i=1;i<=22;i++){
   const t=i/22
   add(mix(mix(a,pivot,t),mix(pivot,b,t),t))
  }
 }
 straight(path.at(-1))
 return result
}
const steps=samplePath()
export const tourLength=steps.at(-1).arc
function sample(d){
 if(d<=0)return steps[0].p
 if(d>=tourLength)return steps.at(-1).p
 let a=0,b=steps.length-1
 while(a+1<b){
  const m=(a+b)>>1
  if(steps[m].arc<d)a=m
  else b=m
 }
 const {p,arc}=steps[a],q=steps[b].p
 const u=(d-arc)/(steps[b].arc-arc)
 return walkSchool(p,(q.x-p.x)*u,(q.y-p.y)*u)
}
export function tourFrame(distance){
 const p=sample(distance)
 const before=sample(distance-.45),after=sample(distance+.84)
 const dx=after.x-before.x,dy=after.y-before.y
 const slope=(footHeight(after)-footHeight(before))/1.29
 const end=round(clamp((distance-tourLength+1.4)/1.4))
 let yaw=Math.atan2(-dx,dy)
 if(distance>tourLength-1.4&&yaw<0)yaw+=Math.PI*2
 return {p,yaw:yaw+(2.36-yaw)*end,pitch:-.073+.55*slope}
}
