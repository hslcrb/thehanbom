// Derive local through lanes from the same directed OSM graph as the driver.
// No turns across junctions where there is no aligned outgoing road.
import {signalAxes} from './crossings.js'
import crossings from './crossings.json' with {type:'json'}
import line from './bus-route.json' with {type:'json'}

const tile=256,key=(x,z)=>x*2048+z
const axes=signalAxes(crossings.signals)
const busWays=new Map(line.ways.map(([id,...ends])=>[id,ends]))
function reserved(p,id){
 const ends=busWays.get(id)
 if(!ends)return ()=>false
 const [x,z,a,b]=ends
 const index=(u,v)=>p.findIndex((x,i)=>i%2===1&&x===u&&p[i+1]===v)
 const from=index(x,z),to=index(a,b)
 return (i,d)=>d*(i-from)>=0&&d*(to-i)>0
}

// Match the stripe intervals in streets.js. On roads without lane tags,
// keep to the right half of two-way streets. Avoid the outside bus lane.
export function laneOffset(width,one,lanes,d){
 if(width<11)return one?0:width/4
 const fallback=one?Math.round(width/3.6):2*Math.floor(width/6.4)
 const n=Math.max(one?1:2,Math.min(lanes||fallback,Math.floor(width/2.5)))
 const i=one?Math.floor((n-1)/2):d>0?Math.floor(n/2):Math.floor(n/2)-1
 return (one?1:d)*((i+.5)/n-.5)*(width-.78)
}

function route(edges,lights){
 // Merge the right-lane offsets at a join. Spread large lane shifts over
 // the adjacent segments rather than jumping sideways at a way boundary.
 const points=edges.map((e,i)=>{
  const a=edges[i-1]||e
  return [e.x-(a.dz*a.offset+e.dz*e.offset)/2,e.z+(a.dx*a.offset+e.dx*e.offset)/2]
 })
 const last=edges.at(-1)
 points.push([last.a-last.dz*last.offset,last.b+last.dx*last.offset])
 const parts=[],signals=[]
 let length=0
 for(let i=0;i<edges.length;i++){
  const [x,z]=points[i],[a,b]=points[i+1],l=Math.hypot(a-x,b-z)
  if(l<.1)continue
  const dx=(a-x)/l,dz=(b-z)/l
  if(dx*edges[i].dx+dz*edges[i].dz<.42)return
  const {width,id,d}=edges[i]
  const part={x,z,dx,dz,l,s:length,width,id,d}
  parts.push(part)
  for(const light of lights){
   const u=light.x-x,v=light.z-z,t=dx*u+dz*v,r=dx*v-dz*u
   // The pole stands on the right curb. Its lens faces approaching traffic.
   if(t<0||t>l||r<-.6||r>width*.65+2||dx*light.dx+dz*light.dz<.8)continue
   signals.push({s:length+t-7.4,shift:light.shift})
  }
  length+=l
 }
 if(length<140)return
 function sample(s){
  let a=0,b=parts.length
  while(a+1<b){
   const i=(a+b)>>1
   if(parts[i].s<=s)a=i
   else b=i
  }
  const q=parts[a],u=s-q.s
  return {x:q.x+u*q.dx,z:q.z+u*q.dz,part:q}
 }
 function pose(s){
  const a=sample(s-1.38),b=sample(s+1.38),m=sample(s)
  const dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)
  m.x=(a.x+b.x+2*m.x)*.25
  m.z=(a.z+b.z+2*m.z)*.25
  m.dx=dx/l;m.dz=dz/l
  return m
 }
 return {length,parts,pose,signals}
}

export function trafficNetwork(paths,metadata,lanes={}){
 const cells=new Map()
 for(const [i,one,,id] of metadata){
  const p=paths[i]
  if(!(p?.[0]<=-6))continue
  const row={p,one,id}
  let previous
  for(let j=1;j<p.length-2;j+=2){
   const x=p[j],z=p[j+1],a=p[j+2],b=p[j+3]
   for(let u=Math.floor(Math.min(x,a)/tile);u<=Math.floor(Math.max(x,a)/tile);u++){
    for(let v=Math.floor(Math.min(z,b)/tile);v<=Math.floor(Math.max(z,b)/tile);v++){
     const k=key(u,v)
     if(k===previous)continue
     if(!cells.has(k))cells.set(k,[])
     cells.get(k).push(row);previous=k
    }
   }
  }
 }
 return (px,pz)=>{
  const rows=new Set(),x0=Math.floor(px/tile),z0=Math.floor(pz/tile)
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
   for(const row of cells.get(key(x0+i,z0+j))||[])rows.add(row)
  }
  const nodes=new Map(),edges=[],matches=[]
  for(const {p,one,id} of rows){
   const count=lanes[[p[1],p[2],p.at(-2),p.at(-1)]]?.[1]
   const busLane=reserved(p,id)
   for(const d of [1,-1]){
    if(d*one<0)continue
    const offset=laneOffset(-p[0],one,count,d)
    for(let i=d>0?1:p.length-2;i>=1&&i<p.length-1&&i+2*d>=1&&i+2*d<p.length-1;i+=2*d){
     if(busLane(i,d))continue
     const x=p[i],z=p[i+1],a=p[i+2*d],b=p[i+2*d+1],l=Math.hypot(a-x,b-z)
     if(!l||Math.min(x,a)>px+580||Math.max(x,a)<px-580||Math.min(z,b)>pz+580||Math.max(z,b)<pz-580)continue
     const e={id,d,x,z,a,b,dx:(a-x)/l,dz:(b-z)/l,width:-p[0],offset}
     const start=x*65536+z
     if(!nodes.has(start))nodes.set(start,[])
     nodes.get(start).push(e)
     edges.push(e)
    }
   }
  }
  for(const e of edges){
   for(const n of nodes.get(e.a*65536+e.b)||[]){
    const alignment=e.dx*n.dx+e.dz*n.dz
    if(alignment<.61)continue
    matches.push({e,n,score:alignment+(e.id===n.id?.13:0)-Math.abs(n.width-e.width)*.018})
   }
  }
  matches.sort((a,b)=>b.score-a.score)
  for(const {e,n} of matches)if(!e.next&&!n.prev){e.next=n;n.prev=e}
  const lights=[]
  for(const row of crossings.signals){
   const [x,z,angle]=row
   if(Math.abs(x-px)>550||Math.abs(z-pz)>550)continue
   lights.push({x,z,dx:Math.sin(angle*.001),dz:Math.cos(angle*.001),shift:21*axes.get(row)})
  }
  const routes=[]
  for(const e of edges){
   if(e.prev)continue
   const chain=[]
   for(let n=e;n;n=n.next)chain.push(n)
   const lane=route(chain,lights)
   if(lane)routes.push(lane)
  }
  return routes
 }
}
