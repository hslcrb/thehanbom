import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {farmland} from '../farmland.js'

const json=name=>JSON.parse(readFileSync('public/'+name+'.json'))
const fields=json('farmland')
function inside(p,x,z){
 let hit=false
 for(let i=2,j=p.length-2;i<p.length;j=i,i+=2){
  if((p[i+1]>z)!==(p[j+1]>z)&&x<p[i]+(p[j]-p[i])*(z-p[i+1])/(p[j+1]-p[i+1]))hit=!hit
 }
 return hit
}
test('raised beds are in local agricultural parcels or the Tap-dong allotments',()=>{
 const parcels=new Map(json('parcels').filter(p=>p[0]==='field').map(p=>[p[1],p]))
 const kinds=new Set()
 for(const [id,k,x,z,u,v] of fields.rows){
  assert.ok(Math.hypot(x-u,z-v)>40)
  kinds.add(k)
  for(const t of [0,.5,1]){
   const a=(x*(1-t)+u*t)/10,b=(z*(1-t)+v*t)/10
   if(id){
    assert.ok(inside(parcels.get(id),a,b))
    assert.ok(Math.hypot(a+55,b-68)<1000)
   }else assert.ok(a>585&&a<1000&&b< -300&&b> -700)
   assert.ok(a< -190||a>317||b< -31||b>454)
  }
 }
 assert.deepEqual(kinds,new Set([0,1,2,3,4,5]))
 assert.equal(fields.posts.length,2)
 assert.equal(fields.tunnels.length,3)
})

test('farm details stream in small batches and disappear outside the district',()=>{
 const scene=new Scene()
 const update=farmland(scene,()=>18,true,fields)
 const p={x:744,z:-459,y:21}
 update(p)
 assert.ok(scene.children.length<=6)
 for(let i=0;i<14;i++)update(p)
 const foliage=scene.getObjectByName('작물 잎')
 assert.ok(foliage.count>0&&foliage.count<=1250)
 assert.ok(scene.getObjectByName('꽃').count>0)
 for(const obj of scene.children){
  for(const attr of Object.values(obj.geometry.attributes))assert.ok(attr.array.every(Number.isFinite))
 }
 const total=scene.children.length
 update({x:4000,z:2000,y:80})
 assert.equal(scene.children.filter(m=>m.visible).length,0)
 update(p)
 assert.equal(scene.children.length,total)
})

test('walking clears the centre of the farm gate but not the posts or polytunnels',()=>{
 const update=farmland(new Scene(),()=>18,true,fields)
 for(const pt of fields.posts)assert.ok(update.blocks(...pt))
 const [[x,z],[u,v]]=fields.posts
 assert.equal(update.blocks((x+u)/2,(z+v)/2),false)
 for(const [a,b,c,d] of fields.tunnels){
  assert.ok(update.blocks((a+c)/2,(b+d)/2))
  assert.ok(update.blocks(a,b))
  assert.ok(update.blocks(c,d))
 }
})
