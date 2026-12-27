import * as T from 'three'

// Simplified sections of mapped waterside walks/road. Sources, photo dates
// and the limits of the lighting estimates are listed in docs/night-water.md.
const banks={
  '만석거':[
    [[2572,-4364],[2529,-4411],[2517,-4527],[2544,-4589],[2616,-4618],
      [2655,-4615],[2715,-4595],[2823,-4512],[2914,-4477],[2963,-4432]],
    [[2777,-4198],[2800,-4227],[2920,-4321],[2967,-4382]]
  ],
  '일월저수지':[
    [[170,-2883],[495,-2875]],
    [[51,-3377],[67,-3254],[79,-3223],[105,-3203],[130,-3063],[143,-3037]]
  ],
  '광교저수지':[
    [[5447,-5019],[5366,-5136],[5334,-5224],[5308,-5265],[5274,-5299],
      [5158,-5375],[5084,-5489],[4898,-5595]]
  ]
}

// The long S-curve is OSM 461696070 (정다운 다리), not the circular paths
// around the islands. Identify the route by its endpoints, not array order.
export function bridgeStyle(name,path){
  if(name==='원천저수지')return 'blue'
  if(name==='만석거')return 'violet'
  if(name==='신대저수지' && path.some(([x,z])=>x===9065&&z===-3136) &&
     path.some(([x,z])=>x===9010&&z===-3035))return 'gold'
  return null
}

const styles={
  blue:{color:[.19,.34,1],pitch:4.8},
  violet:{color:[.52,.21,1],pitch:5.6},
  gold:{color:[1,.47,.105],pitch:6.4}
}

