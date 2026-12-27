// The model is aligned with Homaesil-ro. Its origin is between the two sites.
// u runs east along the road, v increases south toward the main office gates.
export const gwonseon={x:150,z:225,angle:0}
const angle=.18, c=Math.cos(angle), s=Math.sin(angle)
export function gwonseonLocal(x,z){
 const dx=x-gwonseon.x,dz=z-gwonseon.z
 return [c*dx-s*dz,s*dx+c*dz]
}

function view(u,v,h,toU,toV,pitch){
 return [gwonseon.x+c*u+s*v,gwonseon.z-s*u+c*v,h,
   Math.atan2(u-toU,v-toV)+angle,pitch]
}
export const gwonseonView=view(-46,162,43,8,32,-.258)
export const gwonseonWalkView=view(1.86,104.6,1.73,6.72,55,.113)
export const healthCenterWalkView=view(-52.84,-37.39,1.73,-47.92,-85.4,.093)

// Match only OSM ways 302048377 (district office) and 302048379 (clinic).
export function gwonseonFootprint([h,x,z]){
 return h>0&&((x===105&&z===266)||(x===126&&z===120))
}

export function gwonseonClear(x,z){
 if(Math.abs(x-150)>148||Math.abs(z-225)>197)return false
 const [u,v]=gwonseonLocal(x,z)
 return (u>=-68&&u<=104&&v>=8&&v<=174)||
   (u>=-68&&u<=1&&v>=-114&&v<=-5)
}

// Occupied stalls in the Blender scene, grouped by the three parking rows.
const cars=[[72,[[-43.07,1,3],[-37.92,3],[-26.21,6],[-21.02,0,2,8],
 [-9.23,1],[-4.03,2,5],[19.26,1,4],[24.48,1,2],[36.26,3,7]]],
 [108,[[-37.92,2],[-9.23,4],[19.26,7],[24.48,6]]],
 [-63.65,[[-60.25,4,10],[-41.85,3,6],[-36.67,3],[-25.24,8]]]]
 .flatMap(([row,bays])=>bays.flatMap(([x,...slots])=>slots.map(i=>[x,row+2.62*(i+.5)])))

export function gwonseonBlocked(x,z){
 if(Math.abs(x-150)>148||Math.abs(z-225)>197)return false
 const [u,v]=gwonseonLocal(x,z)
 if(u< -67||u>104||v< -114||v>174)return false
 const near=(a,b,du,dv)=>Math.abs(u-a)<du&&Math.abs(v-b)<dv
 if(cars.some(([a,b])=>near(a,b,2.53,1.22)))return true
 if(v<0){
  if(u>1)return false
  if(v>=-107.5&&v< -82.9&&u> -58.6&&u< -4.7){
   // Walk through the recessed red bay up to the double doors.
   return Math.abs(u+49.08)>2.84||v<=-85.19
  }
  if(Math.abs(Math.abs(u+49.08)-3.23)<.58&&Math.abs(v+81.84)<.81)return true
  if(near(-43.39,-8.9,1.21,.73)||near(-37,-9.24,6.92,2.1))return true
  if(v> -82.12&&v< -75.95&&u> -39.1&&u< -10.12)return true
  if(near(-17.31,-69.5,5.12,2.23))return true
  if([-53.42,-30.3].some(x=>[-67.14,-13.02].some(z=>near(x,z,.44,.44))))return true
  if([-63.86,-4.58].some(x=>[-73.5,-57.2,-39.9,-21.2,-9.12].some(z=>near(x,z,.66,.66))))return true
  return [-14.95,-8.75].some(x=>[-28.1,-41.6,-51.66].some(z=>near(x,z,.59,.59)))
 }
 if(u> -52&&u<70.4&&v>31.58&&v<54.72)return true
 if(u>52.95&&u<90.4&&v>24.07&&v<44.96)return true
 if(Math.abs(u-6.72)<10.34&&v>54.68&&v<55.31)return true
 if(Math.abs(Math.abs(u-6.72)-6.05)<.84&&Math.abs(v-58.91)<.93)return true
 if(near(6.72,96.19,1.66,14.86)||near(6.69,148.14,2.22,6.83))return true
 if(near(22.68,160.35,6.04,3.8))return true
 const dx=Math.abs(u-6.72)
 if(dx>14.17&&dx<54.62&&Math.abs(v-58.1)<1.81)return true
 if(Math.abs(dx-6.99)<1.01&&((v>74.61&&v<97.54)||(v>104.03&&v<127.04)||(v>129.7&&v<142)))return true
 if(Math.abs(dx-10.54)<.5&&[58.15,69.41,106.2,135.27].some(z=>Math.abs(v-z)<.53))return true
 if([-52.85,-35.44,-18.78,24.46].some(x=>[104.32,136.22].some(z=>near(x,z,4.55,1.33))))return true
 if(Math.abs(u+54.84)<.53&&[72,83,94,108,119].some(y=>near(u,y+1,1,.51)||near(u,y+8,1,.51)))return true
 if([55.44,67.63,80.14].some(x=>near(x,73.86,1.42,.69)||near(x,137.42,1.42,.69)))return true
 if([44.44,57.74,70.43,82.55,91.4].some(x=>[62.44,150.23].some(z=>near(x,z,.7,.7))))return true
 if([-50,-44,-38,-26,-20,-14].some(x=>near(x,156.9,.68,.68)))return true
 return lawnTrees.some(([x,z])=>near(x,z,.62,.62))
}

const lawnTrees=Array.from({length:13},(_,i)=>{
 const a=2*Math.PI*i/13
 return [68.33+29.6*Math.cos(a),105.27+29.6*Math.sin(a)]
}).filter(([x])=>x>42&&x<95)
