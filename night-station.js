// Suwon Station, local metres from tools/station.py. The body is one GLB
// node split by material. Lettering has its own transforms and shares some
// finishes with seats, glazing dividers and the fare gates.
const finishes={
 sandstone:1,panels:1,curtain:2,glass:3,tinted:3,platform:4,plaza:5,
 marble:6,trim:7,steel:7,cream:7,white:7,gold:7,shop:8,clear:8,
 sky:9,lit:10
}
const letters={sign:11,white:12,dark:12}
const lighting=/* glsl */`
 #include <emissivemap_fragment>
 if(stationNight>0.){
  float u=stationPoint.x,v=stationPoint.y,h=stationPoint.z;
  float axis=abs(u+36.);
  vec3 albedo=diffuseColor.rgb;
  vec3 warm=vec3(1.,.71,.41),cool=vec3(.76,.91,1.);
  vec3 light=totalEmissiveRadiance;
  if(stationZone==1){
   // Stone washes fall off towards the parapet. Retain the darker bow
   // behind the station name, with a small halo around the letters.
   float frontage=smoothstep(46.,57.,v)*(1.-smoothstep(32.,36.,h));
   float wing=smoothstep(-8.,2.,u)+1.-smoothstep(-106.,-82.,u);
   float wash=(.34+.18*cos((u-9.)*.29))*exp(-.063*abs(h-7.));
   vec2 signDelta=vec2((u+36.)*.096,(h-26.5)*.51);
   light+=albedo*frontage*(warm*(.046+wing*wash)+cool*.065*exp(-dot(signDelta,signDelta)));
  }else if(stationZone==2){
   // Respect the textured mullions. A broken strip beneath the curved
   // eaves and intermittent floors on the cylindrical glazed corner.
   float pane=smoothstep(.045,.23,albedo.g);
   float upper=smoothstep(30.8,31.2,h)*(1.-smoothstep(34.3,34.8,h));
   float edge=1.-smoothstep(8.,10.,abs(u+91.));
   float activeBay=step(.38,fract(floor((u+82.)/4.2)*.38197));
   float crown=upper*(.036+.35*activeBay);
   float band=1.-smoothstep(.65,1.32,abs(mod(h-1.,5.75)-2.3));
   float lower=1.-smoothstep(4.6,6.3,h);
   float front=smoothstep(52.,64.,v);
   light+=pane*front*(warm*(crown+edge*band*.21)+cool*lower*.16);
   if(axis<26.&&v> -42.&&v<56.&&h<12.)light+=albedo*cool*.39;
  }else if(stationZone==3){
   if(axis<37.&&v>54.&&h<12.){
    float under=1.-smoothstep(56.,77.,v);
    float door=1.-smoothstep(56.,61.,v);
    float ribbon=exp(-abs(h-10.));
    light+=cool*(.045+.125*under+.18*ribbon+.072*door);
   }else if(axis<26.&&v> -42.&&v<30.&&h<18.)light+=cool*.075;
  }else if(stationZone==4){
   // Steps and raised platforms share this finish.
   if(axis<9.3&&v>55.){
    float top=smoothstep(0.,6.3,h);
    float tread=.42+.58*abs(stationNormal.y);
    light+=albedo*cool*(.27+.58*top)*tread;
   }
   else if(v> -35.&&v<31.)light+=albedo*warm*.22;
  }else if(stationZone==5){
   // Match the row of luminaires at v=84.6 and the entrance canopy.
   float pool=(1.-smoothstep(4.,7.,abs(mod(u+94.5,11.)-5.5)))*
    (1.-smoothstep(0.,9.,abs(v-84.6)))*smoothstep(-96.,-89.,u)*(1.-smoothstep(40.,47.,u));
   float door=(1.-smoothstep(9.,26.,axis))*(1.-smoothstep(73.,86.,v));
   light+=albedo*(warm*pool*.16+cool*door*.26);
  }else if(stationZone==6){
   float aisle=1.-smoothstep(1.,8.,abs(axis-3.3));
   float lamps=.5+.5*cos((v-31.)*1.632);
   float ring=length(vec2(axis/18.94,(v+5.)/31.74));
   float gallery=exp(-4.*abs(ring-1.));
   // Spill under the information counters, occluded where their bases
   // meet the lower marble floor. Kiosk dimensions from station.py.
   vec2 base=vec2(abs(axis-13.8),abs(v+8.))-vec2(1.975,3.25);
   float gap=length(max(base,vec2(0.)));
   if(h<7.){
    light*=.33+.67*smoothstep(0.,1.7,gap);
    light+=albedo*warm*.115*exp(-abs(gap-2.3));
   }
   light+=albedo*mix(warm*gallery*.19+cool*.058,cool*(.08+aisle*(.11+.07*lamps)),smoothstep(23.,32.,v));
  }else if(stationZone==7){
   float hall=(1.-smoothstep(24.,28.,axis))*smoothstep(-44.,-40.,v)*(1.-smoothstep(24.,29.,h));
   float entry=(1.-smoothstep(10.,18.,axis))*smoothstep(50.,56.,v)*(1.-smoothstep(12.,14.,h));
   float bounce=.26+.16*exp(-abs(h-12.2))+.22*exp(-abs(h-19.3));
   float shade=1.-.45*smoothstep(21.,27.,h);
   light+=albedo*(hall*(1.-smoothstep(38.,58.,v))*vec3(1.,.93,.82)*bounce*shade+entry*cool*.46);
  }else if(stationZone==8){
   light+=vec3(.132,.105,.067)*(.73+.5*exp(-abs(h-10.)));
  }else if(stationZone==9){
   if(h>20.&&v<30.)light*=.23; // clerestory after sunset
  }else if(stationZone==10){
   light*=.49;
  }else if(stationZone==11){
   light=vec3(.94,.93,.87);
  }else if(stationZone==12){
   light=vec3(.87,.71,.48);
  }
  totalEmissiveRadiance=mix(totalEmissiveRadiance,light,stationNight);
 }
`
function patch(material,zone,night){
 const key=material.customProgramCacheKey(),before=material.onBeforeCompile
 material.customProgramCacheKey=()=>key+'-station-light'
 material.onBeforeCompile=function(s,r){
  before.call(this,s,r)
  s.uniforms.stationNight=night
  s.uniforms.stationZone={value:zone}
  const vars='varying vec3 stationPoint,stationNormal;\n'
  s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   stationNormal=normal;
   const vec2 trackAxis=vec2(.440360355,.897821117);
   stationPoint=vec3(dot(position.xz,trackAxis),dot(position.xz,trackAxis.yx*vec2(1.,-1.)),position.y);
  `)
  s.fragmentShader=vars+'uniform float stationNight;\nuniform int stationZone;\n'+s.fragmentShader
   .replace('#include <emissivemap_fragment>',lighting)
 }
 material.needsUpdate=true
}

export function stationLights(group,night){
 const isolated=new Map(),zones=new Map()
 group.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  // Only the text nodes carry a local translation in station.glb.
  const label=o.position.y!==0&&letters[m.name]
  if(label){
   if(!isolated.has(m))isolated.set(m,m.clone())
   o.material=isolated.get(m)
   zones.set(o.material,label)
  }else if(finishes[m.name])zones.set(m,finishes[m.name])
 })
 for(const [m,zone] of zones)patch(m,zone,night)
}
