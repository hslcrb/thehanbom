import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

function rng(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}

function texture(file) {
  const map = new T.TextureLoader().load(file)
  map.colorSpace = T.SRGBColorSpace
  return map
}

// Use the direct light after Three's shadow lookup. Light reaching the back of
// a leaf comes through warmer and brighter when looking towards the sun.
const leafLighting = T.ShaderChunk.lights_lambert_pars_fragment.replace(
  'vec3 irradiance = dotNL * directLight.color;',`
  float back = saturate(-dot(geometryNormal,directLight.direction));
  float facing = saturate(-dot(geometryViewDir,directLight.direction));
  float through = facing*facing;
  vec3 glow = vec3(1.24,1.06,.52) * (.26 + .95*through*through) * (.42 + .58*back);
  vec3 irradiance = (.08 + .81*dotNL + glow)*directLight.color;`)

function animated(material,wind,leaf=false) {
  material.customProgramCacheKey = () => leaf ? 'leaf-sway' : 'branch-sway'
  material.onBeforeCompile = shader => {
    shader.uniforms.treeTime=wind
    shader.vertexShader = 'uniform float treeTime;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      float phase=dot(instanceMatrix[3].xz,vec2(.23,.12));
      float heightFactor=max(0.,position.y-.20);
      float gust=.009*sin(treeTime*1.57-phase) + .003*sin(treeTime*2.33+phase*.63);
      float sway=heightFactor*heightFactor*gust;
      ${leaf ? `
        float tip=smoothstep(.06,.91,fract(uv.y*2.));
        sway+=.0027*tip*sin(5.4*treeTime-phase+dot(position,vec3(12.,17.,15.)));` : ''}
      // Resolve a common wind direction in the rotated instance's local axes.
      transformed.xz+=sway*vec2(dot(normalize(instanceMatrix[0].xz),vec2(.86,.51)),
                                dot(normalize(instanceMatrix[2].xz),vec2(.86,.51)));`)
    if(leaf) shader.fragmentShader=shader.fragmentShader
      .replace('#include <lights_lambert_pars_fragment>',leafLighting)
      // Use the same interpolated canopy normal on both sides of a spray.
      .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal*=faceDirection;')
  }
  return material
}

// Keep the animated geometry and alpha cutout identical in the shadow pass.
function part(geometry,material,wind,leaf=false) {
  const depth=new T.MeshDepthMaterial({
    depthPacking:T.RGBADepthPacking, map:leaf?material.map:null,
    side:material.side,alphaTest:material.alphaTest
  })
  return [mergeGeometries(geometry),animated(material,wind,leaf),animated(depth,wind,leaf)]
}

function treePrototype(wind) {
  const wood=[], leaves=[], random=rng(31)
  const up=new T.Vector3(0,1,0)
  function limb(a,b,bottom,top,sides) {
    const axis=b.clone().sub(a), length=axis.length()
    const rotation=new T.Quaternion().setFromUnitVectors(up,axis.normalize())
    const branch=new T.CylinderGeometry(top,bottom,length+top*.8,sides,1,true)
    // Cylinders taper from base to twig. Scale bark grain with circumference.
    const uv=branch.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*length/(bottom*12))
    branch.applyQuaternion(rotation).translate((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
    wood.push(branch)
  }

  function spray(base,angle,rise,size) {
    // Twist the upper edge so the two halves of a twig face different directions.
    const axis=new T.Vector3(Math.cos(angle),rise,Math.sin(angle)).normalize()
    const across=axis.clone().cross(up).normalize().applyAxisAngle(axis,random()*2.9-1.45)
    const out=across.clone().cross(axis)
    const face=new T.PlaneGeometry(1,1)
    const {position,normal,uv}=face.attributes
    const tile=leaves.length%4
    const colors=[]
    const brightness=.78+random()*.37
    for(let i=0;i<position.count;i++){
      const s=uv.getX(i),t=uv.getY(i)
      const v=base.clone().addScaledVector(axis,(t-.055)*size)
        .addScaledVector(across,(s-.5)*size).addScaledVector(out,t*(s-.5)*size*.47)
      position.setXYZ(i,v.x,v.y,v.z)
      const n=new T.Vector3(v.x,(v.y-.64)*.77,v.z).addScaledVector(axis,.13).normalize()
      normal.setXYZ(i,n.x,n.y,n.z)
      const exposure=brightness*Math.min(1.12,.32+v.y*.58+Math.hypot(v.x,v.z)*.91)
      colors.push(exposure,exposure,exposure)
      // Keep the upper edge just inside its tile for the wind function's fract().
      uv.setXY(i,((tile&1)+s)/2,((tile>>1)+t*.999)/2)
    }
    face.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    leaves.push(face)
  }

  function crown(base,angle) {
    for(let k=-2;k<=2;k++) {
      spray(base,angle+k*(1.17+random()*.18),.49+random()*1.15,.166+random()*.10)
    }
  }
  const trunk=[new T.Vector3(0,-.06,0),new T.Vector3(-.006,.26,.006),
    new T.Vector3(.013,.385,.008),new T.Vector3(.016,.515,-.018),
    new T.Vector3(-.007,.635,-.008),new T.Vector3(.024,.755,.023)]
  const radii=[.026,.021,.017,.013,.009,.003]
  for(let i=1;i<trunk.length;i++)limb(trunk[i-1],trunk[i],radii[i-1],radii[i],i<3?8:5)
  for(let i=0;i<8;i++){
    const angle=i*2.4+random()*.35
    const start=trunk[1+(i>>1)]
    const extend=(v,az,r,h)=>new T.Vector3(v.x+r*Math.cos(az),v.y+h,v.z+r*Math.sin(az))
    const joint=extend(start,angle,.07+random()*.047,.08+random()*.075)
    const end=extend(joint,angle+.38,.088+random()*.062,.047+random()*.06)
    const fork=extend(joint,angle-1.09,.064+random()*.05,.047+random()*.093)
    limb(start,joint,.013-i*.0008,.007-i*.0004,5)
    limb(joint,end,.007,.0025,3)
    limb(joint,fork,.006,.002,3)
    crown(end,angle+.26)
    crown(fork,angle-.92)
  }
  crown(trunk[5],1.3)
  crown(trunk[5],4.4)
  const bark=texture('/tree-bark.webp')
  bark.wrapT=T.RepeatWrapping
  const canopy=new T.MeshLambertMaterial({map:texture('/leaf-cluster.webp'),
    side:T.DoubleSide,vertexColors:true,alphaTest:.39})
  canopy.map.anisotropy=4
  return [
    part(wood,new T.MeshLambertMaterial({map:bark}),wind),
    part(leaves,canopy,wind,true)
  ]
}

const SIZE=320
const key=(i,j)=>i*128+j

export function landscape(scene,height,data,avoid=()=>false){
  const wind={value:0}
  const prototype=treePrototype(wind)
  const materials=[0,1,2].map(i=>new T.MeshLambertMaterial({
    map:texture('/tree'+i+'.webp'),side:T.DoubleSide,alphaTest:.32}))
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

  function plant(x,z,h,width=1) {
    const id=key(Math.floor(x/SIZE),Math.floor(z/SIZE))
    if(!streets.has(id))streets.set(id,[])
    streets.get(id).push([x,z,h,width])
  }
  for(let i=-6;i<=6;i++){
    for(const j of [-24,57]){
      const x=i*8.3
      if(j===57&&x>38&&x<48)continue
      const h=random()
      // Leave the gym alley, the arch and the school gate unobstructed.
      if(j===57&&(x< -34||Math.abs(x+3.4)<9||x>38))continue
      const b=j===57?60.8:j
      // Photographs from the court show broad crowns along the south fence.
      plant(-55+x*.987+b*.159,68-x*.159+b*.987,(b>0?5.4:8)+h*4.4,b>0?1.38:1)
    }
  }
  // Tree row opposite the east wall, ending before the shop entrance.
  for(let i=0;i<=8;i++){
    const x=62,b=-7+i*6.45
    plant(-55+x*.987+b*.159,68-x*.159+b*.987,8.55+Math.cos(i*5.3)*1.4,1.21)
    plant(-55+x*.987+(b+1.1)*.159,68-x*.159+(b+1.1)*.987,2.26+.53*Math.cos(i*7),1.56)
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
    function add(x,z,h,width=1){
      if(avoid(x,z))return
      trees.push({x,z,y:height(x,z)-.18,h,width,angle:rand()*Math.PI*2,tint:rand()})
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
  function batch(tile,geometry,material,trees,depth) {
    const near=!!depth
    if(!trees.length)return
    const mesh=new T.InstancedMesh(geometry,material,trees.length)
    mesh.name=near?'나무 근경':'나무 원경'
    trees.forEach(({x,y,z,h,width,angle,tint:t},i)=>{
      tmp.position.set(x,y,z)
      const spread=h*width*(near?1:.84)
      tmp.scale.set(spread*(.83+.25*t),h,spread*(1.03-.21*t))
      tmp.rotation.y=angle
      tmp.updateMatrix()
      mesh.setMatrixAt(i,tmp.matrix)
      if(!near||material.vertexColors)mesh.setColorAt(i,tint.setRGB(.67+t*.48,.76+t*.29,.69+(1-t)*.44))
    })
    if(near)mesh.customDepthMaterial=depth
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
    for(const [geometry,material,depth] of prototype)batch(tile,geometry,material,near,depth)
    batch(tile,crossed,tile.material,far,false)
    tile.level=level
    tile.lastX=p.x;tile.lastZ=p.z;tile.lastY=p.y
  }

  return (p,seconds=performance.now()*.001)=>{
    wind.value=seconds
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
