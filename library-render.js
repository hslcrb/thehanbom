import {areas} from './presence-protocol.js'
import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {libraryAngle} from './library-path.js'

// 12.5 cm pitch in the central hall. Red stores nearby occlusion,
// green is visibility of the large diffuse roof lantern.
const lookup=/* glsl */`
 uniform sampler2D lightVolume;
 uniform float skylight;
 vec2 planeUV(vec2 cell,float y) {
  vec2 slot=vec2(mod(y,16.),floor(y/16.));
  return (slot+clamp(cell,vec2(.0021),vec2(.9979)))/vec2(16.,12.);
 }
 vec2 fieldAt(vec3 pos) {
  vec3 cell=(pos+vec3(15.,.25,18.))*8.;
  float y=clamp(cell.y-.5,0.,190.99);
  vec2 uv=cell.xz/vec2(240.,288.);
  vec2 a=texture2D(lightVolume,planeUV(uv,floor(y))).rg;
  vec2 b=texture2D(lightVolume,planeUV(uv,floor(y)+1.)).rg;
  float edge=max(abs(pos.x)-14.,abs(pos.z)-17.);
  return mix(mix(a,b,fract(y)),vec2(.29,.04),smoothstep(0.,1.,edge));
 }
`
const indirect=/* glsl */`
 #include <aomap_fragment>
 vec3 n=(vec4(normal,0.)*viewMatrix).xyz;
 vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 vec2 sampleLight=fieldAt(point+n*.131);
 float access=1.-.78*smoothstep(.22,.69,sampleLight.x);
 float sky=skylight*sqrt(max(0.,sampleLight.y));
 float underRoof=1.-smoothstep(3.,11.,abs(point.x));
 float stack=1.-smoothstep(0.,6.4,abs(7.4-abs(point.x)));
 vec3 lamps=vec3(.39,.337,.304)+vec3(.19,.117,.047)*stack;
 vec3 daylight=vec3(.58,.79,1.08)*sky*(.84+.42*n.y);
 float aisle=smoothstep(11.,18.,max(abs(point.x),abs(point.z)));
 vec3 light=lamps+daylight+vec3(.19,.24,.31)*underRoof*skylight;
 light*=1.-.44*aisle;
 reflectedLight.indirectDiffuse=light*diffuseColor.rgb*access*(.88+.12*n.y);
 reflectedLight.directDiffuse*=mix(.32,1.,access);
 reflectedLight.directSpecular*=access;
`
const gleam=/* glsl */`
 vec3 incident=normalize(-vViewPosition);
 vec3 ray=(vec4(reflect(incident,normal),0.)*viewMatrix).xyz;
 vec2 pane=point.xz+ray.xz*(22.68-point.y)/max(.01,ray.y);
 vec2 grate=abs(fract(pane/vec2(1.93,2.))-.5);
 float crossbar=1.-smoothstep(.41,.50,max(grate.x,grate.y));
 float roof=step(.01,ray.y)*(1.-smoothstep(11.,12.,max(abs(pane.x),abs(pane.y))));
 float fresnel=pow(clamp(1.-abs(dot(incident,normal)),0.,1.),3.);
 reflectedLight.indirectSpecular+=access*sky*roof*vec3(.65,.78,.90)*(.12+.88*crossbar)*(.21+.73*fresnel);
`
function glaze(){
 // A slightly blurred reflection over the wooden floor. Omit the extra draw
 // on small displays, where the wood grain is already below a screen pixel.
 const mirror=new Reflector(new T.PlaneGeometry(31.5,33.9),{
  textureWidth:448,textureHeight:320,multisample:0,clipBias:.001
 })
 const m=mirror.material
 m.transparent=true;m.depthWrite=false
 m.vertexShader='varying float opacityAtEye;\n'+m.vertexShader.replace('vUv = textureMatrix',`
   vec3 eye=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
   opacityAtEye=.055+.18*pow(1.-abs(normalize(eye).y),3.);
   vUv = textureMatrix`)
 m.fragmentShader='varying float opacityAtEye;\n'+m.fragmentShader.replace(
  'gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );',`
   vec2 uv=vUv.xy/vUv.w;
   vec3 c=base.rgb;
   for(int i=0;i<9;i++){
    float k=float(i),a=k*2.39996;
    c+=texture2D(tDiffuse,uv+vec2(.0022,.0065)*sqrt(k+1.)*vec2(cos(a),sin(a))).rgb;
   }
   gl_FragColor=vec4(c*.1,opacityAtEye);`)
 mirror.rotation.x=-Math.PI/2;mirror.position.set(0,.002,-.05)
 return mirror
}

