import * as T from 'three'
export function landscape(scene,height,data){
 let seed=57
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const tiles=new Map()
 function plant(x,z,h){
  const i=Math.floor(x/640),j=Math.floor(z/640),key=i*100+j
  if(!tiles.has(key))tiles.set(key,{x:i*640+320,z:j*640+320,trees:[]})
  tiles.get(key).trees.push([x,height(x,z)-.15,z,h])
 }
 for(let i=-6;i<=6;i++){
  for(const j of [-24,57]){
   const x=i*8.3
   plant(-55+x*.987+j*.159,68-x*.159+j*.987,8+random()*6)
  }
 }
 for(const x of [-41,44])for(let j=8;j<=50;j+=7)
  plant(-55+x*.987+j*.159,68-x*.159+j*.987,6+random()*4)
 for(let i=-4;i<=4;i++)if(Math.abs(i)>1)plant(-55+i*9+1,77-i*1.43,5+random()*3)
 for(const [k,...p] of data){
  if(k!=='f'&&k!=='g'&&!(k<=-11))continue
  for(let i=2;i<p.length;i+=2){
   const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z,d=Math.hypot(dx,dz)
   const gap=k==='f'?10:k==='g'?16:25
   for(let j=gap*.5;j<d;j+=gap){
    const offset=k<0?(-k*.5+2)*(random()>.5?1:-1):random()*8-4
    if(Math.hypot(x+dx*j/d+55,z+dz*j/d-92)<83)continue
    plant(x+(dx*j+dz*offset)/d,z+(dz*j-dx*offset)/d,6+random()*8)
   }
  }
 }
 const materials=[0,1,2].map(i=>{
  const map=new T.TextureLoader().load('/tree'+i+'.webp')
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.43})
 })
 const plane=new T.PlaneGeometry(1,1).translate(0,.5,0)
 const tmp=new T.Object3D()
 return p=>{
  for(const t of tiles.values()){
   const dist=Math.hypot(p.x-t.x,p.z-t.z)
   if(dist>1800&&t.mesh){scene.remove(t.mesh);t.mesh.dispose();t.mesh=null}
   if(dist>1500||t.mesh)continue
   const m=new T.InstancedMesh(plane,materials[Math.floor(random()*3)],t.trees.length*2)
   let i=0
   for(const [x,y,z,h] of t.trees){
    tmp.position.set(x,y,z);tmp.scale.set(h,h,h);tmp.rotation.y=random()*Math.PI
    for(let j=0;j<2;j++){
     tmp.rotation.y+=Math.PI/2;tmp.updateMatrix();m.setMatrixAt(i++,tmp.matrix)
    }
   }
   m.castShadow=m.receiveShadow=true;scene.add(m);t.mesh=m
  }
 }
}
