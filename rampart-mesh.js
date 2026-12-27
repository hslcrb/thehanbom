import {traces,posts,nearestWall} from './rampart-path.js'
import * as T from 'three'

// Shared batches keep the individual firing apertures out of the draw list.
function surface(){
 const pos=[],uv=[],rgb=[],indices=[]
 function quad(a,b,c,d,u,v,w,h,tint=[1,1,1],shade=1){
  const i=pos.length/3
  pos.push(...a,...b,...c,...d)
  uv.push(u,v,u+w,v,u+w,v+h,u,v+h)
  for(const intensity of [shade,shade,1,1])rgb.push(tint[0]*intensity,tint[1]*intensity,tint[2]*intensity)
  indices.push(i,i+1,i+2,i+2,i+3,i)
 }
 function geometry(){
  if(!indices.length)return
  const g=new T.BufferGeometry()
  g.setIndex(indices)
  for(const [key,array,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])
   g.setAttribute(key,new T.Float32BufferAttribute(array,n))
  g.computeVertexNormals()
  return g
 }
 return {quad,geometry}
}
const stone=[1,.98,.94],grey=[.79,.8,.82],coping=[.65,.69,.72],sand=[1.04,.96,.86]
const cut=[.31,.33,.35]
function rampart(height,path,a,b,detail){
 const ashlar=surface(),brick=surface(),turf=surface(),wood=surface(),tread=surface()
 const splits=[a,...path.edges.map(e=>e.d),...path.openings.flat(),b].filter(t=>t>=a&&t<=b).sort((a,b)=>a-b)
 for(let j=1;j<splits.length;j++){
  const from=splits[j-1],len=splits[j]-from
  if(len<.001)continue
  const under=path.under(from+len/2)
  const n=detail?Math.max(1,Math.round(len/3.46)):Math.ceil(len/12)
  const w=len/n
  for(let i=0;i<n;i++){
   const d=from+i*w
   const left=path.at(d),right=path.at(d+w)
   function node(f){
    const {x,z,nx,nz,h}=f
    const top=height(x,z)+h
    return (s,y)=>[x+s*nx,top+y,z+s*nz]
   }
   const l=node(left),r=node(right)
   const point=(t,s,h)=>{
    const a=l(s,h),b=r(s,h)
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
   }
   const bottom=under?-.72:-7.6
   ashlar.quad(l(0,bottom),r(0,bottom),r(.32,0),l(.32,0),d/9,bottom/6.75,w/9,-bottom/6.75,stone,under?.62:.34)
   ashlar.quad(l(.32,0),r(.32,0),r(1.14,0),l(1.14,0),d/4,0,w/4,.17,stone)
   tread.quad(l(1.14,0),r(1.14,0),r(4.2,0),l(4.2,0),d/4.75,0,w/4.75,.73,sand)
   if(Math.floor(d/33)<Math.floor((d+w)/33)&&d>22&&path.length-d>23){
    // Each flag sits just inside the coping. Subdivide the cloth so that
    // the folds show even in silhouette and from the path side.
    const tint=path.id===0||path.id===2?black:path.id===1?pearl:path.id===4&&d<455?red:[.034,.081,.37]
    const [x,y,z]=point(.5,1.015,0)
    const pole=(i,h)=>[x+.045*Math.cos(i*Math.PI/3),y+h,z+.045*Math.sin(i*Math.PI/3)]
    for(let k=0;k<6;k++)wood.quad(pole(k,0),pole(k+1,0),pole(k+1,4.17),pole(k,4.17),0,0,1,1,red)
    const cloth=(i,j)=>{
     const t=i/7,f=j/5
     return [x+1.09*t,y+3.91-1.03*f-.22*t+.08*Math.sin(5*t+f),z+.164*Math.sin(6*t+f)+.29*t]
    }
    for(let k=0;k<7;k++)for(let j=0;j<5;j++)
     wood.quad(cloth(k,j),cloth(k+1,j),cloth(k+1,j+1),cloth(k,j+1),0,0,1,1,j===0||j===4||k===6?red:tint)
   }
   if(under){
    ashlar.quad(l(4.2,bottom),r(4.2,bottom),r(4.2,0),l(4.2,0),d/9,0,w/9,.13,stone,.5)
    ashlar.quad(l(0,bottom),r(0,bottom),r(4.2,bottom),l(4.2,bottom),d/9,0,w/9,.55,cut)
   }else{
    function toe(f){
     // An 11.6 m apron can overshoot the opposite wall of a narrow
     // bastion. Stop inside its first return, before the exterior plane.
     let reach=11.6
     for(let t=4.25;t<=11.6;t+=.5){
      const [x,,z]=f(t,0)
      const near=nearestWall(x,z)
      if(near&&(near.side<0||near.dist<1.38)){reach=Math.max(4.2,t-.5);break}
     }
     const [x,,z]=f(reach,0)
     return [x,height(x,z)-.42,z]
    }
    turf.quad(l(4.2,0),r(4.2,0),toe(r),toe(l),d/8,0,w/8,1.16,[.75,.79,.54],.84)
   }
   for(const [t,f] of [[d,l],[d+w,r]]){
    if(!under&&(t<.001||t>path.length-.001||path.openings.flat().some(s=>Math.abs(t-s)<.001))){
     ashlar.quad(f(0,bottom),f(4.2,bottom),f(4.2,0),f(.32,0),0,bottom/6.75,.51,-bottom/6.75,stone,.4)
     ashlar.quad(f(4.2,bottom),f(11.6,bottom),f(11.6,bottom+.1),f(4.2,0),0,bottom/6.75,.82,-bottom/6.75,stone,.46)
    }
   }
   function panel(s,u,v,y,h,tint=grey,shade=1){
    brick.quad(point(u,s,y),point(v,s,y),point(v,s,y+h),point(u,s,y+h),
     (d+u*w)/6,y/4,(v-u)*w/6,h/4,tint,shade)
   }
   function lintel(s,k,u,v,y,tint){
    ashlar.quad(point(u,s,y),point(v,s,y),point(v,k,y),point(u,k,y),(d+u*w)/6,0,(v-u)*w/6,(k-s)/4,tint)
   }
   if(!detail){
    for(const s of [.32,.92])panel(s,0,1,0,1.21,grey,.63)
    lintel(.32,.92,0,1,1.21,coping)
    continue
   }
   // Granite footing, brick parapet, three real openings and a projecting cap.
   const gap=Math.min(.11,.061/w),slit=.119/w
   for(const s of [.31,.94]){
    panel(s,0,1,-.055,.47,[1.13,1.12,1.08],.48)
    panel(s,gap,1-gap,.415,.235)
    panel(s,gap,1-gap,.93,.21)
    if(w<1.58)panel(s,gap,1-gap,.65,.28)
    else{
     let prev=gap
     for(const mid of [.216,.5,.784]){
      panel(s,prev,mid-slit,.65,.28)
      prev=mid+slit
     }
     panel(s,prev,1-gap,.65,.28)
    }
    panel(s===.31?.247:1.003,gap,1-gap,1.14,.109,[.7,.73,.76])
   }
   for(const t of [gap,1-gap]){
    brick.quad(point(t,.31,.415),point(t,.94,.415),point(t,.94,1.246),point(t,.31,1.246),0,0,.112,.215,grey)
   }
   if(w>=1.58)for(const mid of [.216,.5,.784]){
    for(const y of [.65,.93])lintel(.31,.94,mid-slit,mid+slit,y,cut)
    for(const t of [mid-slit,mid+slit]){
     brick.quad(point(t,.31,.65),point(t,.94,.65),point(t,.94,.93),point(t,.31,.93),0,0,.112,.07,cut)
    }
   }
   lintel(.31,.94,0,1,.415,grey)
   lintel(.247,1.003,gap,1-gap,1.249,coping)
  }
 }
 return [ashlar.geometry(),brick.geometry(),turf.geometry(),wood.geometry(),tread.geometry()]
}

