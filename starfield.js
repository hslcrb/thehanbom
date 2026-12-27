// OSM 916917808. The glass ribbons are rotated into the city axes in Blender.
export const starfield={x:1918,z:-3054,angle:0}
const a=.455,c=Math.cos(a),s=Math.sin(a)
export function starfieldWorld(u,v){
 return [starfield.x+c*u-s*v,starfield.z-s*u-c*v]
}
export function starfieldLocal(x,z){
 const dx=x-starfield.x,dy=starfield.z-z
 return [dx*c+dy*s,dy*c-dx*s]
}

export function starfieldFootprint([h,x,z]){
 return h>0 && x===1800 && z===-3048
}
export function starfieldClear(x,z){
 if(Math.abs(x-1918)>160||Math.abs(z+3054)>126)return false
 const [u,v]=starfieldLocal(x,z)
 return u>=-129&&u<=128&&v>=-64&&v<=53
}

// At street height the curtain wall steps back from the cantilever. Leave
// the space under the circular opening free, including the diagonal approach.
const outline=[
 [-108,44], [104,44],[109,43],[112,39],[115,10],[110,8],[110,-8],
 [117,-10],[120,-37],[119,-43],[116,-46],[111,-48],[-82,-48],
 [-87,-47],[-90,-44],[-91,-40],[-94,-38],[-106,-26],[-109,-25],
 [-113,-25],[-116,-23],[-118,-19],[-116,0],[-119,24],[-118,34],[-115,41]
]
export function starfieldBlocked(x,z){
 if(!starfieldClear(x,z))return false
 const [u,v]=starfieldLocal(x,z)
 let inside=false
 for(let i=0,j=outline.length-1;i<outline.length;j=i++){
  const [x1,y1]=outline[i], [x2,y2]=outline[j]
  const dx=x2-x1,dy=y2-y1
  const t=Math.min(1,Math.max(0,((u-x1)*dx+(v-y1)*dy)/(dx*dx+dy*dy)))
  if((u-x1-t*dx)**2+(v-y1-t*dy)**2<.50**2)return true
  if((y1>v)!==(y2>v)&&u<x1+(v-y1)*dx/dy)inside=!inside
 }
 if(inside)return true
 const r=Math.hypot(u+92,v+22)
 const angle=180+Math.atan2(-v-22,-u-92)*180/Math.PI
 // Balcony columns and the curved open stair down to the pavement.
 if(angle>228&&angle<267&&r>30.4&&r<35.8)return true
 for(const [radius,degrees] of [[29,188],[31,211],[31,231],[18,198],[18,251],[27,266]]){
  if(Math.hypot(u+92-radius*Math.cos(degrees*Math.PI/180),
                v+22-radius*Math.sin(degrees*Math.PI/180))<1.12)return true
 }
 return false
}
export function starfieldLift(x,z){
 if(!starfieldClear(x,z))return 0
 const [u,v]=starfieldLocal(x,z)
 return (u>=-127&&u<=125&&v>=-51&&v<=50 ||
         u>=-127&&u<=-45&&v>=-63&&v< -51 ||
         u>=61&&u<=125&&v>=-63&&v< -51)?.09:0
}
function view(u,v,h,tu,tv,th) {
 const [x,z]=starfieldWorld(u,v), [tx,tz]=starfieldWorld(tu,tv)
 return [x,z,h,Math.atan2(x-tx,z-tz),Math.atan2(th-h,Math.hypot(tx-x,tz-z))]
}
export const starfieldViews=[
 ['스타필드 수원','starfield',view(-146,-103,8.4,-85,-37,21)],
 ['화서역 쪽 출입구','starfield-entry',view(-120,-56,1.67,-100,-32,7.3)],
 ['스타필드 옥상','starfield-roof',view(168,-105,130,13,0,34)]
]
