import * as T from 'three'
import {paintGrain} from './paint.js'
import {railWorld,railPoint} from './line-one.js'

// Local x follows the deck to the east, z points across it to the south.
// Both groups rotate from their actual OSM endpoints in the station frame.
const seoho={d:1851.755,v:89.09,yaw:.456-Math.atan2(1.17,92.10)}
const suin={d:516.55,v:22,yaw:.456-Math.atan2(46.2,48.8)}
const snow=0xe1e3de,zinc=0x9ca6a8,metal=0x79868d,shale=0x555f67,wire=0x41464c
const slab=0xb9b7ae,ash=0x777675,ivory=0xd9d6c9,glass=0x5a8687
const axis=new T.Vector3(0,1,0),vec=(x,y,z)=>new T.Vector3(x,y,z)

function world(site,x,z){
 const p=railWorld(site.d,site.v),c=Math.cos(site.yaw),s=Math.sin(site.yaw)
 return [p.x+c*x+s*z,p.z-s*x+c*z]
}
export const seohoBridgeView=[...world(seoho,10,.55),10.8,seoho.yaw+Math.PI/2-.023,.12]

// Emit indexed triangles directly into one coloured mesh. Keep the
// slender rail scrolls and the screen weave in their own close-view pass.
function builder(group,map){
 const vertices=[],normals=[],colors=[],indices=[],lines=[],strandColors=[]
 const rgb=new T.Color()
 function vertex(p,n){
  vertices.push(p.x,p.y,p.z)
  normals.push(n.x,n.y,n.z)
  colors.push(rgb.r,rgb.g,rgb.b)
 }
 function face(a,b,c,d,tint){
  rgb.setHex(tint)
  const i=vertices.length/3,n=b.clone().sub(a).cross(d.clone().sub(a)).normalize()
  for(const p of [a,b,c,d])vertex(p,n)
  indices.push(i,i+1,i+2,i,i+2,i+3)
 }
 function member(a,b,w,h,tint){
  const dir=b.clone().sub(a).normalize()
  const u=(Math.abs(dir.y)>.9999?vec(1,0,0):axis.clone().cross(dir).normalize())
  const v=dir.clone().cross(u).normalize()
  u.multiplyScalar(.5*w);v.multiplyScalar(.5*h)
  const ends=[a,b].map(c=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>c.clone().addScaledVector(u,x).addScaledVector(v,y)))
  const [p,q]=ends
  face(p[3],p[2],p[1],p[0],tint)
  face(q[0],q[1],q[2],q[3],tint)
  for(let j=0;j<4;j++){
   const k=(j+1)%4
   face(p[j],p[k],q[k],q[j],tint)
  }
 }
 function box(x,y,z,w,h,d,color){
  member(vec(x-w/2,y,z),vec(x+w/2,y,z),d,h,color)
 }
 function tube(a,b,radius,tint,n=8){
  const dir=b.clone().sub(a).normalize()
  const u=(Math.abs(dir.y)>.99?vec(1,0,0):axis.clone().cross(dir).normalize())
  const v=dir.clone().cross(u)
  rgb.setHex(tint)
  const i=vertices.length/3
  for(let j=0;j<n;j++){
   const phi=Math.PI*2*j/n
   const normal=u.clone().multiplyScalar(Math.cos(phi)).addScaledVector(v,Math.sin(phi))
   vertex(a.clone().addScaledVector(normal,radius),normal)
   vertex(b.clone().addScaledVector(normal,radius),normal)
   const k=i+2*j,l=i+2*((j+1)%n)
   indices.push(k,l,l+1,k,l+1,k+1)
  }
 }
 function line(a,b,tint=wire){
  rgb.setHex(tint)
  for(const p of [a,b]){
   lines.push(p.x,p.y,p.z)
   strandColors.push(rgb.r,rgb.g,rgb.b)
  }
 }
 function end(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setIndex(indices)
  const material=new T.MeshLambertMaterial({vertexColors:true,map})
  if(map){
   // Project flecks onto the tread, deck, rail and girder faces.
   const uv=new Float32Array(vertices.length/3*2)
   for(let i=0,j=0;i<vertices.length;i+=3){
    const x=Math.abs(normals[i]),y=Math.abs(normals[i+1]),z=Math.abs(normals[i+2])
    uv[j++]=vertices[x>y&&x>z?i+2:i]/3.1
    uv[j++]=vertices[y>x&&y>z?i+2:i+1]/3.1
   }
   g.setAttribute('uv',new T.BufferAttribute(uv,2))
   material.color.setScalar(1.096)
  }
  const mesh=new T.Mesh(g,material)
  mesh.castShadow=true;mesh.receiveShadow=true
  mesh.name=group.name+' 구조'
  group.add(mesh)
  if(lines.length){
   const screen=new T.BufferGeometry()
   screen.setAttribute('position',new T.Float32BufferAttribute(lines,3))
   screen.setAttribute('color',new T.Float32BufferAttribute(strandColors,3))
   const filigree=new T.LineSegments(screen,new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.76,depthWrite:false}))
   filigree.name=group.name+' 철망과 난간'
   group.add(filigree)
  }
 }
 return {face,member,box,tube,line,end}
}

