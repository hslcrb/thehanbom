import test from 'node:test'
import assert from 'node:assert/strict'
import {readdirSync,readFileSync} from 'node:fs'
import {Raycaster,Box3,Scene,Texture,TextureLoader,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {terrain,elevation,city} from '../city.js'
import {campusLift,spots} from '../places.js'

const asset=path=>readFileSync(new URL('../public/'+path,import.meta.url))

// Node lacks the browser image decoders. Verify encoded payloads and dimensions
// without replacing the glTF geometry, materials or buffer-view loader.
function dimensions(b,type){
 if(type==='image/webp'){
  assert.equal(b.toString('ascii',0,4),'RIFF')
  assert.equal(b.readUInt32LE(4)+8,b.length)
  assert.equal(b.toString('ascii',8,12),'WEBP')
  switch(b.toString('ascii',12,16)){
   case 'VP8 ':return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383]
   case 'VP8X':return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1]
   case 'VP8L':return [(b.readUInt32LE(21)&16383)+1,((b.readUInt32LE(21)>>14)&16383)+1]
  }
 }
 if(type==='image/png'){
  assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a')
  assert.equal(b.toString('ascii',b.length-8,b.length-4),'IEND')
  return [b.readUInt32BE(16),b.readUInt32BE(20)]
 }
 if(type==='image/jpeg'){
  assert.equal(b.readUInt16BE(),0xffd8)
  assert.equal(b.readUInt16BE(b.length-2),0xffd9)
  for(let i=2;i+9<b.length;i+=2+b.readUInt16BE(i+2)){
   if([0xc0,0xc1,0xc2].includes(b[i+1]))return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)]
  }
 }
 assert.fail('Missing image header for '+type)
}

