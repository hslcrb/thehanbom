import * as T from 'three'
import court from './court-layout.json' with {type:'json'}

// Local metres in the Hanbom model. The grass box starts at .028 and
// is .050 thick. Both the goal bases and the simulated ball sit at .080.
const surface=.078
const braces=court.posts.filter((_,i)=>i%2===0)
const fenceEnd=court.posts.at(-1)

// Leave space for the full blade, including the lean at the tip.
function exposed(x,z){
 if(x<=-47.25||x>=32.15||z<=9.55||z>=55.36)return false
 // The north grass runs between the stands and the blue deck. Exclude
 // the drain, inspection lid, steps and both sets of seats.
 if(z<12){
  const limit=x< -9.2?10.88:x<9.2?11.83:10.08
  if(z<limit||(x-30.15)**2+(z-10.48)**2<.38**2)return false
 }
 if(Math.abs(x-court.x)<court.edge+.18&&z>court.top-.23&&z<court.bottom+.23)return false
 if(z>court.posts[0]-.17&&z<fenceEnd+.17){
  if(Math.abs(x-court.fenceX)<.17)return false
  if(Math.abs(x-court.fenceX-.5)<.11){
   for(const post of braces)if(Math.abs(z-post)<.11)return false
  }
 }
 if(z>48.7&&Math.abs(x)<6.53)return false // stage, seats and arch foundations
 if(z>54.65&&Math.abs(x-Math.round(x/12)*12)<1.34)return false
 if(x< -40.35&&z>40.6||x< -45.28&&z>37.72)return false // west annex
 const depth=Math.abs(x+14)-21,side=Math.abs(z-35)
 if(depth>-.13&&depth<1.34&&Math.abs(side-1.56)<.13)return false
 if(Math.abs(depth-1.25)<.08&&side<1.65)return false
 return true
}

// A metre-scale tile for the gaps between the 3D tufts. R carries the
// contrast of overlapping blades, GB the direction, A dry straw and grit.
function cuttings(low){
 const n=low?256:512,data=new Uint8ClampedArray(n*n*4)
 let seed=728
 const next=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 for(let i=0;i<data.length;i+=4){
  data[i]=68+next()*75
  data[i+1]=128
  data[i+2]=128
  data[i+3]=next()*190
 }
 const scale=n/256
 for(let i=0;i<8400;i++){
  const x=next()*n,y=next()*n,theta=next()*Math.PI*2
  const a=Math.cos(theta),b=Math.sin(theta),size=(2+next()*6)*scale
  const tint=next()*103,straw=next()<.053?242:next()*134
  for(let j=0;j<size;j++){
   const t=j/size
   for(let w=0;w<(1.4-t)*scale;w++){
    const u=Math.floor(x+a*j-b*w)&(n-1),v=Math.floor(y+b*j+a*w)&(n-1)
    const k=(v*n+u)*4
    data[k]=44+76*t+tint
    data[k+1]=128+a*115
    data[k+2]=128+b*115
    data[k+3]=straw
   }
  }
 }
 const texture=new T.DataTexture(new Uint8Array(data.buffer),n,n)
 texture.wrapS=texture.wrapT=T.RepeatWrapping
 texture.generateMipmaps=true
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.anisotropy=low?2:4
 texture.needsUpdate=true
 return texture
}

