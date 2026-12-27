import {streetsideLift} from './streetside.js'
import * as T from 'three'
import {nightDrive} from './night-drive.js'

// A 4.38 m saloon. Local -Z is the nose. Build the sections once and share
// the same geometry, shading program and shadow pass for the whole fleet.
function saloon(){
 const xyz=[],tints=[],finish=[],indices=[]
 const body=0xffffff,rubber=0x14171b,glass=0x203345,chrome=0xbfc2c3,grille=0x222830
 const tint=new T.Color()
 function face(points,color,kind=0){
  const base=xyz.length/3
  tint.set(color)
  for(const p of points){
   xyz.push(...p);tints.push(tint.r,tint.g,tint.b);finish.push(kind)
  }
  for(let i=2;i<points.length;i++)indices.push(base,base+i-1,base+i)
 }
 function box(x,y,z,w,h,d,c,k=0){
  const end=a=>[[x-w/2,y-h/2,a],[x+w/2,y-h/2,a],[x+w/2,y+h/2,a],[x-w/2,y+h/2,a]]
  const f=end(z-d/2),r=end(z+d/2)
  face([...f].reverse(),c,k);face(r,c,k)
  for(let i=0;i<4;i++){
   const j=(i+1)%4
   face([f[i],f[j],r[j],r[i]],c,k)
  }
 }
 const shell=[
  [-2.19,.701,.30,.675],[-2.03,.836,.215,.744],[-1.58,.882,.196,.812],
  [-1.09,.891,.173,.866],[.25,.892,.173,.91],[1.47,.873,.194,.965],
  [2.02,.843,.232,.923],[2.19,.77,.314,.838]
 ].map(([z,w,h,t])=>[
  [-w+.09,h,z],[w-.09,h,z],[w,h+.125,z],[w,t-.112,z],
  [.94*w,t,z],[.69*w,t+.026,z],[-.69*w,t+.026,z],[-.94*w,t,z],
  [-w,t-.112,z],[-w,h+.125,z]
 ])
 face([...shell[0]].reverse(),body,1)
 face(shell.at(-1),body,1)
 for(let i=1;i<shell.length;i++)for(let j=0;j<10;j++){
  const a=shell[i-1],b=shell[i],k=(j+1)%10
  face([a[j],a[k],b[k],b[j]],j===0?rubber:body,j===0?0:1)
 }
 for(const side of [-1,1]){
  const cab=[[-1.18,.871,-.455,1.409],[.01,.907,.042,1.451],[.105,.912,.133,1.451],[1.516,.951,.823,1.397]]
  const belt=cab.map(([z,h])=>[side*.824,h,z])
  const eaves=cab.map(([,,z,h])=>[side*.668,h,z])
  for(let i=0;i<3;i++){
   face([belt[i],belt[i+1],eaves[i+1],eaves[i]],i===1?rubber:glass,i===1?0:5)
   if(side===1){
    const opposite=([x,y,z])=>[-x,y,z]
    face([eaves[i],opposite(eaves[i]),opposite(eaves[i+1]),eaves[i+1]],body,1)
    for(const j of [0,3])if(!i)face([belt[j],opposite(belt[j]),opposite(eaves[j]),eaves[j]],glass,5)
   }
  }
  for(const j of [0,3]){
   const [x,y,z]=belt[j], [a,b,c]=eaves[j]
   const w=j===0?-.071:.24
   face([[x,y,z],[x,y,z+w],[a,b,c+w],[a,b,c]],body,1)
  }
  // Slim window sill and panel gaps, drawn on the outer body skin.
  face([[side*.849,.849,-1.16],[side*.842,.93,1.48],[side*.841,.945,1.48],[side*.848,.864,-1.16]],chrome)
  for(const z of [-.93,.063,1.015]){
   const x=(z>1?.886:.895)*side
   face([[x,.341,z],[x,.341,z+.012],[x,.78,z+.025],[x,.78,z+.012]],0x383939)
  }
  box(.89*side,.961,-.793,.216,.111,.18,body,1)
  box(.935*side,.97,-.689,.115,.077,.025,glass)
  box(.874*side,.842,.842,.042,.038,.207,chrome)
  box(.877*side,.776,-.19,.042,.038,.207,chrome)
  box(.878*side,.318,0,.025,.052,1.89,grille)
  box(side*.562,.583,-2.194,.30,.094,.022,0xe7edfa,2)
  box(side*.56,.734,2.195,.4,.121,.023,0xc32619,3)
  box(side*.636,.377,2.19,.147,.039,.025,0x902423)
  for(const z of [-1.367,1.337]){
   const ring=(x,r)=>Array.from({length:16},(_,i)=>{
    const a=Math.PI*i/8
    return [side*x,.327+Math.sin(a)*r,z+Math.cos(a)*r]
   })
   const rim=ring(.916,.20),lip=ring(.917,.139)
   const inner=ring(.72,.325),outer=ring(.903,.325),edge=ring(.915,.285)
   for(let i=0;i<16;i++){
    const k=(i+1)%16
    for(const [a,b,c] of [[inner,outer,rubber],[outer,edge,0x28292c],[edge,rim,rubber],[rim,lip,chrome]]){
     face([a[i],a[k],b[k],b[i]],c)
    }
    face([lip[i],lip[k],[side*.927,.327,z]],i%2?grille:chrome,4)
   }
  }
 }
 box(0,.407,-2.191,.897,.147,.04,grille)
 box(0,.588,-2.19,.802,.099,.022,grille)
 box(0,.628,-2.21,.819,.015,.018,chrome)
 box(0,.451,-2.22,.441,.097,.02,0xe7e7dc)
 box(0,.551,2.206,.469,.107,.024,0xe7e7dc)
 box(0,.745,2.202,.735,.045,.023,0x8a1213,3)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 geometry.setAttribute('finish',new T.Float32BufferAttribute(finish,1))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 return geometry
}

