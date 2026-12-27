import * as T from 'three'

// d is the negative u axis of stationLocal. v increases east, toward
// Deogyeong-daero. Each sampled y is the railhead of that running line.
const eastX=Math.cos(.456),eastZ=-Math.sin(.456)
const offset=(p,v,h=0)=>new T.Vector3(p.x+v*eastX,p.y+h,p.z+v*eastZ)
const contact=5.2
const steel=0x969da1,edge=0x697176,bright=0xb8bfc2,oxide=0x4a302b,foot=0x77756c
const hardware=[[245,419,3],[591,1828,26],[1875,2110,5]]
const posts=hardware.flatMap(([a,b,count])=>Array.from({length:count+1},(_,i)=>a+(b-a)*i/count))
const stagger=i=>i%2 ? .16 : -.16

// Render repeated members in batches, including short lengths inclined
// in three axes. A single local Y axis spans the two bolt centres.
function batch(group,name,parts,shape,material){
 if(!parts.length)return
 const mesh=new T.InstancedMesh(shape,material,parts.length)
 const unit=new T.Vector3(0,1,0),obj=new T.Object3D(),dir=new T.Vector3(),color=new T.Color()
 for(let i=0;i<parts.length;i++){
  const [a,b,width,tint,depth=width]=parts[i]
  dir.subVectors(b,a)
  obj.scale.set(width,dir.length(),depth)
  obj.position.lerpVectors(a,b,.5)
  dir.normalize()
  if(width===depth)obj.quaternion.setFromUnitVectors(unit,dir)
  else obj.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(unit,dir,new T.Vector3().crossVectors(unit,dir)))
  obj.updateMatrix()
  mesh.setMatrixAt(i,obj.matrix)
  mesh.setColorAt(i,color.setHex(tint))
 }
 mesh.name=name
 mesh.receiveShadow=true
 mesh.castShadow=name==='gantries'
 group.add(mesh)
}

// Each gantry is a Warren truss on a pair of open lattice columns.
// Shorter hanger frames take the place of the outer cantilevers over
// the running lines in the approaches with sidings.
function dimensions(d,tracks){
 // Move the western columns inside the lane behind the yard.
 const left=d<674?17:d<1040?11:d<=1170?17:4.45
 const right=d<330?12.3:d<=1170?14.5:4.45
 const a=offset(tracks[0],-left),b=offset(tracks[3],right)
 const lower=Math.max(...tracks.map(p=>p.y))+7.32
 const length=a.distanceTo(b)
 const upper=lower+(length>35?1.62:1.21)
 return {a,b,lower,upper,length}
}

