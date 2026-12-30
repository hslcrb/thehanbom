import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {roomOrigin} from '../classroom-layout.js'
import {glassDepth} from '../window-view.js'
import {school,campusLift,landmarkCollision} from '../places.js'
import profile from '../school-profile.json' with {type:'json'}

const bytes=readFileSync(new URL('../public/campus.glb',import.meta.url))
const loader=new GLTFLoader().register(parser=>({
 name:'Packed image references',
 async loadTexture(index){
  const {textures,images,bufferViews}=parser.json
  const image=images[textures[index].source]
  assert.ok(bufferViews[image.bufferView].byteLength>0)
  return new Texture({source:textures[index].source})
 }
}))
const data=bytes.byteLength===bytes.buffer.byteLength ? bytes.buffer :
 bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)
const {scene}=await loader.parseAsync(data,'')
scene.updateMatrixWorld(true)
const {bay,floor,threshold,firstExtra}=profile
const lift=threshold+firstExtra
const near=(v,w)=>assert.ok(Math.abs(v-w)<.0001,`${v} should be near ${w}`)

// Campus GLB metres. A ray from the yard sees any unintended obstruction
// before the surface being tested, including other meshes and materials.
function front(x,h,z=1.25){
 const ray=new Raycaster(new Vector3(x,h,z),new Vector3(0,0,-1),0,z+.1)
 const hit=ray.intersectObject(scene)[0]
 assert.ok(hit,`missing surface at ${x}, ${h}`)
 return hit
}

test('the two classroom bays keep all sixteen pane centres behind the outer sashes',()=>{
 const [centre,,base]=roomOrigin
 for(const side of [-1,1]){
  const x=centre+side*bay/2
  for(const column of [-1.5,-.5,.5,1.5])for(const h of [1.66,2.53]){
   const hit=front(x+column*1.04*bay/5,base+h)
   assert.match(hit.object.material.name,/^(Glass|Curtain)$/)
   near(hit.point.z,glassDepth)
  }
  const sill=front(x,base+.932)
  assert.equal(sill.object.material.name,'Stainless')
  near(sill.point.z,.406)
  const transom=front(x+.42,base+2.39)
  assert.equal(transom.object.material.name,'Frame')
  near(transom.point.z,.204)
  // Only the eastern group has the vertical infill with two small outlets.
  for(const h of [1.204,2.068]){
   const hit=front(x+1.907*bay/5,base+h-.035)
   if(side<0)near(hit.point.z,glassDepth)
   else{
    assert.equal(hit.object.material.name,'Recess')
    near(hit.point.z,.163)
   }
  }
 }
})

test('south wall joints share a three-bay, two-storey UV grid across the finishes',()=>{
 const materials={}
 for(const [name,column,level] of [['Panel',-6.5,2],['Siding',2.5,2],['Rose',.5,2],['Rose',.5,1],
                                  ['Panel',2.5,4],['StairClad',-9,2]]){
  const x=bay*column,h=lift+floor*level+.56
  const hit=front(x,h),mat=hit.object.material
  assert.equal(mat.name,name)
  assert.ok(mat.map)
  near(hit.uv.x,x/(3*bay))
  near(hit.uv.y,1-(h-lift)/(2*floor))
  materials[name]=mat
 }
 // The extra metre of the entrance floor ends at the first raised slab.
 // A single unsplit quad across it shifts the pink spandrel joint by 50 cm.
 const lowerHead=threshold+.75*floor,slab=lift+floor
 const strip=front(.5*bay,(lowerHead+slab)/2)
 assert.equal(strip.object.material.name,'Rose')
 near(strip.uv.y,1-.875/2)
 const {Panel,Siding,Rose,StairClad}=materials
 assert.equal(Siding.map.image.source,Rose.map.image.source)
 assert.equal(new Set([Panel,Siding,StairClad].map(m=>m.map.image.source)).size,3)
 assert.ok(Rose.color.r>Rose.color.g*1.5&&Siding.color.g>Rose.color.g)
 assert.ok(Panel.roughness<Rose.roughness&&Rose.roughness<StairClad.roughness)
})

