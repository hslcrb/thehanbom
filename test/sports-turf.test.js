import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {school} from '../places.js'
import {schoolShade} from '../occlusion.js'
import {sportsTurf} from '../sports-turf.js'

function fixture(low=false){
 const scene=new T.Scene(),ground=new T.MeshStandardMaterial({name:'Grass',map:new T.Texture()}),light=new T.Texture()
 ground.onBeforeCompile=shader=>{shader.uniforms.fineGrass={value:1}}
 schoolShade(light)(ground)
 const court=new T.MeshStandardMaterial({name:'SportBlue',map:new T.Texture()})
 const original=court.onBeforeCompile
 scene.add(new T.Mesh(new T.BoxGeometry(),ground),new T.Mesh(new T.BoxGeometry(),court))
 const update=sportsTurf(scene,school,()=>34,low)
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
 move(23.9,15)
 assert.equal(mesh.visible,false)
 move(24,35)
 assert.equal(mesh.visible,false)
 // These are physical edges from the Blender scripts. Account for
 // a blade leaning towards each edge at maximum wind deflection.
 const structures=[
  [16.07,31.93,10.72,49.18], // main and practice paving
  [23.35,24.65,47.62,49.34], // wheel supports
  [32.872,33.098,10.9,52.57], // fence and padded practice supports
  [-6.452,6.452,48.766,54.55],[-13.25,-10.75,54.75,55.55],
  [-49.1,-40.57,40.7,54.77],[-48.62,-45.38,37.95,40.81]
 ]
 let count=0
 for(const [a,b] of [[14,14],[16,25],[23,50],[32,17],[32,36],[32,49],[0,48],[5,52],[-12,55],[-42,40],[-41,51],[-35,35],[7,35]]){
  move(a,b)
  for(let j=0;j<geo.instanceCount;j++){
   const x=roots.getX(j),z=roots.getY(j),h=Math.abs(roots.getW(j))
   const reach=.89*h
   if(x-reach< -47.3||x+reach>33.495||z-reach<12.5||z+reach>55.43)
    assert.fail('out of bounds')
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
