import * as T from 'three'
import {bridgeStyle,deckSpill,waterfront} from './night-water.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import lakes from './lakes.json' with { type: 'json' }

// Run once before constructing the terrain and the camera height function.
export function flattenLakes(dem) {
  for (const { grid } of lakes) {
    for (let i = 0; i < grid.length; i += 2) dem[grid[i]] = grid[i + 1]
  }
  return dem
}

function inside(ring, x, z) {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i]
    if ((az > z) !== (bz > z) && x < ax + (bx - ax) * (z - az) / (bz - az)) hit = !hit
  }
  return hit
}

function distance(bounds, x, z) {
  const [a,b,c,d] = bounds
  return Math.hypot(Math.max(0,a-x,x-c), Math.max(0,b-z,z-d))
}

function lakeShape({ rings }) {
  const [shore, ...islands] = rings.map(r => r.map(([x,z]) => new T.Vector2(x, -z)))
  const shape = new T.Shape(shore)
  shape.holes = islands.map(pts => new T.Path(pts))
  return new T.ShapeGeometry(shape)
}

// Two independent scrolling ripple fields, mipmapped so distant glints settle.
function rippleTexture() {
  const bytes = new Uint8Array(128 * 128 * 4)
  let seed = 719
  for (let i = 0; i < bytes.length; ++i) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    bytes[i] = seed >>> 24
  }
  const texture = new T.DataTexture(bytes,128,128)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

const surface = {
  name: 'Reservoir',
  uniforms: {
    ...Reflector.ReflectorShader.uniforms,
    ripple: { value: null }, time: { value: 0 }, dusk: { value: 0 },
    air: { value: new T.Color() }, density: { value: 0 },
    reflected: { value: 0 }, night: { value: 0 }
  },
  vertexShader: `
    uniform mat4 textureMatrix;
    varying vec4 projected;
    varying vec3 world;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      projected=textureMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse, ripple;
    uniform float time,dusk,density,reflected,night;
    uniform vec3 air;
    varying vec3 world;
    varying vec4 projected;
    void main(){
      vec3 viewDir=normalize(cameraPosition-world);
      vec2 v=world.xz;
      vec2 fine=texture2D(ripple,v*vec2(.026,.092)+time*vec2(.008,-.017)).rg-.5;
      vec2 mid=texture2D(ripple,mat2(.006,-.011,.004,.024)*v+time*vec2(.002,.004)).ba-.5;
      vec2 broad=texture2D(ripple,v*vec2(.00032,.00095)-time*.0005).rg-.5;
      vec2 slope=(fine*.23+mid*.16+broad*.049)*vec2(.64,1.);
      vec3 n=normalize(vec3(slope.x,1.,slope.y));
      float fresnel=pow(1.-clamp(dot(n,viewDir),0.,1.),3.);
      vec3 light=normalize(vec3(98.,mix(140.,42.,dusk),88.));
      vec3 incoming=reflect(-viewDir,n);
      vec3 sky=mix(vec3(.37,.61,.81),vec3(.96,.39,.18),dusk);
      sky=mix(sky,vec3(.008,.015,.032),night);
      if(reflected>.5){
        vec2 origin=projected.xy/projected.w;
        vec2 uv=origin+slope*mix(vec2(.075,.22),vec2(.041,.126),night);
        sky=texture2D(tDiffuse,clamp(uv,.002,.998)).rgb;
        // Spread bright reflections vertically over ripples. All three
        // samples come from the same mirror pass, with total weight one.
        if(night>.001){
          vec2 dy=vec2(.001*mid.x,.003+.018*abs(fine.y));
          vec3 scatter=texture2D(tDiffuse,clamp(uv+dy,.002,.998)).rgb
                      +texture2D(tDiffuse,clamp(uv-dy,.002,.998)).rgb;
          sky=mix(sky,.5*scatter,.51*night);
        }
      }
      vec3 body=mix(vec3(.028,.128,.128),vec3(.026,.061,.075),dusk);
      body=mix(body,vec3(.0021,.0061,.011),night);
      vec3 water=mix(body*(1.+broad.x*.23),sky,.17+.66*fresnel);
      float shine=clamp(dot(incoming,light),0.,1.);
      water+=(1.-night)*mix(vec3(1.,.92,.81),vec3(1.,.53,.2),dusk)*(pow(shine,78.)*.33+pow(shine,1100.)*2.);
      float depth=distance(cameraPosition,world)*density;
      gl_FragColor=vec4(mix(air,water,exp(-depth*depth)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `
}