// Add diffuse spill only to the existing deck material. Per-instance station
// tracks distance along a curved span, so the pools align at segment joins.
export function deckSpill(mesh,stations,night){
  mesh.geometry.setAttribute('lightStation',new T.InstancedBufferAttribute(new Float32Array(stations),2))
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.waterNight=night
    shader.vertexShader='attribute vec2 lightStation; varying vec3 railCoord;\n'+
      shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        railCoord=vec3(lightStation.x+position.x*length(instanceMatrix[0].xyz),
          position.z*length(instanceMatrix[2].xyz),lightStation.y);
      `)
    shader.fragmentShader='uniform float waterNight; varying vec3 railCoord;\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`
        #include <emissivemap_fragment>
        if(waterNight>0. && railCoord.z>.5){
          float id=railCoord.z;
          float pitch=id<1.5?4.8:(id<2.5?5.6:6.4);
          vec3 tint=id<1.5?vec3(.19,.34,1.):(id<2.5?vec3(.52,.21,1.):vec3(1.,.47,.105));
          float along=mod(railCoord.x,pitch)-pitch*.5;
          vec2 r=vec2(along,1.52-abs(railCoord.y));
          float pool=.24/(.63+dot(r,r));
          totalEmissiveRadiance+=tint*pool*waterNight;
        }
      `)
  }
}

// Billboard halos and subpixel lamp cores are reflected by the same planar
// camera as buildings. Falloff limits the angular extent of distant lights.
function bulbs(points,colors){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const m=new T.ShaderMaterial({
    uniforms:{power:{value:0},mist:{value:0}},vertexColors:true,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float mist;
      varying vec3 tint;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float d=max(.5,-eye.z);
        float size=318.*projectionMatrix[1][1]/d;
        gl_PointSize=clamp(size,3.5,76.);
        float haze=mist*length(eye.xyz);
        tint=color*min(1.,size/3.5)*exp(-haze*haze);
      }`,
    fragmentShader:`
      uniform float power;
      varying vec3 tint;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float r=dot(q,q);
        float core=1.-smoothstep(.012,.073,r);
        float halo=exp(-6.*r);
        gl_FragColor=vec4(tint*(3.2*core+.42*halo)*power,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  return new T.Points(g,m)
}

// The photographed rails have narrow vertical bars. Anti-alias the slots
// into a continuous glow at distance instead of emitting a light per bar.
function panelLight(spans,level){
  const points=[],uv=[],rgb=[],idx=[]
  for(const {x,z,dx,dz,len,start,style} of spans){
    if(!style)continue
    const {pitch,color}=styles[style]
    for(const side of [-1.56,1.56]){
      const i=points.length/3
      for(const [t,h] of [[0,0],[len,0],[len,1],[0,1]]){
        points.push(x+t*dx-side*dz,level+.75+h*.92,z+t*dz+side*dx)
        uv.push((start+t)/pitch,h)
        rgb.push(...color)
      }
      idx.push(i,i+1,i+2,i,i+2,i+3)
    }
  }
  if(!points.length)return null
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  const mat=new T.ShaderMaterial({
    uniforms:{power:{value:0},mist:{value:0}},vertexColors:true,side:T.DoubleSide,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      varying vec2 panel;
      varying vec3 tint;
      varying float depth;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        depth=length(eye.xyz);
        tint=color;
        panel=uv;
      }`,
    fragmentShader:`
      uniform float power,mist;
      varying vec2 panel;
      varying vec3 tint;
      varying float depth;
      void main(){
        float section=panel.x*38.;
        float filterWidth=fwidth(section);
        float slot=1.-smoothstep(.09,.15,abs(fract(section)-.5));
        slot=mix(slot,.24,smoothstep(.21,1.,filterWidth));
        float falloff=abs(fract(panel.x)-.5);
        float pool=exp(-28.*falloff*falloff);
        float haze=depth*mist;
        float strength=(.053+pool*.94)*(.31+.69*panel.y)*slot;
        gl_FragColor=vec4(tint*strength*power*exp(-haze*haze),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.forceSinglePass=true
  return new T.Mesh(g,mat)
}

export function waterfront(scene,lake,spans,height,onWater){
  const points=[],colors=[],globes=[]
  function lamp(x,y,z,color){
    points.push(x,y,z)
    colors.push(...color)
  }
  for(const line of banks[lake.name]??[]){
    let gap=8
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1],dx=line[i][0]-x,dz=line[i][1]-z
      const len=Math.hypot(dx,dz)
      for(;gap<len;gap+=21){
        const u=x+dx*gap/len,v=z+dz*gap/len
        if(!onWater(u,v))lamp(u,height(u,v)+3.55,v,[.99,.89,.71])
      }
      gap-=len
    }
  }
  let seed=716
  function jitter(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return seed/4294967296
  }
  for(const {x,z,len,dx,dz,start,style} of spans){
    if(!style)continue
    const {pitch,color}=styles[style]
    const first=(pitch*1.5-start%pitch)%pitch
    for(let t=first;t<len;t+=pitch){
      const u=x+dx*t,v=z+dz*t
      for(const side of [-1,1]){
        const gold=style==='gold'
        lamp(u-side*1.52*dz,lake.level+(gold ? .89 : 1.56),v+side*1.52*dx,
             color.map(c=>c*(gold ? .28 : .39)))
        if(style!=='gold'||jitter()<.19)continue
        const offset=(4.2+jitter()*12)*side
        const a=u-dz*offset,b=v+dx*offset
        if(!onWater(a,b))continue
        const radius=.26+.16*jitter()
        globes.push([a,lake.level+.13+.68*radius,b,radius])
        lamp(a,lake.level+.13+.68*radius,b,[.60,.31,.085])
      }
    }
  }
  if(!points.length)return null
  const lights=bulbs(points,colors)
  lights.name=lake.name+' 수변등'
  lights.visible=false
  scene.add(lights)
  const panels=panelLight(spans,lake.level)
  if(panels){
    panels.name=lake.name+' 난간등'
    panels.visible=false
    scene.add(panels)
  }
  let spheres
  if(globes.length){
    spheres=new T.InstancedMesh(new T.SphereGeometry(1,14,9),
      new T.MeshLambertMaterial({color:0xffefc4,emissive:0xffc173}),globes.length)
    const matrix=new T.Matrix4()
    globes.forEach(([x,y,z,r],i)=>spheres.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(x,y,z)))
    spheres.name='정다운 다리 수면 조명'
    spheres.visible=false
    scene.add(spheres)
  }
  return (d,strength)=>{
    lights.visible=d<850&&strength>.002
    lights.material.uniforms.power.value=strength
    lights.material.uniforms.mist.value=scene.fog.density
    if(panels){
      panels.visible=lights.visible
      panels.material.uniforms.power.value=strength
      panels.material.uniforms.mist.value=scene.fog.density
    }
    if(spheres){
      spheres.visible=lights.visible
      spheres.material.emissiveIntensity=2.9*strength
    }
  }
}
