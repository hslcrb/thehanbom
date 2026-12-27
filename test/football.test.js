import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {football} from '../football.js'
import {school,stadium,local,landmarkCollision} from '../places.js'

const close=(a,b,tolerance=.001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} differs from ${b}`)
function fixture(site){
 const scene=new T.Scene(),game=football(scene,()=>40)
 assert.equal(game.active,false)
 const pose=game.start(site)
 const [x,z,yaw,pitch]=pose
 const player={x,z}
 const ball=scene.getObjectByName('Football')
 return {game,ball,player,yaw,pitch,pose}
}

for(const site of ['campus','stadium']){
 test(site+' shot starts on the pitch and counts only a complete crossing',()=>{
  const {game,ball,player,yaw,pitch,pose}=fixture(site)
  assert.equal(landmarkCollision(player.x,player.z),false)
  assert.equal(game.near,true)
  assert.equal(ball.geometry.parameters.radius,.11)
  const point=ball.getWorldPosition(new T.Vector3())
  if(site==='campus'){
   const [a,b]=local(point.x,point.z,school)
   close(a,-24);close(b,35);close(point.y,40.19)
  }else{
   const [a,b]=local(point.x,point.z,{...stadium,angle:.1164})
   close(a,0);close(b,-41.5);close(point.y,40.27)
  }
  const rotation=ball.quaternion.clone()
  assert.equal(game.kick(yaw,pitch),true)
  assert.equal(game.kick(yaw,pitch),false)
  game.update(.4,player)
  assert.ok(ball.position.y>.5)
  assert.ok(rotation.angleTo(ball.quaternion)>.01)
  assert.equal(game.score,0)
  game.update(.4,player)
  assert.equal(game.score,1)
  assert.equal(game.near,false)
  game.update(2.4,player)
  assert.equal(game.near,true)
  assert.equal(game.score,1)
  assert.deepEqual(game.reset(),pose)
  assert.equal(game.score,1)
  game.end()
  game.update(.1,player)
  assert.equal(game.active,false)
  assert.equal(game.near,false)
  assert.equal(game.kick(yaw,pitch),false)
  assert.equal(ball.parent.visible,false)
  game.start(site)
  assert.equal(game.score,0)
 })
 test(site+' opposite end scores using the same goal dimensions',()=>{
  const {game,ball,yaw,pitch}=fixture(site)
  ball.position.z=-ball.position.z
  const player=ball.getWorldPosition(new T.Vector3())
  game.update(.01,player)
  assert.equal(game.kick(yaw+Math.PI,pitch),true)
  game.update(.8,player)
  assert.equal(game.score,1)
 })
}

test('distance, high chips, wide misses and a post rebound cannot award a goal',()=>{
 const {game,ball,player,yaw,pitch}=fixture('campus')
 game.update(.1,{x:player.x+10,z:player.z})
 assert.equal(game.kick(yaw,pitch),false)
 for(const [direction,lift] of [[yaw+.5,pitch],[yaw,.24]]){
  game.reset()
  game.kick(direction,lift)
  game.update(1.5,player)
  assert.equal(game.score,0)
  game.update(1.4,player)
  assert.equal(game.near,true)
 }
 game.kick(yaw+Math.atan(1.56/11),pitch)
 game.update(.95,player)
 assert.equal(game.score,0)
 assert.ok(ball.position.z>-21)
})

test('fixed substeps give the same flight at different frame rates and a controllable dribble',()=>{
 const {game,ball,player,yaw,pitch}=fixture('stadium')
 game.kick(yaw,pitch)
 for(let i=0;i<12;i++)game.update(1/30,player)
 const expected=ball.position.clone()
 game.reset();game.kick(yaw,pitch)
 for(let i=0;i<48;i++)game.update(1/120,player)
 close(expected.distanceTo(ball.position),0)
 game.reset()
 game.kick(yaw,-1.2)
 game.update(2,player)
 assert.equal(game.score,0)
 assert.ok(ball.position.z< -43&&ball.position.z> -48)
 close(ball.position.y,.11)
 assert.equal(game.near,false)
 game.update(.01,ball.getWorldPosition(new T.Vector3()))
 assert.equal(game.near,true)
})


test('the ball stays inside the smaller, raked school net at both ends',()=>{
 for(const side of [-1,1]){
  const {game,ball,yaw,pitch}=fixture('campus')
  ball.position.z=side*10
  const player=ball.getWorldPosition(new T.Vector3())
  game.update(.01,player)
  assert.equal(game.kick(yaw+(side===1?Math.PI:0),pitch),true)
  let end=0
  for(let i=0;i<240;i++){
   game.update(1/240,player)
   const {y,z}=ball.position
   end=Math.max(end,side*z)
   assert.ok(side*z<=21+1.14-.45*Math.min(y/2.04,1)+.002)
  }
  assert.ok(end>21.55)
  assert.equal(game.score,1)
 }
})

test('a shot two metres to the side fits the stadium and misses the school goal',()=>{
 for(const site of ['campus','stadium']){
  const {game,player,yaw,pitch}=fixture(site)
  assert.ok(game.kick(yaw+Math.atan(2/11),pitch))
  game.update(1,player)
  assert.equal(game.score,site==='campus'?0:1)
 }
})
