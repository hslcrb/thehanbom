import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Raycaster,ShaderLib,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {stadiumLights} from '../night-stadium.js'

const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
const bytes=readFileSync(new URL('../public/stadium.glb',import.meta.url))
const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
const night={value:0}
const pieces=[],materials=new Map()
scene.traverse(o=>{
 if(!o.isMesh)return
 pieces.push(o)
 materials.set(o.material,{base:o.material.color.clone(),map:o.material.map})
})
stadiumLights(scene,night)
scene.updateMatrixWorld()
const glow=scene.getObjectByName('Big Bird · lamps')

test('stadium finishes preserve the original textures and share one live night control',()=>{
 const classes=new Map()
 for(const [m,original] of materials){
  assert.equal(m.map,original.map)
  assert.ok(m.color.equals(original.base))
  const shader={...ShaderLib.standard,uniforms:{}}
  m.onBeforeCompile(shader)
  assert.equal(shader.uniforms.stadiumNight,night)
  assert.match(shader.fragmentShader,/if\(stadiumNight>0\.\)/)
  assert.match(shader.fragmentShader,/totalEmissiveRadiance\+=stadiumNight\*bounce/)
  assert.match(shader.vertexShader,/stadiumPos.xz=/)
  classes.set(m.name,shader.uniforms.stadiumPart.value)
 }
 assert.equal(new Set(['Canvas','Tile','Glass','Light','Cyan','Turf','Mown'].map(k=>classes.get(k))).size,7)
 assert.ok(glow.isPoints&&glow.material.depthTest&&!glow.material.depthWrite)
 assert.equal(glow.material.uniforms.stadiumNight,night)
 stadiumLights(scene,night)
 let batches=0
 scene.traverse(o=>{if(o.isPoints)batches++;assert.ok(!o.isLight)})
 assert.equal(batches,1)
})

test('highlights meet the actual light housings and entrances in stadium.glb',()=>{
 const targets=name=>pieces.filter(o=>o.material.name===name)
 const lights=targets('Light'),steel=targets('Steel'),wall=targets('Concourse')
 const {position}=glow.geometry.attributes
 const ray=new Raycaster(),point=new Vector3()
 const c=Math.cos(.1164),s=Math.sin(.1164)
 let canopy=0,end=0,west=0,doors=0
 for(let i=0;i<position.count;i++){
  point.fromBufferAttribute(position,i)
  const x=point.x*c-point.z*s,z=point.x*s+point.z*c
  let meshes,direction
  if(point.y>32){
   meshes=lights
   if(Math.abs(z)>100){
    direction=new Vector3(Math.sign(z)*s,0,Math.sign(z)*c)
    end++
   }else{
    direction=new Vector3(0,1,0)
    canopy++
   }
  }else if(x< -110){
   meshes=steel
   direction=new Vector3(c,0,-s)
   west++
  }else{
   meshes=wall
   direction=new Vector3(-point.x,0,-point.z).normalize()
   doors++
  }
  ray.set(point,direction)
  const hit=ray.intersectObjects(meshes,false)[0]
  assert.ok(hit&&hit.distance<1.35,'detached highlight '+i+' at '+point.toArray())
 }
 assert.deepEqual([canopy,end,west,doors],[84,24,18,56])
})