const models=new Set(['campus.glb','palace.glb','paldal.glb','stadium.glb'])
for(const path of readdirSync('public'))if(path.endsWith('.glb'))models.add(path)
for(const file of models)test(file+' loads as a self-contained, textured Three.js scene',async()=>{
 const bytes=asset(file)
 assert.equal(bytes.toString('ascii',0,4),'glTF')
 assert.equal(bytes.readUInt32LE(4),2)
 assert.equal(bytes.readUInt32LE(8),bytes.length)
 const doc=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
 assert.equal(doc.buffers.length,1)
 assert.equal(doc.buffers[0].uri,undefined,'External model buffer')
 for(const view of doc.bufferViews){
  assert.equal(view.buffer,0)
  assert.ok((view.byteOffset??0)+view.byteLength<=doc.buffers[0].byteLength)
 }
 const loader=new GLTFLoader().register(parser=>({
  name:'Embedded image inspection',
  async loadTexture(index){
   const image=doc.images[doc.textures[index].source]
   assert.equal(image.uri,undefined,'External image')
   const view=await parser.getDependency('bufferView',image.bufferView)
   const [width,height]=dimensions(Buffer.from(view),image.mimeType)
   assert.ok(width>0&&height>0)
   return new Texture({width,height})
  }
 }))
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 if(file==='campus.glb'){
  scene.updateMatrixWorld()
  const hit=(x,h,z,dx,dy,dz)=>{
   const ray=new Raycaster(new Vector3(x,h,z),new Vector3(dx,dy,dz))
   return ray.intersectObject(scene)[0]
  }
  // Check the delivered mesh as well as the separate game collision tests.
  for(const hand of ['HourHand','MinuteHand']){
   const pivot=scene.getObjectByName(hand)
   assert.ok(Math.abs(pivot.position.y-12.8)<.001,'clock centre above the raised ground floor')
   assert.equal(pivot.position.x,0)
   assert.ok(pivot.position.z>.74)
  }
  // Separate bicycle canopy and two bus platforms. Cast into the final
  // delivered mesh, through the spaces where the lamps and racks stand.
  for(const [a,b] of [[29,65.22],[20.7,79.4],[43.55,64.14]]){
   const roof=hit(a,1.73,b,0,1,0)
   assert.ok(roof.point.y>2.22&&roof.point.y<2.91,'roof above head '+a)
  }
  assert.equal(hit(37.4,2,64.4,0,-1,0).object.material.name,'Interlock')
  assert.equal(hit(40.87,2,65.02,0,-1,0).object.material.name,'Cabinet')
  assert.equal(hit(43.18,5.92,65,0,0,-1).object.material.name,'Livery')
  assert.equal(hit(47.5,2,65.7,0,0,-1).object.material.name,'Stainless')
  // The service door and the glazed awning must remain separate bays.
  const eastDoor=hit(92,1.62,36.93,-1,0,0)
  assert.equal(eastDoor.object.material.name,'Smoke')
  assert.ok(eastDoor.distance>3&&eastDoor.distance<3.5)
  assert.equal(hit(89.24,1.82,40.12,0,1,0).object.material.name,'Teal')
  assert.equal(hit(84.1,3.22,56,0,0,-1).object.material.name,'Silicate')
  // Ten front grilles between the roof headhouses. The number refers to
  // the reconstruction only, as the school photo hides the back of the roof.
  for(const [mid,n] of [[-25.4,2],[-15.3,3],[10.8,3],[21.1,2]]){
   for(let i=0;i<n;i++){
    const vent=hit(mid+(i-(n-1)/2)*2.29,21.7,-1,0,0,-1)
    assert.equal(vent.object.material.name,'Recess')
    assert.ok(Math.abs(vent.distance-1.7525)<.001)
   }
  }
  // Check deck, roof lining and east passage on the delivered asset.
  for(const b of [49.6,50.8,53.3,54.2]){
   const floor=hit(.1,2.3,b,0,-1,0)
   assert.equal(floor.object.material.name,'Board')
   assert.ok(Math.abs(floor.point.y-campusLift(.1,b))<.001)
   const ceiling=hit(.26,2.3,b,0,1,0)
   assert.equal(ceiling.object.material.name,'Liner')
   assert.ok(ceiling.point.y>2.95)
  }
  for(const a of [41,44,47,49]){
   assert.equal(hit(a,1.68,.41,0,1,0).object.material.name,'LabRoof')
   assert.ok(hit(a,1.68,.41,0,-1,0).point.y<.1)
  }
  const garden=scene.getObjectByName('Landing_garden')??scene.getObjectByName('Landing garden')
  assert.ok(garden?.material.vertexColors)
  const {position,color}=garden.geometry.attributes
  let green=0,pink=0
  for(let i=0;i<color.count;i++){
   if(position.getY(i)<1.26)continue
   if(color.getY(i)>color.getX(i))green++
   if(color.getX(i)>.45&&color.getZ(i)>.07)pink++
  }
  assert.ok(green>2000&&pink>1000)
  const westAwning=hit(-41.13,6,2.44,0,-1,0)
  assert.equal(westAwning.object.material.name,'Teal')
  assert.ok(Math.abs(westAwning.point.y-3.415)<.002)
  // The 5th-floor centre strip is opaque, with two pairs of lights.
  for(let bay=-8;bay<8;bay++){
   const centre=4.63*(bay+.5)
   for(let col=-2;col<=2;col++){
    const pane=hit(centre+col*.832*4.63/5,18,1,0,0,-1)
    if(col===0)assert.equal(pane.object.material.name,'Frame')
    else assert.ok(['Glass','Curtain'].includes(pane.object.material.name))
   }
  }
  // Probe the 3 × 2 m opening from the pitch side. A centre ray passes
  // through the opening and meets a vertical cord on the sloped rear net.
  for(const [a,d] of [[-35,-1],[7,1]]){
   const bar=hit(a,1,35,0,1,0)
   assert.equal(bar.object.material.name,'CourtLine')
   assert.ok(Math.abs(bar.point.y-2.08)<.002)
   for(const z of [35-1.56,35+1.56]){
    const post=hit(a-d,1,z,d,0,0)
    assert.equal(post.object.material.name,'GoalPad')
    assert.ok(Math.abs(post.distance-.94)<.003)
   }
   const rear=hit(a-d,1,35,d,0,0)
   assert.equal(rear.object.material.name,'Ivory')
   assert.ok(rear.distance>2&&rear.distance<2.2)
  }
  for(const z of [26.34-.46,48.46+.46]){
   const stand=hit(24.9,1.98,z,0,-1,0)
   assert.ok(stand.point.y>.25)
  }
  for(const a of [-5.3,5.3]){
   for(let j=-1;j<5;j++){
    const b=10.11+.32*j
    const stair=hit(a,1.65,b,0,-1,0)
    assert.equal(stair.object.material.name,'Landing')
    assert.ok(Math.abs(stair.point.y-campusLift(a,b))<.005)
   }
  }
  for(const a of [-24,-7.25,14,31]){
   const path=hit(a,2.3,4.64,0,-1,0)
   assert.equal(path.object.material.name,'Pavers')
   assert.ok(Math.abs(path.point.y-campusLift(a,4.64))<.003)
  }
  const screen=hit(38,.61,53.5,0,0,-1)
  assert.equal(screen.object.material.name,'Fluted')
  assert.ok(Math.abs(screen.point.z-52.5)<.001)
  // Check actual stone courses, lettering depth, and which way the sliding
  // gate folds. A ray from the street must reach the walkway unimpeded.
  for(const [x,dir] of [[51,1],[60,-1]]){
   const face=(offset,h)=>hit(x+offset,h,65,0,0,-1)
   for(let i=0;i<5;i++){
    const tile=face(.23,.29+i*.58)
    assert.equal(tile.object.material.name,i%2?'PierPale':'PierGrey')
    assert.ok(tile.object.material.map)
    assert.ok(Math.abs(tile.point.z-63.95)<.001)
   }
   assert.equal(face(0,2.96).object.material.name,'PierCap')
   assert.equal(face(.12,1.74).object.material.name,'Brass')
   assert.equal(face(0,1.74).object.material.name,'Enamel')
   assert.equal(face(dir*1.67,1.16).object.material.name,'GateSteel')
  }
  scene.traverse(o=>{
   if(o.material?.name!=='Brass')return
   const bounds=new Box3().setFromObject(o,true)
   assert.ok(bounds.max.z>63.995&&bounds.max.z<64,'thin raised letters above the green enamel')
  })
  const aisle=hit(45,1.73,61,0,0,-1)
  assert.ok(aisle.distance>46&&aisle.distance<48)
  assert.ok(hit(54.87,1.73,68,0,0,-1).distance>53)
  for(const [x,mat] of [[39,'Ceiling'],[45,'Soffit'],[54.55,'Chequer']]){
   const cell=hit(x,1.73,19.1,0,1,0)
   assert.ok(Math.abs(cell.point.y-3.15)<.005)
   assert.equal(cell.object.material.name,mat)
   assert.ok(cell.object.material.map)
  }
  for(const x of [36.47,42.26,47.74,53.53]){
   // The west column now stands behind the short screen near the gate.
   const column=hit(x,.61,x===36.47?52.26:53.5,0,0,-1)
   assert.equal(column.object.material.name,'Hazard')
   assert.ok(column.object.material.map)
  }
 }
 let textured=false
 scene.traverse(node=>{
  if(!node.isMesh)return
  const {attributes,index}=node.geometry
  const count=attributes.position.count
  assert.ok(count>0)
  for(const a of Object.values(attributes)){
   assert.equal(a.count,count,node.name)
   assert.ok(a.array.every(Number.isFinite),'Nonfinite geometry in '+node.name)
  }
  if(index)assert.ok(index.array.every(i=>i<count),'Invalid triangle index in '+node.name)
  if(node.material.map){
   assert.ok(attributes.uv,'Textured mesh without UVs')
   textured=true
  }
 })
 assert.ok(textured,'No textured mesh in the active scene')
 const size=new Box3().setFromObject(scene,true).getSize(new Vector3())
 assert.ok(size.toArray().every(n=>Number.isFinite(n)&&n>0),'Missing physical bounds')
})

