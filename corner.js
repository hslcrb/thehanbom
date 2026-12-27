import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {school,local} from './places.js'

// School axes, origin at the southwest corner of the street facade.
// The two address pins are inside the building, not surveyed corners.
const west=62.4,front=57,width=12.4,depth=6,roof=11.6
const tables=[4.42,9.19,11.41]
const cos=Math.cos(school.angle),sin=Math.sin(school.angle)
const centerX=school.x+(west+width/2)*cos+(front-depth/2)*sin
const centerZ=school.z-(west+width/2)*sin+(front-depth/2)*cos
export function cornerBlocked(x,z){
 if(Math.abs(x-centerX)>10||Math.abs(z-centerZ)>10)return false
 const [a,b]=local(x,z),u=a-west,v=b-front
 return (u>-.14&&u<width+.14&&v>-depth-.14&&v<.24)||
  (Math.abs(u-3.2)<.49&&v>0&&v<.91)||
  (Math.abs(v-1.34)<.59&&tables.some(t=>Math.hypot(t-u,v-1.34)<.59))
}

// Jointed granite facing. A small repeating tile avoids loading a photo.
function granite(){
 const pixels=new Uint8Array(128*64*4)
 let seed=431
 for(let y=0;y<64;y++)for(let x=0;x<128;x++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  const value=!x||!y?49:x===1||y===1?245:191+(seed>>>26)
  pixels.set([value,value,value,255],(y*128+x)*4)
 }
 const map=new T.DataTexture(pixels,128,64)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4
 map.needsUpdate=true
 return map
}

// Only the street-facing lettering. No store photos or sign artwork.
function captions(){
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=128
 const ctx=canvas.getContext('2d')
 ctx.textBaseline='middle';ctx.textAlign='center'
 ctx.fillStyle='white'
 ctx.font='900 102px sans-serif'
 ctx.fillText('7-ELEVEN',256,68,493)
 ctx.font='bold 96px sans-serif'
 ctx.fillText('ATM',640,68,224)
 const map=new T.CanvasTexture(canvas)
 map.anisotropy=4
 const label=(x,y,z,w,h,at,span)=>{
  const g=new T.PlaneGeometry(w,h).translate(x,y,z)
  const uv=g.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setX(i,at+uv.getX(i)*span)
  return g
 }
 const mesh=new T.Mesh(mergeGeometries([
  label(7.52,4.06,.67,3.51,.74,0,2/3),
  label(3.2,1.99,.797,.56,.197,2/3,1/3)
 ]),new T.MeshStandardMaterial({map,alphaTest:.42,emissive:0x888a95}))
 mesh.name='Store lettering'
 return mesh
}

