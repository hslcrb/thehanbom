import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene,TextureLoader,Texture,ShaderLib,Matrix4,Vector3} from 'three'
import {landscape,schoolPlantingBlocked} from '../landscape.js'

const school={x:-55,y:1.7,z:95}

function sample(t,avoid,winter) {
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
  const tick=landscape(scene,()=>0,[],avoid,winter)
  tick(school,1)
  return {scene,tick}
}

test('Hanbom keeps its gate clear and instances the bark and crown together',t=>{
  const {scene}=sample(t)
  assert.equal(scene.children.length,12)
  const [wood,leaves,eastWood,eastLeaves]=scene.children.filter(m=>m.name==='나무 근경')
  assert.equal(wood.material.map.name,'/tree-bark.webp')
  assert.equal(leaves.material.map.name,'/leaf-cluster.webp')
  assert.equal(wood.count,31)
  assert.equal(eastWood.count,28)
  assert.deepEqual(eastWood.instanceMatrix.array,eastLeaves.instanceMatrix.array)
  for(let j=0;j<18;j++){
    const a=eastWood.instanceMatrix.array
    const x=a[16*j+12]+55,z=a[16*j+14]-68
    assert.ok(x*.987-z*.159>61.5&&x*.159+z*.987<47)
  }
  for(let j=18;j<eastWood.count;j++){
    const a=eastWood.instanceMatrix.array
    assert.ok(schoolPlantingBlocked(a[16*j+12],a[16*j+14]))
    if(j>=24){
      const x=a[16*j+12]+55,z=a[16*j+14]-68
      assert.ok(Math.abs(x*Math.cos(.16)-z*Math.sin(.16)-97.312)<.01)
    }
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
  const hedges=scene.children.filter(m=>m.name==='남측 생울타리')
  assert.equal(hedges.length,2) // Split across two terrain tiles by the gate.
  const floor=scene.getObjectByName('남측 배수로와 식재지')
  const [pines,tops]=scene.children.filter(m=>m.name==='남측 지주목')
  assert.equal(pines.count,8)
  for(const a of [-17.45,-14.65,-10.9,17.85,19,20.4,22.3,23.5]){
    assert.ok(schoolPlantingBlocked(...world(a,59.1)))
  }
  for(let a=-4;a<=3;a+=.5)assert.ok(!schoolPlantingBlocked(...world(a,58.58)))
  assert.deepEqual(pines.instanceMatrix.array,tops.instanceMatrix.array)
  const count=hedges.reduce((count,m)=>count+m.count,0)
  assert.ok(count>=90&&count<=119)
  assert.equal(hedges[0].geometry,hedges[1].geometry)
  const soil=floor.geometry.attributes.position
  for(const a of [-14,0,21]){
    let high=0
    for(let i=0;i<soil.count;i++)if(soil.getX(i)===a)high=Math.max(high,soil.getY(i))
    assert.ok(a===0 ? high<.24 : high>.39)
  }
  assert.ok(floor.receiveShadow&&floor.material.map.generateMipmaps)
  const extra=[pines,tops,...hedges,floor].reduce((total,m)=>total+m.count*m.geometry.index.count/3,0)
  const gateStrip=hedges[1].geometry.index.count/3*hedges[1].count
  assert.ok(extra-gateStrip<6200&&gateStrip<=256)
  for(const mesh of [...hedges,pines,scene.getObjectByName('나무 근경')]){
    const a=mesh.instanceMatrix.array
    for(let i=0;i<mesh.count;i++){
      const x=a[i*16+12],z=a[i*16+14]
      if(z>95)assert.ok(schoolPlantingBlocked(x,z),'unblocked planting at '+x+','+z)
    }
  }
  for(const [west,east,near,far] of [
    [-39,35,55.5,57.3], // drain
    [-7,7,46,55.4],   // tensile stage
    [16,33,19,50],     // court
    [36,57,14,60],     // parking and footpath
    [37,59,58,62.8],   // vehicle apron
    [50,59,58,74],     // gate
    [37,50,63.45,74],  // clear sidewalk beyond the railing
    [23,37,63.5,67.5], // roadside shelter
    [-44,39,67,79]     // street
  ]){
    for(let a=west;a<=east;a+=.25)for(let b=near;b<=far;b+=.25){
      assert.ok(!schoolPlantingBlocked(...world(a,b)),a+','+b)
    }
  }
  // Distant tiles are retired five per frame. Both sides of the gate
  // must drop their near geometry within the first two updates.
  tick({...school,z:510})
  assert.equal(floor.visible,false)
  tick({...school,z:510})
  assert.ok(!scene.getObjectByName('남측 생울타리'))
})

test('front beds and clipped crowns leave the classroom aisle, stairs and portico clear',t=>{
  const {scene,tick}=sample(t)
  const [wood,crowns]=scene.children.filter(m=>m.name==='본관 조경수')
  const beds=scene.getObjectByName('본관 낮은 관목')
  assert.equal(wood.count,9)
  assert.deepEqual(wood.instanceMatrix.array,crowns.instanceMatrix.array)
  assert.equal(beds.geometry,scene.getObjectByName('남측 생울타리').geometry)
  assert.equal(crowns.material,beds.material)
  assert.equal(crowns.customDepthMaterial,beds.customDepthMaterial)
  const locations=new Set(),mat=new Matrix4(),point=new Vector3()
  const c=Math.cos(.16),s=Math.sin(.16)
  let triangles=0
  for(const m of [wood,crowns,beds]){
    triangles+=m.count*m.geometry.index.count/3
    const vertices=m.geometry.attributes.position
    for(let i=0;i<m.count;i++){
      m.getMatrixAt(i,mat)
      const [x,y,z]=mat.elements.slice(12)
      const lateral=(x+55)*c-(z-68)*s
      const planter=Math.abs(lateral-39.51)<.001
      assert.ok(Math.abs(y-(planter ? .126 : .681))<1e-5,'root on the raised path or planter')
      assert.ok(planter||lateral<32.3,'root clear of the east steps')
      assert.ok(schoolPlantingBlocked(x,z))
      if(m!==crowns){
        const key=[x,z].join(',')
        assert.ok(!locations.has(key))
        locations.add(key)
      }
      for(let j=0;j<vertices.count;j++){
        point.fromBufferAttribute(vertices,j).applyMatrix4(mat)
        const lateral=(point.x+55)*c-(point.z-68)*s
        if(m===beds)assert.ok(lateral<32.3,'no low planting on the steps')
        const a=Math.abs(lateral)
        const b=(point.x+55)*s+(point.z-68)*c
        if(planter){
          assert.ok(a>38.3&&a<40.72&&b> -1.32&&b<1.05)
          continue
        }
        assert.ok(a>6.33&&a<33.2&&b>.4&&b<4.85,'front clearance at '+a+','+b)
        const clearance=point.y-y
        if(b>3.15)assert.ok(clearance>1.73)
        if(b<1.67&&clearance<1.82){
          assert.ok(Math.abs(a-12.75)>.54&&Math.abs(a-26.4)>.54,'condenser clearance')
        }
      }
    }
  }
  assert.ok(!schoolPlantingBlocked(...world(32.3,1.2)))
  assert.ok(triangles<6300)
  assert.ok(beds.count>100)
  for(let a=-36;a<37;a+=.2)for(let b=.6;b<12;b+=.2){
    const u=Math.abs(a)
    if(u<6.5||u>33||b>3||Math.abs(u-12.75)<.8||Math.abs(u-26.4)<.8){
      assert.ok(!schoolPlantingBlocked(...world(a,b)))
    }
  }
  tick({...school,z:285},2)
  assert.equal(scene.getObjectByName('본관 조경수'),undefined)
  assert.equal(scene.getObjectByName('본관 낮은 관목'),undefined)
  tick(school,3)
  assert.deepEqual(beds.instanceMatrix.array,scene.getObjectByName('본관 낮은 관목').instanceMatrix.array)
})

test('winter exposes the same branches, keeps staked pines and restores the May canopy without moving',t=>{
  const winter={value:0},{scene,tick}=sample(t,undefined,winter)
  const near=()=>scene.children.filter(m=>m.name==='나무 근경'&&m.material.map.name==='/tree-bark.webp')
  const may=near().flatMap(m=>[...m.instanceMatrix.array])
  const locations=meshes=>meshes.flatMap(m=>Array.from({length:m.count},(_,i)=>
    m.instanceMatrix.array.slice(i*16+12,i*16+15).join('/'))).sort()
  const initial=locations(near())
  const conifers=scene.children.filter(m=>m.name==='남측 지주목').length
  winter.value=1
  tick(school,2)
  const bare=scene.children.filter(m=>m.name==='겨울 나뭇가지')
  assert.ok(bare.length>0&&bare.every(m=>m.castShadow&&m.receiveShadow))
  assert.ok(bare[0].geometry.index.count>near()[0].geometry.index.count)
  assert.deepEqual(locations([...near(),...bare]),initial)
  assert.equal(scene.children.filter(m=>m.name==='남측 지주목').length,conifers)
  winter.value=0
  tick(school,3)
  assert.deepEqual(near().flatMap(m=>[...m.instanceMatrix.array]),may)
  assert.equal(scene.getObjectByName('겨울 나뭇가지'),undefined)
})
