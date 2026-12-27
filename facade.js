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

// Project daylight and cloud colour on the individually modelled school
// panes, including devices where scene-wide environment lighting is disabled.
export function schoolWindows(scene,material,low){
 const dome=scene.children.find(o=>o.material?.uniforms?.skyMap&&o.material.uniforms.duskMap)
 const curtain=material.name==='Curtain'
 if(!dome||(!curtain&&!['Glass','Smoke','LabPane','LabFilm'].includes(material.name)))return
 material.defines={...material.defines,FACADE_SKY:1}
 material.customProgramCacheKey=()=> 'school-sky-'+curtain+low
 material.onBeforeCompile=s=>{
  Object.assign(s.uniforms,dome.material.uniforms)
  s.uniforms.fabric={value:curtain?1:0}
  s.uniforms.skyWeight={value:low?.235:.132}
  // Match the south classroom bays in tools/campus.py, in GLB metres.
  // Compute a stable key once per vertex, with the same key above the
  // transom. The rear stair glazing and entrance retain the simpler finish.
  const varyings=`
   varying vec3 panePosition;
   varying vec3 paneEye;
   flat varying vec3 paneBounds;
   flat varying vec3 paneSeed;
  `
  s.vertexShader=varyings+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   panePosition=position;
   paneEye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;
   paneBounds=vec3(0.);
   paneSeed=vec3(0.);
   if(normal.z>.99&&abs(position.z-.1075)<.017&&abs(position.x)<8.*float(${profile.bay})){
    // Undo the construction transform used by school_profile.py for the
    // pane-local frame and blind calculations, leaving world positions intact.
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
   }
  `)
  s.fragmentShader=s.fragmentShader.replace('void main() {',skyReflection+varyings+`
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
    if(paneBounds.z>0.){
     vec2 pane=panePosition.xy-paneBounds.xy;
     float h=paneBounds.z;
     float aa=clamp(.68*footprint,.002,.105);
     float detail=1.-smoothstep(.036,.205,footprint);
     // Intersect the ray past the glass with the curtain. Its edge moves
     // behind the physical frame, which is left to Blender.
     vec2 slope=paneEye.xy/max(abs(paneEye.z),.23*length(paneEye));
     vec2 back=pane-slope*(.115+.083*paneSeed.z);
     float side=paneSeed.x>.5?-1.:1.;
     float bow=.014*sin(3.3*back.y+paneSeed.z*6.28);
     float gathered=.5+side*back.x+bow;
     float pull=mix(max(-.1,(paneSeed.y-.47)*.69),.63+.61*paneSeed.y,fabric);
     float coverage=1.-smoothstep(pull-aa,pull+aa,gathered);
     float cloth=h<.4?0.:mix(fabric,coverage,detail);
     // Keep each group of folds fixed in room space. Let fine creases and
     // the horizontal louvres disappear before they become subpixel.
     float phase=back.x*(40.+16.*paneSeed.x)+6.28*paneSeed.z+.18*back.y;
     float fluting=cos(phase+.61*sin(phase*.41))*.148+sin(phase*1.97)*.041;
     float hem=1.-smoothstep(.008,.017+aa,abs(back.y-.088));
     vec3 linen=mix(vec3(.46,.544,.322),vec3(.672,.635,.433),paneSeed.x);
     linen*=1.+(fluting-.115*hem)*visible;
     // A cross rail seen through the pane in classroom photographs.
     float rail=1.-smoothstep(.019,.029+aa,abs(back.y-.35));
     linen=mix(linen,vec3(.18,.196,.156),rail*detail*.72);
     vec3 inner=mix(vec3(.046,.057,.069),vec3(.127,.142,.136),paneSeed.z);
     inner*=.87+.19*clamp(back.y/h,0.,1.);
     float slats=smoothstep(.19,.57,paneSeed.x);
     inner*=1.+.058*cos(back.y*74.+phase*.025)*visible*slats;
     // The fabric casts a narrow soft shadow on the darker backing.
     inner*=1.-.18*(1.-smoothstep(0.,.067+aa,gathered-pull))*detail;
     float edge=min(.505-abs(pane.x),min(pane.y,h-pane.y));
     float rim=smoothstep(-aa,.016+aa,edge);
     float recess=min(.505-abs(pane.x-.035*slope.x),min(pane.y,h-pane.y));
     float reveal=.64+.36*smoothstep(-.018,.102,recess);
     float lintel=.83+.17*smoothstep(0.,.17,h-pane.y);
     float contact=mix(1.,reveal*lintel*(.58+.42*rim),detail);
     diffuseColor.rgb=mix(inner,linen,cloth)*contact;
     metalnessFactor=mix(metalnessFactor,.11,cloth);
     // Diffuse light passing through fabric at the other side of the glass.
     totalEmissiveRadiance+=linen*cloth*(.12-.075*glow)*contact;
     // One switching pattern per classroom, shared by all its panes.
     // Keep the blinds, reveal and curtain folds visible from the yard.
     if(night>0.){
      vec2 room=floor(paneBounds.xy/vec2(5.,3.64));
      float useRoom=fract(dot(room,vec2(.379,.713))+.48);
      float onDuty=smoothstep(.81,.88,useRoom)*smoothstep(.13,.61,night);
      vec3 tube=mix(vec3(.79,.87,.96),vec3(1.,.79,.52),fract(room.x*.41));
      float falloff=.32+.23*smoothstep(.0,1.,back.y/h);
      vec3 curtainLight=linen*vec3(.65,.57,.43);
      totalEmissiveRadiance+=onDuty*contact*falloff*mix(tube,curtainLight,cloth);
     }
     reflected=(.5+.55*paneSeed.y)*(1.-.42*cloth)*contact;
    }else{
     float folds=cos(along*46.)*.13+sin(along*28.)*.09;
     float blind=cos(panePosition.y*73.)*.051;
     diffuseColor.rgb*=1.+mix(blind,folds,fabric)*visible;
    }
    vec3 skyTint=reflectedSky(outside,.18);
    totalEmissiveRadiance+=skyTint*vec3(.75,.93,.98)*(skyWeight+.27*sheen)*reflected;
   `)
 }
}
