import * as T from 'three'

// Only use the sky above the source panorama's horizon. Suwon's own ridges
// and buildings should occlude a sky that meets the local atmospheric haze.
export function horizon(scene){
 const uniforms={
  night:scene.userData.night??{value:0},blue:{value:0},dark:{value:0},direct:{value:1},
  lunar:{value:new T.Vector4(0,-1,0,.004)},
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
   uniform float spin,glow,blue,dark,direct;
   uniform vec4 lunar;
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
    // Keep the cloud layers visible in the blue hour. The last light
    // concentrates at the western horizon after the solar disk disappears.
    vec3 zenith=mix(vec3(.009,.036,.132),vec3(.0015,.003,.012),dark);
    vec3 twilight=mix(haze,zenith,smoothstep(-.04,.32,d.y));
    twilight+=sky*vec3(.054,.076,.126)*(1.-.80*dark);
    twilight+=vec3(.45,.115,.038)*exp(-separation*2.75-abs(d.y)*6.)*(1.-dark);
    sky=mix(sky,twilight,blue);
    vec3 air=mix(haze,sky,smoothstep(.013,.175,d.y));
    float angle=length(d-lunar.xyz);
    float aa=clamp(.55*fwidth(angle),.0001,.0035);
    if(lunar.y>-.005){
     float disc=1.-smoothstep(lunar.w-aa,lunar.w+aa,angle);
     float bloom=.22*exp(-angle*84.)+.035*exp(-angle*15.);
     vec3 pearl=mix(vec3(1.,.47,.23),vec3(1.,.93,.73),smoothstep(.0,.115,lunar.y));
     air+=pearl*(disc+bloom)*smoothstep(-.003,.009,d.y);
    }
    air+=light*direct*(.52*exp(-separation*16.)+1.3*(1.-smoothstep(.0038,.0057,separation)));
    gl_FragColor=vec4(air,1.);
    #include <colorspace_fragment>
   }
  `
 })
 const dome=new T.Mesh(new T.BoxGeometry(2,2,2),material)
 dome.frustumCulled=false
 dome.renderOrder=1000
 scene.add(dome)
 return (sky,dusk,angle,direction,glow,phase,moon)=>{
  if(phase)for(const key of ['blue','dark','direct'])uniforms[key].value=phase[key]
  if(moon)uniforms.lunar.value.set(moon.x,moon.y,moon.z,moon.radius)
  sky.wrapS=dusk.wrapS=T.RepeatWrapping
  uniforms.skyMap.value=sky
  uniforms.spin.value=angle/(2*Math.PI)
  uniforms.duskMap.value=dusk
  uniforms.solar.value.copy(direction).normalize()
  uniforms.glow.value=glow
  scene.environmentRotation.y=angle+(glow>.53?.054*2*Math.PI:0)
 }
}
