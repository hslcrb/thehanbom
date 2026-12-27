import {throughTracks} from './line-one.js'
import * as T from 'three'
import lines from './tracks.json' with {type:'json'}

// World x,z are metres. Keep the OSM path's distance through the tile
// boundaries so sleeper spacing and the gravel texture stay in phase.
const cell=128,step=4,spacing=.62,halfGauge=1.435/2,head=.073
const key=(x,z)=>x+1024*z
const sections=new Map()
for(const [, ...xy] of throughTracks(lines)){
 let last,along=0
 for(let k=2;k<xy.length;k+=2){
  const x=xy[k-2],z=xy[k-1],dx=xy[k]-x,dz=xy[k+1]-z
  const length=Math.hypot(dx,dz)
  if(!length)continue
  const n=Math.ceil(length/step),nx=-dz/length,nz=dx/length
  if(!last)last={x,z,nx,nz,d:along}
  else{
   // Bisect a turn so both sections share the same end face.
   const scale=Math.hypot(nx+last.nx,nz+last.nz)
   if(scale>.01){last.nx=(nx+last.nx)/scale;last.nz=(nz+last.nz)/scale}
  }
  for(let i=1;i<=n;i++){
   const b={x:x+dx*i/n,z:z+dz*i/n,nx,nz,d:along+length*i/n}
   const ix=Math.floor((last.x+b.x)/(2*cell)),iz=Math.floor((last.z+b.z)/(2*cell))
   const id=key(ix,iz)
   if(!sections.has(id))sections.set(id,{x:(ix+.5)*cell,z:(iz+.5)*cell,parts:[]})
   sections.get(id).parts.push([last,b])
   last=b
  }
  along+=length
 }
}

// Keep vegetation off the rail bed without treating the line as a wall.
export function railwayClear(x,z){
 const ix=Math.floor(x/cell),iz=Math.floor(z/cell)
 for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
  const tile=sections.get(key(i,j))
  if(!tile||Math.abs(tile.x-x)>cell/2+6||Math.abs(tile.z-z)>cell/2+6)continue
  for(const [a,b] of tile.parts){
   const dx=b.x-a.x,dz=b.z-a.z
   const f=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
   if((x-a.x-f*dx)**2+(z-a.z-f*dz)**2<9)return true
  }
 }
 return false
}

// Original procedural ballast. One repeat covers four concrete sleepers.
// The rail heads and ties remain legible after the near relief is culled.
function ballast(){
 const n=256,pixels=new Uint8Array(n*n*4)
 let seed=187
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const rocks=Float32Array.from({length:n*n/9|0},()=>random()-.5)
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const x=Math.abs((i+.5)/n-.5)*3.8,d=Math.abs(((j+.5)%64)/64-.5)*spacing
  const rail=Math.abs(x-halfGauge-head/2)
  const id=Math.floor((j+random())/3)*85+Math.floor((i+random())/3)
  const grit=(rocks[id%rocks.length]*91+random()*42-21)
  let red=109+grit,green=99+grit,blue=89+grit
  if(d<.15&&x<1.32){
   const c=d<.117&&x<1.25?154+grit*.21:60+grit*.23
   red=c;green=c-6;blue=c-14
  }
  if(rail<.133){red*=.73;green*=.62;blue*=.53}
  if(rail<head/2){red=188;green=185;blue=179}
  const edge=x>1.51?.72:1,idx=4*(j*n+i)
  pixels[idx]=edge*red;pixels[idx+1]=edge*green;pixels[idx+2]=edge*blue;pixels[idx+3]=255
 }
 const tex=new T.DataTexture(pixels,n,n)
 tex.colorSpace=T.SRGBColorSpace
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.anisotropy=4;tex.needsUpdate=true
 return tex
}

