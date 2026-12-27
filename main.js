import {streets} from './streets.js'
import {landscape} from './landscape.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {city,elevation,terrain} from './city.js'
const $=s=>document.querySelector(s),canvas=$('#world')
async function start(){
 const renderer=new T.WebGLRenderer({canvas,antialias:true})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.2,22000),p=cam.position
 cam.rotation.order='YXZ'
 function resize(){
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio));renderer.setSize(innerWidth,innerHeight)
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()
 }
 resize();window.onresize=resize
 const [buf,model,sky]=await Promise.all([fetch('/heights.bin').then(r=>r.arrayBuffer()),new GLTFLoader().loadAsync('/campus.glb'),new T.TextureLoader().loadAsync('/sky.jpg')])
 const height=elevation(new Int16Array(buf)),base=height(-55,68)
 sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping
 scene.background=scene.environment=sky;scene.environmentIntensity=.58
 scene.fog=new T.FogExp2(0xafbec4,.00065)
 const sun=new T.DirectionalLight(0xffe4bf,3.1),hemi=new T.HemisphereLight(0xd8eaff,0xffdeb2,.72)
 scene.add(sun,hemi,sun.target)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-105,right:105,top:105,bottom:-105,near:1,far:500})
 sun.shadow.normalBias=.047;sun.shadow.bias=-.00015
 const school=model.scene;scene.add(school);school.position.set(-55,base,68);school.rotation.y=.16
 school.traverse(o=>{
  if(!o.isMesh)return
  o.castShadow=o.receiveShadow=true
  if(o.material.name==='Glass'){o.material.metalness=.56;o.material.envMapIntensity=1.6}
  if(o.material.name==='Grass')o.material.color.set(0xb0da79)
 })
 const roads=streets()
 terrain(scene,height,roads.shader)
 let stream=()=>{},trees=()=>{}
 fetch('/suwon.json').then(r=>r.json()).then(data=>{roads.index(data);stream=city(scene,height,data);trees=landscape(scene,height,data)})
 const spots=[['한봄고등학교',-55,68],['수원역',2560,-708],['화성행궁',3826,-2575],['팔달문',4135,-1960],['수원시청',5117,-324],['만석공원',2469,-4585],['수원월드컵경기장',5896,-3043],['광교호수공원',8039,-1818],['수원 전경',4800,0],['본관 정면',-55,68],['농구장',-55,68],['체육관',-55,68],['교문',-55,68]]
 const select=$('#travel')
 select.add(new Option('장소 이동',-1))
 spots.forEach(([name],i)=>select.add(new Option(name,i)))
 let walking=false,yaw=0,pitch=0,alt=0,evening=false
 const keys=new Set(),joy=new T.Vector2()
 function mode(w){
  walking=w;$('#walk').classList.toggle('on',w);$('#fly').classList.toggle('on',!w)
  pitch=w?0:-.38;alt=w?1.73:40
 }
 function jump(i){
  const [name,x,z]=spots[i];mode(false)
  p.set(x+(i?0:-21),0,z+(i===8?3600:i?220:78))
  yaw=i?0:-.26;alt=i===8?7200:i?184:23;pitch=i===8?-1.09:i?-.68:-.195
  if(i>=9){
   const [a,b,h,angle,tilt]=[[0,63,12,0,-.06],[34,51,1.73,.53,.03],[6,34,1.73,Math.PI/2,.075],[44,69,1.73,0,.035]][i-9]
   p.set(-55+a*Math.cos(.16)+b*Math.sin(.16),base+h,68-a*Math.sin(.16)+b*Math.cos(.16))
   mode(i!==9);alt=h;yaw=.16+angle;pitch=tilt
  }
  $('#place').textContent=name;select.value=-1
 }
 jump(0)
 select.onchange=()=>{if(select.value>=0)jump(+select.value);select.blur()}
 $('#fly').onclick=()=>mode(false)
 $('#walk').onclick=()=>{
  if(Math.hypot(p.x+55,p.z-68)<150){p.set(-48,base,105);yaw=.16}
  if(roads.blocked(p.x,p.z)){
   search:for(let r=2;r<300;r+=2)for(let i=0;i<24;i++){
    const x=p.x+r*Math.cos(i*Math.PI/12),z=p.z+r*Math.sin(i*Math.PI/12)
    if(!roads.blocked(x,z)){p.x=x;p.z=z;break search}
   }
  }
  mode(true)
 }
 $('#help').onclick=()=>$('#guide').showModal()
 $('#map').onclick=()=>$('#atlas').showModal()
 $('img').onclick=e=>{
  const r=e.target.getBoundingClientRect()
  p.x=(e.clientX-r.left)/r.width*20480-5120;p.z=(e.clientY-r.top)/r.height*20480-10240
  $('#atlas').close();mode(false);alt=260;pitch=-1.25;$('#place').textContent='수원시'
 }
 $('#light').onclick=e=>{
  evening=!evening;e.currentTarget.textContent=evening?'◐　노을':'☀　오후'
  sun.color.set(evening?0xff9955:0xffe4bf);sun.intensity=evening?1.8:3.1
  scene.backgroundIntensity=evening?.45:1;scene.environmentIntensity=evening?.28:.58
  scene.fog.color.set(evening?0xe7a588:0xafbec4);hemi.intensity=evening?.38:.72
 }
 window.onkeydown=e=>{if(!e.target.matches('select')&&!$('dialog[open]')){keys.add(e.code);if(e.code==='KeyH')jump(0)}}
 window.onkeyup=e=>keys.delete(e.code);window.onblur=()=>keys.clear()
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId)){
  yaw-=e.movementX*.004;pitch=T.MathUtils.clamp(pitch-e.movementY*.004,-1.56,1.48)
 }}
 const stick=$('#stick')
 stick.onpointerdown=e=>stick.setPointerCapture(e.pointerId)
 stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId))return
  const r=stick.getBoundingClientRect()
  joy.set(e.clientX-r.left-47,e.clientY-r.top-47).divideScalar(34).clampLength(0,1)
  stick.firstChild.style.transform='translate('+joy.x*34+'px,'+joy.y*34+'px)'
 }
 stick.onlostpointercapture=()=>{joy.set(0,0);stick.firstChild.style.transform=''}
 const clamp=T.MathUtils.clamp
 function move(side,fwd){
  const x=clamp(p.x+side*Math.cos(yaw)-fwd*Math.sin(yaw),-5110,15350)
  const z=clamp(p.z-side*Math.sin(yaw)-fwd*Math.cos(yaw),-10230,10230)
  const a=(x+55)*.987-(z-68)*.159,b=(x+55)*.159+(z-68)*.987
  if(walking&&((Math.abs(a)<47&&b<.6&&b>-20)||(Math.abs(a)<6&&b<4&&b>0)||(a< -42&&a>-64&&b>14&&b<56)||(a>37.5&&a<53&&b>8&&b<54)))return
  if(walking&&((Math.abs(b-58)<.44&&a>=-55&&a<=55&&(a<40||a>47))||
    (Math.abs(a-33)<.33&&b>=18&&b<=50)||(Math.abs(a)<39&&Math.abs(a)>6&&b>7&&b<11)))return
  if(walking&&roads.blocked(x,z))return
  p.x=x;p.z=z
 }
 canvas.onwheel=e=>{
  if(walking)return
  const amount=-Math.sign(e.deltaY)*Math.max(3,alt*.14)
  move(0,amount*Math.cos(pitch));alt+=amount*Math.sin(pitch)
 }
 const clock=new T.Clock(),key=(a,b)=>Number(keys.has(a)||keys.has(b))
 function render(){
  const dt=Math.min(.1,clock.getDelta()),speed=dt*(walking?4:Math.max(16,alt*.68))*(keys.has('ShiftLeft')?3:1)
  move((key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+joy.x)*speed,(key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-joy.y)*speed)
  if(!walking)alt=clamp(alt+(key('KeyE')-key('KeyQ'))*speed,2,9500)
  const forward=(p.x+55)*Math.sin(.16)+(p.z-68)*Math.cos(.16)
  const lateral=(p.x+55)*Math.cos(.16)-(p.z-68)*Math.sin(.16)
  const stair=walking&&Math.abs(lateral)<6&&forward>=0&&forward<12?clamp((12-forward)*.22,0,.8):0
  p.y=height(p.x,p.z)+alt+stair
  cam.rotation.set(pitch,yaw,0,'YXZ')
  scene.fog.density=.00065/(1+alt/470)
  sun.target.position.set(p.x,p.y-alt,p.z);sun.position.copy(sun.target.position).add(new T.Vector3(98,evening?42:140,88))
  if(alt<300)roads.update(p)
  trees(p);stream(p,Math.min(3800,1300+alt))
  $('#coords').textContent=(37.26-p.z/111000).toFixed(5)+'° N   '+(126.97+p.x/88700).toFixed(5)+'° E'
  $('output').textContent='지상 '+Math.round(alt)+' m'
  $('#map').style.backgroundPosition='calc(50% - '+((p.x-5120)/12.8)+'px) calc(50% - '+p.z/12.8+'px)'
  $('em').style.transform='rotate('+(-yaw)+'rad)'
  renderer.render(scene,cam);requestAnimationFrame(render)
 }
 render();$('#loading').remove()
}
start().catch(e=>{console.error(e);$('#loading').textContent='로딩 실패 · WebGL 2 및 네트워크를 확인하세요'})