export function libraryRenderer(group,field,low){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(63,1,.034,105)
 scene.background=new T.Color(0xeddac7)
 const sky={value:1},sun=new T.DirectionalLight(0xffedce)
 sun.target.position.set(0,6,0)
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(low?1024:2048)
 Object.assign(sun.shadow.camera,{left:-21,right:21,top:21,bottom:-21,near:.1,far:102})
 sun.shadow.bias=-.00019;sun.shadow.normalBias=.021
 const ambient=new T.HemisphereLight(0xcfe9ff,0xe9be8d,1)
 scene.add(group,sun,sun.target,ambient)
 if(!low)scene.add(glaze())
 field.flipY=false;field.minFilter=T.LinearFilter;field.generateMipmaps=false
 const materials=new Map()
 group.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  o.castShadow=!m.name.includes('Glass')&&m.name!=='AtriumSky'
  o.receiveShadow=true
  if(materials.has(m.name))return
  materials.set(m.name,m)
  if(m.map)m.map.anisotropy=low?2:8
  if(m.name.includes('Glass')){m.transparent=true;m.depthWrite=false}
  else m.shadowSide=T.DoubleSide
  if(m.name==='AtriumSky')return
  if(m.name==='AtriumBoulevard')m.emissiveIntensity=.31
  const gloss=/Marble|Brass|Steel|Glass|Screen|Stone/.test(m.name)
  m.customProgramCacheKey=()=>gloss?'gallery-gloss':'gallery'
  m.onBeforeCompile=shader=>{
   shader.uniforms.lightVolume={value:field}
   shader.uniforms.skylight=sky
   shader.fragmentShader=lookup+shader.fragmentShader.replace('#include <aomap_fragment>',indirect+(gloss?gleam:''))
  }
 })
 const ceiling=materials.get('AtriumSky')
 const noon=new T.Color(0xb7e6ff),night=new T.Color(0x161c37)
 const local=new T.Vector3(),axis=new T.Vector3(0,1,0)
 let last=-1
 return (renderer,cam,pos,eye,[minutes,solar],outdoorSun,visitors,sitting)=>{
  if(last!==solar){
   last=solar
   const day=T.MathUtils.smoothstep(solar.altitude,-7,18)
   sky.value=day
   ceiling.color.copy(night).lerp(noon,day)
   ceiling.emissive.copy(ceiling.color);ceiling.emissiveIntensity=.07+day*1.95
   scene.background.copy(ceiling.color)
   local.set(solar.x,solar.y,solar.z).applyAxisAngle(axis,-libraryAngle)
   sun.position.copy(sun.target.position).addScaledVector(local,48)
   sun.intensity=outdoorSun.intensity*.71
   sun.color.copy(outdoorSun.color)
   sun.shadow.needsUpdate=true
   sun.shadow.autoUpdate=false
  }
  camera.position.set(pos.x,eye,-pos.y)
  camera.rotation.set(cam.rotation.x,cam.rotation.y-libraryAngle,0,'YXZ')
  camera.aspect=cam.aspect;camera.fov=cam.fov;camera.updateProjectionMatrix()
  visitors?.frame(scene,camera,areas.library,true,sitting)
  renderer.render(scene,camera)
 }
}
