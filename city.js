import {starfield,starfieldLocal} from './starfield.js'
import {foundations} from './fortress.js'
import {railGrade} from './line-one.js'
import {skyline} from './skyline.js'
import {reliefHaze} from './ridges.js'
import {facade} from './facade.js'
import {gwonseonLocal,gwonseon} from './gwonseon.js'
import {roofTint,roofDetail} from './roofs.js'
import {cityHall} from './cityhall.js'
import {station,stationLocal} from './station.js'
import {gate,stadium,school,palace,local} from './places.js'
import * as T from 'three'
const clamp=T.MathUtils.clamp
export function elevation(data){
 const grid=Float32Array.from(data)
 // Interpolate on the same diagonal used by Three.PlaneGeometry. Bilinear
 // interpolation can put the eye underground on steep DEM cells.
 const sample=(x,z)=>{
  const u=clamp((x+5120)/40,0,512),v=clamp((z+10240)/40,0,512)
  const a=Math.min(511,Math.floor(u)),b=Math.min(511,Math.floor(v))
  const i=a+513*b,fu=u-a,fv=v-b
  if(fu+fv<=1)return grid[i]*(1-fu-fv)+grid[i+1]*fu+grid[i+513]*fv
  return grid[i+514]*(fu+fv-1)+grid[i+513]*(1-fu)+grid[i+1]*(1-fv)
 }
 for(const [site,radius,edge] of [[school,142,225],[cityHall,150,208],[gate,85,130],[stadium,195,270],...foundations]){
  const base=sample(site.x,site.z)
  for(let i=0;i<grid.length;i++){
   const r=Math.hypot((i%513)*40-5120-site.x,Math.floor(i/513)*40-10240-site.z)
   if(r<edge)grid[i]=T.MathUtils.lerp(base,grid[i],T.MathUtils.smoothstep(r,radius,edge))
  }
 }
 // Retain the school's datum through the four sloped Tap-dong lots.
 // Reserve the vertices of the triangles under every foundation.
 const campusBase=sample(school.x,school.z)
 for(let i=0;i<grid.length;i++){
  const x=(i%513)*40-5120,z=Math.floor(i/513)*40-10240
  if(Math.abs(x-school.x)>270||Math.abs(z-school.z)>315)continue
  const [a,b]=local(x,z)
  const d=Math.max(-112-a,a-66,81-b,b-188,0)
  if(d<106)grid[i]=T.MathUtils.lerp(campusBase,grid[i],T.MathUtils.smoothstep(d,57,106))
 }
 // Two separate forecourts with a through road between them.
 for(let i=0;i<grid.length;i++){
  const x=(i%513)*40-5120,z=Math.floor(i/513)*40-10240
  if(Math.abs(x-gwonseon.x)>260||Math.abs(z-gwonseon.z)>320)continue
  const [u,v]=gwonseonLocal(x,z)
  const d=Math.min(Math.max(-68-u,u-105,9-v,v-173,0),Math.max(-67-u,u-1,-114-v,v+6,0))
  if(d<114)grid[i]=T.MathUtils.lerp(campusBase,grid[i],T.MathUtils.smoothstep(d,57,114))
 }
 // One level datum for the concourse, forecourt and rail platforms.
 const platform=sample(station.x,station.z)
 for(let i=0;i<grid.length;i++){
  const x=(i%513)*40-5120,z=Math.floor(i/513)*40-10240
  if(Math.abs(x-station.x)>420||Math.abs(z-station.z)>420)continue
  const [u,v]=stationLocal(x,z)
  const edge=Math.max(-222-u,u-136,-138-v,v-96,0)
  if(edge<86)grid[i]=T.MathUtils.lerp(platform,grid[i],T.MathUtils.smoothstep(edge,41,86))
 }
 // Keep the Starfield steps continuous where triangles straddle the curb.
 const mall=sample(starfield.x,starfield.z)
 for(let i=0;i<grid.length;i++){
  const x=(i%513)*40-5120,z=Math.floor(i/513)*40-10240
  if(Math.abs(x-starfield.x)>270||Math.abs(z-starfield.z)>250)continue
  const [u,v]=starfieldLocal(x,z)
  const edge=Math.max(Math.abs(u)-128,-65-v,v-52,0)
  if(edge<85)grid[i]=T.MathUtils.lerp(mall,grid[i],T.MathUtils.smoothstep(edge,53,85))
 }
 railGrade(grid,sample)
 const palaceBase=sample(palace.x,palace.z)
 for(let i=0;i<grid.length;i++){
  const x=(i%513)*40-5120,z=Math.floor(i/513)*40-10240
  const d=Math.max(3782-x,x-3970,-2567-z,z+2370,0)
  if(d<88)grid[i]=T.MathUtils.lerp(palaceBase,grid[i],T.MathUtils.smoothstep(d,40,88))
 }
 return sample
}
export function terrain(scene,height,shader,prefix){
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const x=i*10240,z=j*10240-5120
  const geom=new T.PlaneGeometry(10240,10240,256,256).rotateX(-Math.PI/2)
  const p=geom.attributes.position
  for(let k=0;k<p.count;k++)p.setY(k,height(x+p.getX(k),z+p.getZ(k)))
  geom.computeVertexNormals()
  const map=new T.TextureLoader().load(prefix+'map'+i+j+'.webp')
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const ground=new T.Mesh(geom,new T.MeshLambertMaterial({map}))
  ground.material.onBeforeCompile=s=>{shader(s);reliefHaze(s)};ground.position.set(x,0,z);ground.receiveShadow=true;scene.add(ground)
 }
}
// Cache the mapped lane edges in 40 m cells. Only low-rise houses in the
// near-detail pass need a frontage, and through roads are poor entrance hints.
function frontages(data){
 const cells=new Map()
 for(const p of data){
  if(!(p[0]<0&&p[0]>=-6))continue
  for(let i=1;i+3<p.length;i+=2){
   const x=p[i],z=p[i+1],dx=p[i+2]-x,dz=p[i+3]-z,l2=dx*dx+dz*dz
   if(!l2)continue
   const line={x,z,dx,dz,l2,half:-p[0]/2}
   const steps=Math.ceil(Math.sqrt(l2)/40)
   for(let j=0;j<steps;j++){
    const u=x+dx*(j+.5)/steps,v=z+dz*(j+.5)/steps
    const w=15+Math.abs(dx)/(2*steps),d=15+Math.abs(dz)/(2*steps)
    for(let a=Math.floor((u-w)/40);a<=Math.floor((u+w)/40);a++)
     for(let b=Math.floor((v-d)/40);b<=Math.floor((v+d)/40);b++){
      const id=a+1024*b
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push(line)
     }
   }
  }
 }
 return (p,height,base,storey)=>{
  let winding=0,score=Infinity,best
  for(let i=0;i<p.length-2;i+=2)winding+=p[i]*p[i+3]-p[i+1]*p[i+2]
  if(!winding)return
  for(let i=0;i<p.length-2;i+=2){
   const x=p[i],z=p[i+1],dx=p[i+2]-x,dz=p[i+3]-z
   const len=Math.hypot(dx,dz)
   if(len<2.6||len>28)continue
   const bays=Math.max(1,Math.round(len/3.45))
   const nx=Math.sign(winding)*dz/len,nz=-Math.sign(winding)*dx/len
   for(let j=0;j<bays;j++){
    const u=x+dx*(j+.5)/bays,v=z+dz*(j+.5)/bays
    const lines=cells.get(Math.floor(u/40)+1024*Math.floor(v/40))
    if(!lines)continue
    for(const line of lines){
     const t=clamp(((u-line.x)*line.dx+(v-line.z)*line.dz)/line.l2,0,1)
     const a=line.x+t*line.dx-u,b=line.z+t*line.dz-v
     const front=nx*a+nz*b
     if(front<=line.half||front>line.half+12||front*front<.64*(a*a+b*b))continue
     const rank=Math.hypot(a,b)-line.half+.6*Math.abs(nx*b-nz*a)+.3*Math.abs(j+.5-bays*.5)
     if(rank>=score)continue
     const ground=height(u,v)
     if(Math.abs(ground-base)>.4||base+storey-ground<2.56)continue
     score=rank
     best={i,j,bays,ground}
    }
   }
  }
  return best
 }
}

