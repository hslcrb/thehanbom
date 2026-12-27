import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {school} from '../places.js'
import {schoolShade} from '../occlusion.js'
import {sportsTurf} from '../sports-turf.js'

function fixture(low=false,winter){
 const scene=new T.Scene(),ground=new T.MeshStandardMaterial({name:'Grass',map:new T.Texture()}),light=new T.Texture()
 ground.onBeforeCompile=shader=>{shader.uniforms.fineGrass={value:1}}
 schoolShade(light)(ground)
 const court=new T.MeshStandardMaterial({name:'SportBlue',map:new T.Texture()})
 const original=court.onBeforeCompile
 scene.add(new T.Mesh(new T.BoxGeometry(),ground),new T.Mesh(new T.BoxGeometry(),court))
 const update=sportsTurf(scene,school,()=>34,low,winter)
 assert.equal(court.onBeforeCompile,original)
 assert.equal(scene.children.length,3)
 const mesh=scene.children.at(-1)
 assert.ok(mesh.geometry.isInstancedBufferGeometry&&mesh.receiveShadow&&!mesh.castShadow)
 assert.ok(Math.abs(mesh.position.y-34.078)<1e-8)
 assert.equal(mesh.rotation.y,school.angle)
 const geo=mesh.geometry,roots=geo.attributes.tuft
 const c=Math.cos(school.angle),s=Math.sin(school.angle)
 const move=(x,z,t=0,y=1.73)=>update({x:school.x+c*x+s*z,z:school.z+c*z-s*x,y:34+y},t)
 return {mesh,geo,roots,move,ground,light}
}

test('the ground and blades share the existing wear without replacing baked shading',()=>{
 const {mesh,ground,light,move}=fixture()
 const base={...T.ShaderLib.standard,uniforms:{}},tips={...T.ShaderLib.lambert,uniforms:{}}
 ground.onBeforeCompile(base)
 mesh.material.onBeforeCompile(tips)
 assert.equal(base.uniforms.fineGrass.value,1)
 assert.equal(base.uniforms.campusLight.value,light)
 assert.equal(base.uniforms.cutGrass.value.image.width,512)
 assert.match(base.vertexShader,/abs\(position.y-.078\)/)
 assert.match(base.fragmentShader,/sampledDiffuseColor.r-sampledDiffuseColor.g/)
 assert.match(base.fragmentShader,/reflectedLight.indirectDiffuse/)
 assert.equal(tips.uniforms.fieldMap.value,ground.map)
 assert.match(tips.vertexShader,/lengthScale=size\*fade\*\(1.-wear\)/)
 move(-14,35,1)
 const wind=tips.uniforms.fieldWind.value
 move(-14,35,2)
 assert.ok(tips.uniforms.fieldWind.value>wind)
})

test('tufts stay off both courts, the east walk, the shelter, bench feet and goal frames',()=>{
 const {geo,roots,move,mesh}=fixture()
 // Both centres are fully tiled; the north lip now looks out on grass.
 move(24.9,18.8)
 assert.equal(mesh.visible,false)
 move(24.9,37.4)
 assert.equal(mesh.visible,false)
 // These are physical edges from the Blender scripts. Account for
 // a blade leaning towards each edge at maximum wind deflection.
 const structures=[
  [18.87,30.93,12.92,50.28], // main and practice paving
  [24.25,25.55,47.6,49.32], // wheel supports
  [30.902,31.098,17.402,52.598], // fence and padded practice supports
  ...[17.5,27.5,37.5,47.5].map(z=>[31.452,31.548,z-.048,z+.048]),
  [9.20,32.2,9.796,10.024], // trench drain along the northern seats
  [-37.5,-9.17,7.78,10.83],[9.17,32.3,7.78,9.75],[-4.13,4.13,7.7,11.71],
  [-6.452,6.452,48.766,54.55],[-13.25,-10.75,54.75,55.55],
  [-49.1,-40.57,40.7,54.77],[-48.62,-45.38,37.95,40.81]
 ]
 let count=0
 for(const [a,b] of [
  [14,14],[16,25],[23,50],[24,9],[32,10],[10,10],[0,10],[-10,10],[-25,9],[18.9,25],
  [31.5,27.5],[31.5,37.5],[31.5,47.5],[32,17],[32,36],[32,49],
  [0,48],[5,52],[-12,55],[-42,40],[-41,51],[-35,35],[7,35]
 ]){
  move(a,b)
  for(let j=0;j<geo.instanceCount;j++){
   const x=roots.getX(j),z=roots.getY(j),h=Math.abs(roots.getW(j))
   const reach=.89*h
   if(x-reach< -47.3||x+reach>32.2||z-reach<9.5||z+reach>55.43)
    assert.fail('out of bounds')
   if(Math.hypot(x-30.15,z-10.48)<.325+reach)assert.fail('manhole covered')
   for(const [left,right,front,back] of structures)
    if(x+reach>left&&x-reach<right&&z+reach>front&&z-reach<back)
     assert.fail('blade over built surface at '+x+', '+z)
   const depth=Math.abs(x+14)-21,side=Math.abs(z-35)
   if(depth>-.12&&depth<1.33&&Math.abs(side-1.56)<.12||
      Math.abs(depth-1.25)<.07&&side<1.63)assert.fail('blade intersects goal')
   if(!(h>.018&&h<.049))assert.fail('blade scale')
   count++
  }
 }
 assert.ok(count>90000)
})

