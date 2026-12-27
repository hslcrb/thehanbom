// Park Prugio, ways 878591987 through 878592000. Collisions keep using
// the 14 OSM ways even when the higher-detail models replace their roofs.
export const hwaseo={x:2180,z:-3300,angle:0}
const vertices=new Map([
 [2217,-3286],[2189,-3350],[2161,-3409],[2142,-3471],[2107,-3373],
 [2134,-3314],[2081,-3435],[2159,-3255],[2201,-3415],[2228,-3361],
 [2260,-3293],[2273,-3235],[2215,-3207],[2150,-3187]
])
export function hwaseoFootprint([h,x,z]){
 return h>0&&vertices.get(x)===z
}
export function placeTowers(group,height){
 const base=height(hwaseo.x,hwaseo.z)
 for(const o of group.children){
  const {x,z}=o.userData
  if(vertices.get(x)!==z||!Number.isFinite(z))throw new Error('Unmapped tower '+o.name)
  o.position.y=height(x,z)-base
 }
}
