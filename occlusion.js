// Offline ray samples from the same mesh. The atlas uses GLB object coordinates,
// so changing the time, moving the camera and rotating the campus are safe.
const projection=/* glsl */`
 #include <begin_vertex>
 campusProbe=vec3(0.);
 float u=(position.x+66.)/128.;
 if(u>=0.&&u<=1.){
  if(normal.y>.75&&position.y<1.38&&position.z>=-8.&&position.z<=72.)
   campusProbe=vec3(u,(position.z+8.)*12./2048.,1.);
  if(normal.y<-.68&&position.y>=1.52&&position.y<7.52&&position.z>=-4.&&position.z<=60.)
   campusProbe=vec3(u,(960.+(position.z+4.)*12.)/2048.,1.);
 }
 if(normal.z>.8&&position.z>=.07&&position.z<=1.24&&abs(position.x)<=48.&&position.y>=0.&&position.y<=20.)
  campusProbe=vec3((position.x+48.)/96.,(1728.+position.y*16.)/2048.,1.);
`
const diffuse=/* glsl */`
 #include <aomap_fragment>
 float skyAccess=texture2D(campusLight,campusProbe.xy).r;
 float shelter=campusProbe.z*(1.-skyAccess);
 reflectedLight.indirectDiffuse*=1.-.86*shelter;
 reflectedLight.indirectSpecular*=1.-.46*shelter;
`

export function schoolShade(map){
 const applied=new WeakSet()
 if(map)map.flipY=false
 return material=>{
  if(!map||!material.isMeshStandardMaterial||applied.has(material))return
  applied.add(material)
  const before=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-campus-light'
  material.onBeforeCompile=function(shader,renderer){
   before.call(this,shader,renderer)
   shader.uniforms.campusLight={value:map}
   const varying='varying vec3 campusProbe;\n'
   shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',projection)
   shader.fragmentShader=varying+'uniform sampler2D campusLight;\n'+shader.fragmentShader.replace('#include <aomap_fragment>',diffuse)
  }
 }
}