const red=[.43,.055,.031],green=[.022,.195,.138],teal=[.089,.398,.33],tile=[.06,.068,.081]
const gold=[.73,.41,.14],black=[.024,.021,.018],pearl=[.74,.704,.605]
function sentries(height,batch){
 const stonework=surface(),wood=surface(),walls=surface()
 for(const {name,x,z,w,l,angle,base} of batch){
  const y=height(x,z)+base,c=Math.cos(angle),s=Math.sin(angle)
  const p=(a,b,h)=>[x+a*c-b*s,y+h,z+a*s+b*c]
  function box(mat,a,b,h,u,v,k,tint){
   const A=a-u/2,B=b-v/2,C=a+u/2,D=b+v/2
   const pts=[[A,B],[C,B],[C,D],[A,D]]
   for(let j=0;j<4;j++){
    const q=pts[j],r=pts[(j+1)%4]
    mat.quad(p(...q,h),p(...r,h),p(...r,h+k),p(...q,h+k),0,h/6,(j%2?v:u)/7,k/6,tint,.66)
   }
   mat.quad(...pts.map(q=>p(...q,h+k)),0,0,u/7,v/6,tint)
  }
  const slab=(a,b,h,u,v,k,tint)=>box(wood,a,b,h,u,v,k,tint)
  const cylinder=(a,b,h,r0,r1,k,n,mat,tint)=>{
   for(let j=0;j<n;j++){
    const pt=(i,r,v)=>p(a+Math.cos(i*2*Math.PI/n)*r,b+Math.sin(i*2*Math.PI/n)*r,v)
    mat.quad(pt(j,r0,h),pt(j+1,r0,h),pt(j+1,r1,h+k),pt(j,r1,h+k),j*r0/n,h/5,r0/n,k/5,tint,.63)
   }
  }
  if(name==='봉돈'){
   box(walls,0,0,-6.9,w,l,8.65,grey)
   for(let j=-2;j<=2;j++){
    const u=j*2.79
    cylinder(u,0,1.75,1.26,.86,2.92,14,walls,grey)
    cylinder(u,0,4.67,.89,.87,.19,14,wood,tile)
    cylinder(u,0,4.86,.87,0,0,14,wood,black)
   }
   continue
  }
  const pavilion=name==='방화수류정'
  const round=name==='동북공심돈',battery=name==='서남암문'||['북서포루','북동포루','동포루','남포루'].includes(name)||name==='서포루'&&w>9
  const podium=round?5.58:pavilion?2.13:battery?1.57:.71
  if(round){
   cylinder(0,0,-7,8.55,7.83,12.58,32,walls,grey)
   for(let j=0;j<24;j++){
    const a=j*Math.PI/12
    for(const h of [1.41,4.12]){
     const r=8.55-(h+7)*.057
     slab(Math.cos(a)*r,Math.sin(a)*r,h,.36,.36,.46,black)
    }
   }
   cylinder(0,0,podium,7.83,0,0,32,stonework,stone)
  }else{
   box(battery?walls:stonework,0,0,-8,w,l,8+podium,stone)
   if(battery)for(const v of [-1,1]){
    for(let j=-2;j<=2;j++)for(const h of [-3.9,-1.18,.61])
     slab(j*w*.168,v*l*.502,h,.32,.09,.34,black)
    for(let j=-1;j<=1;j++)for(const h of [-3.9,-1.18,.61])
     slab(v*w*.502,j*l*.28,h,.09,.32,.34,black)
   }
  }
  const a=w/2-.62,b=l/2-.6,H=podium+(round?2.62:2.93)
  slab(0,0,podium,a*2+.56,b*2+.56,.21,black)
  if(battery||name==='동북포루'){
   box(walls,0,0,podium,2*a,2*b,H-podium-.46,[1.16,1.1,1.04])
   for(let j=-1;j<=1;j++)for(const f of [-1,1]){
    slab(a*j*.66,b*f,podium+1,.5,.07,.83,black)
    slab(a*f,b*j*.66,podium+1,.07,.5,.83,black)
   }
  }
  for(const f of [-1,1]){
   for(const j of [-1,-.333,.333,1]){
    cylinder(a*j,f*b,podium,.159,.14,H-podium-.28,8,wood,red)
    slab(a*j,f*b,H-.61,.57,.72,.31,green)
    slab(a*j,f*b,H-.52,.59,.75,.052,gold)
   }
   slab(0,f*b,podium+1.05,a*2,.107,.11,red)
   slab(f*a,0,podium+1.05,.11,b*2,.11,red)
  }
  for(const [i,tint] of [red,green,teal,black].entries())
   slab(0,0,H-.4+i*.131,a*2+.91+i*.26,b*2+.88+i*.27,.136,tint)
  function canopy(a,b,axis,raise){
   // The north-east pavilion has a second ridge above the projecting bay.
   const turn=(u,v,h)=>axis?p(-2.75+v,-u,h+raise):p(u,v,h+raise)
   for(const f of [-1,1])for(const front of [false,true]){
   const n=Math.round((front?a:b)*6+6)
   function roof(u,t,k=0){
    const m=front?u:f,v=front?f:u
    return turn(m*((a+1.27)*(1-t)+a*.7*t),v*(b+1.27)*(1-t),H+.55*(m*v)**4*(1-t)**2+1.34*(.48*t+.52*t*t)+k)
   }
   for(let i=0;i<n;i++){
    const u=2*i/n-1,v=2*(i+1)/n-1
    for(let j=0;j<3;j++){
     const q=j/3,k=q+1/3
     wood.quad(roof(u,q),roof(v,q),roof(v,k),roof(u,k),0,0,1,1,tile)
     wood.quad(roof(u,q,.059),roof(u+.52/n,q),roof(u+.52/n,k),roof(u,k,.059),0,0,1,1,grey.map(t=>t*.159))
    }
    for(const [j,color] of [black,pearl,green,i%2?teal:red].entries())
     wood.quad(roof(u,0,-.084*j),roof(v,0,-.084*j),roof(v,0,-.084*j-.084),roof(u,0,-.084*j-.084),0,0,1,1,color)
    wood.quad(roof(u,0,-.336),roof(v,0,-.336),roof(v,.27,-.66),roof(u,.27,-.66),0,0,1,1,green)
   }
  }
   if(axis)slab(-2.75,0,H+1.3+raise,.31,a*1.48,.23,pearl)
   else slab(0,0,H+1.3+raise,a*1.48,.31,.23,pearl)
  }
  canopy(a,b,false,0)
  if(pavilion){
   canopy(b+1.72,1.984,true,.42)
   box(stonework,-2.75,b+1.29,-6.9,4.21,2.73,6.9+podium,stone)
   for(const f of [-1,1]){
    const u=-2.75+1.78*f
    cylinder(u,b+1.82,podium,.16,.145,H-podium,8,wood,red)
    slab(u,b+1.82,H-.27,.45,.64,.26,teal)
   }
   slab(-2.75,b+1.22,podium,4.25,2.82,.17,black)
   slab(-2.75,b+1.81,podium+1.04,3.92,.13,.13,red)
   for(let j=-7;j<=7;j++)slab(-2.75+j*.236,b+1.81,podium+.1,.069,.07,.93,red)
   slab(-2.75,b+2.69,podium-1.72,1.54,.2,1.75,black)
   cylinder(-2.75,b+2.91,H+.39,.11,.04,.95,7,wood,tile)
  }
 }
 return [stonework.geometry(),walls.geometry(),null,wood.geometry()]
}

