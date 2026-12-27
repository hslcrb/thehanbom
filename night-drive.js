import * as T from 'three'
import {split} from './paint.js'
import {separateLevels} from './streetside.js'

// Lamp centres in metres on the three existing bodies, local -Z forward.
// The driver's car has deeply swept corners. Place the lens highlight on
// the lamp, not out on the centre line of its curved bumper.
const fixtures={
 car:    {nose:2.29,front:[.58,.611,-2.224],rear:[.654,.714,2.217]},
 bus:    {nose:5.53,front:[.97,.68,-5.505],rear:[1.089,1.178,5.502]},
 traffic:{nose:2.24,front:[.562,.583,-2.212],rear:[.56,.734,2.214]}
}

// Ground and lamp reflections share one additive pass. Coordinates on a
// road triangle are distances from the bumper, so the light pattern stays
// in place when vertices are inserted on a terrain seam. On a lamp they
// run from -1 to 1 over the face of the lens.
function material(){
 return new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
  vertexShader:`
   attribute vec4 lighting;
   varying vec4 vLamp;
   varying vec2 vRoad;
   void main(){
    vLamp=lighting;
    vRoad=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec4 vLamp;
   varying vec2 vRoad;
   void main(){
    vec2 p=vLamp.xy;
    float kind=vLamp.z;
    float gain=vLamp.w;
    vec3 tint=vec3(1.,.975,.895);
    if(kind<0.){
     if(kind< -1.5)tint=vec3(1.,.076,.022);
     // A tight bright core and a soft rim, depth-tested against the body.
     float r=dot(p,p);
     gain*=(.88*exp(-12.*r)+.29*exp(-4.5*r))*(1.-smoothstep(.6,1.,r));
    }else{
     // Two overlapping dipped beams. Offset the far spill slightly
     // towards the kerb in right-hand traffic.
     float d=p.y;
     float halfGap=mod(kind,2.);
     float width=.39+.135*d;
     vec2 pair=(p.x-d*.043+vec2(halfGap,-halfGap))/width;
     vec2 beams=exp(-pair*pair);
     float halo=p.x/(1.5+width);
     gain*=.295*(beams.x+beams.y-.75*beams.x*beams.y)+.069*exp(-1.65*halo*halo);
     gain*=smoothstep(.1,2.8,d)*(1.-smoothstep(4.,22.,d))
           *(1.-smoothstep(4.,5.6,abs(p.x)));
     if(kind>2.){
      // Gwonseon-ro elevated carriageway limits from streetside.js.
      float t=(vRoad.y-.325*vRoad.x+62.5)/1.05149;
      float s=vRoad.x+.30909*t;
      // Cut off at the raised median as well as the noise barrier.
      float lane=kind>4. ? t : -t;
      if(s>=62.&&s<=554.)
       gain*=smoothstep(.27,.72,lane)*(1.-smoothstep(7.4,7.94,lane));
     }
    }
    gl_FragColor=vec4(tint,gain);
   }`
 })
}

// Shorten the pool in a queue. A vehicle on the other deck does not
// shadow this one. The bus is a separate simulation, with yaw in radians.
function clearance(car,dx,dz,nose,others,bus){
 let end=22
 function limit(other,large){
  if(other===car||separateLevels(car,other))return
  const x=other.x-car.x,z=other.z-car.z,along=x*dx+z*dz-nose
  if(along<0||along>end+6)return
  const a=large?-Math.sin(other.yaw):other.dx,b=large?-Math.cos(other.yaw):other.dz
  const dot=Math.abs(dx*a+dz*b),cross=Math.abs(dx*b-dz*a)
  const half=large?5.52:2.2,w=large?1.24:.94
  if(Math.abs(x*dz-z*dx)<.47+half*cross+w*dot)
   end=Math.min(end,along-half*dot-w*cross)
 }
 if(others)for(const c of others)limit(c,false)
 if(bus)limit(bus,true)
 return end
}

