import {twilight} from './sunlight.js'
import {CanvasTexture,Vector2} from 'three'

// RGB stores the contribution of paving, grass and exposed soil. A black
// pixel leaves the underlying Sentinel and WorldCover classification alone.
export const surfaces={
 parking:'#fa0000',court:'#ba0000',workyard:'#780014',park:'#004c04',
 garden:'#008248',field:'#005480',grass:'#00ef00',earth:'#0000ed',rubber:'#3e009c'
}
const key=(x,z)=>x*512+z
function spatialIndex(paths,start){
 const cells=new Map()
 for(const [id,path] of paths.entries()){
  if(start===1&&!(path[0]>0))continue
  let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity
  for(let i=start;i<path.length;i+=2){
   const x=Math.floor(path[i]/256),z=Math.floor(path[i+1]/256)
   l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)
  }
  for(let x=l;x<=r;x++)for(let z=t;z<=b;z++){
   const cell=key(x,z)
   if(!cells.has(cell))cells.set(cell,[])
   cells.get(cell).push(id)
  }
 }
 return (x,z,radius,ordered)=>{
  const found=new Set()
  for(let i=Math.floor((x-radius)/256);i<=Math.floor((x+radius)/256);i++){
   for(let j=Math.floor((z-radius)/256);j<=Math.floor((z+radius)/256);j++){
    for(const id of cells.get(key(i,j))||[])found.add(id)
   }
  }
  const ids=Array.from(found)
  if(ordered)ids.sort((a,b)=>a-b)
  return ids.map(i=>paths[i])
 }
}

// Project vertical walls onto a horizontal receiver. The hardware shadow map
// handles the first hundred metres, including terrain, cars and moving trees.
export function sweep(path,sun){
 const scale=Math.min(path[0]/Math.max(.28,sun.y),145)
 return [-scale*sun.x,-scale*sun.z]
}
function shadow(ctx,path,sun){
 const [dx,dz]=sweep(path,sun)
 for(let i=3;i<path.length;i+=2){
  const x=path[i-2],z=path[i-1],u=path[i],v=path[i+1]
  // Keep a common winding so neighbouring shadows form a union.
  if((u-x)*dz-(v-z)*dx<=0)continue
  ctx.moveTo(x,z);ctx.lineTo(u,v);ctx.lineTo(u+dx,v+dz);ctx.lineTo(x+dx,z+dz)
  ctx.closePath()
 }
}

// An agricultural plot gives the dominant orientation, but does not map
// individual vegetable rows. Clip the alternating strips to its real outline.
function cropRows(ctx,row){
 let length=0,angle=0,extent=0
 for(let i=2;i<row.length;i+=2){
  const j=i+2<row.length?i+2:2
  const dx=row[j]-row[i],dz=row[j+1]-row[i+1]
  if(Math.hypot(dx,dz)>length){length=Math.hypot(dx,dz);angle=Math.atan2(dz,dx)}
  extent=Math.max(extent,Math.hypot(row[i]-row[2],row[i+1]-row[3]))
 }
 ctx.save()
 ctx.clip()
 ctx.translate(row[2],row[3]);ctx.rotate(angle)
 ctx.beginPath()
 for(let d=0;d<extent;d+=3.75){
  ctx.moveTo(-extent,d);ctx.lineTo(extent,d)
  if(d){ctx.moveTo(-extent,-d);ctx.lineTo(extent,-d)}
 }
 ctx.strokeStyle='#009446';ctx.lineWidth=1.65;ctx.stroke()
 ctx.restore()
}

export function parcelAtlas(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d'),mask=new CanvasTexture(canvas)
 const center=new Vector2(-1e5,-1e5)
 let sites,blocks,prev
 function index(rows,buildings){
  sites=spatialIndex(rows,2)
  blocks=spatialIndex(buildings,1)
  prev=null
 }
 function update(p,sun){
  if(!sites)return
  const {direct}=twilight(sun.altitude)
  if(prev&&Math.hypot(p.x-center.x,p.z-center.y)<72&&direct===prev.direct&&
    (direct===0||Math.abs(sun.x-prev.x)+Math.abs(sun.z-prev.z)<.006))return
  prev={...sun,direct}
  const x=Math.round(p.x),z=Math.round(p.z)
  center.set(x,z)
  ctx.resetTransform()
  ctx.fillStyle='#000'
  ctx.fillRect(0,0,1024,1024)
  ctx.setTransform(1,0,0,1,512-x,512-z)
  for(const row of sites(x,z,512,true)){
   ctx.beginPath();ctx.moveTo(row[2],row[3])
   for(let i=4;i<row.length;i+=2)ctx.lineTo(row[i],row[i+1])
   ctx.closePath()
   ctx.fillStyle=surfaces[row[0]];ctx.fill()
   if(row[0]==='field')cropRows(ctx,row)
   if(row[0]==='parking'){
    ctx.lineWidth=.95;ctx.strokeStyle='#440000';ctx.stroke()
   }
  }
  // CanvasTexture is uploaded without premultiplication. Removing a fraction
  // of the opacity thus preserves the material blend in the colour channels.
  if(!direct){mask.needsUpdate=true;return}
  ctx.globalCompositeOperation='destination-out'
  ctx.fillStyle='rgba(0,0,0,'+direct*Math.min(.49,.13+sun.y*.68)+')'
  ctx.beginPath()
  for(const row of blocks(x,z,660,false))shadow(ctx,row,sun)
  ctx.fill()
  ctx.globalCompositeOperation='source-over'
  mask.needsUpdate=true
 }
 return {index,update,mask,center}
}
