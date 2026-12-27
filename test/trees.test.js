import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,TextureLoader,Texture,ShaderLib} from 'three'
import {landscape,schoolPlantingBlocked} from '../landscape.js'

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
  assert.equal(scene.children.length,8)
  const [wood,leaves,eastWood,eastLeaves]=scene.children.filter(m=>m.name==='나무 근경')
  assert.equal(wood.material.map.name,'/tree-bark.webp')
  assert.equal(leaves.material.map.name,'/leaf-cluster.webp')
  assert.equal(wood.count,31)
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
    if(localZ>0)assert.ok(localZ>60 && localX<36 && (localZ<63||localX<18))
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
    if(!mesh.isInstancedMesh)continue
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
  assert.equal(scene.getObjectByName('나무 근경').count,13)
  assert.equal(scene.getObjectByName('남측 생울타리'),undefined)
  tick({...school,z:320},2)
  const distant=scene.children.filter(m=>m.isInstancedMesh)
  assert.equal(distant.length,2)
  const [far]=distant
  assert.equal(far.count,13)
  assert.equal(far.geometry.index.count/3,4)
  assert.equal(far.castShadow,false)
  assert.equal(far.customDepthMaterial,undefined)
})


const world=(a,b)=>[-55+a*Math.cos(.16)+b*Math.sin(.16),68-a*Math.sin(.16)+b*Math.cos(.16)]
test('the south planting fits between the drain and fence, leaving court and vehicle access open',t=>{
  const {scene,tick}=sample(t)
  const hedge=scene.getObjectByName('남측 생울타리')
  const floor=scene.getObjectByName('남측 배수로와 식재지')
  const [pines,tops]=scene.children.filter(m=>m.name==='남측 지주목')
  assert.equal(pines.count,6)
  assert.deepEqual(pines.instanceMatrix.array,tops.instanceMatrix.array)
  assert.ok(hedge.count>=80&&hedge.count<=115)
  assert.ok(floor.receiveShadow&&floor.material.map.generateMipmaps)
  const extra=[pines,tops,hedge,floor].reduce((total,m)=>total+m.count*m.geometry.index.count/3,0)
  assert.ok(extra<6200)
  for(const mesh of [hedge,pines,scene.getObjectByName('나무 근경')]){
    const a=mesh.instanceMatrix.array
    for(let i=0;i<mesh.count;i++){
      const x=a[i*16+12],z=a[i*16+14]
      if(z>95)assert.ok(schoolPlantingBlocked(x,z),'unblocked planting at '+x+','+z)
    }
  }
  for(const [west,east,near,far] of [
    [-39,35,55.5,57.3], // drain
    [-12,5,46,55.4],   // tensile stage
    [16,33,19,50],     // court
    [36,57,14,60],     // parking and footpath
    [37,53,58,74],     // gate
    [23,37,63.5,67.5], // roadside shelter
    [-44,39,67,79]     // street
  ]){
    for(let a=west;a<=east;a+=.25)for(let b=near;b<=far;b+=.25){
      assert.ok(!schoolPlantingBlocked(...world(a,b)),a+','+b)
    }
  }
  tick({...school,z:510})
  assert.equal(floor.visible,false)
  assert.equal(scene.getObjectByName('남측 생울타리'),undefined)
})
