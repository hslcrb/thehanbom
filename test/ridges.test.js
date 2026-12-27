import {readFileSync} from 'node:fs'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Texture,ShaderLib} from 'three'
import {elevation} from '../city.js'
import {ridges,reliefHaze} from '../ridges.js'

function dem(file,n){
 const bytes=readFileSync(new URL('../public/'+file+'.bin',import.meta.url))
 assert.equal(bytes.byteLength,n*n*2)
 return new Int16Array(bytes.buffer,bytes.byteOffset,n*n)
}
const h=elevation(dem('heights',513)),outer=dem('outskirts',385)

test('high ground near Suwon follows the summit elevations without a new city datum',()=>{
 for(const [x,z,alt] of [[5716,-9428,582],[6038,-7580,443],[-3345,-76,239],[5956,-9387,560]]){
  assert.ok(Math.abs(h(x,z)-alt)<14,[x,z,h(x,z)])
 }
 assert.equal(h(-55,68),h(-43,122))
 assert.ok(h(-55,68)<70)
 assert.ok(Math.max(...outer.slice(0,128*385))>550)
})

test('all 2048 edge intervals join the outer DEM without cracks or overlapping triangles',()=>{
 const group=ridges(new Scene(),h,outer,new Texture())
 assert.equal(group.children.length,32)
 const edge=new Set()
 let total=0
 for(const {geometry:g} of group.children){
  const p=g.attributes.position.array,ids=g.index.array
  assert.ok(p.every(Number.isFinite))
  assert.ok(g.attributes.uv.array.every(x=>x>=0&&x<=1))
  for(let i=0;i<ids.length;i+=3){
   const a=3*ids[i],b=3*ids[i+1],c=3*ids[i+2]
   const area=((p[b+2]-p[a+2])*(p[c]-p[a])-(p[b]-p[a])*(p[c+2]-p[a+2]))/2
   assert.ok(area>0)
   total+=area
   for(const [u,v] of [[a,b],[b,c],[c,a]]){
    const x=p[u],z=p[u+2],xx=p[v],zz=p[v+2]
    const onZ=z===zz&&Math.abs(z)===10240&&Math.min(x,xx)>=-5120&&Math.max(x,xx)<=15360
    const onX=x===xx&&(x===-5120||x===15360)&&Math.max(Math.abs(z),Math.abs(zz))<=10240
    if(!onX&&!onZ)continue
    assert.equal(p[u+1],h(x,z))
    assert.equal(p[v+1],h(xx,zz))
    assert.equal(Math.hypot(x-xx,z-zz),40)
    edge.add([Math.min(x,xx),Math.min(z,zz),onX].join())
   }
  }
 }
 assert.equal(total,61440**2-20480**2)
 assert.equal(edge.size,2048)
})
test('the landscape shader attenuates distant peaks and leaves fog available to other projections',()=>{
 const shader={fragmentShader:ShaderLib.lambert.fragmentShader}
 reliefHaze(shader)
 assert.match(shader.fragmentShader,/ridgeFog/)
 assert.match(shader.fragmentShader,/#include <fog_fragment>/)
})
