import * as T from 'three'
import {cityWindowLighting} from './facade.js'

const cutoff=13000
// Both renderers use the same aerial perspective and wall colour where
// they meet. The local facade still handles windows, stores and entrances.
function haze(s){
 s.fragmentShader=s.fragmentShader.replace('#include <fog_fragment>',`
 #if defined(USE_FOG) && defined(FOG_EXP2)
  float towerRange=length(vViewPosition);
  float thinAir=smoothstep(950.,3250.,towerRange);
  float streetFog=1.-exp(-pow(max(0.,fogDensity*vFogDepth),2.));
  float towerFog=1.-exp(-towerRange*min(.000083,fogDensity));
  vec3 hazeTone=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(1.14,1.16,1.20)-vec3(.071,.044,.006),thinAir);
  float strength=mix(streetFog,towerFog,thinAir);
  gl_FragColor.rgb=mix(hazeTone,fogColor,mix(strength,1.,smoothstep(11100.,12700.,towerRange)));
 #else
  #include <fog_fragment>
 #endif
 `)
}

function extendFacade(material){
 const compile=material.onBeforeCompile
 material.onBeforeCompile=(s,renderer)=>{
  compile(s,renderer)
  s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float distantMix=smoothstep(1650.,3270.,length(vViewPosition));
   diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb*.64,distantMix);
  `)
  haze(s)
 }
}

function build(batch,scene,height,material){
 let n=0
 for(const tile of batch.tiles)for(const p of tile.paths)n+=(p.length-3)/2
 const xyz=new Float32Array(n*6),colors=new Uint8Array(n*6)
 // Two vertices per source corner. The same upper ring also caps the roof.
 // Flat shading computes the face normal without storing per-wall copies.
 const Index=n*2>=65535?Uint32Array:Uint16Array
 const all=new Index(n*9)
 let offset=0,count=0
 for(const tile of batch.tiles){
  tile.start=count
  for(const p of tile.paths){
   const ring=[]
   for(let i=1;i<p.length-2;i+=2){
    if(p[i]!==p[i+2]||p[i+1]!==p[i+3])ring.push(new T.Vector2(p[i],p[i+1]))
   }
   if(ring.length>1&&ring[0].equals(ring.at(-1)))ring.pop()
   if(ring.length<3)continue
   const seed=Math.abs((p[1]*3571+p[2]*193)%100)/100
   const tone=(.68+seed*.31)*.64*255
   const y=height(p[1],p[2]),roof=y+p[0]
   for(let i=0;i<ring.length;i++){
    const {x,y:z}=ring[i],lo=offset+2*i,next=offset+2*((i+1)%ring.length)
    const base=Math.min(height(x,z),y)-3
    xyz.set([x,base,z,x,roof,z],3*lo)
    const r=tone*(seed>.68 ? .86 : 1),b=tone*(seed>.68?1:.9)
    colors.set([r*.48,tone*.48,b*.48,r,tone,b],3*lo)
    all.set([lo,lo+1,next+1,lo,next+1,next],count)
    count+=6
   }
   for(const [a,b,c] of T.ShapeUtils.triangulateShape(ring,[])){
    all[count++]=offset+2*c+1
    all[count++]=offset+2*b+1
    all[count++]=offset+2*a+1
   }
   offset+=ring.length*2
  }
  tile.end=count
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(xyz.subarray(0,offset*3),3))
 g.setAttribute('color',new T.BufferAttribute(colors.subarray(0,offset*3),3,true))
 g.setIndex(new T.BufferAttribute(new Index(count),1).setUsage(T.DynamicDrawUsage))
 g.computeBoundingSphere()
 const mesh=new T.Mesh(g,material)
 mesh.name='수원 원경'
 scene.add(mesh)
 batch.mesh=mesh;batch.source=all
}

function refresh(batch){
 const {mesh,source}=batch,{geometry}=mesh
 let count=0
 for(const t of batch.tiles){
  if(!t.show)continue
  geometry.index.array.set(source.subarray(t.start,t.end),count)
  count+=t.end-t.start
 }
 geometry.setDrawRange(0,count)
 mesh.visible=count>0
 if(count){
  geometry.index.clearUpdateRanges()
  geometry.index.addUpdateRange(0,count)
  geometry.index.needsUpdate=true
 }
}

// Each 2 km batch owns one compact index buffer and keeps the original
// 400 m tile boundaries. Swap index spans only as individual tiles load.
// The local renderer may be several frames behind after a long jump.
export function skyline(scene,height,tiles,facade){
 extendFacade(facade)
 const mat=new T.MeshLambertMaterial({side:T.DoubleSide,flatShading:true,vertexColors:true})
 mat.onBeforeCompile=s=>{
  cityWindowLighting(s,scene,true)
  haze(s)
 }
 const groups=new Map()
 for(const t of tiles){
  const paths=t.towers.filter(p=>p[0]>=40)
  if(!paths.length)continue
  const key=100*Math.floor(t.z/2000)+Math.floor(t.x/2000)
  if(!groups.has(key))groups.set(key,{tiles:[]})
  groups.get(key).tiles.push({t,paths,show:false})
 }
 const batches=[...groups.values()],queue=[]
 return (p,visible)=>{
  queue.length=0
  for(const batch of batches){
   let changed=false
   batch.distance=Infinity
   for(const tile of batch.tiles){
    const {t}=tile
    const d=(t.x-p.x)**2+(t.z-p.z)**2
    const show=visible&&!t.mesh&&d<cutoff*cutoff
    if(tile.show!==show){tile.show=show;changed=true}
    if(show&&!batch.mesh&&d<batch.distance)batch.distance=d
   }
   if(changed&&batch.mesh)refresh(batch)
   if(batch.distance<Infinity)queue.push(batch)
  }
  // Check time between batches so sparse districts do not take a
  // whole second to appear, while a dense district gets its own frame.
  if(!queue.length)return
  queue.sort((a,b)=>a.distance-b.distance)
  const until=performance.now()+1.8
  for(let i=0;i<Math.min(8,queue.length);i++){
   const batch=queue[i]
   build(batch,scene,height,mat)
   refresh(batch)
   if(performance.now()>=until)break
  }
 }
}
