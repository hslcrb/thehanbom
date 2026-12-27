import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import locations from './crossings.json' with {type:'json'}

import route from './bus-route.json' with {type:'json'}

// Two GBIS platforms missing from the OSM stop extract.
const extra=route.stops.filter(row=>row.length===4)
 .map(([name,id,x,z])=>[x,z,id==='02831'?179:1800,name,id])

// Local +X points from the right curb into the road. Traffic approaches from −Z.
function fixture(kind) {
  const parts=[]
  const steel=0x879196, trim=0x596366, black=0x212627
  function piece(g,c,x,y,z=0,lens=0) {
    g.translate(x,y,z)
    const color=new T.Color(c), colors=[]
    for (let i=0;i<g.attributes.position.count;i++) colors.push(color.r,color.g,color.b)
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    if(kind==='signals'||kind==='wide') {
      g.setAttribute('lens',new T.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count).fill(lens),1))
    }
    parts.push(g)
  }
  function box(c,x,y,z,w,h,d) {
    piece(new T.BoxGeometry(w,h,d),c,x,y,z)
  }
  function pole(x,h,r) {
    piece(new T.CylinderGeometry(r*.72,r,h+.14,10),steel,x,(h-.14)/2)
    piece(new T.CylinderGeometry(r*1.45,r*1.8,.27,10),trim,x,.12)
  }
  if (kind==='stops') {
    for (const x of [-.19,.19]) pole(x,2.5,.045)
    box(steel,0,2.04,0,.72,1.06,.093)
    box(0xe7ebc7,0,2.04,0,.67,1,.105)
    box(0xa33344,0,1.87,0,.63,.62,.11)
  } else if (kind==='lights') {
    pole(0,7.9,.105)
    piece(new T.CylinderGeometry(.05,.065,2.1,8).rotateZ(-1.44),steel,1,7.96)
    box(trim,2.19,8.08,0,.92,.14,.34)
    box(0xffebbe,2.22,8,0,.77,.06,.3)
  } else {
    const span=kind==='wide'?7.35:3.82
    pole(0,6.7,.145)
    piece(new T.CylinderGeometry(.069,.098,span,10).rotateZ(-Math.PI/2),steel,span*.5,6.41)
    box(trim,.12,6.41,0,.54,.3,.26)
    for (const x of (kind==='wide'?[2.85,6.58]:[3.08])) {
      for (const side of [-1,1]) box(trim,x+side*.46,6.26,0,.048,.29,.072)
      box(black,x,5.93,0,1.39,.41,.2)
      for (let i=0;i<4;i++) {
        const dx=x+.51-i*.34
        piece(new T.CylinderGeometry(.14,.14,.045,16).rotateX(-Math.PI/2),
          [0x502529,0x533e1d,0x152927,0x18463c][i],dx,5.93,-.116,[1,2,0,3][i])
        piece(new T.CylinderGeometry(.16,.162,.235,12,1,true,-Math.PI/2,Math.PI)
          .rotateX(-Math.PI/2),black,dx,5.93,-.222)
      }
    }
  }
  return mergeGeometries(parts)
}

// Each nearby group has its own pair of road axes. Average angles modulo
// a quarter-turn, so a diagonal junction does not straddle a compass bin.
export function signalAxes(rows) {
  const axes=new Map(), unseen=new Set(rows)
  for(const first of rows) {
    if(!unseen.delete(first)) continue
    const group=[first]
    let u=0,v=0
    for(const [x,z,a] of group) {
      u+=Math.cos(a*.004);v+=Math.sin(a*.004)
      for(const row of unseen) {
        if((row[0]-x)**2+(row[1]-z)**2<60**2) {
          unseen.delete(row)
          group.push(row)
        }
      }
    }
    const bearing=Math.atan2(v,u)/4
    for(const row of group) axes.set(row,Math.cos(2*(row[2]*.001-bearing))>=0?0:1)
  }
  return axes
}

// Simulated seconds only. Lens 1 is red, 2 is amber, 3 is green.
// The third physical lens is reserved for a turn arrow and stays dark.
export function litLens(seconds) {
  const t=seconds%42
  return t<16?3:t<19?2:1
}

