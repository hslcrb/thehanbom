import * as T from 'three'

// A signed offset of each polyline vertex, capped at sharp turns to prevent spikes.
function offsetLine(ctx,path,offset){
 let px=path[1],pz=path[2],nx=0,nz=0,started=false
 ctx.beginPath()
 for(let j=3;j<path.length;j+=2){
  const dx=path[j]-px,dz=path[j+1]-pz,len=Math.hypot(dx,dz)
  if(!len)continue
  const ax=-dz/len,az=dx/len
  if(!started)ctx.moveTo(px+ax*offset,pz+az*offset)
  else{
   const m=offset/Math.max(.66,1+ax*nx+az*nz)
   ctx.lineTo(px+(ax+nx)*m,pz+(az+nz)*m)
  }
  nx=ax;nz=az;started=true;px=path[j];pz=path[j+1]
 }
 if(started)ctx.lineTo(px+nx*offset,pz+nz*offset)
}

// A 256 metre square mask travels with the player. Surface colour is evaluated
// from continuous metre coordinates, so moving the mask never moves textures.
export function streets(){
 const center=new T.Vector2(-99999,-99999)
 const c=document.createElement('canvas');c.width=c.height=2048
 const ctx=c.getContext('2d'),marks=new T.CanvasTexture(c)
 marks.anisotropy=4
 const loader=new T.TextureLoader()
 function detail(name){
  const t=loader.load('/'+name+'.jpg')
  t.colorSpace=T.SRGBColorSpace
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  return t
 }
 const asphalt=detail('asphalt_02'),grass=detail('grass_path_2')
 const concrete=detail('concrete_wall_004'),soil=detail('brown_mud_leaves_01')
 const cover=loader.load('/surface.png')
 let laneData={}
 if(typeof window!=='undefined'){
  fetch('/lanes.json').then(r=>{
   if(!r.ok)throw Error('unavailable')
   return r.json()
  }).then(data=>{laneData=data;center.set(-99999,-99999)})
    .catch(()=>console.warn('Road markings use width estimates.'))
 }
 function shader(s){
  for(const [key,value] of Object.entries({centerXZ:center,marks,asphalt,grass,concrete,soil,cover})){
   s.uniforms[key]={value}
  }
  s.vertexShader='varying vec2 meter;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n meter=(modelMatrix*vec4(transformed,1.)).xz;')
  s.fragmentShader='varying vec2 meter; uniform vec2 centerXZ; uniform sampler2D marks,asphalt,grass,concrete,soil,cover;\n'+s.fragmentShader.replace('#include <map_fragment>',`
  #include <map_fragment>
  float distanceXZ=length(vViewPosition);
  if(distanceXZ<1100.){
   vec2 local=meter-centerXZ;
   vec2 atlasUV=(meter*vec2(1.,-1.)+vec2(5120.,10240.))/20480.;
   vec3 mask=texture2D(cover,atlasUV).rgb;
   vec3 ground=diffuseColor.rgb;
   vec2 rotated=mat2(.8,.6,-.6,.8)*meter;
   vec3 grit=texture2D(concrete,rotated/17.31).rgb;
   vec3 slabs=texture2D(concrete,meter/4.75).rgb;
   vec3 blade=texture2D(grass,meter/5.43).rgb;
   vec3 tuft=texture2D(grass,rotated/11.63).rgb;
   vec3 sod=mix(blade,tuft,.43)*vec3(.46,.87,.44);
   vec3 leaf=texture2D(soil,rotated/4.61).rgb*vec3(.82,1.03,1.08);
   float variation=clamp(.75+grit.r*1.11,.72,1.3);
   vec3 stone=slabs*vec3(1.1,1.11,1.22);
   vec3 land=mix(stone,sod,mask.r);
   land=mix(land,leaf,mask.g);
   float nearWeight=1.-smoothstep(70.,1100.,distanceXZ);
   // Satellite colours retain the position of tree shadows, water and fields.
   float tint=clamp(dot(ground,vec3(.32,.52,.16))+.79,.76,1.32);
   diffuseColor.rgb=mix(ground,land*variation*tint,.88*nearWeight*(1.-mask.b));
   if(length(local)<128.){
    vec4 m=texture2D(marks,local*vec2(1.,-1.)/256.+.5);
    vec3 road=texture2D(asphalt,meter/5.1).rgb;
    road*=vec3(.78,.81,.89)*variation;
    vec2 brick=rotated*vec2(2.,4.);
    brick.x+=mod(floor(brick.y),2.)*.5;
    vec2 joint=abs(fract(brick)-.5);
    float closePavers=1.-smoothstep(9.,38.,distanceXZ);
    float seam=smoothstep(.45,.495,max(joint.x,joint.y));
    float tileTint=fract(sin(dot(floor(brick),vec2(4.306,28.72)))*789.53);
    vec3 walk=stone*vec3(1.33,1.22,1.16)*(1.+closePavers*(tileTint*.19-.07-.36*seam));
    vec2 ink=mix(smoothstep(vec2(.16),vec2(.52),m.gb),m.gb,smoothstep(5.,20.,distanceXZ));
    vec3 paint=vec3(.98,.64,.08)*ink.x+vec3(.86,.88,.83)*ink.y;
    vec3 finish=mix(walk,road,m.r)+paint*(.71+road.r);
    diffuseColor.rgb=mix(diffuseColor.rgb,finish,m.a*(1.-smoothstep(80.,126.,length(local))));
   }
  }
  `)
 }
 const cells=new Map()
 function index(data){
  for(const path of data){
   if(typeof path[0]!=='number')continue
   let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
   for(let i=1;i<path.length;i+=2){
    const x=Math.floor(path[i]/128),z=Math.floor(path[i+1]/128)
    x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1)
   }
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const id=x*1000+z
    if(!cells.has(id))cells.set(id,[])
    cells.get(id).push(path)
   }
  }
 }
 function blocked(x,z){
  const paths=cells.get(Math.floor(x/128)*1000+Math.floor(z/128))||[]
  for(const p of paths){
   if(p[0]<0)continue
   let inside=false
   for(let i=3;i<p.length;i+=2){
    const ax=p[i-2],az=p[i-1],bx=p[i],bz=p[i+1]
    if((az>z)!==(bz>z)&&x<ax+(bx-ax)*(z-az)/(bz-az))inside=!inside
   }
   if(inside)return true
  }
  return false
 }
 function update(p){
  if(!cells.size||Math.hypot(p.x-center.x,p.z-center.y)<36)return
  center.set(Math.round(p.x),Math.round(p.z))
  const nearby=new Set()
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const id=(Math.floor(p.x/128)+i)*1000+Math.floor(p.z/128)+j
   for(const path of cells.get(id)||[])if(path[0]<0)nearby.add(path)
  }
  ctx.resetTransform();ctx.clearRect(0,0,2048,2048)
  ctx.setTransform(8,0,0,8,1024-center.x*8,1024-center.y*8)
  ctx.lineJoin='round';ctx.lineCap='round'
  function draw(path,offset,width,mask){
   offsetLine(ctx,path,offset)
   ctx.strokeStyle=mask;ctx.lineWidth=width;ctx.stroke()
  }
  // Mask channels separate asphalt, yellow paint, white paint and coverage.
  // Draw curbs and footpaths first, otherwise they run across intersections.
  for(const path of nearby){
   const w=-path[0]
   draw(path,0,w+(w>=6?3.5:.6),'#000000')
  }
  for(const path of nearby)if(path[0]<-2)draw(path,0,-path[0],'#ff0000')
  ctx.lineCap='butt'
  for(const path of nearby){
   const w=-path[0]
   if(w<11)continue
   const key=[path[1],path[2],path.at(-2),path.at(-1)].join(',')
   const [one,count]=laneData[key]||[0,0]
   const fallback=one?Math.round(w/3.6):2*Math.floor(w/6.4)
   const lanes=Math.max(1,Math.min(count||fallback,Math.floor(w/2.5)))
   for(const sign of [-1,1]){
    draw(path,sign*(w*.5-.39),.17,'#ff00ff')
   }
   ctx.setLineDash([3,5])
   for(let i=1;i<lanes;i++){
    if(!one&&i===Math.floor(lanes/2))continue
    draw(path,(i/lanes-.5)*(w-.78),.2,'#ff00ff')
   }
   ctx.setLineDash([])
   if(!one&&lanes>1){
    const split=(Math.floor(lanes/2)/lanes-.5)*(w-.78)
    if(w>=14){
     for(const sign of [-1,1])draw(path,split+sign*.2,.16,'#ffff00')
    }else draw(path,split,.21,'#ffff00')
   }
  }
  marks.needsUpdate=true
 }
 return {shader,index,blocked,update}
}