function portal(d,index,tracks,far,near,discs,low){
 const {a,b,lower,upper,length}=dimensions(d,tracks)
 function point(p,y,cross=0,along=0){
  return new T.Vector3(p.x+eastX*cross-eastZ*along,y,p.z+eastZ*cross+eastX*along)
 }
 for(const p of [a,b]){
  const base=p.y+.26,cap=upper+.94
  far.push([point(p,p.y-2.5),point(p,base),.81,foot])
  near.push([point(p,base),point(p,base+.11),.67,edge])
  for(const v of [-.22,.22]){
   for(const r of [-.17,.17])far.push([point(p,base,v,r),point(p,cap,v,r),.093,steel])
   near.push([point(p,cap,v),point(p,cap+.18),.063,bright])
  }
  for(const y of [lower,upper]){
   far.push([point(p,y-.23),point(p,y+.23),.56,steel])
   if(!low)for(const r of [-1,1])for(const v of [-.18,.18]){
    near.push([point(p,y-.068,v,.29*r),point(p,y+.068,v,.29*r),.044,edge])
   }
  }
  const n=Math.ceil((cap-base)/.36)
  for(let i=0;i<n;i++){
   const v=i%2?.19:-.19
   for(const r of (low?[0]:[-.18,.18])){
    near.push([point(p,base+i*(cap-base)/n,v,r),point(p,base+(i+1)*(cap-base)/n,-v,r),.048,steel])
   }
  }
  if(!low)for(let k=0;k<n;k+=2){
   const r=k%4?.18:-.18
   for(const v of [-.22,.22])near.push([point(p,base+k*(cap-base)/n,v,r),point(p,base+Math.min(k+2,n)*(cap-base)/n,v,-r),.043,steel])
  }
  far.push([point(p,cap),point(p,cap+.065),.49,bright])
 }
 const truss=(t,y,r=0)=>point(new T.Vector3().lerpVectors(a,b,t),y,0,r)
 for(const y of [lower,upper])for(const r of [-.19,.19]){
  far.push([truss(0,y,r),truss(1,y,r),.093,steel])
 }
 const n=2*Math.ceil(length/2.25)
 for(let i=0;i<n;i++){
  const y=i%2?upper:lower,z=i%2?lower:upper
  far.push([truss(i/n,y,.19),truss((i+1)/n,z,.19),.075,steel])
  if(!low)near.push([truss(i/n,y,-.19),truss((i+1)/n,z,-.19),.065,edge])
  near.push([truss(i/n,y,-.23),truss(i/n,y,.23),.088,bright])
 }
 for(const i of [0,3]){
  const p=tracks[i],side=i===0?-1:1
  const u=point(p,upper+1.56,side*1.88),v=point(p,upper+1.56,-side*1.88)
  far.push([point(p,upper,side*1.88),u,.071,edge],[point(p,upper,-side*1.88),v,.071,edge],[u,v,.063,edge])
  near.push([point(p,upper+.93),point(p,upper+1.56),.076,oxide])
  for(let k=0;k<5;k+=(low?2:1)){
   const y=upper+1.06+.09*k
   discs.push([point(p,y),point(p,y+.036),.21,oxide])
  }
 }
 for(const [j,p] of tracks.entries()){
  const side=j<2?-1:1
  const at=(x,y)=>point(p,y+p.y,x*side)
  // Keep the upright clear of the pantograph. The small registration
  // arm ends on the staggered contact line, not at track centre.
  const stem=1.89,t=stagger(index)*side
  far.push([at(stem,5.61),point(p,lower+.07,side*stem),.097,edge])
  const tip=at(t,contact),messenger=at(t,6.55),arm=at(.63,5.62)
  near.push([arm,tip,.037,edge],[at(stem,5.9),arm,.047,steel])
  for(const [start,end] of [[at(stem,6.55),messenger],[at(stem,5.62),messenger]]){
   far.push([start,end,.051,edge])
   const atT=f=>new T.Vector3().lerpVectors(start,end,f)
   near.push([atT(.08),atT(.38),.086,oxide])
   for(let k=0;k<7;k+=(low?2:1)){
    const f=.092+k*.043
    discs.push([atT(f),atT(f+.019),.172,oxide])
   }
  }
  near.push([at(t-.12,6.55),at(t+.12,6.55),.098,oxide])
 }
}

// Wire mesh along the green strip, set back from the footbridge stairs.
// Woven strands use a separate close view batch. Keep the view through
// the fence open when looking from the other side of the railway.
function fence(p,q,far,net){
 far.push([offset(p,0,-.95),offset(p,0,1.52),.084,edge])
 for(const h of [.06,1.39])far.push([offset(p,0,h),offset(q,0,h),.058,edge])
 const count=Math.max(1,Math.round(p.distanceTo(q)/.28))
 const at=(t,h)=>offset(new T.Vector3().lerpVectors(p,q,t),0,h)
 for(let i=0;i<count;i++){
  const a=i/count,b=(i+1)/count
  for(const sign of [-1,1]){
   const u=at(a,.72-.65*sign),v=at(b,.72+.65*sign)
   net.push(u.x,u.y,u.z,v.x,v.y,v.z)
  }
 }
}

// The short pale panel return visible looking south from Seoho footbridge.
// It borders the lot on the Deogyeong-daero side, not the running line.
function panels(base,far){
 const painted=[0xb7d1d4,0x8db6c4,0xaccace,0xc2d5cd,0xabbfc1]
 for(let i=0;i<6;i++){
  const at=(v,h)=>offset(base,8.3+2*i+v,h)
  far.push([at(0,-.9),at(0,3.9),.128,edge])
  for(let k=0;k<5;k++){
   const h=-.4+k*.85
   const color=k===0?foot:k===1&&i%3===1?0x92b3a2:painted[i%5]
   far.push([at(0,h+.4),at(2,h+.4),.843,color,.097])
  }
  if(i===5)far.push([at(2,-.9),at(2,3.9),.128,edge])
 }
}

