import * as T from 'three'
import {basketballCourt} from './basketball-physics.js'

const {radius}=basketballCourt
const half=Math.PI/2,neck=.245,bow=Math.PI/4-neck
const {smoothstep}=T.MathUtils

// The centre channels are two perpendicular great circles. Each of the
// curved channels approaches the upright seam twice per revolution.
// Convert the transverse offset to surface distance along the local gradient.
function channel(x,y,z){
 const u=y*y/Math.max(1e-10,y*y+z*z)
 const s=Math.sin(neck+bow*u)
 const curved=Math.abs(Math.abs(x)-s)/Math.sqrt(1-s*s+4*bow*bow*u*(1-u))
 return radius*Math.min(Math.abs(x),Math.abs(y),curved)
}
function depth(d){
 return .00136*(1-smoothstep(d,.00135,.0041))
}

function panels(low){
 const offsets=low?[.014,.020,.026,.036]:[.009,.015,.020,.024,.029,.035,.042]
 // Keep the concentric rows on the lips of the groove as it curves. A
 // regular 64-segment sphere would miss a 5 mm channel between vertices.
 function stretch(from,to,n){
  return Array.from({length:n},(_,i)=>from+(to-from)*(i+1)/n)
 }
 const mirror=points=>[...points,...points.slice(0,-1).reverse().map(t=>Math.PI-t)]
 const quadrant=[0,...offsets,.058,.091,...stretch(.091,half,low?11:16)]
 const halfTurn=mirror(quadrant)
 const angles=[...halfTurn,...halfTurn.slice(1).map(t=>t+Math.PI)]
 const rows=angles.map(angle=>{
  const u=Math.sin(angle)**2,centre=neck+bow*u
  const factor=Math.sqrt(1+4*bow*bow*u*(1-u)/Math.cos(centre)**2)
  const edge=offsets.at(-1),width=edge*factor
  const meridian=[0,...offsets,...stretch(edge,centre-width,low?3:5),
   ...offsets.slice(0,-1).reverse().map(v=>centre-v*factor),
   centre,...offsets.map(v=>centre+v*factor),
   ...stretch(centre+width,half-.19,low?7:11),half-.126,half-.085,half-.062,
   half-.042,half-.031,half-.024,half-.019,half-.012,half]
  return [...meridian.slice(1).reverse(),...meridian.map(x=>-x)]
 })
 const geo=new T.SphereGeometry(radius,angles.length-1,rows[0].length-1)
 const {position,normal}=geo.attributes,colors=new Float32Array(3*position.count)
 const rubber=new T.Color(0x241d1a),skin=new T.Color(0xc45823),tint=new T.Color()
 const n=new T.Vector3(),g=new T.Vector3(),step=.001
 const offset=(x,y,z)=>depth(channel(x,y,z))
 for(let i=0;i<angles.length;i++){
  const theta=angles[i]
  for(let j=0;j<rows[i].length;j++){
   const t=rows[i][j],index=j*angles.length+i
   // Space longitudes more widely where the equatorial channel
   // crosses a pole. Its physical width must remain constant.
   const ca=Math.cos(t),k=1-smoothstep(Math.abs(t),.86,1.23)*(1-Math.max(.032,ca))
   const azimuth=Math.atan2(Math.sin(theta),k*Math.cos(theta))
   const x=Math.sin(t),y=-Math.sin(azimuth)*ca,z=Math.cos(azimuth)*ca
   const d=channel(x,y,z),r=radius-depth(d)
   position.setXYZ(index,x*r,y*r,z*r)
   // Project the depth derivative into the tangent plane. Computing it
   // from sphere coordinates keeps UV duplicates and the poles seamless.
   n.set(x,y,z)
   if(d<.0043){
    g.set(offset(x+step,y,z)-offset(x-step,y,z),
          offset(x,y+step,z)-offset(x,y-step,z),
          offset(x,y,z+step)-offset(x,y,z-step))
    g.addScaledVector(n,-g.dot(n))
    n.addScaledVector(g,1/(2*step*radius)).normalize()
   }
   normal.setXYZ(index,n.x,n.y,n.z)
   const worn=.5+.5*Math.sin(10*x+7*z)*Math.cos(19*y-6*z)
   const lip=1-smoothstep(Math.abs(d-.00346),0,.0011)
   tint.copy(rubber).lerp(skin,smoothstep(d,.00232,.00296))
   tint.multiplyScalar(.894+.15*worn+.105*lip)
   tint.g*=.94+.12*worn
   tint.toArray(colors,index*3)
  }
 }
 geo.setAttribute('color',new T.BufferAttribute(colors,3))
 geo.boundingSphere=new T.Sphere(new T.Vector3(),radius)
 return geo
}

