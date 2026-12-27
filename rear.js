import * as T from 'three'
import {fleet} from './traffic-car.js'

// Gwonseon-ro 175, 177, 179. Ground plans are estimates with the registered
// footprint areas. Roof heights are relative to each building's own grade.
const x0=156.75,z0=-76.45,yaw=.16,c=Math.cos(yaw),s=Math.sin(yaw)
const lots=[
 {name:'예스빌딩',x:-22,z:-6.45,w:12.6,d:238.68/12.6,h:16},
 {name:'루미너스빌딩',x:.7,z:.25,w:11.8,d:239.05/11.8,h:15.82},
 {name:'도담빌딩',x:15.88,z:3.45,w:14.4,d:386.84/14.4,h:15.9}
]
// Parallel to the eastern access aisle, then the smaller front bays.
// Occupancy is illustrative. Cars point down local −Z unless turned.
const rows=[
 [33,-12.2,11,true,[0,2,3,5,6,9]],
 [-25.7,8.4,4,false,[1]],
 [-3.1,15.8,4,false,[0,3]],
 [10.62,22.8,5,false,[0,3]]
]
const cars=[]
for(const [u,v,count,across,occupied] of rows){
 for(const i of occupied){
  const side=(i%3===0?-1:1)
  cars.push({x:u+(across?0:i*2.54),z:v+(across?i*2.54:0),
   dx:across?side:0,dz:across?0:side,alpha:1,tint:(i+cars.length)%6,s:0})
 }
}
export const rearView=[140,-25,9.4,-.31,-.05]
function local(x,z){
 return [(x-x0)*c-(z-z0)*s,(x-x0)*s+(z-z0)*c]
}
export function rearClear(x,z){
 if(Math.abs(x-x0)>47||Math.abs(z-z0)>68)return false
 const [u,v]=local(x,z)
 return u>=-34&&u<=36.5&&v>=-20&&v<46+.50*u
}
export function rearBlocked(x,z){
 if(Math.abs(x-x0)>41||Math.abs(z-z0)>31)return false
 const [u,v]=local(x,z)
 return lots.some(b=>Math.abs(u-b.x)<b.w/2+.32&&Math.abs(v-b.z)<b.d/2+.32)||
  cars.some(p=>Math.abs(p.x-u)<(p.dx?2.39:1.11)&&Math.abs(p.z-v)<(p.dx?1.11:2.39))
}

// Separate the coarse flecks in the cut stone from the fine aggregate in
// the yard. One repeating sample for each material, no external image.
function grain(stone){
 const n=128,a=new Uint8Array(n*n*4)
 let seed=911
 for(let i=0;i<n*n;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  const edge=stone&&(i%n===0||i%8192<n)
  const value=edge?89:150+(seed>>>25)*.81
  a.set([value,value,value,255],4*i)
 }
 const map=new T.DataTexture(a,n,n)
 map.generateMipmaps=true
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.anisotropy=4;map.needsUpdate=true
 return map
}

