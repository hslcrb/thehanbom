// Midpoint of OSM 1154890597. Local u runs along the wall to the east,
// v points out through the north gate (+Y in Blender, -Z in the GLB).
export const jangan={x:3922.65,z:-3200.62,angle:.59}
const c=Math.cos(jangan.angle),s=Math.sin(jangan.angle)
function local(x,z){
 const dx=x-jangan.x,dz=z-jangan.z
 return [c*dx-s*dz,-s*dx-c*dz]
}

function view(u,v,h,toU,toV,toH){
 const a=u-toU,b=v-toV
 return [jangan.x+c*u-s*v,jangan.z-s*u-c*v,h,
  Math.atan2(c*a-s*b,-s*a-c*b),Math.atan2(toH-h,Math.hypot(a,b))]
}

export const janganViews=[
 ['장안문과 북옹성','janganmun',view(22,66,26,0,9.43,7.76),null,37],
 ['장안문 현판','jangan-court',view(-1.25,23.17,1.82,0,0,8.95),null,58],
 ['장안문 홍예와 쌍룡','jangan-arch',view(0,-5.62,1.73,-.68,6.51,5.27),null,63]
]

export function janganClear(x,z){
 const [u,v]=local(x,z)
 return (Math.abs(u)<27&&v>=-12&&v<=30.4)||(u>=-33&&u<=63&&v>-.8&&v<8.5)
}

export function janganFootprint([h,x,z]){
 if(h<=0)return false
 const [u,v]=local(x,z)
 return Math.abs(u)<14&&Math.abs(v)<6.2||Math.abs(u+1.25)<5.55&&Math.abs(v-26.6)<3
}

const ramp=(a,b,end)=>Math.max(0,Math.min(1,(a-b)/(end-b)))
const deck=6.22,platform=7.765

// Separate the paths stacked above one another. The third argument is the
// previous height of the walker's feet relative to the level of the street.
function surface(u,v,feet){
 const a=Math.abs(u),g=Math.abs(u+1.25),r=Math.hypot(u+1.75,v-6.95)
 if(a>=13.8&&a<25.2&&v>=-6.05&&v<-.71)
  return .1+(platform-.1)*ramp(a,25.2,13.8)
 if(feet>4){
  if(a<13.8&&Math.abs(v)<=6.1)return platform
  if(a>=13.8&&a<25.2&&v>=-.71&&v<6.2)return deck+(platform-deck)*ramp(a,15.91,13.8)
  if(u>=-32.91&&u<=62.65&&v>=1.44&&v<=8.31)return deck
  if(v>=6.2&&v<=29.55&&(r>=17.2&&r<=21.86||v>=23.65&&g<5.4))
   return deck+.66*ramp(g,6.88,5.4)
 }
 if(a<2.71&&v>=-22&&v<6.05||g<2.49&&v>=23.6&&v<=30.1)return .106
 if(v>=6.05&&r<17.24)return .08
 return 0
}

export function janganLift(x,z,feet=0){
 if(Math.abs(x-jangan.x)>70||Math.abs(z-jangan.z)>70)return 0
 const [u,v]=local(x,z)
 return surface(u,v,feet)
}

function upper(u,v){
 const a=Math.abs(u),g=Math.abs(u+1.25)
 if(a<13.8&&Math.abs(v)<6.1){
  if(Math.abs(v)>5.22)return true
  if(a>13.03)return Math.abs(v+2.585)>.329
  if(Math.abs(a-10.62)<.51&&Math.abs(v)<.5)return true
  return Math.abs(Math.abs(v)-4.185)<.545&&[2.432,6.53,10.62].some(x=>Math.abs(a-x)<.52)
 }
 if(a>=13.8&&a<25.2&&v<6.21){
  if(a<14&&Math.abs(v+2.585)>.329)return true
  return v< -5.55||a>16.47&&Math.abs(v+.71)<.26
 }
 if(a>=25.2){
  if(u<0)return v<3.49||v>6.45
  return u<54.5?v<1.82||v>6.23:v<4.43||v>7.4
 }
 if(v>=24.47&&v<=28.45&&g<5.41)
  return Math.abs(g-3.42)<.45&&(v<25.13||v>28.13)
 const r=Math.hypot(u+1.75,v-6.95)
 return r<17.98||r>20.92
}

export function janganBlocked(x,z,feet=0){
 if(Math.abs(x-jangan.x)>70||Math.abs(z-jangan.z)>70)return false
 const [u,v]=local(x,z)
 if(u< -32.91||u>62.65)return false // tie into adjacent wall sections
 const a=Math.abs(u),g=Math.abs(u+1.25)
 const h=surface(u,v,feet)
 if(feet>.2||h>.2){
  // Reject a shortcut through a retaining wall while allowing a sprint step.
  if(Math.abs(h-feet)>.81)return true
  if(h>.2)return upper(u,v)
 }
 if(v>=-6.23&&v<=6.23&&a<13.8)return a>1.92
 if(a>=13.8&&a<25.2&&v>=-6.2&&v<-.71)return v< -5.55
 if(a>=13.8&&a<25.2&&v>=-.71&&v<7.54)return true
 if(u<=-25.2&&v>2.83&&v<7.55)return true
 if(u>=25.2&&u<30.24&&v>1.24&&v<7.33)return true
 if(u>54.26&&v>3.81&&v<8.51)return true
 if(v>=23.45&&v<=29.78&&g<5.63)return g>1.96
 const r=Math.hypot(u+1.75,v-6.95)
 return v>=6.61&&r>16.99&&r<22.09
}

// Approximate the local floodlights in the existing PBR pass. The ground,
// flanking wall and roof tiles stay darker than the stone on the gate itself.
export function janganLights(group,night){
 group.traverse(o=>{
  const m=o.material
  if(!o.isMesh||!m||m.userData.jangan)return
  m.userData.jangan=true
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-jangan'
  m.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer)
   shader.uniforms.janganNight=night
   const vars='varying vec3 janganPos;\n'
   shader.vertexShader=vars+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\n janganPos=position;')
   shader.fragmentShader=vars+'uniform float janganNight;\n'+shader.fragmentShader
    .replace('#include <emissivemap_fragment>',`
     #include <emissivemap_fragment>
     if(janganNight>0.){
      vec3 p=janganPos;
      float x=abs(p.x),r=length(p.xz+vec2(1.75,6.95));
      float foot=1.-smoothstep(1.,8.,p.y);
      float row=abs(fract((p.x+.44)/3.18)-.5);
      float falloff=.14+.04*p.y;
      float lamps=exp(-row*row/(falloff*falloff));
      vec3 lightWash=vec3(1.,.89,.74)*(.56+foot*(.52+1.77*lamps));
      if(p.z< -6.55){
       float edge=clamp((r-16.)/5.,0.,1.);
       lightWash=vec3(.98,1.,.93)*(.74+foot*(.32+1.14*lamps)+.41*edge);
      }
      float entrance=min(max(x-2.78,abs(p.z)-6.2),max(abs(p.x+1.25)-2.54,abs(p.z+26.6)-3.1));
      if(p.y<5.96)lightWash=mix(lightWash,vec3(1.55,.66,.23),1.-smoothstep(.01,1.2,entrance));
      if(p.y>7.45){
       float lit=.74+.28*cos(p.x*1.52);
       lightWash=vec3(1.,.89,.7)*lit;
      }
      if(p.y<.14)lightWash*=.17;
      lightWash*=1.-.83*smoothstep(16.,31.,x);
      totalEmissiveRadiance+=diffuseColor.rgb*lightWash*janganNight;
     }
    `)
  }
 })
}
