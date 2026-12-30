import {areas} from './presence-protocol.js'
import {addPassage} from './passage-render.js'
import * as T from 'three'
import {desks,roomOrigin} from './classroom-layout.js'

// Sample two adjacent slices of the baked visibility volume. Sampling a
// little outside the surface avoids darkening it with its own back side.
const volume=/* glsl */`
 vec2 classUV(vec2 cell, float layer) {
  vec2 tile=vec2(mod(layer,10.),floor(layer*.1));
  return (tile+clamp(cell,vec2(.0027),vec2(.9973)))/vec2(10.,8.);
 }
 float shelter(vec3 p) {
  vec3 q=(p+vec3(4.8,.10,3.84))/.04;
  float y=clamp(q.y-.5,0.,78.99);
  vec2 xz=q.xz/vec2(240.,192.);
  float a=texture2D(classField,classUV(xz,floor(y))).r;
  float b=texture2D(classField,classUV(xz,floor(y)+1.)).r;
  return mix(a,b,fract(y));
 }
`
const contact=/* glsl */`
 #include <aomap_fragment>
 vec3 n=(vec4(normal,0.)*viewMatrix).xyz;
 float protectedSide=shelter(classPosition+n*.043);
 float darkness=smoothstep(.275,.76,protectedSide);
 float access=mix(1.04,.26,darkness);
 // A long soft falloff from the two south windows, including on desktops.
 float reach=smoothstep(-3.5,3.95,classPosition.z);
 vec3 tint=mix(vec3(1.),vec3(.80,.89,1.),windowGain*(1.-reach));
 tint*=1.+windowGain*(.38*reach-.18);
 reflectedLight.indirectDiffuse*=access*tint;
 reflectedLight.directDiffuse*=mix(1.,access,.81);
 reflectedLight.directSpecular*=mix(1.,access,.5);
`
function indoorShade(material,field,gain){
 material.customProgramCacheKey=()=> 'class-field'
 material.onBeforeCompile=shader=>{
  shader.uniforms.classField={value:field}
  shader.uniforms.windowGain=gain
  const vary='varying vec3 classPosition;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 classPoint=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     classPoint=instanceMatrix*classPoint;
    #endif
    classPosition=(modelMatrix*classPoint).xyz;
  `)
  shader.fragmentShader=vary+'uniform sampler2D classField;\nuniform float windowGain;\n'+
   volume+shader.fragmentShader.replace('#include <aomap_fragment>',contact)
 }
}

// Only the dark TV glass needs a sharp reflection. Trace the nine rectangular
// diffusers on their common plane instead of drawing a second room every frame.
function tvGlass(material,power){
 material.customProgramCacheKey=()=> 'class-tv'
 material.onBeforeCompile=shader=>{
  shader.uniforms.stripsOn=power
  shader.fragmentShader='uniform float stripsOn;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 incoming=normalize(-vViewPosition);
   vec3 ray=(vec4(reflect(incoming,normal),0.)*viewMatrix).xyz;
   vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
   vec2 hit=point.xz+ray.xz*(2.91-point.y)/max(.002,ray.y);
   float x=min(min(abs(hit.x+2.48),abs(hit.x-.98)),abs(hit.x-3.25));
   float z=min(min(abs(hit.y-3.05),abs(hit.y-.46)),abs(hit.y+2.14));
   float lamp=(1.-smoothstep(.57,.96,x))*(1.-smoothstep(.04,.26,z))*step(.002,ray.y);
   float edge=pow(1.-abs(dot(incoming,normal)),3.);
   outgoingLight+=stripsOn*vec3(.9,.96,1.)*(.012*max(0.,ray.y+.45)+.024*edge+.15*lamp);
   #include <opaque_fragment>
  `)
 }
}

