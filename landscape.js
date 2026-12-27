import * as T from 'three'
import {school,local,campusLift} from './places.js'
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

function treePrototype(wind,variant,shared) {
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
  // Reuse both materials and the wind/depth shaders. Short, overlapping
  // sprays keep the foot of a hedge dense when viewed parallel to the row.
  if(variant==='hedge'){
    for(let i=0;i<16;i++){
      const angle=i*2.4,r=i<10 ? .21 : .08
      spray(new T.Vector3(r*Math.cos(angle),i<10 ? .045 : .39,r*Math.sin(angle)),angle,
        i<10 ? .93+random()*.7 : 1.7+random(),.59+random()*.27)
    }
    return [mergeGeometries(leaves),...shared[1].slice(1)]
  }
  // Clipped crowns along the south-facing classrooms. Grow up a clear stem,
  // then fan out into a ring and a shallower cap just above the awning.
  if(variant==='trimmed'){
    const fork=new T.Vector3(.008,.51,-.007)
    limb(new T.Vector3(0,-.012,0),fork,.021,.015,7)
    limb(fork,new T.Vector3(0,.82,0),.016,.007,5)
    for(let i=0;i<10;i++){
      const a=2.4*i,r=i<6 ? .25 : .128
      const bud=new T.Vector3(Math.cos(a)*r,(i<6 ? .622 : .744)+random()*.04,Math.sin(a)*r)
      limb(fork,bud,.009,.004,4)
      for(let j=-3;j<=3;j++)spray(bud,a+j*.81,.36+random()*1.23,.235+random()*.065)
    }
    crown(new T.Vector3(.01,.795,.015),.73)
    return [wood,leaves].map((parts,i)=>[mergeGeometries(parts),...shared[i].slice(1)])
  }
  // Slim stems staked in threes and a sparse, spreading upper crown.
  // The reference allows a tree habit to be inferred, not a species.
  if(variant==='pine'){
    const base=new T.Vector3(0,-.04,0),fork=new T.Vector3(.013,.63,-.012)
    limb(base,fork,.013,.008,7)
    limb(fork,new T.Vector3(.009,.94,-.008),.008,.003,5)
    for(let i=0;i<3;i++){
      const a=i*Math.PI*2/3
      limb(new T.Vector3(.168*Math.cos(a),-.03,.168*Math.sin(a)),new T.Vector3(0,.21,0),.0055,.0045,5)
    }
    for(let i=0;i<12;i++){
      const a=2.4*i,h=.49+.033*i,r=.31-i*.014
      const tip=new T.Vector3(Math.cos(a)*r,h+.079,Math.sin(a)*r)
      limb(new T.Vector3(.01,h,-.008),tip,.0058,.0025,4)
      for(let k=-2;k<=2;k++)spray(tip,a+k*.77,.27+random()*.71,.128+random()*.081)
    }
    crown(new T.Vector3(-.026,.84,.014),2)
    return [wood,leaves].map((parts,i)=>[mergeGeometries(parts),...shared[i].slice(1)])
  }
  const trunk=[new T.Vector3(0,-.06,0),new T.Vector3(-.006,.26,.006),
    new T.Vector3(.013,.385,.008),new T.Vector3(.016,.515,-.018),
    new T.Vector3(-.007,.635,-.008),new T.Vector3(.024,.755,.023)]
  const shoots=[]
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
    shoots.push([end,angle+.26],[fork,angle-.92])
    crown(end,angle+.26)
    crown(fork,angle-.92)
  }
  crown(trunk[5],1.3)
  crown(trunk[5],4.4)
  // Leafless silhouettes behind the school shelter in February. Carry
  // the same forks out to finer, rising shoots and taper each terminal.
  // This prototype is built once, and only when the winter date is used.
  if(variant==='bare'){
    const bud=rng(228)
    function twig(a,angle,length,r,n){
      const spread=length*(.34+.56*bud())
      const b=a.clone().add(new T.Vector3(spread*Math.cos(angle),
        length*(.48+.5*bud()),spread*Math.sin(angle)))
      limb(a,b,r,r*(n?.65:.16),3)
      if(n){
        twig(b,angle+bud()-.36,length*.67,r*.68,n-1)
        twig(b,angle-1.6+bud()*.7,length*(.49+.26*bud()),r*.55,n-1)
      }
    }
    shoots.push([trunk[5],2.13],[trunk[5],-1.31])
    for(const [a,t] of shoots)twig(a,t,.104+bud()*.04,.0024,2)
    return [mergeGeometries(wood),...shared[0].slice(1)]
  }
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

