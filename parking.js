import * as T from 'three'
import {parked,gateParking} from './places.js'
import {parkedMaterial,parkedSaloon} from './parking-car.js'
import {fleet,paints} from './traffic-car.js'

// All positions in the campus coordinate frame. A single transparent instance
// batch supplies contact shade where the car park roof cuts off direct light.
export function parking(group,low=false){
 const cars=[...parked,...gateParking]
 const park=fleet(group,cars.length,()=>.06)
 const models=cars.map(({a,b,tint,dx,dz})=>({x:a,z:b,dx,dz,s:0,tint,alpha:1}))
 park(models,false)
 // Keep the traffic silhouette in distant views. The near fleet shares a
 // single geometry and instanced paint batch including the wheels and trim.
 const capacity=low?5:9,range=low?22:30
 const geometry=parkedSaloon()
 const paint=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3)
 paint.setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('paint',paint)
 const detailed=new T.InstancedMesh(geometry,parkedMaterial(),capacity)
 detailed.name='Parked saloons'
 detailed.instanceMatrix.setUsage(T.DynamicDrawUsage)
 detailed.visible=false;detailed.count=0
 detailed.castShadow=detailed.receiveShadow=true
 group.add(detailed)
 const n=64,pixels=new Uint8Array(n*n*4)
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const d=Math.pow(Math.abs((x+.5)*2/n-1),4)+Math.pow(Math.abs((y+.5)*2/n-1),4)
  pixels[(y*n+x)*4+3]=152*(1-T.MathUtils.smoothstep(Math.pow(d,.25),.41,.99))
 }
 const texture=new T.DataTexture(pixels,n,n)
 texture.magFilter=texture.minFilter=T.LinearFilter
 texture.needsUpdate=true
 const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
 const material=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false})
 const shadows=new T.InstancedMesh(plane,material,cars.length+24)
 const matrix=new T.Matrix4()
 let i=0
 for(const {a,b,dx} of cars)shadows.setMatrixAt(i++,matrix.makeScale(dx?5.95:2.58,1,dx?2.58:5.95).setPosition(a,.079,b))
 for(const x of [36.47,42.26,47.74,53.53])for(let j=0;j<6;j++){
  shadows.setMatrixAt(i++,matrix.makeScale(1.57,1,1.57).setPosition(x,.078,14.1+7.56*j))
 }
 group.add(shadows)
 group.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  if(['Ceiling','Soffit','Chequer'].includes(m.name)){
   m.emissiveMap=m.map
   m.emissive.copy(m.color).multiplyScalar(.094)
   m.roughness=.48
  }
  if(m.name==='Stainless')m.roughness=.36
 })
 const previous=new T.Vector3(Infinity,0,0),observer=new T.Vector3()
 const ranking=models.map((_,i)=>({i,distance:0}))
 const transforms=models.map(({x,z,dx,dz})=>new T.Matrix4()
  .makeRotationY(Math.atan2(-dx,-dz)).setPosition(x,.083,z))
 let active=0
 return position=>{
  if(previous.distanceToSquared(position)<.36)return
  previous.copy(position)
  group.worldToLocal(observer.copy(position))
  let next=0,count=0
  if(Math.abs(observer.y)<range+3&&Math.abs(observer.x-62)<range+28&&Math.abs(observer.z-40)<range+26){
   for(const item of ranking){
    const {x,z}=models[item.i]
    // A small hysteresis prevents swaps when two cars are equally close.
    const dist=Math.hypot(observer.x-x,observer.z-z,observer.y-.7)
    item.distance=dist-((active&(1<<item.i))?2:0)
   }
   ranking.sort((a,b)=>a.distance-b.distance)
   for(const {i,distance} of ranking){
    if(count>=capacity||distance>range)break
    next|=1<<i;count++
   }
  }
  if(next===active)return
  active=next
  const far=[]
  let n=0
  for(let j=0;j<models.length;j++){
   if(!(active&(1<<j))){far.push(models[j]);continue}
   const c=paints[models[j].tint]
   paint.setXYZ(n,c.r,c.g,c.b)
   detailed.setMatrixAt(n++,transforms[j])
  }
  park(far,false)
  detailed.count=n;detailed.visible=n>0
  detailed.instanceMatrix.needsUpdate=paint.needsUpdate=true
  detailed.boundingSphere=null
 }
}