export function city(scene,height,data,types,levels=new Map(),extend=false){
 const tiles=new Map(),mat=facade(scene)
 for(const p of data){
  if(!(p[0]>0))continue
  const x=Math.floor(p[1]/400),z=Math.floor(p[2]/400),id=x+z*100
  if(!tiles.has(id))tiles.set(id,{x:x*400+200,z:z*400+200,list:[],towers:[],lanes:[]})
  tiles.get(id).list.push(p)
  if(p[0]>=25)tiles.get(id).towers.push(p)
 }
 // Store references per tile. Expand lane segments only while building a
 // near tile, avoiding a citywide copy of the road network.
 for(const lane of data){
  if(!(lane[0]<0&&lane[0]>=-6))continue
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  for(let i=1;i<lane.length;i+=2){
   minX=Math.min(minX,lane[i]);maxX=Math.max(maxX,lane[i])
   minZ=Math.min(minZ,lane[i+1]);maxZ=Math.max(maxZ,lane[i+1])
  }
  for(let x=Math.floor((minX-45)/400);x<=Math.floor((maxX+45)/400);x++)
   for(let z=Math.floor((minZ-45)/400);z<=Math.floor((maxZ+45)/400);z++)
    tiles.get(x+z*100)?.lanes.push(lane)
 }
 function build(list,close,lanes){
  const entry=close&&lanes.length?frontages(lanes):null
  const pos=[],uv=[],col=[],idx=[],band=[]
  for(const path of list){
   const [h,...p]=path,kind=types.get(path)
   const seed=Math.abs((p[0]*3571+p[1]*193)%100)/100
   const y=height(p[0],p[1]),roof=y+h,vertices=[]
   const tone=.68+seed*.31
   const cool=seed>.68
   const roofColor=roofTint(kind,h,seed)
   const floors=levels.get(path)??Math.max(1, Math.round(h/3.15))
   const entrance=entry&&h<=18&&(kind===1||kind===6)?entry(p,height,y,h/floors):null
   for(let i=0;i<p.length-2;i+=2){
    const x=p[i],z=p[i+1],a=p[i+2],b=p[i+3]
    const length=Math.hypot(x-a,z-b)
    if(!length)continue
    vertices.push(new T.Vector2(x,z))
    const bottom=Math.min(y,height(x,z),height(a,b))-3
    const bays=Math.max(1,Math.round(length/3.45))
    const u=Math.floor(seed*4)/4,top=floors*.5,end=(bottom-y)*top/h
    const label=length<1.6||kind===0&&length<6?7:kind
    function section(start,finish,lo,hi,v0,v1,door=false){
     if(start>=finish||hi<=lo)return
     const n=pos.length/3
     const x0=x+(a-x)*start,z0=z+(b-z)*start,x1=x+(a-x)*finish,z1=z+(b-z)*finish
     pos.push(x0,lo,z0,x0,hi,z0,x1,hi,z1,x1,lo,z1)
     const l=door?-length/(2*bays):u+start*bays/4
     const r=door?-l:u+finish*bays/4
     uv.push(l,v0,l,v1,r,v1,r,v0)
     for(let j=0;j<4;j++){
      const elev=j===0||j===3?lo:hi
      const shade=tone*(.48+.52*(elev-bottom)/(roof-bottom))
      col.push(shade*(cool?.86:1),shade,shade*(cool?1:.9))
      band.push(door?(floors>=3?9:8):label)
     }
     idx.push(n,n+1,n+2,n,n+2,n+3)
    }
    if(entrance?.i===i){
     // Replace exactly one ground-floor bay. The door's UVs are metres
     // relative to its threshold. Other sections retain their original UVs.
     const l=entrance.j/bays,r=(entrance.j+1)/bays,cap=y+h/floors
     section(0,l,bottom,roof,end,top)
     section(r,1,bottom,roof,end,top)
     section(l,r,cap,roof,.5,top)
     section(l,r,bottom,cap,bottom-entrance.ground,cap-entrance.ground,true)
    }else section(0,1,bottom,roof,end,top)
   }
   if(vertices.length<3)continue
   const n=pos.length/3
   for(const {x,y:z} of vertices){
    pos.push(x,roof,z);uv.push(x/14,z/7);col.push(...roofColor);band.push(7)
   }
   const tris=T.ShapeUtils.triangulateShape(vertices,[])
   for(const tri of tris)idx.push(n+tri[2],n+tri[1],n+tri[0])
   if(close&&h<=18&&(kind===1||kind===6))roofDetail({pos,uv,col,idx,band},vertices,tris,roof,seed)
  }
  const g=new T.BufferGeometry()
  for(const [k,v,s] of [['position',pos,3],['uv',uv,2],['color',col,3],['band',band,1]])g.setAttribute(k,new T.Float32BufferAttribute(v,s))
  g.setIndex(idx);g.computeVertexNormals()
  const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;scene.add(m);return m
 }
 const horizon=extend?skyline(scene,height,tiles.values(),mat):null
 return (p,range,visible=true)=>{
  let budget=3
  const todo=[]
  for(const t of tiles.values()){
   const d=Math.hypot(t.x-p.x,t.z-p.z)
   // Keep the mapped footprints of taller buildings visible beyond the
   // near tiles. Promote a tile in place so a tower never draws twice.
   const close=d<(t.detail==='roof'?890:740)
   const near=d<range+(t.detail==='full'||t.detail==='roof'?560:300)
   const distant=d<range+(extend&&t.detail==='towers'?2820:2600)&&t.towers.length>0
   const target=!visible?null:close?'roof':near?'full':distant?'towers':null
   if(t.detail===target)continue
   if(target)todo.push([near?d:d+5000,t,target])
   else if(t.mesh)unload(t)
  }
  for(const [,t,target] of todo.sort((a,b)=>a[0]-b[0]).slice(0,budget)){
   if(t.mesh)unload(t)
   t.mesh=build(target==='towers'?t.towers:t.list,target==='roof',t.lanes)
   t.detail=target
  }
  horizon?.(p,visible)
 }
 function unload(t){
  scene.remove(t.mesh)
  t.mesh.geometry.dispose()
  t.mesh=null
  t.detail=null
 }
}