export function wallSections(height){
 const sections=[]
 for(const path of traces){
  for(let a=0;a<path.length;a+=135){
   const b=Math.min(path.length,a+135),mid=path.at((a+b)/2)
   sections.push({x:mid.x,z:mid.z,build:detail=>rampart(height,path,a,b,detail)})
  }
 }
 for(const p of posts)sections.push({x:p.x,z:p.z,post:true,build:()=>sentries(height,[p])})
 return sections
}

function materials(night,low){
 const loader=new T.TextureLoader()
 function repeat(file,color=true){
  const map=loader.load('/'+file)
  map.wrapS=map.wrapT=T.RepeatWrapping
  if(color)map.colorSpace=T.SRGBColorSpace
  map.anisotropy=low?2:6
  return map
 }
 return ['rampart','battlement','grass',null,'tread'].map((name,i)=>{
  const opts={vertexColors:true,side:T.DoubleSide}
  if(name)opts.map=repeat(i===2?'grass_path_2.jpg':name+'.webp')
  if(!low&&i<2){
   opts.normalMap=repeat(name+'-n.webp',false)
   opts.normalScale=new T.Vector2(1.12,1.12)
  }
  const mat=new T.MeshLambertMaterial(opts)
  if(i===2)return mat
  mat.onBeforeCompile=shader=>{
   shader.uniforms.wallNight=night
   const vars='varying vec3 wallPoint;\n'
   shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n wallPoint=position;')
   shader.fragmentShader=vars+'uniform float wallNight;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec2 q=wallPoint.xz;
    float beam=max(.0,.5+.32*cos(q.x*.43+q.y*.17)+.23*cos(q.y*.49-q.x*.23));
    float pool=.21+.84*beam*beam;
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.611,.28)*wallNight*pool;`)
  }
  return mat
 })
}

export function ramparts(scene,height,low){
 const sections=wallSections(height)
 let mats
 return p=>{
  for(const part of sections){
   const d=Math.hypot(part.x-p.x,part.z-p.z)
   const close=!part.post&&d<(low?221:325)
   if(part.coarse)part.coarse.visible=false
   if(part.detail)part.detail.visible=false
   if(d>(low?1060:1650)+Math.min(p.y,1800))continue
   const key=close?'detail':'coarse'
   if(!part[key]){
    mats??=materials(scene.userData.night,low)
    const group=new T.Group()
    part.build(close).forEach((geometry,i)=>{
     if(!geometry)return
     const mesh=new T.Mesh(geometry,mats[i])
     mesh.castShadow=close||part.post;mesh.receiveShadow=true
     group.add(mesh)
    })
    scene.add(group)
    part[key]=group
   }
   part[key].visible=true
  }
 }
}