test('four pulls flank the shorter centre stripe and the approach clears the soffit',()=>{
 for(let i=-2;i<=2;i++){
  const hit=front(i*1.26,1.94)
  assert.equal(hit.object.material.name,'ThresholdFilm')
  assert.ok(hit.object.material.map)
  near(hit.uv.x,i ? .5 : .134)
  near(hit.uv.y,(2.268-1.94)/1.269)
  assert.equal(front(i*1.26,1.2).object.material.name,i ? 'ThresholdFilm' : 'Smoke')
 }
 for(const s of [-1,1]){
  for(const offset of [-.135,.135]){
   const hit=front(s*(1.89+offset),1.89)
   assert.equal(hit.object.material.name,'ThresholdChrome')
   assert.ok(hit.point.z>.97&&hit.object.material.metalness>.5)
  }
  const ray=new Raycaster(new Vector3(s*1.89,2.6,1.241),new Vector3(0,1,0))
  const lamp=ray.intersectObject(scene)[0]
  assert.equal(lamp.object.material.name,'ThresholdDiffuser')
  assert.ok(lamp.object.material.emissiveIntensity>1)
  assert.ok(lamp.point.y-threshold>2.7)
 }
 // The outside model ends at closed doors. The lobby is a separate scene.
 // Walk out from the return point used by exitLobby in main.js.
 const c=Math.cos(school.angle),s=Math.sin(school.angle)
 for(const a of [-.5,0,.5])for(let b=1.84;b<8;b+=.2){
  assert.equal(landmarkCollision(school.x+a*c+b*s,school.z-a*s+b*c),false)
  near(campusLift(a,b),threshold)
 }
 // Keep the added hardware behind the 1.45 m collision line at walker height.
 scene.traverse(o=>{
  if(!o.isMesh||!o.material.name.startsWith('Threshold'))return
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)<threshold+2.1)assert.ok(p.getZ(i)<1.45-.20)
 })
})

test('the SVG shield, 1980 and Korean logotype retain the original sign footprint',()=>{
 const sign=scene.getObjectByName('Sign')
 const ink=sign.children.find(o=>o.material.name==='HanbomInk')
 const edge=sign.children.find(o=>o.material.name==='HanbomEdge')
 assert.equal(ink.material.color.getHex(),0xa62052)
 assert.equal(edge.material.color.getHex(),0x7e163a)
 assert.ok(scene.getObjectByName('North_lettering'))
 const points=ink.geometry.attributes.position
 for(const [shield,left,bottom,right,top,depth] of [
    [true,25.05,19.88,26.29,21.48,.534],
    [false,27.16412,20.13204,35.87588,21.36730,.527]
 ]){
  const xs=[],ys=[]
  for(let i=0;i<points.count;i++){
   if((points.getX(i)<27)!==shield)continue
   xs.push(points.getX(i))
   ys.push(points.getY(i))
   near(points.getZ(i),depth)
  }
  near(Math.min(...xs),left)
  near(Math.max(...xs),right)
  near(Math.min(...ys),bottom)
  near(Math.max(...ys),top)
 }
 // Aim from the yard at the four digits, then at the hollow centre of the zero.
 for(const [x,h] of [[25.5597,20.203],[25.6239,20.218],[25.7022,20.219],[25.8013,20.218]]){
  const hit=front(x,h)
  assert.equal(hit.object.material.name,'HanbomInk')
  near(hit.point.z,.534)
 }
 assert.equal(front(25.78,20.218).object.material.name,'HanbomIvory')
 // One sample per syllable, then the counter in the final consonant of 등.
 for(const [x,h] of [[27.31,20.41],[29.36,20.983],[30.79,20.57],
                    [32.047,20.46],[34.226,20.385],[35.716,20.788]]){
  assert.equal(front(x,h).object.material.name,'HanbomInk')
 }
 assert.notEqual(front(32.25,20.39).object.material.name,'HanbomInk')
})
