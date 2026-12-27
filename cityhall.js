// Site of OSM way 38141277. Positive u follows Hyowon-ro eastward and
// positive v leads out of the front gate. CityHall.blend includes this rotation.
export const cityHall={x:5206,z:-381,angle:0}
const c=Math.cos(.313),s=Math.sin(.313)
export function cityHallLocal(x,z){
 const dx=x-cityHall.x,dz=z-cityHall.z
 return [c*dx+s*dz,c*dz-s*dx]
}
function view(u,v,h,toU,toV,pitch){
 return [cityHall.x+c*u-s*v,cityHall.z+s*u+c*v,h,Math.atan2(u-toU,v-toV)-.313,pitch]
}
export const cityHallView=view(-45,132,43,-5,-10,-.211)
export const cityHallWalkView=view(10.13,69.65,1.73,.53,22,.137)

// Ways 656614689 and 656614690 have untagged outlines in this OSM extract.
// Match their first coordinates if a future extract adds the building tag.
export function cityHallFootprint([h,x,z]){
 return h>0&&((x===5160&&z===-426)||(x===5268&&z===-430))
}

export function cityHallClear(x,z){
 if(Math.abs(x-5206)>111||Math.abs(z+381)>111)return false
 const [u,v]=cityHallLocal(x,z)
 return Math.abs(u)<68&&Math.abs(v)<81
}

export function cityHallBlocked(x,z){
 if(Math.abs(x-5206)>111||Math.abs(z+381)>111)return false
 const [u,v]=cityHallLocal(x,z)
 if(v< -31)return u> -58&&u<44&&v> -66&&v<(u< -51||u>37?-50:-41)
 if(v< -7)return (v> -29.7&&u> -58.5&&u<46.6&&v<(u< -50||u>38?-10:-7))
 if(v<21.4&&u> -31&&u<25)return true
 if(v>=21.4&&v<30.8&&Math.abs(u+3)<26.1&&Math.abs(u+3)>9.6)return true
 if(v>36.3&&v<38.2&&Math.abs(Math.abs(u+3)-2.87)<.63)return true
 if(v>62.5&&v<67.6&&u> -8.8&&u< -4.6)return true
 if((v>61&&v<68.9&&u>1.02&&u<2.48)||(Math.abs(v-63.43)<.58&&Math.abs(u-3.25)<.53))return true
 if(Math.abs(u+2)<1.07&&Math.abs(v-44)<1.07)return true
 if(v>65&&v<69&&[13.74,19.2,-17.2,-22.5].some(a=>Math.hypot(u-a,v-67)<2))return true
 if(v>36.7&&v<60.5&&(Math.abs(u+19.8)<1.24||Math.abs(u-16.3)<1.24))return true
 if(v>=62&&v<=74.4&&(Math.abs(u+6.3)<1.24||Math.abs(u-2.3)<1.24))return true
 return ((Math.abs(u+42)<14.5||Math.abs(u-36)<14.5)&&
   ((v>28&&v<61.5)||(Math.abs(v-9)<1.5&&(Math.abs(u+42)<1.4||Math.abs(u-36)<1.4))))
}
