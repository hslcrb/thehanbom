// Bake the same origin, path and departure as the web simulation.
// Positions in this file are Blender axes relative to the Suwon scene.
import {railPoint,trainPose} from '../line-one.js'
import {station} from '../station.js'
import {advance,newTrip,doorSide} from '../train-motion.js'
const fps=24,frames=[]
const state=newTrip()
for(let frame=1;frame<=1+13*fps;frame++){
 if(frame>1)advance(state,1/fps)
 if(frame%3!==1&&!(state.wait>0&&state.wait<1.55))continue
 const cars=Array.from({length:10},(_,k)=>{
  const {x,y,z,yaw}=trainPose(state.distance-20*k,()=>0)
  return [x-station.x,station.z-z,y,yaw]
 })
 frames.push({frame,cars,opening:doorSide(state)})
}
const wire=[]
for(let d=-42;d<=216;d+=2){
 const {x,y,z}=railPoint(d,()=>0)
 wire.push([x-station.x,station.z-z,y+5.2])
}
console.log(JSON.stringify({fps,frames,wire}))
