import * as T from 'three'
import {school} from './places.js'
import {paintGrain,split} from './paint.js'

// School coordinates, metres east and south. The axes follow the integer
// vertices in suwon.json. The crossing centres were estimated from images.
const frontage=a=>a< -5.707 ? 73.024-.05278*(a+5.707) : 73.024-.04468*(a+5.707)
const westArm=b=>-5.707-.00297*(b-73.024)
const eastArm=b=>102.444+(b-68.192)*(b<68.192 ? .00076 : .00515)

// Clear only the generic lane ink in the existing road atlas. Red is
// asphalt, so these short strokes remain entirely inside the paved road.
export function schoolLaneGaps(draw){
  const c=Math.cos(school.angle),s=Math.sin(school.angle)
  function gap(from,to,offset=0){
    const path=[-11]
    for(const a of [from,to]){
      const b=frontage(a)
      path.push(school.x+c*a+s*b,school.z-s*a+c*b)
    }
    draw(path,offset,.46,'#ff0000')
  }
  gap(-17.8,-5.707)
  gap(-5.707,7.25)
  gap(84.8,106)
  gap(-8.8,-2.6,5.11)
  gap(48.6,61.8,-5.11)
  for(const side of [-5.11,5.11])gap(99.2,105.65,side)
}

function roadPaint(height){
  const positions=[],indices=[],colors=[],uv=[]
  const white=new T.Color(0xdeddd1),yellow=new T.Color(0xeac153),red=new T.Color(0xa25148)
  const c=Math.cos(school.angle),s=Math.sin(school.angle)

  // Local u follows the traffic direction, v runs towards the right curb.
  // Clip after rotating so split() meets the terrain's actual 40 m cells.
  function at(axis,t){
    const main=axis===frontage
    const a=main?t:axis(t),b=main?axis(t):t
    const slope=axis(t+1)-axis(t)
    const len=Math.hypot(1,slope)
    const da=(main?1:slope)/len,db=(main?slope:1)/len
    function fill(points,tint=white){
      const strip=points.map(([u,v,coverage=1])=>{
        const east=a+da*u-db*v,south=b+db*u+da*v
        return [school.x+c*east+s*south,school.z-s*east+c*south,coverage]
      })
      let pieces=[strip]
      for(let axis=0;axis<3;axis++)pieces=pieces.flatMap(p=>split(p,axis))
      for(const poly of pieces){
        const base=positions.length/3
        for(const [x,z,coverage] of poly){
          positions.push(x,height(x,z)+.012,z)
          colors.push(tint.r,tint.g,tint.b,coverage)
          uv.push(x/2.7,z/2.7)
        }
        for(let i=2;i<poly.length;i++)indices.push(base,base+i-1,base+i)
      }
    }
    function rect(u0,u1,v0,v1,color){
      fill([[u0,v0],[u0,v1],[u1,v1],[u1,v0]],color)
    }
    return {fill,rect}
  }

  // Separate opposing streams with a narrow gap along the crossing.
  function zebra(axis,t,width,arrows=false){
    const {rect,fill}=at(axis,t)
    const n=axis===frontage?10:5
    for(let i=0;i<n;i++){
      const v=(i-(n-1)*.5)*(arrows ? .85 : 1)
      rect(-width/2,-.068,v-.24,v+.24)
      rect(.068,width/2,v-.24,v+.24)
    }
    if(arrows)for(const d of [-1,1]){
      // Paired arrows direct walkers to the right-hand half of the crossing.
      const u=d*width/4
      fill([[u-d*.27,4.53*d],[u+d*.27,4.53*d],[u,4.19*d]])
      rect(u-.093,u+.093,Math.min(d*4.53,d*4.87),Math.max(d*4.53,d*4.87))
    }
  }
  function stop(axis,t,direction){
    const {rect}=at(axis,t)
    const edge=axis===frontage?4.99:2.62
    const from=direction===1 ? .16 : -edge
    const to=direction===1?edge:-.16
    rect(-.19,.19,from,to)
  }

  // T junction south of the field. The stem is only six metres wide in
  // the rendered street mask, so the stripes finish inside its two curbs.
  zebra(frontage,-14,4.3)
  zebra(frontage,3.45,4.3)
  zebra(westArm,80.74,3.78)
  stop(frontage,-17.8,1)
  stop(frontage,7.25,-1)

  // West approach to the signal junction beside the café. A red cycle
  // crossing runs alongside the pedestrian stripes, towards the school.
  zebra(frontage,91,5.14,true)
  zebra(eastArm,59.87,5.25)
  zebra(eastArm,76.69,4.31)
  const cycle=at(frontage,87.45)
  cycle.rect(-.88,.88,-5.02,5.02,red)
  cycle.rect(-.99,-.88,-5.02,5.02)
  cycle.rect(.88,.98,-5.02,5.02)
  stop(frontage,84.8,1)
  stop(frontage,96.8,-1)
  stop(eastArm,55.45,1)
  stop(eastArm,80.72,-1)

  // Worn diagonal yellow/white paint by the stop. Intersect the lines
  // u+v=k with the four edges of the patch. No change to vehicle height.
  const hump=at(frontage,39.4)
  const half=1.75,edge=4.96
  const tracks=[1.37,1.89,2.68,3.47,3.95].flatMap(v=>[v,-v])
  const clamp=u=>Math.min(half,Math.max(-half,u))
  for(let j=-14;j<14;j++){
    const k=.5*j
    const cuts=[-edge,...tracks,edge,k-half,k+half,k+.5-half,k+.5+half]
      .filter(v=>Math.abs(v)<=edge).sort((a,b)=>a-b)
    for(let i=1;i<cuts.length;i++){
      const v0=cuts[i-1],v1=cuts[i]
      const lo=clamp(k-v0),hi=clamp(k+.5-v0),l=clamp(k-v1),h=clamp(k+.5-v1)
      if(v0===v1||lo===hi&&l===h)continue
      const face=[[lo,v0],[l,v1]]
      if(h!==l)face.push([h,v1])
      if(hi!==lo)face.push([hi,v0])
      // Darker, worn wheel tracks on either side of the centre line.
      hump.fill(face.map(([u,v])=>[u,v,.76-.14*Math.max(0,1-Math.abs(Math.abs(v)-2.68)/1.33)]),j%2?white:yellow)
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

export function schoolPaint(group,height,low=false){
  const map=paintGrain()
  // Alpha testing leaves small chips open to the underlying asphalt.
  const {data}=map.image
  for(let i=0;i<data.length;i+=4)data[i+3]=T.MathUtils.clamp(3*data[i]-492,0,255)
  map.anisotropy=low?1:4
  const material=new T.MeshLambertMaterial({
    map,vertexColors:true,alphaTest:.48,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const paint=new T.Mesh(roadPaint(height),material)
  paint.name='Hanbom road markings'
  paint.receiveShadow=true
  paint.visible=false
  group.add(paint)
  const {center,radius}=paint.geometry.boundingSphere
  const range=radius+(low?93:138)
  return p=>{
    paint.visible=(p.x-center.x)**2+(p.z-center.z)**2+((p.y??center.y)-center.y)**2<range*range
  }
}
