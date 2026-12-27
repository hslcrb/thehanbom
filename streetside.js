import * as T from 'three'

// Gwonseon-ro over Seobu-ro. s is the east coordinate on the bridge
// centreline, t is signed distance normal to it (positive southwards).
const slope=.325,scale=Math.hypot(1,slope),sin=slope/scale,cos=1/scale
const axis=s=>slope*s-62.5
const lateral=(x,z)=>(z-axis(x))*cos
const along=(x,z)=>x+sin*lateral(x,z)
const first=62,last=554,west=238,east=370,half=8.35
const piers=[259,350]
const ways=new Set([1015364881,1015364882,1015364883,1015364887,1015364888,1015364889])
const clamp=T.MathUtils.clamp
export const streetsideView=[364,-43,22,2.51,-.17]

export function streetsideClear(x,z){
 if(x<first-7||x>last+7)return false
 return Math.abs(lateral(x,z))<half+4
}
export function streetsideBlocked(x,z){
 if(!streetsideClear(x,z))return false
 const s=along(x,z),t=Math.abs(lateral(x,z))
 if(s<first||s>last)return false
 // On the cross street the deck is well above ground. Only the piers
 // obstruct travel. Both sit outside the Seobu-ro mobile lanes.
 if(s>west&&s<east)return t<1.05&&piers.some(p=>Math.abs(s-p)<1.35)
 return Math.abs(t-half)<.55||t<.46
}
export function streetsideWalkBlocked(x,z){
 if(!streetsideClear(x,z))return false
 const s=along(x,z)
 return s>=first&&s<=last&&(s<=west||s>=east)&&Math.abs(lateral(x,z))<half+.55
}

// Smooth vertical transitions to and from the sampled ground. Preserve the
// original terrain at both ends and keep the deck flat across the junction.
function blend(s){
 const u=clamp(Math.min((s-first)/(west-first),(last-s)/(last-east)),0,1)
 return u*u*(3-2*u)
}
const deckHeight=height=>height(302,axis(302))+7.45
const headroom=1.97 // 1.56 m girder plus room for the camera near plane
function rise(x,z,height){
 return blend(along(x,z))*(deckHeight(height)-height(x,z))
}

// Clearance of the whole sight line, including long portrait-mode booms
// whose two endpoints can both be outside the deck. Test in bridge axes.
function spanGap(x,z,u,v){
 const a=along(x,z),b=along(u,v),l=lateral(x,z),r=lateral(u,v)
 return Math.max((west-Math.max(a,b))*scale,(Math.min(a,b)-east)*scale,
  Math.min(l,r)-half,-Math.max(l,r)-half)-1
}
export function underpassCameraHeight(height,x,z,u,v,wanted){
 const gap=spanGap(x,z,u,v)
 if(gap>=80)return wanted
 const limit=deckHeight(height)-headroom
 if(wanted<=limit)return wanted
 // Ease the camera down before entry, and recover the requested pitch
 // without overwriting the user's zoom or rotation settings.
 const fade=40+Math.min(40,wanted-limit)
 return T.MathUtils.lerp(limit,wanted,T.MathUtils.smoothstep(gap,0,fade))
}
// Track the car centre once per frame, not the heading of each tyre.
// Only a spawn in the shared footprint needs a direction to pick a road.
export function overpassDriver(height){
 let active=false,upper=false
 const deck=deckHeight(height)
 function track(car){
  const spawn=!active
  active=true
  const {x,z}=car,s=along(x,z)
  if(s<first||s>last||Math.abs(lateral(x,z))>half)upper=false
  else if(s<=west||s>=east)upper=true
  else if(spawn)upper=Math.abs(sin*Math.cos(car.yaw)+cos*Math.sin(car.yaw))>.78
 }
 function reset(car){
  active=false;upper=false
  if(car)track(car)
 }
 function blocked(x,z){
  if(!active||!streetsideClear(x,z))return false
  const s=along(x,z),t=Math.abs(lateral(x,z))
  if(s<first||s>last)return false
  if(upper)return t>=half-.42||t<.44
  // A ground-level car can enter an approach at its low end. Prevent
  // turning into the solid abutment from the street below the span.
  return t<half+.4&&((s>first+5&&s<=west)||(s>=east&&s<last-5))
 }
 function surface(x,z){
  const ground=height(x,z)
  return upper?ground+blend(along(x,z))*(deck-ground):ground
 }
 function ceiling(x,z){
  return !upper&&spanGap(x,z,x,z)<=0?deck-headroom:Infinity
 }
 return {track,reset,surface,blocked,ceiling,get upper(){return upper}}
}
export function streetsideLift(x,z,id,height){
 return ways.has(id)?rise(x,z,height):0
}
export function aboveJunction(p){
 return p.x>230&&p.x<380&&ways.has(p.part?.id)&&along(p.x,p.z)>west&&along(p.x,p.z)<east
}
export function separateLevels(a,b){
 // Consecutive cars on the same ramp share the same surface even when
 // the leading car has already entered the span over the intersection.
 return (aboveJunction(a)&&!ways.has(b.part?.id))||(aboveJunction(b)&&!ways.has(a.part?.id))
}