// The overhead image shows a shared strip of paved frontage and a long
// aisle on the east. Follow the DEM under every bay and its painted lines.
function paving(group,grade){
 const pos=[],uv=[],rgb=[],idx=[],t=new T.Color()
 // Divide a convex patch at the DEM cell edges, including the diagonal
 // (x+z) used by terrain(). Every triangle then lies in a single slope.
 function split(points,axis){
  const offsets=points.map(axis),a=Math.min(...offsets),b=Math.max(...offsets)
  const cut=40*Math.ceil((a+1e-6)/40)
  if(cut>=b-1e-6)return [points]
  const left=[],right=[]
  for(let i=0;i<points.length;i++){
   const next=(i+1)%points.length,d=offsets[i]-cut,e=offsets[next]-cut
   if(d<=0)left.push(points[i])
   if(d>=0)right.push(points[i])
   if(d*e<0){
    const v=points[i].map((n,k)=>n+(points[next][k]-n)*d/(d-e))
    left.push(v);right.push(v)
   }
  }
  return [left,...split(right,axis)]
 }
 const X=([u,v])=>x0+c*u+s*v,Z=([u,v])=>z0-s*u+c*v
 function strip(color,x,z,w,d,lift,slope=0){
  let patches=[[[x,z],[x,z+d],[x+w,z+d+slope*w],[x+w,z]]]
  for(const axis of [X,Z,p=>X(p)+Z(p)])patches=patches.flatMap(p=>split(p,axis))
  t.setHex(color)
  for(const patch of patches){
   const first=pos.length/3
   for(const [a,b] of patch){
    const shade=.93+.09*Math.sin(a*.43+b*.21)+.05*Math.cos(a*1.51-b*.76)
    pos.push(a,grade(a,b)+lift,b)
    uv.push(a/3,b/3)
    rgb.push(t.r*shade,t.g*shade,t.b*shade)
   }
   for(let i=2;i<patch.length;i++)idx.push(first,first+i-1,first+i)
  }
 }
 // The southern margin angles away from the buildings alongside the road.
 strip(0x68686a,-33,-18.6,69,44.5,.032,.50)
 // Coloured pavers at the film showroom and stationery shop.
 strip(0xaf8170,-29.5,2.85,14.5,1.83,.068)
 strip(0xb37860,-6.1,10.18,13.34,1.9,.068)
 strip(0xc4c2b8,8,16.5,15.14,2.57,.068)
 // Grass margins are visible in the west showroom and east restaurant views.
 strip(0x7b8c48,8.1,29.3,14.9,16.3,.061,.50)
 strip(0x998b55,-30.5,17.1,12.4,7.75,.061,.50)
 for(const [x,z] of [[-30.5,17.1],[8.1,29.3]]){
  strip(0xabaa9f,x,z,x<0?12.4:14.9,.185,.088)
 }
 // Checkerboard at the right of the restaurant and adjacent car park.
 strip(0xb9b9b1,23.1,16.8,1.65,34,.067)
 for(let i=0;i<51;i++)strip(0x7e8383,23.1+.55*(i%3),16.8+.66*i,.55,.66,.088)
 for(const [u,v,count,across] of rows){
  for(let k=0;k<=count;k++){
   const a=(k-.5)*2.54
   if(across)strip(0xe0e0d8,u-2.48,v+a,4.96,.099,.061)
   else strip(0xe0e0d8,u+a,v-2.48,.099,4.96,.061)
  }
  if(across)strip(0xe0e0d8,u+2.44,v-1.27,.10,2.54*count,.061)
  else strip(0xe0e0d8,u-1.27,v-2.48,2.54*count,.10,.061)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map:grain(false),vertexColors:true,roughness:.92}))
 mesh.name='권선로 주차면'
 mesh.receiveShadow=true
 group.add(mesh)
}

// The planted strip across the first row of cars is visible in the
// restaurant photographs. Each branch uses one quadrant of our leaf atlas.
function shrubs(group,grade,low){
 const map=new T.TextureLoader().load('/leaf-cluster.webp')
 map.colorSpace=T.SRGBColorSpace
 const pos=[],uv=[],rgb=[],idx=[]
 const tint=new T.Color()
 let seed=613
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(const [u,v,r] of [[9.3,30.5,.91],[10.6,30.7,.66],[19.3,30.5,.56],[21.7,30.1,.94],
    [22.2,35.2,.66],[18,39.4,.53],[-20.4,18.1,.59],[-27.9,18.2,.83]]){
  const base=grade(u,v)
  for(let i=0;i<(low?16:33);i++){
   const a=i*2.4+random()*.43,x=Math.cos(a),z=Math.sin(a)
   const rise=.34+.73*random(),len=r*(.91+.42*random()),out=1.2-.71*rise
   const first=pos.length/3
   tint.set(i%4?0x84933a:0x667841).multiplyScalar(.56+.71*random())
   for(let j=0;j<4;j++){
    const t=j>>1,w=(j%2-.5)*.93
    const y=len*(.05+rise*t+z*w*.39)
    pos.push(u+len*(out*x*t-w*z),base+y,v+len*(out*z*t+w*x))
    uv.push(((i&1)+j%2)*.5,(((i>>1)&1)+t)*.5)
    const b=.49+t*.67
    rgb.push(tint.r*b,tint.g*b,tint.b*b)
   }
   idx.push(first,first+1,first+2,first+2,first+1,first+3)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.32}))
 mesh.name='주차장 가장자리 관목'
 mesh.castShadow=mesh.receiveShadow=true
 group.add(mesh)
}

