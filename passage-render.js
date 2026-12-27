import * as T from 'three'
import {roomOrigin} from './classroom-layout.js'

// Campus coordinates in WebGL metres. The 8 cm volume is packed as 10x16
// atlas tiles. Half-texel clamping isolates neighbouring height layers.
const probes=/* glsl */`
 uniform sampler2D hallField;
 uniform vec3 classOrigin;
 uniform float hallDay;
 vec2 hallUV(vec2 cell, float layer) {
  vec2 tile=vec2(mod(layer,10.),floor(layer*.1));
  return (tile+clamp(cell,vec2(.0014,.0032),vec2(.9986,.9968)))/vec2(10.,16.);
 }
 float exposureAt(vec3 p) {
  vec3 q=(p+vec3(5.12,-.32,11.6))/.08;
  float y=clamp(q.y-.5,0.,158.99);
  vec2 xz=q.xz/vec2(360.,160.);
  float a=texture2D(hallField,hallUV(xz,floor(y))).r;
  float b=texture2D(hallField,hallUV(xz,floor(y)+1.)).r;
  return 1.-.82*smoothstep(.245,.70,mix(a,b,fract(y)));
 }
`
const lighting=/* glsl */`
 #include <aomap_fragment>
 vec3 point=classOrigin+cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 vec3 n=(vec4(normal,0.)*viewMatrix).xyz;
 float access=exposureAt(point+n*.081);
 float north=smoothstep(5.,11.,-point.z);
 float entry=(1.-smoothstep(3.5,5.4,point.y))*smoothstep(-3.6,.9,point.z);
 float light=hallDay*(north+entry);
 vec3 tint=mix(vec3(.56,.54,.50),vec3(.93,.99,1.11),light);
 float falloff=.85+.15*n.y;
 // Keep the passage lights on when a visitor switches off the classroom.
 reflectedLight.indirectDiffuse=diffuseColor.rgb*access*tint*falloff;
 // Fade beyond the local shadow map to prevent sunlight through the roof.
 float focus=1.-smoothstep(3.7,5.5,length(vViewPosition));
 reflectedLight.directDiffuse*=mix(.24,1.,access)*focus;
 reflectedLight.directSpecular*=access*focus;
`
const gloss=/* glsl */`
 vec3 incoming=normalize(-vViewPosition);
 vec3 ray=(vec4(reflect(incoming,normal),0.)*viewMatrix).xyz;
 float foyer=1.-step(3.,point.y);
 vec2 hit=point.xz+ray.xz*(mix(11.99,3.894,foyer)-point.y)/max(.005,ray.y);
 vec2 d=abs(vec2(mod(hit.x-4.63,3.086667)-1.543333,hit.y+9.25));
 float fixture=(1.-smoothstep(.4,.91,d.x))*(1.-smoothstep(.04,.38,d.y));
 fixture*=step(4.63,hit.x)*step(hit.x,23.15);
 d=abs(vec2(abs(hit.x)-2.84,hit.y+.85));
 if(hit.x>0.)d=abs(vec2(hit.y+1.54,hit.x-2.62));
 float tube=(1.-smoothstep(.08,.29,d.x))*(1.-smoothstep(.22,.45,d.y));
 float edge=pow(1.-abs(dot(incoming,normal)),3.);
 float windows=smoothstep(10.35,11.4,-hit.y)*step(4.63,hit.x)*step(hit.x,23.15);
 float gleam=.45*mix(fixture,tube,foyer)+edge*(.035+.27*windows*hallDay);
 reflectedLight.indirectSpecular+=access*step(.005,ray.y)*vec3(.89,.96,1.)*gleam;
`
export function addPassage(inside,hall,field,low){
 const [x,z,y]=roomOrigin
 const origin=new T.Vector3(x,y,z)
 const day={value:1}
 field.flipY=false;field.minFilter=T.LinearFilter;field.generateMipmaps=false
 hall.position.copy(origin).negate()
 inside.add(hall)
 const seen=new Set()
 hall.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=o.receiveShadow=true
  const m=o.material
  if(seen.has(m))return
  seen.add(m)
  if(m.map)m.map.anisotropy=low?2:8
  m.shadowSide=T.DoubleSide
  const floor=m.name==='CorridorFloor'||m.name==='LobbyFloor'
  m.customProgramCacheKey=()=>floor?'hall-floor':'hall'
  m.onBeforeCompile=shader=>{
   shader.uniforms.hallField={value:field}
   shader.uniforms.classOrigin={value:origin}
   shader.uniforms.hallDay=day
   shader.fragmentShader=probes+shader.fragmentShader.replace('#include <aomap_fragment>',lighting+(floor?gloss:''))
  }
 })
 return day
}