// One-way lane masks assume 11 m per carriageway. The mapped deck is
// narrower, so put through traffic in the actual inner lane on the deck.
// Return to the normal traffic network before the approaches merge.
export function deckLane(p){
 if(!ways.has(p.part.id)||p.x<30||p.x>615)return p
 const s=along(p.x,p.z)
 const t=2.35*Math.sign(p.dx)
 const shift=(t-lateral(p.x,p.z))*clamp(Math.min((s-30)/32,(612-s)/58),0,1)
 p.x-=sin*shift;p.z+=cos*shift
 return p
}

export function streetside(scene,height,low=false){
 const root=new T.Group()
 root.position.set(302,height(302,axis(302)),axis(302))
 root.name='권선구청고가차도'
 root.userData.bulbs=[]
 const xyz=[],rgb=[],indices=[],color=new T.Color()
 function point(s,t,y=0,ground=false){
  const x=s-sin*t,z=axis(s)+cos*t
  const h=height(x,z)+(ground?0:rise(x,z,height))
  return new T.Vector3(x,h+y,z).sub(root.position)
 }
 function quad(a,b,c,d,tint){
  const i=xyz.length/3
  indices.push(i,i+1,i+2,i,i+2,i+3)
  color.set(tint)
  for(const v of [a,b,c,d]){
   xyz.push(v.x,v.y,v.z)
   rgb.push(color.r,color.g,color.b)
  }
 }
 function strip(a,b,l,r,y,tint){
  quad(point(a,l,y),point(b,l,y),point(b,r,y),point(a,r,y),tint)
 }
 function wall(a,b,t,lo,hi,tint){
  quad(point(a,t,lo),point(b,t,lo),point(b,t,hi),point(a,t,hi),tint)
 }
 function slab(a,b,l,r,y,h,tint){
  strip(a,b,l,r,h,tint)
  for(const u of [l,r])wall(a,b,u,y,h,tint)
  for(const s of [a,b])quad(point(s,l,y),point(s,r,y),point(s,r,h),point(s,l,h),tint)
 }
 const concrete=0xb7b6ab,dark=0x747777,steel=0x84989c,edge=0xd9d9ca
 const road=[],uv=[],idx=[]
 const span=last-first,steps=246
 for(let i=0;i<steps;i++){
  const a=first+span*i/steps,b=first+span*(i+1)/steps
  const open=a>=west&&b<=east
  // Face the pavement upwards so that normal bias moves the shadow
  // receiver off the surface instead of into it at low sun angles.
  for(let j=0;j<4;j++){
   const l=(j-2)*4.2,r=l+4.2,i=road.length/3
   for(const [s,t] of [[a,l],[a,r],[b,r],[b,l]]){
    const p=point(s,t,.042)
    road.push(p.x,p.y,p.z)
    uv.push(s*scale/11,t/11)
   }
   idx.push(i,i+1,i+2,i,i+2,i+3)
  }
  // White broken lane lines and yellow median edges.
  for(const d of [-1,1]){
   const band=(l,r,h,c)=>strip(a,b,d*l,d*r,h,c)
   band(.48,.62,.071,0xebad2e)
   band(7.51,7.66,.071,0xe1dfcf)
   if(i%5<2)band(4.01,4.16,.071,0xe3e1d4)
   // Continuous curb and a narrow bevel below the safety screen.
   band(7.94,8.39,.87,edge)
   wall(a,b,d*7.94,.04,.87,concrete)
   wall(a,b,d*8.39,-.4,.87,0xb5bfc1)
   wall(a,b,d*8.41,-.17,.01,0x617c86)
   if(open){
    wall(a,b,d*7.35,-1.56,-.36,0x698184)
    band(0,8.4,-.39,0x686d68)
    band(0,7.35,-1.56,0x5b6160)
    if(i%4===0)wall(a,a+.16,d*7.38,-1.54,-.41,dark)
   }else{
    const t=d*8.25
    quad(point(a,t,-.34),point(b,t,-.34),point(b,t,-.22,true),point(a,t,-.22,true),i%3?0xb2b7b1:0xacb2ad)
    if(i%2===0)quad(point(a,t+d*.015,-.34),point(a+.055,t+d*.015,-.34),
     point(a+.055,t+d*.015,-.22,true),point(a,t+d*.015,-.22,true),0x787f7e)
   }
   wall(a,b,d*.265,0,.74,concrete)
   if(i%6===0)wall(a,a+.31,d*.28,.48,.66,0xfac559)
  }
  strip(a,b,-.265,.265,.74,edge)
 }
 for(const s of [west,east]){
  quad(point(s,-half,-.34),point(s,half,-.34),point(s,half,-.2,true),point(s,-half,-.2,true),0x888d89)
 }
 for(const s of piers){
  // Flared crossheads and dark bearing pads between concrete and girder.
  for(const d of [-1,1]){
   const corner=(k,t,h,g=false)=>point(s+k,t,h,g)
   const a=corner(d*1.05,-.8,-.1,true),b=corner(d*1.05,.8,-.1,true)
   const c=corner(d*1.05,.8,-3),e=corner(d*1.05,-.8,-3)
   quad(a,b,c,e,concrete)
   quad(c,e,corner(d*1.05,-6.5,-2.05),corner(d*1.05,6.5,-2.05),0xafafa4)
   quad(corner(-1.05,d*.8,-.1,true),corner(1.05,d*.8,-.1,true),
    corner(1.05,d*.8,-3),corner(-1.05,d*.8,-3),concrete)
   quad(corner(-1.05,d*.8,-3),corner(1.05,d*.8,-3),corner(1.05,d*6.5,-2.05),corner(-1.05,d*6.5,-2.05),dark)
   slab(s-.6,s+.6,d*4-.62,d*4+.62,-1.88,-1.55,0x40474b)
  }
  slab(s-1.05,s+1.05,-6.5,6.5,-2.06,-1.84,concrete)
 }
 const screenXYZ=[],screenUV=[],screenIndex=[]
 for(const d of [-1,1]){
  const t=d*8.16
  for(let s=first;s<last;s+=4){
   const i=screenXYZ.length/3
   for(const v of [point(s,t,.87),point(s+4,t,.87),point(s+4,t,2.28),point(s,t,2.28)])screenXYZ.push(v.x,v.y,v.z)
   screenUV.push(0,0,4,0,4,1.4,0,1.4)
   screenIndex.push(i,i+1,i+2,i,i+2,i+3)
   wall(s,s+4,t,2.26,2.34,steel)
   wall(s,s+4,t,1.48,1.535,steel)
   slab(s-.045,s+.045,t-.048,t+.048,.87,2.34,steel)
  }
  for(let s=first+16;s<last;s+=34){
   // Tapered poles with inward-facing, upturned lamp arms.
   const r=(a,b)=>point(s,t+d*a,b)
   quad(r(-.123,.89),r(.123,.89),r(.06,9.25),r(-.06,9.25),steel)
   wall(s-.077,s+.077,t,.89,9.25,steel)
   quad(r(0,8.2),r(-1.05,8.92),r(-1,9.04),r(0,8.35),steel)
   quad(r(-1.05,8.92),r(-2.14,9.11),r(-2.14,9.24),r(-1,9.04),steel)
   slab(s-.17,s+.17,t-d*2.61,t-d*1.75,9.09,9.23,dark)
   root.userData.bulbs.push(point(s,t-d*2.185,9.06).add(root.position))
   strip(s-.14,s+.14,t-d*2.55,t-d*1.82,9.08,0xffedbc)
  }
 }
 function add(name,coords,idx,material,key,attr,size){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute(key,new T.Float32BufferAttribute(attr,size))
  g.setIndex(idx);g.computeVertexNormals()
  const m=new T.Mesh(g,material)
  m.name=name;m.receiveShadow=true;m.castShadow=!material.transparent
  root.add(m)
 }
 const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.86})
 add('권선로 상판과 교각',xyz,indices,material,'color',rgb,3)
 const tar=new T.TextureLoader().load('/asphalt_02.jpg')
 tar.colorSpace=T.SRGBColorSpace
 tar.wrapS=tar.wrapT=T.RepeatWrapping
 tar.anisotropy=low?2:4
 add('권선로 아스팔트',road,idx,new T.MeshStandardMaterial({map:tar,roughness:.92}),'uv',uv,2)
 const grid=new Uint8Array(64*64*4)
 for(let i=0;i<4096;i++)grid[4*i+1]=i%8===0||Math.floor(i/64)%8===0?207:0
 const mask=new T.DataTexture(grid,64,64)
 mask.wrapS=mask.wrapT=T.RepeatWrapping
 mask.generateMipmaps=true
 mask.minFilter=T.LinearMipmapLinearFilter
 mask.magFilter=T.LinearFilter
 mask.needsUpdate=true
 const screen=new T.MeshLambertMaterial({color:0x609585,side:T.DoubleSide,transparent:true,
  alphaMap:mask,opacity:.84,depthWrite:false,forceSinglePass:true})
 add('권선로 방호망',screenXYZ,screenIndex,screen,'uv',screenUV,2)
 scene.add(root)
 return root
}