function cloth(material){
 material.customProgramCacheKey=()=> 'class-cloth'
 material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 n=(vec4(normal,0.)*viewMatrix).xyz;
   vec3 p=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
   float fold=clamp((p.z-3.58)*11.,0.,1.);
   float reveal=smoothstep(.24,.49,abs(p.x))*smoothstep(.24,.49,4.63-abs(p.x));
   float light=1.-smoothstep(0.,.07,abs(p.y-2.34));
   outgoingLight*=.56+.22*abs(n.z)+.17*fold+.12*reveal-.11*light;
   #include <opaque_fragment>
  `)
 }
}

// Static, softly layered contact shadows supplement the moving window shadows.
// Distances use the same local coordinates as the walkable plan.
function floorShading(mesh){
 const side=1024,canvas=document.createElement('canvas')
 canvas.width=canvas.height=side
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#fff';ctx.fillRect(0,0,side,side)
 ctx.translate(side/2,side/2);ctx.scale(side/10,side/10)
 function patch(x,z,w,d,density){
  ctx.save();ctx.translate(x,z);ctx.scale(w,d)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'rgba(0,0,0,'+density+')');g.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 for(const [x,z] of desks){
  patch(x+.16,z,.87,.59,.45)
  patch(x+.47,z,.4,.31,.33)
  for(const s of [-1,1]){
   patch(x,z+s*.261,.36,.085,.87)
   patch(x+.472,z+s*.195,.31,.078,.82)
  }
 }
 patch(-3.21,.35,1.04,1.65,.72)
 for(let z=-3.6;z<=3.65;z+=.24){
  patch(4.09,z,.49,.47,.41)
  patch(-4.57,z,.48,.42,.42)
 }
 for(let x=-4.6;x<4.6;x+=.27)for(const s of [-1,1])patch(x,s*3.74,.51,.42,.39)
 const geo=mesh.geometry,pos=geo.attributes.position,uv=[]
 for(let i=0;i<pos.count;i++)uv.push(.5+pos.getX(i)/10,.5-pos.getZ(i)/10)
 geo.setAttribute('uv1',new T.Float32BufferAttribute(uv,2))
 const ao=new T.CanvasTexture(canvas)
 ao.channel=1
 mesh.material.aoMap=ao
}

function instanceDesks(group){
 const prototype=group.getObjectByName('PupilDesk')
 prototype.updateMatrixWorld(true)
 prototype.traverse(o=>{
  if(!o.isMesh)return
  const repeated=new T.InstancedMesh(o.geometry,o.material,desks.length)
  desks.forEach(([x,z],i)=>{
   repeated.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,z).multiply(o.matrixWorld))
  })
  group.add(repeated)
 })
 prototype.removeFromParent()
}

function digitalClock(material){
 const face=document.createElement('canvas')
 face.width=384;face.height=96
 const ctx=face.getContext('2d')
 const texture=new T.CanvasTexture(face)
 texture.colorSpace=T.SRGBColorSpace;texture.flipY=false
 material.map=material.emissiveMap=texture
 material.color.set(0x888888);material.emissive.set(0xffffff);material.emissiveIntensity=.93
 const two=v=>String(v).padStart(2,'0')
 return minute=>{
  ctx.fillStyle='#0e1418';ctx.fillRect(0,0,384,96)
  ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.font='bold 86px monospace';ctx.fillStyle='#ff6a53'
  ctx.fillText(two(Math.floor(minute/60)%24)+':'+two(minute%60),192,51)
  texture.needsUpdate=true
 }
}

// The second pass uses an independently focused shadow map.
// The same eye and azimuth see the streamed city through the real openings.
export function roomRenderer(group,campus,renderer,low,field,passage,passageField){
 const gain={value:1},power={value:1},direction=new T.Vector3()
 field.flipY=false;field.minFilter=T.LinearFilter;field.generateMipmaps=false
 const inside=new T.Scene(),camera=new T.PerspectiveCamera(58,1,.024,passage?40:14)
 const hallDay=passage&&addPassage(inside,passage,passageField,low)
 const west=group.getObjectByName('ClassDoorWest'),east=group.getObjectByName('ClassDoorEast')
 const sun=new T.DirectionalLight(0xffedcc),sky=new T.HemisphereLight(0xe9f4ff,0xf0eade)
 const wash=new T.PointLight(0xfff5e6,0,5,1.5)
 wash.position.set(-3.54,2.19,0)
 const tubes=[-2.78,0,2.78].map(x=>{
  const light=new T.PointLight(0xfffcf5,0,6.4,1.4)
  light.position.set(x,3.48,.17)
  return light
 })
 const bounce=new T.DirectionalLight(0xdceeff)
 bounce.position.set(0,3,7)
 inside.add(group,sun,sun.target,sky,wash,bounce,...tubes)
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(low?1024:2048)
 Object.assign(sun.shadow.camera,{left:-6.2,right:6.2,top:6.2,bottom:-6.2,near:.25,far:34})
 sun.shadow.normalBias=.005;sun.shadow.bias=-.00012
 instanceDesks(group)
 const panels=[],mats={}
 group.traverse(o=>{
  if(o.name.startsWith('Curtain')&&o.parent===group)panels.push(o)
  if(!o.isMesh)return
  const m=o.material
  if(!mats[m.name]){
   if(m.name==='RoomFabric')cloth(m)
   else if(m.name==='BoardScreen')tvGlass(m,power)
   else indoorShade(m,field,gain)
  }
  mats[m.name]=m
  if(m.name==='RoomTerrazzo')floorShading(o)
  if(m.map)m.map.anisotropy=low?2:8
  o.castShadow=o.receiveShadow=true
  if(m.name==='RoomFabric')m.shadowSide=T.DoubleSide
 })
 const digital=digitalClock(mats.BoardClock)
 const hour=group.getObjectByName('RoomHour'),minuteHand=group.getObjectByName('RoomMinute')
 const angle=campus.rotation.y
 const rotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-angle)
 const [a,b,h]=roomOrigin
 const origin=new T.Vector3(a,h,b).applyAxisAngle(new T.Vector3(0,1,0),angle).add(campus.position)
 // During an indoor visit, hide the sealed exterior shell behind the opening.
 // Everything visible beyond the sill remains in the ordinary outdoor scene.
 const south=new T.Vector3(Math.sin(angle),0,Math.cos(angle))
 const centre=south.dot(campus.position)
 const trim=[new T.Plane(south,-centre-(passage?1.05:.44))]
 if(passage){
  // Include the exterior's deep central stair core. Retain the outer wings.
  const east=new T.Vector3(Math.cos(angle),0,-Math.sin(angle))
  const mid=east.dot(campus.position)
  trim.push(new T.Plane(south.clone().negate(),centre-20.15),
            new T.Plane(east,-mid-25),new T.Plane(east.clone().negate(),mid-25))
 }
 const campusSurfaces=new Set()
 campus.traverse(o=>{if(o.isMesh)campusSurfaces.add(o.material)})
 let lastMinute=-1,opening=.22
 function enable(value){
  renderer.localClippingEnabled=value
  for(const m of campusSurfaces){
   m.clippingPlanes=value?trim:null
   m.clipIntersection=value&&!!passage
  }
 }
 function update(dt,[minute,pos],outdoorSun,light,closed,doors=[0,0]){
  west.position.x=1.205*doors[0]
  east.position.x=-1.205*doors[1]
  if(minute!==lastMinute){
   digital(minute);lastMinute=minute
   hour.rotation.z=minute*Math.PI/360
   minuteHand.rotation.z=minute*Math.PI/30
  }
  opening=T.MathUtils.damp(opening,closed?.99:.22,5,dt)
  for(const p of panels)p.scale.x=opening
  const day=T.MathUtils.smoothstep(pos.altitude,-7,14)
  if(hallDay)hallDay.value=day
  const daylight=day*(1.1-opening*.65)
  direction.set(pos.x,pos.y,pos.z).applyQuaternion(rotation).multiplyScalar(16)
  sun.intensity=outdoorSun.intensity
  sun.color.copy(outdoorSun.color)
  gain.value=daylight;power.value=Number(light)
  sky.intensity=.084+daylight*.88+(light?1.28:0)
  bounce.intensity=daylight*.71
  wash.intensity=light?.58:0
  for(const t of tubes)t.intensity=light?2.44:0
  for(const name of ['RoomLight','BoardLight']){
   mats[name].emissiveIntensity=light?2.4:0
   mats[name].color.setScalar(light?1:.61)
  }
  mats.RoomFabric.emissive.set(0xddd770).multiplyScalar(day*.36)
 }
 function render(cam,visitors,sitting){
  camera.position.copy(cam.position).sub(origin).applyQuaternion(rotation)
  if(passage){
   // Move the small high-resolution shadow frustum with the visitor.
   const target=sun.target.position
   if(Math.abs(camera.position.x)<4.63&&Math.abs(camera.position.z)<3.85)target.set(0,1.4,0)
   else target.copy(camera.position).round()

  }
  sun.position.copy(direction).add(sun.target.position)
  camera.quaternion.copy(rotation).multiply(cam.quaternion)
  camera.fov=cam.fov;camera.aspect=cam.aspect;camera.updateProjectionMatrix()
  renderer.autoClear=false
  renderer.clearDepth()
  visitors?.frame(inside,camera,areas.school,true,sitting)
  renderer.render(inside,camera)
  renderer.autoClear=true
 }
 function exterior(layer,cam,minutes,lights){
  sun.target.position.set(0,1.4,0)
  sun.position.copy(direction).add(sun.target.position)
  layer.capture(cam,inside,origin,rotation,[minutes,lights,opening.toFixed(4),mats.BoardChalk.map.version].join('/'))
 }
 return {enable,update,render,exterior,origin,board:mats.BoardChalk}
}