function geometry(tile,height,relief){
 const xyz=[],uv=[],colors=[],indices=[]
 const steel=new T.Color(0xc1bcb0),oxide=new T.Color(0x68412d),foot=new T.Color(0x4e382a)
 const concrete=new T.Color(0xada89d),shadow=new T.Color(0x766c61)
 function quad(a,b,c,d,tint){
  const p=xyz.length/3
  for(const v of [a,b,c,d]){
   xyz.push(v[0],v[1],v[2])
   if(tint)colors.push(tint.r,tint.g,tint.b)
   else uv.push(v[3],v[4])
  }
  indices.push(p,p+1,p+2,p,p+2,p+3)
 }
 // Keep the rail heads level across the bed. Sample the shoulders on a
 // cross slope so the high side of the terrain cannot swallow the sleepers.
 const grade=p=>Math.max(height(p.x,p.z),
  height(p.x-1.47*p.nx,p.z-1.47*p.nz)-.055,
  height(p.x+1.47*p.nx,p.z+1.47*p.nz)-.055)
 for(const [a,b] of tile.parts){
  const h1=grade(a),h2=grade(b)
  const pt=(p,l,h)=>{
   const x=p.x+l*p.nx,z=p.z+l*p.nz
   return [x,(h<0?height(x,z):p===a?h1:h2)+h,z,l/3.8+.5,p.d/(4*spacing)]
  }
  const strip=(l,h,r,k,color)=>quad(pt(a,l,h),pt(a,r,k),pt(b,r,k),pt(b,l,h),color)
  if(!relief){
   strip(-1.9,-.08,-1.49,.128)
   strip(-1.49,.128,1.49,.128)
   strip(1.49,.128,1.9,-.08)
   continue
  }
  for(const side of [-1,1]){
   const mid=side*(halfGauge+head/2)
   strip(mid-.084,.208,mid+.084,.208,foot)
   strip(mid-.031,.208,mid-.031,.31,oxide)
   strip(mid+.031,.31,mid+.031,.208,oxide)
   strip(mid-head/2,.312,mid+head/2,.312,steel)
  }
  for(let d=(Math.ceil(a.d/spacing-.5)+.5)*spacing;d<b.d;d+=spacing){
   const t=(d-a.d)/(b.d-a.d),x=a.x+t*(b.x-a.x),z=a.z+t*(b.z-a.z)
   const nx=a.nx+t*(b.nx-a.nx),nz=a.nz+t*(b.nz-a.nz)
   const tie=(l,k,h)=>[x+nx*l+nz*k,h1+t*(h2-h1)+h,z+nz*l-nx*k]
   const corners=[[-1.25,-.114],[1.25,-.114],[1.25,.114],[-1.25,.114]]
   const top=corners.map(([l,k])=>tie(l,k,.201))
   const base=corners.map(([l,k])=>tie(l*1.024,k*1.16,.125))
   quad(...top,concrete)
   for(let i=0;i<4;i++){
    const j=(i+1)%4
    quad(top[i],base[i],base[j],top[j],shadow)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 if(relief)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 else g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}

export function railway(scene,height,low){
 const group=new T.Group()
 group.name='Gyeongbu approaches'
 scene.add(group)
 const solid=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
 const texture=new T.MeshLambertMaterial({side:T.DoubleSide})
 const cache=Array.from(sections.values(),tile=>({tile}))
 const far=low?510:970,near=low?96:184
 let lastX=Infinity,lastY=Infinity,lastZ=Infinity
 return p=>{
  if((p.x-lastX)**2+(p.y-lastY)**2+(p.z-lastZ)**2<16)return
  lastX=p.x;lastY=p.y;lastZ=p.z
  for(const entry of cache){
   const {tile}=entry
   const dx=Math.max(0,Math.abs(tile.x-p.x)-cell/2-4)
   const dz=Math.max(0,Math.abs(tile.z-p.z)-cell/2-4)
   const dy=dx<far&&dz<far?p.y-height(tile.x,tile.z):0
   const distance=dx*dx+dz*dz+dy*dy
   for(const type of ['bed','detail']){
    const detail=type==='detail',limit=detail?near:far
    const visible=distance<limit*limit
    if(visible&&!entry[type]){
     if(!texture.map)texture.map=ballast()
     const mesh=new T.Mesh(geometry(tile,height,detail),detail?solid:texture)
     mesh.name=type;mesh.receiveShadow=true
     group.add(mesh);entry[type]=mesh
    }
    if(!entry[type])continue
    entry[type].visible=visible
    if(distance>(limit+cell)**2){
     group.remove(entry[type]);entry[type].geometry.dispose()
     entry[type]=null
    }
   }
  }
 }
}
