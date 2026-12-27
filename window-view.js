// A view through the two 3F window bays. The off-axis camera has a fixed
// orientation. Its image edges coincide with the outer frame in school
// coordinates, even when the player moves obliquely along the building.
import * as T from 'three'
import {roomOrigin} from './classroom-layout.js'
import dimensions from './school-profile.json' with {type:'json'}

export const glassDepth=.1075,doorDepth=.8005
export const doorRect=new T.Vector4(-3.15,.80,6.30,2.94)
const rim=dimensions.bay-.28,lowSill=.89,highLintel=2.76
export const paneRect=new T.Vector4(roomOrigin[0]-rim,roomOrigin[2]+lowSill,2*rim,highLintel-lowSill)
export const besideWindow=slug=>['study-window','study-side','study-desks'].includes(slug)
// The indoor scene uses a single origin at the 3F floor centre, including
// the lower floors. Transform just the eye and the rectangle into this frame.
export function paneFrustum(camera,eye,rect=paneRect,plane=glassDepth){
 const depth=eye.z+roomOrigin[1]-plane
 if(depth<=.07)return false
 const near=depth+.002,scale=near/depth
 const left=rect.x-roomOrigin[0]-eye.x,bottom=rect.y-roomOrigin[2]-eye.y
 camera.position.copy(eye)
 camera.near=near;camera.far=near+13
 camera.projectionMatrix.makePerspective(
  left*scale,(left+rect.z)*scale,
  (bottom+rect.w)*scale,bottom*scale,near,camera.far)
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
 camera.updateMatrixWorld()
 return true
}

export function windowView(renderer,low){
 const uniforms={}
 function opening(key,rect,plane,limit,w,h){
  const image=uniforms[key+'View']={value:null}
  const gain=uniforms[key+'Gain']={value:0}
  uniforms[key+'Rect']={value:rect}
  const camera=new T.PerspectiveCamera(),last=new T.Vector3(Infinity,0,0)
  const center=new T.Vector3(rect.x+rect.z/2-roomOrigin[0],rect.y+rect.w/2-roomOrigin[2],plane-roomOrigin[1])
  const sphere=new T.Sphere(center.clone(),Math.hypot(rect.z,rect.w)*.5)
  let target,previous
  return function capturePane(room,origin,rotation,revision){
   const distance=eye.distanceTo(center)
   if(distance>=limit||!paneFrustum(camera,eye,rect,plane))return
   sphere.center.copy(center).applyQuaternion(rotation).add(origin)
   if(!frustum.intersectsSphere(sphere))return
   if(!target){
    target=new T.WebGLRenderTarget(w,h,{samples:low?0:2})
    target.texture.name=key+' glazing'
    image.value=target.texture
   }
   gain.value=1-T.MathUtils.smoothstep(distance,.66*limit,limit)
   // Rotation around a fixed eye only changes which part is visible.
   if(previous===revision&&eye.distanceToSquared(last)<1e-8)return
   const original=renderer.getRenderTarget()
   try{
    renderer.setRenderTarget(target)
    renderer.render(room,camera)
    last.copy(eye);previous=revision
   }finally{renderer.setRenderTarget(original)}
  }
 }
 const eye=new T.Vector3(),frustum=new T.Frustum(),clip=new T.Matrix4()
 const lesson=opening('lesson',paneRect,glassDepth,58,low?1024:1792,low?224:384)
 const entrance=opening('entry',doorRect,doorDepth,15,low?768:1280,low?360:600)
 const inverse=new T.Quaternion()
 function hide(){uniforms.lessonGain.value=uniforms.entryGain.value=0}
 function capture(viewer,room,origin,rotation,revision){
  hide()
  eye.copy(viewer.position).sub(origin).applyQuaternion(rotation)
  viewer.updateMatrixWorld()
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(viewer.projectionMatrix,viewer.matrixWorldInverse))
  inverse.copy(rotation).invert()
  lesson(room,origin,inverse,revision)
  entrance(room,origin,inverse,revision)
 }
 return {uniforms,hide,capture}
}

// The lower door panes and upper transoms have slightly different setbacks.
// Keep the opaque film, labels, handles and steel rails in front of the view.
export const throughEntry=/*glsl*/`
 #ifdef CLASSROOM_VIEW
 if(entryGain>0. && abs(panePosition.x)<3.15 && panePosition.z>.722 && panePosition.z<.803){
  vec2 uv=(panePosition.xy-entryRect.xy)/entryRect.zw;
  if(min(uv.x,uv.y)>0. && max(uv.x,uv.y)<1.){
   vec3 hall=texture2D(entryView,uv).rgb;
   totalEmissiveRadiance=mix(totalEmissiveRadiance,hall*vec3(.71,.88,.85),entryGain);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.029,.037),entryGain);
   metalnessFactor=mix(metalnessFactor,.22,entryGain);
   reflected=mix(reflected,.29+.28*sheen,entryGain);
  }
 }
 #endif
`

// Real indoor surfaces behind glass. Retain a little sky and the rubber
// seal. A window plane has no metallic diffuse reflection of its own.
export const throughGlass=/*glsl*/`
 #ifdef CLASSROOM_VIEW
 if(lessonGain>0.){
  vec2 uv=(metricPane.xy-lessonRect.xy)/lessonRect.zw;
  if(min(uv.x,uv.y)>=0. && max(uv.x,uv.y)<=1.){
   float through=lessonGain*smoothstep(.004,.022,edge);
   vec3 room=texture2D(lessonView,uv).rgb;
   totalEmissiveRadiance=mix(totalEmissiveRadiance,room*vec3(.73,.83,.81),through);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.009,.017,.021),through);
   metalnessFactor=mix(metalnessFactor,.24,through);
   reflected=mix(reflected,.50+.17*sheen,through);
  }
 }
 #endif
`