// Local coordinates in the Blender school frame. The line of crowns, the
// lower bushes and the gaps between groups are estimates from the views
// across the court and the May 2019 stage photographs. See docs/trees.md.
const cafeTrees=[29.83,38.64,47.35,56.01]
const southTrees=[
  [-37.4,60.8,7.3,1.19],[-32.8,61.1,8.4,1.34],[-27.3,60.5,9.6,1.21],
  [-22.7,61.6,8.1,1.25],[-16.3,61.75,7.6,1.16],[-10.4,61.2,8.9,1.13],
  [-5.4,61.3,9.3,1.27],[.3,61.1,8.3,1.14],[5.1,60.8,9.5,1.21],
  [10.1,60.6,8.4,1.29],[15.2,61.5,9.1,1.25],[20.7,61.1,7.9,1.31],
  [26.2,61.5,7.3,1.14],[33.9,60.8,7.9,1.18],
  // Pavement trees are outside the fence, before the bus shelter.
  [-28.6,65.1,6.8,1.09],[-13.7,65.2,7.4,1.15],[2.9,65.1,7.2,1.06],[17,65,6.8,1.12]
]
// See docs/shade.md. At this assumed distance the two groups of sparse
// crowns frame the view of the post office and the KEPCO stairwell.
const supported=[
  [-17.45,58.8,10.55,.68],[-14.65,58.7,9.93,.65],[-10.9,58.9,10.3,.69],
  [17.85,58.8,10.82,.54],[19,59.5,10.49,.57],[20.4,58.65,10.89,.51],
  [22.3,58.94,9.84,.56],[23.5,59.86,9.27,.59]
]
const hedgeLines=[
  [-39.2,-23.1,58.72],[-22.3,-12.1,60.14],[-11.2,-5.7,58.58],
  [4,9.9,58.58],[11.4,16.1,58.82],[23.2,32.5,60.4],[32.9,35.7,58.99]
]
// The brick aisle behind the stands occupies b=3..7. Keep the approach to
// both staircases, the portico and four condenser units free of planting.
const frontTrees=[
  [-31.1,2.46,3.53,.94],[-22.87,2.4,3.86,1.01],[-16.3,2.51,3.61,.98],[-8.45,2.42,3.81,.93],
  [8.48,2.44,3.93,.92],[16.61,2.51,3.72,1.03],[22.62,2.48,3.64,.98],[30.33,2.37,3.54,.93]
]
const frontBeds=[[6.78,11.68],[13.8,25.36],[27.45,32.27]]
const cos=Math.cos(school.angle),sin=Math.sin(school.angle)
const world=(a,b)=>[school.x+a*cos+b*sin,school.z-a*sin+b*cos]
export function schoolPlantingBlocked(x,z){
  if(x< -90||x>53||z<60||z>145)return false
  const [a,b]=local(x,z)
  if(Math.abs(a-39.51)<1.18&&Math.abs(b+.17)<.54)return true
  if(b>.55&&b<3){
    if(Math.abs(b-1.13)<.49&&frontBeds.some(([l,r])=>Math.abs(a)>l&&Math.abs(a)<r))return true
    return frontTrees.some(([u,v])=>Math.abs(a-u)<.84&&b>1.56&&b<v+.38)
  }
  if(a>96.8&&a<97.83)return cafeTrees.some(y=>Math.hypot(a-97.312,b-y)<.43)
  if(a>60)return Math.hypot(a-74.87,b-63.14)<.44||(Math.abs(a-61.47)<.62&&b>56.63&&b<62.54)
  if(b<57.2||b>66)return false
  if(a>=36&&a<49.94&&Math.abs(b-63.14)<.26)return true
  for(const [left,right,line] of hedgeLines){
    if(a>left-.25&&a<right+.25&&Math.abs(b-line)<.66)return true
  }
  for(const [u,v,h,w] of supported)if((a-u)**2+(b-v)**2<(.164*h*w)**2)return true
  for(const [u,v] of southTrees)if((a-u)**2+(b-v)**2<.44**2)return true
  return false
}

