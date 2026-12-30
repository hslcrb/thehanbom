import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {serveCourt} from '../serve.js'

const tau=Math.PI*2
function paint(width,height,draw){
 const c=document.createElement('canvas')
 c.width=width;c.height=height
 draw(c.getContext('2d'),width,height)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 return map
}

// Curved seams in spherical coordinates. Four repeating groups of panels.
function volleyball(){
 const map=paint(1024,512,(ctx,w,h)=>{
  ctx.fillStyle='#f7f5e7';ctx.fillRect(0,0,w,h)
  const edge=(i,t)=>i*w/12+Math.sin(t*Math.PI*1.8+i*Math.PI/3)*22+96*Math.sin(t*Math.PI)
  for(let i=-3;i<13;i++){
   ctx.beginPath()
   for(let y=0;y<=h;y+=4)ctx.lineTo(edge(i,y/h),y)
   for(let y=h;y>=0;y-=4)ctx.lineTo(edge(i+1,y/h),y)
   ctx.closePath()
   ctx.fillStyle=['#f5ce22','#164891','#fffdf4'][(i+3)%3];ctx.fill()
   ctx.strokeStyle='#1c253888';ctx.lineWidth=2.5;ctx.stroke()
   ctx.strokeStyle='#ffffffa0';ctx.lineWidth=1;ctx.stroke()
  }
  for(let y=1;y<h;y+=5)for(let x=1;x<w;x+=5){
   ctx.fillStyle='#0c183027';ctx.fillRect(x,y,1.6,1.6)
   ctx.fillStyle='#ffffff50';ctx.fillRect(x,y+1.6,1.6,1)
  }
 })
 map.wrapS=T.RepeatWrapping
 return new T.Mesh(new T.SphereGeometry(serveCourt.radius,52,32),new T.MeshStandardMaterial({map,roughness:.45}))
}

function reflection(){
 // Broad taps blur the return from the vinyl. A small render target is
 // sufficient; its image is refreshed only while the eye moves.
 const shader={...Reflector.ReflectorShader,fragmentShader:`
  uniform sampler2D tDiffuse;
  varying vec4 vUv;
  void main(){
    vec2 p=vUv.xy/vUv.w;
    vec2 d=vec2(.0031,.0096);
    vec3 c=texture2D(tDiffuse,p).rgb*4.;
    for(int j=0;j<6;j++){
      float a=1.0472*float(j);
      vec2 k=vec2(cos(a),sin(a))*d;
      c+=texture2D(tDiffuse,p+k).rgb*2.+texture2D(tDiffuse,p+2.65*k).rgb;
    }
    c/=22.;
    gl_FragColor=vec4(c, .097+.138*smoothstep(0.1,1.35,max(c.r,c.b)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`}
 const sheet=new Reflector(new T.PlaneGeometry(17.77,31.05),
  {shader,textureWidth:384,textureHeight:240,multisample:0,clipBias:.001})
 sheet.rotation.x=-Math.PI/2
 sheet.position.set(0,.003,.91)
 sheet.material.transparent=true;sheet.material.depthWrite=false
 sheet.renderOrder=-2
 const update=sheet.onBeforeRender,last=new T.Matrix4(),lens=new T.Matrix4()
 sheet.onBeforeRender=function(renderer,scene,camera){
  if(last.equals(camera.matrixWorld)&&lens.equals(camera.projectionMatrix))return
  last.copy(camera.matrixWorld);lens.copy(camera.projectionMatrix)
  update.call(sheet,renderer,scene,camera)
 }
 return sheet
}