function frontage(group,grade,low){
 const stone=[],glass=[],metal=[]
 const frame=0x2a3039,rail=0x535359,steel=0x989497
 const unit=new T.BoxGeometry(),tint=new T.Color()
 const {position:p,normal:n}=unit.attributes
 // Build each material in a single indexed batch. Local +Z is toward the
 // street, side walls have an independent axis for the window reveals.
 function box(batch,color,x,y,z,w,h,d){
  tint.set(color)
  for(let i=0;i<p.count;i++){
   const a=x+p.getX(i)*w,b=y+p.getY(i)*h,e=z+p.getZ(i)*d
   const shade=batch===glass&&p.getY(i)<0 ? .57 : 1
   batch.push(a,b,e,n.getX(i),n.getY(i),n.getZ(i),
    tint.r*shade,tint.g*shade,tint.b*shade,(n.getX(i)?e:a)/1.24,(n.getY(i)?e:b)/1.24)
  }
 }
 function finish(batch,name,opts){
  const geom=new T.BufferGeometry()
  const v=new T.InterleavedBuffer(new Float32Array(batch),11)
  for(const [name,size,offset] of [['position',3,0],['normal',3,3],['color',3,6],['uv',2,9]]){
   geom.setAttribute(name,new T.InterleavedBufferAttribute(v,size,offset))
  }
  const index=[]
  for(let offset=0;offset<v.count;offset+=p.count){
   for(const i of unit.index.array)index.push(offset+i)
  }
  geom.setIndex(index)
  const mesh=new T.Mesh(geom,new T.MeshStandardMaterial({vertexColors:true,...opts}))
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=true
  group.add(mesh)
 }
 const labels=[]
 for(const [k,{x,z,w,d,h}] of lots.entries()){
  const base=grade(x,z),front=z+d/2
  const wall=k===2?0xb5b3b0:0xbabbbb
  const edge=k===2?12.36:h
  const body=(batch,color,u,y,v,width,height,depth)=>box(batch,color,x+u,base+y,z+v,width,height,depth)
  // The foundation extends below the low corner, the upper floors stay level.
  body(stone,wall,0,(edge-1)/2,0,w,edge+1,d)
  body(stone,0x6a6970,0,-.20,0,w+.052,1.48,d+.052)
  // An upper floor recessed behind the three-storey restaurant face.
  const setback=k===2?8.8:0
  if(setback){
   body(stone,wall,0,(h+edge)/2,-setback/2,w,h-edge,d-setback)
   body(metal,rail,0,edge+.03,d/2-setback/2,w,.075,setback)
  }
  const length=d-setback
  body(metal,0x898c8a,0,h+.013,-setback/2,w-.2,.038,length-.2)
  // Thin rooftop rails and the stair enclosure are visible in the aerial view.
  for(const dir of [-1,1]){
   const v=(dir*length-setback)/2
   body(metal,rail,0,h+.58,v,w,.045,.039)
   body(metal,rail,dir*w/2,h+.58,-setback/2,.04,.045,length)
   for(let j=0;j<=8;j++){
    body(metal,rail,w*(j/8-.5),h+.31,v,.032,.62,.032)
    body(metal,rail,dir*w/2,h+.31,length*(j/8-.5)-setback/2,.032,.62,.032)
   }
  }
  body(stone,wall,w*.28,h+.79,k===0?2.7:-d*.22,2.8,1.58,3.45)
  body(metal,rail,w*.28,h+1.61,k===0?2.7:-d*.22,2.93,.08,3.57)
  // Face 0 looks south. The street photograph also resolves west and east returns.
  function face(side,material,col,u,y,out,width,height,thickness){
   if(side===0)body(material,col,u,y,d/2+out,width,height,thickness)
   else body(material,col,side*(w/2+out),y,-side*u,thickness,height,width)
  }
  function window(side,u,y,width,height,count,shade,sill=.52,offset=0){
   const plane=(mat,col,v,a,b,m,n,t)=>face(side,mat,col,v,a,b+offset,m,n,t)
   plane(metal,frame,u,y,.05,width+.09,height+.085,.107)
   const pitch=width/count
   for(let j=0;j<count;j++){
    const v=u+(j+.5-count/2)*pitch
    const color=(j+k)%4===2&&y>4?0x7293a6:shade
    plane(glass,color,v,y,.108,pitch-.051,height-.056,.026)
    if(j)plane(metal,frame,v-pitch/2,y,.124,.048,height,.046)
   }
   if(sill)plane(metal,frame,u,y-height/2+sill,.132,width,.052,.047)
   plane(metal,rail,u,y-height/2-.05,.091,width+.14,.054,.21)
  }
  const blue=k===1?0x24416b:0x5281af
  for(let level=1;level<=3;level++){
   const y=[0,6.38,10.11,13.9][level]
   const inset=level===3?setback:0
   if(k===0){
    if(level===3){
     for(const t of [-3.72,-.41])window(0,t,y,1.87,1.54,2,blue,.35)
     window(0,-5.49,y,.57,1.51,1,blue,0)
    }else window(0,-1.73,y,7.45,2.11,5,blue)
    window(0,3.39,y,.86,1.84,1,blue,.76)
   }else if(k===1){
    for(const a of [-3.51,0,3.51])window(0,a,y,2.97,2.33,3,blue,.61)
   }else{
    window(0,-2.93,y,7.12,2.08,6,blue,.58,-inset)
    window(0,4.01,y,4.86,2.08,5,blue,.58,-inset)
   }
   for(const side of [-1,1]){
    const length=d-inset
    if(level===3&&k===0){
     for(let j=0;j<4;j++)window(side,(j-1.5)*3.86,y,j===2?3.28:1.46,1.76,2,blue,.44)
    }else{
     const spans=k===0?1:3
     const pitch=(length-1.45)/spans
     for(let j=0;j<spans;j++)window(side,side*inset/2+(j+.5-spans/2)*pitch,y,pitch-.54,2.05,Math.round(pitch/1.46),blue)
    }
   }
  }
  // Storefronts. Keep the door handles and glazing clear of the delivery apron.
  const tint=k===2?0x827c6e:0x345260
  if(k===0){
   window(0,-1.84,2.25,7.49,3.34,5,tint,2.39)
   window(0,3.57,1.95,1.62,2.71,2,tint,2.27)
   face(0,metal,steel,.75,4.11,.59,10.32,.14,1.25)
   face(0,metal,0xe5e4df,4.93,10.4,.11,1.38,10.95,.19)
   labels.push([x+4.93,base+10.4,front+.214,1.2,9.83,0])
  }else if(k===1){
   for(const a of [-3.51,0,3.51])window(0,a,2.13,3.31,3.12,2,tint,2.37)
   face(0,stone,0x93918b,0,4.03,.16,w,.78,.34)
   face(0,metal,0x2b3347,0,11.935,.107,6.29,.19,.16)
   labels.push([x,base+11.99,front+.196,6.61,1.08,1])
  }else{
   for(const a of [-3.28,3.28]){
    window(0,a,2.17,6.18,3.22,5,tint,2.27)
    face(0,metal,0x3c4d3c,a,3.89,.5,6.28,.94,1.07)
    face(0,metal,0x293429,a,3.41,.94,6.32,.12,.24)
    labels.push([x+a,base+3.87,front+1.057,2.57,.49,2])
   }
   face(0,metal,0x234d3d,3.28,7.99,.113,5.95,.29,.17)
   labels.push([x+3.28,base+8.18,front+.215,5.91,1.14,2])
  }
  for(const side of [-1,1]){
   for(const f of [-1,1])window(side,f*d*.23,2.17,d*.44,3.1,6,tint,2.33)
   if(k===2)face(side,metal,0x3c4d3c,-side*(d/2-4.52),3.87,.32,8.69,.91,.68)
  }
  // Projecting lights over the awnings and the glazed corner posts.
  if(k===2){
   for(const u of [-6.24,-.34,.34,6.24]){
    face(0,metal,frame,u,4.64,.31,.064,.063,.58)
    face(0,metal,steel,u,4.6,.58,.26,.10,.18)
   }
   for(const u of [-6.81,0,6.81])face(0,stone,0x68686c,u,2.37,.136,.42,4.41,.34)
  }
  if(k===0)face(-1,metal,rail,1.35,15.23,.164,7.28,.68,.19)
  const door=k===0?3.57:k===1?0:-1.44
  for(const dir of [-1,1])face(0,metal,steel,door+dir*.13,1.69,.199,.045,.81,.059)
 }
 finish(stone,'외장석',{map:grain(true),roughness:.83})
 finish(glass,'창 유리',{metalness:low ? .09 : .52,roughness:.27,envMapIntensity:1.34})
 finish(metal,'창틀과 차양',{metalness:.18,roughness:.62})
 group.add(lettering(labels))
}

