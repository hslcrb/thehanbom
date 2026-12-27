import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {readFileSync} from 'node:fs'
import {stamp,schoolBulbs,mappedBulbs,lamplight} from '../lamplight.js'
import {local,school,spots} from '../places.js'
import {streetside} from '../streetside.js'
import {monumentLights} from '../floodlights.js'
import points from '../crossings.json' with {type:'json'}

test('street lamps use the actual arm offset of every mapped pole',()=>{
 const bulbs=mappedBulbs()
 assert.equal(bulbs.length,points.lights.length)
 for(const [i,[x,z,h]] of bulbs.entries()){
  const [u,v,a]=points.lights[i]
  assert.ok(Math.abs(Math.hypot(x-u,z-v)-2.22)<1e-7)
  assert.ok(Math.abs((x-u)*Math.sin(a/1000)+(z-v)*Math.cos(a/1000))<1e-6)
  assert.equal(h,7.96)
 }
})
test('both lamp levels and the corner pole follow the inclined school road',()=>{
 const lights=schoolBulbs()
 assert.equal(lights.length,9)
 const list=lights.map(([x,z,h])=>[...local(x,z),h])
 for(let i=0;i<8;i+=2){
  const [a,b,h]=list[i],[u,v,H]=list[i+1]
  assert.ok(h===3.837&&H===9.014)
  assert.ok(Math.abs(u-a-.834)<1e-5)
  assert.ok(Math.abs(Math.abs(b-v)-2.31)<1e-5)
 }
 const [a,b]=list.at(-1)
 assert.ok(Math.abs(a-70.68)<1e-5&&Math.abs(b-65.27)<1e-5)
})
test('no wrapped or doubled energy between the deck and streets at ground level',()=>{
 const texels=new Uint8Array(512*512*4)
 const sample=(x,z,c=0)=>texels[4*(512*z+x)+c]
 stamp(texels,.5,.5,9,true)
 stamp(texels,7.5,.5,3.8)
 assert.equal(sample(0,0),0)
 assert.equal(sample(0,0,2),214)
 assert.equal(sample(7,0,1),214)
 assert.ok(sample(6,0,2)<sample(2,0,2))
 assert.ok(sample(6,0,1)>sample(2,0,1))
 for(const c of [0,1,2]){
  assert.equal(sample(511,0,c),0)
  assert.equal(sample(0,511,c),0)
 }
 stamp(texels,.5,.5,9,true)
 assert.equal(sample(0,0,2),255)
})
test('night lighting follows the clock without rebuilding the lamp atlas each frame',t=>{
 t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
 const scene=new T.Scene(),height=()=>30
 const night=scene.userData.night={value:0}
 const viaduct=streetside(scene,height)
 assert.equal(viaduct.userData.bulbs.length,28)
 const lamp=lamplight(scene,height,viaduct)
 const dots=scene.getObjectByName('Streetlight lenses')
 const shader={...T.ShaderLib.lambert,uniforms:{}}
 lamp.shader(shader)
 lamp.update(school)
 assert.equal(dots.visible,false)
 assert.equal(shader.uniforms.lampLevel,night)
 night.value=.8
 lamp.update(school)
 assert.ok(dots.visible)
 const texture=shader.uniforms.lampGrid.value,version=texture.version
 assert.ok(texture.image.data.some(x=>x))
 lamp.update({x:school.x+2,z:school.z})
 assert.equal(texture.version,version)
 lamp.update({x:480,z:180})
 assert.ok(texture.version>version)
})
test('every night shortcut goes to an existing viewpoint',()=>{
 const html=readFileSync('index.html','utf8')
 const panel=html.match(/id="night-view".*?<\/select>/s)[0]
 const options=[...panel.matchAll(/option value="([^"]+)"/g)]
 assert.ok(options.length>=9)
 for(const [,slug] of options)assert.ok(spots.some(row=>row[1]===slug),slug)
})
test('the historic landmarks retain roof falloff and window lights share one live uniform',()=>{
 const night={value:0}
 for(const file of ['palace','paldal','hwaseo']){
  const buf=readFileSync('public/'+file+'.glb')
  const json=JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)))
  // Geometry remains binary. Omit texture decoding in headless Node.
  const group=new T.Group()
  for(const {name} of json.materials)group.add(new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({name})))
  monumentLights(group,file,night)
  let count=0
  for(const {material} of group.children){
   const s={...T.ShaderLib.standard,uniforms:{}}
   material.onBeforeCompile(s)
   if(s.uniforms.monumentNight){
    count++
    assert.equal(s.uniforms.monumentNight,night)
    if(['slate','tile','tiles'].includes(material.name))assert.match(s.fragmentShader,/irradiance=vec3\(\.0/)
   }
  }
  assert.equal(count,file==='hwaseo'?3:group.children.length)
 }
})
