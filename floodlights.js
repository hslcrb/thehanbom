// Local GLB metres: x east, y above grade, z south. The profiles approximate
// diffuse bounce from the upward fixtures. The matching Cycles scenes use
// individual spot lights, which can be moved and relit independently.
const gate=/* glsl */`
 vec2 island=p.xz-vec2(0.,5.);
 float r=length(island);
 float a=atan(island.y,island.x+.0001);
 float fromLamp=abs(fract(a*3.8197186+.5)-.5);
 float spread=.14+.055*p.y;
 float beam=exp(-fromLamp*fromLamp/(spread*spread));
 float wallFade=1.-smoothstep(1.,9.,p.y);
 float flank=smoothstep(6.,16.,r);
 float reach=exp(-.075*abs(20.-r));
 float wash=(.45+1.24*beam)*wallFade+.24;
 vec3 tint=mix(vec3(1.,.72,.38),vec3(.82,1.,.96),flank);
 vec3 irradiance=tint*wash*(.65+reach*.64);
 if(p.y<.16){
  float pool=exp(-.12*pow(abs(r-26.),2.))*beam;
  irradiance=tint*(.09+.91*pool+.17*reach);
 }else if(p.y>7.2||p.z>23.&&p.y>6.4){
  float post=.5+.5*cos(p.x*1.415);
  irradiance=vec3(1.,.82,.58)*(.57+.61*post+.52*abs(modelNormal.y));
 }
 // Ochre spill just inside the two arched entrances.
 if(abs(p.x)<3.&&p.y<5.5)irradiance*=vec3(1.3,.75,.37);
`

const palace=/* glsl */`
 // Local coordinates of Bongsoo-dang and Sinpungnu from tools/palace.py.
 vec2 hall=p.xz-vec2(-54.,-7.7);
 vec2 outer=p.xz-vec2(66.,0.);
 vec2 along=vec2(-.059964,.998201);
 vec2 front=vec2(.998201,.059964);
 float u=dot(hall,along);
 float v=dot(hall,front);
 float x=dot(outer,along);
 float z=dot(outer,front);
 float nearHall=(1.-smoothstep(11.,14.,abs(u)))*(1.-smoothstep(6.,13.,abs(v)));
 float nearGate=(1.-smoothstep(7.,11.,abs(x)))*(1.-smoothstep(5.,12.,abs(z)));
 float row=abs(fract(u/3.4+.5)-.5)*3.4;
 float col=abs(fract(x/4.+.5)-.5)*4.;
 float w=.67+.25*p.y;
 float beam=exp(-row*row/(w*w));
 float cone=exp(-col*col/(w*w));
 float floorLight=.13+.23*exp(-.045*abs(v-6.5));
 float posts=.55+(1.+2.05*beam)/(1.+.055*p.y*p.y);
 float lanterns=nearGate*(.75+cone*1.3)+nearHall*posts;
 vec3 amber=vec3(1.,.585,.247);
 vec3 paper=mix(amber,vec3(1.,.92,.65),nearGate*smoothstep(3.5,5.1,p.y));
 vec3 irradiance=paper*(.34+lanterns+.21*abs(modelNormal.y));
 if(p.y<.19){
  float stone=nearHall*beam*exp(-.38*abs(v-6.9))+
   nearGate*cone*exp(-.33*abs(abs(z)-4.4));
  irradiance=amber*(.048+stone*1.9+floorLight*(nearGate+nearHall));
 }
`

function residence(wide){
 // The atlas is four bays wide by eight floors. UVs are the original GLB
 // coordinates: only areas inside the recessed panes emit.
 return `
  vec2 cell=vec2(vMapUv.x*4.,vMapUv.y*8.);
  vec2 pixel=fract(cell)*128.;
  vec2 aa=clamp(fwidth(cell)*128.,1.,45.);
  vec2 panel=max(vec2(0.),1.-aa/64.);
  float u=pixel.x,v=pixel.y;
  float edge=${wide?`min(min(v-24.,113.-v),min(u-12.,115.-u));
   edge=min(edge,min(abs(u-40.5),abs(u-86.5))-1.5);
   edge=min(edge,min(abs(v-46.5)-1.5,abs(v-80.)-1.)`:
    'min(min(v-38.,97.-v),min(min(u-37.,94.-u),abs(u-65.5)-1.5)'} );
  float rim=smoothstep(-.35*aa.x,.58*aa.x,edge);
  float key=dot(p.xz,modelNormal.xz);
  float seed=fract(dot(floor(cell),vec2(.317,.531))+floor(key*2.+.5)*.127);
  float lit=smoothstep(.62,.69,seed);
  vec3 tint=mix(vec3(1.,.67,.38),vec3(.77,.89,1.),fract(seed*48.));
  vec3 irradiance=lit*rim*panel.y*tint*(.67+.63*seed);
 `
}

function recipe(file,name){
 if(file==='changnyong'){
  if(['slate','tile'].includes(name))return 'vec3 irradiance=vec3(.12,.14,.19);'
  return `
   float row=abs(fract(p.x*.216+.5)-.5);
   float w=.074+.05*p.y;
   float glow=exp(-row*row/(w*w));
   float court=1.-smoothstep(3.9,5.8,p.y);
   vec3 irradiance=mix(vec3(1.,.85,.63),vec3(1.,.58,.28),court)
    *(.36+glow*.82+.39*abs(modelNormal.y));
   if(p.y<.15)irradiance*=.22;
   if(p.y>3.4&&abs(p.x)<1.65&&abs(p.z)<1.6)irradiance=vec3(.88,.78,.63);
  `
 }
 if(file==='paldal'){
  if(['slate','tile'].includes(name))return 'vec3 irradiance=vec3(.075,.085,.11);'
  return gate
 }
 if(file==='palace'){
  if(['tiles','slate'].includes(name))return 'vec3 irradiance=vec3(.052,.068,.091);'
  // Keep reflected light out of the deepest stone risers and roof bays.
  if(name==='stone'||name==='blocks')return palace+`
   irradiance*=mix(.14,.37,smoothstep(.2,.85,abs(modelNormal.y)));
  `
  if(name==='screen')return palace+`
   float edgeShade=1.-.51*smoothstep(3.1,4.75,p.y);
   irradiance*=.38*edgeShade;
  `
  if(name==='ivory')return palace+'irradiance*=.55;'
  return palace+'irradiance*=.78;'
 }
 if(file==='hwaseo'&&['Living rooms','Enclosed balconies','Blue stairwells'].includes(name))
  return residence(name==='Enclosed balconies')
 return null
}

export function monumentLights(group,file,night){
 const done=new Set()
 group.traverse(o=>{
  if(!o.isMesh||done.has(o.material))return
  const m=o.material
  done.add(m)
  const body=recipe(file,m.name)
  if(!body)return
  const key=m.customProgramCacheKey(),before=m.onBeforeCompile
  m.customProgramCacheKey=()=>key+'-'+file+body
  m.onBeforeCompile=function(s,r){
   before.call(this,s,r)
   s.uniforms.monumentNight=night
   const vars='varying vec3 monumentP,modelNormal;\n'
   s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    monumentP=position;modelNormal=normal;
   `)
   s.fragmentShader=vars+'uniform float monumentNight;\n'+s.fragmentShader
    .replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     if(monumentNight>0.){
      vec3 p=monumentP;
      ${body}
      totalEmissiveRadiance+=diffuseColor.rgb*irradiance*monumentNight;
     }
    `)
  }
 })
}
