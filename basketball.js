import * as T from 'three'
import {basketballPractice,basketballCourt,shotGuide,shotStations,previewShot} from './basketball-physics.js'
import layout from './court-layout.json' with {type:'json'}
import {basketballBall} from './basketball-ball.js'

const {clamp,degToRad,radToDeg,smoothstep}=T.MathUtils
const {rimY,releaseY}=basketballCourt
const $=selector=>document.querySelector(selector)
const dot=new T.Object3D()
const axis=new T.Vector3(),rotation=new T.Quaternion()

export function basketballLink(hash){
 const match=/^#basketball(?:-([1-9]))?$/.exec(hash)
 return match?Number(match[1]||1)-1:-1
}

// Bind just the white twine below the rings. The stripes, stands and
// backboard outlines use the same GLB material and must remain rigid.
export function courtNets(campus){
 const cords=[]
 campus.traverse(o=>{
  if(!o.isMesh)return
  if(o.material.name==='CourtGlass'){
   o.castShadow=false
   o.material.depthWrite=false
   o.material.forceSinglePass=true
  }
  if(o.material.name!=='CourtLine')return
  const attr=o.geometry.attributes.position
  for(const hoop of [basketballCourt.north,basketballCourt.south,basketballCourt.east]){
   const vertices=[]
   for(let i=0;i<attr.count;i++){
    const y=attr.getY(i)
    if(y<rimY-.43||y>rimY+.006)continue
    const x=attr.getX(i),z=attr.getZ(i)
    if(Math.hypot(x-hoop.x,z-hoop.z)>.235)continue
    vertices.push({i,x,y,z,t:clamp((rimY-y)/.42,0,1)})
   }
   if(vertices.length)cords.push({hoop,attr,vertices})
  }
 })
 let last
 return (ring,time)=>{
  if(last&&last.hoop!==ring){
   for(const {i,x,y,z} of last.vertices)last.attr.setXYZ(i,x,y,z)
   last.attr.needsUpdate=true
   last=null
  }
  if(!ring)return
  const net=last??cords.find(n=>n.hoop===ring)
  if(!net)return
  last=net
  const oscillation=Math.exp(-4.4*time)*Math.sin(17*time)
  const drag=.076*Math.exp(-5*time)*Math.sin(18*time)+.066*Math.exp(-8*time)
  for(const {i,x,y,z,t} of net.vertices){
   const pulse=.24*Math.exp(-75*(time-.12*t)**2-6*time)*t
   const shift=t*.05*oscillation
   net.attr.setXYZ(i,x+(x-ring.x)*pulse+(ring===basketballCourt.east?shift:0),
    y-drag*t,z+(z-ring.z)*pulse+(ring===basketballCourt.north?-shift:ring===basketballCourt.south?shift:0))
  }
  net.attr.needsUpdate=true
 }
}

function makeShadow(){
 const mesh=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{alpha:{value:.35}},
  vertexShader:`varying vec2 xy;
   void main(){xy=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 xy;
   uniform float alpha;
   void main(){
    gl_FragColor=vec4(.008,.012,.018,alpha*max(exp(-4.*dot(xy,xy))-.018,0.));
    #include <colorspace_fragment>
   }`
 }))
 mesh.rotation.x=-Math.PI/2
 return mesh
}

export function playerPose(station){
 const yaw=shotGuide(station).yaw
 const x=station.x+Math.sin(yaw)*.62,z=station.z+Math.cos(yaw)*.62
 const y=1.79,tilt=Math.atan2(rimY-y,station.distance+.62)
 return {x,y,z,yaw,tilt}
}

