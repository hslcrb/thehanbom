import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {anchors,fenceColors} from './fence-data.js'

// One long tail for the inscription, one shorter folded tail behind it.
// Local +Z faces the path. The cut at the bottom is a shallow inverted V.
function cloth(back){
 const positions=[],uv=[],faces=[]
 const height=back?.36:.57
 for(let i=0;i<=20;i++){
  const t=i/20
  for(let j=0;j<=4;j++){
   const u=j/2-1
   const x=(back?-.095:.042)*Math.sin(t*1.8)+u*(back?.040:.057)*(.46+.54*Math.min(1,6*t))
   const y=-height*t+(i===20?.042*(1-Math.abs(u)):0)
   const z=(back?.051:.081)+.023*Math.sin(t*9)*t+.01*Math.cos(4*u)*(1-t)+.024*u*Math.sin(t*5)
   positions.push(x,y,z)
   uv.push(t,.5+u*.5)
   if(j>0&&i>0){
    const k=i*5+j
    faces.push(k-6,k-5,k,k-6,k,k-1)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(faces)
 g.computeVertexNormals()
 return g
}

// A shackle loops through the horizontal rail. Its ends sit in the lock
// housing; the disk and tapered keyhole are raised on the front plate.
function shackle(){
 const curve=new T.CatmullRomCurve3([
  [-.055,-.10,.065],[-.055,.006,.065],[-.04,.052,.065],
  [0,.066,.065],[.04,.052,.065],[.055,.006,.065],[.055,-.10,.065]
 ].map(v=>new T.Vector3(...v)))
 return new T.TubeGeometry(curve,18,.014,8)
}
function loop(girth){
 return new T.TorusGeometry(.048,girth,6,16).rotateY(Math.PI/2)
}

const sampleSlots=new Set(anchors.filter(({area,x,z,y})=>
 area==='south'&&x>7&&x<12&&Math.round(x*6)%4===1||
 area==='court'&&z>42&&z<44&&y>1&&Math.round(z*10)%2===0
).map(a=>a.slot))
const coldInk='#102a34'
const letteringLimit=32

export function fenceDisplay(campus){
 const group=new T.Group()
 group.name='한봄 소원 담장'
 campus.add(group)
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
 const clock={value:0}
 const ribbon=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.82})
 const lacquer=new T.MeshStandardMaterial({metalness:.27,roughness:.36})
 const nickel=new T.MeshStandardMaterial({color:0xd7dbce,metalness:.62,roughness:.27})
 const black=new T.MeshStandardMaterial({color:0x213036,metalness:.24})
 const batch=(geometry,material)=>{
  const mesh=new T.InstancedMesh(geometry,material,anchors.length)
  mesh.count=0
  mesh.receiveShadow=true
  group.add(mesh)
  return mesh
 }
 const knot=batch(mergeGeometries([loop(.022),new T.SphereGeometry(.053,12,8).scale(1,.84,.86).translate(0,0,.069)]),ribbon)
 const plate=batch(new RoundedBoxGeometry(.186,.146,.079,2,.024).translate(0,-.15,.074),lacquer)
 const handle=batch(mergeGeometries([loop(.009),shackle(),new T.CylinderGeometry(.039,.039,.01,16).rotateX(Math.PI/2).translate(0,-.15,.116)]),nickel)
 const hole=batch(mergeGeometries([new T.CircleGeometry(.012,12).translate(0,-.144,.123),new T.PlaneGeometry(.011,.023).translate(0,-.162,.123)]),black)

 // On small devices keep the shared inscription texture under 2 MiB. Distant
 // ribbons still use the same cloth mesh, sampling the blank first row.
 const sheet=document.createElement('canvas')
 sheet.width=256;sheet.height=56*(letteringLimit+1)
 const ctx=sheet.getContext('2d')
 const map=new T.CanvasTexture(sheet)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=2
 const printed=ribbon.clone()
 printed.map=map
 const rows=new T.InstancedBufferAttribute(new Float32Array(anchors.length),1)
 const long=batch(cloth(false),printed)
 long.geometry.setAttribute('inkRow',rows)
 const shortMaterial=ribbon.clone()
 const short=batch(cloth(true),shortMaterial)
 for(const material of [printed,shortMaterial]){
  material.onBeforeCompile=shader=>{
   shader.uniforms.windTime=clock
   shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float phase=windTime*2.15+instanceMatrix[3].x*2.4+instanceMatrix[3].z*.76;
    float travel=position.y*position.y;
    transformed.y*=.97+.07*sin(instanceMatrix[3].x*3.2+instanceMatrix[3].z*1.9);
    transformed.x+=sin(phase+position.y*4.)*travel*.104;
    transformed.z+=(.055+.052*sin(phase*1.6+position.y*11.))*travel;`)
   if(material===printed){
    shader.vertexShader='attribute float inkRow;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
     #include <uv_vertex>
     vMapUv.y=1.-(inkRow+1.-(.08+uv.y*.84))/${letteringLimit+1}.;`)
   }
  }
 }
 const marker=new T.Mesh(new T.TorusGeometry(.132,.009,6,36),new T.MeshBasicMaterial({color:0xf3ff9f}))
 marker.visible=false
 group.add(marker)
 const matrix=new T.Matrix4(),tint=new T.Color()
 const ribbons=[]
 function put(mesh,label){
  mesh.setMatrixAt(mesh.count,matrix)
  if(label)mesh.setColorAt(mesh.count,tint)
  mesh.count++
 }
 function position(a){
  return matrix.makeRotationY(a.angle).setPosition(a.x,a.y,a.z)
 }
 function select(slot){
  marker.visible=slot!==null
  if(marker.visible){
   marker.matrix.copy(position(anchors[slot]))
   marker.matrix.multiply(new T.Matrix4().makeTranslation(0,-.055,.145))
   marker.matrix.decompose(marker.position,marker.quaternion,marker.scale)
  }
 }
 let lastX=Infinity,lastZ=Infinity,lastSheet
 function paint(items){
  for(const mesh of group.children)if(mesh.isInstancedMesh)mesh.count=0
  ribbons.length=0
  for(const a of anchors){
   const note=items.get(a.slot)
   if(!note&&!sampleSlots.has(a.slot))continue
   position(a)
   tint.set(note?.color||fenceColors[0])
   if(note?.kind==='lock'){
    put(plate,true);put(handle);put(hole)
   }else{
    if(note)ribbons.push({a,note,index:long.count})
    put(knot,true);put(long,true);put(short,true)
   }
  }
  for(const mesh of group.children)if(mesh.isInstancedMesh){
   mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   mesh.computeBoundingSphere()
  }
  lastX=Infinity
 }
 function letter(x,z){
  lastX=x;lastZ=z
  const distance=({a})=>(a.x-x)**2+(a.z-z)**2
  const near=ribbons.filter(r=>distance(r)<64).sort((a,b)=>distance(a)-distance(b)).slice(0,letteringLimit)
  const key=near.map(r=>r.index+':'+r.note.id).sort().join(',')
  if(key===lastSheet)return
  lastSheet=key
  rows.array.fill(0)
  ctx.fillStyle='#fff';ctx.fillRect(0,0,sheet.width,sheet.height)
  for(let i=0;i<near.length;i++){
   const {note,index}=near[i],row=i+1
   rows.setX(index,row)
   const chars=[...note.message]
   const lines=Math.ceil(chars.length/27)
   const length=Math.ceil(chars.length/lines)
   ctx.font='600 '+Math.floor(31/lines)+'px system-ui'
   ctx.textBaseline='middle'
   ctx.fillStyle=coldInk
   for(let j=0;j<lines;j++)ctx.fillText(chars.slice(j*length,(j+1)*length).join(''),34,56*row+28+(j-(lines-1)/2)*39/lines,189)
  }
  rows.needsUpdate=true
  map.needsUpdate=true
 }
 function update(x,z,time,visible){
  group.visible=visible
  if(!visible)return
  clock.value=reduced.matches?0:time
  if((x-lastX)**2+(z-lastZ)**2>3)letter(x,z)
 }
 paint(new Map())
 return {paint,update,select}
}