export function nightDrive(scene,kind,capacity=1){
 const {front,rear,nose}=fixtures[kind]
 // At most 12 narrow strips on the bridge, two strips at ground level.
 // Both are clipped to the three families of terrain edges.
 let mesh,position,lighting,used=0,night=0
 const point=new T.Vector3()
 function init(){
  const count=capacity*540
  const geometry=new T.BufferGeometry()
  position=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage)
  lighting=new T.BufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position',position)
  geometry.setAttribute('lighting',lighting)
  mesh=new T.Mesh(geometry,material())
  mesh.name='Night lamps · '+kind
  mesh.frustumCulled=false // World-space vertices are replaced each frame.
  mesh.renderOrder=2
  mesh.visible=false
  scene.add(mesh)
 }
 function hide(){if(mesh)mesh.visible=false}
 function begin(){
  used=0
  night=scene.userData.night?.value||0
  if(!night)hide()
  return night
 }
 function lens(matrix,side,location,tail,gain){
  const [x,y,z]=location
  const w=tail ? .35 : .41,h=tail&&kind==='bus' ? .34 : .235
  for(const i of [0,1,2,2,3,0]){
   const u=(i===1||i===2?1:-1)*(tail?-1:1),v=i<2?1:-1
   point.set(x*side+u*w,y+v*h,z).applyMatrix4(matrix)
   position.setXYZ(used,point.x,point.y,point.z)
   lighting.setXYZW(used++,u,v,tail?-2:-1,gain)
  }
 }

 function add(car,matrix,surface,upper,blocked,fade=1,others,bus){
  const gain=night*fade
  if(gain<.003)return
  if(!mesh)init()
  const dx=car.dx??-Math.sin(car.yaw),dz=car.dz??-Math.cos(car.yaw)
  for(const side of [-1,1]){
   lens(matrix,side,front,false,gain)
   lens(matrix,side,rear,true,gain*(car.braking ? .97 : .42))
  }
  const x=car.x+dx*nose,z=car.z+dz*nose
  let end=clearance(car,dx,dz,nose,others,bus)
  if(blocked)for(let d=.8;d<end;d+=2){
   if(!blocked(x+dx*d,z+dz*d))continue
   // Refine the first hit so the cutoff stays on the same wall as the
   // vehicle advances, instead of jumping two metres at a time.
   let left=Math.max(0,d-2)
   end=d
   for(let i=0;i<4;i++){
    const mid=(left+end)/2
    if(blocked(x+dx*mid,z+dz*mid))end=mid
    else left=mid
   }
   break
  }
  if(end<.4)return
  const location=(u,v)=>[x-dz*u+dx*v,z+dx*u+dz*v,u,v]
  // Encode the deck side in the integer part and lamp spacing in the
  // fractional part. Width and height follow the same deck as the tyres.
  const footprint=front[0]+(upper?(car.z>.325*car.x-62.5?4:2):0)
  function vertex([a,b,u,v]){
   // On the bridge asphalt sits 42 mm above surface(). Do not draw a
   // second pool on the road below. Never render a volume in the air.
   position.setXYZ(used,a,surface(a,b)+(upper ? .057 : .019),b)
   const cutoff=1-T.MathUtils.smoothstep(v,fadeStart,end)
   lighting.setXYZW(used++,u,v,footprint,gain*cutoff)
  }
  // Clip all ground polygons to the actual 40 m terrain triangles, as
  // for the zebra crossings. The ramp also needs short axial sections.
  // Fade over the final 2.5 m when a queue or wall shortens the beam.
  const step=upper?2:22,fadeStart=end-Math.min(2.5,end*.65)
  for(let start=0;start<end;){
   const stop=Math.min(start+step,start<fadeStart?fadeStart:end)
   let pieces=[[location(-5.6,start),location(5.6,start),location(5.6,stop),location(-5.6,stop)]]
   for(let axis=0;axis<3;axis++)pieces=pieces.flatMap(p=>split(p,axis))
   for(const p of pieces)for(let i=2;i<p.length;i++){
    vertex(p[0]);vertex(p[i-1]);vertex(p[i])
   }
   start=stop
  }
 }
 function finish(){
  if(!used){hide();return}
  for(const a of [position,lighting]){
   a.clearUpdateRanges();a.addUpdateRange(0,used*a.itemSize);a.needsUpdate=true
  }
  mesh.geometry.setDrawRange(0,used)
  mesh.visible=true
 }
 return {begin,add,finish,hide}
}

// The model shares one emissive material between the bus ceiling,
// white reversing lamps and headlamps. Keep the first two independent.
export function busLenses(material,night){
 if(!night)return
 material.onBeforeCompile=shader=>{
  shader.uniforms.driveNight=night
  const vary='varying float busLight;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    busLight=position.z>5. ? 0. : position.y>2. ? .32 : 1.25;`)
  shader.fragmentShader=vary+'uniform float driveNight;\n'+shader.fragmentShader.replace(
   '#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    totalEmissiveRadiance*=mix(1.,busLight,driveNight);`)
 }
}