// Run after the grass tile from streets.js and the campus light atlas.
// Grass is also used on a small patch outside the field. Only shade the
// upward-facing, correctly elevated rectangle with its [0,1] UVs.
function detail(material,low,winter){
 const previous=material.onBeforeCompile,key=material.customProgramCacheKey()
 const fibres=cuttings(low)
 material.customProgramCacheKey=()=>key+'-school-cut'
 material.onBeforeCompile=function(shader,renderer){
  previous.call(this,shader,renderer)
  shader.uniforms.cutGrass={value:fibres}
  shader.uniforms.grassWinter=winter
  const varying='varying float isField;\n'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   isField=normal.y>.99&&abs(position.y-.078)<.0001?1.:0.;`)
  shader.fragmentShader=varying+'uniform sampler2D cutGrass; uniform float grassWinter;\n'+shader.fragmentShader
   .replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 cutTilt=vec2(0.);
    float cutAmount=isField*(1.-smoothstep(12.,68.,length(vViewPosition)));
    // Multiply the existing albedo, retaining the non-repeating turf
    // wear and the two road-system fibre samples. Colour stays at distance.
    // The summer texture warms worn areas by adding red and reducing
    // green. Balance those channels before tinting the dormant turf.
    vec3 tex=sampledDiffuseColor.rgb;
    vec3 dry=vec3(2.10,.92,3.17);
    vec3 dyeScale=vec3(1.);
    if(cutAmount>0.){
     vec2 metres=vMapUv*vec2(82.8,46.);
     vec4 cut=texture2D(cutGrass,metres/1.37);
     float soil=smoothstep(.015,.33,sampledDiffuseColor.r-sampledDiffuseColor.g);
     float straw=smoothstep(.58,.96,cut.a);
     float grain=.32+1.19*cut.r+.45*cut.a;
     float green=clamp((sampledDiffuseColor.g-.63)*1.5,0.,1.);
     vec3 dye=mix(vec3(.317,.42,.26),vec3(.57,.63,.37),green);
     dye=mix(dye,vec3(.93,.774,1.15),soil);
     dye+=straw*vec3(.22,.035,.115);
     // In February the field is straw yellow with irregular bare patches.
     // Grain uses the mipmapped blade tile rather than per-pixel noise.
     float sparse=max(soil,1.-smoothstep(.56,.78,sampledDiffuseColor.g));
     vec3 strawDye=mix(dry,vec3(1.40,.63,2.11),sparse);
     float rough=clamp((grain-.94)*1.58+.94,.33,1.72);
     strawDye+=straw*vec3(.83,.49,1.9);
     dyeScale=mix(dyeScale,dye*grain,cutAmount);
     dry=mix(dry,strawDye*rough,cutAmount);
     cutTilt=(cut.gb-.5)*cutAmount*(1.02-.71*soil);
    }
    dry*=dot(tex.rg,vec2(.5))/max(tex,vec3(.12));
    diffuseColor.rgb*=mix(dyeScale,dry,grassWinter*isField);`)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=normalize(normal+mat3(viewMatrix)*vec3(cutTilt.x,0.,cutTilt.y));`)
 }
 material.needsUpdate=true
}

// One three- or four-blade tuft is repeated without instance matrices.
// Horizontal coordinates and blade lengths are fractions of the tuft size.
function clump(low){
 const position=[],normal=[]
 for(const [a,b,h] of [[.72,.15,.86],[-.17,-.58,.93],[-.51,.61,.81],[.49,-.69,.62]].slice(0,low?3:4)){
  const k=(low?.176:.134)/Math.hypot(a,b)
  for(const s of [-1,1])position.push(a*.68-s*b*k,0,b*.68+s*a*k)
  position.push(a,h,b)
  for(let j=0;j<3;j++)normal.push(a*.78,1,b*.78)
 }
 const geo=new T.InstancedBufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(position,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
 return geo
}

function blades(ground,eye,wind,radius,winter){
 const map=ground?.map
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide,color:ground?.color??0x93b146})
 mat.customProgramCacheKey=()=>map?'cut-leaves-wear':'cut-leaves'
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{fieldEye:{value:eye},fieldWind:wind,grassWinter:winter,fieldRange:{value:radius},fieldMap:{value:map}})
  const varying='varying vec3 bladeTint;\n'
  shader.vertexShader=varying+`
   attribute vec4 tuft;
   uniform vec3 fieldEye;
   uniform float fieldWind,fieldRange,grassWinter;
   uniform sampler2D fieldMap;
  `+shader.vertexShader.replace('#include <beginnormal_vertex>',`
   #include <beginnormal_vertex>
   float size=abs(tuft.w);
   vec2 dir=vec2(cos(tuft.z),sin(tuft.z));
   mat2 turn=mat2(dir,vec2(-dir.y,dir.x));
   objectNormal.xz=turn*objectNormal.xz;`)
   .replace('#include <begin_vertex>',`
    vec2 uvField=(tuft.xy-vec2(-47.3,9.5))/vec2(82.8,46.);
    vec3 texel=${map?'texture2D(fieldMap,uvField).rgb':'vec3(1.)'};
    float wear=smoothstep(.01,.34,texel.r-texel.g);
    float range=length(tuft.xy-fieldEye.xz);
    float extent=tuft.w>0.?fieldRange:3.1;
    float fade=(1.-smoothstep(extent*.62,extent,range))*(1.-smoothstep(2.,fieldRange,abs(fieldEye.y)));
    float lengthScale=size*fade*(1.-wear);
    float bare=1.-smoothstep(.56,.78,texel.g);
    lengthScale*=1.-grassWinter*(.12+.73*bare);
    vec2 offset=turn*position.xz;
    offset.x+=.062*position.y*sin(dot(tuft.xy,vec2(1.79,.83))+fieldWind+dir.x);
    vec3 transformed=vec3(tuft.x,-.0015,tuft.y)+lengthScale*vec3(offset.x,position.y,offset.y);
    float bright=.36+position.y*1.64+dir.x*.19;
    vec3 living=vec3(.53+.14*dir.y,.753,.59);
    vec3 stubble=vec3(2.12+.36*dir.y,.94+.2*dir.y,2.74+dir.y);
    bladeTint=texel*bright*mix(living,stubble,grassWinter);`)
  shader.fragmentShader=varying+shader.fragmentShader
   .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=bladeTint;')
   // Lighting from above reaches both faces of the thin, translucent leaves.
   .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
 }
 return mat
}

export function sportsTurf(scene,school,height,low,winter={value:0}){
 let ground
 scene.traverse(o=>{
  if(o.isMesh&&o.material.name==='Grass'&&o.material.map)ground=o.material
 })
 if(ground)detail(ground,low,winter)
 const radius=low?4.15:5.2
 // A denser inner band near the feet, with a wider, sparser outer band.
 // Each cell is 50 cm across. Reserve the bounding squares once.
 const bands=[[3.1,low?26:72,-1],[radius,low?9:19,1]]
 const capacity=bands.reduce((n,[r,density])=>n+density*(2*Math.ceil(r*2)+1)**2,0)
 const root=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 root.setUsage(T.DynamicDrawUsage)
 const geo=clump(low),eye=new T.Vector3(),wind={value:0}
 geo.setAttribute('tuft',root)
 geo.instanceCount=0
 const mesh=new T.Mesh(geo,blades(ground,eye,wind,radius,winter))
 mesh.position.set(school.x,height(school.x,school.z)+surface,school.z)
 mesh.rotation.y=school.angle
 mesh.name='한봄고 운동장 잔디'
 mesh.visible=false
 mesh.receiveShadow=true
 mesh.frustumCulled=false
 scene.add(mesh)
 // Stable cell seeds mean that moving the window never moves a blade.
 // Reuse the same small instance buffer even after a long flight.
 let lastX,lastZ
 function populate(cx,cz){
  let count=0
  for(const [r,density,sign] of bands){
   const reach=Math.ceil(r*2)
   for(let i=-reach;i<=reach;i++)for(let j=-reach;j<=reach;j++){
    if(i*i+j*j>(r*2+Math.SQRT2)**2)continue
    const a=cx+i,b=cz+j
    let seed=(Math.imul(a,73856093)^Math.imul(b,19349663)^sign*42917)>>>0
    for(let k=0;k<density;k++){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     const x=(a+(seed&65535)/65536)*.5,z=(b+(seed>>>16)/65536)*.5
     seed=(Math.imul(seed,1664525)+1013904223)>>>0
     if((x-cx*.5-.25)**2+(z-cz*.5-.25)**2>(r+.354)**2||!exposed(x,z))continue
     const angle=(seed&65535)*Math.PI/32768,h=.019+(seed>>>16)*.00000045
     root.setXYZW(count++,x,z,angle,h*sign)
    }
   }
  }
  geo.instanceCount=count
  root.clearUpdateRanges()
  if(count)root.addUpdateRange(0,count*4)
  root.needsUpdate=true
 }
 const c=Math.cos(school.angle),s=Math.sin(school.angle)
 return (p,elapsed)=>{
  const x=p.x-school.x,z=p.z-school.z
  eye.set(x*c-z*s,p.y-mesh.position.y,z*c+x*s)
  mesh.visible=false
  if(Math.abs(eye.y)>=radius||eye.x< -47.3-radius||eye.x>32.2+radius||
    eye.z<9.5-radius||eye.z>55.5+radius)return
  const a=Math.floor(eye.x*2),b=Math.floor(eye.z*2)
  if(a!==lastX||b!==lastZ){
   populate(a,b)
   lastX=a;lastZ=b
  }
  wind.value=elapsed*1.82
  mesh.visible=geo.instanceCount>0
 }
}
