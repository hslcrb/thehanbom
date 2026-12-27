import {gate,stadium,school} from './places.js'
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
 for(const [site,radius,edge] of [[school,142,225],[gate,85,130],[stadium,195,270]]){
  const base=sample(site.x,site.z)
  for(let i=0;i<grid.length;i++){
   const r=Math.hypot((i%513)*40-5120-site.x,Math.floor(i/513)*40-10240-site.z)
   if(r<edge)grid[i]=T.MathUtils.lerp(base,grid[i],T.MathUtils.smoothstep(r,radius,edge))
  }
 }
 return sample
}
export function terrain(scene,height,shader){
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){
  const x=i*10240,z=j*10240-5120
  const geom=new T.PlaneGeometry(10240,10240,256,256).rotateX(-Math.PI/2)
  const p=geom.attributes.position
  for(let k=0;k<p.count;k++)p.setY(k,height(x+p.getX(k),z+p.getZ(k)))
  geom.computeVertexNormals()
  const map=new T.TextureLoader().load('/map'+i+j+'.webp')
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  const ground=new T.Mesh(geom,new T.MeshLambertMaterial({map}))
  ground.material.onBeforeCompile=shader;ground.position.set(x,0,z);ground.receiveShadow=true;scene.add(ground)
 }
}
function facade(){
 const c=document.createElement('canvas');c.width=256;c.height=128
 const g=c.getContext('2d')
 g.fillStyle='#ece6da';g.fillRect(0,0,256,128)
 for(let i=0;i<4;i++){
  const x=i*64
  g.fillStyle='#cabfb2';g.fillRect(x,16,64,80)
  g.fillStyle='#384959';g.fillRect(x+5,18,54,74)
  g.fillStyle=i==1?'#aeb5b4':'#738897';g.fillRect(x+7,27,50,60)
  g.fillStyle='#ece9df';g.fillRect(x+31,18,3,74);g.fillRect(x,44,64,3)
 }
 g.fillStyle='#897f74';g.fillRect(0,119,256,4)
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace
 return new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true})
}
export function city(scene,height,data){
 const tiles=new Map(),mat=facade()
 for(const p of data){
  if(!(p[0]>0))continue
  const x=Math.floor(p[1]/400),z=Math.floor(p[2]/400),id=x+z*100
  if(!tiles.has(id))tiles.set(id,{x:x*400+200,z:z*400+200,list:[]})
  tiles.get(id).list.push(p)
 }
 function build(tile){
  const pos=[],uv=[],col=[],idx=[]
  for(const [h,...p] of tile.list){
   const y=height(p[0],p[1]),roof=y+h,vertices=[]
   const tone=.66+Math.abs(p[0]%31)/100
   for(let i=0;i<p.length-2;i+=2){
    const x=p[i],z=p[i+1],a=p[i+2],b=p[i+3],n=pos.length/3
    vertices.push(new T.Vector2(x,z))
    pos.push(x,y-4,z,x,roof,z,a,roof,b,a,y-4,b)
    const w=Math.max(.5,Math.round(Math.hypot(x-a,z-b)/6)),v=Math.round(h/3)+1
    uv.push(0,0,0,v,w,v,w,0)
    for(let j=0;j<4;j++)col.push(tone,tone,tone*.98)
    idx.push(n,n+1,n+2,n,n+2,n+3)
   }
   const n=pos.length/3
   for(const {x,y:z} of vertices){pos.push(x,roof,z);uv.push(.5,.96);col.push(.52,.57,.54)}
   for(const tri of T.ShapeUtils.triangulateShape(vertices,[]))idx.push(n+tri[2],n+tri[1],n+tri[0])
  }
  const g=new T.BufferGeometry()
  for(const [k,v,s] of [['position',pos,3],['uv',uv,2],['color',col,3]])g.setAttribute(k,new T.Float32BufferAttribute(v,s))
  g.setIndex(idx);g.computeVertexNormals()
  const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;scene.add(m);return m
 }
 return (p,range)=>{
  let budget=3
  const todo=[]
  for(const t of tiles.values()){
   const d=Math.hypot(t.x-p.x,t.z-p.z)
   if(d<range+300&&!t.mesh)todo.push([d,t])
   if(t.mesh&&d>range+1000){scene.remove(t.mesh);t.mesh.geometry.dispose();t.mesh=null}
  }
  for(const [,t] of todo.sort((a,b)=>a[0]-b[0]).slice(0,budget))t.mesh=build(t)
 }
}