function lettering(labels){
 const canvas=document.createElement('canvas')
 canvas.width=768;canvas.height=768
 const ctx=canvas.getContext('2d')
 ctx.font='900 90px sans-serif'
 ctx.textBaseline='middle';ctx.textAlign='center'
 ctx.fillStyle='#35384c'
 for(const [i,v] of [...'삼성인테리어필름'].entries())ctx.fillText(v,64,48+i*96,115)
 ctx.lineWidth=8;ctx.strokeStyle='#161a24';ctx.fillStyle='#f6f5ea'
 for(const [i,name] of ['신영문구유통','일호점미역'].entries()){
  ctx.strokeText(name,448,64+i*128,614)
  ctx.fillText(name,448,64+i*128,614)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 const pos=[],uv=[],idx=[]
 for(const [x,y,z,w,h,i] of labels){
  const j=pos.length/3
  pos.push(x-w/2,y-h/2,z,x+w/2,y-h/2,z,x-w/2,y+h/2,z,x+w/2,y+h/2,z)
  for(let k=0;k<4;k++){
   const a=k%2,b=k>>1
   uv.push(i?(1+5*a)/6:a/6,i?1-(i-b)/6:b)
  }
  idx.push(j,j+1,j+2,j+2,j+1,j+3)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx);g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({map,alphaTest:.33,roughness:.68}))
 mesh.name='상가 간판'
 mesh.receiveShadow=true
 return mesh
}

export function rear(scene,height,low=false){
 const group=new T.Group(),y0=height(x0,z0)
 group.position.set(x0,y0,z0)
 group.rotation.y=yaw
 group.name='권선로 175·177·179'
 const grade=(a,b)=>height(x0+c*a+s*b,z0-s*a+c*b)-y0
 paving(group,grade)
 frontage(group,grade,low)
 shrubs(group,grade,low)
 fleet(group,cars.length,(a,b)=>grade(a,b)+.034)(cars,false)
 scene.add(group)
 return group
}