function footbridge(group,floor,low,map){
 const {face,member,box,tube,line,end}=builder(group,map)
 // The asphalt walk is flanked by two thin oxblood bands and a
 // raised sill. Splice plates and stiffeners follow the outside girders.
 box(0,-.205,0,100,.402,3.42,slab)
 box(0,-.369,0,100,.15,3.85,snow)
 for(let i=0;i<50;i++){
  const x=i*2-50
  face(vec(x,.002,1.29),vec(x+1.994,.002,1.29),vec(x+1.994,.002,-1.29),vec(x,.002,-1.29),
       [0xc0bdb7,0xbfbcb5,0xc1bcb4,0xbab9b5][(i*11+Math.floor(i/3))%4])
 }
 for(const side of [-1,1]){
  box(0,.002,side*1.367,100,.009,.159,0x853f36)
  box(0,.053,side*1.58,100,.126,.29,ivory)
  box(0,-.866,side*1.47,99.8,.911,.186,zinc)
  box(0,-1.31,side*1.47,99.8,.124,.52,metal)
  for(let x=-48;x<=48;x+=3){
   box(x,-.85,side*1.61,.078,.878,.27,0xb8bdbb)
   member(vec(x,-1.08,side*1.67),vec(x,-.433,side*1.905),.076,.083,zinc)
   if(x%12===0)box(x,-.864,side*1.62,.33,.87,.068,metal)
  }
 }
 for(let x=-48;x<=48;x+=6)box(x,-.762,0,.175,.646,2.98,zinc)
 // A pair of inclined tubular ribs closes in towards each crown.
 for(const [start,stop,rise] of [[-48.5,2.4,9.55],[2.4,48.5,8.7]]){
  function arc(t,side){
   const k=4*t*(1-t)
   return vec(start+(stop-start)*t,.08+rise*k,side*(2.155-1.28*k))
  }
  const n=low?36:54
  for(let j=1;j<=n;j++)for(const side of [-1,1]){
   const a=arc((j-1)/n,side),b=arc(j/n,side)
   tube(a.lerp(b,-.035),b,.244,snow,low?8:14)
  }
  for(let i=1;i<18;i++){
   const t=i/18
   if(i>=2&&i<=16)tube(arc(t,-1),arc(t,1),.128,snow)
   for(const side of [-1,1]){
    const a=arc(t,side)
    const b=vec(a.x,-.312,side*1.881)
    tube(a,b,.021,wire,5)
    tube(a.clone().lerp(b,.029),a.clone().lerp(b,.091),.049,shale)
    box(b.x,-.264,b.z,.159,.43,.126,metal)
   }
  }
  for(const x of [start,stop])for(const side of [-1,1]){
   box(x,-.29,side*1.95,1.06,.78,.932,snow)
   box(x,-.73,side*1.95,1.12,.108,.95,metal)
  }
 }
 // Main railings. The upper safety mesh covers the railway only.
 for(const side of [-1,1]){
  const z=side*1.57
  for(let i=0;i<=50;i++){
   const x=i*2-50
   box(x,.655,z,.098,1.127,.108,metal)
   box(x,1.239,z,.134,.055,.137,zinc)
   if(i===50)break
   if(side<0?(x===-50||x===0):x===48)continue
   const v=(u,h)=>vec(x+u,h,z)
   tube(v(0,1.098),v(2,1.098),.045,zinc)
   tube(vec(x,.918,z-.101*side),vec(x+2,.918,z-.101*side),.035,shale)
   member(v(0,.181),v(2,.181),.054,.047,metal)
   // Single-stroke fan motif observed on the Seoho railing.
   for(let j=0;j<12;j++){
    const fan=t=>v(1+.92*Math.cos(t),.185+.872*Math.sin(t))
    const angle=j*Math.PI/12
    tube(fan(angle),fan(angle+Math.PI/12),.015,zinc,5)
   }
   for(const q of [-1,1]){
    for(let j=0;j<3;j++){
     const scroll=t=>v(1+q*(.03+(.74-.22*j)*Math.sin(t)),.18+(.22+.137*j)*(1-Math.cos(t)))
     for(let k=0;k<10;k++)line(scroll(k*.256),scroll((k+1)*.256),zinc)
    }
    for(let j=1;j<6;j++){
     const k=j*.154
     line(v(1+q*k,.185+.873*Math.sqrt(1-(k/.92)**2)),v(1+q*k,1.08),metal)
    }
   }
   if(x< -48||x>=-10)continue
   const m=(u,h)=>vec(x+u,h,1.78*side)
   member(m(0,.1),m(0,2.36),.066,.06,shale)
   member(m(0,2.34),m(2,2.34),.061,.055,metal)
   if(x===-12)member(m(2,.1),m(2,2.36),.066,.06,shale)
   for(let k=1;k<24;k++)line(m(k/12,.22),m(k/12,2.34),metal)
   for(let k=1;k<24;k++)line(m(0,.22+k*.087),m(2,.22+k*.087),metal)
  }
 }
 // Curved swan-neck light beside the middle flight.
 tube(vec(0,0,1.58),vec(0,3.02,1.58),.047,shale)
 for(let i=0;i<12;i++){
  const curve=t=>vec(0,3.02+.382*Math.sin(t*Math.PI/12),1.198+.382*Math.cos(t*Math.PI/12))
  tube(curve(i),curve(i+1),.027,shale)
 }
 tube(vec(0,3.08,.816),vec(0,2.95,.816),.122,shale,12)
 tube(vec(0,2.95,.816),vec(0,2.908,.816),.107,ivory,12)
 // Paired piers and the two lift towers installed in 2022.
 for(const x of [-48.6,2.4,48.6]){
  const y=floor(x,0)
  box(x,-1.515,0,1.28,.29,4.08,ash)
  for(const side of [-1,1]){
   box(x,(y-1.73)/2,side*1.19,.84,-y-1.43,.78,slab)
   box(x,y+.13,side*1.19,1.25,.31,1.29,ash)
  }
 }
 for(const side of [-1,1]){
  const x=side*51.59,y=floor(x,0)
  box(x,(y+3.43)/2,0,3.13,3.49-y,2.97,glass)
  box(x,3.57,0,3.44,.26,3.33,slab)
  for(const r of [-1,1])for(const a of [-1,1]){
   box(x+1.53*r,(y+3.39)/2,a*1.46,.187,3.63-y,.176,ivory)
  }
  for(let h=y+.3;h<3.32;h+=1.27){
   box(x,h,0,3.16,.046,3.009,metal)
  }
  for(const r of [-1,1]){
   const z=x+side*r*1.595,h=r===1?y:0
   box(z,h+1.132,0,.142,2.32,1.57,shale)
   for(const k of [-1,1])box(z+r*side*.074,h+1.075,k*.33,.055,2.1,.64,zinc)
  }
 }
 // Flight or ramp parallel to the railway. Local z grows south.
 for(const [side,x0,length,n] of [[-1,-49,70,24],[-1,1,22,52],[1,49,22,52]]){
  const drop=floor(x0,side*length),stairs=n===52
  const at=(i,dx,dh)=>vec(x0+dx,drop*i/n+dh,side*(1.46+(length-1.46)*i/n))
  for(let j=0;j<n;j++){
   if(stairs){
    const a=at(j,0,0),b=at(j+1,0,0)
    box(x0,a.y-.18,(a.z+b.z)/2,2.17,.36,Math.abs(a.z-b.z)+.002,slab)
    if(!low){
     const edge=(dx,dz)=>vec(x0+dx,a.y+.005,b.z+dz)
     face(edge(-1.03,-.03),edge(-1.03,.03),edge(1.03,.03),edge(1.03,-.03),ash)
    }
   }else member(at(j,0,-.14),at(j+1,0,-.14),2.25,.28,slab)
   if(j%(stairs?8:4)===0&&j>0){
    const p=at(j,0,-.26)
    tube(p,vec(p.x,floor(p.x,p.z)-.32,p.z),.338,slab,10)
   }
   for(const r of [-1,1]){
    const k=r*1.034
    member(at(j,k,-.33),at(j+1,k,-.33),.146,.358,snow)
    tube(at(j,k,1),at(j+1,k,1),.053,zinc)
    tube(at(j,k,.52),at(j+1,k,.52),.026,metal)
    if(!stairs||j%4===0)member(at(j,k,-.21),at(j,k,1.03),.08,.079,metal)
   }
  }
 }
 end()
}

