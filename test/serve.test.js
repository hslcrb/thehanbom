import test from 'node:test'
import assert from 'node:assert/strict'
import {serveCourt,serveDefaults,servePractice,aimFor,landingZone} from '../serve.js'

const degrees=n=>n*Math.PI/180
function serve(settings){
 const game=servePractice()
 assert.ok(game.hit(settings))
 game.update(4)
 assert.ok(game.result)
 return game
}

test('size 5 ball starts behind the line, then scores only its first bounce',()=>{
 const game=servePractice(),{ball,target}=game
 assert.equal(serveCourt.netHeight,2.24)
 assert.ok(Math.abs(serveCourt.radius*2*Math.PI-.66)<.001)
 assert.equal(ball.y,2.25)
 assert.ok(ball.z>9&&ball.z<10)
 assert.equal(game.phase,'ready')
 assert.ok(game.hit())
 assert.equal(game.hit(),false)
 assert.equal(game.phase,'flight')
 game.update(.7)
 assert.equal(game.result,null)
 assert.ok(ball.z<0&&game.clearance>.4)
 game.update(.59)
 assert.equal(game.phase,'landed')
 assert.ok(ball.vy>0)
 const result=game.result
 assert.equal(result.reason,'target')
 assert.ok(result.onTarget&&result.inBounds)
 assert.equal(game.target,target)
 game.update(10)
 assert.equal(game.phase,'rest')
 assert.equal(ball.y,serveCourt.radius)
 assert.equal(game.result,result)
 assert.equal(game.hit(),false)
 assert.deepEqual([game.attempts,game.ins,game.hits],[1,1,1])
 game.reset()
 assert.notEqual(game.target,target)
 assert.equal(game.ball,ball)
 assert.equal(game.result,null)
})

test('assisted serves reach all six receiving regions and the target sequence repeats',()=>{
 const game=servePractice()
 assert.deepEqual(aimFor(game.target),serveDefaults)
 const first=game.target
 for(const zone of [6,1,4,5,2,3]){
  const t=game.target
  assert.equal(t.zone,zone)
  const settings=aimFor(t)
  assert.ok(Math.abs(settings.aim)<degrees(28))
  assert.ok(settings.speed>=8&&settings.speed<=26)
  assert.ok(settings.elevation<=degrees(55))
  assert.ok(game.hit(settings))
  game.update(2.2)
  const r=game.result
  assert.equal(r.zone,zone)
  assert.ok(r.clearance>.3&&r.onTarget)
  assert.ok(Math.hypot(r.x-t.x,r.z-t.z)<.05)
  game.reset()
 }
 assert.equal(game.hits,6)
 assert.equal(game.target,first)
 game.restart()
 assert.deepEqual([game.attempts,game.ins,game.hits],[0,0,0])
})

test('line contacts count and the opposite team faces the server',()=>{
 assert.equal(landingZone(-4.5,-9),1)
 assert.equal(landingZone(4.5,-9),5)
 assert.equal(landingZone(0,-3),3)
 assert.equal(landingZone(0,-3.01),6)
 for(const [x,z] of [[0,0],[-4.51,-8],[0,-9.001],[4.51,-1],[0,4]])
  assert.equal(landingZone(x,z),null)
})

test('a low serve can rebound from the mesh, drop short, or pass under the net',()=>{
 const mesh=serve({elevation:degrees(9)})
 assert.equal(mesh.result.reason,'net')
 assert.ok(mesh.net&&!mesh.cord)
 assert.ok(mesh.result.z>0)
 assert.equal(mesh.clearance,null)
 const low=serve({elevation:0})
 assert.equal(low.result.reason,'under')
 assert.ok(low.result.z<0&&low.clearance<0)
 assert.equal(serve({speed:8}).result.reason,'short')
})

test('a glancing hit can cross legally, while a steeper cord impact rebounds',()=>{
 const clip=serve({elevation:degrees(12.8)})
 assert.ok(clip.cord&&clip.net&&clip.result.inBounds)
 assert.equal(clip.result.zone,3)
 assert.equal(clip.ins,1)
 assert.equal(clip.hits,0)
 const blocked=serve({elevation:degrees(12.5)})
 assert.ok(blocked.cord&&!blocked.result.inBounds)
 assert.equal(blocked.result.reason,'net')
 assert.equal(blocked.ins,0)
})

test('high and wide misses, outside antenna and room strikes cannot score',()=>{
 for(const [options,reason] of [
  [{elevation:degrees(30)},'long'],[{aim:-.36},'wide'],[{aim:.5},'antenna'],
  [{speed:26},'wall'],[{aim:1},'wall'],[{speed:29,elevation:1},'ceiling']
 ]){
  const game=servePractice()
  game.hit(options)
  const {radius:r,minX,maxX,minZ,maxZ,ceiling}=serveCourt
  for(let i=0;i<800;i++){
   const {x,y,z}=game.update(.01)
   assert.ok(x>=minX+r&&x<=maxX-r&&z>=minZ+r&&z<=maxZ-r&&y>=r&&y<=ceiling-r)
  }
  assert.equal(game.result.reason,reason)
  assert.equal(game.result.zone,null)
  assert.equal(game.ins,0)
  assert.equal(game.attempts,1)
 }
})

test('topspin dips the serve, drag and angular damping slow the ball',()=>{
 assert.ok(serve({spin:6}).result.z>serve({spin:-2}).result.z)
 const game=servePractice()
 game.hit()
 const b=game.update(.45)
 assert.ok(b.spin>0&&b.spin<serveDefaults.spin&&b.rotation>0)
 assert.ok(Math.hypot(b.vx,b.vy,b.vz)<serveDefaults.speed)
})

test('fixed steps are independent of frame rate, resets and paused feeds',()=>{
 function frame(hz){
  const game=servePractice()
  game.hit({elevation:degrees(12.8)})
  for(let i=0;i<hz*2;i++)game.update(1/hz)
  return [game.ball,game.result]
 }
 assert.deepEqual(frame(30),frame(144))
 const g=servePractice()
 assert.equal(g.hit({speed:0}),false)
 assert.equal(g.hit({elevation:NaN}),false)
 const t=g.target
 g.hit()
 const initial={...g.ball}
 for(const seconds of [0,-1,NaN,Infinity])g.update(seconds)
 assert.deepEqual(g.ball,initial)
 g.update(.3);g.reset()
 assert.equal(g.target,t)
 assert.equal(g.attempts,0)
})