// Tile of staggered moulded bumps, generated in linear space. RG carries
// the cap slope, B pigment variation and A a few polished or worn areas.
function pebble(low){
 const n=low?96:192,data=new Uint8ClampedArray(4*n*n)
 let state=2037
 const random=()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296
 for(let i=0;i<data.length;i+=4){
  data[i]=data[i+1]=128;data[i+2]=61+random()*40;data[i+3]=26+random()*18
 }
 const dx=n/18,dy=n/20
 for(let j=0;j<20;j++)for(let i=0;i<18;i++){
  const x=(i+.5*(j%2)+random()*.11)*dx,y=(j+random()*.11)*dy
  const r=dx*(.42+random()*.074),wear=random()**9,shade=random()*24
  for(let a=Math.floor(x-r);a<=x+r;a++)for(let b=Math.floor(y-r);b<=y+r;b++){
   const u=(a-x)/r,v=(b-y)/r,q=u*u+v*v
   if(q>=1)continue
   const k=4*((b+n)%n*n+(a+n)%n)
   const slope=177*(1-.68*wear)*smoothstep(q,0,.43)*(1-smoothstep(q,.59,1))
   data[k]=128+u*slope;data[k+1]=128+v*slope
   data[k+2]=99+shade+42*(1-q)+12*wear
   data[k+3]=44+wear*172
  }
 }
 const map=new T.DataTexture(new Uint8Array(data.buffer),n,n)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.needsUpdate=true
 return map
}

// Object-space triplanar projection avoids pinching the bumps at the
// poles. Rotating the ball also rotates their highlights and the wear.
function finish(low){
 const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.61,metalness:0})
 const grain=pebble(low)
 material.addEventListener('dispose',()=>grain.dispose())
 material.onBeforeCompile=shader=>{
  const varying='varying vec3 gripPoint,gripX,gripY;\n'
  shader.uniforms.grip={value:grain}
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   gripPoint=position;
   gripX=normalize(normalMatrix[0]);
   gripY=normalize(normalMatrix[1]);`)
  shader.fragmentShader=varying+'uniform sampler2D grip;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 p=gripPoint/.042;
    vec3 weight=gripPoint*gripPoint;
    weight*=weight;
    weight/=dot(weight,vec3(1.));
    vec4 a=texture2D(grip,p.yz),b=texture2D(grip,p.xz),c=texture2D(grip,p.xy);
    vec4 grain=a*weight.x+b*weight.y+c*weight.z;
    float cover=smoothstep(.024,.31,diffuseColor.r);
    diffuseColor.rgb*=1.+cover*(grain.b-.47)*1.17;
    diffuseColor.gb+=cover*grain.a*vec2(.014,.008);`)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor+=.064-cover*grain.a*.29;`)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    vec3 localSlope=weight.x*vec3(0.,a.rg-.5)+weight.y*vec3(b.r-.5,0.,b.g-.5)+weight.z*vec3(c.rg-.5,0.);
    vec3 slope=mat3(gripX,gripY,cross(gripX,gripY))*localSlope;
    normal=normalize(normal+cover*.92*(slope-normal*dot(normal,slope)));`)
 }
 return material
}

export function basketballBall(low=false){
 const ball=new T.Mesh(panels(low),finish(low))
 ball.name='Basketball'
 return ball
}
