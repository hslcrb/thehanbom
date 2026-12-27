import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {footHeight,levels,walkable} from '../passage.js'

// Test the actual distributed GLB with a texture stub, keeping its geometry and UVs.
const data=readFileSync(new URL('../public/passage.glb',import.meta.url))
const {scene}=await new GLTFLoader().register(()=>({
 name:'Geometry only',
 async loadTexture(){return new Texture()}
})).parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')
scene.updateMatrixWorld(true)
const stairs=[],all=[]
scene.traverse(node=>{
 if(!node.isMesh)return
 all.push(node)
 if(node.material.name.startsWith('Stairs'))stairs.push(node)
})
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
// Input coordinates match school_stairs.py (east, north, up).
function cast(x,y,z,dx,dy,dz,far,objects=stairs){
 const ray=new Raycaster(new Vector3(x,z,-y),new Vector3(dx,dz,-dy),0,far)
 return ray.intersectObjects(objects,false)[0]
}

test('school stairwell occupies its two-storey envelope and uses packed surface detail',()=>{
 const box=new Box3()
 let triangles=0
 for(const mesh of stairs){
  box.expandByObject(mesh,true)
  triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3
 }
 assert.ok(triangles>0&&triangles<=30000)
 close(box.min.x,-2.32);close(box.max.x,2.32)
 close(box.min.z,-10.86);close(box.max.z,-4.4)
 close(box.min.y,.8);close(box.max.y,12.25)
 for(const name of ['StairsGranite','StairsGrip','StairsFinish']){
  const m=stairs.find(o=>o.material.name===name)
  assert.ok(m?.material.map&&m.geometry.attributes.uv,name)
 }
})

test('all 50 risers have a level tread and inset grip at the leading edge with clear headroom',()=>{
 for(const [level,n] of [[0,14],[1,11]]){
  const rise=(levels[level+1]-levels[level])/(2*n)
  for(const side of [-1,1]){
   const y0=side>0?4.4:8.6
   const base=levels[level]+(side>0?0:n*rise)
   for(let i=0;i<n;i++){
    const edge=y0+side*i*4.2/n
    const y=edge+side*2.1/n
    const z=base+rise*(i+1)
    const x=side*1.12
    const p={x,y,level}
    assert.ok(walkable(p))
    // Smooth walking interpolates the rise while the mesh stays stepped.
    close(footHeight(p),z)
    // Check the vertical plane next to the label as well as the tread.
    // The first rise is at the approach edge, not one tread farther in.
    const riser=cast(side*1.99,edge-side*.03,z-.065,0,side,0,.06)
    assert.equal(riser?.object.material.name,'StairsGranite')
    close(riser.distance,.03)
    const grip=cast(x,edge+side*.061,z+.2,0,0,-1,.3)
    assert.equal(grip?.object.material.name,'StairsGrip')
    close(grip.point.y,z+.004,.001)
    for(const u of [.36,1.12,1.93]){
     const tread=cast(side*u,y,z+.25,0,0,-1,.4)
     assert.equal(tread?.object.material.name,'StairsGranite')
     close(tread.point.y,z)
    }
    assert.equal(cast(x,y,z+.01,0,0,1,2.08,all),undefined)
   }
  }
 }
})

test('intermediate landings are level, with space to turn and a protected field view',()=>{
 for(const level of [0,1]){
  const z=(levels[level]+levels[level+1])/2
  for(const x of [-1.8,-.35,0,.35,1.8]){
   for(const y of [8.9,9.43,9.99]){
    const p={x,y,level}
    assert.ok(walkable(p))
    close(footHeight(p),z)
    close(cast(x,y,z+.4,0,0,-1,.6).point.y,z,.002)
    assert.equal(cast(x,y,z+.01,0,0,1,2.08,all),undefined)
   }
  }
  const post=cast(1.5,8.538,z+.6,-1,0,0,2)
  assert.equal(post?.object.material.name,'StairsPost')
  assert.ok(post.point.x>.10&&post.point.x<=.14)
  const guard=cast(.52,9.4,z+.97,0,1,0,1.6)
  assert.equal(guard?.object.material.name,'StairsSteel')
  close(-guard.point.z,10.25,.026)
  assert.equal(cast(.52,9.4,z+1.55,0,1,0,1.6,all),undefined)
  assert.equal(cast(0,9.4,z+1.55,0,1,0,1.6)?.object.material.name,'StairsBrass')
 }
})
