import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,Vector3,Raycaster} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {basketballCourt as court,basketballPractice,shotGuide,shotStations,previewShot} from '../basketball-physics.js'

test('school GLB and simulation agree on painted floor, clear bore and tube centre',async()=>{
 const bytes=readFileSync(new URL('../public/campus.glb',import.meta.url))
 const loader=new GLTFLoader().register(()=>({name:'No DOM',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
 scene.updateMatrixWorld()
 const down=(x,z)=>new Raycaster(new Vector3(x,5,z),new Vector3(0,-1,0)).intersectObject(scene)
 for(const z of [30,court.east.z]){
  const tile=down(20,z).find(({object})=>object.material.name==='SportBlue')
  assert.ok(Math.abs(tile.point.y-court.floor)<.001)
 }
 for(const {x,y,z} of [court.north,court.south,court.east]){
  // The aiming square is one continuous print. A ray through a corner
  // must only hit one front face and at most one rear face.
  const dir=new Vector3(x===court.east.x?1:0,0,z===court.north.z?-1:z===court.south.z?1:0)
  for(const u of [-.287,.287])for(const height of [3.179,3.613]){
   const origin=new Vector3(x+dir.z*u,height,z-dir.x*u)
   const marks=new Raycaster(origin,dir,.33,.375).intersectObject(scene)
     .filter(hit=>hit.object.material.name==='CourtLine')
   assert.ok(marks.length>0&&marks.length<=2,'overlapping target strips')
   assert.ok(Math.abs(marks[0].distance-.3696)<.0001)
  }
  assert.equal(down(x,z).some(({object})=>object.material.name==='Rim'),false)
  const edge=down(x+court.rimRadius,z).find(({object})=>object.material.name==='Rim')
  assert.ok(Math.abs(edge.point.y-y-court.wireRadius)<.002)
 }
})

test('nine clean practice shots, including both corners and the rotated practice hoop',()=>{
 const g=basketballPractice(),identity=g.ball
 assert.equal(shotStations.length,9)
 assert.equal(shotGuide(shotStations[7]).yaw,-Math.PI/2)
 assert.equal(shotGuide(shotStations[3]).yaw,Math.PI)
 for(const [i,station] of shotStations.entries()){
  const b=g.reset(i),guide=shotGuide(station)
  assert.equal(g.station,station)
  assert.equal(g.ball,identity)
  assert.equal(g.phase,'ready')
  assert.equal(g.result,null)
  assert.ok(g.shoot(guide))
  assert.equal(g.shoot(),false)
  assert.ok(Math.abs(Math.hypot(b.wx,b.wz)-4*Math.PI)<1e-8)
  g.update(.5)
  assert.ok(b.y>court.releaseY&&b.rotation>5)
  assert.equal(g.result,null)
  g.update(2)
  assert.equal(g.result.reason,'swish',station.label)
  assert.ok(g.result.made&&!g.rim&&!g.board)
  assert.equal(g.result.points,station.points)
  const first=g.result
  g.update(14)
  assert.equal(g.phase,'rest')
  assert.equal(g.result,first)
 }
 assert.deepEqual([g.attempts,g.makes,g.score],[9,9,19])
 g.restart()
 assert.deepEqual([g.index,g.attempts,g.makes,g.score],[0,0,0,0])
})

test('position, spin, contacts and scoring are invariant to render cadence',()=>{
 function simulate(fps){
  const g=basketballPractice()
  g.shoot({speed:8.13})
  for(let i=0;i<2*fps;i++)g.update(1/fps)
  return {ball:g.ball,result:g.result,bounces:g.bounces}
 }
 const bank=simulate(30)
 assert.ok(bank.result.board&&bank.result.made)
 assert.equal(bank.result.reason,'bank')
 assert.deepEqual(simulate(60),bank)
 assert.deepEqual(simulate(144),bank)
})

test('a hard rim contact can rebound out or fall into the hoop',()=>{
 const g=basketballPractice()
 g.shoot({speed:7.5})
 g.update(3)
 assert.ok(g.rim&&!g.result.made)
 assert.equal(g.score,0)
 g.reset()
 g.shoot({speed:7.75})
 g.update(3)
 assert.ok(g.rim&&g.result.made)
 assert.deepEqual([g.attempts,g.makes,g.score],[2,1,1])
})

test('backboard and hoop also collide in the perpendicular practice zone',()=>{
 const g=basketballPractice(7)
 g.shoot({speed:8.13})
 g.update(2)
 assert.ok(g.board&&g.result.made)
 g.reset()
 g.shoot({speed:7.5})
 g.update(3)
 assert.ok(g.rim&&!g.result.made)
})

test('a floor miss bounces, settles and cannot score twice',()=>{
 const g=basketballPractice()
 assert.equal(g.shoot({speed:NaN}),false)
 assert.equal(g.shoot({speed:-1}),false)
 assert.equal(g.attempts,0)
 g.shoot({speed:4})
 g.update(1.08)
 assert.equal(g.result.reason,'short')
 assert.ok(g.ball.vy>0&&g.bounces===1)
 g.update(20)
 assert.equal(g.phase,'rest')
 assert.equal(g.ball.vy,0)
 assert.ok(g.bounces>1)
 assert.equal(g.score,0)
})

test('low shots rebound from the padded stanchion and eastern fence',()=>{
 const g=basketballPractice(2)
 g.shoot({yaw:-Math.PI/2,elevation:.22,speed:9})
 g.update(.32)
 assert.ok(g.fence&&g.ball.vx<0&&g.ball.x<31-court.radius)
 g.update(1)
 assert.equal(g.result.reason,'fence')
 g.reset(0)
 g.shoot({elevation:0,speed:13})
 g.update(2)
 assert.ok(g.base)
 assert.equal(g.result.reason,'base')
})

test('the optional preview matches unassisted flight until the first interaction',()=>{
 const g=basketballPractice(),settings=shotGuide(g.station,Math.PI/3)
 const path=previewShot(g.station,settings)
 assert.ok(path.length>20)
 assert.equal(g.attempts,0)
 assert.equal(g.phase,'ready')
 g.shoot(settings)
 for(let i=0;i<path.length-1;i++){
  if(i)g.update(1/30)
  const {x,y,z}=g.ball
  assert.deepEqual(path[i],{x,y,z})
 }
 assert.equal(g.result,null)
 assert.ok(Math.abs(path.at(-1).y-court.rimY)<.02)
 assert.ok(previewShot(g.station,{speed:7.5}).at(-1).y>court.rimY)
})

test('a basket entered from below never scores when the ball falls back',()=>{
 const g=basketballPractice()
 g.shoot({speed:5,elevation:Math.PI/2,spin:0})
 // Put an isolated vertical toss exactly under the aperture.
 g.ball.z=court.north.z
 g.update(.4)
 assert.ok(g.ball.y>court.rimY)
 assert.equal(g.result.reason,'under')
 g.update(3)
 assert.equal(g.makes,0)
})
