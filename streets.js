import * as T from 'three'

// Keep ground details aligned with the terrain by sampling them in world space.
export function streets(){
 const center=new T.Vector2(-99999,-99999)
 const c=document.createElement('canvas');c.width=c.height=2048
 const ctx=c.getContext('2d'),marks=new T.CanvasTexture(c)
 marks.anisotropy=4
 const pavement=new T.TextureLoader().load('/asphalt_02.jpg')
 pavement.colorSpace=T.SRGBColorSpace
 pavement.wrapS=pavement.wrapT=T.RepeatWrapping
 function shader(s){
  Object.assign(s.uniforms,{centerXZ:{value:center},marks:{value:marks},pavement:{value:pavement}})
  s.vertexShader='varying vec2 meter;\n'+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\n meter=(modelMatrix*vec4(transformed,1.)).xz;')
  s.fragmentShader='varying vec2 meter; uniform vec2 centerXZ; uniform sampler2D marks,pavement;\n'+s.fragmentShader.replace('#include <map_fragment>',`
  #include <map_fragment>
  vec2 local=meter-centerXZ;
  vec4 line=texture2D(marks,local*vec2(1.,-1.)/512.+.5);
  float blend=1.-smoothstep(175.,248.,length(local));
  vec3 road=texture2D(pavement,meter/5.).rgb;
  diffuseColor.rgb=mix(diffuseColor.rgb,road*line.rgb+max(line.rgb-.3,vec3(0.))*.75,blend*line.a);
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
  if(!cells.size||Math.hypot(p.x-center.x,p.z-center.y)<95)return
  center.set(p.x,p.z)
  const nearby=new Set()
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
   const id=(Math.floor(p.x/128)+i)*1000+Math.floor(p.z/128)+j
   for(const path of cells.get(id)||[])if(path[0]<0)nearby.add(path)
  }
  ctx.resetTransform();ctx.clearRect(0,0,2048,2048)
  ctx.setTransform(4,0,0,4,1024-p.x*4,1024-p.z*4)
  ctx.lineJoin='round';ctx.lineCap='round'
  for(let pass=0;pass<3;pass++)for(const path of nearby){
   const w=-path[0]
   if(pass===2&&w<11)continue
   ctx.beginPath();ctx.moveTo(path[1],path[2])
   for(let j=3;j<path.length;j+=2)ctx.lineTo(path[j],path[j+1])
   ctx.strokeStyle=['#ada798','#494949','#ffbe34'][pass]
   ctx.lineWidth=[w+1.6,w,.22][pass];ctx.stroke()
  }
  marks.needsUpdate=true
 }
 return {shader,index,blocked,update}
}
