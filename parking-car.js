// A parked compact saloon. Local -Z points forwards. Each patch shares
// vertices along its curvature, with a fresh normal at a crease or seal.
import * as T from 'three'

export function parkedSaloon(){
 const pos=[],rgb=[],finish=[],idx=[]
 const paint=0xffffff,seal=0x151b22,glass=0x203246,chrome=0xb9c2c9
 const tyre=0x1b1d21,rim=0x929aa2,well=0x0d1014,red=0x9e1320
 const colour=new T.Color()
 const steps=(n,a=0,b=1)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)
 const mix=T.MathUtils.lerp
 function patch(us,vs,point,tint){
  const base=pos.length/3,stride=vs.length
  colour.set(tint)
  const coat=tint===paint?[1,.28,.21]:tint===glass?[2,.16,.38]:
   tint===chrome||tint===rim?[0,.25,.65]:tint===tyre||tint===well?[0,.94,0]:[0,.49,.06]
  for(const u of us)for(const v of vs){
   pos.push(...point(u,v));rgb.push(colour.r,colour.g,colour.b);finish.push(...coat)
  }
  for(let i=0;i<us.length-1;i++)for(let j=0;j<stride-1;j++){
   const k=base+i*stride+j
   idx.push(k,k+stride,k+1,k+1,k+stride,k+stride+1)
  }
 }
 function box(x,y,z,w,h,d,c){
  const u=[x-w/2,x+w/2],v=[y-h/2,y+h/2],p=[z-d/2,z+d/2]
  for(let i=0;i<2;i++){
   patch(u,p,(a,b)=>[a,v[i],b],c)
   patch(v,p,(a,b)=>[u[i],a,b],c)
   patch(u,v,(a,b)=>[a,b,p[i]],c)
  }
 }
 const axles=[-1.367,1.337]
 const ring=steps(24,0,2*Math.PI)
 const strip=[0,1]
 function wheel(s,cz){
  // Rounded shoulders, inset aluminium rim, dark brake disk and hub.
  const profile=[[.676,.228],[.676,.29],[.71,.323],[.855,.323],[.882,.304],
   [.895,.275],[.889,.222],[.897,.216],[.897,.197],[.868,.19],[.863,.062],[.897,.05],[.897,.001]]
  for(let i=1;i<profile.length;i++){
   patch(ring,[profile[i-1],profile[i]],(a,[x,r])=>
    [s*x,.323+r*Math.sin(a),cz+r*Math.cos(a)],
    [0,well,tyre,tyre,tyre,0x24252a,tyre,chrome,rim,seal,0x42454a,rim,chrome][i])
  }
  for(let j=0;j<5;j++){
   const a=j*Math.PI*.4
   for(const split of [-1,1]){
    patch([.048,.105,.204],[-1,1],(r,k)=>{
     const t=a+split*(r-.05)*1.12+k*.012/r
     return [s*(.909-.02*r),.323+r*Math.sin(t),cz+r*Math.cos(t)]
    },chrome)
   }
   box(.906*s,.323+.036*Math.sin(a),cz+.036*Math.cos(a),.009,.014,.014,seal)
  }
 }
 const top=z=>.91+.034*z-.121*Math.pow(Math.abs(z)/2.2,5)
 const width=z=>.898-.09*Math.pow(Math.abs(z)/2.2,6)
 const hem=z=>.162+.073*Math.pow(z/2.2,4)
 // Recess the outer corners so the wing tips meet a curved bumper.
 const depth=(z,x)=>z-.173*Math.pow(x/width(z),4)*Math.pow(z/2.2,9)
 const arch=z=>{
  const delta=Math.min(...axles.map(a=>Math.abs(z-a)))
  return delta<=.3661?.323+Math.sqrt(Math.max(0,.366**2-delta**2)):hem(z)
 }
 const cuts=[-2.2,-2.13,-2.02,-1.91,-1.752,-.981,-.87,-.54,0,.42,.88,.954,1.724,1.85,2.01,2.13,2.2]
 for(const a of axles)for(const r of steps(12,0,Math.PI))cuts.push(a+.366*Math.cos(r))
 cuts.sort((a,b)=>a-b)
 const sideWidth=(z,t)=>t===1?.937*width(z):width(z)-.038*(1-t)**4-.063*t**9
 const flank=[0,.1,.42,.74,.9,.97]
 const xp=[-1,-.93,-.82,-.67,-.4,0,.4,.67,.82,.93,1]
 const deck=(z,u)=>{
  const x=width(z)*.937*u
  return [x,top(z)+.041*(1-u*u),depth(z,x)]
 }
 patch(cuts,xp,deck,paint)
 box(0,.218,0,1.468,.106,3.96,well)
 for(const s of [-1,1]){
  for(const a of axles)wheel(s,a)
  function skin(z,t,out=0){
   const y=mix(arch(z),top(z),t)
   const x=s*(sideWidth(z,t)+out)
   return [x,y,depth(z,x)]
  }
  patch(cuts,flank,(z,t)=>skin(z,t),paint)
  patch(cuts,strip,(z,t)=>t?deck(z,s):skin(z,.97),paint)
  patch(cuts,strip,(z,t)=>t?skin(z,0):[s*.64,hem(z),z-.197*(z/2.2)**9],well)
  for(const a of axles){
   const arc=steps(16,0,Math.PI)
   patch(arc,[.364,.383],(t,r)=>{
    const z=a+r*Math.cos(t)
    return [s*(width(z)-.007),.323+r*Math.sin(t),depth(z,width(z))]
   },paint)
  }
  // Door cuts follow the two curved sections instead of a floating plane.
  for(const z of [-.953,.075,.941]){
   patch([z,z+.009],[.09,.42,.74,.9,.97],(a,t)=>skin(a,t,.0035),0x43484d)
  }
  patch([-.96,0,.944],[.075,.103],(z,t)=>skin(z,t,.005),seal)
  for(const z of [-.098,.784]){
   const [x,y]=skin(z,.81)
   box(x,y,z,.033,.039,.168,seal)
   box(x+s*.016,y+.005,z,.035,.033,.184,chrome)
  }
 }
 // The arched roof is lofted through the windscreen, two door windows,
 // black B-pillars and sloping rear glass using the same continuous rail.
 const roof=[[-1.24,.012],[-1.142,.083],[-.988,.212],[-.70,.401],[-.494,.496],
  [-.436,.51],[-.26,.536],[.035,.545],[.115,.54],[.413,.515],[.674,.466],
  [.744,.441],[.963,.353],[1.197,.23],[1.413,.123],[1.548,.038],[1.62,.012]]
 const rail=([z,h],t,s)=>[s*(.937*width(z)-.318*h*t+.011*Math.sin(t*Math.PI)),top(z)+h*t,z]
 for(let i=1;i<roof.length;i++){
  const pair=[roof[i-1],roof[i]]
  const window=i>1&&i<15&&i!==8
  const screen=i>=2&&i<=5||i>=12&&i<=15
  for(const s of [-1,1]){
   const edge=(p,t)=>{
    const [x,y,z]=rail(p,t,s)
    return [x,y,depth(z,x)]
   }
   for(const [l,h,c] of [[0,.038,chrome],[.038,.09,seal],[.09,.911,window?glass:i===8?seal:paint],
    [.911,.954,seal],[.954,1,paint]]){
    patch(pair,[l,h],edge,c)
   }
  }
  const crown=([z,h],u)=>{
   const x=(.937*width(z)-.318*h)*u
   return [x,top(z)+h+.041*(1-u*u),depth(z,x)]
  }
  if(screen){
   patch(pair,[-.895,-.62,-.3,0,.3,.62,.895],crown,glass)
   for(const s of [-1,1]){
    patch(pair,[.895*s,.93*s],crown,seal)
    patch(pair,[.93*s,s],crown,paint)
   }
  }else patch(pair,xp,crown,paint)
 }
 // The two-tone mirror pod wraps around the recessed reflective insert.
 for(const s of [-1,1]){
  box(.86*s,.947,-.823,.19,.063,.089,seal)
  const mirror=(t,a)=>[s*(.947+.111*Math.sin(a)*Math.cos(t)),
   .999+.064*Math.sin(a)*Math.sin(t),-.801-.095*Math.cos(a)]
  patch(steps(6,0,Math.PI),[.02,.72,1.22,1.98],mirror,paint)
  patch(steps(6,Math.PI,2*Math.PI),[.02,.72,1.22,1.98],mirror,seal)
  patch(steps(12,0,2*Math.PI),[.008,1],(a,r)=>
   [s*(.947+r*.093*Math.cos(a)),.999+r*.049*Math.sin(a),-.76],0x9aaeba)
 }
 // Lamp and grille layers sit on the same curved surface as the end cap.
 for(const s of [-1,1]){
  const z=2.2*s
  const face=(x,y,off)=>[x,y,depth(z,x)+s*off]
  patch(xp,[...flank,1],(u,t)=>{
   const x=sideWidth(z,t)*u
   return face(x,mix(hem(z),top(z),t)+.041*(1-u*u)*t,0)
  },paint)
  function stripAcross(left,right,lo,hi,off,color){
   patch(steps(8,left,right),[lo,hi],(x,y)=>face(x,y,off),color)
  }
  stripAcross(-.655,.655,.247,.33,.011,seal)
  if(s<0){
   patch(steps(12,-1,1),strip,(x,t)=>face(x*(.382+.094*t),.317+.324*t,.016),well)
   for(let i=0;i<6;i++){
    const y=.336+i*.053,w=.361+.016*i
    stripAcross(-w,w,y,y+.014,.026,i===5?chrome:0x38414a)
   }
  }else{
   stripAcross(-.437,.437,.731,.757,.016,red)
   stripAcross(-.632,.632,.812,.831,.017,chrome)
  }
  for(const d of [-1,1]){
   const light=(lo,hi,offset,color)=>patch(steps(6),[lo,hi],(t,h)=>{
    const x=(s<0?.418:.313)+(s<0?.361:.469)*t
    const y=(s<0?.604:.73)+t*.056+h*(.48+.69*Math.sin(Math.PI*t*.72))
    return face(d*x,y,offset)
   },color)
   light(-.072,.069,.024,s<0?seal:0x580914)
   light(-.05,.046,.031,s<0?0x7c909e:red)
   light(.016,.041,.037,s<0?0xe5f1ff:0xe92522)
   light(-.043,-.021,.037,s<0?0xbfcfe1:0x801522)
   if(s<0){
    // Twin projector lenses within the light housing.
    for(const u of [.544,.648]){
     const y=.594+(u-.418)*.155
     for(const [r,offset,c] of [[.036,.041,chrome],[.027,.045,glass],[.016,.048,0x9aa9b6]]){
      patch(steps(10,0,Math.PI*2),[.001,r],(a,radius)=>
       face((u+Math.cos(a)*radius)*d,y+Math.sin(a)*radius,offset),c)
     }
    }
   }
   stripAcross(.503*d,.68*d,.316,.363,.021,s<0?0x36404a:red)
  }
  const y=s<0?.434:.483
  box(0,y,s*2.224,.474,.129,.043,seal)
  box(0,y,s*2.249,.446,.102,.011,0xdfdfd4)
  // Fictional HB 2026 plate, drawn as strokes on a white reflector.
  box(-.202*s,y,s*2.256,.025,.096,.004,0x36659d)
  const segments=[[0,1,1,0],[1,.5,0,.5],[1,-.5,0,.5],[0,-1,1,0],
   [-1,-.5,0,.5],[-1,.5,0,.5],[0,0,1,0]]
  const glyphs=['12456','0123456','01346','012345','01346','023456']
  glyphs.forEach((strokes,i)=>{
   const x=-.139+i*.055+(i>1?.034:0)
   for(const j of strokes){
    const [u,v,h,k]=segments[j]
    patch([-1,1],[-1,1],(a,b)=>[s*(x+u*.015+a*(h*.015+.004)),
     y+v*.033+b*(k*.033+.004),s*2.258],0x313436)
   }
  })
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('surface',new T.Float32BufferAttribute(finish,3))
 g.setIndex(idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere()
 return g
}

export function parkedMaterial(){
 const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.5})
 m.onBeforeCompile=shader=>{
  const vary='varying vec3 coat;\n'
  shader.vertexShader=vary+'attribute vec3 surface; attribute vec3 paint;\n'+shader.vertexShader.replace(
   '#include <color_vertex>',`#include <color_vertex>
    coat=surface;
    if(surface.x==1.) vColor.rgb*=paint;
    if(surface.x==2.) vColor.rgb+=vec3(.056,.075,.098)*smoothstep(.88,1.52,position.y);`)
  shader.fragmentShader=vary+shader.fragmentShader.replace(
   '#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
    roughnessFactor=coat.y;
    metalnessFactor=coat.z;`).replace(
   '#include <normal_fragment_maps>',`#include <normal_fragment_maps>
    if(coat.x>1.5){
     vec3 skyDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
     float horizon=smoothstep(-.06,.24,skyDir.y);
     diffuseColor.rgb*=.58+.97*horizon;
    }`)
 }
 return m
}
