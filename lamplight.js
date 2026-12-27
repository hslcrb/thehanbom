import * as T from 'three'
import locations from './crossings.json' with {type:'json'}
import {school} from './places.js'

// Coordinates of the two luminaires on each photographed pole, in metres
// along the pavement. Match the hanging globe and arm in tools/frontage.py.
export function schoolBulbs(){
 const c=Math.cos(school.angle),s=Math.sin(school.angle)
 const result=[]
 function add(a,b,h){
  result.push([school.x+c*a+s*b,school.z-s*a+c*b,h])
 }
 for(const [a,side] of [[-20,-1],[-10,1],[47.5,-1],[83.25,1]]){
  const b=73.02-(a+5.71)*(a< -5.71?.0528:.04466)+5.98*side
  add(a-.834,b,3.837)
  add(a,b-2.31*side,9.014)
 }
 add(70.68,65.27,9.72)
 return result
}

export function mappedBulbs(){
 return locations.lights.map(([x,z,angle])=>
  [x+Math.cos(angle*.001)*2.22,z-Math.sin(angle*.001)*2.22,7.96])
}

// Each point is a light at the luminaire, depth-tested against the scene.
// Move its centre just clear of the lens so a solid shade still occludes it.
function lights(scene,night,bulbs){
 const xyz=[],tone=[]
 for(const [x,z,h,y] of bulbs){
  xyz.push(x,y,z)
  tone.push(h<5?1:0)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 g.setAttribute('globe',new T.Float32BufferAttribute(tone,1))
 const m=new T.ShaderMaterial({
  blending:T.AdditiveBlending,depthWrite:false,transparent:true,
  uniforms:{intensity:night},
  vertexShader:`
   attribute float globe;
   varying float lamp,fade;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    float d=max(1.,length(v.xyz));
    lamp=globe;
    fade=(1.-smoothstep(270.,2720.,d))*(1.-.69*smoothstep(72.,380.,d));
    v.xyz-=normalize(v.xyz)*mix(.075,.232,globe);
    gl_Position=projectionMatrix*v;
    gl_PointSize=clamp((globe>.5?1830.:2380.)*projectionMatrix[1][1]/d,2.4,170.);
   }
  `,
  fragmentShader:`
   uniform float intensity;
   varying float lamp,fade;
   void main(){
    float r=2.*length(gl_PointCoord-.5);
    float aureole=(.23*exp(-4.6*r)+.48*exp(-17.*r))*(1.-smoothstep(.52,1.,r));
    float lens=1.-smoothstep(.036,.085+.042*lamp,r);
    vec3 color=mix(vec3(1.,.852,.63),vec3(1.,.68,.31),lamp);
    gl_FragColor=vec4(color,intensity*fade*(aureole+lens));
    #include <colorspace_fragment>
   }
  `
 })
 const dots=new T.Points(g,m)
 dots.name='Streetlight lenses'
 dots.visible=false
 scene.add(dots)
 return dots
}

const width=512
// Project downward illuminance onto the *actual* pavement/terrain, not a
// billboard. R = carriageway, G = footway, B = elevated viaduct surface.
// Snapping to 1 m centres keeps pools fixed as the viewer crosses tiles.
export function stamp(data,x,z,h,bridge=false){
 const globe=h<5
 const r=globe?8:19
 const channel=bridge?2:globe?1:0
 for(let j=Math.max(0,Math.floor(z-r));j<=Math.min(width-1,z+r);j++){
  for(let i=Math.max(0,Math.floor(x-r));i<=Math.min(width-1,x+r);i++){
   const d2=(i+.5-x)**2+(j+.5-z)**2
   if(d2>=r*r)continue
   const k=(j*width+i)*4+channel
   // Cosine falloff on a horizontal receiver with a soft outer cutoff.
   const gain=(1-d2/(r*r))**2/(1+d2/(h*h))**1.5
   data[k]=Math.min(255,data[k]+Math.round(214*gain))
  }
 }
}

export function lamplight(scene,height,viaduct){
 const night=scene.userData.night
 const base=height(school.x,school.z)
 const bulbs=mappedBulbs().map(([x,z,h])=>[x,z,h,height(x,z)+h])
 for(const [x,z,h] of schoolBulbs())bulbs.push([x,z,h,base+h])
 for(const {x,y,z} of viaduct.userData.bulbs)bulbs.push([x,z,9.07,y,true])
 const dots=lights(scene,night,bulbs)
 const data=new Uint8Array(width*width*4)
 const atlas=new T.DataTexture(data,width,width)
 atlas.minFilter=atlas.magFilter=T.LinearFilter
 atlas.needsUpdate=true
 const centre=new T.Vector2(-1e6,-1e6)
 function shader(s,mode='ground'){
  s.uniforms.lampGrid={value:atlas}
  s.uniforms.lampCentre={value:centre}
  s.uniforms.lampLevel=night
  const varying='varying vec3 lampP; varying float incidence;\n'
  s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   lampP=(modelMatrix*vec4(position,1.)).xyz;
   incidence=.19+.81*max(normal.y,0.);
  `)
  s.fragmentShader=varying+`
   uniform sampler2D lampGrid;
   uniform vec2 lampCentre;
   uniform float lampLevel;
  `+s.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   if(lampLevel>0.){
    vec2 offsetXZ=lampP.xz-lampCentre;
    vec3 energy=texture2D(lampGrid,.5+offsetXZ/512.).rgb;
    float mask=1.-smoothstep(210.,254.,max(abs(offsetXZ.x),abs(offsetXZ.y)));
    ${mode==='building'?`float lift=lampP.y-float(${base.toFixed(4)});
     mask*=incidence;
     energy.r*=1.-smoothstep(4.,9.,lift);
     energy.g*=1.-smoothstep(2.,4.6,lift);`:''}
    vec3 castLight=${mode==='bridge'?'energy.b':'energy.r'}*vec3(1.,.828,.62);
    ${mode==='bridge'?'':'castLight+=energy.g*vec3(1.,.61,.27);'}
    totalEmissiveRadiance+=diffuseColor.rgb*castLight*(1.52*lampLevel*mask);
   }
  `)
 }
 function apply(mat,mode='building'){
  const old=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.onBeforeCompile=function(s,r){old.call(this,s,r);shader(s,mode)}
  mat.customProgramCacheKey=()=>key+'-lamp-'+mode
 }
 apply(viaduct.getObjectByName('권선로 아스팔트').material,'bridge')
 function update(p){
  dots.visible=night.value>0
  if(!dots.visible||Math.hypot(centre.x-p.x,centre.y-p.z)<46)return
  centre.set(Math.round(p.x),Math.round(p.z))
  data.fill(0)
  for(const [x,z,h,,bridge] of bulbs){
   if(Math.abs(x-centre.x)>276||Math.abs(z-centre.y)>276)continue
   stamp(data,x-centre.x+256,z-centre.y+256,h,bridge)
  }
  atlas.needsUpdate=true
 }
 return {update,apply,shader}
}
