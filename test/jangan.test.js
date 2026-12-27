import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {jangan,janganBlocked,janganLift,janganViews,janganLights,janganClear,janganFootprint} from '../jangan.js'

const bytes=readFileSync(new URL('../public/jangan.glb',import.meta.url))
const loader=new GLTFLoader().register(()=>({name:'skip DOM images',loadTexture:async()=>new Texture()}))
const {scene,parser}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.updateMatrixWorld(true)
const ray=new Raycaster()

// Test Blender local coordinates (east, north, up) directly against the GLB.
function cast(a,b){
 const point=([x,y,h])=>new Vector3(x,h,-y)
 const from=point(a),delta=point(b).sub(from)
 ray.far=delta.length()
 ray.set(from,delta.normalize())
 return ray.intersectObject(scene,true)[0]
}
const c=Math.cos(jangan.angle),s=Math.sin(jangan.angle)
function world(u,v){return [jangan.x+c*u-s*v,jangan.z-s*u-c*v]}

test('Janganmun uses local metre dimensions and embedded materials',()=>{
 assert.ok(bytes.length<12*1024*1024)
 assert.ok(parser.json.images.length>=10)
 assert.ok(parser.json.images.every(i=>i.bufferView!=null))
 const portals=[[0,6.05],[0,-6.05],[-1.25,23.65],[-1.25,29.55]]
 for(const [u,v] of portals){
  const p=world(u,v)
  assert.ok(janganClear(...p))
  assert.ok(janganFootprint([15,...p]))
  assert.ok(!janganBlocked(...p))
 }
 for(const [u,v] of [[38,-32],[-36,-38],[41,3.4]])assert.ok(!janganFootprint([12,...world(u,v)]))
 for(const [u,v,x,z] of [[-32.91,7.35,3891.21,-3188.42],[62.65,8.31,3970.08,-3242.38]]){
  const [a,b]=world(u,v)
  assert.ok(Math.hypot(a-x,b-z)<.02)
 }
})

test('Both arches have a clear route, painted soffits and solid abutments',()=>{
 for(const [x,start,end] of [[0,-8,8],[-1.25,21.2,31.4]]){
  const mid=(start+end)/2
  for(const dx of [-1.84,0,1.84]){
   assert.equal(cast([x+dx,start,1.7],[x+dx,end,1.7])?.distance,undefined)
   for(let v=start;v<end;v+=.24)assert.ok(!janganBlocked(...world(x+dx,v)))
  }
  for(const dx of [-3.61,3.61]){
   assert.ok(cast([x+dx,start,1.7],[x+dx,end,1.7]))
   assert.ok(janganBlocked(...world(x+dx,mid)))
  }
  assert.equal(cast([x,mid,1.7],[x,mid,7])?.object.material.name,'cloudDragons')
 }
 for(const [x,y] of [[-15,21],[15,18],[-8,27]])assert.ok(janganBlocked(...world(x,y)))
})

test('Jeongjo-ro traffic, pedestrian tunnel and the wall path occupy separate levels',()=>{
 for(const x of [30.86,35.05,38.77,41.7,47.62,50.38,53.57]){
  assert.equal(cast([x,-2,4.61],[x,10,4.61])?.distance,undefined)
  assert.ok(!janganBlocked(...world(x,4)))
  assert.equal(janganLift(...world(x,4)),0)
  const roof=cast([x,4,0],[x,4,9])
  assert.ok(roof&&roof.point.y>4.8&&roof.point.y<5)
  assert.ok(Math.abs(janganLift(...world(x,4),6.2)-6.2)<.04)
 }
 assert.ok(janganBlocked(...world(41,6.99),6.22))
 assert.ok(!janganBlocked(...world(41,6.99),0))
})

function walk(points,h){
 for(let i=1;i<points.length;i++){
  const [x,y]=points[i-1],[a,b]=points[i],n=Math.ceil(Math.hypot(a-x,b-y)/.21)
  for(let j=1;j<=n;j++){
   const u=x+(a-x)*j/n,v=y+(b-y)*j/n,p=world(u,v)
   assert.ok(!janganBlocked(...p,h),'blocked at '+[u,v,h])
   const next=janganLift(...p,h)
   assert.ok(Math.abs(next-h)<.35,'step at '+[u,v,h,next])
   h=next
  }
 }
 return h
}

test('Both stair runs, the upper hall and the full semicircular walk connect',()=>{
 const axis=[[-14.58,5.1],[-14.58,-2.585],[14.58,-2.585],[14.58,5.1]]
 assert.equal(walk([[-32.89,5.1],...axis,[62.63,5.1]],6.2),6.22)
 assert.equal(walk([[-25.56,-2.585],axis[1],axis[2],[25.56,-2.585]],0),0)
 const curve=Array.from({length:81},(_,i)=>[-1.75-19.55*Math.cos(i*Math.PI/80),6.95+19.55*Math.sin(i*Math.PI/80)])
 assert.equal(walk([[-21.3,5.1],...curve,[17.8,5.1]],6.22),6.22)
 for(const [u,v] of [[-24,-2.6],[-17.5,-2.6],[-6,-2.585],[18,5.15],[39,4.8],...curve.filter((_,i)=>i%8===0)]){
  const h=janganLift(...world(u,v),6.22)
  assert.ok(cast([u,v,h+.29],[u,v,h-.29]),'missing deck at '+[u,v,h])
  assert.equal(cast([u,v,h+.39],[u,v,h+1.73])?.distance,undefined,'obstructed at '+[u,v,h])
 }
})

test('The name board is unobstructed from court and above the north gate',()=>{
 for(const p of [[-1.25,23.17,1.82],[22,66,26]]){
  for(const dx of [-1.22,0,1.22])assert.equal(cast(p,[dx,6,14.38])?.object.material.name,'Janganmun')
 }
 for(const [,slug,[x,z,h,yaw,pitch]] of janganViews){
  assert.ok([x,z,h,yaw,pitch].every(Number.isFinite),slug)
  assert.equal(janganBlocked(x,z),false,slug)
 }
})

test('Night lighting reuses the scene uniform and preserves the previous shader hook',()=>{
 const night={value:0}
 const mesh=scene.children[0].children[0]??scene.children[0]
 let called=0
 mesh.material.onBeforeCompile=()=>{called++}
 janganLights(scene,night)
 janganLights(scene,night)
 const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <emissivemap_fragment>'}
 mesh.material.onBeforeCompile(shader)
 assert.equal(called,1)
 assert.equal(shader.uniforms.janganNight,night)
 assert.match(shader.fragmentShader,/if\(janganNight>0\.\)/)
 assert.match(shader.vertexShader,/janganPos=position/)
})
