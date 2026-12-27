// The two OSM bearings are baked into the mesh. Three.js +Z is south.
export const westGate={x:3518.63,z:-2839.55,angle:0}
const ca=Math.cos(.0286),sa=Math.sin(.0286)
const ct=Math.cos(.417),st=Math.sin(.417)
const ongseong=[
 [3514.39,-2846.92],[3511.53,-2847.08],[3507.54,-2846.71],[3505.03,-2845.41],
 [3502.83,-2843.46],[3501.65,-2840.8],[3501.41,-2838.41],[3501.65,-2836.52],
 [3502.51,-2834.78],[3503.97,-2833.05],[3505.03,-2832.9],[3504.88,-2830.26],
 [3503.45,-2830.29],[3501.14,-2832.32],[3499.34,-2835.23],[3498.66,-2838.04],
 [3498.82,-2840.93],[3500.18,-2844.32],[3502.9,-2847.25],[3506.83,-2849.26],
 [3511.65,-2849.7],[3514.53,-2849.54]
]
const north=[
 [3508.79,-2863.23],[3511.31,-2858.67],[3512.24,-2856.91],[3513.25,-2854.58],
 [3513.84,-2853.04],[3514.53,-2849.54],[3514.39,-2846.92],[3519.98,-2846.77],
 [3519.93,-2853.66],[3517.08,-2854.95],[3515.87,-2858.34],[3512.42,-2864.85]
]
const east=[[3522.94,-2868.98],[3512.42,-2864.85],[3513.99,-2861.02],[3524.44,-2865.15]]

// Include a small walking clearance and compensate for the rounded brick edges.
function nearPolygon(points,x,z,r=.25){
 let inside=false
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[j],[u,v]=points[i],dx=u-a,dz=v-b
  const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)))
  if((a+t*dx-x)**2+(b+t*dz-z)**2<r*r)return true
  if((b>z)!==(v>z)&&x<a+dx*(z-b)/dz)inside=!inside
 }
 return inside
}

export function westGateBlocked(x,z){
 if(x<3497||x>3526||z< -2872||z> -2824)return false
 const dx=x-westGate.x,dz=z-westGate.z
 const a=ca*dz-sa*dx,b=ca*dx+sa*dz
 if(Math.abs(b)<4.72&&Math.abs(a)<7.47){
  const halfGap=b>.79?1.35:b> -3?1.52:1.77
  return Math.abs(a)>halfGap
 }
 if(a>7.04&&a<14.31&&b>.96&&b<4.9)return true
 if(a< -7.04&&a> -14.53&&b>.91&&b<5.23)return true
 const tx=x-3507.9,tz=z+2866.635
 if(Math.abs(ct*tx-st*tz)<3.71&&Math.abs(st*tx+ct*tz)<3.71)return true
 return nearPolygon(ongseong,x,z,.43)||nearPolygon(north,x,z)||nearPolygon(east,x,z)
}

// Only remove the five generalised gate and tower polygons. The passage and
// stairs are also recorded as negative-height path records in suwon.json.
export function westGateFootprint([h,x,z]){
 if(!(h>0))return false
 const dx=x-westGate.x,dz=z-westGate.z,tx=x-3507.9,tz=z+2866.635
 return (Math.abs(ca*dz-sa*dx)<7.98&&Math.abs(ca*dx+sa*dz)<5.17)||
  (Math.abs(ct*tx-st*tz)<4.15&&Math.abs(st*tx+ct*tz)<4.15)
}

function view(label,id,x,z,h,tx,tz,ty,fov){
 const dx=tx-x,dz=tz-z
 return [label,id,[x,z,h,Math.atan2(-dx,-dz),Math.atan2(ty-h,Math.hypot(dx,dz))],null,fov]
}
export const westGateViews=[
 view('화서문과 옹성','hwaseomun',3482.63,-2818.55,9.35,3511.7,-2848.4,5.5,36),
 view('서북공심돈','gongshimdon',3488.5,-2880.5,3.1,3508.72,-2866.12,7.37,42),
 view('화서문 홍예','west-arch',3505.21,-2839.94,1.73,3515.76,-2839.63,4.96,57)
]

// Model the distribution of the uplights on the stone and brick
// into the existing shaders instead of allocating extra scene lights per lamp.
const illumination=/* glsl */`
 if(westNight>0.001){
  vec2 p=westPos.xz;
  float h=westPos.y;
  vec3 amber=vec3(1.,.565,.221);
  vec3 warm=vec3(1.,.838,.61);
  vec3 flood;
  vec2 delta=p+vec2(10.73,27.085);
  vec2 q=vec2(dot(delta,vec2(.914,-.405)),dot(delta,vec2(.405,.914)));
  if(max(abs(q.x),abs(q.y))<4.28){
   float strip=abs(q.x)>abs(q.y)?q.y:q.x;
   float pool=exp(-.26*strip*strip);
   flood=amber*(.65+.86*pool)*(1.-.45*smoothstep(3.5,10.,h));
   flood=mix(flood,warm*.9,smoothstep(10.6,12.3,h));
  }else if(p.x< -5.&&p.y> -11.){
   float u=length(p+vec2(9.,.2));
   float spread=.75+.25*cos(atan(p.y+.2,p.x+9.)*9.);
   flood=warm*mix(.63,1.21,spread)*smoothstep(4.,8.,u);
  }else if(p.y< -8.4||p.y>8.4){
   float bay=cos((p.x+p.y)*1.32);
   flood=amber*(.94+.39*bay)*(1.-.4*smoothstep(4.,8.,h));
  }else{
   float beam=exp(-.12*pow(abs(abs(p.y)-3.7),2.));
   flood=mix(warm,amber,.24)*(.64+.76*beam);
   flood*=1.-.53*smoothstep(6.7,10.6,h);
   if(abs(p.x)<3.52&&abs(p.y)<2.23&&h<4.6)flood=warm*.43;
  }
  totalEmissiveRadiance+=diffuseColor.rgb*westNight*flood;
 }
`
export function westGateLights(group,night){
 const used=new Set()
 group.traverse(o=>{
  if(!o.isMesh||used.has(o.material))return
  const m=o.material
  used.add(m)
  m.customProgramCacheKey=()=>'hwaseomun-wash-v1'
  m.onBeforeCompile=shader=>{
   shader.uniforms.westNight=night
   shader.vertexShader='varying vec3 westPos;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nwestPos=position;')
   shader.fragmentShader='varying vec3 westPos; uniform float westNight;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+illumination)
  }
  m.needsUpdate=true
 })
}
