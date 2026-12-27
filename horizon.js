import * as T from 'three'

// Only use the sky above the source panorama's horizon. Suwon's own ridges
// and buildings should occlude a sky that meets the local atmospheric haze.
export function horizon(scene){
 const uniforms={
  haze:{value:scene.fog.color},skyMap:{value:null},spin:{value:0},duskMap:{value:null},glow:{value:0},solar:{value:new T.Vector3()}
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
   uniform sampler2D skyMap,duskMap;
   uniform vec3 solar;
   uniform float spin,glow;
   void main(){
    vec3 d=normalize(ray);
    vec2 uv=equirectUv(d);
    // Only longitude wraps. A discontinuous derivative at the meridian
    // otherwise selects the coarsest mip and draws a stripe across the sky.
    vec2 dx=dFdx(uv),dy=dFdy(uv);
    dx.x-=floor(dx.x+.5);
    dy.x-=floor(dy.x+.5);
    uv.x+=spin;
    vec3 sky=textureGrad(skyMap,uv,dx,dy).rgb;
    if(glow>0.0){
     vec2 sunsetUv=vec2(uv.x+.054,uv.y);
     sky=mix(sky,textureGrad(duskMap,sunsetUv,dx,dy).rgb*.91,glow);
    }
    float separation=length(d-solar);
    vec3 light=mix(vec3(1.,.965,.89),vec3(1.,.68,.33),glow);
    vec3 air=mix(haze,sky,smoothstep(.013,.175,d.y));
    air+=light*(.52*exp(-separation*16.)+1.3*(1.-smoothstep(.0038,.0057,separation)));
    gl_FragColor=vec4(air,1.);
    #include <colorspace_fragment>
   }
  `
 })
 const dome=new T.Mesh(new T.BoxGeometry(2,2,2),material)
 dome.frustumCulled=false
 dome.renderOrder=1000
 scene.add(dome)
 return (sky,dusk,angle,direction,glow)=>{
  sky.wrapS=dusk.wrapS=T.RepeatWrapping
  uniforms.skyMap.value=sky
  uniforms.spin.value=angle/(2*Math.PI)
  uniforms.duskMap.value=dusk
  uniforms.solar.value.copy(direction).normalize()
  uniforms.glow.value=glow
  scene.environmentRotation.y=angle+(glow>.53?.054*2*Math.PI:0)
 }
}