test('terrain requests four distinct matching tiles in desktop and compact mode',t=>{
 const bytes=asset('heights.bin')
 const h=elevation(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2))
 const tiles=new Map()
 t.mock.method(TextureLoader.prototype,'load',path=>{
  const [w,h]=dimensions(asset(path.slice(1)),'image/webp')
  assert.equal(w,h,path)
  assert.ok(w>0)
  tiles.set(path,w)
  return new Texture()
 })
 for(const prefix of ['/','/compact/']){
  const scene=new Scene()
  terrain(scene,h,()=>{},prefix)
  assert.equal(scene.children.length,4)
  for(const {geometry} of scene.children){
   assert.ok(geometry.attributes.position.array.every(Number.isFinite))
   geometry.dispose()
  }
 }
 assert.equal(tiles.size,8)
 for(const [path,size] of tiles){
  if(!path.startsWith('/compact/'))assert.ok(tiles.get('/compact'+path)<=Math.min(2048,size),path)
 }
 for(const file of ['sky.jpg','dusk.jpg']){
  const [w,h]=dimensions(asset(file),'image/jpeg')
  const [cw,ch]=dimensions(asset('compact/'+file),'image/jpeg')
  assert.ok(w===h*2&&cw===ch*2&&cw>0&&cw<=Math.min(w,2048))
 }
})

