// OSM roof centres, half extents, bearing of the inscribed facade (+local Z).
import * as T from 'three'
const east=[4696.795,-3151.11,9.05,7.69,Math.atan2(9.7,15.26)]
const west=[3567.955,-2302.71,5.47,5.34,Math.PI/2-.059]
const tower=[3547.98,-2305.91,4.1,4.1,Math.PI/2-.059]
const sites=[east,west,tower]
function inside(x,z,p,pad){
 const dx=x-p[0],dz=z-p[1]
 if(Math.abs(dx)>18||Math.abs(dz)>18)return false
 const c=Math.cos(p[4]),s=Math.sin(p[4])
 const u=Math.abs(dx*c-dz*s),v=dx*s+dz*c
 if(p===tower)return Math.hypot(dx,dz)<4.2+pad||u<1.2+pad&&v>0&&v<6.4+pad
 const step=p===east?u<4.6+pad&&v<10.1+pad:u<1.2+pad&&v<6.46+pad
 return u<p[2]+pad&&Math.abs(v)<p[3]+pad||v>0&&step
}
export function commandFootprint([h,x,z]){
 return h>0&&sites.some(s=>inside(x,z,s,.9))
}
export function commandBlocked(x,z){
 return sites.some(s=>inside(x,z,s,s===west?-.5:.07))
}
export function commandClear(x,z){
 return sites.some(s=>inside(x,z,s,3.3))
}

