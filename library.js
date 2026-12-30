import * as T from 'three'
import {libraryRenderer} from './library-render.js'
import {seats,libraryCameras,libraryAngle,libraryBase,libraryHeight,walkLibrary,chair,standing} from './library-path.js'
import {starfieldWorld} from './starfield.js'

const $=id=>document.getElementById(id)

// The public stair connects the two lower levels. Other floors are selected
// explicitly. A seat never doubles as a footpath through a bench.
export function library({loader,renderer,low,jump,exit,turn,base}){
 let active=false,p,seat=-1,request,draw,eye=0
 const floor=$('library-floor'),place=$('library-chair')
 for(let i=0;i<seats.length;i++)place.add(new Option('좌석 '+(i+1),i))
 function state(){
  floor.value=p.level
  place.value=seat
  $('library-sit').textContent=seat<0?'앉기':'일어나기'
 }
 function sit(i){
  if(i===-1){
   if(seat===-1)return
   p=standing(seat)
  }else{
   const [where,yaw,pitch]=chair(i)
   p=where;turn(libraryAngle+yaw,pitch)
  }
  seat=i
  state()
  const slug=seat<0?'library-stairs':'library-seat'
  $('place').textContent=seat<0?'별마당 중앙 계단':'별마당 좌석 '+(seat+1)
  history.replaceState(null,'','#'+slug)
 }
 place.onchange=()=>{sit(+place.value);place.blur()}
 floor.onchange=()=>{
  jump(['library-stairs','library-landing','library','library-top'][+floor.value-4])
  floor.blur()
 }
 $('library-sit').onclick=()=>{
  if(seat>=0){sit(-1);return}
  let nearest=0,min=Infinity
  for(const [i,[x,y]] of seats.entries()){
   const d=Math.hypot(p.x-x,p.y-y)
   if(d<min){min=d;nearest=i}
  }
  sit(nearest)
 }
 $('library-exit').onclick=exit
 $('library-roof').onclick=()=>jump('library-sky')
 function enter(slug){
  p=libraryCameras.find(v=>v[1]===slug)[2]
  active=true
  seat=slug==='library-seat'?4:-1
  state()
  document.body.classList.add('indoors','in-library')
  $('library-controls').hidden=false
  if(draw||request)return
  request=Promise.all([loader.loadAsync('/library.glb'),new T.TextureLoader().loadAsync('/library-light.webp')])
   .then(([{scene},field])=>{draw=libraryRenderer(scene,field,low)})
   .catch(err=>{
    console.error(err)
    if(!active)return
    exit()
    $('library-error').hidden=false
    setTimeout(()=>{$('library-error').hidden=true},7000)
   }).finally(()=>{request=null})
 }
 function leave(){
  if(!active)return
  active=false
  $('library-controls').hidden=true
  document.body.classList.remove('in-library')
  document.body.classList.remove('indoors')
 }
 function move(side,fwd,yaw){
  if(seat>=0||!draw)return
  const c=Math.cos(yaw-libraryAngle),s=Math.sin(yaw-libraryAngle)
  const q=walkLibrary(p,c*side-s*fwd,s*side+c*fwd)
  if(q.level!==p.level){
   const slug=q.level===4?'library-stairs':'library-landing'
   $('place').textContent=libraryCameras.find(c=>c[1]===slug)[0]
   history.replaceState(null,'','#'+slug)
  }
  p=q
  if(+floor.value!==p.level)state()
 }
 function update(pos){
  const [x,z]=starfieldWorld(p.x,p.y)
  eye=seat>=0?chair(seat)[3]:libraryHeight(p)+1.61
  pos.set(x,base+libraryBase+eye,z)
  return eye+libraryBase
 }
 function key(e){
  if(!active)return false
  if(e.code!=='Space'&&e.code!=='Escape')return false
  e.preventDefault()
  if(!e.repeat)(e.code==='Escape'?exit():$('library-sit').click())
  return true
 }
 function render(cam,moment,sun,visitors){
  if(!draw){renderer.clear();return}
  draw(renderer,cam,p,eye,moment,sun,visitors,seat>=0)
 }
 return {enter,leave,move,update,render,key,get active(){return active},get pending(){return active&&!draw}}
}

export function starfieldLights(group,night){
 const strength={StarAtrium:.85,StarLogo:1.5,StarStrip:2.2,StarPin:1.35,StarLobby:.68,StarGlass:.32,StarHighGlass:.14}
 const visited=new Set()
 group.traverse(o=>{
  const m=o.material
  if(!o.isMesh||!Object.hasOwn(strength,m.name)||visited.has(m))return
  visited.add(m)
  if(m.name==='StarAtrium'){m.emissiveMap=null;m.emissive.set(0xffc36d)}
  else if(m.map){m.emissiveMap=m.map;m.emissive.set(0xffffff)}
  else m.emissive.copy(m.color)
  m.emissiveIntensity=strength[m.name]
  // Transmit less light through the dark joints between sheets of glass.
  const filter=m.name==='StarAtrium'?' totalEmissiveRadiance*=.04+.94*smoothstep(.018,.31,diffuseColor.g);':''
  m.customProgramCacheKey=()=>'starfield-lit'+filter
  m.onBeforeCompile=shader=>{
   shader.uniforms.starNight=night
   shader.fragmentShader='uniform float starNight;\n'+shader.fragmentShader.replace(
    '#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=.027+.973*starNight;'+filter)
  }
 })
}