// The two low mounds end before the grate and the fence. Heights are
// approximate, projected from the view across the field.
function mound(a,b){
  const margin=Math.max(Math.min(a+19,-9.3-a),Math.min(a-16.1,25-a))
  return .38*Math.max(0,Math.min(1,margin/1.8,1-Math.abs(b-58.96)/1.65))
}

// Mottled soil, a grass margin and alternating panels of the inset metal
// drain. A single repeatable texture keeps the small grating out of the
// geometry and lets the GPU filter its bars at oblique angles.
function southPath(height){
  const n=512,pixels=new Uint8Array(n*n*4),random=rng(571)
  const noise=Float32Array.from({length:128*128},random)
  const hash=(x,y)=>noise[(x&127)+128*(y&127)]
  const mix=(a,b,t)=>a+(b-a)*t
  function value(x,y){
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j
    return mix(mix(hash(i,j),hash(i+1,j),a),mix(hash(i,j+1),hash(i+1,j+1),a),b)
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=i/n,v=j/n,idx=4*(j*n+i)
    const grain=(random()-.5)*48,patch=value(u*8,v*9),fine=value(u*64,v*49)
    const grass=T.MathUtils.smoothstep(patch+.91*fine+grain*.012+.51*Math.cos(16*v+.3),.87,1.31)
    const shade=.83+.29*patch+.26*fine-.36*Math.sin(Math.PI*v)
    let r=163-grass*77,g=135-grass*26,b=101-grass*57
    const edge=Math.abs(j-47)
    if(edge<=16){
      const bar=i%4===0||j%4===0,frame=i%64===0||edge>10
      const metal=i%128<64?107:125
      const c=frame?182:bar?metal:48
      r=c-6;g=c;b=c-19
    }
    pixels[idx]=r*shade+grain
    pixels[idx+1]=g*shade+grain
    pixels[idx+2]=b*shade+grain
    pixels[idx+3]=255
  }
  const map=new T.DataTexture(pixels,n,n)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
  map.generateMipmaps=true;map.anisotropy=4
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;map.needsUpdate=true
  const rows=[[55.43,.032,1.09],[56.64,.033,1.03],[57.5,.04,.9],[58.76,.107,.74],
    [60.85,.16,.58],[62.62,.068,.74],[63.08,.002,.72]]
  const xyz=[],uv=[],colors=[],indices=[]
  for(let i=0;i<=76;i++){
    for(let j=0;j<rows.length;j++){
      const [z,h,light]=rows[j],x=i-40
      const fade=Math.min(1,i*.6,(76-i)*.6)
      const d=j>=2&&j<=5?(random()-.5)*.37:0
      xyz.push(x,(h+mound(x,z+d)+(j>2&&j<6?random()*.055:0))*fade-.006,z+d)
      uv.push(i/8,(z-55.43)/7.65)
      const f=light*(.84+.3*random())
      colors.push(f,f,f)
      if(i&&j){
        const k=xyz.length/3-1,prev=k-rows.length
        indices.push(prev-1,prev,k,k,k-1,prev-1)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  const path=new T.Mesh(geometry,new T.MeshLambertMaterial({map,vertexColors:true}))
  path.name='남측 배수로와 식재지'
  path.rotation.y=school.angle;path.position.set(school.x,height(school.x,school.z),school.z)
  path.receiveShadow=true
  return path
}

const SIZE=320
const key=(i,j)=>i*128+j

export function landscape(scene,height,data,avoid=()=>false,winter={value:0}){
  let bare
  const wind={value:0}
  const prototype=treePrototype(wind)
  const pines=treePrototype(wind,'pine',prototype)
  const trimmed=treePrototype(wind,'trimmed',prototype)
  const hedge=treePrototype(wind,'hedge',prototype)
  const path=southPath(height)
  scene.add(path)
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

  function plant(x,z,h,width=1,kind='tree') {
    const id=key(Math.floor(x/SIZE),Math.floor(z/SIZE))
    if(!streets.has(id))streets.set(id,[])
    streets.get(id).push([x,z,h,width,kind])
  }
  for(let i=-6;i<=6;i++){
    plant(...world(i*8.3,-24),8+random()*4.4)
    if(i!==5)random() // Retain the prior RNG sequence, including the omitted gate.
  }
  for(const [a,b,h,w] of southTrees)plant(...world(a,b),h,w)
  for(const [a,b,h,w] of supported)plant(...world(a,b),h,w,'pine')
  const shrubRandom=rng(142)
  for(const [left,right,b] of hedgeLines){
    for(let a=left+.27;a<right;a+=.57+shrubRandom()*.27){
      const h=.74+shrubRandom()*.38
      plant(...world(a,b+(shrubRandom()-.5)*.26),h,1.33,'hedge')
    }
  }
  // Short, discontinuous planting along the parking side of the railing.
  for(let a=36.16;a<49.7;a+=.52){
    if(shrubRandom()>.17)plant(...world(a,63.14),.24+shrubRandom()*.15,1.76,'hedge')
  }
  // Tree row opposite the east wall, ending before the shop entrance.
  for(let i=0;i<=8;i++){
    const x=62,b=-7+i*6.45
    plant(-55+x*.987+b*.159,68-x*.159+b*.987,8.55+Math.cos(i*5.3)*1.4,1.21)
    plant(-55+x*.987+(b+1.1)*.159,68-x*.159+(b+1.1)*.987,2.26+.53*Math.cos(i*7),1.56)
  }
  // Behind the east pier, a narrow bed follows the fence towards the shop.
  for(const [a,b,h,w] of [[61.42,58.76,5.7,.87],[74.87,63.14,8.53,.96],
                          [61.47,57.25,1.54,1.26],[61.47,59.72,1.74,1.18],
                          [61.47,60.86,1.34,1.24],[61.47,62,1.29,1.17]])plant(...world(a,b),h,w)
  for(const [i,y] of cafeTrees.entries())plant(...world(97.312,y),8.41+.73*Math.sin(i*7),.944)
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

  // Use a separate stream so the layout of existing trees stays reproducible.
  const beds=rng(817)
  for(const [a,b,h,w] of frontTrees)plant(...world(a,b),h,w,'trimmed')
  for(const sign of [-1,1])for(const [left,right] of frontBeds){
    for(let a=left+.22;a<right-.14;a+=.37+.085*beds()){
      plant(...world(sign*a,1.15+.1*beds()),.646+.125*beds(),.96,'border')
    }
  }

  // Return the low planting around each trunk without filling the aisle.
  for(const [a,b] of frontTrees)for(const offset of [-.47,0,.47]){
    plant(...world(a+offset,b-(offset===0 ? .12 : .43)),.56+.16*beds(),1.05,'border')
  }

  plant(...world(39.51,-.12),2.65,.86,'trimmed')

  function populate(i,j,id) {
    const rand=rng(id*24571+123)
    const trees=[],trim=rng(311)
    function add(x,z,h,width=1,kind='tree'){
      if(avoid(x,z))return
      const front=kind==='trimmed'||kind==='border',roll=front?trim:rand
      let base=-.18
      if(front)base=Math.max(.126,campusLift(...local(x,z)))
      if(kind==='hedge')base=.057
      if(kind==='pine')base=.08+mound(...local(x,z))
      trees.push({x,z,y:height(x,z)+base,h,width,kind,angle:roll()*Math.PI*2,tint:roll()})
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
  function batch(tile,geometry,material,trees,depth,label) {
    const near=!!depth
    if(!trees.length)return
    const mesh=new T.InstancedMesh(geometry,material,trees.length)
    mesh.name=label||(near?'나무 근경':'나무 원경')
    trees.forEach(({x,y,z,h,width,angle,tint:t,kind},i)=>{
      tmp.position.set(x,y,z)
      const spread=h*width*(near?1:.84)
      tmp.scale.set(spread*(.83+.25*t),h,spread*(1.03-.21*t))
      tmp.rotation.y=angle
      tmp.updateMatrix()
      mesh.setMatrixAt(i,tmp.matrix)
      if(!near||material.vertexColors){
        if(kind==='hedge')tint.setRGB(.76+t*.35,.87+t*.26,.51+t*.32)
        else if(kind==='trimmed')tint.setRGB(.48+t*.25,.65+t*.16,.47+t*.22)
        else if(kind==='border')tint.setRGB(.65+t*.5,.76+t*.25,.4+t*.26)
        else if(kind==='pine')tint.setRGB(.47+t*.28,.58+t*.15,.59+t*.26)
        else tint.setRGB(.67+t*.48,.76+t*.29,.69+(1-t)*.44)
        mesh.setColorAt(i,tint)
      }
    })
    if(near)mesh.customDepthMaterial=depth
    mesh.castShadow=near
    mesh.receiveShadow=near
    scene.add(mesh)
    tile.meshes.push(mesh)
  }
  function build(tile,p,level) {
    const near=[],far=[],staked=[],low=[],crowns=[],border=[],deciduous=[]
    const showFront=level===2&&path.position.distanceTo(p)<155
    for(const tree of tile.trees){
      if(tree.kind==='trimmed'||tree.kind==='border'){
        // Keep these small forms together. Generic distant tree cards would
        // fill in the open space below the clipped crowns.
        if(showFront){
          if(tree.kind==='trimmed')crowns.push(tree)
          else border.push(tree)
        }
      }else if(level===2 && Math.hypot(tree.x-p.x,tree.z-p.z,tree.y-p.y)<125){
        if(tree.kind==='pine')staked.push(tree)
        else if(tree.kind==='hedge')low.push(tree)
        else if(winter.value&&tree.h>3.4&&tree.tint<.85)deciduous.push(tree)
        else near.push(tree)
      }else if(tree.kind!=='hedge'&&(level>0||tree.tint<.56))far.push(tree)
    }
    tile.winter=winter.value
    if(deciduous.length){
      bare??=treePrototype(wind,'bare',prototype)
      batch(tile,bare[0],bare[1],deciduous,bare[2],'겨울 나뭇가지')
    }
    for(const [geometry,material,depth] of prototype)batch(tile,geometry,material,near,depth)
    for(const [geometry,material,depth] of pines)batch(tile,geometry,material,staked,depth,'남측 지주목')
    batch(tile,hedge[0],hedge[1],low,hedge[2],'남측 생울타리')
    for(const [geometry,material,depth] of trimmed)batch(tile,geometry,material,crowns,depth,'본관 조경수')
    batch(tile,hedge[0],hedge[1],border,hedge[2],'본관 낮은 관목')
    batch(tile,crossed,tile.material,far,false)
    tile.level=level
    tile.lastX=p.x;tile.lastZ=p.z;tile.lastY=p.y
  }

  return (p,seconds=performance.now()*.001)=>{
    wind.value=seconds
    path.visible=path.position.distanceTo(p)<310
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
        if(!tile || tile.mask!==mask || tile.level!==level || level===2&&tile.winter!==winter.value ||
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
