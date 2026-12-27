import lines from './line-one.json' with {type:'json'}
import {station,stationLocal} from './station.js'

// d = -u increases towards Seoul. v increases eastwards across the rails.
// Smooth each change of tangent over a short interval; a quadratic segment
// meets both straights with no instantaneous rotation of a bogie.
const s=Math.sin(.456),c=Math.cos(.456)
const slope=(a,b)=>(b[1]-a[1])/(b[0]-a[0])
const joins=lines.map(({points})=>points.map((b,i)=>{
 const a=points[i-1],q=points[i+1]
 if(!a||!q)return null
 const r=Math.min(24,(b[0]-a[0])*.49,(q[0]-b[0])*.49)
 return {r,left:slope(a,b),right:slope(b,q)}
}))
export function railOffset(d,track=0){
 const points=lines[track].points
 let i=1
 while(i<points.length-1&&d>points[i][0])i++
 for(const k of [i-1,i]){
  const joint=joins[track][k]
  if(!joint)continue
  const {r,left,right}=joint,t=d-points[k][0]
  if(Math.abs(t)<=r)return points[k][1]+left*t+(right-left)*(t+r)**2/(4*r)
 }
 return points[i-1][1]+slope(points[i-1],points[i])*(d-points[i-1][0])
}
export function railWorld(d,v){
 return {x:station.x-s*d+c*v,z:station.z-c*d-s*v}
}
export const trackBase=.312
export function railPoint(d,height,track=0){
 const {x,z}=railWorld(d,railOffset(d,track))
 return {x,z,y:height(x,z)+trackBase}
}
export const railwaySample=height=>d=>lines.map((_,i)=>railPoint(d,height,i))

// Rejoin all four running lines across roads carried on their own level.
// Preserve the original data for all sidings, southern and distant approaches.
export function throughTracks(rows){
 const ids=new Set(lines.flatMap(l=>l.ways)),result=[]
 const start=216,end=2460
 for(const row of rows){
  if(!ids.has(row[0])){result.push(row);continue}
  const d=-stationLocal(row[1],row[2])[0]
  if(d<0){result.push(row);continue}
  const kept=[row[0]]
  for(let i=1;i<row.length;i+=2){
   const x=row[i],z=row[i+1]
   if(-stationLocal(x,z)[0]>=end)kept.push(x,z)
   else if(kept.length>1){
    const track=lines.findIndex(l=>l.ways.includes(row[0]))
    const point=railWorld(end,railOffset(end,track))
    kept.push(point.x,point.z)
    break
   }
  }
  if(kept.length>=5)result.push(kept)
 }
 for(let i=0;i<lines.length;i++){
  const route=[lines[i].ways[0]]
  for(let d=start;d<=end;d+=4){
   const {x,z}=railWorld(d,railOffset(d,i))
   route.push(x,z)
  }
  result.push(route)
 }
 return result
}

// The 40 m DEM contains bridges, roofs and noisy spikes. Set a gentle
// longitudinal grade between the two station datums before triangulation.
export function railGrade(grid,sample){
 const lo=sample(station.x,station.z),hi=sample(1743,-2652)
 function blend(d,a,b){
  const t=Math.min(1,Math.max(0,(d-a)/(b-a)))
  return t*t*(3-2*t)
 }
 for(let i=0;i<grid.length;i++){
  const x=i%513*40-5120,z=Math.floor(i/513)*40-10240
  if(x<1460||x>2780||z< -3110||z> -606)continue
  const [u,v]=stationLocal(x,z),d=-u
  if(d<110||d>2600)continue
  const edge=Math.max(railOffset(d)-v,v-railOffset(d,3),0)
  const amount=(1-blend(edge,62,122))*blend(d,110,195)*(1-blend(d,2460,2600))
  const level=lo+(hi-lo)*blend(d,302,2030)
  grid[i]+=(level-grid[i])*amount
 }
}

// Integrate true plan distance, not the projected station coordinate, for
// motion, stopping and car spacing. Both reference stops are lead car centres.
export const suwonStop=170,hwaseoHalt=2320
const origin=-60,last=2460,metres=[0]
for(let d=origin+1;d<=last;d++)
 metres.push(metres.at(-1)+Math.hypot(1,railOffset(d)-railOffset(d-1)))
const zero=metres[suwonStop-origin]
export const runLength=metres[hwaseoHalt-origin]-zero
export function chainage(distance){
 const target=distance+zero
 let a=0,b=metres.length-1
 while(b-a>1){
  const mid=(a+b)>>1
  if(metres[mid]<target)a=mid
  else b=mid
 }
 return origin+a+(target-metres[a])/(metres[b]-metres[a])
}
export function trainPose(distance,height){
 // Pivot about the two bogie centres. The car body follows their chord.
 const a=railPoint(chainage(distance-6.9),height)
 const b=railPoint(chainage(distance+6.9),height)
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
  yaw:Math.atan2(a.x-b.x,a.z-b.z),pitch:Math.atan2(b.y-a.y,Math.hypot(a.x-b.x,a.z-b.z))}
}
