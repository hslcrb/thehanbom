// Extract the live scene's indexed meshes at t=0, in Blender coordinates.
// No browser, generated GLB or running server is required.
import {Scene,Vector3,Matrix4} from 'three'
import {streetscape,litLens} from '../crossings.js'
import {local,schoolSignals} from '../places.js'

const scene=new Scene()
streetscape(scene,()=>0,false)({x:0,z:130},0)
const meshes=[]
function extract(name,g,transform,lit){
  const {position,color,lens}=g.attributes
  const xyz=[],faces=[],p=new Vector3()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i).applyMatrix4(transform)
    const [a,b]=local(p.x,p.z)
    xyz.push([a,-b,p.y])
  }
  const idx=g.index.array
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],rgb=[color.getX(i),color.getY(i),color.getZ(i)]
    const emission=lens&&lens.getX(i)===lit?lit:0
    faces.push([i,idx[j+1],idx[j+2],...rgb,emission])
  }
  meshes.push({name,xyz,faces})
}

extract('Hanbom markings',scene.getObjectByName('Hanbom road markings').geometry,new Matrix4(),0)
const batch=scene.getObjectByName('Suwon wide'),m=new Matrix4()
for(let i=0;i<batch.count;i++){
  batch.getMatrixAt(i,m)
  const [a,b]=local(m.elements[12],m.elements[14])
  const k=schoolSignals.findIndex(([u,v])=>Math.hypot(a-u,b-v)<.01)
  if(k<0)continue
  const phase=batch.geometry.attributes.signalAxis.getX(i)
  extract('Hanbom paired signal '+(k+1),batch.geometry,m,litLens(phase*21))
}
if(meshes.length!==schoolSignals.length+1)throw Error('Incomplete Hanbom signal export')
process.stdout.write(JSON.stringify(meshes,(_,v)=>typeof v==='number'?+v.toFixed(6):v))
