import survey from './ramparts.json' with {type:'json'}

// Distances along the trimmed polylines, not Euclidean radii. Opening lengths
// include a shoulder each side of the crossing. See docs/ramparts.md.
const spans=[[],[[6,20],[356,372],[1804,1817]],[[11,22]],[[144,178]],[[3,15],[53,75],[985,1001]]]
const levels=[[6.2,5.7],[5.7,5.1],[4.38,6.2],[5.8,4.38],[5.15,5.8]]
const cells=new Map()
const clamp=t=>Math.max(0,Math.min(1,t))
const key=(x,z)=>Math.floor(x/32)*1024+Math.floor(z/32)
function index(edge){
 const {x,z,dx,dz}=edge
 for(let i=Math.floor((Math.min(x,x+dx)-14)/32);i<=Math.floor((Math.max(x,x+dx)+14)/32);i++)
  for(let j=Math.floor((Math.min(z,z+dz)-14)/32);j<=Math.floor((Math.max(z,z+dz)+14)/32);j++){
   const k=i*1024+j
   if(!cells.has(k))cells.set(k,[])
   cells.get(k).push(edge)
  }
}
export const traces=survey.paths.map((points,id)=>{
 const edges=[]
 let length=0
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z
  const len=Math.hypot(dx,dz)
  if(len<.01)continue
  const edge={id,x,z,dx,dz,len,d:length,nx:dz/len,nz:-dx/len}
  edges.push(edge);index(edge);length+=len
 }
 function deck(d){
  const [start,end]=levels[id]
  return 5.52+(start-5.52)*clamp(1-d/54)+(end-5.52)*clamp(1-(length-d)/54)
 }
 // Return a mitred point at right angles to both adjacent segments.
 function at(d,offset=0){
  d=Math.max(0,Math.min(length,d))
  const i=edges.findIndex(e=>e.d+e.len>=d-1e-6)
  const e=edges[i],t=clamp((d-e.d)/e.len)
  const other=t<1e-6?edges[i-1]:t>.999999?edges[i+1]:null
  let {nx,nz}=e
  if(other){
   const k=1/Math.max(.76,1+nx*other.nx+nz*other.nz)
   nx=(nx+other.nx)*k;nz=(nz+other.nz)*k
  }
  return {x:e.x+t*e.dx+nx*offset,z:e.z+t*e.dz+nz*offset,nx,nz,h:deck(d),d}
 }
 const openings=spans[id]
 return {id,edges,length,at,deck,openings,under:d=>openings.some(([a,b])=>d>a&&d<b)}
})

export function nearestWall(x,z){
 let result=null,best=14*14
 const list=cells.get(key(x,z))
 if(!list)return null
 for(const e of list){
  const tx=x-e.x,tz=z-e.z
  const t=clamp((tx*e.dx+tz*e.dz)/(e.len*e.len))
  const sq=(tx-e.dx*t)**2+(tz-e.dz*t)**2
  if(sq>=best)continue
  best=sq
  const side=tx*e.nx+tz*e.nz
  const d=e.d+t*e.len,trace=traces[e.id]
  result={id:e.id,d,side,dist:Math.sqrt(sq),h:trace.deck(d),under:trace.under(d)}
 }
 return result
}

export const posts=survey.posts.map(([name,x,z,angle,w,l])=>({
 name,x,z,angle,w,l,base:nearestWall(x,z)?.h??5.52
}))
function postAt(x,z){
 return posts.find(p=>{
  const a=x-p.x,b=z-p.z
  if(Math.abs(a)>10||Math.abs(b)>10)return false
  const c=Math.cos(p.angle),s=Math.sin(p.angle)
  return Math.abs(a*c+b*s)<p.w/2+.13&&Math.abs(b*c-a*s)<p.l/2+.13
 })
}
export function rampartFootprint([h,x,z]){
 return h>0&&(!!postAt(x,z)||posts.some(p=>Math.abs(x-p.x)<p.w*.75+1&&Math.abs(z-p.z)<p.l*.75+1))
}
export function rampartClear(x,z){
 const at=nearestWall(x,z)
 return at&&(at.dist<5||at.side>0&&at.dist<12)
}
export function rampartBlocked(x,z,level=0){
 const at=nearestWall(x,z)
 if(!at)return false
 if(at.under&&level<2.5)return false
 return at.dist<.96||!!postAt(x,z)
}
export function rampartLift(x,z,level=0,height=null){
 const at=nearestWall(x,z)
 if(!at||at.side<.21||at.dist>=11.6||at.under&&level<2.5)return 0
 if((at.d<1e-6||at.d>traces[at.id].length-1e-6)&&at.dist**2-at.side**2>.01)return 0
 const edge=height&&traces[at.id].at(at.d)
 const top=height?Math.max(0,height(edge.x,edge.z)+at.h-height(x,z)):at.h
 if(at.under)return at.dist<4.2?top:0
 return top*clamp((11.6-at.dist)/7.4)
}
