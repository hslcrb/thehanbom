// Coordinates inside Starfield Suwon. Y in the plan runs up the bleachers,
// Z measures height above the 4F parquet. Heading 0 faces the stairs.
import {default as calibration} from './library-camera.json' with {type:'json'}
import reading from './library-reading.json' with {type:'json'}
import {starfieldWorld} from './starfield.js'

const {blockers,stairs}=reading
export const seats=reading.seats
export const libraryAngle=.455
export const libraryBase=24.70
const floor=stairs.top
const point=(x,y,level=4)=>({x,y,level})
const end=stairs.run
const [first,second]=stairs.landing
const side=(x,[min,max])=>x>=min+.21&&x<=max-.21
export function insideLibrary(p){
 const {x,y,level}=p,w=Math.abs(x)
 if(level<4||level>7||!Number.isInteger(level))return false
 if(level===4){
  if(w>6.48||y< -15.95||y>=end)return false
  if(y>-.23){
   if(side(x,stairs.right))return true
   if(y>=first+.22){
    if(side(x,stairs.left))return true
    return y<second-.22&&w<=5.02
   }
   return false
  }
  for(const [cx,cy,width,depth,angle] of blockers){
   const dx=x-cx,dy=y-cy,c=Math.cos(angle),s=Math.sin(angle)
   if(Math.abs(dx*c+dy*s)<width/2+.25&&Math.abs(-dx*s+dy*c)<depth/2+.25)return false
  }
  return true
 }
 // Galleries above the shelves. Stay behind the rail, with a clear path
 // between the two ends along the outer aisles of each storey.
 if(Math.abs(y)>16.37||w>11.41)return false
 if(y>=end-.01&&level===5&&side(x,stairs.right))return true
 if(y>=end-.01&&level===5&&side(x,stairs.left))return true
 if(Math.hypot(w-5.91,y-12.03)<.67)return false
 if(y<=-end-.25||y>=end+.35)return true
 return w>10.23
}
export function libraryHeight({x,y,level}){
 if(level>4)return (level-4)*floor
 const rise=floor/stairs.count,half=stairs.count/2
 if(y<=0)return 0
 if(y>=first&&y<=second)return floor/2
 const top=y>second
 const t=(top?y-second:y)*half/first
 const r=Math.min(half,t+Math.min(.5,t))
 const i=Math.floor(r),u=r-i
 return (i+u*u*(3-2*u)+(top?half:0))*rise
}
export function walkLibrary(p,dx,dy){
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/.05))
 function attempt(x,y){
  let level=p.level
  if(level===4&&y>=end)level=5
  // Only the two real stair openings let visitors descend.
  if(level===5&&p.y>=end&&y<end&&
     (side(x,stairs.right)||side(x,stairs.left)))level=4
  const q=point(x,y,level)
  if(insideLibrary(q))p=q
 }
 for(let i=0;i<steps;i++){
  attempt(p.x+dx/steps,p.y)
  attempt(p.x,p.y+dy/steps)
 }
 return p
}
export function chair(i){
 const [x,y,z,yaw]=seats[i]
 return [point(x,y),yaw,-.09,z+.78]
}
export function standing(i){
 const [x,y]=seats[i]
 if(y>first&&x<0)return point((stairs.left[0]+stairs.left[1])/2,y)
 return point((stairs.right[0]+stairs.right[1])/2,y)
}
const [east,south,,bearing,tilt,vertical]=calibration.pose
export const libraryCameras=[
 ['별마당도서관','library',point(east,-south,6),bearing,tilt,vertical],
 ['별마당 중앙 계단','library-stairs',point(0,-8.6),0,.40,69],
 ['별마당 서가','library-books',point(-1.45,-5.49),-1.34,.32,68],
 ['서가 가까이','library-detail',point(5.40,-6.25),-1.78,-.066,49],
 ['별마당 천창','library-sky',point(.32,-4.88),.04,1.13,74],
 ['별마당 무대와 객석','library-landing',point(0,11.93,5),Math.PI,-.26,65],
 ['별마당 7층 전망','library-top',point(0,-11.46,7),0,-.385,66],
 ['별마당 계단 좌석','library-seat',chair(4)[0],chair(4)[1],chair(4)[2],66]
]
export const libraryViews=libraryCameras.map(([name,slug,p,yaw,pitch,fov])=>{
 const [x,z]=starfieldWorld(p.x,p.y)
 const eye=slug==='library-seat'?chair(4)[3]:libraryHeight(p)+1.61
 return [name,slug,[x,z,libraryBase+eye,libraryAngle+yaw,pitch],null,fov,slug==='library'?743/557:1.5]
})
