// OSM way 316509661 runs approximately 0.456 radians east of south.
// The transform is baked into Station.blend. u increases along the tracks
// toward Busan and v points out of the concourse toward Deogyeong-daero.
export const station={x:2665,z:-623,angle:0}
const s=Math.sin(.456), c=Math.cos(.456)
export function stationLocal(x,z){
 const dx=x-station.x,dz=z-station.z
 return [s*dx+c*dz,c*dx-s*dz]
}

function view(u,v,h,toU,toV,pitch){
 const du=u-toU,dv=v-toV
 return [station.x+s*u+c*v,station.z+c*u-s*v,h,Math.atan2(s*du+c*dv,c*du-s*dv),pitch]
}

export const stationView=view(-57,231,68,-22,41,-.253)
export const stationWalkView=view(-56,139,1.73,-39.35,67,.24)
export const stationHallView=view(-31,22,1.73,-35,-8,.17)

export const suwonPlatformView=view(-141.4,-25.94,3.19,-145.4,-24.74,.143)
function platformDistance(u,v){
 return v+28.3212+.0193*(u+171.2984)
}

// Match only the three OSM ways rebuilt by tools/station.py.
export function stationFootprint([h,x,z]){
 return h>0&&((x===2560&&z===-708)||(x===2613&&z===-845)||(x===2524&&z===-666))
}

export function stationClear(x,z){
 if(Math.abs(x-2665)>295||Math.abs(z+623)>295)return false
 const [u,v]=stationLocal(x,z)
 return (u>=-222&&u<=236&&v>=-64&&v<=92)||
   (u>=-106&&u<=0&&v>=-142&&v< -64)
}

export function stationLift(x,z){
 if(Math.abs(x-2665)>188||Math.abs(z+623)>188)return 0
 const [u,v]=stationLocal(x,z)
 if(u>=-178&&u< -121&&platformDistance(u,v)>1.73&&platformDistance(u,v)<8.32)return 1.46
 if(u< -62||u> -10||v< -46||v>81)return 0
 if(v>56&&Math.abs(u+36)>9.05)return 0
 return Math.min(6.3,(81-v)*.252)
}

export function stationBlocked(x,z){
 if(Math.abs(x-2665)>295||Math.abs(z+623)>295)return false
 const [u,v]=stationLocal(x,z)
 if(u< -222||u>234)return false
 // Northern outdoor end, under the platform canopy. The hall is
 // separately accessible one level up from the plaza.
 if(u> -177.35&&u< -123){
  const side=platformDistance(u,v)
  if(side>2.41&&side<7.85){
   const bay=(-u-125.5)/10
   return (Math.abs(side-4.93)<.71&&Math.abs(bay-Math.round(bay))<.073)||
     (Math.abs(side-5.07)<.85&&Math.min(Math.abs(u+137.14),Math.abs(u+167.14))<1.62)
  }
 }
 if((u< -120||u>127)&&v> -56&&v<39)return true
 if(u>127)return false
 // The main doors are reached from the eastern forecourt.
 if(v>56&&v<81&&Math.abs(u+36)<9.05)return false
 if(v>56&&v<81&&Math.abs(u+36)<9.6)return true
 if(v>55.15&&v<=56&&Math.abs(u+36)>2.68&&Math.abs(u+36)<9.6)return true
 if(Math.abs(u+36)<8.03&&v>24&&v<=56)return false
 if(Math.abs(u+36)<21.15&&v> -37.15&&v<=24){
  return (Math.abs(u+36)>19&&Math.abs(v+9)>27)||
    (Math.abs(Math.abs(u+36)-20)<.85&&Math.abs((v+31)/8.9-Math.round((v+31)/8.9))<.1)||
    (Math.abs(Math.abs(u+36)-13.8)<2.3&&Math.abs(v+8)<3.6)
 }
 if(u< -120)return v>(u< -194?50:14)&&v<Math.min(74,62+(u+205)*.15)
 if(v<=-55)return false
 if(u< -67)return v<72+Math.max(0,1-Math.abs(u+98)/18)*10
 if(u< -6)return v<73
 return v<(u<=63?73:55)
}