function signalMaterial(lit) {
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  material.onBeforeCompile=shader=>{
    shader.uniforms.litLens={value:lit}
    shader.vertexShader=`
      attribute float lens;
      attribute float signalAxis;
      uniform vec2 litLens;
      varying vec3 lampEmission;
    `+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      lampEmission=vec3(0.);
      if(lens==mix(litLens.x,litLens.y,signalAxis)) {
        if(lens==1.) lampEmission=vec3(1.,.018,.004);
        if(lens==2.) lampEmission=vec3(1.,.42,.006);
        if(lens==3.) lampEmission=vec3(.005,.95,.38);
      }
    `)
    shader.fragmentShader='varying vec3 lampEmission;\n'+shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      totalEmissiveRadiance+=lampEmission;
    `)
  }
  return material
}

// Divide a painted rectangle along EVERY terrain triangle edge it crosses,
// including the diagonal. Sloping junctions otherwise swallow the paint.
function split(points,axis) {
  const v=points.map(([x,z])=>axis===0?x:axis===1?z:x+z)
  const edge=(Math.floor(Math.min(...v)/40)+1)*40
  if (Math.max(...v)<=edge+1e-7) return [points]
  const a=[],b=[]
  for(let i=0;i<v.length;i++) {
    const j=(i+1)%v.length
    if(v[i]<=edge) a.push(points[i])
    if(v[i]>=edge) b.push(points[i])
    if ((v[i]-edge)*(v[j]-edge)<0) {
      const f=(edge-v[i])/(v[j]-v[i])
      const p=points[i].map((x,k)=>x+f*(points[j][k]-x))
      a.push(p); b.push(p)
    }
  }
  return [a,b]
}

