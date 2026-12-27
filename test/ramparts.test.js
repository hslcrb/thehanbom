import test from 'node:test'
import assert from 'node:assert/strict'
import {TextureLoader,Texture,Scene,Raycaster,Vector3} from 'three'
import {traces,posts,nearestWall,rampartBlocked,rampartLift} from '../rampart-path.js'
import {wallSections,ramparts} from '../rampart-mesh.js'

test('measured wall ends, grade, battlement and ramp share one plan',()=>{
 assert.equal(traces.length,5)
 assert.equal(posts.length,17)
 assert.equal(Math.round(traces.reduce((sum,path)=>sum+path.length,0)),5320)
 assert.deepEqual(traces.map(t=>[t.at(0).h,t.at(t.length).h]),[[6.2,5.7],[5.7,5.1],[4.38,6.2],[5.8,4.38],[5.15,5.8]])
 const height=(x,z)=>10+.12*x+.01*z
 const route=traces[0]
 const edge=route.at(311)
 for(const w of [-2,.15,2,3,4,7,11,13]){
  const {x,z}=route.at(311,w)
  assert.equal(rampartBlocked(x,z),w===.15)
  const y=rampartLift(x,z,0,height)
  if(w>1&&w<4.2)assert.ok(Math.abs(y+height(x,z)-height(edge.x,edge.z)-5.52)<.002)
  else if(w>4.2&&w<11.6)assert.ok(y>0&&y<5.52)
  else assert.equal(y,0)
 }
 for(const x of [4202.5,4242.9,4244,4201])assert.equal(rampartLift(x,-3050.92),0)
})

test('eight road passages allow travel below decks and support a second route on top',()=>{
 assert.equal(traces.reduce((n,t)=>n+t.openings.length,0),8)
 for(const path of traces)for(const [a,b] of path.openings){
  const d=(a+b)/2
  for(const offset of [-1,.1,2.45,4.05]){
   const {x,z}=path.at(d,offset)
   assert.equal(rampartBlocked(x,z),false)
   assert.equal(rampartLift(x,z),0)
   assert.ok(nearestWall(x,z).under)
   if(offset>2)assert.ok(rampartLift(x,z,5)>4)
  }
 }
})

test('both resolutions have finite textured surfaces with valid indices',()=>{
 let counts=[]
 for(const level of [false,true]){
  let n=0
  for(const section of wallSections((x,z)=>Math.sin(x*.018)+.23*z))for(const g of section.build(level)){
   if(!g)continue
   const size=g.attributes.position.count
   for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,size)
    assert.ok(attr.array.every(Number.isFinite))
   }
   assert.ok(g.index.array.every(i=>i<size))
   n+=g.index.count/3
  }
  counts.push(n)
 }
 assert.ok(counts[1]>2*counts[0]&&counts[1]<200000)
})

test('the near mesh has actual holes, a crest and no duplicate distant surface',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const s=new Scene(),visit=ramparts(s,()=>0,false)
 visit({x:0,y:2,z:0})
 assert.equal(s.children.length,0)
 const {x,z}=traces[0].at(311,2.25)
 visit({x,y:9,z})
 const ray=new Raycaster(new Vector3(x,8,z),new Vector3(0,-1,0))
 const hits=ray.intersectObjects(s.children.filter(o=>o.visible))
 assert.equal(hits.length,1)
 assert.ok(Math.abs(hits[0].point.y-5.52)<.01)
 let gap=0,brick=0
 for(let d=309;d<314;d+=.05){
  const p=traces[0].at(d,2.45)
  const shot=new Raycaster(new Vector3(p.x,p.h+.79,p.z),new Vector3(-p.nx,0,-p.nz).normalize(),0,3)
  if(shot.intersectObjects(s.children.filter(o=>o.visible)).length)brick++
  else gap++
 }
 assert.ok(gap>6&&brick>45)
 visit({x:0,y:2,z:0})
 assert.ok(!s.children.some(o=>o.visible))
})
