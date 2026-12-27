import * as T from 'three'

// Vegetable rows, allotments, poppies, lotus, grain and lower early-season cover.
// Rows and individual plants share a colour family at both levels of detail.
const hues=[0x729438,0x6a963b,0x799133,0x89aa40,0xb3ae5b,0x849650]
const heights=[.29,.36,.47,.4,.64,.15]
const colour=k=>new T.Color(hues[k])
function noise(i){
 const x=Math.imul(i^i>>>16,0x45d9f3b)
 return ((Math.imul(x^x>>>16,0x45d9f3b)>>>0)%65536)/65536
}

function cropMap(){
 const w=256,h=64,bytes=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x
  const u=x/4,v=y/4
  const centre=Math.cos(u*Math.PI/2+.5*Math.sin(v*Math.PI/2))*.5+.5
  const leaves=noise(i)*.29+.56+.11*centre+.09*Math.cos(v*Math.PI)
  bytes.set([255*leaves,255*leaves,255*leaves,255].map(a=>Math.min(255,a)),4*i)
 }
 const map=new T.DataTexture(bytes,w,h)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.magFilter=T.LinearFilter
 map.minFilter=T.LinearMipmapLinearFilter
 map.generateMipmaps=true
 map.needsUpdate=true
 return map
}

// Raised strips follow the same terrain function as the camera. Keep a
// continuous texture coordinate over the ridgeline, even on sloping fields.
function beds(tile,height,material){
 const pos=[],rgb=[],uv=[],indices=[]
 for(const {x,z,dx,dz,len,k,seed} of tile.rows){
  const n=Math.ceil(len/(k===5?10:7))
  const half=k===3?.89:k===1?.79:.88
  const tint=colour(k).multiplyScalar(.76+.39*noise(seed))
  if(k===2)tint.lerp(new T.Color(0xd74a2e),.56)
  if(k===3)tint.setHex(0x41645d)
  const rise=k===3?.045:heights[k]*(.55+noise(seed+431)*.31)
  for(let i=0;i<=n;i++){
   const d=len*i/n,u=x+dx*d,v=z+dz*d
   for(let j=-1;j<=1;j++){
    const width=half*(k===3?1:.83+.23*noise(seed+i*17+j))
    const a=u-j*width*dz,b=v+j*width*dx
    const c=k===3?.84:j?.45+.35*noise(seed+i):.87+.34*noise(seed-i)
    pos.push(a,height(a,b)+(k===3?.05:j?.016:rise*(.82+.41*noise(seed+i))),b)
    uv.push(d/6,(j+1)*.5)
    rgb.push(tint.r*c,tint.g*c,tint.b*c)
   }
   if(i){
    const a=pos.length/3-6
    for(let j=a;j<a+2;j++)indices.push(j,j+1,j+3,j+3,j+1,j+4)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 const m=new T.Mesh(g,material)
 m.name='밭이랑'
 m.receiveShadow=true
 return m
}

function foliage(){
 // Curled leaf fans, modelled in local coordinates around each crown.
 const p=[],c=[]
 for(let j=0;j<6;j++){
  const a=2.4*j,dx=Math.cos(a),dz=Math.sin(a)
  const rise=.55+noise(j+154)*.57
  const point=(l,w,y)=>[l*dx-w*dz,y,l*dz+w*dx]
  const root=point(0,0,0),left=point(.49,-.36,rise*.89)
  const tip=point(.86,0,rise*.92),right=point(.49,.36,rise*.87)
  const mid=point(.49,0,rise*1.1)
  p.push(...root,...left,...mid,...mid,...left,...tip,
         ...tip,...right,...mid,...mid,...right,...root)
  for(const s of [.25,.78,1,1,.78,.96,1.03,.65,1.02,1.02,.65,.25])c.push(s,s,s*.89)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(c,3))
 g.computeVertexNormals()
 return g
}

function plantDetail(scene,height,tiles,low){
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const leaves=new T.InstancedMesh(foliage(),material,low?1250:2700)
 const blooms=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshLambertMaterial(),low?430:940)
 const tmp=new T.Object3D()
 for(const m of [leaves,blooms]){
  m.name=m===leaves?'작물 잎':'꽃'
  m.count=0;m.frustumCulled=false;m.receiveShadow=true
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(m)
 }
 const radius=low?23:34,prev=new T.Vector3(Infinity,0,0)
 return p=>{
  if(Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)<6)return
  prev.copy(p)
  leaves.count=blooms.count=0
  for(const tile of tiles.values()){
   if(Math.hypot(tile.x-p.x,tile.z-p.z)>radius+223)continue
   for(const row of tile.rows){
    const {x,z,dx,dz,len,k,seed}=row
    const along=(p.x-x)*dx+(p.z-z)*dz
    const side=(p.x-x)*dz-(p.z-z)*dx
    if(Math.abs(side)>radius||along< -radius||along>len+radius)continue
    const spacing=k===3?.43:low?.73:.61
    const tint=colour(k)
    for(let i=0;i*spacing<len;i++){
     const d=spacing*(i+.38)
     if((along-d)**2+side**2>radius*radius)continue
     const shift=(noise(seed+i)-.5)*(k===3?1.14:.74)
     const a=x+d*dx-shift*dz,b=z+d*dz+shift*dx,ground=height(a,b)
     if(Math.abs(p.y-ground)>55||leaves.count>=leaves.instanceMatrix.count)continue
     const size=heights[k]*(.77+noise(seed+51*i)*.67)
     tmp.position.set(a,ground+.055,b)
     tmp.scale.set(k===4?.18:.48,size,k===4?.18:.48)
     tmp.rotation.y=noise(seed+123*i)*6.28
     tmp.updateMatrix()
     leaves.setMatrixAt(leaves.count,tmp.matrix)
     leaves.setColorAt(leaves.count++,tint.clone().multiplyScalar(.83+.55*noise(seed+33*i)))
     if((k===2||k===3&&noise(seed+i*37)>.86)&&blooms.count<blooms.instanceMatrix.count){
      tmp.scale.set(.104,.068,.104);tmp.position.y+=size*.91
      tmp.updateMatrix()
      blooms.setMatrixAt(blooms.count,tmp.matrix)
      blooms.setColorAt(blooms.count++,new T.Color(k===2?0xec3522:0xffb9d1))
     }
    }
   }
  }
  for(const m of [leaves,blooms]){
   m.visible=m.count>0
   m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
  }
 }
}

function structures(scene,height,{tunnels,posts}){
 const vertices=[],colours=[]
 const tint=new T.Color()
 function vertex(p){
  vertices.push(p.x,p.y,p.z)
  colours.push(tint.r,tint.g,tint.b)
 }
 function block(x,y,z,w,h,d,yaw,c){
  const g=new T.BoxGeometry(w,h,d).rotateY(yaw).translate(x,y,z)
  const point=new T.Vector3()
  tint.setHex(c)
  for(const index of g.index.array)vertex(point.fromBufferAttribute(g.attributes.position,index))
  g.dispose()
 }
 // Replace neither mapped buildings nor the existing greenhouse proxies.
 // Form a curved skin with galvanised hoops and longitudinal purlins.
 for(const [x,z,a,b,w] of tunnels){
  const len=Math.hypot(a-x,b-z),dx=(a-x)/len,dz=(b-z)/len
  const stations=Math.ceil(len/3)
  const point=(d,u,h)=>new T.Vector3(x+dx*d+dz*u,height(x+dx*d,z+dz*d)+h,z+dz*d-dx*u)
  const section=(i,d,r)=>{
   const angle=i*Math.PI/8
   return point(d,r*Math.cos(angle),1.31+Math.sin(angle)*r*.76)
  }
  function sheet(p,q,r,t,c){
   tint.setHex(c)
   vertex(p);vertex(q);vertex(r);vertex(r);vertex(t);vertex(p)
  }
  for(let s=0;s<stations;s++){
   const d=s*len/stations,e=(s+1)*len/stations
   for(let j=0;j<8;j++){
    const strip=(u,v,r,c)=>sheet(section(j,u,r),section(j+1,u,r),section(j+1,v,r),section(j,v,r),c)
    strip(d,e,w*.5,j===3?0xe2e5d9:0xb4cbc9)
    strip(d,d+.093,w*.5+.035,0x646f6d)
   }
   for(const u of [-w*.5,w*.5]){
    sheet(point(d,u,-.24),point(d,u,1.31),point(e,u,1.31),point(e,u,-.24),0x68847b)
    const edge=u*1.01
    sheet(point(d,edge,.8),point(d,edge,.88),point(e,edge,.88),point(e,edge,.8),0xd9e0d5)
   }
  }
  for(const d of [0,len]){
   for(let j=0;j<8;j++){
    const p=section(j,d,w/2),q=section(j+1,d,w/2)
    sheet(p,q,q.clone().setY(point(d,0,-.24).y),p.clone().setY(point(d,0,-.24).y),0xa6bfba)
   }
   const p=point(d+(d?.07:-.07),0,.94)
   block(p.x,p.y,p.z,1.54,2.15,.1,Math.atan2(dx,dz),0x506867)
  }
 }
 for(const [x,z] of posts){
  const y=height(x,z)
  block(x,y+1.41,z,1.15,3,1.23,.25,0xc4b598)
  block(x,y+2.95,z,1.43,.21,1.52,.25,0x866d52)
  block(x,y+3.16,z,1.24,.25,1.29,.25,0xd4c6ae)
  block(x+.57,y+1.68,z-.15,.07,2.1,.38,.25,0x52341f)
 }
 if(!vertices.length)return
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 g.computeVertexNormals()
 const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.51}))
 m.name='탑동 시설재배지와 농장 입구'
 m.castShadow=m.receiveShadow=true
 scene.add(m)
 return m
}