// Only the last short segment between hands and release is posed.
// After release the spin and path come entirely from the integrator.
export function courtGame(campus,low){
 const deform=courtNets(campus)
 const game=basketballPractice()
 const root=new T.Group()
 root.name='한봄고 농구 슛 연습'
 const shadow=makeShadow()
 let ball
 const path=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
  new T.MeshBasicMaterial({color:0xf3ffd4,transparent:true,opacity:.79,depthWrite:false}),96)
 path.frustumCulled=false
 root.add(shadow,path)
 campus.add(root)
 root.visible=false
 const speed=$('#release-speed'),info=$('#hoop-result'),select=$('#hoop-place')
 const shoot=$('#throw'),assist=$('#realign'),arc=$('#trajectory'),challenge=$('#round')
 const panel=$('#practice'),control=$('#basketball')
 for(const s of shotStations)select.add(new Option(s.label,select.length))
 let pose,settings,guide,showArc=true,gather=0,after=0,flight=0,challengeMode=false,complete=false
 let pitch=0,canShoot=false
 const score=()=>{
  $('#hoop-score').textContent=game.score+'점'
  $('#hoop-count').textContent=game.makes+' / '+game.attempts+' 성공'
 }
 function prompt(){
  info.textContent=challengeMode?'한 번씩 던지세요  ·  '+(game.index+1)+' / 9':'드래그로 조준  ·  슛 또는 스페이스'
 }
 function preview(){
  speed.value=settings.speed
  const delta=radToDeg(guide.yaw-settings.yaw)
  $('#shot-angle').textContent=radToDeg(settings.elevation).toFixed(1)+'°　'+(Math.abs(delta)<.05?'정면':(delta>0?'우 ':'좌 ')+Math.abs(delta).toFixed(1)+'°')
  $('#velocity').textContent=settings.speed.toFixed(2)+' m/s'
  const enabled=showArc&&!challengeMode
  arc.setAttribute('aria-pressed',String(enabled))
  arc.textContent=enabled?'궤적 켬':'궤적 끔'
  path.visible=enabled&&canShoot
  if(!path.visible)return
  const trail=previewShot(game.station,settings)
  path.count=0
  for(let i=1;i<trail.length&&path.count<96;i+=2){
   const {x,y,z}=trail[i]
   dot.position.set(x,y,z)
   dot.scale.setScalar(.013+.024*i/trail.length)
   dot.updateMatrix()
   path.setMatrixAt(path.count++,dot.matrix)
  }
  path.instanceMatrix.needsUpdate=true
 }
 function enable(b){
  canShoot=b
  arc.disabled=assist.disabled=!b||challengeMode
  $('#less-power').disabled=$('#more-power').disabled=speed.disabled=shoot.disabled=!b
  select.disabled=challengeMode||!b
  $('#next-basket').disabled=challengeMode||!b
  shoot.textContent=b?'슛':'…'
 }
 function prepare(i,reuse=false){
  game.reset(i)
  gather=after=flight=0
  deform(null)
  ball.rotation.set(.12,-.34,.18)
  pose=playerPose(game.station)
  pitch=pose.tilt*.61
  guide=shotGuide(game.station)
  if(!reuse)settings={...guide}
  if(challengeMode)settings.speed*=.90
  select.selectedIndex=i
  $('#shot-distance').textContent=game.station.distance.toFixed(1)+' m  ·  '+game.station.points+'점'
  history.replaceState(null,'',i?'#basketball-'+(i+1):'#basketball')
  enable(true)
  preview()
  score()
  if(!reuse){info.classList.remove('made');prompt()}
 }
 function begin(i=0,round=false){
  complete=false
  challengeMode=round
  challenge.textContent=round?'연습으로':'9슛 도전'
  challenge.setAttribute('aria-pressed',String(round))
  game.restart(i)
  prepare(i)
  info.classList.remove('made')
 }
 function adjust(yaw,elevation,power=0){
  if(!canShoot)return
  settings.yaw=clamp(settings.yaw+yaw,guide.yaw-.55,guide.yaw+.55)
  settings.elevation=clamp(settings.elevation+elevation,degToRad(38),degToRad(70))
  settings.speed=clamp(settings.speed+power,4,19)
  preview()
 }
 function toss(){
  if(complete){begin(0,true);return}
  if(!canShoot)return
  gather=.21
  enable(false)
  path.visible=false
  info.classList.remove('made')
  info.textContent=game.station.label+'  ·  '+settings.speed.toFixed(2)+' m/s'
 }
 function align(){
  if(!canShoot||challengeMode)return
  settings={...guide}
  preview()
  prompt()
 }
 function advance(){
  if(canShoot&&!challengeMode)prepare((game.index+1)%shotStations.length)
 }
 shoot.onclick=toss
 assist.onclick=align
 arc.onclick=()=>{showArc=!showArc;preview()}
 challenge.onclick=()=>begin(0,!challengeMode)
 select.onchange=()=>{prepare(select.selectedIndex);select.blur()}
 speed.oninput=()=>adjust(0,0,+speed.value-settings.speed)
 $('#less-power').onclick=()=>adjust(0,0,-.02)
 $('#more-power').onclick=()=>adjust(0,0,.02)
 speed.onchange=()=>speed.blur()
 $('#next-basket').onclick=advance
 function key(e){
  if(!root.visible||!['Space','KeyV','KeyR','KeyC','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS'].includes(e.code))return false
  e.preventDefault()
  const inc=e.shiftKey?.5:.1
  if(!e.repeat){
   if(e.code==='Space')toss()
   if(e.code==='KeyV')arc.click()
   if(e.code==='KeyR')align()
   if(e.code==='KeyC')advance()
  }
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')adjust(degToRad(e.code==='ArrowLeft'?inc:-inc),0)
  if(e.code==='ArrowUp'||e.code==='ArrowDown')adjust(0,degToRad(e.code==='ArrowUp'?inc:-inc))
  if(e.code==='KeyW'||e.code==='KeyS')adjust(0,0,(e.code==='KeyW'?1:-1)*inc*.2)
  return true
 }
 function update(dt,cam){
  let aim=pose.tilt*.61
  const b=game.ball
  let advanceTime=dt
  if(gather>0){
   advanceTime=Math.max(0,dt-gather)
   gather=Math.max(0,gather-dt)
   if(!gather){
    game.shoot(settings)
    score()
   }
  }
  if(game.phase==='ready'){
   const f=gather?smoothstep(1-gather/.21,0,1):0
   const side=.115*(1-f)
   ball.position.set(b.x+side*Math.cos(pose.yaw),1.67+(releaseY-1.67)*f,b.z-side*Math.sin(pose.yaw))
   aim+=f*.22
  }else{
   flight+=advanceTime
   game.update(advanceTime)
   ball.position.set(b.x,b.y,b.z)
   axis.set(b.wx,b.wy,b.wz)
   const rate=axis.length()
   if(rate>0)ball.quaternion.premultiply(rotation.setFromAxisAngle(axis.normalize(),rate*advanceTime))
   const angle=Math.atan2(b.y-pose.y,Math.hypot(b.x-pose.x,b.z-pose.z))
   aim=clamp(angle*.71+pose.tilt*.29,-.15,.84)
   if(game.result&&!complete&&dt>0){
    if(!after){
     info.textContent=game.result.message
     info.classList.toggle('made',game.result.made)
     score()
    }
    after+=dt
    if(game.result.made)deform(game.station.hoop,after)
    if(after>=1.35){
     if(challengeMode&&game.index===8){
      complete=true
      deform(null)
      info.textContent='9슛 완료  ·  '+game.score+' / 19점'
      shoot.textContent='재도전'
      shoot.disabled=false
     }else if(challengeMode)prepare(game.index+1)
     else prepare(game.index,true)
    }
   }
  }
  const h=Math.max(0,ball.position.y-.23)
  shadow.position.set(ball.position.x,.144,ball.position.z)
  shadow.visible=Math.abs(ball.position.x-layout.x)<layout.edge&&ball.position.z<layout.bottom&&ball.position.z>layout.top
  shadow.scale.setScalar(.41+.48*h)
  shadow.material.uniforms.alpha.value=.5/(1+2.6*h)
  pitch=T.MathUtils.damp(pitch,aim,flight<.4?12:7,dt)
  const angle=pose.yaw+(settings.yaw-pose.yaw)*.4
  cam.position.set(pose.x,pose.y,pose.z).applyMatrix4(campus.matrix)
  cam.rotation.set(pitch,angle+campus.rotation.y,0,'YXZ')
  return {yaw:cam.rotation.y,alt:pose.y}
 }
 function visible(b){
  if(b&&!ball){
   ball=basketballBall(low)
   ball.castShadow=ball.receiveShadow=true
   root.add(ball)
  }
  root.visible=b
  panel.hidden=!b
  document.body.classList.toggle('shooting',b)
  control.classList.toggle('on',b)
  control.setAttribute('aria-pressed',String(b))
 }
 return {
  get active(){return root.visible},key,update,
  drag:(dx,dy)=>adjust(-dx*.0013,-dy*.002),
  start(i){campus.updateMatrix();visible(true);begin(i)},
  leave(){
   if(!root.visible)return
   visible(false)
   deform(null)
   if(basketballLink(location.hash)>=0)history.replaceState(null,'','#court-floor')
  }
 }
}
