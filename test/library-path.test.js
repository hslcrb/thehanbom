import assert from 'node:assert/strict'
import test from 'node:test'
import {libraryCameras,libraryHeight,walkLibrary,insideLibrary,chair,standing,seats} from '../library-path.js'
import reading from '../library-reading.json' with {type:'json'}

test('all gallery starts and the aisle next to each seat are usable',()=>{
 for(const [,slug,p] of libraryCameras){
  if(slug!=='library-seat')assert.ok(insideLibrary(p),slug)
 }
 for(const i of seats.keys()){
  assert.ok(chair(i)[3]>1)
  assert.ok(insideLibrary(standing(i)))
 }
 for(const [x,y] of reading.blockers)assert.ok(!insideLibrary({x,y,level:4}))
})
test('ascend both flights with a level landing and walk back down, without jumping through a rail',()=>{
 const start={x:4.28,y:-1,level:4}
 let p=start
 for(let i=0;i<270;i++){
  const q=walkLibrary(p,0,.05)
  const dh=libraryHeight(q)-libraryHeight(p)
  assert.ok(dh>=-1e-7&&dh<.09)
  if(q.y>5&&q.y<6.2)assert.equal(libraryHeight(q),2.8)
  p=q
 }
 assert.equal(p.level,5)
 assert.equal(libraryHeight(p),5.6)
 const back=walkLibrary(p,0,-13.5)
 assert.ok(back.level===4&&Math.abs(back.y-start.y)<1e-6)
 const middle=walkLibrary(start,0,6.6)
 const opposite=walkLibrary(middle,-9,0)
 assert.ok(opposite.x< -4.5)
 assert.equal(walkLibrary(opposite,0,8).level,5)
 assert.ok(walkLibrary({...start,x:0},0,25).y<0)
 for(let level=5;level<=7;level++){
  const pos={x:0,y:-12,level}
  assert.ok(walkLibrary(pos,0,25).y< -11.2)
  const path=walkLibrary(walkLibrary(pos,10.81,0),0,25)
  assert.ok(path.y>12&&path.level===level)
 }
})