function section(indices,sample,style){
 const group=new T.Group(),far=[],near=[],discs=[],lines=[],net=[]
 function line(a,b){lines.push(a.x,a.y,a.z,b.x,b.y,b.z)}
 for(const i of indices){
  const d=posts[i],end=posts[i+1],tracks=sample(d)
  // Only wires beside the hotel. The first safe portal is at d=303.
  if(i>0)portal(d,i,tracks,far,near,discs,style.low)
  if(!end)break
  // The upper feeder bows below its suspension points. End it before
  // both bridges. Only contact and messenger wires fit below the decks.
  if(i>0 && hardware.some(([lo,hi])=>lo<=d && end<=hi)){
   const next=sample(end)
   const h=dimensions(d,tracks).upper+.94,g=dimensions(end,next).upper+.94
   for(const j of [0,3]){
    const from=offset(tracks[j],0).setY(h),to=offset(next[j],0).setY(g)
    let a=from
    for(let k=1;k<=8;k++){
     const t=k/8,b=new T.Vector3().lerpVectors(from,to,t)
     b.y-=.37*4*t*(1-t)
     line(a,b)
     a=b
    }
   }
  }
  const count=Math.ceil((end-d)/4)
  let last
  for(let k=0;k<=count;k++){
   const t=k/count,s=d+(end-d)*t,now=k===0?tracks:sample(s)
   const shift=T.MathUtils.lerp(stagger(i),stagger(i+1),t)
   const span=now.map(p=>{
    const c=offset(p,shift,contact)
    const m=offset(p,shift,6.55-.24*4*t*(1-t))
    if(k>0 && k<count && k%2===0)line(c,m)
    return {c,m}
   })
   if(last){
    for(let j=0;j<4;j++){
     line(last.span[j].c,span[j].c)
     line(last.span[j].m,span[j].m)
    }
    if(d>=1170 && end<=1829){
     const p=offset(last.tracks[3],8.3),q=offset(now[3],8.3)
     fence(p,q,far,net)
     if(s>=1427)fence(offset(last.tracks[0],-9),offset(now[0],-9),far,net)
     if(last.d<1755&&s>=1755)panels(now[3],far)
    }
   }
   last={span,tracks:now,d:s}
  }
 }
 batch(group,'gantries',far,style.box,style.metal)
 batch(group,'bracing',near,style.box,style.metal)
 batch(group,'insulators',discs,style.cylinder,style.enamel)
 if(net.length){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(net,3))
  const weave=new T.LineSegments(g,style.mesh)
  weave.name='fence mesh'
  group.add(weave)
 }
 if(lines.length){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(lines,3))
  const wires=new T.LineSegments(g,style.wire)
  wires.name='contact and messenger'
  group.add(wires)
 }
 return group
}

export function catenary(scene,sample,low){
 const group=new T.Group()
 group.name='수원–화서 전차선'
 scene.add(group)
 const style={low,box:new T.BoxGeometry(),cylinder:new T.CylinderGeometry(.5,.5,1,low?6:8,1,true),
  metal:new T.MeshLambertMaterial(),enamel:new T.MeshPhongMaterial({shininess:44}),
  mesh:new T.LineBasicMaterial({color:0x474e48,transparent:true,opacity:.4,depthWrite:false}),
  wire:new T.LineBasicMaterial({color:0x38322e,transparent:true,opacity:.78,depthWrite:false})}
 // A low contact wire continues beneath each concourse. A catenary
 // messenger at open-line height would pass through the Suwon floor.
 const extensions=[[-46,posts[0],0],[posts.at(-1),2450,posts.length-1]].map(([a,b,id])=>{
  const points=[],n=Math.ceil((b-a)/3)
  for(let i=0;i<=n;i++){
   const d=a+(b-a)*i/n
   const shift=stagger(id)*Math.cos(Math.PI*(d-posts[id])/46)
   points.push(offset(sample(d)[0],shift,contact))
  }
  const wire=new T.Line(new T.BufferGeometry().setFromPoints(points),style.wire)
  wire.name='station contact wire'
  return {wire,mid:points[n>>1],range:(b-a)/2}
 })
 const tiles=[]
 for(let i=0;i<posts.length;i+=5){
  const indices=posts.slice(i,i+5).map((_,j)=>i+j)
  const d=posts[i],end=posts[Math.min(i+5,posts.length-1)]
  const mid=sample((d+end)/2)
  tiles.push({indices,x:(mid[0].x+mid[3].x)/2,z:(mid[0].z+mid[3].z)/2,r:(end-d)/2+12})
 }
 return (x,z,alt)=>{
  for(const {mid,wire,range} of extensions){
   wire.visible=Math.hypot(x-mid.x,z-mid.z,alt)<range+(low?235:400)
   if(wire.visible&&!wire.parent)group.add(wire)
  }
  for(const tile of tiles){
   const range=Math.hypot(Math.max(0,Math.hypot(x-tile.x,z-tile.z)-tile.r),alt)
   if(!tile.node){
    if(range>(low?370:600))continue
    tile.node=section(tile.indices,sample,style)
    group.add(tile.node)
   }
   tile.node.visible=range<(low?370:600)
   for(const part of tile.node.children){
    part.visible=part.name==='gantries'||range<(part.name==='contact and messenger'?(low?210:385):(low?78:155))
   }
  }
 }
}
