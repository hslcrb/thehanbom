import * as T from 'three'

// +z points downstream. The horizontal axes coincide with the city axes.
export const hwahong={x:4222.7,z:-3054.62,angle:0}
export function hwahongFootprint([h,x,z]){
 return h>0&&Math.abs(x-hwahong.x)<12.8&&Math.abs(z-hwahong.z)<5.26
}

// Deck, two access stairs and stairs to the timber floor, in tools/hwahong.py.
const edge=12.67,end=edge+.31*24
const deck=4.38
const reach=(v,a,b)=>Math.max(0,Math.min(1,(v-a)/(b-a)))
export function hwahongLift(x,z){
 const a=Math.abs(x-hwahong.x),d=z-hwahong.z
 if(d< -3.9||d>5.24||a>end)return 0
 if(a>=edge)return d<2.22?0:deck*reach(a,end,edge)
 if(d>2.22)return deck
 return deck+1.28*reach(a,7.06,5.2)
}

// Distance along the channel and west/east wetted edges. Shared with Blender.
const channel=[
 [-60,-3.22,8.54],[-48,-3.96,9.1],[-33,-4.28,8.78],[-19,-4.63,9.42],
 [-11,-7.69,10.28],[-6,-11.94,12.03],[-4.48,-12.69,12.69],[5.24,-12.69,12.69],
 [6.41,-11.68,12.69],[7.56,-11.25,12.71],[14.04,-10.42,13.02],[14.97,-10.3,13.08],
 [17.76,-9.98,13.22],[18.92,-9.81,13.31],[24,-9.18,13.81],[34,-5.93,12.54],
 [44,-4.68,11.83],[60,-3.44,11.66]
]
const bounds=d=>{
 let j=1
 while(j<channel.length-1&&d>channel[j][0])j++
 const [a,l,r]=channel[j-1],[b,L,R]=channel[j],f=reach(d,a,b)
 return [l+(L-l)*f,r+(R-r)*f]
}

export function hwahongBlocked(x,z){
 const u=x-hwahong.x,d=z-hwahong.z,a=Math.abs(u)
 if(a>20.2||d< -66.2||d>60)return false
 if(d< -60)return u> -9.05&&u<14.37
 if(d>=-4.55&&d<=5.24){
  if(d>4.89)return true
  if(a>=edge)return d<2.55&&a<(d<2.22?16.18:end)
  if(d< -3.55)return true
  if(a>=7.23||d>=2.52)return false
  if(a<4.84)return d< -2.41||d>1.84
  return d<.38||d>1.66
 }
 const [west,east]=bounds(d)
 return d<0?u>west-5.75&&u<east+5.75:u>west-2.45&&u<east+1.16
}

export const hwahongViews=[
 ['화홍문 물보라','hwahong',[4219.26,-3018.11,5.76,-.099,-.046],null,34],
 ['화홍문 수원천','hwahong-side',[4213.84,-3028.35,6.06,-.388,-.095],null,44],
 ['화홍문 상류','hwahong-north',[4224.38,-3086.12,4.01,Math.PI-.051,.052],null,37],
 ['화홍문 누각','hwahong-bridge',[4211.36,-3051.1,6.11,-1.138,.167],null,65]
]

// Warm uplighting on the inside of each barrel, projected across stone, not
// onto empty arch openings. Keep the base map and the daytime light model.
export function hwahongLights(group,night){
 const seen=new Set()
 group.traverse(o=>{
  const m=o.material
  if(!o.isMesh||!m?.name.startsWith('hh_')||seen.has(m)||m.userData.hwa)return
  seen.add(m)
  m.userData.hwa=true
  const prev=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-hwahong'
  m.onBeforeCompile=function(shader,renderer){
   prev.call(this,shader,renderer)
   shader.uniforms.hwaNight=night
   const io='varying vec3 hwaPos;\nuniform float hwaNight;\n'
   shader.vertexShader=io+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    hwaPos=position;`)
   shader.fragmentShader=io+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    // Soft shadow inside each arch, strongest halfway through the span.
    vec3 hp=hwaPos;
    float mouth=1.-smoothstep(12.49,12.79,abs(hp.x));
    float entrance=1.-smoothstep(3.24,4.64,abs(hp.z-.38));
    float dark=entrance*mouth*(1.-smoothstep(3.66,4.36,hp.y));
    float damp=(1.-smoothstep(1.59,1.98,hp.y))*mouth*(1.-smoothstep(5.15,5.62,abs(hp.z)));
    diffuseColor.rgb*=mix(1.,.189,dark)*mix(1.,.55,damp);
    if(hwaNight>0.){
     vec3 p=hwaPos;
     float a=abs(p.x);
     float bay=cos(p.x*1.735687);
     float under=(1.-smoothstep(3.3,4.25,p.y))*(1.-smoothstep(5.2,6.35,abs(p.z)));
     float arch=(1.-smoothstep(12.47,12.95,a))*under;
     float flood=arch*(.109+.581*smoothstep(-.99,.24,bay)+.43*exp(-.238*pow(abs(abs(p.z)-3.82),2.)));
     float top=smoothstep(4.58,5.21,p.y)*(1.-smoothstep(8.35,10.86,p.y));
     vec3 warm=vec3(1.,.496,.147);
     vec3 wash=warm*flood*1.61+vec3(.79,.625,.352)*(.26+.36*top);
     float extent=(1.-smoothstep(6.5,12.,abs(p.z)))*(1.-smoothstep(12.7,15.4,a));
     float lantern=(1.-smoothstep(4.88,5.2,a))*smoothstep(6.078,6.14,p.y)*(1.-smoothstep(7.32,7.42,p.y))*smoothstep(2.,2.15,p.z);
     totalEmissiveRadiance+=hwaNight*(diffuseColor.rgb*wash*extent+vec3(.47,.278,.087)*lantern);
    }`)
  }
  m.needsUpdate=true
 })
}

