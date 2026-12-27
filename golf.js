import * as T from 'three'

// OSM 779730378. u runs along the tee deck, v towards the catching net.
const outline=[[646.97,-695.26],[726.30,-735.49],[772.83,-612.65],[731.71,-590.75]]
const edges=outline.map(([x,z],i)=>{
 const [a,b]=outline[(i+1)%4],d=Math.hypot(a-x,b-z)
 return [x,z,(a-x)/d,(b-z)/d]
})
function inside(x,z,margin){
 if(x<642||x>778||z< -740||z> -586)return false
 for(const [a,b,dx,dz] of edges)if((z-b)*dx-(x-a)*dz < -margin)return false
 return true
}
export const golfBlocked=(x,z)=>inside(x,z,.55)
export const golfClear=(x,z)=>inside(x,z,3.5)
export const golfView=[836,-657,6,1.49,.105]

function netting(){
 // Keep fine threads visible as coverage at a distance via mip filtering.
 const n=128,pixels=new Uint8Array(n*n*4)
 for(let i=0;i<n*n;i++){
  const x=i%n,y=Math.floor(i/n)
  const opacity=x<2||y<2?235:x%8===0||y%8===0?180:5
  pixels.set([255,opacity,255,255],4*i)
 }
 const tex=new T.DataTexture(pixels,n,n)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.magFilter=T.LinearFilter
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.needsUpdate=true
 return tex
}

function batch(group,origin,name,material){
 const xyz=[],rgb=[],uv=[],index=[],color=new T.Color()
 function quad(a,b,c,d,tint,w=1,h=1){
  const i=xyz.length/3
  index.push(i,i+1,i+2,i,i+2,i+3)
  color.set(tint)
  for(const p of [a,b,c,d]){
   xyz.push(p.x-origin.x,p.y-origin.y,p.z-origin.z)
   rgb.push(color.r,color.g,color.b)
  }
  if(material.alphaMap)uv.push(0,0,w,0,w,h,0,h)
 }
 function finish(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  const mesh=new T.Mesh(g,material)
  mesh.castShadow=!material.transparent
  mesh.receiveShadow=true
  mesh.name=name
  group.add(mesh)
 }
 return {quad,finish}
}

