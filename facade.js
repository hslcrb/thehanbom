import {throughGlass,throughEntry} from './window-view.js'
import profile from './school-profile.json' with {type:'json'}
import * as T from 'three'

// Match the glass apertures in tools/facades.py. Keep the atlas for everything
// outside them, including all the roofs, masonry, sill caps and external AC units.
const skyReflection=/* glsl */`
uniform sampler2D skyMap,duskMap;
uniform vec3 haze;
uniform float glow,spin,night;

// Sample the same rotated panoramas as the sky dome, blurred for ordinary
// glazing. Below the skyline, approximate reflections of the surrounding blocks.
vec3 reflectedSky(vec3 ray,float roughness){
 #ifdef FACADE_SKY
 float up=smoothstep(-.065,.11,ray.y);
 vec3 grey=haze*vec3(.23,.28,.31);
 if(up<.001)return grey;
 vec2 uv=equirectUv(ray)+vec2(spin,0.);
 float lod=2.+roughness*2.;
 vec3 sky=textureLod(skyMap,uv,lod).rgb;
 if(glow>0.)sky=mix(sky,textureLod(duskMap,uv+vec2(.054,0.),lod).rgb*.91,glow);
 sky=mix(sky,vec3(.18,.28,.45)*haze+sky*.04,night);
 return mix(grey,mix(haze,sky,smoothstep(.013,.175,ray.y)),up);
 #else
 return mix(vec3(.07,.1,.13),vec3(.37,.53,.72),smoothstep(-.1,.2,ray.y))*(1.-.95*night);
 #endif
}
`

// Pack early/late warm and cool lights into four linear channels. At a
// distance a whole room fits inside a pixel. Trilinear filtering averages
// its emitted light instead of switching a bright point on and off.
let windowMap
function districtWindows(){
 if(windowMap)return windowMap
 const width=512,height=256,pixels=new Uint8Array(width*height*4)
 let seed=29593
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216
 for(let x=0;x<width;x+=8){
  // Blank vertical strips represent cores and narrow end walls.
  const probability=rand()<.18?0:.21+.27*rand()
  for(let y=0;y<height;y+=8){
   if(rand()>probability)continue
   const group=(rand()<.59?0:1)+(rand()<.54?0:2)
   const energy=60+189*rand()**2
   const right=.46+.54*rand()
   for(let v=2;v<6;v++)for(let u=1;u<7;u++){
    const light=energy*(u>=4?right:1)*(v===2?.6:1)
    pixels[((y+v)*width+x+u)*4+group]=light
   }
  }
 }
 windowMap=new T.DataTexture(pixels,width,height)
 windowMap.name='Suwon evening windows'
 windowMap.wrapS=windowMap.wrapT=T.RepeatWrapping
 windowMap.magFilter=T.LinearFilter
 windowMap.minFilter=T.LinearMipmapLinearFilter
 windowMap.generateMipmaps=true
 windowMap.needsUpdate=true
 return windowMap
}

const districtLight=/* glsl */`
 uniform float windowNight;
 uniform sampler2D windowMap;
 varying vec3 cityPoint;
 vec3 windowTone(vec2 power){
  return vec3(1.,.645,.325)*power.x+vec3(.655,.847,1.)*power.y;
 }
 // Both city meshes use the same projections. Offset successive parallel
 // walls and blend the two directions so diagonal walls have no seams.
 vec3 cityLight(float amount){
  vec3 dx=dFdx(cityPoint),dy=dFdy(cityPoint);
  vec3 n=abs(cross(dx,dy));
  if(amount<=0.||n.y>max(n.x,n.z))return vec3(0.);
  mat3 turn=mat3(1.,0.,-.37, 0.,1.,0., .37,0.,1.);
  vec3 scale=vec3(1./220.8,1./100.8,1./220.8);
  vec3 p=(turn*cityPoint)*scale,X=(turn*dx)*scale,Y=(turn*dy)*scale;
  vec4 front=textureGrad(windowMap,p.xy,X.xy,Y.xy);
  vec4 side=textureGrad(windowMap,p.zy,X.zy,Y.zy);
  vec4 power=mix(front,side,smoothstep(.25,.75,n.x/max(.000001,n.x+n.z)));
  vec2 on=smoothstep(vec2(0.,.34),vec2(.57,.99),vec2(windowNight));
  return amount*windowNight*windowTone(power.xy*on.x+power.zw*on.y);
 }
`