// Crests, toes and water levels in metres. Keep a thin cover on the tread noses.
const drops=[[6.41,7.56,1.515,.923],[14.04,14.97,.878,.555],[17.76,18.92,.539,.135]]
function flow(d){
 let y=1.534,from=5.24,fall=0,foam=0
 for(const [a,b,top,toe] of drops){
  if(d<a){y+=(top-y)*reach(d,from,a);break}
  if(d<b){
   const t=reach(d,a,b)
   y=top+(toe-top)*t+.107*Math.sin(t*Math.PI)
   fall=Math.min(1,4*t,4*(1-t))
   foam=.81*t
   break
  }
  y=toe
  from=b
  foam=Math.exp(-1.37*(d-b))
 }
 if(d>18.92)y=.135-.016*reach(d,18.92,60)
 return [y+.05,fall,foam]
}

function surface(low){
 const g=new T.BufferGeometry(),position=[],detail=[],index=[]
 const n=low?56:116
 let row=0
 for(let k=1;k<channel.length;k++){
  const a=channel[k-1][0],b=channel[k][0],rough=a>5&&a<21
  const count=Math.ceil((b-a)/(rough?(low?.21:.136):(low?2:1)))
  for(let j=k===1?0:1;j<=count;j++,row++){
   const d=a+(b-a)*j/count,[l,r]=bounds(d),[h,fall,foam]=flow(d)
   for(let i=0;i<=n;i++){
    const x=l+(r-l)*i/n
    position.push(x,h,d)
    detail.push(fall,foam,Math.min(x-l,r-x))
    if(row&&i){
     const o=row*(n+1)+i
     index.push(o-n-2,o-1,o,o-n-2,o,o-n-1)
    }
   }
  }
 }
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('motion',new T.Float32BufferAttribute(detail,3))
 g.setIndex(index)
 return g
}

const waterVertex=/*glsl*/`
 attribute vec3 motion;
 varying vec3 vFlow,vLocal,vEye;
 uniform float secs;
 void main(){
  vFlow=motion;
  vec3 q=position;
  float current=q.z-secs*(.78+motion.x*.85);
  q.y+=sin(q.x*9.4+current*13.)*cos(current*5.-q.x*3.)*(.008+motion.y*.037);
  vEye=cameraPosition-(modelMatrix*vec4(q,1.)).xyz;
  vLocal=q;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
 }`