const ink=0x33343a,red=0x973e31,pine=0x305641,jade=0x598d72,ivory=0xedddbe,stone=0xbcae98
const mix=(a,b,t)=>a+(b-a)*t
function build(site,height,low,material){
 const [cx,cz,w,d,angle]=site,E=site===east,W=site===west
 const grade=(u,v)=>height(cx+u*Math.cos(angle)+v*Math.sin(angle),cz+v*Math.cos(angle)-u*Math.sin(angle))
 const y0=Math.max(...[-w,w].flatMap(u=>[-d,d].map(v=>grade(u,v))))+(E?.82:.24)
 let sign
 const verts=[],rgb=[],uv=[],index=[],c=new T.Color()
 let seed=137
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 function face(color,a,b,f,g){
  const i=verts.length/3
  c.set(color)
  for(const p of g?[a,b,f,g]:[a,b,f]){
   verts.push(p[0],p[1],p[2]);rgb.push(c.r,c.g,c.b)
   const timber=color===red||color===pine
   uv.push((p[0]+p[2]*.73)*(timber?2:.54),(p[1]-.4*p[2])*(timber?.22:.54))
  }
  index.push(i,i+1,i+2)
  if(g)index.push(i,i+2,i+3)
 }
 function band(color,a,b,cap=true){
  for(let i=0;i<a.length;i++){
   const j=(i+1)%a.length
   face(color,a[i],b[i],b[j],a[j])
   if(cap&&i>=2){face(color,a[0],a[i-1],a[i]);face(color,b[0],b[i],b[i-1])}
  }
 }
 const rect=(x,y,z,a,b)=>[[x-a/2,y,z-b/2],[x+a/2,y,z-b/2],[x+a/2,y,z+b/2],[x-a/2,y,z+b/2]]
 function box(col,x,y,z,a,h,b,taper=1){
  band(col,rect(x,y-h/2,z,a,b),rect(x,y+h/2,z,a*taper,b*taper))
 }
 function circle(x,y,z,r,n){
  return Array.from({length:n},(_,i)=>{
   const a=(i+.5)*Math.PI*2/n
   return [x+r*Math.sin(a),y,z+r*Math.cos(a)]
  }).reverse()
 }
 function post(col,x,z,base,h,r,end=r,n=low?8:12){
  band(col,circle(x,base,z,r,n),circle(x,base+h,z,end,n))
 }
 function stick(col,a,b,r,n=4){
  const A=new T.Vector3(...a),B=new T.Vector3(...b)
  const V=B.clone().sub(A).normalize()
  const L=V.clone().cross(Math.abs(V.y)>.96?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize()
  const R=V.clone().cross(L)
  const ring=p=>Array.from({length:n},(_,i)=>{
   const t=2*Math.PI*(.5+i)/n
   return p.clone().addScaledVector(L,r*Math.cos(t)).addScaledVector(R,-r*Math.sin(t)).toArray()
  })
  band(col,ring(A),ring(B))
 }
 function stairs(width,z,bottom,top,count,x=0){
  for(let i=0;i<count;i++){
   const h=(top-bottom)*(i+1)/count
   box(i%2?stone:0xd3c5af,x,bottom+h/2-.5,z+.188+.37*(count-i-1),width,h+1,.366)
  }
 }
 // The gable starts above the halfway course. Constrain both roof planes
 // to use exactly the same corner curve so the raised hips remain closed.
 function roof(a,b,y,h,r,hip){
  const levels=low?4:6
  for(let side=0;side<4;side++){
   const lateral=side%2,sign=side<2?1:-1
   const point=(s,t,dy=0)=>{
    const X=hip?mix(r,a,Math.max(0,t*2-1)):mix(r,a,t)
    const Z=mix(hip?0:r,b,t)
    const Y=y+h*Math.max(0,1-t)**1.85+.64*t*t*s**4+dy
    return lateral?[sign*X,Y,s*Z]:[s*X,Y,sign*Z]
   }
   const start=lateral&&hip?levels/2:0
   const count=Math.ceil((lateral?b:a)*(low?4:7))
   for(let i=0;i<count;i++){
    const u=i*2/count-1,v=(i+1)*2/count-1
    const col=[0x3b3d43,0x444449,0x484747,0x444447][Math.floor(rand()*4)]
    for(let j=start;j<levels;j++){
     const t=j/levels,k=(j+1)/levels
     face(col,point(u,t),point(v,t),point(v,k),point(u,k))
     if(!low||j>=levels-2){
      // Raised tile ribs taper towards the crown.
      const du=.32/count
      const top=point(u,t,.085),end=point(u,k,.085)
      face(0x5c5957,point(u-du,t),top,end,point(u-du,k))
      face(0x4b4a49,point(u+du,t),top,end,point(u+du,k))
     }
    }
    for(const [dy,ex,col] of [[0,-.12,ink],[-.12,-.18,red],[-.18,-.32,pine],[-.32,-.38,jade]]){
     face(col,point(u,1,dy),point(v,1,dy),point(v,1,ex),point(u,1,ex))
    }
    face(0x385744,point(u,.36,-.35),point(v,.36,-.35),point(v,1,-.38),point(u,1,-.38))
    if(!low){
     stick(0x425e50,point(u,.64,-.4),point(u,1,-.38),.105)
     const disk=(col,t,off,r)=>{
      const [x,y,z]=point(u,t,off)
      const at=(a,b)=>lateral?[x,y+b*r,z+a*r]:[x+a*r,y+b*r,z]
      const edge=[]
      for(let j=0;j<8;j++)edge.push(at(Math.cos(j*Math.PI/4),Math.sin(j*Math.PI/4)))
      // Shared vertices are unnecessary for this flat octagon.
      for(let j=2;j<8;j++)face(col,edge[0],edge[j-1],edge[j])
     }
     disk(ivory,1.009,-.38,.059)
     disk(ink,1.006,0,.113)
     disk(0x63605c,1.008,0,.066)
    }
   }
   if(!lateral)for(const s of [-1,1]){
    for(let j=hip?levels/2:0;j<levels;j++){
     const path=(step,off)=>point(s,step/levels,off)
     stick(0xc9bba5,path(j,.11),path(j+1,.11),.19)
     stick(ink,path(j,.244),path(j+1,.244),.089)
    }
    const [X,Y,Z]=point(s,1)
    post(ink,X,Z,Y+.06,.37,.135,.1)
   }
   if(hip&&lateral){
    const x=r*sign,top=[x,y+h+.14,0],e=point(1,.5,.01)
    face(0x645b52,top,point(-1,.5,.01),e)
    for(const way of [-1,1]){
     const p=point(way,.5,.04)
     stick(red,p,top,.22)
     stick(0xd5c2a3,[p[0],p[1]+.26,p[2]],[x,y+h+.4,0],.185)
     stick(ink,[p[0],p[1]+.39,p[2]],[x,y+h+.54,0],.096)
    }
    for(let j=1;j<4;j++)for(let k=1-j;k<j;k+=2)
     box(ivory,x,y+h-(y+h-e[1])*j*.24,k*.75,.06,.145,.145)
   }
  }
  if(hip){
   box(0xcfbea1,0,y+h+.19,0,r*2+.34,.51,.35)
   box(ink,0,y+h+.46,0,r*2+.42,.092,.39)
  }
 }
 if(site===tower){
  const ring=(y,r)=>circle(0,y,0,r,8)
  band(0x5a5551,ring(-2.4,4.14),ring(.04,4.14))
  band(stone,ring(-.26,4.18),ring(.17,4.18))
  const radius=y=>4.09-y*.34
  band(ink,ring(0,4.05),ring(2.94,3.05))
  const unit=ring(0,1)
  for(let i=0;i<8;i++){
   const j=(i+1)%8
   const at=(y,t,off=0)=>{
    const r=radius(Math.min(2.9,y))+off
    return [mix(unit[i][0],unit[j][0],t)*r,y,mix(unit[i][2],unit[j][2],t)*r]
   }
   stick(stone,at(0,0),at(2.93,0),.164)
   const opening=at(0,.5)[2]>3.4
   const rows=low?9:28
   for(let m=0;m<rows;m++){
    const h=.18+m*2.75/rows,q=h+2.75/rows-.009
    const n=low?2:7
    for(let k=0;k<=n;k++){
     const l=Math.max(0,(k-m%2*.5)/n),r=Math.min(1,(k+1-m%2*.5)/n)-.005
     if(r>l)face([0x66615a,0x535355,0x5a5754,0x4c4a48][Math.floor(rand()*4)],at(h,l),at(q,l),at(q,r),at(h,r))
    }
   }
   if(!opening){
    for(const [a,b,h,q,col] of [[.05,.95,2.88,3.51,0x5b5956],[.05,.44,3.51,3.81,0x656462],[.56,.95,3.51,3.81,0x656462],[.05,.95,3.81,4.08,0x5b5956],[.03,.97,4.08,4.19,0x98928b]]){
     const slice=y=>[at(y,a),at(y,b),at(y,b,-.38),at(y,a,-.38)]
     band(col,slice(h),slice(q))
    }
   }
  }
  stairs(2.15,3.04,grade(0,6)-y0-.09,2.94,9)
 }else{
  const nx=E?5:3,nz=E?4:3,a=E?6.13:3.44,b=E?4.8:3.44,y=E?4.72:4.13
  const A=E?8.88:4.82,B=E?7.42:4.82
  box(0x867569,0,-1.9,0,A*2,3.74,B*2)
  for(const s of [-1,1]){
   for(let j=0;j<6;j++){
    const n=E?13:8
    for(let i=0;i<n;i++){
     const f=(i+.5)*2/n-1
     const col=[stone,0xb1a18a,0xc9b9a0,0xbfad98][Math.floor(rand()*4)]
     box(col,A*f,-.18-.347*j,s*B,A*2/n-.018,.333,.15)
     box(col,s*A,-.18-.347*j,B*f,.15,.333,B*2/n-.018)
    }
   }
  }
  box(stone,0,-.09,0,A*2+.24,.18,B*2+.24)
  box(0x675d53,0,.018,0,2*A-.16,.04,2*B-.16)
  if(E){
   const start=grade(0,9.54)-y0-.14
   for(const x of [-3.04,0,3.04])stairs(x?2.05:3.55,B,start,0,6,x)
   for(const x of [-4.18,-1.89,1.89,4.18]){
    stick(stone,[x,start+.24,9.58],[x,.095,B],.15)
    box(stone,x,start-.18,9.59,.29,.9,.34)
   }
   stairs(1.88,b+.12,.025,.58,3)
  }else stairs(1.34,B,grade(0,5.93)-y0-.1,0,3)
  box(0x49362c,0,.29,0,a*2+.2,.52,b*2+.2)
  for(let j=0;j<8;j++)box(j%2?0x79533a:0x79573e,0,.57,(j-3.5)*b/4,a*2,.064,b/4-.02)
  for(let i=0;i<=nx;i++){
   const x=(i*2/nx-1)*a
   for(let j=0;j<=nz;j++){
    const z=(j*2/nz-1)*b
    if(E&&i&&i<nx&&j&&j<nz&&j!==1)continue
    const plinth=E?.66:.99
    box(stone,x,plinth/2,z,.72,plinth,.72,.83)
    post(red,x,z,plinth,y-.47-plinth,.272,.217)
    for(const [h,l,col] of [[.96,.78,red],[.81,.9,jade],[.68,1.17,pine],[.54,1.42,0x8d4436],[.43,1.77,jade]])
     box(col,x,y-h,z,l,.134,l*.76)
   }
   const beams=(l,col,h,span,breadth)=>box(col,x,l,0,breadth,h,span)
   beams(y-.82,pine,.5,2*b+.6,.34)
   beams(y-.62,jade,.11,2*b+1,.4)
   beams(y-.44,red,.14,2*b+1.48,.46)
  }
  for(let j=0;j<=nz;j++){
   const z=(j*2/nz-1)*b
   for(const [h,l,col] of [[.96,.26,pine],[.79,.077,ivory],[.621,.26,jade],[.43,.124,red]])
    box(col,0,y-h,z,a*2+1,l,.4)
   if(E&&j===1)box(0x763729,0,1.02,z,2*a,.85,.22)
   if(!low)for(let i=-16;i<=16;i++){
    box(i%3?0x9a4935:ivory,i*a/16,y-.64,z,.08,.125,.43)
    box(i%3?0x7ca89a:0xb57852,i*a/16,y-.954,z,.18,.147,.42)
   }
  }
  box(pine,0,y-.26,0,2*a,.25,2*b)
  if(E){
   for(let i=-8;i<=8;i++){
    const x=i*.676
    box(jade,x,1.04,-b/2+.127,.57,.47,.06)
    box(ivory,x,1.04,-b/2+.168,.32,.19,.028)
   }
   roof(w,d,y,2.59,5.39,true)
  }
  else{
   roof(w,d,y,1.12,1.58,false)
   box(0x243f34,0,5.61,0,3.31,2.18,3.31)
   for(const x of [-1.7,1.7])for(const z of [-1.7,1.7])post(red,x,z,5.02,1.91,.18)
   // Interior stair enclosure on the west side of the square hall.
   box(0x633830,0,1.99,-1.46,2.17,2.97,.23)
   for(const z of [-1.16,1.16]){
    box(0x79543d,0,1.13,z,2.12,.13,.1)
    for(let k=-5;k<=5;k++)box(red,k*.205,.87,z,.06,.57,.06)
   }
   for(const [h,col,size] of [[5.33,ivory,3.43],[6.27,ivory,3.4],[6.42,pine,3.92],[6.58,jade,4.5],[6.71,red,4.65]])box(col,0,h,0,size,.105,size)
   for(const x of [-1.69,1.69])for(let j=-6;j<=6;j++){
    box(0x827563,x,5.8,j*.22,.049,.87,.029)
    box(0x827563,j*.22,5.8,x,.029,.87,.049)
   }
   roof(3.54,3.54,6.93,1.52,.014,false)
   post(ink,0,0,8.3,.65,.55,.23)
   for(let i=0;i<4;i++)post(ink,0,0,8.88+i*.175,.18,.25-i*.05,.13-i*.03)
  }
  const py=E?3.47:5.805,pz=E?b+.36:1.885,px=E?2.14:2.57
  box(0x53301e,0,py,pz,px,.84,.138)
  if(typeof document!=='undefined'){
   const canvas=document.createElement('canvas')
   canvas.width=512;canvas.height=176
   const g=canvas.getContext('2d')
   g.fillStyle='#cfb88f';g.fillRect(0,0,512,176)
   g.fillStyle='#261d18';g.font='bold 116px serif';g.textAlign='center';g.textBaseline='middle'
   g.fillText(E?'臺武鍊':'臺將城華',256,92)
   const map=new T.CanvasTexture(canvas)
   map.colorSpace=T.SRGBColorSpace
   sign=new T.Mesh(new T.PlaneGeometry(px-.12,.72),new T.MeshStandardMaterial({map}))
   sign.position.set(0,py,pz+.073)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(index)
 geometry.computeVertexNormals()
 const mesh=new T.Mesh(geometry,material)
 mesh.name=E?'동장대':W?'서장대':'서노대'
 mesh.castShadow=mesh.receiveShadow=true
 mesh.position.set(cx,y0,cz);mesh.rotation.y=angle
 if(sign)mesh.add(sign)
 return mesh
}
export function commandPosts(scene,height,low=false){
 const N=128,grain=new Uint8Array(N*N*4)
 for(let i=0;i<N*N;i++){
  const noise=Math.sin(71.93*i)*8765.31
  const grainTone=196+Math.floor((noise-Math.floor(noise))*59)
  grain.set([grainTone,grainTone,grainTone,255],i*4)
 }
 const map=new T.DataTexture(grain,N,N)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=map.needsUpdate=true
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,map,roughness:.89})
 // Keep the campus launch path free of fortress geometry. A site is built
 // once on approach, then retained to avoid allocations on return visits.
 const meshes=[]
 return p=>{
  for(let i=0;i<sites.length;i++){
   const site=sites[i]
   const visible=Math.hypot(site[0]-p.x,site[1]-p.z)<(low?950:1600)
   if(visible&&!meshes[i]){
    meshes[i]=build(site,height,low,mat)
    scene.add(meshes[i])
   }
   if(meshes[i])meshes[i].visible=visible
  }
 }
}
