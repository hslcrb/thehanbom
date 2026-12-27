import * as T from 'three'

// The original exponential fog still governs near streets. A thinner layer of
// air on the upper slopes lets the real silhouette show through on clear days.
export function reliefHaze(shader){
 shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>',`
 #if defined(USE_FOG) && defined(FOG_EXP2)
  vec3 groundEye=vViewPosition*mat3(viewMatrix);
  float elevation=cameraPosition.y-groundEye.y;
  float rangeToLand=length(groundEye);
  float lowFog=1.-exp(-pow(max(0.,fogDensity*vFogDepth),2.));
  float airColumn=rangeToLand*min(.000069,fogDensity);
  float ridgeFog=1.-exp(-airColumn*.93);
  float hills=smoothstep(50.,245.,elevation);
  float clearAir=smoothstep(700.,2650.,rangeToLand);
  float valley=mix(.23,.75,hills);
  float opacity=mix(lowFog,ridgeFog,clearAir*valley);
  vec3 tone=mix(gl_FragColor.rgb,gl_FragColor.rgb*vec3(.81,.91,1.13)+vec3(.015,.041,.126),hills*clearAir);
  gl_FragColor.rgb=mix(tone,fogColor,mix(opacity,1.,smoothstep(16900.,20450.,rangeToLand)));
 #else
  #include <fog_fragment>
 #endif
 `)
}

const inCity=i=>i===2||i===3
const width=10240,originX=-25600,originZ=-30720
// Connect each 160 m external cell to four 40 m intervals along the boundary.
// The intervening vertices use the same flattened elevations as the playable terrain.
export function outerTile(i,j,heights,height){
 const points=[],uv=[],indices=[]
 const x0=originX+i*width,z0=originZ+j*width
 const append=(x,z,y)=>{
  points.push(x,y,z)
  uv.push((x-originX)/61440,1-(z-originZ)/61440)
  return points.length/3-1
 }
 for(let b=0;b<=64;b++)for(let a=0;a<=64;a++){
  const x=x0+a*160,z=z0+b*160
  const onEdge=(inCity(j)&&(x===-5120||x===15360))||(inCity(i)&&Math.abs(z)===10240)
  append(x,z,onEdge?height(x,z):heights[(64*j+b)*385+64*i+a])
 }
 for(let b=0;b<64;b++)for(let a=0;a<64;a++){
  const k=b*65+a
  const edge=
   inCity(j)&&i===4&&a===0?0:
   inCity(i)&&j===1&&b===63?1:
   inCity(j)&&i===1&&a===63?2:
   inCity(i)&&j===4&&b===0?3:-1
  if(edge<0){
   indices.push(k,k+65,k+1,k+65,k+66,k+1)
   continue
  }
  const corners=[k,k+65,k+66,k+1]
  const start=corners[edge],end=corners[(edge+1)%4],opposite=corners[(edge+2)%4]
  let prev=start
  for(let u=1;u<4;u++){
   const x=points[3*start]+u*(points[3*end]-points[3*start])/4
   const z=points[3*start+2]+u*(points[3*end+2]-points[3*start+2])/4
   const pt=append(x,z,height(x,z))
   indices.push(prev,pt,opposite)
   prev=pt
  }
  indices.push(prev,end,opposite,opposite,corners[(edge+3)%4],start)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}

export function ridges(scene,height,heights,map){
 if(heights.length!==385**2)throw Error('Invalid outer DEM')
 map.colorSpace=T.SRGBColorSpace
 const material=new T.MeshLambertMaterial({map})
 material.onBeforeCompile=reliefHaze
 const group=new T.Group()
 group.name='경기 남부 산지'
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
  if(inCity(i)&&inCity(j))continue
  const mesh=new T.Mesh(outerTile(i,j,heights,height),material)
  mesh.name='DEM '+i+' '+j
  group.add(mesh)
 }
 scene.add(group)
 return group
}
