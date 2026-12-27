// Supply the Blender camera and door leaves with the browser's collision-tested walk.
import {doorTravel,footHeight,tourFrame,tourLength} from '../passage.js'

const frames=[]
let bearing=0
for(let frame=1;frame<=1033;frame+=2){
 const t=(frame-1)/24
 const {p,yaw,pitch}=tourFrame(Math.max(0,Math.min(tourLength,(t-1.2)*1.52)))
 bearing+=Math.atan2(Math.sin(yaw-bearing),Math.cos(yaw-bearing))
 frames.push([frame,p.x,p.y,footHeight(p)+1.61,bearing,pitch,...doorTravel(p)])
}
console.log(JSON.stringify(frames))