test('map pins, forest and material masks share the Suwon grid',()=>{
 const [w,h]=dimensions(asset('map.webp'),'image/webp')
 assert.deepEqual([w,h],[1600,1600])
 for(const [name,,[x,z],pin] of spots){
  for(const [east,south] of [[x,z],...(pin?[pin]:[])]){
   const u=(east+5120)/12.8,v=(south+10240)/12.8
   assert.ok(u>=0&&u<w&&v>=0&&v<h,name)
  }
 }
 const [sw,sh]=dimensions(asset('surface.png'),'image/png')
 assert.equal(sw,sh)
 const forest=asset('forest.bin')
 assert.equal(forest.length*8,sw*sh)
 assert.ok(forest.some(v=>v!==0)&&forest.some(v=>v!==255))
 for(const file of ['leaf-cluster.webp','tree0.webp','tree1.webp','tree2.webp']){
  assert.ok(dimensions(asset(file),'image/webp').every(n=>n>0),file)
 }
 for(const name of ['grass_path_2','asphalt_02','concrete_wall_004','brown_mud_leaves_01']){
  assert.ok(dimensions(asset(name+'.jpg'),'image/jpeg').every(n=>n>0),name)
 }
})

test('OSM paths match façade rows and road metadata by their actual keys',()=>{
 const paths=JSON.parse(asset('suwon.json')),usage=asset('usage.bin')
 assert.equal(usage.length,paths.length)
 const [,rows]=dimensions(asset('facades.webp'),'image/webp')
 assert.equal(rows%8,0)
 const lanes=JSON.parse(asset('lanes.json'))
 let tagged=0,buildings=0
 for(const [i,p] of paths.entries()){
  assert.ok(p.length>=5&&p.length%2===1,'Invalid path '+i)
  for(let k=1;k<p.length;k+=2){
   if(!(p[k]>=-5120&&p[k]<=15360&&Math.abs(p[k+1])<=10240))assert.fail('Outside grid at '+i)
  }
  if(p[0]>0){
   buildings++
   assert.ok(usage[i]<8,'Unknown façade band at '+i)
   assert.ok(p.length>=9&&p[1]===p.at(-2)&&p[2]===p.at(-1),'Open building at '+i)
  }else{
   assert.equal(usage[i],255)
   if(!(p[0]<0))continue
   const info=lanes[[p[1],p[2],p.at(-2),p.at(-1)].join(',')]
   if(!info)continue
   tagged++
   assert.ok([0,1].includes(info[0])&&Number.isInteger(info[1])&&info[1]>=0)
  }
 }
 assert.ok(tagged>0&&buildings>0)
})

