// First nodes of the four OSM ways, in the same order as tools/tapdong.py.
// Keep the original polygons in the street index for shadows and collision.
const footprints=new Map([
 [-28,182], // 471670541 post office
 [-41,247], // 302048380 KEPCO
 [-133,208], // 302048381 HRDK
 [-138,251] // 471670542 climate centre
])
export function tapdongFootprint([h,x,z]){
 return h>0&&footprints.get(x)===z
}
export function tapdongBlocked(a,b){
 if(b<83||b>176)return false
 return (b>103.46&&b<107&&a> -74.36&&a< -67.44)||
   (Math.abs(b-84.39)<.61&&Math.abs(Math.abs(a+72.8)-1.59)<.37)||
   (b>151.1&&b<152&&[37,42,55,59].some(x=>Math.abs(a-x)<.47))||
   (Math.abs(b-175)<.31&&a> -110&&a< -94)
}
