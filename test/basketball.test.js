import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {basketballLink,playerPose,courtNets,courtGame} from '../basketball.js'
import {shotGuide,shotStations} from '../basketball-physics.js'
import {school,landmarkCollision} from '../places.js'

test('all nine player eyes are clear of fences and face a visible target',()=>{
 for(const [i,s] of shotStations.entries()){
  const {x,z,y,yaw,tilt}=playerPose(s),p=new T.PerspectiveCamera(66,.75,.058,24000)
  assert.equal(basketballLink('#basketball-'+(i+1)),i)
  p.position.set(x,y,z)
  p.rotation.set(tilt*.61,yaw,0,'YXZ')
  p.updateMatrixWorld()
  const aim=new T.Vector3(s.hoop.x,s.hoop.y,s.hoop.z).project(p)
  assert.ok(Math.abs(aim.x)<.001&&aim.y>0&&aim.y<.28)
  const world=new T.Vector3(x,0,z).applyAxisAngle(new T.Vector3(0,1,0),school.angle)
  assert.equal(landmarkCollision(school.x+world.x,school.z+world.z),false)
 }
 assert.equal(basketballLink('#basketball'),0)
 for(const s of ['#basketball-0','#basketball-10','#basketball-a','#football-campus','#fence',''])assert.equal(basketballLink(s),-1)
})

test('only the chosen net stretches and all its vertices return to their original position',async()=>{
 const bytes=readFileSync('public/campus.glb')
 const loader=new GLTFLoader().register(()=>({name:'Mock',loadTexture:async()=>new T.Texture()}))
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')
 let attr
 scene.traverse(o=>{if(o.material?.name==='CourtLine')attr=o.geometry.attributes.position})
 const original=attr.array.slice(),deform=courtNets(scene)
 for(const i of [0,3,7]){
  const {hoop}=shotStations[i]
  deform(hoop,.053)
  let count=0
  for(let j=0;j<attr.count;j++){
   if(attr.getY(j)===original[3*j+1])continue
   count++
   assert.ok(Math.hypot(attr.getX(j)-hoop.x,attr.getZ(j)-hoop.z)<.26)
   assert.ok(attr.getY(j)>2.64)
  }
  assert.ok(count>300)
  deform(null)
  assert.deepEqual(attr.array,original)
 }
})

function play(t){
 const restore={}
 const elements={}
 const el=()=>({
  disabled:false,hidden:false,add(){this.length++},length:0,
  classList:{toggle(){},remove(){}},setAttribute(k,v){this[k]=v},
  click(){if(!this.disabled)this.onclick()},blur(){}
 })
 for(const [name,v] of Object.entries({
  document:{querySelector:s=>elements[s]??=el(),body:el()},
  Option:class {},history:{replaceState(a,b,hash){location.hash=hash}},location:{hash:''}
 })){
  restore[name]=globalThis[name]
  globalThis[name]=v
 }
 t.after(()=>{for(const k in restore){
  if(restore[k]===undefined)delete globalThis[k]
  else globalThis[k]=restore[k]
 }})
 const model=new T.Group(),camera=new T.PerspectiveCamera()
 model.position.set(school.x,37,school.z)
 model.rotation.y=school.angle
 const game=courtGame(model,true)
 function step(seconds){
  for(let i=0;i<Math.round(60*seconds);i++)game.update(1/60,camera)
 }
 return {game,step,camera,get:id=>elements['#'+id]}
}

test('the tutorial makes a real basket, restores its settings and leaves on foot',t=>{
 const {game,step,camera,get}=play(t)
 game.start(0)
 step(.1)
 const speed=get('release-speed').value
 assert.equal(location.hash,'#basketball')
 assert.ok(Math.abs(camera.position.y-38.79)<.0001)
 get('more-power').click()
 assert.ok(Math.abs(get('release-speed').value-speed-.02)<1e-6)
 get('less-power').click()
 assert.ok(Math.abs(get('release-speed').value-speed)<1e-6)
 game.drag(-24,1)
 assert.ok(get('shot-angle').textContent.includes('좌'))
 get('realign').click()
 get('throw').click()
 step(.5)
 assert.equal(get('throw').disabled,true)
 for(let i=0;i<300;i++)game.update(0,camera)
 assert.equal(get('hoop-score').textContent,'0점')
 step(2.5)
 assert.equal(get('hoop-score').textContent,'1점')
 assert.equal(get('release-speed').value,speed)
 get('next-basket').click()
 assert.equal(location.hash,'#basketball-2')
 game.leave()
 assert.equal(location.hash,'#court-floor')
 assert.equal(game.active,false)
 assert.ok(get('practice').hidden)
})

test('a nine-shot round preserves the score and locks assistance until the final shot',t=>{
 const {game,get,step}=play(t)
 game.start(4)
 get('round').click()
 for(const [i,station] of shotStations.entries()){
  assert.equal(get('hoop-place').selectedIndex,i)
  assert.equal(get('trajectory').textContent,'궤적 끔')
  assert.ok(get('trajectory').disabled&&get('realign').disabled&&get('next-basket').disabled)
  const power=get('release-speed')
  power.value=shotGuide(station).speed.toFixed(2)
  power.oninput()
  get('throw').click()
  step(5)
 }
 assert.equal(get('hoop-count').textContent,'9 / 9 성공')
 assert.equal(get('hoop-score').textContent,'19점')
 assert.equal(get('throw').textContent,'재도전')
 get('throw').click()
 assert.equal(get('hoop-score').textContent,'0점')
 get('round').click()
 assert.ok(!get('trajectory').disabled)
 game.leave()
})
