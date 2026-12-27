// Local Z increases towards the field. Blender's Y points towards the corridor.
import plan from './classroom-plan.json' with {type:'json'}
import camera from './classroom-camera.json' with {type:'json'}
import school from './school-profile.json' with {type:'json'}

export const roomOrigin=[
 plan.baysEast*school.bay,-plan.halfDepth,
 school.threshold+school.firstExtra+plan.levelsUp*school.floor
]
export const desks=plan.rows.flatMap(x=>plan.columns.map(y=>[x,-y]))
export const boardYaw=Math.PI/2
export function seatView(i){
 const [x,z]=desks[i]
 return [x+plan.chairOffset,z,1.19,boardYaw-Math.atan2(z,4.56+x+plan.chairOffset),-.035]
}
export function nearestSeat(x,z){
 let index=0,min=Infinity
 for(const [i,[a,b]] of desks.entries()){
  const d=Math.hypot(x-a-plan.chairOffset,z-b)
  if(d<min){min=d;index=i}
 }
 return index
}
export function aisle(i){
 const [x,z]=seatView(i)
 return [x,z+(z>0?-.68:.68)]
}
const furniture=[
 [-4.63,-3.52,2.88,3.51],[-4.63,-4.19,-3.07,-2.32],
 [-3.5,-2.83,-.56,1.21],[4.07,4.63,-3.18,3.5],
 ...desks.map(([x,z])=>[x-.225,x+.71,z-.325,z+.325])
]
export function classBlocked(x,z){
 const pad=.17
 return x < -school.bay+.24+pad||x>school.bay-pad||z< -plan.halfDepth+.14+pad||z>plan.halfDepth-.24-pad||
  furniture.some(([a,b,c,d])=>x>a-pad&&x<b+pad&&z>c-pad&&z<d+pad)
}
// Slide in the classroom axes, independent of the campus rotation.
export function walkRoom(x,z,dx,dz){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.07))
 for(let i=0;i<n;i++){
  if(!classBlocked(x+dx/n,z))x+=dx/n
  if(!classBlocked(x,z+dz/n))z+=dz/n
 }
 return [x,z]
}
export const indoorViews=[
 ['한봄고 교실','classroom',[3.63,-2.08,1.55,1.98,-.09]],
 ['교실 칠판 사진 시점','class-board',camera.pose],
 ['교실 가운데 자리','class-seat',seatView(12)],
 ['교실 창밖 운동장','class-window',[1.88,3.33,1.68,3.34,-.165]],
 ['교탁에서 본 교실','class-rear',[-3.92,.25,1.62,-1.55,-.12]]
]
export function classroomViews(campusView){
 const [cx,cz,h]=roomOrigin
 return indoorViews.map(([name,id,[x,z,eye,yaw,pitch,vertical]])=>{
  const item=[name,id,campusView(cx+x,cz+z,h+eye,yaw,pitch)]
  if(vertical)item.push(null,vertical,895/512)
  return item
 })
}
