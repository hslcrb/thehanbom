import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Texture,TextureLoader} from 'three'
import {city} from '../city.js'

test('one ground-floor entrance faces an adjacent lane for either ring winding',t=>{
 t.mock.method(TextureLoader.prototype,'load',()=>new Texture())
 const road=[-4,350,397,470,397]
 const house=[7,400,402,412,402,412,412,400,412,400,402]
 function doors(path,kind=1,lane=road,height=()=>0){
  const scene=new Scene()
  const stream=city(scene,height,[path,lane],new Map([[path,kind]]))
  stream({x:410,z:400},900)
  const {band,position,uv}=scene.children[0].geometry.attributes
  const vertices=[]
  for(let i=0;i<band.count;i++){
   if(band.getX(i)<8)continue
   vertices.push([position.getZ(i),position.getY(i)-uv.getY(i),band.getX(i)])
  }
  return vertices
 }
 for(const p of [house,[7,400,402,400,412,412,412,412,402,400,402]]){
  assert.deepEqual(doors(p),Array(4).fill([402,0,8]))
 }
 assert.deepEqual(doors([10,...house.slice(1)],6),Array(4).fill([402,0,9]))
 for(const k of [0,2,3,4,5])assert.deepEqual(doors(house,k),[])
 assert.deepEqual(doors(house,1,[-6,320,300,480,300]),[])
 assert.deepEqual(doors(house,1,[-14,350,397,470,397]),[])
 assert.deepEqual(doors(house,1,road,x=>x===400?0:1),[])
})
