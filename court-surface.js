import layout from './court-layout.json' with {type:'json'}
// Interlocking polymer court modules. Keep the Blender atlas on vertical faces
// and once the seams become subpixel. All top surfaces share one metric grid
// in school coordinates, including the cross-court practice area at the north.
const panels=new Set(['SportBlue','SportKey','SportEdge','SportRust'])
const installed=new WeakSet()

const varyings=/* glsl */`
 varying vec3 courtPoint;
 #ifdef COURT_RELIEF
  varying vec3 courtEast;
 #endif
`

const noise=/* glsl */`
 float courtRand(vec2 p){
  vec3 v=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
 }
 float courtNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(courtRand(i),courtRand(i+vec2(1.,0.)),f.x),
             mix(courtRand(i+vec2(0.,1.)),courtRand(i+1.),f.x),f.y);
 }
`

const finish=/* glsl */`
 vec3 courtBase=diffuseColor.rgb;
 #include <map_fragment>
 vec2 courtTilt=vec2(0.);
 float courtPolish=0.;
 vec2 pCourt=courtPoint.xy;
 // First derivatives before either branch and before fract(). The long axis of
 // a grazing pixel governs the fine slot pattern to prevent distant shimmer.
 vec2 spanCourt=fwidth(pCourt);
 float footprintCourt=max(spanCourt.x,spanCourt.y);
 float nearCourt=1.-smoothstep(.062,.164,footprintCourt);
 if(courtPoint.z>.98&&nearCourt>0.){
  vec2 deck=pCourt-vec2(${layout.x-layout.edge},${layout.top});
  vec2 modules=deck/.31;
  vec2 id=floor(modules);
  float tint=courtRand(id);
  vec2 within=fract(modules);
  vec2 edge=min(within,1.-within)*.31;
  float seam=min(edge.x,edge.y);
  float aa=max(.00024,.52*footprintCourt);
  // Dark narrow join with a chalked shoulder picking up the sky.
  float groove=1.-smoothstep(.001-aa,.002+aa,seam);
  float ridge=1.-smoothstep(.002,.005+aa,abs(seam-.007));
  float joint=(.202*ridge-.39*groove)*(1.-smoothstep(.014,.115,footprintCourt));
  // Filter the bright module edges independently so a distant row can
  // disappear even while the perpendicular joint is still resolvable.
  vec2 margin=max(.0003*vec2(1.),.5*spanCourt);
  vec2 trim=(1.-smoothstep(.005-margin,.011+margin,edge))*
    (1.-smoothstep(vec2(.026),vec2(.139),spanCourt));
  trim*=min(vec2(1.),.012/margin);
  float jointLight=max(trim.x,trim.y);
  float heel=length(vec2(pCourt.x-${layout.x},abs(pCourt.y-${layout.z})-${layout.rimOffset-.72}));
  float practice=length(pCourt-vec2(${layout.practiceX},${layout.practiceZ}));
  float lane=1.-smoothstep(.62,3.8,min(heel,practice));
  float weather=courtNoise(pCourt*.83);
  float perimeter=min(min(deck.x,${(layout.edge*2).toFixed(2)}-deck.x),min(deck.y,${(layout.bottom-layout.top).toFixed(2)}-deck.y));
  float grit=(1.-smoothstep(.0,.61,perimeter))*(.33+.67*weather);
  float wear=lane*(.35+.65*weather);
  float pits=0.;
  float rubber=0.;
  float fine=1.-smoothstep(.004,.014,footprintCourt);
  if(fine>0.){
   // Rounded alternating slots and the worn lip around each perforation.
   vec2 cell=within*12.;
   vec2 delta=fract(cell)-.5;
   bool across=mod(floor(cell.x)+floor(cell.y),2.)>.5;
   vec2 slot=across?delta.yx:delta;
   vec2 q=vec2(slot.x,sign(slot.y)*max(abs(slot.y)-.133,0.));
   float d=length(q);
   float fw=min(.31,aa*(12./.31));
   float hole=1.-smoothstep(.124-fw,.143+fw,d);
   float lip=1.-smoothstep(.019,.085+fw,abs(d-.193));
   pits=fine*(.162*lip-.69*hole+.048);
   #ifdef COURT_RELIEF
    courtTilt=(across?q.yx:q)*(.87*lip*fine);
    float grain=courtRand(floor(pCourt*208.))-.5;
    pits+=grain*.094*(1.-smoothstep(.001,.005,footprintCourt));
   #endif
  }
  // Scuffed contact zones and sparse tread arcs. Fixed in metres through
  // camera movement, with varying orientation and length, no moving decals.
  float marks=1.-smoothstep(.013,.047,footprintCourt);
  if(marks>0.){
   vec2 block=pCourt/.67;
   float key=courtRand(floor(block));
   vec2 r=fract(block)-.5-.27*(vec2(courtRand(floor(block)+.37),key)-.5);
   float a=key*21.;
   vec2 axis=vec2(cos(a),sin(a));
   vec2 sole=vec2(dot(axis,r),dot(vec2(-axis.y,axis.x),r));
   float line=abs(sole.y-1.26*sole.x*sole.x+.057);
   float sweep=(1.-smoothstep(.009,.024+aa/.67,line))*(1.-smoothstep(.065,.19,abs(sole.x)));
   float trace=abs(sole.y+.91*sole.x*sole.x-.03);
   float drag=(1.-smoothstep(.003,.018+aa/.67,trace))*(1.-smoothstep(.02,.138,abs(sole.x)));
   rubber=marks*(sweep+.33*drag)*smoothstep(.51,.83,key)*(.071+.22*wear);
  }
  vec3 tile=courtBase*max(.064,.83+.139*(tint-.5)+joint+pits-rubber+.082*(weather-.5));
  tile=mix(tile,vec3(.595,.642,.711),.121*jointLight);
  tile=mix(tile,vec3(.38,.347,.28),.096*grit);
  tile=mix(tile,vec3(.56,.614,.65),.048*wear);
  diffuseColor.rgb=mix(diffuseColor.rgb,tile,nearCourt);
  courtPolish=(.035+.097*wear+.049*(tint-.5)-.044*grit)*nearCourt;
 }
`

// Install after schoolShade. Preserve the GLTF material, shadowing, playback
// lighting and existing shader cache partitions. No per-frame JS callbacks.
export function courtSurface(material,low){
 if(!material?.isMeshStandardMaterial||!panels.has(material.name)||installed.has(material))return
 installed.add(material)
 const before=material.onBeforeCompile,key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+(low?'-court':'-court-relief')
 if(!low)material.defines={...material.defines,COURT_RELIEF:1}
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer)
  shader.vertexShader=varyings+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   courtPoint=vec3(position.xz,normal.y);
   #ifdef COURT_RELIEF
    courtEast=normalize(normalMatrix*vec3(1.,0.,0.));
   #endif
  `)
  shader.fragmentShader=shader.fragmentShader
   .replace('void main() {',varyings+noise+'\nvoid main() {')
   .replace('#include <map_fragment>',finish)
   .replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor-courtPolish,.05,1.);
   `)
   .replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    #ifdef COURT_RELIEF
     normal=normalize(normal+courtEast*courtTilt.x+cross(courtEast,normal)*courtTilt.y);
    #endif
   `)
 }
}