export async function hall(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
 const gl=renderer.getContext()
 const debug=gl.getExtension('WEBGL_debug_renderer_info')
 const software=debug&&/swiftshader|llvmpipe/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
 const scene=new T.Scene()
 scene.background=new T.Color(0xd6e7eb)
 const camera=new T.PerspectiveCamera(52,1,.043,78)
 const density=Math.min(devicePixelRatio,software?1:1.75)
 function resize(){
  renderer.setPixelRatio(density)
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
 }
 resize()
 const {scene:model}=await new GLTFLoader().loadAsync('/gym.glb')
 scene.add(model)
 const key=new T.DirectionalLight(0xfff3db,1.68)
 key.position.set(-8,10,3)
 key.shadow.mapSize.setScalar(software?1024:2048)
 Object.assign(key.shadow.camera,{left:-21,right:21,top:17,bottom:-17,near:.1,far:52})
 key.shadow.normalBias=.021
 key.shadow.bias=-.00014
 key.castShadow=true
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 const fills=new T.DirectionalLight(0xcfe8ff,.75)
 fills.position.set(9,7,-5)
 scene.add(key,fills,new T.HemisphereLight(0xfcfaff,0xcce2ed,1.38))
 for(const x of [-5,0,5]){
  const lamp=new T.SpotLight(0xffe2ca,13,7,1,.82)
  lamp.position.set(x,10.9,-12.68);lamp.target.position.set(x,9.4,-14.38)
  scene.add(lamp,lamp.target)
 }
 model.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material
  if(m.map)m.map.anisotropy=4
  o.castShadow=!['Ivory','Day','Sky','Light','Steel','Ceiling','Folds','Panel','Lintel'].includes(m.name)
  o.receiveShadow=true
  if(m.name==='Light'){
   m.emissive.set(0xfffdf3);m.emissiveIntensity=2.5
  }
  if(m.name==='Apricot'||m.name==='Turquoise'){
   m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 gymPos;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngymPos=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader='varying vec3 gymPos;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     float wall=min(8.87-abs(gymPos.x),min(15.76+gymPos.z,18.8-gymPos.z));
     float edge=smoothstep(0.,1.55,wall);
     float window=.5+.5*cos((gymPos.z-.44)*1.277);
     float shine=pow(max(.0,window),2.)*exp(-.095*pow(abs(gymPos.x)-6.,2.));
     diffuseColor.rgb*=(.56+.44*edge)*(.93+.19*shine);
    `)
   }
  }
 })
 const sheet=gl.getExtension('EXT_color_buffer_float')?reflection():null
 if(sheet)scene.add(sheet)
 const ball=volleyball()
 scene.add(ball)
 const penumbra=paint(128,128,ctx=>{
  const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#182030cc');gradient.addColorStop(.37,'#10172870');gradient.addColorStop(1,'#10111c00')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 })
 function ground(geometry,material,height){
  const mesh=new T.Mesh(geometry,material)
  mesh.rotation.x=-Math.PI/2;mesh.position.y=height
  mesh.renderOrder=1;scene.add(mesh)
  return mesh
 }
 const shade=ground(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:penumbra,transparent:true,depthWrite:false}),.008)
 const target=new T.Group()
 scene.add(target)
 function ring(parent,r1,r2,color,opacity){
  const mesh=new T.Mesh(new T.RingGeometry(r1,r2,96),new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false}))
  mesh.rotation.x=-Math.PI/2;mesh.renderOrder=1
  parent.add(mesh);return mesh
 }
 ring(target,.92,1,0xfffef2,1)
 ring(target,.69,.91,0x296e59,.92)
 ring(target,.26,.68,0xd9ff89,.65)
 ring(target,0,.24,0x234733,.88)
 const mark=ring(scene,.128,.215,0xffffff,1)
 const dots=new T.InstancedMesh(new T.SphereGeometry(.033,10,8),new T.MeshBasicMaterial({color:0xfefff6}),56)
 dots.frustumCulled=false;scene.add(dots)
 const shadow=new T.Matrix4()
 function path(points){
  dots.visible=points.length>0;dots.count=Math.min(points.length,56)
  points.slice(0,dots.count).forEach(([x,y,z],i)=>dots.setMatrixAt(i,shadow.makeTranslation(x,y,z)))
  dots.instanceMatrix.needsUpdate=true
 }
 function render(game,playing){
  const b=game.ball,t=game.target,r=game.result
  ball.visible=target.visible=shade.visible=playing
  ball.position.set(b.x,b.y,b.z)
  ball.rotation.set(-b.rotation-.26,-b.aim,.54,'YXZ')
  shade.position.set(b.x,.008,b.z)
  shade.scale.setScalar(.42+.19*b.y)
  shade.material.opacity=.83/(1+.23*b.y)
  target.position.set(t.x,.012,t.z)
  target.scale.setScalar(t.radius)
  mark.visible=!!r&&playing
  if(r){
   mark.position.set(r.x,.017,r.z)
   mark.material.color.setHex(r.onTarget?0xefff75:r.inBounds?0xffffff:0xea2545)
  }
  if(software){
   const moving=playing&&game.phase!=='ready'&&game.phase!=='rest'
   const ratio=moving?Math.min(density,.65):density
   if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio)
   if(sheet)sheet.visible=!moving
  }
  renderer.render(scene,camera)
 }
 return {render,resize,camera,path,scene}
}