export function corner(scene,height,low=false){
 const group=new T.Group()
 group.name='호매실로 46-95'
 group.position.set(school.x,height(school.x,school.z),school.z)
 group.rotation.y=school.angle
 const panel=[],trim=[],glass=[]
 function add(batch,g,c,x,y,z){
  const color=new T.Color(c),p=g.attributes.position
  const size=batch===glass?4:3
  const data=new Float32Array(p.count*size)
  for(let i=0;i<p.count;i++){
   const value=batch===glass&&p.getY(i)<0 ? .61 : 1
   data.set([color.r*value,color.g*value,color.b*value],i*size)
   if(batch===glass)data[i*size+3]=y<3.3&&x>2.6 ? .42 : .94
  }
  g.setAttribute('color',new T.BufferAttribute(data,size))
  batch.push(g.translate(x,y,z))
 }
 function box(batch,c,x,y,z,w,h,d){
  const g=new T.BoxGeometry(w,h,d)
  if(batch===panel){
   // Constant joint spacing along the front and side returns.
   const {position:p,normal:n,uv}=g.attributes
   for(let i=0;i<p.count;i++){
    const u=n.getX(i)?p.getZ(i)+z:p.getX(i)+x
    const v=n.getY(i)?p.getZ(i)+z:p.getY(i)+y
    uv.setXY(i,u/.97,v/.485)
   }
  }
  add(batch,g,c,x,y,z)
 }
 // Level paved apron between the street and shop, flush with the campus entrance.
 box(panel,0xa7a59d,6.59,.021,2.91,14.75,.023,6.39)
 box(trim,0x767777,6.56,.035,6.11,14.67,.08,.14)
 const frame=0x252732,slate=0x555762,steel=0x989da1
 const split=8.63,right=width-split
 // The east section steps down under an open rectangular roof frame.
 // The shop windows open onto a shallow display area behind the glazing.
 box(panel,slate,width/2,1.65,-3.85,width,3.5,4.3)
 box(trim,0x525254,width/2,.035,-.855,width,.066,1.79)
 box(trim,0x21292c,7.19,1.69,-1.62,1.35,3.2,.05)
 for(const [x,w] of [[1.365,2.73],[6.52,.10],[7.88,.16],[12.24,.32]]){
  box(panel,slate,x,1.65,-.85,w,3.5,1.7)
 }
 box(panel,slate,split/2,7.44,-depth/2,split,8.12,depth)
 box(panel,0xbfbfbc,5.65,7.56,.019,5.94,7.88,.055)
 box(panel,slate,split+right/2,6.35,-depth/2,right,5.94,depth)
 for(const [x,w,y] of [[split/2,split,roof],[split+right/2,right,9.42]]){
  box(trim,frame,x,y-.05,-3,w+.06,.10,6.05)
  box(trim,0x878781,x,y-.02,-3,w-.32,.06,5.69)
 }
 for(const z of [-.14,-5.86]){
  box(trim,frame,split+right/2,11.06,z,right,.24,.22)
  box(trim,frame,width-.13,10.1,z,.23,1.8,.22)
 }
 box(trim,frame,width-.13,11.06,-3,.23,.24,5.57)
 // Dark reveals, transoms and reflective glazing. In the two central
 // office windows the short opening panes sit *below* the fixed panes.
 function windowBay(x,y,w,h,n,tint,divide,offset=0){
  const z=offset+.045
  if(y<3.3&&x>2.6){
   for(const sign of [-1,1]){
    box(trim,frame,x+sign*w/2,y,z,.073,h+.075,.16)
    box(trim,frame,x,y+sign*h/2,z,w,.073,.16)
   }
  }else box(trim,frame,x,y,z,w+.09,h+.09,.09)
  const pitch=w/n
  for(let i=0;i<n;i++){
   const a=x-w/2+pitch*(i+.5)
   const edge=y-h/2
   const pane=new T.PlaneGeometry(pitch-.045,h-.035)
   const tone=new T.Color(tint).multiplyScalar(1+.07*Math.sin(a*31+y))
   add(glass,pane,tone,a,y,z+.047)
   if(y>5&&n===4&&!i){
    box(trim,steel,x,y-h/2-.043,z+.087,w,.032,.115)
    box(trim,frame,x,y+h/2-.04,z+.114,w,.058,.088)
   }
   if(divide){
    box(trim,frame,a,edge+divide,z+.071,pitch,.077,.041)
   }
   if(i)box(trim,frame,a-pitch/2,y,z+.074,.045,h,.04)
  }
 }
 for(const y of [6.17,9.67])windowBay(5.23,y,3.68,1.57,4,0x91c2c2,.46,.052)
 windowBay(1.47,7.05,1.49,6.25,1,0x418bce,0)
 for(const y of [5.15,6.45,7.04,8.3])box(trim,frame,1.47,y,.112,1.53,.045,.035)
 box(trim,frame,1.47,6.745,.112,.042,.59,.035)
 windowBay(10.49,5.99,3.29,3.22,5,0x5089b3,0)
 windowBay(1.56,1.68,1.86,3.12,2,0x1b3456,2.22)
 windowBay(4.63,1.68,3.65,3.03,2,0x427178,2.16)
 windowBay(7.17,1.68,1.16,3.03,1,0x29444c,2.16)
 windowBay(10,1.68,4.05,3.03,3,0x4b777a,2.16)
 for(const x of [1.46,1.66,6.74])box(trim,steel,x,1.22,.168,.034,.88,.052)
 box(trim,frame,1.54,3.46,.23,2.22,.094,.56)
 // Address plaque, mailbox and the split directory above the stair doors.
 box(trim,0xe1e4e9,.355,1.55,.045,.31,.25,.04)
 box(trim,steel,.355,1.18,.07,.38,.18,.11)
 box(trim,frame,.355,1.21,.135,.31,.023,.034)
 for(const y of [2.625,3.009]){
  box(trim,0xbabcc1,1.45,y,.128,1.52,.307,.034)
  box(trim,0x255786,2.298,y,.128,.171,.307,.034)
 }
 box(trim,0x404048,7.5,4.03,.34,9.91,1.01,.62)
 box(trim,frame,7.5,3.49,.35,9.94,.094,.73)
 for(const y of [3.59,4.52])box(trim,0x797c82,7.5,y,.665,9.91,.035,.043)
 // Projecting enamel colour strips wrap the shallow side returns.
 for(const [i,c] of [0xf8722e,0x018262,0xe33735].entries()){
  const y=4.28-i*.225
  for(const x of [4.19,10.81]){
   for(const dx of [-.687,.687])box(trim,c,x+dx,y,.694,1.336,.122,.094)
   box(trim,c,x<6?2.52:12.48,y,.37,.075,.122,.57)
  }
 }
 // Side return of the blue ribbon window and the white/green window film.
 function side(x,y,z,w,h,c){
  add(trim,new T.PlaneGeometry(w,h).rotateY(Math.PI/2),c,x,y,z)
 }
 side(width+.01,5.99,-1.02,2.04,3.31,frame)
 for(let i=0;i<3;i++){
  add(glass,new T.PlaneGeometry(.65,3.22).rotateY(Math.PI/2),0x355578,width+.033,5.99,-.34-i*.68)
 }
 side(width+.01,1.74,-3,5.26,3.4,frame)
 for(let i=0;i<3;i++)for(const top of [false,true]){
  side(width+.018,top?2.95:1.26,-1.27-i*1.74,1.65,top?.87:2.31,i===2?0x22735c:0xe1e6df)
 }
 // Rear downpipes and the dark slots on the school-facing wall.
 for(const x of [.25,6.74,12.08]){
  const h=x>9?9.2:11.4
  box(trim,steel,x,h/2,-depth-.05,.075,h,.075)
  box(trim,0x858889,x,h-.11,-depth-.09,.2,.23,.12)
 }
 for(const y of [6.17,9.67]){
  box(trim,frame,-.025,y,-4.48,.07,1.35,.86)
  add(glass,new T.PlaneGeometry(.77,1.26).rotateY(-Math.PI/2),0x344356,-.072,y,-4.48)
 }
 // The white privacy strip masks the base of the display windows. Through
 // the upper part, suggest shelving without placing or labelling real stock.
 for(const [x,w] of [[4.63,3.65],[10,4.05]]){
  box(trim,0xdeddd3,x,.67,-.02,w,1.05,.04)
  box(trim,0x819298,x,1.24,-.02,w,.036,.04)
  box(trim,0x343839,x,1.69,-1.64,w,3,.08)
  box(trim,0xd5e2df,x,2.9,-.64,w-.22,.054,.25)
  for(let j=0;j<3;j++){
   const y=1.18+j*.32
   box(trim,0xb6b5a9,x,y,-1.04,w-.22,.044,.42)
   for(let i=0;i<14;i++){
    const variant=Math.floor((Math.sin(117*i+34*j+x)+1)*4999)
    const c=[0xcebe89,0x769e94,0x975447,0xc4c1b2,0x805e3d][variant%5]
    const h=.14+.11*(variant%7)/6
    add(trim,new T.PlaneGeometry((w-.4)/14-.022,h),c,x+(i-6.5)*(w-.4)/14,y+.025+h/2,-.94)
   }
  }
 }
 // The blue kiosk and the three shade umbrellas are visible from the gate.
 box(trim,0x135082,3.2,1.09,.45,.74,2.07,.67)
 box(trim,0xc8cac8,3.2,1.57,.792,.66,.58,.045)
 box(trim,frame,3.2,1.25,.799,.47,.28,.05)
 box(trim,0x518aaa,3.2,1.25,.827,.36,.214,.016)
 box(trim,steel,3.2,1.065,.828,.56,.065,.167)
 box(trim,frame,3.2,.855,.789,.36,.05,.043)
 for(const x of tables){
  add(trim,new T.CylinderGeometry(.027,.038,2.38,8),frame,x,1.19,1.34)
  add(trim,new T.CylinderGeometry(.1,.96,.26,8),0x4b465c,x,2.22,1.34)
  add(trim,new T.CylinderGeometry(.044,.28,.086,8),0x39344a,x,2.39,1.34)
  add(trim,new T.CylinderGeometry(.43,.43,.055,14),0x58616d,x,.79,1.34)
  add(trim,new T.CylinderGeometry(.22,.29,.1,10),frame,x,.065,1.34)
 }
 function finish(batch,name,options){
  const mesh=new T.Mesh(mergeGeometries(batch),new T.MeshStandardMaterial({vertexColors:true,...options}))
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
  return mesh
 }
 finish(panel,'Granite',{map:granite(),roughness:.78})
 const panes=finish(glass,'Glass',{transparent:true,depthWrite:false,
  metalness:low?.06:.18,roughness:.22,envMapIntensity:1.2})
 panes.castShadow=false
 // Share the live panorama with the sky dome in both quality modes.
 const sky=scene.children.find(o=>o.material?.uniforms?.skyMap&&o.material.uniforms.duskMap)
 if(sky){
  panes.material.onBeforeCompile=s=>{
   Object.assign(s.uniforms,sky.material.uniforms)
   s.fragmentShader='uniform sampler2D skyMap,duskMap; uniform float spin,glow;\n'+s.fragmentShader
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    vec2 skyUv=equirectUv(ray)+vec2(spin,0.);
    vec3 clouds=textureLod(skyMap,skyUv,1.6).rgb;
    if(glow>0.)clouds=mix(clouds,textureLod(duskMap,skyUv+vec2(.054,0.),1.6).rgb,glow);
    float grazing=1.-abs(dot(normalize(vViewPosition),normal));
    vec3 tint=mix(vec3(.23,.31,.36),diffuseColor.rgb,.65);
    outgoingLight+=tint*clouds*(.72+grazing)*smoothstep(-.18,.06,ray.y);
    outgoingLight+=diffuseColor.rgb*(.24-.15*glow);
    diffuseColor.a=mix(diffuseColor.a,1.,grazing*grazing);
    #include <opaque_fragment>
   `)
  }
 }
 finish(trim,'Metalwork',{roughness:.57,metalness:.14})
 group.add(captions())
 for(const mesh of group.children)mesh.position.set(west,0,front)
 scene.add(group)
 return group
}
