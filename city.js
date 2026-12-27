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
 for(const [site,radius,edge] of [[school,142,225],[cityHall,150,208],[gate,85,130],[stadium,195,270]]){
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
  ground.material.onBeforeCompile=shader;ground.position.set(x,0,z);ground.receiveShadow=true;scene.add(ground)
 }
}
function facade(){
 const map=new T.TextureLoader().load('/facades.webp')
 map.wrapS=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true})
 // Select the atlas band per wall in the same draw call. Explicit gradients
 // keep mip levels continuous as a repeated storey wraps to the next row.
 material.onBeforeCompile=s=>{
  s.vertexShader='attribute float band; varying float usage;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nusage=band;')
  s.fragmentShader='varying float usage;\n'+s.fragmentShader.replace('#include <map_fragment>',`
    vec2 uvWall=vec2(vMapUv.x,(7.-usage+.005+.99*fract(vMapUv.y))*.125);
    vec2 uvGrad=vMapUv*vec2(1.,.125);
    diffuseColor*=textureGrad(map,uvWall,dFdx(uvGrad),dFdy(uvGrad));
  `)
 }
 return material
}
export function city(scene,height,data,types,levels=new Map()){
 const tiles=new Map(),mat=facade()
 for(const p of data){
  if(!(p[0]>0))continue
  const x=Math.floor(p[1]/400),z=Math.floor(p[2]/400),id=x+z*100
  if(!tiles.has(id))tiles.set(id,{x:x*400+200,z:z*400+200,list:[],towers:[]})
  tiles.get(id).list.push(p)
  if(p[0]>=25)tiles.get(id).towers.push(p)
 }
 function build(list,close){
  const pos=[],uv=[],col=[],idx=[],band=[]
  for(const path of list){
   const [h,...p]=path,kind=types.get(path)
   const seed=Math.abs((p[0]*3571+p[1]*193)%100)/100
   const y=height(p[0],p[1]),roof=y+h,vertices=[]
   const tone=.68+seed*.31
   const cool=seed>.68
   const roofColor=roofTint(kind,h,seed)
   const floors=levels.get(path)??Math.max(1, Math.round(h/3.15))
   for(let i=0;i<p.length-2;i+=2){
    const x=p[i],z=p[i+1],a=p[i+2],b=p[i+3],n=pos.length/3
    const length=Math.hypot(x-a,z-b)
    if(!length)continue
    vertices.push(new T.Vector2(x,z))
    const bottom=Math.min(y,height(x,z),height(a,b))-3
    const w=Math.max(1,Math.round(length/3.45))/4
    pos.push(x,bottom,z,x,roof,z,a,roof,b,a,bottom,b)
    const u=Math.floor(seed*4)/4,top=floors*.5,end=(bottom-y)*top/h
    uv.push(u,end,u,top,u+w,top,u+w,end)
    for(let j=0;j<4;j++){
     const shade=tone*(j===0||j===3?.48:1)
     col.push(shade*(cool?.86:1),shade,shade*(cool?1:.9))
     band.push(length<1.6||kind===0&&length<6?7:kind)
    }
    idx.push(n,n+1,n+2,n,n+2,n+3)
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
 return (p,range,visible=true)=>{
  let budget=3
  const todo=[]
  for(const t of tiles.values()){
   const d=Math.hypot(t.x-p.x,t.z-p.z)
   // Keep the mapped footprints of taller buildings visible beyond the
   // near tiles. Promote a tile in place so a tower never draws twice.
   const close=d<(t.detail==='roof'?890:740)
   const near=d<range+(t.detail==='full'||t.detail==='roof'?560:300)
   const distant=d<range+2600&&t.towers.length>0
   const target=!visible?null:close?'roof':near?'full':distant?'towers':null
   if(t.detail===target)continue
   if(target)todo.push([near?d:d+5000,t,target])
   else if(t.mesh)unload(t)
  }
  for(const [,t,target] of todo.sort((a,b)=>a[0]-b[0]).slice(0,budget)){
   if(t.mesh)unload(t)
   t.mesh=build(target==='towers'?t.towers:t.list,target==='roof')
   t.detail=target
  }
 }
 function unload(t){
  scene.remove(t.mesh)
  t.mesh.geometry.dispose()
  t.mesh=null
  t.detail=null
 }
}
