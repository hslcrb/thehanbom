import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box2,Scene,TextureLoader,Texture,ShapeUtils,Vector2} from 'three'
import {city} from '../city.js'
import {streets} from '../streets.js'
import {landmarkCollision,keepClear,spots} from '../places.js'
import {cityHallClear} from '../cityhall.js'
import {stationClear} from '../station.js'
const data=JSON.parse(readFileSync('public/infill.json'))

test('supplementary outlines are closed and preserve roof area after triangulation',()=>{
 assert.equal(data.length,10425)
 for(const [h,...p] of data){
  assert.ok(p.every(Number.isInteger))
  assert.equal(p.length%2,0)
  assert.equal(p[0],p.at(-2))
  assert.equal(p[1],p.at(-1))
  const ring=[]
  for(let i=0;i<p.length-2;i+=2){
   const x=p[i],z=p[i+1]
   assert.ok(x> -5120&&x<15360&&Math.abs(z)<10240)
   assert.equal(landmarkCollision(x,z)||keepClear(x,z)||stationClear(x,z)||cityHallClear(x,z),false)
   ring.push(new Vector2(x,z))
  }
  const area=Math.abs(ShapeUtils.area(ring))
  assert.ok(area>=24&&area<=520)
  assert.equal(h,area<68?4:area<155?7:area<330?10:13)
  const tris=ShapeUtils.triangulateShape(ring,[])
  const covered=tris.reduce((a,t)=>a+Math.abs(ShapeUtils.area(t.map(i=>ring[i]))),0)
  assert.equal(covered,area)
 }
})

test('neighbouring roofs remain separated after snapping to metre coordinates',()=>{
 const roofs=data.map(([, ...p])=>{
  const ring=[]
  for(let i=0;i<p.length-2;i+=2)ring.push(new Vector2(p[i],p[i+1]))
  const bounds=new Box2().setFromPoints(ring)
  return {ring,bounds}
 }).sort((a,b)=>a.bounds.min.x-b.bounds.min.x)

 function separated(a,b){
  // Check both directions to catch containment and the closest vertex/edge pair.
  for(const [i,p] of a.entries()){
   const q=a[(i+1)%a.length],pq=q.clone().sub(p)
   let inside=false
   for(const [j,r] of b.entries()){
    const s=b[(j+1)%b.length],rs=s.clone().sub(r)
    const rp=p.clone().sub(r),rq=q.clone().sub(r),sp=p.clone().sub(s)
    const t=Math.min(1,Math.max(0,rp.dot(rs)/rs.lengthSq()))
    assert.ok(p.distanceTo(r.clone().addScaledVector(rs,t))>.75)
    assert.ok(rs.cross(rp)*rs.cross(rq)>=0||pq.cross(rp)*pq.cross(sp)>=0)
    if((r.y>p.y)!==(s.y>p.y)&&p.x<r.x+rp.y*rs.x/rs.y)inside=!inside
   }
   assert.equal(inside,false)
  }
 }

 // All bounds are integers. Any pair closer than a metre has overlapping boxes.
 for(const [i,a] of roofs.entries()){
  for(let j=i+1;j<roofs.length;j++){
   const b=roofs[j]
   if(b.bounds.min.x>a.bounds.max.x)break
   if(!a.bounds.intersectsBox(b.bounds))continue
   separated(a.ring,b.ring)
   separated(b.ring,a.ring)
  }
 }
})

test('Ji-dong and Seoho retain nearby low-rise roofs while the new apartment site stays clear',()=>{
 const centres=data.map(([, ...p])=>{
  let a=0,cx=0,cz=0
  for(let i=0;i<p.length-2;i+=2){
   const [x,z,u,v]=p.slice(i,i+4)
   const cross=x*v-z*u
   a+=cross
   cx+=cross*(x+u)
   cz+=cross*(z+v)
  }
  return [cx/(3*a),cz/(3*a)]
 })
 const count=(x,z,r)=>centres.filter(([u,v])=>Math.hypot(u-x,v-z)<r).length
 assert.equal(count(4660,-2192,300),195)
 assert.equal(count(1100,-1100,300),272)
 assert.equal(count(4731,-2076,40),0)
 assert.equal(count(-55,68,120),0)
})

test('the supplemental layer blocks walking inside a building and keeps the ground spawns open',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 globalThis.document={createElement:()=>({getContext:()=>({})})}
 t.after(()=>{delete globalThis.document})
 const roads=streets()
 roads.index(data)
 for(const [title,,[x,z,h]] of spots)if(h<=2)assert.equal(roads.blocked(x,z),false,title)
 for(const [,x,z,x1,z1,x2,z2] of data.filter(row=>row.length===11).slice(0,30)){
  assert.ok(roads.blocked((x+x1+x2)/3,(z+z1+z2)/3))
 }
})

test('low-rise stair enclosures and parapets stay finite and are released when the tile recedes',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const scene=new Scene(),building=[7,150,100,172,100,172,120,150,120,150,100]
 const stream=city(scene,()=>17,[building],new Map([[building,1]]))
 stream({x:180,z:145},1500)
 const g=scene.children[0].geometry
 for(const attribute of Object.values(g.attributes))assert.ok(attribute.array.every(Number.isFinite))
 g.computeBoundingBox()
 assert.ok(g.boundingBox.max.y>24)
 assert.ok(g.boundingBox.max.x<=172&&g.boundingBox.min.x>=150)
 stream({x:1220,z:200},1500)
 assert.equal(scene.children.length,1)
 assert.ok(scene.children[0].geometry.attributes.position.count<g.attributes.position.count)
})