export const paints=[0xededeb,0x95989e,0x454952,0x222832,0xeee9dc,0x334963,0x84313d,0xb3b5ba,0x535c64].map(c=>new T.Color(c))

export function fleet(scene,capacity,height,blocked){
 const lamps=blocked&&nightDrive(scene,'traffic',capacity)
 const geometry=saloon()
 const paint=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 const state=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('paint',paint);geometry.setAttribute('state',state)
 const material=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:65,specular:0x454547})
 material.onBeforeCompile=shader=>{
  const vary='varying vec3 lights; varying float coverage;\n'
  shader.vertexShader=vary+'attribute float finish; attribute vec4 paint; attribute vec3 state;\n'+
   shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    if(finish==4.){
     vec2 hub=vec2(.327,position.z<0.?-1.367:1.337);
     float sn=sin(paint.w),cs=cos(paint.w);
     transformed.yz=hub+mat2(cs,sn,-sn,cs)*(position.yz-hub);
    }`).replace('#include <color_vertex>' ,`
    #include <color_vertex>
    if(finish==1.) vColor.rgb*=paint.rgb;
    if(finish==5.) vColor.rgb+=vec3(.077,.089,.107)*smoothstep(.94,1.44,position.y);
    lights=vec3(0.);
    if(finish==2.) lights=vec3(.87,.95,1.)*state.y;
    if(finish==3.) lights=vec3(1.,.015,.005)*state.z;
    coverage=state.x;`)
  shader.fragmentShader=vary+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   if(coverage<1.&&fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))>coverage) discard;
   totalEmissiveRadiance+=lights;`)
 }
 const mesh=new T.InstancedMesh(geometry,material,capacity)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.name='Suwon traffic';mesh.count=0
 mesh.castShadow=true;mesh.receiveShadow=true
 scene.add(mesh)
 const model=new T.Object3D()
 return (cars,evening,eye,bus)=>{
  const night=lamps?.begin()||0
  mesh.count=cars.length;mesh.visible=!!cars.length
  for(let i=0;i<cars.length;i++){
   const {x,z,dx,dz,tint,alpha,braking}=cars[i]
   const ground=(a,b)=>{
    const u=x+dx*a-dz*b,v=z+dz*a+dx*b
    return height(u,v)+streetsideLift(u,v,cars[i].part?.id,height)
   }
   const fl=ground(1.36,-.77),fr=ground(1.36,.77),rl=ground(-1.34,-.77),rr=ground(-1.34,.77)
   model.position.set(x,(fl+fr+rl+rr)/4+.023,z)
   model.rotation.set(Math.atan((fl+fr-rl-rr)/5.4),Math.atan2(-dx,-dz),Math.atan((fr+rr-fl-rl)/3.08),'YXZ')
   model.updateMatrix();mesh.setMatrixAt(i,model.matrix)
   const c=paints[tint%paints.length]
   paint.setXYZW(i,c.r,c.g,c.b,-cars[i].s/.325)
   state.setXYZ(i,alpha,(evening?1.85:.13)+night,braking?2.3+night:(evening?.74:.12)+.32*night)
   if(night&&eye){
    const fade=alpha*(1-T.MathUtils.smoothstep(model.position.distanceTo(eye),114,162))
    if(fade>0){
     const id=cars[i].part?.id
     const upper=streetsideLift(x,z,id,height)>0
     const surface=upper?(u,v)=>height(u,v)+streetsideLift(u,v,id,height):height
     lamps.add(cars[i],model.matrix,surface,upper,blocked,fade,cars,bus)
    }
   }
  }
  lamps?.finish()
  mesh.instanceMatrix.needsUpdate=paint.needsUpdate=state.needsUpdate=true
  mesh.boundingSphere=null
 }
}
