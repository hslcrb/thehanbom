import ring from './east-barbican.json' with {type:'json'}

// OSM 1024546130, 1024546133. In plan a points north, b east.
export const changnyong={x:4887.78,z:-3084.62,angle:Math.PI/2}
export function changnyongFootprint([h,x,z]){
 return h>0&&x>4881&&x<4905&&z>-3095&&z< -3072
}
function inCrescent(a,b){
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const [x,y]=ring[i],[u,v]=ring[j]
  if((y>b)!==(v>b)&&a<x+(b-y)*(u-x)/(v-y))hit=!hit
 }
 return hit
}
export function changnyongBlocked(x,z,level=0){
 const a=changnyong.z-z,b=x-changnyong.x,t=Math.abs(a)
 if(t>17.2||b>16||b< -5.7)return false
 if(b>5.4&&inCrescent(a,b))return true
 if(t>8.4)return false
 if(level>4.95)return b>=-3.88||b< -5.42
 return t>1.57&&Math.abs(b)<5.59
}
export function changnyongLift(x,z,level=0){
 const a=Math.abs(changnyong.z-z),b=x-changnyong.x
 if(a>=8.4&&a<17.04&&b>=-5.54&&b< -2.94)return 5.8*(17.04-a)/8.64
 if(level>4.95&&a<8.4&&Math.abs(b)<5.55)return 5.81
 return 0
}
export const changnyongViews=[
 ['창룡문 옹성','changnyong',[4924,-3103.6,12.45,2.08,-.188],null,32],
 ['창룡문 안쪽','east-arch',[4857,-3080.8,1.73,-1.437,.119],null,34],
 ['창룡문 청룡','east-dragon',[4885.8,-3084.62,1.73,-1.571,.877],null,74]
]
