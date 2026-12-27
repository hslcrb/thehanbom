import * as T from 'three'

// tools/stadium.py bakes the pitch bearing into the exported vertices.
// Express the light pattern in pitch axes so it also follows a moved GLB.
const wash=/* glsl */`
 vec2 p=stadiumPos.xz;
 float h=stadiumPos.y;
 vec2 d=abs(p);
 vec3 cool=vec3(.73,.91,1.);
 vec3 amber=vec3(1.,.465,.072);
 vec3 blue=vec3(.043,.132,1.);
 vec3 base=diffuseColor.rgb;
 vec3 bounce=vec3(0.);
 if(stadiumPart==1.&&(h>32.||h<.05)){
  // The same white material also marks the grass. Only the banks of
  // floodlights and the separately transformed west lettering emit.
  bounce=h>32.?cool*3.4:vec3(1.,.89,.62);
 }else if(d.x<42.99&&d.y<62.99&&h<3.){
  // Broad overlapping pools from both sidelines, retaining the actual
  // cut-grass texture, alternate mowing stripes and white paint.
  float bank=cos(.341*p.y)*.048+.96;
  float edge=smoothstep(29.,43.,d.x)+smoothstep(49.,62.,d.y);
  float coverage=1.32+.17*bank+.13*smoothstep(0.,32.,d.x)-.44*edge;
  bounce=base*vec3(1.01,1.,.92)*max(.38,coverage);
 }else if(stadiumPart==2.){
  // The cool pitch light falls off towards the upper seating rows.
  bounce=base*mix(.87,.29,smoothstep(2.,35.,h));
 }else if(stadiumPart==3.){
  // Leave the two displays blank. Dark panels lower down are tunnels.
  if(h>36.)bounce=vec3(.034,.103,.16);
 }else if(stadiumPart==4.||h>36.3||(h>20.&&d.y>119.)){
  // Project blue light up at the soffits, brightest near the exterior
  // truss line. Use a darker reflected colour on top of the membrane.
  bool west=p.x<0.;
  float t=p.y/(west?161.:95.);
  float rim=(west?119.-45.*t*t:99.-20.*t*t)-d.x;
  float bay=t*(west?14.:8.);
  float between=.5-.5*cos(bay*6.283185);
  float pool=exp(-.0019*(rim-9.)*(rim-9.))*(.21+.79*between);
  vec3 colour=mix(blue,vec3(.3,.37,1.),pool*pool);
  if(stadiumPart==4.){
   float below=stadiumNormal.y*(gl_FrontFacing?1.:-1.)<0.?1.:.35;
   bounce=base*colour*(.048+.92*pool)*below;
  }else{
   float inner=smoothstep(19.,43.,rim);
   bounce=base*mix(colour*(.22+.67*pool),cool*.33,inner);
  }
 }else{
  // At depth 1.02 the facade follows a rounded rectangle with 16 bays
  // on each side and 12 behind each goal. Recover the bay coordinate
  // from the ratio of normalized axes, including over the rounded corners.
  vec2 r=d/vec2(92.,111.);
  float side=max(r.x,r.y);
  float across=min(r.x,r.y)/max(.01,side);
  float bay=across*(r.x>r.y?8.:6.);
  float offset=(fract(bay)-.5)*12.;
  float radius=side*pow(1.+pow(across,5.68),.17606);
  float outside=smoothstep(.765,.938,radius);
  float rhythm=.28+.72*exp(-.108*offset*offset);
  float foot=(radius-1.02)*96.;
  float spread=exp(-.048*foot*foot-.082*offset*offset);
  float door=abs(mod(d.y+.125,4.25)-2.125);
  float west=exp(-.055*(p.x+113.)*(p.x+113.)-.31*door*door)
            *(1.-smoothstep(35.,41.,d.y));
  float landing=exp(-.035*(p.x+102.)*(p.x+102.))*(1.-smoothstep(21.,29.,d.y));
  if(stadiumPart==5.){
   // Low concourse glazing and the heated-colour entrance galleries.
   float strip=smoothstep(7.9,11.,h);
   float top=.39+.61*smoothstep(.5,4.,h);
   bounce=mix(vec3(.19,.36,.35),amber,strip)*top*(.38+.73*rhythm);
   if(h>16.)bounce*=1.2;
  }else if(h<.15||stadiumPart==6.){
   bounce=base*(vec3(.043,.06,.092)+cool*(spread*.84+west*1.14)
                  +amber*landing*(.4+.48*rhythm));
  }else{
   float upper=smoothstep(12.,18.,h)*(1.-smoothstep(30.,36.,h));
   float band=exp(-.055*(h-23.)*(h-23.));
   float rib=abs(stadiumNormal.y);
   float pier=1.-smoothstep(.99,1.14,radius);
   vec3 reflected=cool*(.079+spread*.59*(1.-smoothstep(4.,10.,h)));
   reflected+=amber*upper*(.36+1.9*rhythm+.91*band)*pier*(.42+.58*rib);
   reflected+=blue*(1.-pier)*smoothstep(6.,35.,h)*.56;
   reflected+=cool*west*.65+amber*landing*(.26+.39*rhythm);
   bounce=base*mix(cool*(.22+.41*rib),reflected,outside);
  }
 }
 totalEmissiveRadiance+=stadiumNight*bounce;
`

