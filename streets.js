import * as T from 'three'
import {schoolLaneGaps} from './school-paint.js'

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

// The outer atlas carries roads past the high-resolution paint mask and
// darkens the contact between mapped footprints and the ground. R,G encode
// the tangent of the adjacent street, B distinguishes pavement and asphalt.
function surroundings(ctx,nearby,buildings,center){
 ctx.resetTransform()
 ctx.clearRect(0,0,768,768)
 ctx.setTransform(1,0,0,1,384-center.x,384-center.y)
 ctx.lineJoin='round';ctx.lineCap='round'
 for(const path of buildings){
  offsetLine(ctx,path,0)
  ctx.strokeStyle='rgba(0,0,0,.12)';ctx.lineWidth=9;ctx.stroke()
  ctx.strokeStyle='rgba(0,0,0,.27)';ctx.lineWidth=4.5;ctx.stroke()
  ctx.strokeStyle='rgba(0,0,0,.36)';ctx.lineWidth=1.6;ctx.stroke()
 }
 // Asphalt is the second pass. Both passes write identical bearings,
 // so texture filtering at the curb cannot bend the paving pattern.
 for(const asphalt of [false,true])for(const path of nearby){
  const w=-path[0]
  if(asphalt&&w<=2)continue
  for(let j=3;j<path.length;j+=2){
   const x=path[j-2],z=path[j-1],dx=path[j]-x,dz=path[j+1]-z
   if(Math.abs(x-center.x)>399+Math.abs(dx)||Math.abs(z-center.y)>399+Math.abs(dz))continue
   const len=Math.hypot(dx,dz)
   if(!len)continue
   // Use a canonical direction, independent of the way's node order.
   const sign=(Math.abs(dx)>Math.abs(dz)?dx:dz)<0?-126:126
   const r=Math.round(128+sign*dx/len),g=Math.round(128+sign*dz/len)
   ctx.beginPath();ctx.moveTo(x,z);ctx.lineTo(x+dx,z+dz)
   ctx.strokeStyle='rgb('+r+','+g+','+(asphalt?255:110)+')'
   ctx.lineWidth=asphalt?w:w+(w>=6?5.5:2.6)
   ctx.stroke()
  }
 }
}