export function golf(scene,height,low=false){
 const root=new T.LOD()
 root.name='푸른지대 골프클럽'
 root.position.set(716,height(716,-664),-664)
 const cloth=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
  opacity:.86,depthWrite:false,alphaMap:netting(),forceSinglePass:true})
 const solid=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82})
 function point(u,v,h=0){
  const mix=T.MathUtils.lerp
  const [a,b,c,d]=outline
  const x=mix(mix(a[0],b[0],u),mix(d[0],c[0],u),v)
  const z=mix(mix(a[1],b[1],u),mix(d[1],c[1],u),v)
  return new T.Vector3(x,height(x,z)+h,z)
 }
 const datum=point(1,0).y+.2
 const level=(u,v,h)=>point(u,v).setY(datum+h)
 function build(detail){
  const group=new T.Group()
  const frame=batch(group,root.position,'철탑과 타석',solid)
  const skin=batch(group,root.position,'방구망',cloth)
  const grass=batch(group,root.position,'인조 잔디',solid)
  const q=frame.quad
  // Two perpendicular ribbons per small member, normal to its axis.
  function rod(a,b,r,tint){
   const axis=b.clone().sub(a).normalize()
   let n=new T.Vector3(1,0,0)
   if(Math.abs(axis.x)>.9)n.set(0,1,0)
   for(let i=0;i<2;i++){
    n.cross(axis).normalize().multiplyScalar(r)
    const at=(p,s)=>p.clone().addScaledVector(n,s)
    q(at(a,1),at(a,-1),at(b,-1),at(b,1),tint)
   }
  }
  const green=0x6a8651,wire=0x284e40,mesh=0x13765f
  const rows=9,cols=6
  const vAt=j=>.067+.933*j/rows
  // Transverse suspension cables dip towards midspan. The net also
  // hangs a little below the cables between two consecutive mast rows.
  const top=(i,j)=>level(i/cols,vAt(j),34-5.6*Math.sin(Math.PI*i/cols)-.85*Math.abs(Math.sin(j*Math.PI)))
  function mast(i,j){
   const a=point(i/cols,vAt(j),-.18),b=top(i,j)
   if(!detail){
    rod(a,b,.25,green)
    return
   }
   const feet=[[-.51,-.34],[.51,-.34],[0,.56]]
   const edge=(k,t)=>a.clone().lerp(b,t).add(new T.Vector3(feet[k][0],0,feet[k][1]))
   for(let k=0;k<3;k++){
    const next=(k+1)%3
    rod(edge(k,0),edge(k,1),.082,green)
    for(let l=0;l<16;l++){
     const lo=edge(l%2?k:next,l/16),hi=edge(l%2?next:k,(l+1)/16)
     rod(lo,hi,.038,green)
     if(l%4===0)rod(edge(k,l/16),edge(next,l/16),.038,green)
    }
    rod(edge(k,1),edge(next,1),.065,green)
   }
  }
  for(let j=0;j<=rows;j++){
   mast(0,j);mast(cols,j)
   for(let i=0;i<cols;i++){
    const a=top(i,j),b=top(i+1,j)
    rod(a,b,detail ? .05 : .085,wire)
   }
  }
  for(let i=1;i<cols;i++)mast(i,rows)
  function curtain(u,v,s,t,a,b){
   const c=point(s,t),d=point(u,v)
   skin.quad(a,b,c,d,mesh,a.distanceTo(b)/2,b.distanceTo(c)/2)
   rod(a,b,.042,wire)
   if(detail)rod(c,d,.04,wire)
  }
  const steps=detail?4:1
  for(let k=0;k<rows*steps;k++){
   const j=k/steps,next=(k+1)/steps
   for(const i of [0,cols]){
    curtain(i/cols,vAt(j),i/cols,vAt(next),top(i,j),top(i,next))
   }
   for(let i=0;i<cols;i++){
    const a=top(i,j),b=top(i+1,j),c=top(i+1,next),d=top(i,next)
    skin.quad(a,b,c,d,mesh,a.distanceTo(b)/2,a.distanceTo(d)/2)
    if(detail&&i>0)rod(a,d,.022,wire)
   }
  }
  for(let i=0;i<cols;i++){
   const u=i/cols,s=(i+1)/cols
   curtain(u,1,s,1,top(i,rows),top(i+1,rows))
   const a=top(i,0),b=top(i+1,0)
   skin.quad(a,b,level(s,vAt(0),11),level(u,vAt(0),11),mesh,a.distanceTo(b)/2,10)
   q(point(u,.855,.14),point(s,.855,.14),point(s,.999,6),point(u,.999,6),0x247756)
  }
  if(detail){
   // The suspended concentric target can be seen from the open decks.
   const ring=(k,r)=>{
    const t=k*Math.PI/24
    return level(.5+Math.cos(t)*r*.039,.996,19+Math.sin(t)*r*1.82)
   }
   for(let j=0;j<5;j++)for(let i=0;i<48;i++){
    const a=j/5,b=(j+1)/5
    q(ring(i,a),ring(i,b),ring(i+1,b),ring(i+1,a),j%2?0x244738:0xe7ece2)
   }
   rod(level(.5,.996,20.8),top(3,rows),.022,wire)
  }
  // Slabs, recessed windows, three stacked open decks and hitting mats.
  const end=.067,white=0xd7d8c9
  for(const u of [0,1]){
   q(point(u,0,-.2),point(u,end,-.2),level(u,end,11.3),level(u,0,11.3),white)
  }
  q(point(0,0,-.25),point(1,0,-.25),level(1,0,11.3),level(0,0,11.3),0xabb6ad)
  q(point(0,end,-.25),point(1,end,-.25),level(1,end,0),level(0,end,0),0x596452)
  for(let k=0;k<=3;k++){
   const h=k*3.75
   const floor=(u,v)=>level(u,v,h)
   q(floor(0,0),floor(1,0),floor(1,end),floor(0,end),k===3?0x618580:0x366344)
   q(floor(0,end),floor(1,end),level(1,end,h-.28),level(0,end,h-.28),white)
   if(k===3)break
   q(level(0,.023,h+.08),level(1,.023,h+.08),level(1,.023,h+.93),level(0,.023,h+.93),0x809899)
   q(floor(0,.022),floor(1,.022),level(1,.022,h+3.75),level(0,.022,h+3.75),0x273f43)
   q(level(0,-.0004,h+1),level(1,-.0004,h+1),level(1,-.0004,h+2.92),level(0,-.0004,h+2.92),0x496262)
   const bays=35
   for(let i=0;i<bays;i++){
    const u=i/bays
    if(i%2===0){
     rod(floor(u,.044),level(u,.044,h+3.75),.16,white)
     rod(floor(u,-.001),level(u,-.001,h+3.75),.16,white)
    }
    if(!detail)continue
    rod(floor(u,.024),level(u,.024,h+3.75),.067,white)
    if(i%2===1)rod(floor(u,-.001),level(u,-.001,h+3.75),.046,0x919984)
    const pad=(a,b,v,w,c,y)=>q(...[[a,v],[b,v],[b,w],[a,w]].map(([s,t])=>level(u+s/bays,t,h+y)),c)
    pad(.1,.9,.048,.064,white,.028)
    pad(.13,.87,.049,.063,0x20352e,.048)
    q(floor(u,.05),floor(u,.065),level(u,.065,h+.36),level(u,.05,h+.78),0x587444)
   }
  }
  // Follow DEM, including the slight fall from the deck towards the south.
  const m=detail?36:12,n=detail?58:18
  for(let i=0;i<m;i++)for(let j=0;j<n;j++){
   const tile=(a,b)=>point((i+a)/m,end+(1-end)*(j+b)/n,detail ? .105 : .26)
   grass.quad(tile(0,0),tile(1,0),tile(1,1),tile(0,1),j%2?0x50894b:0x518b4f)
  }
  for(const [u,v] of [[.5,.39],[.24,.665],[.76,.665]]){
   for(const k of [0,11]){
    const x=u+(k-5.5)*.019
    q(point(x,v-.041,.32),point(x,v,1.1),point(x,v+.041,.32),point(x,v,.14),0x487642)
   }
   for(let i=0;i<11;i++){
    const p=(s,t)=>point(u+(i+s-5.5)*.019,v+t*.041,t===0?1.1:.32)
    for(const j of [-1,1])q(p(0,j),p(1,j),p(1,0),p(0,0),i%2?0x477745:0xcbd468)
   }
  }
  frame.finish();grass.finish();skin.finish()
  return group
 }
 root.addLevel(build(true),0)
 root.addLevel(build(false),low?220:370,.12)
 scene.add(root)
 return root
}