const parts={Light:1,Cobalt:2,Cyan:2,Orange:2,Lime:2,Yellow:2,Red:2,Ice:2,
 Board:3,Canvas:4,Glass:5,Tile:6,Turf:7,Mown:8}
function install(material,night){
 const before=material.onBeforeCompile,key=material.customProgramCacheKey()
 // Part is a uniform so the two dozen GLB materials can share programs.
 material.customProgramCacheKey=()=>key+'-bigbird-night'
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer)
  shader.uniforms.stadiumNight=night
  shader.uniforms.stadiumPart={value:parts[this.name]??0}
  const vary='varying vec3 stadiumPos,stadiumNormal;\nuniform float stadiumNight,stadiumPart;\n'
  shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   stadiumPos=position;
   stadiumPos.xz=mat2(.993233165,.116137328,-.116137328,.993233165)*position.xz;
   stadiumNormal=normal;`).replace('#include <project_vertex>',`
   #include <project_vertex>
   // The pitch planes are only 1–2 cm apart. At the aerial camera the
   // track, grass, mowing stripes and chalk can quantize to one depth.
   if(stadiumNight>0.&&position.y<.2&&position.y>.1){
    float layer=stadiumPart==7. ? 1. : stadiumPart==8. ? 2. : stadiumPart==1. ? 3. : 0.;
    gl_Position.z-=gl_Position.w*layer*3.2e-7*smoothstep(0.,.15,stadiumNight);
   }`)
  shader.fragmentShader=vary+shader.fragmentShader
   .replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    if(stadiumNight>0.){${wash}}`)
 }
 material.needsUpdate=true
}

// The banks are the six actual luminaires in each alternate truss bay.
// Put the optical highlight just below the lens, not above the roof.
function lenses(night){
 const coords=[],style=[],c=Math.cos(.1164),s=Math.sin(.1164)
 function point(x,y,h,size,r,g,b){
  coords.push(c*x-s*y,h,-s*x-c*y)
  style.push(r,g,b,size)
 }
 for(const west of [true,false]){
  const n=west?28:16,v=.84
  for(let i=1;i<n;i+=2){
   const start=2*i/n-1
   if(west&&Math.abs(start)>=.5)continue
   for(let j=0;j<6;j++){
    const t=start+2*(.1725+.13*j)/n,k=Math.abs(t)
    const x=west?-(119-45*k*k)*(1-v)-(53-8*k*k)*v+v*Math.max(0,.42-k)*2:
     (99-20*k*k)*(1-v)+(46-6*k*k)*v
    const y=t*(west?161-15*v:95-31*v)
    const h=west?49.2+5.3*Math.sin(k*Math.PI)-24.7*k**3+1.6*Math.sin(v*Math.PI):
     43.8-5.3*k*k+1.2*Math.sin(v*Math.PI)-1.2*v
    point(x,y,h-4.17,7,.74,.9,1)
   }
  }
 }
 for(const side of [-1,1]){
  for(let j=0;j<12;j++)point(-10.45+1.9*j,107.43*side,47.04,3.7,.7,.85,1)
  for(let j=0;j<9;j++)point(-112.44,side*(j*4.25+2),4.87,2.1,.7,1,.95)
 }
 for(let wall=0;wall<4;wall++){
  const side=wall%2===0,n=side?16:12
  for(let i=0;i<n;i++){
   const t=(2*i+1)/n-1,norm=(1+Math.abs(t)**5.68)**(-1/5.68)
   const x=(wall===0||wall===3?1:-1)*(side?1:t)*norm*92.31
   const y=(wall===0||wall===1?1:-1)*(side?t:1)*norm*111.35
   point(x,y,5.44,2.6,.66,.89,1)
  }
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(coords,3))
 geometry.setAttribute('lens',new T.Float32BufferAttribute(style,4))
 const mat=new T.ShaderMaterial({
  uniforms:{stadiumNight:night},
  transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
  vertexShader:`
   attribute vec4 lens;
   varying vec4 vGlow;
   uniform float stadiumNight;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    float range=length(v.xyz);
    vGlow=vec4(lens.rgb,stadiumNight*(1.-smoothstep(250.,940.,range)));
    gl_PointSize=clamp(lens.w*projectionMatrix[1][1]*420./max(1.,-v.z),1.,94.);
    gl_Position=projectionMatrix*v;
    if(vGlow.a<=0.)gl_Position=vec4(2.,2.,2.,1.);
   }`,
  fragmentShader:`
   varying vec4 vGlow;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=dot(p,p);
    float core=exp(-95.*r);
    float halo=.17*exp(-7.*r)+.22*exp(-29.*r);
    gl_FragColor=vec4(vGlow.rgb,(core+halo)*vGlow.a);
   }`
 })
 const lights=new T.Points(geometry,mat)
 lights.name='Big Bird · lamps'
 return lights
}

export function stadiumLights(group,night){
 if(group.getObjectByName('Big Bird · lamps'))return
 const seen=new Set()
 group.traverse(o=>{
  if(!o.isMesh||seen.has(o.material))return
  seen.add(o.material)
  install(o.material,night)
 })
 group.add(lenses(night))
}
