import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {Scene,Vector3,Raycaster,Color} from 'three'
import {school} from '../places.js'
import {streetscape} from '../crossings.js'
import {schoolPaint} from '../school-paint.js'
import {elevation} from '../city.js'

function road(low=false,height=()=>12){
  const scene=new Scene()
  const update=schoolPaint(scene,height,low)
  const mesh=scene.getObjectByName('Hanbom road markings')
  return {update,mesh}
}

function point(a,b){
  const c=Math.cos(school.angle),s=Math.sin(school.angle)
  return new Vector3(school.x+c*a+s*b,25,school.z-s*a+c*b)
}

function inspect(mesh){
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  const color=new Color()
  return (a,b)=>{
    ray.set(point(a,b),down)
    const hit=ray.intersectObject(mesh)[0]
    return hit&&color.fromBufferAttribute(mesh.geometry.attributes.color,hit.face.a).getHex()
  }
}

test('school paint follows the actual triangle grid, including on a non-flat test surface',()=>{
  const bytes=readFileSync('public/heights.bin')
  const terrain=elevation(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2))
  // The campus is mostly level. Force a crease at every possible tile edge.
  const fold=t=>Math.abs((t+20480)%80-40)
  const height=(x,z)=>terrain(x,z)+.13*fold(x)+.11*fold(z)+.17*fold(x+z)
  const g=road(false,height).mesh.geometry
  const p=g.getAttribute('position'),i=g.index.array
  assert.ok(i.length<1800)
  for(let n=0;n<i.length;n+=3){
    const tri=Array.from(i.slice(n,n+3),j=>new Vector3().fromBufferAttribute(p,j))
    const [a,b,c]=tri
    const normal=b.clone().sub(a).cross(c.clone().sub(a))
    assert.ok(normal.y>0,'paint faces the camera from above')
    const center=a.add(b).add(c).divideScalar(3)
    assert.ok(Math.abs(center.y-height(center.x,center.z)-.012)<.0001)
  }
})

test('six crossings and the red strip leave gaps at the curb and gate',()=>{
  const at=inspect(road().mesh)
  const white=0xdeddd1
  for(const [a,b] of [[-14,73.462],[3.45,72.615],[91,68.7]]){
    assert.equal(at(a-1,b+.545),white)
    assert.equal(at(a-1,b+.045),undefined)
    assert.equal(at(a-1,b+5.26),undefined)
    assert.equal(at(a-1,b-5.26),undefined)
  }
  for(const [a,b] of [[-5.73,80.74],[102.44,59.87],[102.49,76.69]]){
    assert.equal(at(a,b-1),white)
    assert.equal(at(a-.5,b-1),undefined)
    assert.equal(at(a+3,b-1),undefined)
  }
  assert.equal(at(87.45,68.86),0xa25148)
  for(let a=51;a<=60;a++)assert.equal(at(a,70.4),undefined)
})

test('opposing stop bars align with the correct lanes and the hump has two colours',()=>{
  const at=inspect(road().mesh)
  for(const [a,b,d] of [[84.8,68.98,1],[96.8,68.44,-1]]){
    assert.equal(at(a+d*.11,b+d*2.5),0xdeddd1)
    assert.equal(at(a-d*.11,b-d*2.5),undefined)
  }
  const paint=new Set()
  for(let a=37.9;a<41;a+=.2)paint.add(at(a,71))
  assert.deepEqual(paint,new Set([0xdeddd1,0xeac153]))
  assert.equal(at(39.4,77),undefined)
})

test('one deterministic mesh is reused at both quality levels and hidden at distance',()=>{
  for(const low of [true,false]){
    const {mesh,update}=road(low)
    const g=mesh.geometry
    assert.equal(mesh.visible,false)
    update(point(24,70))
    assert.equal(mesh.visible,true)
    update(point(24,70).setY(320))
    assert.equal(mesh.visible,false)
    update(point(355,70))
    assert.equal(mesh.visible,false)
    update(point(91,69))
    assert.equal(mesh.visible,true)
    assert.equal(mesh.geometry,g)
    assert.ok(mesh.material.map.image.data.some((x,i)=>i%4===3&&x===0))
  }
})

test('the city streetscape updates school markings during vertical-only camera movement',()=>{
  const scene=new Scene()
  const update=streetscape(scene,()=>12,false)
  const mesh=scene.getObjectByName('Hanbom road markings')
  const eye=point(39,72)
  update(eye)
  assert.equal(mesh.visible,true)
  update(eye.setY(249))
  assert.equal(mesh.visible,false)
  update(eye.setY(13.6))
  assert.equal(mesh.visible,true)
})