for(const low of [true,false])test('one bounded, stable buffer per field on '+(low?'mobile':'desktop'),()=>{
 const {mesh,geo,roots,move}=fixture(low)
 assert.equal(mesh.visible,false)
 move(-14.35,27.18)
 assert.equal(mesh.visible,true)
 const triangles=geo.instanceCount*geo.attributes.position.count/3
 assert.ok(triangles<(low?21000:79000)&&triangles>(low?14000:63000))
 assert.ok(roots.array.byteLength<(low?170000:430000))
 const copy=roots.array.slice(0,4*geo.instanceCount),revision=roots.version
 move(-14.32,27.21)
 assert.equal(roots.version,revision)
 move(-13.66,27.21)
 // A half-metre window shift keeps all central roots in the same place.
 function centre(data){
  const points=[]
  for(let i=0;i<data.length;i+=4)if(Math.hypot(data[i]+14,data[i+1]-27)<.6)points.push(...data.subarray(i,i+4))
  return points
 }
 assert.deepEqual(centre(copy),centre(roots.array.subarray(0,4*geo.instanceCount)))
 const moved=roots.version
 move(-14,27,2,90)
 assert.equal(mesh.visible,false)
 move(-1000,27,3)
 assert.equal(mesh.visible,false)
 assert.equal(roots.version,moved)
 move(-14.35,27.18,4)
 assert.equal(mesh.visible,true)
 assert.equal(geo.attributes.tuft,roots)
 assert.deepEqual(roots.array.subarray(0,4*geo.instanceCount),copy)
})

test('winter colour reaches the same patch on the ground and in the 3D blades',()=>{
 const winter={value:0}
 const {ground,mesh,move,geo,roots}=fixture(true,winter)
 const base={...T.ShaderLib.standard,uniforms:{}},tips={...T.ShaderLib.lambert,uniforms:{}}
 ground.onBeforeCompile(base)
 mesh.material.onBeforeCompile(tips)
 assert.equal(base.uniforms.grassWinter,winter)
 assert.equal(tips.uniforms.grassWinter,winter)
 assert.match(base.fragmentShader,/grassWinter\*isField/)
 assert.match(tips.vertexShader,/vec2\(-47\.3,9\.5\)\)\/vec2\(82\.8,46\.\)/)
 move(31.3,11.2)
 const revision=roots.version,count=geo.instanceCount
 let nearCover=0
 for(let i=0;i<count;i++)if(Math.hypot(roots.getX(i)-30.15,roots.getY(i)-10.48)<.86)nearCover++
 assert.ok(nearCover>60,'blades remain beside the round cover')
 winter.value=1
 move(31.3,11.2,3)
 assert.equal(geo.instanceCount,count)
 assert.equal(roots.version,revision,'switching season must not rewrite the roots')
 move(34.55,55.39)
 assert.ok(geo.instanceCount>0,'the fence view still has turf along the path')
})