test('Blender exports retain the red stepped façade and coloured sports turf',()=>{
 for(const [file,names] of [['campus',['Red','Grass']],['stadium',['Red','Turf']]]){
  const b=asset(file+'.glb')
  const doc=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)))
  const [red,green]=names.map(name=>{
   const pbr=doc.materials.find(m=>m.name===name).pbrMetallicRoughness
   assert.ok(pbr.baseColorTexture && pbr.baseColorFactor,file+' '+name+' tint lost')
   return pbr.baseColorFactor
  })
  assert.ok(red[0]>red[1] && red[0]>red[2])
  assert.ok(green[1]>green[0] && green[1]>green[2])
 }
})

test('a distant tower is replaced in place when entering and leaving its tile',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const scene=new Scene()
 const tower=[46,50,50,80,50,80,70,50,70,50,50]
 const shop=[6,150,50,180,50,180,70,150,70,150,50]
 const stream=city(scene,()=>0,[tower,shop],new Map([[tower,1],[shop,2]]))
 function check(x,expected){
  stream({x,z:200},1000)
  assert.equal(scene.children.length,expected.length?1:0)
  if(expected.length){
   const {band}=scene.children[0].geometry.attributes
   const walls=new Set(band.array)
   walls.delete(7) // roof band
   assert.deepEqual([...walls].sort(),expected)
  }
 }
 check(2200,[1])
 check(200,[1,2])
 check(2200,[1])
 check(5200,[])
 check(100,[1,2])
})

test('metric heights and mapped storeys survive independently in the OSM index',()=>{
 const paths=JSON.parse(asset('suwon.json')),info=asset('storeys.bin')
 assert.equal(info.length,paths.length)
 let mapped=0,metric=0,adjusted=0
 for(const [i,[h]] of paths.entries()){
  const n=info[i]&127
  if(!(h>0))assert.equal(info[i],0)
  if(n)mapped++
  if(info[i]&128)metric++
  if(n&&Math.round(h/3.15)!==n)adjusted++
 }
 assert.deepEqual([metric,mapped,adjusted],[8623,10665,7831])
 for(const [x,z,h,count,tag] of [[2217,-3286,134,43,true],[100,-9673,70,25,true],
    [225,-9665,70,0,true],[7310,-3581,32,10,false]]){
  const i=paths.findIndex(p=>p[1]===x&&p[2]===z&&p[0]>0)
  assert.equal(paths[i][0],h)
  assert.equal(info[i]&127,count)
  assert.equal(Boolean(info[i]&128),tag)
 }
})

test('apartment walls use mapped storeys in near and distant meshes without moving the roof',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const tower=[48,50,50,80,50,80,70,50,70,50,50],scene=new Scene()
 const stream=city(scene,()=>12,[tower],new Map([[tower,0]]),new Map([[tower,18]]))
 for(const x of [2200,200,2300]){
  stream({x,z:200},1000)
  const {position,uv}=scene.children[0].geometry.attributes
  assert.equal(position.getY(1),60)
  // Each repeat of the apartment band contains two storeys.
  assert.equal(uv.getY(1)*2,18)
 }
})

test('indoor occlusion and roof access share 192 tightly packed horizontal slices',()=>{
 const image=asset('library-light.webp')
 assert.deepEqual(dimensions(image,'image/webp'),[240*16,288*12])
 assert.ok(image.length<2500000)
})