export function cityWindowLighting(shader,scene,distant){
 shader.uniforms.windowNight=scene.userData?.night??{value:0}
 shader.uniforms.windowMap={value:districtWindows()}
 shader.vertexShader='varying vec3 cityPoint;\n'+shader.vertexShader
  .replace('#include <begin_vertex>','#include <begin_vertex>\n cityPoint=position;')
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',districtLight+'\nvoid main() {')
 if(distant)shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
  #include <emissivemap_fragment>
  if(windowNight>0.)totalEmissiveRadiance+=cityLight(1.);
 `)
}

const openings=/* glsl */`
varying float usage;
varying vec3 toEye;
flat varying float wallID;
vec4 aperture(float band,float column){
 if(band<.5)return column==2.?vec4(108,40,105,146):vec4(15,21,226,196);
 if(band<1.5||band>5.5)return vec4(45,41,162,127);
 if(band<2.5)return vec4(10,104,236,130);
 if(band<3.5)return vec4(6,10,244,222);
 if(band<4.5)return vec4(17,42,222,133);
 return vec4(14,23,228,52);
}
vec3 roomNoise(vec3 key){
 vec3 p=fract(key*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float edgeDistance(vec2 p,vec2 size){
 vec2 edge=min(p,size-p);
 return min(edge.x,edge.y);
}
float lineMask(float d,float radius,float aa){
 return clamp(.5+(radius-abs(d))/aa,0.,1.)*min(1.,2.*radius/aa);
}
// Door bands replace one bay in a nearby house. Coordinates are metres from
// the threshold. The frame stays on the facade and the leaf is recessed.
vec3 entryFinish(vec2 p,vec2 slope,float aa,bool shared){
 float x=abs(p.x),width=shared?.79:.59;
 vec3 stone=mix(vec3(.42,.405,.36),vec3(.64,.62,.58),fract(wallID*.373));
 float joint=min(abs(mod(p.y+.015,.49)-.015),abs(mod(p.x+.5,.93)-.465));
 vec3 trim=stone*(1.-.29*lineMask(joint,.006,aa));
 vec3 metal=vec3(.055,.065,.078);
 if(x<width+.17&&p.y<2.5)trim=stone*.69;
 if(x<width+.07&&p.y<2.39)trim=metal;
 if(x<width&&p.y<2.33){
  vec2 leaf=p+slope*.14;
  float side=abs(leaf.x);
  trim=stone*.19;
  if(side<width&&leaf.y<2.33){
   trim=metal*.6;
   float rise=leaf.y;
   if(shared){
    if(side<width-.065&&side>.024&&rise>.16&&rise<2.25){
     trim=vec3(.074,.132,.166)*(rise>2.04?.55:1.);
     if(abs(rise-1.14)<.037)trim=stone;
    }
    if(abs(side-.092)<.017&&abs(rise-1.1)<.39)trim=vec3(.73);
   }else{
    if(side<.49&&rise<2.12&&rise>.1)
     trim=mix(vec3(.22,.11,.066),vec3(.135,.16,.17),step(.5,fract(wallID*.23)))*
          (1.-.43*lineMask(mod(rise,.27)-.135,.006,aa));
    if(rise>2.19&&side<width-.045)trim=vec3(.11,.24,.26);
    if(abs(leaf.x-.37)<.045&&abs(rise-1.08)<.155)trim=metal*.23;
    if(abs(leaf.x-.32)<.085&&abs(rise-1.02)<.018)trim=vec3(.79);
   }
  }
 }
 if(abs(p.x-width-.24)<.075&&abs(p.y-1.35)<.125)
  trim=abs(p.y-1.28)<.024?vec3(.47):metal;
 if(x<width+.22&&p.y<.105)trim=p.y>.074?stone:stone*.5;
 if(x<width+.32&&abs(p.y-2.48)<.055)trim=p.y>2.50?stone:metal;
 return trim;
}

`

const glazing=/* glsl */`
 vec3 roomLight=vec3(0.);
 vec2 uvWall=vec2(vMapUv.x,(7.-usage+.005+.99*fract(vMapUv.y))*.125);
 vec2 uvGrad=vMapUv*vec2(1.,.125);
 vec4 atlas=textureGrad(map,uvWall,dFdx(uvGrad),dFdy(uvGrad));
 // One tile is four bays across by two floors. Compute gradients before any
 // wrapping. Fade to the mipmapped atlas as a complete window becomes subpixel.
 vec2 footprint=fwidth(vMapUv*vec2(1024.,512.));
 float aa=max(.65,max(footprint.x,footprint.y));
 if(usage>7.5){
  vec2 slope=-toEye.xy/max(.13*length(toEye),abs(toEye.z));
  atlas.rgb=entryFinish(vMapUv,slope,max(.004,aa/1024.),usage>8.5);
 }else if(usage<6.5&&aa<70.){
  vec2 bay=floor(vMapUv*vec2(4.,2.));
  float column=mod(bay.x,4.);
  vec4 box=aperture(usage,column);
  vec2 p=fract(vec2(vMapUv.x*4.,(1.-(.005+.99*fract(vMapUv.y)))*2.))*256.-box.xy;
  float edge=edgeDistance(p,box.zw);
  if(edge>0.){
   bool balcony=usage<.5&&column!=2.;
   bool shop=usage>1.5&&usage<3.5;
   vec3 key=vec3(bay,wallID);
   vec3 room=roomNoise(key);
   vec3 eye=normalize(toEye);
   // Intersect the eye ray with the recessed sash, then a deeper curtain.
   // Atlas resolution is ~75-81 texels per metre on a typical wall.
   vec2 slope=-eye.xy/max(.13,abs(eye.z));
   vec2 sash=p+slope*(balcony?16.:shop?5.:8.);
   float rim=edgeDistance(sash,box.zw);
   float opening=smoothstep(-.5*aa,.5*aa,rim);
   float count=balcony?mix(4.,5.,step(.36,room.x)):usage<.5?2.:
     (usage<1.5||usage>5.5)?mix(2.,3.,step(.24,room.x)):usage<2.5?4.:5.;
   float width=box.z/count;
   float pane=floor(sash.x/width);
   vec3 paneTint=roomNoise(key+vec3(11.,27.,pane+31.));
   float divider=min(mod(sash.x,width),width-mod(sash.x,width));
   float crossbar=sash.y-box.w*(balcony?.62:.33);
   float frame=max(lineMask(divider,1.45,aa),lineMask(crossbar,1.8,aa));
   frame=max(frame,lineMask(rim,2.,aa));
   vec3 trim=shop?vec3(.09,.12,.14):mix(vec3(.21,.235,.24),vec3(.81,.81,.75),room.x);
   // Fabric lies behind the glazing. Vary its pull and height per household,
   // with finer changes in glass tint and blind position per pane.
   vec2 fabric=sash+slope*(7.+room.z*15.);
   float side=min(fabric.x,box.z-fabric.x);
   float drawn=(room.y*room.y*.64-.04)*box.z;
   float drop=(paneTint.x*.16+room.z*1.05-.29)*box.w;
   float fabricEdge=shop||room.x>.6?drop-fabric.y:drawn-side;
   float curtain=smoothstep(-aa,aa,fabricEdge);
   float folds=shop?fabric.y*1.42:fabric.x*.53;
   float weave=1.+.13*cos(folds)*(1.-smoothstep(1.,6.,aa));
   vec3 linen=mix(vec3(.27,.34,.34),vec3(.8,.73,.59),room.z)*weave;
   vec3 tint=mix(vec3(.53,.82,.82),vec3(.81,.91,1.),paneTint.y);
   vec3 interior=mix(vec3(.018,.025,.031)*(1.+room.z*1.9),linen*.67,curtain);
   float shade=.57+.43*smoothstep(0.,13.,min(sash.y,rim*2.));
   vec3 glass=interior*tint*(.81+paneTint.x*.3)*shade;
   vec3 jamb=trim*(.23+.34*smoothstep(0.,8.,edge));
   vec3 finish=mix(jamb,mix(glass,trim*shade,frame),opening);

   // Keep the balcony guard in the outer plane, in front of the recessed sash.
   float rail=0.;
   if(balcony){
    float bars=lineMask(mod(p.x+1.,11.)-5.5,1.,aa);
    rail=max(bars*smoothstep(135.-aa,135.+aa,p.y),lineMask(p.y-137.,2.6,aa));
    finish=mix(finish,vec3(.35,.39,.40),rail);
   }
   if(windowNight>0.&&bay.y>=0.){
    // One circuit per bay, behind the glass, mullions and balcony bars.
    // Neither view direction nor elapsed time enters the ignition seed.
    vec3 lamp=roomNoise(key+vec3(71.,19.,83.));
    float chance=usage<1.5||usage>5.5?.36:usage<2.5?.56:usage<3.5?.31:usage<4.5?.13:.065;
    float start=lamp.y*.61;
    float lit=(1.-step(chance,lamp.x))*smoothstep(start,start+.31,windowNight);
    float white=smoothstep(.21,.83,room.z+(shop?.24:0.));
    vec3 light=windowTone(vec2(1.-white,white));
    float transmission=opening*(1.-rail)*(1.-frame)*shade;
    transmission*=mix(.9+.1*paneTint.y,.36*weave,curtain);
    float spread=.72+.28*clamp(1.-sash.y/box.w,0.,1.);
    roomLight=light*(transmission*spread*(.32+.94*lamp.z*lamp.z)*lit*windowNight);
   }
   float weight=(1.-smoothstep(29.,70.,aa))*smoothstep(0.,.42*aa,edge);
   atlas.rgb=mix(atlas.rgb,finish,weight);
   vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
   float grazing=1.-abs(eye.z);
   float reflectance=.22+.16*paneTint.z+.45*grazing*grazing;
   totalEmissiveRadiance+=reflectedSky(reflected,paneTint.x)*tint*
     (weight*opening*(1.-rail)*(1.-frame)*reflectance*shade);
  }
 }
 if(windowNight>0.){
  // Carry the street material over to the skyline well before tile swaps.
  // At grazing angles derivative width reaches the threshold sooner.
  float rangeMix=smoothstep(1200.,2400.,length(vViewPosition));
  float lowPass=max(smoothstep(42.,70.,aa),rangeMix);
  float visibility=usage<6.5&&vMapUv.y>=0.?1.:rangeMix;
  totalEmissiveRadiance+=roomLight*(1.-lowPass)+cityLight(lowPass*visibility);
 }
 diffuseColor*=atlas;
`

export function facade(scene){
 const map=new T.TextureLoader().load('/facades.webp')
 map.wrapS=T.RepeatWrapping
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 const material=new T.MeshLambertMaterial({map,side:T.DoubleSide,vertexColors:true})
 // Share the dome's live day/dusk uniforms and GPU textures with every tile.
 const dome=scene.children.find(o=>o.material?.uniforms?.skyMap&&o.material.uniforms.duskMap)
 if(dome)material.defines={...material.defines,FACADE_SKY:1}
 material.onBeforeCompile=s=>{
  if(dome)Object.assign(s.uniforms,dome.material.uniforms)
  s.vertexShader='attribute float band; varying float usage; varying vec3 toEye; flat varying float wallID;\n'+s.vertexShader.replace('#include <uv_vertex>',`
    #include <uv_vertex>
    usage=band;
    vec3 toward=cameraPosition-position;
    vec3 along=cross(normal,vec3(0.,1.,0.));
    toEye=vec3(dot(toward,along),-toward.y,dot(toward,normal));
    wallID=round(dot(position,normal)*8.)+round(normal.x*71.);
  `)
  s.fragmentShader=s.fragmentShader.replace('void main() {',skyReflection+openings+'\nvoid main() {')
   .replace('#include <map_fragment>',glazing)
  cityWindowLighting(s,scene,false)
 }
 return material
}

const courtyardReflection=/* glsl */`
// Rays reflected by the flat south glazing stay in school-local metres.
// Use broad silhouettes, with the sky panorama visible between them. No
// scene capture or second camera is needed. Positive slope.y looks down.
vec3 schoolYard(vec3 sky,vec2 p,vec2 slope,float footprint){
 if(night>=.99||footprint>.28||(slope.y<-.30&&abs(slope.x)<.33))return sky;
 vec3 light=haze*vec3(1.,.90,.78);
 // The post office's north elevation, then the nearer row of trees.
 vec2 post=p-154.*slope;
 float tower=(1.-smoothstep(25.,30.,abs(post.x-36.4)))*(1.-smoothstep(38.,44.,post.y));
 float ribbon=1.-smoothstep(9.56,11.,abs(post.x-46.7));
 float windows=mix(.5+.5*cos(1.44*(post.y-17.25)),.94,ribbon);
 windows*=smoothstep(-.54,.44,cos(1.68*post.x))*(1.-smoothstep(36.,38.,post.y));
 vec3 image=mix(sky,light*(.61-.25*windows),tower*.78);
 vec2 yard=p-61.*slope;
 float crowns=8.26+.75*sin(yard.x*1.16)+.48*cos(yard.x*2.54);
 float leaves=sin(6.14*yard.x+2.42*yard.y+cos(yard.y*4.1-yard.x*4.8));
 leaves*=1.-smoothstep(.039,.11,footprint);
 crowns+=leaves*.33;
 float trees=(1.-smoothstep(33.,41.,abs(yard.x+2.)))*(1.-smoothstep(crowns-.69,crowns+.56,yard.y));
 image=mix(image,light*vec3(.20,.29,.18)*(1.+.13*leaves),trees);
 // At an oblique angle the gym or the red east wing obscures the skyline.
 bool east=slope.x<0.;
 float wall=(east?36.-p.x:p.x+51.1)/max(.001,abs(slope.x));
 float height=p.y-wall*slope.y;
 float span=smoothstep(east?2.:12.,east?4.:14.,wall)*(1.-smoothstep(51.,54.,wall));
 float cap=east?11.44:13.87;
 float band=east?smoothstep(7.,7.5,height):1.-smoothstep(1.9,2.45,abs(height-8.5));
 vec3 side=east?mix(vec3(.49),vec3(.46,.094,.137),band):mix(vec3(.088,.245,.205),vec3(.64),band);
 image=mix(image,light*side,span*(1.-smoothstep(cap-.5,cap+.5,height))*smoothstep(-.24,.36,height));
 // Grass and the blue basketball court from tools/basketball.py.
 if(slope.y>.0){
  float b=(p.y-.08)/max(slope.y,.009);
  vec2 ground=vec2(p.x-b*slope.x,b);
  vec2 d=abs(ground-vec2(24.,34.))-vec2(7.36,14.);
  float court=1.-smoothstep(-.86,.86,max(d.x,d.y));
  vec3 surface=mix(vec3(.37,.48,.155),vec3(.156,.31,.49),court);
  float field=smoothstep(10.,14.,b)*(1.-smoothstep(53.,59.,b))*(1.-smoothstep(38.,44.,abs(ground.x+5.9)));
  image=mix(image,light*surface,field);
 }
 // Teal, white and mint seating shelter, 2.57 m roof panels (portico.py).
 vec2 porch=p-9.*slope;
 float a=abs(porch.x);
 float end=porch.x<0.?37.45:32.31;
 float roof=smoothstep(6.3,7.,a)*(1.-smoothstep(end-.5,end+.5,a));
 roof*=1.-smoothstep(.28,.61+2.16*abs(slope.y),abs(porch.y-3.34));
 float stripe=cos((a-7.89)*PI/2.57);
 vec3 panel=mix(vec3(.22,.58,.49),vec3(.96,.99,.98),1.-smoothstep(.49,.87,abs(stripe)));
 image=mix(image,light*panel,roof);
 return mix(sky,image,(1.-night)*(1.-smoothstep(.11,.28,footprint)));
}
`

// Project daylight and cloud colour on the individually modelled school
// panes, including devices where scene-wide environment lighting is disabled.
export function schoolWindows(scene,material,low){
 const dome=scene.children.find(o=>o.material?.uniforms?.skyMap&&o.material.uniforms.duskMap)
 const curtain=material.name==='Curtain'
 if(!dome||(!curtain&&!['Glass','Smoke','LabPane','LabFilm'].includes(material.name)))return
 material.defines={...material.defines,FACADE_SKY:1}
 const lesson=scene.userData?.lesson
 if(lesson)material.defines.CLASSROOM_VIEW=1
 material.customProgramCacheKey=()=> 'school-sky-'+curtain+low+!!lesson
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,dome.material.uniforms)
  if(lesson)Object.assign(s.uniforms,lesson.uniforms)
  s.uniforms.fabric={value:curtain?1:0}
  s.uniforms.skyWeight={value:low?.235:.132}
  // Match the south classroom bays in tools/campus.py, in GLB metres.
  // Compute a stable key once per vertex, with the same key above the
  // transom. Rear stair glazing retains the simpler finish.
  const varyings=`
   varying vec3 panePosition;
   varying vec3 paneEye;
   flat varying vec3 paneBounds;
   flat varying vec3 paneSeed;
   flat varying vec3 roomSeed;
   varying vec4 metricPane;
  `
  s.vertexShader=varyings+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   panePosition=position;
   paneEye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;
   paneBounds=vec3(0.);
   paneSeed=vec3(0.);
   roomSeed=vec3(0.);
   metricPane=vec4(0.);
   if(normal.z>.99&&abs(position.z-.1075)<.017&&abs(position.x)<8.*float(${profile.bay})){
    // Undo the construction transform used by school_profile.py for the
    // pane-local frame and curtain calculations, leaving world positions intact.
    panePosition.x*=5./float(${profile.bay});
    panePosition.y-=float(${profile.threshold})+step(float(${profile.floor+profile.threshold+profile.firstExtra}),position.y)*float(${profile.firstExtra});
    float bay=floor(panePosition.x/5.);
    float level=floor(panePosition.y/3.64);
    float offset=(bay+.5)*5.;
    // The uppermost classroom has a solid fifth section in the middle.
    // Map its four narrow lights to the same pane-local fabric coordinates.
    float pitch=level==4.?.832:1.04;
    float slot=floor((panePosition.x-offset)/pitch+(level==4.?2.5:2.));
    float col=slot-(level==4.?step(3.,slot):0.);
    float centre=offset+(slot-(level==4.?2.:1.5))*pitch;
    panePosition.x=centre+(panePosition.x-centre)*1.01/(pitch-.03);
    bool upper=panePosition.y-level*3.64>2.34;
    paneBounds=vec3(centre,level*3.64+(upper?2.36:1.),upper ? .29 : 1.32);
    vec3 key=fract(vec3(1.+4.*(bay+8.)+col+64.*level)*vec3(.1031,.1030,.0973));
    key+=dot(key,key.yzx+33.33);
    paneSeed=fract((key.xxy+key.yxx)*key.zyx);
    // One pair of drapes per classroom opening and independent pane tint.
    key=fract(vec3(1.+bay+8.+16.*level)*vec3(.1171,.131,.1379));
    key+=dot(key,key.yzx+33.33);
    roomSeed=fract((key.xxy+key.yxx)*key.zyx);
    // School coordinates, distance from bay centre and half width, metres.
    float scaleX=float(${profile.bay})/5.;
    metricPane=vec4(position.xy,position.x-offset*scaleX,.5*(pitch-.03)*scaleX);
   }
  `)
  s.fragmentShader=s.fragmentShader.replace('void main() {',skyReflection+courtyardReflection+varyings+`
   #ifdef CLASSROOM_VIEW
   uniform sampler2D lessonView;
   uniform vec4 lessonRect;
   uniform float lessonGain;
   uniform sampler2D entryView;
   uniform vec4 entryRect;
   uniform float entryGain;
   #endif
   uniform float fabric,skyWeight;
   void main() {`).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec3 look=normalize(vViewPosition);
    vec3 outside=inverseTransformDirection(reflect(-look,normal),viewMatrix);
    float sheen=pow(1.-clamp(dot(normal,look),0.,1.),3.);
    float along=panePosition.x+panePosition.z;
    float footprint=fwidth(along)+fwidth(panePosition.y);
    float visible=1.-smoothstep(.012,.105,footprint);
    float reflected=1.-.47*fabric;
    vec3 courtyard=reflectedSky(outside,.18);
    if(paneBounds.z>0.){
     vec2 pane=panePosition.xy-paneBounds.xy;
     float h=paneBounds.z;
     float aa=clamp(.68*footprint,.002,.105);
     float detail=1.-smoothstep(.036,.205,footprint);
     // The cloth hangs behind the complete bay.
     // Both the transom and main panes see the same edge and folds.
     vec2 slope=paneEye.xy/max(abs(paneEye.z),.23*length(paneEye));
     float depth=.149+.054*roomSeed.z;
     vec2 back=pane-slope*depth;
     float across=metricPane.z-slope.x*depth;
     float elevation=back.y+(h<.4?1.36:0.);
     float bow=.025*sin(2.62*elevation+roomSeed.z*6.28);
     float pin=1.-smoothstep(.01,.32,abs(elevation-.35));
     float gathered=1.92-abs(across)+bow+.036*pin;
     float draw=across<0.?roomSeed.x:roomSeed.y;
     float pull=.12+1.97*draw*draw;
     float width=max(aa,.013);
     float coverage=1.-smoothstep(pull-width,pull+width,gathered);
     float cloth=mix(coverage,.32,smoothstep(.32,.93,footprint));
     // A muted yellow-green sheer, or a cooler grey drape. Tighter folds
     // collect near the jamb. The rail and sill cast soft horizontal bands.
     float phase=across*(40.+9.*roomSeed.z+6.*(1.-draw))+6.28*roomSeed.x+.26*elevation+1.5*bow;
     float fluting=cos(phase+.66*sin(phase*.38));
     float fold=(fluting*.162-.081*fluting*fluting+sin(phase*1.93)*.041)*visible;
     float hem=1.-smoothstep(.011,.019+aa,abs(elevation-.109));
     vec3 linen=mix(vec3(.498,.569,.384),vec3(.472,.493,.532),smoothstep(.72,.89,roomSeed.z));
     linen*=.916+fold-.084*hem*visible+.084*roomSeed.x;
     linen*=1.-.32*(1.-smoothstep(0.,.117+aa,pull-gathered))*detail;
     // Interior metal safety rail visible across the whole window. It lies
     // behind the cloth. Its shadow remains visible through the sheer.
     float railY=abs(elevation-.3925-.052*slope.y)-.1555;
     float rail=(1.-smoothstep(.014,.023+aa,abs(railY)))*visible;
     float glint=1.-smoothstep(.002,.007+aa,abs(railY-.009));
     linen*=1.-.22*rail;
     vec3 inner=mix(vec3(.019,.026,.033),vec3(.139,.151,.143),sqrt(paneSeed.z));
     inner*=.85+.23*clamp(elevation/1.65,0.,1.);
     inner*=1.-.26*(1.-smoothstep(0.,.115+aa,gathered-pull))*detail;
     inner=mix(inner,vec3(.038,.044,.045)+.28*glint,rail);
     inner+=vec3(.059,.07,.061)*(1.-smoothstep(.02,.135,abs(back.y)))*detail;
     // The offset interior sash reveals its edge at an oblique angle.
     // Inset distances use the actual glass width, including floor five.
     float halfWidth=metricPane.w;
     vec2 glass=vec2(pane.x*halfWidth/.505,pane.y);
     vec2 sash=glass-.066*slope;
     float inset=min(halfWidth-abs(sash.x),min(sash.y,h-sash.y));
     float edge=min(halfWidth-abs(glass.x),min(glass.y,h-glass.y));
     float bevel=1.-smoothstep(.009-aa,.019+aa,edge);
     float seal=1.-smoothstep(.017,.027+aa,edge);
     float returnEdge=1.-smoothstep(-aa,.017+aa,inset);
     float line=1.-smoothstep(.005,.009+aa,abs(inset-.019));
     float reveal=.68+.32*smoothstep(-.02,.111,inset);
     float lintel=.77+.23*smoothstep(0.,.225,h-glass.y);
     float contact=mix(1.,reveal*lintel*(1.-.31*seal),detail);
     vec3 trim=mix(vec3(.29,.275,.229),vec3(.48,.48,.443),smoothstep(0.,h,sash.y));
     vec3 backing=mix(inner,linen,cloth);
     backing=mix(backing,trim,detail*returnEdge);
     backing=mix(backing,vec3(.049,.062,.061),max(line,seal)*visible*.94);
     backing=mix(backing,vec3(.64,.65,.61),visible*bevel);
     diffuseColor.rgb=backing*contact*vec3(.957,.968,1.024);
     metalnessFactor=mix(.34,.104,cloth);
     float transmission=cloth*(1.-returnEdge*detail);
     totalEmissiveRadiance+=linen*transmission*(.084-.061*glow)*contact;
     // A small variation in pane squareness breaks up long reflected edges.
     vec2 tilt=.003*(paneSeed.xy-.5)*detail;
     courtyard=schoolYard(courtyard,metricPane.xy,slope+tilt,footprint);
     // One switching pattern per classroom, shared by all its panes.
     // Keep the rail, reveal and curtain folds visible from the yard.
     if(night>0.){
      vec2 room=floor(paneBounds.xy/vec2(5.,3.64));
      float useRoom=fract(dot(room,vec2(.379,.713))+.48);
      float onDuty=smoothstep(.81,.88,useRoom)*smoothstep(.13,.61,night);
      vec3 tube=mix(vec3(.79,.87,.96),vec3(1.,.79,.52),fract(room.x*.41));
      float falloff=.32+.23*smoothstep(.0,1.65,elevation);
      vec3 curtainLight=linen*vec3(.65,.57,.43);
      float aperture=(1.-returnEdge*detail)*(1.-rail*.87);
      totalEmissiveRadiance+=onDuty*contact*falloff*aperture*mix(tube,curtainLight,cloth);
     }
     reflected=(.77+.42*paneSeed.y)*(1.-.24*cloth)*contact*mix(.63,1.,smoothstep(.02,.39,paneSeed.z));
     ${throughGlass}
    }else{
     float folds=cos(along*46.)*.13+sin(along*28.)*.09;
     float blind=cos(panePosition.y*73.)*.051;
     diffuseColor.rgb*=1.+mix(blind,folds,fabric)*visible;
     ${throughEntry}
    }
    totalEmissiveRadiance+=courtyard*vec3(.75,.93,.98)*(skyWeight+.27*sheen)*reflected;
   `)
 }
}