// Batch every deck, support, handrail and plank seam for a lake in a single draw.
function boardwalks(lake, scene, height, night) {
  const spans = [], blocks = [], stations = []
  function beam(x,y,z,sx,sy,sz,angle,color,station=0,kind=0) {
    stations.push(station,kind)
    blocks.push([x,y,z,sx,sy,sz,angle,color])
  }
  for (const path of lake.paths) {
    const style=bridgeStyle(lake.name,path)
    const kind=[null,'blue','violet','gold'].indexOf(style)
    let start=0
    for (let i = 1; i < path.length; i++) {
      const [x,z] = path[i-1], [u,v] = path[i]
      const len = Math.hypot(u-x,v-z)
      if (!len) continue
      const dx = (u-x)/len, dz = (v-z)/len
      const angle = -Math.atan2(dz,dx)
      const y = lake.level+.65
      if (Math.abs(height(x,z)-lake.level)>1 || Math.abs(height(u,v)-lake.level)>1) continue
      spans.push({ x,z,dx,dz,len,start,style })
      const cx = (x+u)/2, cz = (z+v)/2
      beam(cx,y-.11,cz,len+.24,.22,3.4,angle,0x936443,start+len/2,kind)
      const planks = Math.ceil(len/.28)
      for(let k=0;k<planks;k++) {
        const offset=k*len/planks
        beam(x+dx*offset,y,z+dz*offset,.014,.008,3.37,angle,0x503828,start+offset,kind)
      }
      start+=len
      for (const side of [-1.57,1.57]) {
        const a = cx-dz*side, b = cz+dx*side
        beam(a,y+1.07,b,len+.12,.08,.12,angle,0x553c32)
        for(const h of [.33,.72]) beam(a,y+h,b,len+.1,.03,.03,angle,0xb2bbb6)
        const steps = Math.ceil(len/2.6)
        for(let k=0;k<steps;k++) {
          const offset = len*(k/steps-.5)
          beam(a+dx*offset,y+.19,b+dz*offset,.095,1.74,.095,angle,0x44474a)
        }
      }
    }
  }
  if (!blocks.length) return { spans }
  const mesh = new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),blocks.length)
  const obj = new T.Object3D()
  blocks.forEach(([x,y,z,sx,sy,sz,angle,color],i)=>{
    obj.position.set(x,y,z)
    obj.rotation.y=angle
    obj.scale.set(sx,sy,sz)
    obj.updateMatrix()
    mesh.setMatrixAt(i,obj.matrix)
    mesh.setColorAt(i,new T.Color(color))
  })
  deckSpill(mesh,stations,night)
  mesh.name=lake.name+' 산책로'
  mesh.receiveShadow=true
  scene.add(mesh)
  return { mesh, spans }
}

// Place small, irregular stands of reeds along the polygon banks. The seed is
// fixed so returning to a lake never changes its shoreline.
function reeds(lake, scene, tuft) {
  let seed = lake.level
  function random() {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return seed/4294967296
  }
  const clumps = []
  for (const ring of lake.rings) {
    for (let i=0; i<ring.length; ++i) {
      const [x,z]=ring[i], [u,v]=ring[(i+1)%ring.length]
      const length=Math.hypot(u-x,v-z)
      for(let offset=0;offset<length;offset+=.65+random()*.7) {
        const a=x+(u-x)*offset/length, b=z+(v-z)*offset/length
        if (Math.sin(a*.085)+Math.sin(b*.17)+random()*.7<.5) continue
        clumps.push([a+random()*1.7-.85,b+random()*1.7-.85])
      }
    }
  }
  const mesh = new T.InstancedMesh(tuft,new T.MeshLambertMaterial({side:T.DoubleSide}),clumps.length)
  const obj = new T.Object3D()
  clumps.forEach(([a,b],i)=>{
    obj.position.set(a,lake.level,b)
    obj.rotation.y=random()*6.28
    obj.scale.set(1,.55+random()*.86,1)
    obj.updateMatrix()
    mesh.setMatrixAt(i,obj.matrix)
    mesh.setColorAt(i,new T.Color().setHSL(.16+random()*.05,.4,.18+random()*.13))
  })
  mesh.name = lake.name+' 수변 식생'
  scene.add(mesh)
  return mesh
}