// Pair of Suin-ro carriageways. Keep a common datum over all the rail
// tracks and ease into the adjoining road along the two approaches.
function roadbridge(group,floor,low,map){
 const {box,member,tube,line,face,end}=builder(group,map)
 const west=-144,east=80
 const level=x=>{
  const s=x<0?(x+46)/(west+46):(x-34)/(east-34)
  const t=T.MathUtils.clamp(s,0,1)
  return t*(.68+.32*t*(3-2*t))*(floor(x<0?west:east,0)+.056)
 }
 const p=(x,z,h=0)=>vec(x,level(x)+h,z)
 // Longitudinal strips share identical edges across the sloped joins.
 function deck(x,y,z1,z2,h1,h2,color){
  face(p(x,z1,h1),p(x,z2,h2),p(y,z2,h2),p(y,z1,h1),color)
 }
 const left=-46,right=34
 for(let x=west;x<east;x+=2){
  const y=x+2
  deck(x,y,-9.38,9.38,0,0,0x565958)
  deck(x,y,9.38,-9.38,-.344,-.344,ash)
  const base=Math.min(-.36,floor(x,0)-level(x)-.2)
  for(const side of [-1,1]){
   const outside=side*9.38
   deck(x,y,outside,outside,side>0?0:-.344,side>0?-.344:0,slab)
   const barrier=side*9.1
   member(p(x,barrier,.239),p(y,barrier,.239),.46,.52,slab)
   member(p(x,barrier,.758),p(y,barrier,.758),.155,.174,zinc)
   member(p(x,barrier,.989),p(y,barrier,.989),.102,.09,metal)
   member(p(x,barrier,.439),p(x,barrier,1.05),.098,.12,shale)
   const stripe=(k,w,color)=>deck(x,y,k-w/2,k+w/2,.016,.016,color)
   stripe(.48*side,.125,0xe0ac54)
   stripe(7.79*side,.142,ivory)
   if(x%12>=0?x%12<6:x%12< -6)stripe(4.14*side,.133,ivory)
   if(x<left||x>=right){
    // Taper the retaining wall below each ramp into the existing ground.
    const b=Math.min(-.36,floor(y,0)-level(y)-.2)
    const z=8.86*side
    const corners=[p(x,z,-.336),p(y,z,-.336),p(y,z,b),p(x,z,base)]
    face(...(side>0?corners.reverse():corners),x%8===0?0x979687:0x9e9c91)
   }
  }
  member(p(x,0,.257),p(y,0,.257),.446,.537,slab)
  member(p(x,0,.653),p(y,0,.653),.14,.272,metal)
  member(p(x,0,.48),p(x,0,.753),.16,.115,shale)
  if(!low)for(const r of [-1,1]){
   for(const k of [0,1]){
    const z=r*.227
    const stripe=[p(x+k,z,.018),p(x+k+.405,z,.018),p(x+k+.72,z,.5),p(x+k+.315,z,.5)]
    face(...(r<0?stripe.reverse():stripe),0x41413d)
   }
  }
 }
 // Stiffened steel longitudinal girders, diaphragms and utility pipes
 // visible to passengers passing underneath the bridge.
 for(let i=-4;i<=4;i++){
  const z=i*2.09
  box(-6,-.397,z,80.2,.107,.536,shale)
  box(-6,-.928,z,80.2,1.09,.162,0x939f9b)
  box(-6,-1.473,z,80.2,.148,.59,0x717d7e)
  for(let x=left;x<=right;x+=4){
   box(x,-.932,z,.095,.976,.48,metal)
   if(x%12===2||x%12===-10)box(x,-.93,z,.347,.978,.221,zinc)
  }
 }
 for(let x=left+2;x<right;x+=5)box(x,-.814,0,.118,.727,17.13,0x798480)
 for(const r of [-1,1]){
  const z=8.88*r
  tube(vec(left,-.81,z),vec(right,-.81,z),.129,0x817e71)
  for(let x=left;x<=right;x+=4)box(x,-.669,z,.081,.647,.33,metal)
 }
 for(const x of [left,right]){
  const ground=floor(x,0)
  box(x,-1.846,0,2.1,.581,18.08,slab)
  for(const z of [-5.44,0,5.44]){
   const bottom=Math.min(ground,floor(x,z))-.3
   box(x,(bottom-2.08)/2,z,1.72,-bottom-2.08,1.46,slab)
   box(x,-2.22,z,2.12,.61,2.27,ash)
   box(x,bottom+.375,z,2.21,.75,2,ash)
  }
  for(const side of [-1,1])for(let j=0;j<6;j++){
   const z=side*(6.04+j*.48)
   box(x,-1.077,z,.098,1.25,.058,zinc)
  }
 }
 // Mesh above the two outer parapets at the railway crossing.
 for(const side of [-1,1]){
  const z=9.09*side
  for(let x=-45;x<33;x+=3){
   box(x,1.54,z,.074,2.04,.086,zinc)
   box(x+1.5,2.54,z,3,.06,.06,zinc)
   for(let j=1;j<13;j++)line(vec(x+j*.231,.96,z),vec(x+j*.231,2.53,z),shale)
   for(let j=1;j<8;j++)line(vec(x,.98+j*.19,z),vec(x+3,.98+j*.19,z),metal)
  }
  box(33,1.54,z,.074,2.04,.086,zinc)
 }
 end()
}

export function railBridges(scene,height,low){
 const map=low?null:paintGrain()
 return [seoho,suin].map((site,i)=>{
  const group=new T.Group()
  group.name=i?'수인로 철도 횡단교':'서호육교'
  const [x,z]=world(site,0,0)
  const high=Math.max(...(i?[450,580]:[1848,1855]).flatMap(d=>
   [0,1,2,3].map(line=>railPoint(d,height,line).y)))
  group.position.set(x,high+7.4+(i?1.55:1.38),z)
  group.rotation.y=site.yaw
  const floor=(u,v)=>height(...world(site,u,v))-group.position.y
  if(i)roadbridge(group,floor,low,map)
  else footbridge(group,floor,low,map)
  scene.add(group)
  return group
 })
}
