import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {elevation} from '../city.js'
import {flattenLakes,water} from '../water.js'

function setup(){
  const bytes=readFileSync(new URL('../public/heights.bin',import.meta.url))
  const height=elevation(flattenLakes(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)))
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0x283557,.0008)
  const lakes=water(scene,height)
  return {scene,lakes,get:name=>scene.getObjectByName(name)}
}
const sindae={x:9040,z:-3095,y:65}

test('night follows the scene clock even when initialized after the lakes',()=>{
  const {scene,lakes,get}=setup()
  const lamps=get('신대저수지 수변등'),panel=get('신대저수지 난간등')
  const deck=get('신대저수지 산책로')
  assert.equal(deck.geometry.getAttribute('lightStation').count,deck.count)
  const shader={...T.ShaderLib.lambert,uniforms:{}}
  deck.material.onBeforeCompile(shader)
  const mirrors=scene.children.filter(o=>o.isReflector)
  assert.equal(mirrors.length,1)
  const mirror=mirrors[0]
  lakes.update(sindae,1,false)
  assert.equal(mirror.geometry,get('신대저수지').geometry)
  assert.equal(lamps.visible,false)
  for(const n of [.4,1,0]){
    scene.userData.night={value:n}
    lakes.update(sindae,2,true)
    assert.equal(panel.visible,n>0)
    assert.equal(panel.material.uniforms.power.value,n)
    assert.equal(lamps.material.uniforms.power.value,n)
    assert.equal(shader.uniforms.waterNight.value,n)
    assert.equal(mirror.material.uniforms.night.value,n)
    assert.equal(get('원천저수지').material.uniforms.night.value,n)
    assert.equal(get('만석거 수변등').visible,false)
    assert.equal(get('정다운 다리 수면 조명').visible,n>0)
  }
})

test('globe lights stay in the water by Jeongdaun bridge and away from walkable deck',()=>{
  const {scene,lakes,get}=setup()
  const spheres=get('정다운 다리 수면 조명')
  assert.ok(spheres.count>10)
  for(let i=0;i<spheres.count;i++){
    const m=new T.Matrix4()
    spheres.getMatrixAt(i,m)
    const {x,y,z}=new T.Vector3().setFromMatrixPosition(m)
    assert.ok(x>8980 && x<9090 && z> -3155 && z< -3000)
    assert.ok(lakes.contains(x,z))
    const level=get('신대저수지').position.y
    assert.ok(y>level && y-m.elements[0]<level)
  }
  scene.userData.night={value:1}
  lakes.update({x:0,y:45,z:0},3,true)
  assert.equal(spheres.visible,false)
  assert.equal(scene.children.some(o=>o.isReflector && o.visible),false)
  assert.equal(get('파장저수지 수변등'),undefined)
})