const waterFragment=/*glsl*/`
 varying vec3 vFlow,vLocal,vEye;
 uniform float secs,night;
 uniform sampler2D grain;
 void main(){
  float f=vFlow.x;
  vec2 p=vLocal.xz;
  vec2 drift=vec2(.046,-.51)*secs;
  vec3 a=texture2D(grain,(p+drift)*vec2(.019,.026)).rgb;
  vec3 b=texture2D(grain,(p+drift*2.13)*vec2(.064,.078)).rgb;
  vec3 streak=texture2D(grain,(p+drift*4.08)*vec2(.117,.022)).rgb;
  vec3 c=texture2D(grain,(p-drift*.52)*.042).rgb;
  float reach=1.-smoothstep(6.4,12.2,abs(p.x-.35));
  float stream=.31+.53*reach+.16*cos(1.736*p.x);
  float lip=clamp(1.06*vFlow.y+.24*f,0.,1.);
  float broken=texture2D(grain,p*vec2(.0081,.0013)).g;
  lip*=.43+.65*broken+.18*reach;
  float foam=smoothstep(.68,1.39,lip*stream+.37*a.g+.61*b.b+.32*streak.r-.23);
  float bubbles=smoothstep(.77,1.3,lip*.65+streak.b*.61+b.r*.38+a.g*.32-.14);
  foam=clamp(foam+bubbles*.26,0.,1.);
  vec3 eye=normalize(vEye);
  vec2 dv=(a.rb+c.gr-1.)*.119+(b.rg-.5)*.084;
  vec3 n=normalize(vec3(dv.x,1.,dv.y+f*(.34+.135*streak.g)));
  vec3 ray=reflect(-eye,n);
  float fresnel=.073+.75*pow(1.-max(dot(n,eye),0.),4.);
  vec3 sky=mix(vec3(.57,.723,.89),vec3(.049,.067,.151),night);
  float shadow=smoothstep(3.77,5.26,abs(p.y-.38));
  // Refracted cobbles are visible on the shallow apron between falls.
  float shallow=smoothstep(4.7,5.71,p.y)*(1.-smoothstep(17.76,19.45,p.y));
  vec2 cobbles=p*vec2(1.96,2.83)+dv*.39+.031*(b.rg-.5);
  cobbles.x+=.5*mod(floor(cobbles.y),2.);
  vec2 rim=abs(fract(cobbles)-.5);
  float joint=smoothstep(.39,.51,max(rim.x,rim.y));
  float stone=texture2D(grain,(floor(cobbles)+.5)/256.).g;
  float gravel=.52+.47*c.b+.27*b.g+shallow*(.93*stone-.57*joint);
  vec3 wet=mix(vec3(.084,.113,.071)*gravel,vec3(.009,.028,.027),night);
  vec3 reflection=sky;
  // Analytic silhouette in the disturbed reflection, no second scene render.
  float gate=p.y>0.?5.24:-4.48;
  float t=(gate-p.y)/(abs(ray.z)<.0001?.0001:ray.z);
  vec3 r=vLocal+ray*t;
  if(t>0.&&abs(r.x)<13.2&&abs(p.y-.38)>4.86){
   float h=r.y;
   float vault=length(vec2(mod(r.x+1.81,3.62)-1.81,max(h-2.29,0.)));
   float port=1.-smoothstep(1.05,1.33,vault);
   if(h<4.48)reflection=mix(vec3(.235,.198,.148)*(1.-.82*port),vec3(1.,.403,.089)*(.28+.87*port),night);
   else if(abs(r.x)<7.36&&h<10.81){
    reflection=mix(vec3(.059,.108,.081),vec3(.245,.156,.061),night);
    if(h>8.21)reflection*=.26;
   }
  }
  float sun=pow(max(0.,dot(ray,normalize(vec3(-.34,.77,.63)))),88.);
  vec3 color=mix(wet,reflection,fresnel*(1.-.54*shallow))+vec3(1.,.89,.59)*sun*(1.-night);
  color*=.115+.885*shadow;
  float pool=(1.-smoothstep(4.8,10.8,abs(p.y)))*(.57+.43*cos(1.736*p.x+dv.x*6.));
  color+=vec3(.85,.337,.111)*night*pool*(.47+streak.r);
  color*=.6+.4*smoothstep(0.,.42,vFlow.z);
  vec3 white=mix(vec3(.93,.981,1.),vec3(.38,.35,.316)+pool*vec3(.59,.25,.1),night);
  color=mix(color,white,foam*(.7+.29*b.g));
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`

// A small ballistic spray at each toe, generated once. The same clock drives
// advection and the droplet arcs, including when callers pause the simulation.
function droplets(uniforms,random,low){
 const position=[],launch=[]
 for(const [,d,,h] of drops){
  for(let i=0;i<(low?124:362);i++){
   const x=(random()-.5)*17.93
   position.push(x,h+.051,d-.143+random()*.28)
   launch.push(random(),.68+random()*1.52,(random()-.5)*1.27,.3+random()*1.17)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(position,3))
 g.setAttribute('launch',new T.Float32BufferAttribute(launch,4))
 const material=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform float secs;
   attribute vec4 launch;
   varying float alpha;
   void main(){
    float span=2.*launch.y/9.81;
    float t=mod(secs+launch.x*span,span);
    vec3 p=position+t*vec3(launch.z,launch.y-4.905*t,launch.w);
    vec4 view=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*view;
    gl_PointSize=clamp(46./max(.05,-view.z),1.,4.);
    alpha=.46*sin(3.141593*t/span);
   }`,
  fragmentShader:`
   uniform float night;
   varying float alpha;
   void main(){
    float a=alpha*(1.-smoothstep(.12,.5,length(gl_PointCoord-.5)));
    gl_FragColor=vec4(mix(vec3(.89,.93,.98),vec3(.74,.52,.39),night),a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 return new T.Points(g,material)
}

export function hwahongWater(scene,height,low){
 let seed=1795
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const bytes=Uint8Array.from({length:256*256*4},()=>random()*256)
 const map=new T.DataTexture(bytes,256,256)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 const uniforms={secs:{value:0},night:{value:0},grain:{value:map}}
 const mesh=new T.Mesh(surface(low),new T.ShaderMaterial({
  uniforms,vertexShader:waterVertex,fragmentShader:waterFragment,side:T.DoubleSide
 }))
 mesh.name='Hwahong · Suwoncheon'
 mesh.position.set(hwahong.x,height(hwahong.x,hwahong.z),hwahong.z)
 const spray=droplets(uniforms,random,low)
 mesh.add(spray)
 scene.add(mesh)
 return (p,elapsed,night=0)=>{
  const distance=Math.hypot(p.x-hwahong.x,p.z-hwahong.z)
  mesh.visible=distance<770
  spray.visible=distance<90
  if(!mesh.visible)return
  uniforms.secs.value=elapsed
  uniforms.night.value=night?.value??Number(night)
 }
}
