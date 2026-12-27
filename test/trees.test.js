import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,TextureLoader,Texture,ShaderLib} from 'three'
import {landscape} from '../landscape.js'

const school={x:-55,y:1.7,z:95}

function sample(t,avoid) {
  const scene=new Scene()
  t.mock.method(TextureLoader.prototype,'load',file=>{
    const bytes=readFileSync(new URL('../public'+file,import.meta.url))
    assert.equal(bytes.toString('ascii',8,12),'WEBP')
    const map=new Texture()
    map.name=file
    return map
  })
  // Isolate the explicit school rows from WorldCover cells.
  t.mock.method(globalThis,'fetch',async()=>new Response(new Uint8Array(524288)))
  const tick=landscape(scene,()=>0,[],avoid)
  tick(school,1)
  return {scene,tick}
}

test('Hanbom keeps its gate clear and instances the bark and crown together',t=>{
  const {scene}=sample(t)
  assert.equal(scene.children.length,4)
  const [wood,leaves]=scene.children
  assert.equal(wood.material.map.name,'/tree-bark.webp')
  assert.equal(leaves.material.map.name,'/leaf-cluster.webp')
  assert.equal(wood.count,20)
  const [, , eastWood,eastLeaves]=scene.children
  assert.equal(eastWood.count,18)
  assert.deepEqual(eastWood.instanceMatrix.array,eastLeaves.instanceMatrix.array)
  for(let j=0;j<18;j++){
    const a=eastWood.instanceMatrix.array
    const x=a[16*j+12]+55,z=a[16*j+14]-68
    assert.ok(x*.987-z*.159>61.5&&x*.159+z*.987<47)
  }
  assert.deepEqual(wood.instanceMatrix.array,leaves.instanceMatrix.array)
  for(let i=0;i<wood.count;i++){
    const a=wood.instanceMatrix.array
    const x=a[16*i+12]+55,z=a[16*i+14]-68
    const localX=x*.987-z*.159,localZ=x*.159+z*.987
    if(localZ>0)assert.ok(Math.abs(localX+3.4)>9 && localX<38)
  }
  let triangles=0
  for(const mesh of [wood,leaves]){
    assert.ok(mesh.isInstancedMesh&&mesh.castShadow&&mesh.receiveShadow)
    const {attributes,index}=mesh.geometry
    for(const attr of Object.values(attributes)){
      assert.equal(attr.count,attributes.position.count)
      assert.ok(attr.array.every(Number.isFinite))
    }
    assert.ok(index.array.every(i=>i<attributes.position.count))
    triangles+=index.count/3
  }
  assert.ok(triangles<=450)
  const {uv,color,normal}=leaves.geometry.attributes
  const tiles=new Set()
  for(let i=0;i<uv.count;i+=4){
    const u=(uv.getX(i)+uv.getX(i+1))*.5
    const v=(uv.getY(i)+uv.getY(i+2))*.5
    tiles.add(Math.floor(2*u)+2*Math.floor(2*v))
  }
  assert.equal(tiles.size,4)
  assert.ok(Math.min(...color.array)<.85 && Math.max(...color.array)>1)
  assert.ok(Math.min(...normal.array)<-.5 && Math.max(...normal.array)>.5)
})

test('wind advances the same clock in visible and shadow passes without replacing instances',t=>{
  const {scene,tick}=sample(t)
  const meshes=scene.children.slice()
  function compile(material,source){
    const shader={vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,uniforms:{}}
    material.onBeforeCompile(shader)
    return shader
  }
  const clocks=new Set()
  for(const mesh of meshes){
    const pass=compile(mesh.material,ShaderLib.lambert)
    const depth=compile(mesh.customDepthMaterial,ShaderLib.depth)
    for(const s of [pass,depth]){
      clocks.add(s.uniforms.treeTime)
      assert.match(s.vertexShader,/treeTime/)
      assert.match(s.vertexShader,/instanceMatrix/)
    }
    if(mesh.material.alphaTest){
      assert.match(pass.fragmentShader,/through[\s\S]*directLight.color/)
      assert.equal(mesh.customDepthMaterial.map,mesh.material.map)
      assert.equal(mesh.customDepthMaterial.alphaTest,mesh.material.alphaTest)
    }
  }
  assert.equal(clocks.size,1)
  const [clock]=clocks
  assert.equal(clock.value,1)
  tick(school,1.8)
  assert.equal(clock.value,1.8)
  assert.ok(meshes.every((mesh,i)=>mesh===scene.children[i]))
})

test('avoid callback and distant LOD retain the same unobstructed row',t=>{
  const {scene,tick}=sample(t,(x,z)=>z>100)
  assert.equal(scene.children[0].count,13)
  tick({...school,z:320},2)
  assert.equal(scene.children.length,2)
  const [far]=scene.children
  assert.equal(far.count,13)
  assert.equal(far.geometry.index.count/3,4)
  assert.equal(far.castShadow,false)
  assert.equal(far.customDepthMaterial,undefined)
})
