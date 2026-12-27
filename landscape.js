import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

function rng(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

function foliage(file) {
  const map = new T.TextureLoader().load(file)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshLambertMaterial({map, side:T.DoubleSide, alphaTest:.41})
}

// A tapered trunk with eight limbs and forks. Merge once, then instance the
// entire woody skeleton and the leaf clusters separately for each nearby tile.
function treePrototype() {
  const wood = [], leaves = [], random = rng(31)
  function limb(a, b, bottom, top, sides) {
    const axis = b.clone().sub(a)
    const rotation = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis.clone().normalize())
    const branch = new T.CylinderGeometry(top,bottom,axis.length(),sides,1,true)
    branch.applyQuaternion(rotation).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
    wood.push(branch)
  }
  function crown(point, size) {
    // Multiple tilted clusters per fork give the tree volume even from above.
    for (let i=0; i<4; i++) {
      const face = new T.PlaneGeometry(size,size)
      face.rotateX(i===0 ? -1.28 : random()*.9-.45)
      face.rotateY(i*1.05+random()*.37)
      face.translate(point.x+(random()-.5)*.09,point.y+(random()-.5)*.09,point.z+(random()-.5)*.09)
      leaves.push(face)
    }
  }
  limb(new T.Vector3(0,-.07,0),new T.Vector3(0,.79,0),.026,.006,8)
  for (let i=0; i<8; i++) {
    const angle=i*2.4
    const ax=Math.cos(angle), az=Math.sin(angle)
    const start=new T.Vector3(0,.24+i*.046,0)
    const joint=new T.Vector3(ax*.115,start.y+.147,az*.115)
    const end=new T.Vector3(ax*.234,.52+i*.041,az*.234)
    limb(start,joint,.011,.008,5)
    limb(joint,end,.008,.003,4)
    const fork=new T.Vector3(ax*.14+az*.103,end.y+.025,az*.14-ax*.103)
    limb(joint,fork,.007,.002,4)
    crown(end,.36+random()*.06)
    crown(fork,.32)
  }
  crown(new T.Vector3(.015,.86,0),.45)
  return [
    [mergeGeometries(wood),new T.MeshLambertMaterial({color:0x624832})],
    [mergeGeometries(leaves),foliage('/leaf-cluster.webp')]
  ]
}

const SIZE=320
const key=(i,j)=>i*128+j