function paintGrain() {
  // A tiny repeatable fleck pattern breaks up the gloss of fresh paint.
  const data=new Uint8Array(128*128*4)
  let seed=71
  for(let i=0;i<data.length;i+=4) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    const v=seed<85000000?89:219+(seed>>>27)
    data[i]=data[i+1]=data[i+2]=v
    data[i+3]=255
  }
  const map=new T.DataTexture(data,128,128)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function stripes(rows,height) {
  const positions=[],indices=[],uv=[]
  for (const [x,z,a,w,left=w/2,right=w/2] of rows) {
    const c=Math.cos(a*.001),s=Math.sin(a*.001)
    const depth=w>=11?2.2:1.65
    const count=Math.floor(left+right-.5)
    const start=(left-right-count+1)*.5
    for (let i=0;i<count;i++) {
      const u=start+i
      const stripe=[[-.245,-depth],[-.245,depth],[.245,depth],[.245,-depth]]
        .map(([dx,dz])=>[x+c*(u+dx)+s*dz,z-s*(u+dx)+c*dz])
      let polygons=[stripe]
      for(let axis=0;axis<3;axis++) polygons=polygons.flatMap(p=>split(p,axis))
      for(const poly of polygons) {
        const base=positions.length/3
        for(const [px,pz] of poly) {
          positions.push(px,height(px,pz)+.012,pz)
          uv.push(px/2.7,pz/2.7)
        }
        for(let j=2;j<poly.length;j++) indices.push(base,base+j-1,base+j)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Draw the mapped platform name and stop reference only at reading distances.
function label([x,z,a,name,ref],height) {
  const canvas=document.createElement('canvas')
  canvas.width=256; canvas.height=384
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#e7ebc7';ctx.fillRect(0,0,256,384)
  ctx.fillStyle='#222c31';ctx.fillRect(91,19,74,62)
  ctx.fillRect(96,78,11,9);ctx.fillRect(149,78,11,9)
  ctx.fillStyle='#eef3d9';ctx.fillRect(97,26,62,33)
  ctx.fillRect(99,66,10,7);ctx.fillRect(147,66,10,7)
  ctx.fillStyle='#212627';ctx.textAlign='center';ctx.font='bold 32px sans-serif'
  ctx.fillText('버스 BUS',128,124)
  ctx.fillStyle='#aa3546';ctx.fillRect(6,136,244,242)
  ctx.fillStyle='#fff';ctx.font='bold 36px sans-serif'
  ctx.fillText(name,128,218,224)
  ctx.fillRect(20,246,216,2)
  ctx.font='bold 40px sans-serif';ctx.fillText(ref,128,314,220)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const face=new T.PlaneGeometry(.665,1).translate(0,0,.058)
  const g=mergeGeometries([face,face.clone().rotateY(Math.PI)])
  const m=new T.Mesh(g,new T.MeshLambertMaterial({map}))
  m.position.set(x,height(x,z)+2.04,z);m.rotation.y=a*.001
  return m
}

export function streetscape(scene,height,low) {
  const group=new T.Group()
  group.name='Suwon streetscape'
  scene.add(group)
  const radius=low?158:214, cells=new Map(), labels=new Map()
  for(const [kind,rows] of Object.entries({...locations,stops:[...locations.stops,...extra]})) {
    for(const row of rows) {
      const id=Math.floor(row[0]/128)*1000+Math.floor(row[1]/128)
      if(!cells.has(id)) cells.set(id,[])
      cells.get(id).push([kind==='signals'&&row[3]>=14?'wide':kind,row])
    }
  }
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const axes=signalAxes(locations.signals)
  const lit=new T.Vector2(), heads=signalMaterial(lit)
  const batches={}
  for (const kind of ['stops','lights','signals','wide']) {
    const signal=kind==='signals'||kind==='wide'
    const mesh=new T.InstancedMesh(fixture(kind),signal?heads:material,kind==='lights'?400:96)
    if(signal) {
      const axis=new T.InstancedBufferAttribute(new Uint8Array(mesh.count),1)
      mesh.geometry.setAttribute('signalAxis',axis.setUsage(T.DynamicDrawUsage))
    }
    mesh.name='Suwon '+kind
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0; mesh.castShadow=true;mesh.receiveShadow=true
    batches[kind]=mesh;group.add(mesh)
  }
  const paint=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial({
    map:paintGrain(),color:0xd3d3c6,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  }))
  paint.name='Suwon zebra crossings';paint.receiveShadow=true
  group.add(paint)
  const transform=new T.Matrix4()
  let px=Infinity,pz=Infinity
  return (p,elapsed=0)=>{
    lit.set(litLens(elapsed),litLens(elapsed+21))
    group.visible=p.y===undefined||p.y-height(p.x,p.z)<285
    if(!group.visible||Math.hypot(p.x-px,p.z-pz)<24) return
    px=p.x;pz=p.z
    const nearby={stops:[],lights:[],signals:[],wide:[],paint:[]}
    const dist=row=>Math.hypot(px-row[0],pz-row[1])
    for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
      const id=(Math.floor(px/128)+i)*1000+Math.floor(pz/128)+j
      for(const [kind,row] of cells.get(id)||[]) {
        if(dist(row)<(kind==='paint'?145:radius)) nearby[kind].push(row)
      }
    }
    for(const [kind,batch] of Object.entries(batches)) {
      const rows=nearby[kind], axis=batch.geometry.attributes.signalAxis
      if(rows.length>batch.instanceMatrix.count) rows.sort((a,b)=>dist(a)-dist(b))
      batch.count=Math.min(rows.length,batch.instanceMatrix.count)
      for(let i=0;i<batch.count;i++) {
        const [x,z,a]=rows[i]
        transform.makeRotationY(a*.001).setPosition(x,height(x,z),z)
        batch.setMatrixAt(i,transform)
        if(axis) axis.setX(i,axes.get(rows[i]))
      }
      if(axis) axis.needsUpdate=true
      batch.visible=batch.count>0
      batch.instanceMatrix.needsUpdate=true;batch.boundingSphere=null
    }
    paint.geometry.dispose()
    paint.geometry=stripes(nearby.paint,height)
    paint.visible=nearby.paint.length>0
    for(const [row,m] of labels) if(dist(row)>86) {
      group.remove(m);m.geometry.dispose();m.material.map.dispose();m.material.dispose()
      labels.delete(row)
    }
    if(typeof document!=='undefined') for(const row of nearby.stops) {
      if(dist(row)>62||labels.has(row)) continue
      const m=label(row,height)
      labels.set(row,m);group.add(m)
    }
  }
}