function reedGeometry() {
  const vertices=[]
  for(let i=0;i<16;i++){
    const a=i*2.4,x=Math.sin(a),z=Math.cos(a),r=.1+i*.025
    vertices.push(x*r-z*.066,0,z*r+x*.066,x*r+z*.066,0,z*r-x*.066,x*r*1.7,1.52-r*1.7,z*r*1.7)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geometry.computeVertexNormals()
  return geometry
}

export function water(scene, height) {
  const night = { value:0 }
  const ripple = rippleTexture(), tuft = reedGeometry()
  const flat = new T.ShaderMaterial({ ...surface, uniforms: T.UniformsUtils.clone(surface.uniforms) })
  flat.uniforms.textureMatrix.value = new T.Matrix4()
  const reservoirs = lakes.map(lake=>{
    const pool = new T.Mesh(lakeShape(lake),flat)
    pool.name=lake.name
    pool.position.y=lake.level+.13
    pool.rotation.x=-Math.PI/2
    scene.add(pool)
    return { lake, pool, bank:reeds(lake,scene,tuft), ...boardwalks(lake,scene,height,night) }
  })
  for(const r of reservoirs) r.lights=waterfront(scene,r.lake,r.spans,height,contains)
  // Share a single reflection pass across all reservoirs, enabled only at shore.
  const mirror = new Reflector(reservoirs[0].pool.geometry,{
    shader:surface, textureWidth:512, textureHeight:320, multisample:0
  })
  flat.uniforms.night=mirror.material.uniforms.night=night
  mirror.material.uniforms.reflected.value=1
  mirror.rotation.x=-Math.PI/2
  mirror.visible=false
  flat.uniforms.ripple.value=mirror.material.uniforms.ripple.value=ripple
  scene.add(mirror)

  function deckHeight(x,z) {
    for(const {lake,spans} of reservoirs) {
      if(distance(lake.bounds,x,z)>120) continue
      for(const s of spans) {
        const q = T.MathUtils.clamp((x-s.x)*s.dx+(z-s.z)*s.dz,0,s.len)
        if(Math.hypot(x-s.x-q*s.dx,z-s.z-q*s.dz)<1.46) return .65
      }
    }
    return 0
  }
  function contains(x,z) {
    for (const {bounds,rings} of lakes) {
      if(distance(bounds,x,z)>0 || !inside(rings[0],x,z)) continue
      return !rings.slice(1).some(r=>inside(r,x,z)) && !deckHeight(x,z)
    }
    return false
  }
  function update(p,elapsed,evening) {
    night.value=T.MathUtils.clamp(scene.userData.night?.value??0,0,1)
    for(const {uniforms:u} of [flat,mirror.material]) {
      u.time.value=elapsed
      u.dusk.value=evening?1:0
      u.air.value.copy(scene.fog.color)
      u.density.value=scene.fog.density
    }
    let nearest, best = 350
    for(const {lake,pool,mesh,bank,lights} of reservoirs) {
      const d = Math.hypot(distance(lake.bounds,p.x,p.z),p.y-lake.level)
      lights?.(d,night.value)
      bank.visible=d<600
      if(mesh) mesh.visible=d<900
      pool.visible=true
      if(d<best && p.y>pool.position.y) { best=d; nearest=pool }
    }
    mirror.visible=!!nearest
    if(nearest) {
      nearest.visible=false
      mirror.geometry=nearest.geometry
      mirror.position.y=nearest.position.y
    }
  }
  return { update, contains, deckHeight }
}
