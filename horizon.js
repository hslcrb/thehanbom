import * as T from 'three'

// Only use the sky above the source panorama's horizon. Suwon's own ridges
// and buildings should occlude a sky that meets the local atmospheric haze.
export function horizon(scene){
 const uniforms={
  haze:{value:scene.fog.color},skyMap:{value:null},spin:{value:0},exposure:{value:1}
 }
 const material=new T.ShaderMaterial({
  uniforms,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=p.xyww;
   }
  `,
  fragmentShader:`
   #include <common>
   varying vec3 ray;
   uniform vec3 haze;
   uniform sampler2D skyMap;
   uniform float spin,exposure;
   void main(){
    vec3 d=normalize(ray);
    vec2 uv=equirectUv(d);
    uv.x=fract(uv.x+spin);
    vec3 sky=texture2D(skyMap,uv).rgb*exposure;
    gl_FragColor=vec4(mix(haze,sky,smoothstep(.013,.175,d.y)),1.);
    #include <colorspace_fragment>
   }
  `
 })
 const dome=new T.Mesh(new T.BoxGeometry(2,2,2),material)
 dome.frustumCulled=false
 dome.renderOrder=1000
 scene.add(dome)
 return (sky,angle,exposure)=>{
  uniforms.skyMap.value=sky
  uniforms.spin.value=angle/(2*Math.PI)
  uniforms.exposure.value=exposure
  scene.environmentRotation.y=angle
 }
}
