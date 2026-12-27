import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {FrontSide,Matrix4,Scene,ShaderLib,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {nightDrive,busLenses} from '../night-drive.js'
import {overpassDriver} from '../streetside.js'
import {traffic} from '../traffic.js'

const ground=()=>0
function setup(kind='car'){
 const scene=new Scene()
 const night=scene.userData.night={value:1}
 const lights=nightDrive(scene,kind)
 function draw(car,surface=ground,upper=false,blocked,others){
  const matrix=new Matrix4().makeRotationY(car.yaw).setPosition(car.x,surface(car.x,car.z),car.z)
  if(lights.begin())lights.add(car,matrix,surface,upper,blocked,1,others)
  lights.finish()
  return scene.children[0]
 }
 return {scene,night,lights,draw}
}
function triangles(mesh){
 const result=[],g=mesh.geometry
 const {position,lighting}=g.attributes
 assert.ok(g.drawRange.count<=position.count)
 for(let i=0;i<g.drawRange.count;i+=3){
  const verts=[i,i+1,i+2].map(j=>new Vector3().fromBufferAttribute(position,j))
  const center=new Vector3()
  for(const v of verts)center.addScaledVector(v,1/3)
  result.push({verts,center,kind:lighting.getZ(i),gain:lighting.getW(i)})
 }
 return result
}

test('the night pass is lazy, fades with twilight and hides without stale lamp geometry',()=>{
 const {night,lights,draw}=setup()
 const car={x:0,z:0,yaw:0}
 night.value=0
 assert.equal(draw(car),undefined)
 night.value=.4
 const mesh=draw(car)
 assert.ok(mesh.visible&&!mesh.material.depthWrite&&mesh.material.depthTest)
 assert.equal(mesh.material.side,FrontSide)
 assert.ok(Math.abs(triangles(mesh).find(t=>t.kind===-1).gain-.4)<1e-6)
 const tail=triangles(mesh).find(t=>t.kind===-2).gain
 draw({...car,braking:true})
 assert.ok(triangles(mesh).find(t=>t.kind===-2).gain>tail*2)
 lights.hide()
 assert.ok(!mesh.visible)
 draw(car)
 assert.ok(mesh.visible)
 night.value=0
 draw(car)
 assert.ok(!mesh.visible)
})

for(const [kind,file,head,tail] of [['car','vehicle','Headlamp','BrakeLamp'],['bus','bus88','beam','brake']]){
 test(kind+' highlights align with the real GLB lenses and face outwards',async()=>{
  const {draw}=setup(kind)
  const lamp=draw({x:0,z:0,yaw:0})
  const bytes=readFileSync(new URL('../public/'+file+'.glb',import.meta.url))
  const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
  const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
  scene.updateMatrixWorld()
  const lamps=triangles(lamp).filter(t=>t.kind<0)
  assert.equal(lamps.length,8)
  for(let i=0;i<lamps.length;i+=2){
   const [a,b,c]=lamps[i].verts,center=a.clone().lerp(c,.5)
   const material=lamps[i].kind===-1?head:tail
   const normal=b.clone().sub(a).cross(c.clone().sub(a))
   assert.ok(normal.z*center.z>0)
   assert.ok(material===head?center.z<0:center.z>0)
   let closest=Infinity
   scene.traverse(o=>{
    if(o.material?.name!==material)return
    const points=o.geometry.attributes.position
    for(let j=0;j<points.count;j++){
     const v=new Vector3().fromBufferAttribute(points,j).applyMatrix4(o.matrixWorld)
     closest=Math.min(closest,center.distanceTo(v))
    }
   })
   assert.ok(closest<.13,'off lens by '+closest+' m')
  }
 })
}

test('every road triangle stays above the sloping terrain, even at cell diagonals',()=>{
 const height=(x,z)=>.18*Math.abs(x+z-40)+.07*Math.abs(x-40)+.08*Math.abs(z)
 const car={x:33,z:9,yaw:-.71}
 const {draw}=setup()
 const road=triangles(draw(car,height)).filter(t=>t.kind>0)
 assert.ok(road.length>4)
 for(const {verts:[a,b,c],center:p} of road){
  const normal=b.clone().sub(a).cross(c.clone().sub(a))
  assert.ok(normal.y>=-1e-6)
  assert.ok(Math.abs(p.y-height(p.x,p.z)-.019)<.0001)
  const ahead=-(p.x-car.x)*Math.sin(car.yaw)-(p.z-car.z)*Math.cos(car.yaw)
  assert.ok(ahead>=2.29&&ahead<24.3)
 }
})

test('the same crossing casts one footprint on the selected road level',()=>{
 const {draw}=setup()
 const level=overpassDriver(ground)
 const car={x:302,z:302*.325-62.5+2.4,yaw:-Math.PI/2-Math.atan(.325)}
 level.reset(car)
 assert.ok(level.upper)
 for(const upper of [true,false]){
  const mesh=draw(car,upper?level.surface:ground,upper)
  const road=triangles(mesh).filter(t=>t.kind>0)
  assert.ok(road.length)
  for(const {center,kind} of road){
   assert.ok(Math.abs(center.y-(upper?7.507:.019))<.001)
   assert.equal(kind>2,upper)
  }
 }
})

test('a car ahead or an obstructing wall limits spill, adjacent traffic does not',()=>{
 const {draw}=setup('traffic')
 const car={x:0,z:0,yaw:0,dx:0,dz:-1}
 function reach(blocked,others){
  const road=triangles(draw(car,ground,false,blocked,others)).filter(t=>t.kind>0)
  return Math.max(...road.flatMap(t=>t.verts.map(v=>-v.z)))
 }
 assert.ok(reach(undefined,[{...car,x:3,z:-10}])>24)
 assert.ok(Math.abs(reach(undefined,[{...car,z:-10}])-7.8)<.001)
 assert.ok(Math.abs(reach((x,z)=>z<=-13.5)-13.5)<.126)
})

test('NPC lighting is batched and stops when traffic is hidden',()=>{
 const scene=new Scene()
 const night=scene.userData.night={value:0}
 const cars=traffic(scene,ground,true)
 cars.index([[-11,-450,0,450,0]],[[0,1,'',1]])
 const p={x:0,y:1.73,z:0}
 cars.update(p,.1,.1,false,true)
 assert.equal(scene.children.length,1)
 night.value=1
 cars.update(p,.1,.2,true,true)
 const mesh=scene.getObjectByName('Night lamps · traffic')
 assert.ok(mesh.visible&&mesh.geometry.drawRange.count>24)
 assert.equal(scene.children.length,2)
 cars.update(p,.1,.3,true,true,null,true)
 assert.equal(mesh.visible,false)
})

test('bus reverse lamps, headlights and interior lights share the live night control',()=>{
 const material={}
 const night={value:0}
 busLenses(material,night)
 const s={...ShaderLib.standard,uniforms:{}}
 material.onBeforeCompile(s)
 assert.equal(s.uniforms.driveNight,night)
 assert.match(s.vertexShader,/busLight=position.z/)
 assert.match(s.fragmentShader,/mix\(1\.,busLight,driveNight\)/)
})

test('leaving line 88 or driving hides the lamps and preserves the selected time',async t=>{
 const {busService}=await import('../bus.js')
 const {motoring}=await import('../motoring.js')
 const {PerspectiveCamera}=await import('three')
 const el={classList:{add(){},remove(){},toggle(){}},add(){},setAttribute(){}}
 const address=new URL('https://example.test/?time=20:30')
 const stubs={
  Option:class{},document:{body:el,getElementById:()=>el},window:{addEventListener(){}},location:address,
  history:{replaceState(a,b,url){address.href=new URL(url,address).href}}
 }
 for(const [name,value] of Object.entries(stubs)){
  const previous=globalThis[name]
  globalThis[name]=value
  t.after(()=>{if(previous===undefined)delete globalThis[name];else globalThis[name]=previous})
 }
 const load=file=>readFileSync(new URL('../public/'+file,import.meta.url))
 const gltf=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
 const loader={loadAsync:name=>{
  const b=load(name.slice(1))
  return gltf.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 }}
 const roads=JSON.parse(load('suwon.json'))
 const metadata=async()=>JSON.parse(load('driveways.json'))
 const camera=new PerspectiveCamera(),scene=new Scene()
 scene.userData.night={value:1}
 const clear=()=>false
 const bus=busService(scene,loader,ground,clear,()=>{},metadata)
 const auto=motoring(scene,loader,ground,clear,metadata)
 bus.index(roads)
 auto.index(roads)
 for(const mode of [bus,auto]){
  const ride=mode===bus
  if(ride)await bus.start('02084')
  else await auto.start(-55,68,0,true)
  assert.ok(mode.active)
  if(ride)bus.update(0,0,camera,true)
  else auto.drive(0,0,0,false,camera,true)
  const mesh=scene.getObjectByName('Night lamps · '+(ride?'bus':'car'))
  assert.ok(mesh.visible&&mesh.geometry.drawRange.count>24)
  mode.leave()
  assert.ok(!mesh.visible)
  assert.equal(address.hash,'')
  assert.equal(address.searchParams.get('time'),'20:30')
 }
})
