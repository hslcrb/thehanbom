import * as T from 'three'
import {parked,gateParking} from './places.js'
import {fleet} from './traffic-car.js'

// All positions in the campus coordinate frame. A single transparent instance
// batch supplies contact shade where the car park roof cuts off direct light.
export function parking(group){
 const cars=[...parked,...gateParking]
 const park=fleet(group,cars.length,()=>.06)
 park(cars.map(({a,b,tint,dx,dz})=>({x:a,z:b,dx,dz,s:0,tint,alpha:1})),false)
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
}