export function landscape(scene,height,data,avoid=()=>false){
  const prototype=treePrototype()
  const materials=[0,1,2].map(i=>foliage('/tree'+i+'.webp'))
  const plane=new T.PlaneGeometry(1,1).translate(0,.5,0)
  const crossed=mergeGeometries([plane,plane.clone().rotateY(Math.PI/2)])
  const streets=new Map(),active=new Map()
  const random=rng(57)
  let mask
  fetch('/forest.bin').then(response=>{
    if (!response.ok) throw new Error(response.status)
    return response.arrayBuffer()
  }).then(bytes=>{
    if(bytes.byteLength!==524288) throw new Error('forest.bin size')
    mask=new Uint8Array(bytes)
  }).catch(e=>console.warn('Forest mask unavailable',e))

  function plant(x,z,h) {
    const id=key(Math.floor(x/SIZE),Math.floor(z/SIZE))
    if(!streets.has(id))streets.set(id,[])
    streets.get(id).push([x,z,h])
  }
  for(let i=-6;i<=6;i++){
    for(const j of [-24,57]){
      const x=i*8.3
      if(j===57&&x>38&&x<48)continue
      const h=random()
      // Leave the gym alley, the arch and the school gate unobstructed.
      if(j===57&&(x< -34||Math.abs(x+3.4)<9||x>38))continue
      const b=j===57?60.8:j
      plant(-55+x*.987+b*.159,68-x*.159+b*.987,(b>0?5.4:8)+h*4.4)
    }
  }
  for(const path of data){
    const k=path[0]
    if(k!=='g'&&!(k<=-11))continue
    for(let i=3;i<path.length;i+=2){
      const x=path[i-2],z=path[i-1],dx=path[i]-x,dz=path[i+1]-z,d=Math.hypot(dx,dz)
      const gap=k==='g'?16:25
      for(let j=gap*.5;j<d;j+=gap){
        const offset=k<0?(-k*.5+2)*(random()>.5?1:-1):random()*8-4
        const a=x+(dx*j+dz*offset)/d,b=z+(dz*j-dx*offset)/d
        if(Math.hypot(a+55,b-92)>88)plant(a,b,6+random()*8)
      }
    }
  }

  function populate(i,j,id) {
    const rand=rng(id*24571+123)
    const trees=[]
    function add(x,z,h){
      if(avoid(x,z))return
      trees.push({x,z,y:height(x,z)-.18,h,angle:rand()*Math.PI*2,tint:rand()})
    }
    for(const entry of streets.get(id)||[])add(...entry)
    if(mask){
      for(let n=0;n<1024;n++) {
        const row=(j+32)*32+(n>>5), col=(i+16)*32+(n&31)
        const index=row*2048+col
        if(!(mask[index>>3] & (1<<(index&7))))continue
        const x=col*10-5115+rand()*6-3, z=row*10-10235+rand()*6-3
        if(Math.hypot(x+55,z-92)>92)add(x,z,10+rand()*9)
      }
    }
    return {trees,meshes:[],x:i*SIZE+160,z:j*SIZE+160,mask,material:materials[Math.abs(id)%3]}
  }

  const tmp=new T.Object3D()
  const tint=new T.Color()
  function clear(tile) {
    for(const mesh of tile.meshes){
      scene.remove(mesh)
      mesh.dispose()
    }
    tile.meshes.length=0
  }
  function batch(tile,geometry,material,trees,near) {
    if(!trees.length)return
    const mesh=new T.InstancedMesh(geometry,material,trees.length)
    mesh.name=near?'나무 근경':'나무 원경'
    trees.forEach(({x,y,z,h,angle,tint:t},i)=>{
      tmp.position.set(x,y,z)
      tmp.scale.setScalar(h)
      tmp.rotation.y=angle
      tmp.updateMatrix()
      mesh.setMatrixAt(i,tmp.matrix)
      mesh.setColorAt(i,tint.setRGB(.60+t*.53,.69+t*.32,.67+(1-t)*.42))
    })
    mesh.castShadow=near
    mesh.receiveShadow=near
    scene.add(mesh)
    tile.meshes.push(mesh)
  }
  function build(tile,p,level) {
    const near=[],far=[]
    for(const tree of tile.trees){
      if(level===2 && Math.hypot(tree.x-p.x,tree.z-p.z,tree.y-p.y)<125)near.push(tree)
      else if(level>0||tree.tint<.56)far.push(tree)
    }
    for(const [geometry,material] of prototype)batch(tile,geometry,material,near,true)
    batch(tile,crossed,tile.material,far,false)
    tile.level=level
    tile.lastX=p.x;tile.lastZ=p.z;tile.lastY=p.y
  }

  return p=>{
    const cx=Math.floor(p.x/SIZE),cz=Math.floor(p.z/SIZE)
    const jobs=[]
    for(const [id,tile] of active){
      if(Math.hypot(tile.x-p.x,tile.z-p.z)>1920){clear(tile);active.delete(id)}
    }
    for(let i=Math.max(-16,cx-6);i<=Math.min(47,cx+6);i++){
      for(let j=Math.max(-32,cz-6);j<=Math.min(31,cz+6);j++){
        const d=Math.hypot(i*SIZE+160-p.x,j*SIZE+160-p.z)
        if(d>1760)continue
        const id=key(i,j),tile=active.get(id)
        const level=d<360 ? 2 : d<850 ? 1 : 0
        if(!tile || tile.mask!==mask || tile.level!==level ||
            level===2&&Math.hypot(tile.lastX-p.x,tile.lastZ-p.z,tile.lastY-p.y)>22){
          jobs.push({d,id,i,j,level,tile})
        }
      }
    }
    jobs.sort((a,b)=>a.d-b.d)
    // Avoid a synchronous city-wide placement pass after jumping to a new spot.
    for(const {id,i,j,level,tile} of jobs.slice(0,5)){
      if(tile)clear(tile)
      const next=tile?.mask===mask&&tile ? tile : populate(i,j,id)
      build(next,p,level)
      active.set(id,next)
    }
  }
}