// A 256 metre square mask travels with the player. Surface colour is evaluated
// from continuous metre coordinates, so moving the mask never moves textures.
export function streets(parcels){
 const center=new T.Vector2(-99999,-99999)
 const c=document.createElement('canvas');c.width=c.height=2048
 const ctx=c.getContext('2d'),marks=new T.CanvasTexture(c)
 marks.anisotropy=4
 const outer=document.createElement('canvas');outer.width=outer.height=768
 const edges=outer.getContext('2d'),district=new T.CanvasTexture(outer)
 district.anisotropy=2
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
  for(const [key,value] of Object.entries({centerXZ:center,marks,district,asphalt,grass,concrete,soil,cover})){
   s.uniforms[key]={value}
  }
  s.uniforms.parcels={value:parcels?.mask??district}
  s.uniforms.parcelCenter={value:parcels?.center??new T.Vector2(-1e5,-1e5)}
  s.vertexShader='varying vec2 meter;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n meter=(modelMatrix*vec4(transformed,1.)).xz;')
  s.fragmentShader='varying vec2 meter; uniform vec2 centerXZ,parcelCenter; uniform sampler2D parcels,marks,district,asphalt,grass,concrete,soil,cover;\n'+s.fragmentShader.replace('#include <map_fragment>',`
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
   float variation=clamp(.64+grit.r*1.42,.68,1.32);
   vec3 stone=slabs*vec3(.98,1.,1.07);
   vec3 tar=texture2D(asphalt,rotated/13.6).rgb;
   float nearWeight=1.-smoothstep(65.,760.,distanceXZ);
   // Preserve local differences in the satellite colour. Green pixels within
   // the WorldCover built-up class often include small vegetated margins.
   float green=smoothstep(.006,.047,ground.g-max(ground.r,ground.b));
   float brightness=dot(ground,vec3(.28,.57,.15));
   float yard=smoothstep(.135,.33,brightness+(grit.r-.22)*.59);
   vec3 paving=mix(tar*vec3(1.14,1.17,1.24),stone,yard);
   vec2 pad=mat2(.979,.204,-.204,.979)*meter/vec2(3.5,2.65);
   vec2 joint=min(fract(pad),1.-fract(pad));
   vec2 padWidth=max(fwidth(pad),vec2(.002));
   float cut=min(joint.x/padWidth.x,joint.y/padWidth.y);
   float closePads=1.-smoothstep(9.,42.,distanceXZ);
   paving*=1.-closePads*.22*(1.-smoothstep(.08,.92,cut))*yard;
   vec3 land=mix(paving,sod,max(mask.r,green*.83));
   land=mix(land,leaf,mask.g);
   vec2 site=meter-parcelCenter;
   float visibility=1.-smoothstep(332.,436.,max(abs(site.x),abs(site.y)));
   float projected=1.;
   if(visibility>0.){
    vec4 plot=texture2D(parcels,site*vec2(1.,-1.)/1024.+.5);
    float amount=min(1.,dot(plot.rgb,vec3(1.)));
    vec3 lot=tar*vec3(1.04,1.10,1.18)*(.82+.68*grit.r);
    vec3 earth=leaf*vec3(1.48,1.16,.87);
    vec3 coverMix=lot*plot.r+sod*plot.g+earth*plot.b;
    land=land*(1.-amount*visibility)+coverMix*visibility;
    projected=mix(1.,plot.a,visibility*smoothstep(106.,154.,length(meter-centerXZ)));
   }
   // Paved forecourts immediately south of Hanbom. The asphalt is below
   // the GLB parking lines and the street mask is drawn on top of the lots.
   if(abs(meter.x+55.)<155.&&abs(meter.y-202.)<110.){
    vec2 parcel=mat2(.987227,.159318,-.159318,.987227)*(meter-vec2(-55.,68.));
    if(parcel.x> -112.&&parcel.x<66.&&parcel.y>83.&&parcel.y<188.){
     vec2 d=min(parcel-vec2(-112.,83.),vec2(66.,188.)-parcel);
     land=mix(land,tar*vec3(1.09,1.13,1.22),smoothstep(0.,1.5,min(d.x,d.y)));
    }
   }
   float tint=clamp(brightness+.76,.75,1.26);
   diffuseColor.rgb=mix(ground,land*variation*tint,.80*nearWeight*(1.-mask.b));
   float reach=length(local);
   vec3 eye=vViewPosition*mat3(viewMatrix);
   float lowView=1.-smoothstep(170.,290.,abs(eye.y));
   if(reach<376.&&lowView>0.){
    vec4 context=texture2D(district,local*vec2(1.,-1.)/768.+.5);
    vec3 road=texture2D(asphalt,meter/5.1).rgb;
    road*=vec3(.79,.82,.89)*variation;
    float apron=smoothstep(.06,.32,context.b);
    float carriage=smoothstep(.52,.88,context.b);
    vec3 contact=diffuseColor.rgb*.45;
    vec3 distant=mix(contact,mix(stone,road,carriage),apron);
    float blend=lowView*context.a*(1.-smoothstep(225.,372.,reach));
    blend*=mix(1.,smoothstep(68.,115.,reach),apron);
    diffuseColor.rgb=mix(diffuseColor.rgb,distant,blend);
    if(reach<128.){
     vec4 m=texture2D(marks,local*vec2(1.,-1.)/256.+.5);
     // Project a 12 cm lip along the eye ray. The road surface remains
     // coincident with the DEM and the car tyres. Fade relief at grazing angles.
     vec3 towardEye=normalize(eye);
     vec2 shift=towardEye.xz*(.12/max(.16,towardEye.y))*(1.-smoothstep(12.,38.,distanceXZ));
     vec4 top=texture2D(marks,(local+shift)*vec2(1.,-1.)/256.+.5);
     float onTop=top.a*(1.-smoothstep(.39,.56,top.r));
     float wall=(1.-onTop)*top.a*m.a*(1.-smoothstep(.39,.56,m.r));
     m=mix(m,top,onTop);
     // The pavement runs along the road. Filter the mortar joints as they
     // recede, keeping individual stone tones visible beyond the seams.
     vec2 axis=texelFetch(district,ivec2(local*vec2(1.,-1.)+384.),0).rg-vec2(128./255.);
     axis=length(axis)>.05?normalize(axis):vec2(1.,0.);
     vec2 along=mat2(axis.x,-axis.y,axis.y,axis.x)*(meter+shift*onTop);
     vec2 block=along/vec2(.38,.21);
     vec2 footprint=max(fwidth(block),vec2(.006));
     block.x+=mod(floor(block.y),2.)*.5;
     vec2 margin=min(fract(block),1.-fract(block));
     vec2 seam=1.-smoothstep(vec2(0.),footprint*.65+vec2(.014),margin);
     float close=1.-smoothstep(9.,34.,distanceXZ);
     float tile=fract(sin(dot(mod(floor(block),2048.),vec2(4.306,28.72)))*789.53);
     float accent=tile<.09?.60:1.;
     float shade=accent*(.85+tile*.3)*(1.-.31*max(seam.x,seam.y));
     vec3 granite=mix(stone,grit*vec3(.93,.97,1.),.55);
     vec3 walk=granite*vec3(1.30,1.37,1.46)*variation*mix(1.,shade,close);
     // A pale granite cap, a dark bevel below it and a narrow gutter.
     float cap=smoothstep(.02,.32,m.r)*(1.-smoothstep(.39,.56,m.r));
     float gutter=smoothstep(.69,1.,m.r);
     float stoneJoint=smoothstep(.955,1.,fract(along.x*.985));
     vec3 curb=granite*vec3(2.05,2.12,2.2)*(1.-.41*stoneJoint*close);
     vec3 edge=mix(walk,curb,cap);
     edge*=1.-.60*smoothstep(.38,.61,m.r);
     edge=mix(edge,curb*.32,wall);
     vec2 ink=mix(smoothstep(vec2(.16),vec2(.52),m.gb),m.gb,smoothstep(5.,20.,distanceXZ));
     vec3 paint=vec3(.98,.64,.08)*ink.x+vec3(.86,.88,.83)*ink.y;
     vec3 finish=mix(edge,road,gutter)+paint*(.68+road.r);
     diffuseColor.rgb=mix(diffuseColor.rgb,finish,m.a*lowView*(1.-smoothstep(80.,126.,reach)));
    }
   }
   diffuseColor.rgb*=mix(vec3(.92,.96,1.),vec3(1.),projected)*projected;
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
  const districtRoads=new Set(),nearby=new Set(),buildings=new Set()
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const id=(Math.floor(p.x/128)+i)*1000+Math.floor(p.z/128)+j
   for(const path of cells.get(id)||[]) {
    if(path[0]<0){
     districtRoads.add(path)
     if(Math.abs(i)<=2&&Math.abs(j)<=2)nearby.add(path)
    }else buildings.add(path)
   }
  }
  surroundings(edges,districtRoads,buildings,center)
  district.needsUpdate=true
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
  // Reserve red-channel values below full red for the kerb profile. Each
  // layer covers the entire road network so junctions have open surfaces.
  for(const path of nearby)if(path[0]<=-6)draw(path,0,.50-path[0],'#560000')
  for(const path of nearby)if(path[0]<=-6)draw(path,0,.10-path[0],'#a20000')
  for(const path of nearby)if(path[0]<-2)draw(path,0,-path[0]-(path[0]<=-6?.23:0),'#ff0000')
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
   if(key==='290,75,-174,168')schoolLaneGaps(draw)
  }
  marks.needsUpdate=true
 }
 // Keep the non-repeating wear in the GLB, then add blade-scale colour
 // variation from the already resident grass tile when looking down on foot.
 function turf(material){
  material.onBeforeCompile=program=>{
   program.uniforms.fineGrass={value:grass}
   program.fragmentShader='uniform sampler2D fineGrass;\n'+program.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    float detailWeight=1.-smoothstep(4.,28.,length(vViewPosition));
    vec3 fibre=texture2D(fineGrass,vMapUv*vec2(22.75,11.7)).rgb;
    vec3 fleck=texture2D(fineGrass,vMapUv.yx*vec2(21.42,41.65)).rgb;
    float brightness=dot(fibre*.61+fleck*.39,vec3(.25,.58,.17));
    diffuseColor.rgb*=mix(1.,clamp(.61+brightness*2.45,.58,1.51),detailWeight);
   `)
  }
 }
 return {shader,index,blocked,update,turf}
}