export function farmland(scene,height,low=false,source){
 const tiles=new Map()
 let crops,facilities,material,profiles=[]
 function load(data){
  for(const [i,[,k,u,v,a,b]] of data.rows.entries()){
   const x=u/10,z=v/10,dx=(a-u)/10,dz=(b-v)/10,len=Math.hypot(dx,dz)
   const cx=Math.floor(x/256)*256+128,cz=Math.floor(z/256)*256+128
   const id=cx*128+cz/256
   if(!tiles.has(id))tiles.set(id,{x:cx,z:cz,rows:[]})
   tiles.get(id).rows.push({x,z,dx:dx/len,dz:dz/len,len,k,seed:i*713})
  }
  material=new T.MeshLambertMaterial({map:cropMap(),side:T.DoubleSide,vertexColors:true})
  facilities=structures(scene,height,data)
  for(const [x,z,a,b,w] of data.tunnels){
   const length=Math.hypot(a-x,b-z)
   profiles.push([(x+a)*.5,(z+b)*.5,(a-x)/length,(b-z)/length,length*.5+.25,w*.5+.2])
  }
  for(const [x,z] of data.posts)profiles.push([x,z,Math.cos(.25),-Math.sin(.25),.75,.78])
  crops=plantDetail(scene,height,tiles,low)
 }
 if(source)load(source)
 else fetch('/farmland.json').then(r=>{
  if(!r.ok)throw Error(r.status)
  return r.json()
 }).then(load).catch(e=>console.warn('Farm details unavailable',e))
 let lastX=Infinity,lastZ=Infinity,pending=false
 function update(p){
  if(!crops)return
  crops(p)
  if(!pending&&Math.hypot(lastX-p.x,lastZ-p.z)<34)return
  lastX=p.x;lastZ=p.z
  if(facilities)facilities.visible=Math.hypot(p.x-550,p.z+325)<2050
  const todo=[]
  for(const tile of tiles.values()){
   const visible=Math.hypot(tile.x-p.x,tile.z-p.z)<(low?910:1330)
   if(visible&&!tile.mesh)todo.push({tile,d:Math.hypot(tile.x-p.x,tile.z-p.z)})
   if(tile.mesh)tile.mesh.visible=visible
  }
  pending=todo.length>3
  for(const {tile} of todo.sort((a,b)=>a.d-b.d).slice(0,3)){
   tile.mesh=beds(tile,height,material)
   scene.add(tile.mesh)
  }
 }
 update.blocks=(x,z)=>{
  for(const [u,v,dx,dz,d,w] of profiles){
   if(Math.abs((x-u)*dx+(z-v)*dz)<=d&&Math.abs((z-v)*dx-(x-u)*dz)<=w)return true
  }
  return false
 }
 return update
}
