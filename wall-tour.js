import {CatmullRomCurve3,Vector3} from 'three'

// A closed aerial route. The low passes follow the surviving sections, the
// high southern arc crosses the missing section above the market district.
const route=[
 [4253,-1953,74],[4150,-1954,38,'팔달문'],[4028,-1943,48],[3881,-1928,42],
 [3747,-1913,41],[3637,-1960,47],[3545,-2092,42],[3560,-2226,35],
 [3544,-2308,31,'팔달산'],[3486,-2429,42],[3429,-2530,41],[3399,-2662,38],
 [3443,-2757,33],[3510,-2841,26,'화서문'],[3615,-2936,28],[3740,-3014,35],
 [3816,-3091,32],[3850,-3165,33],[3914,-3215,31,'장안문'],[4001,-3224,32],
 [4107,-3171,31],[4178,-3091,24],[4224,-3059,22,'화홍문'],[4270,-3054,25],
 [4346,-3014,26],[4461,-3021,28],[4582,-3060,29],[4668,-3147,28],[4739,-3199,33,'연무대'],
 [4820,-3243,32],[4881,-3201,37],[4900,-3126,29],[4894,-3084,24,'창룡문'],
 [4859,-2977,30],[4810,-2857,32],[4779,-2721,38],[4682,-2582,36],[4541,-2373,30,'봉돈'],
 [4470,-2239,31],[4438,-2099,36],[4377,-2029,44],[4325,-1986,57]
]
export function flightPath(height){
 const points=route.map(([x,z,h])=>new Vector3(x,height(x,z)+h,z))
 const curve=new CatmullRomCurve3(points,true,'centripetal')
 curve.arcLengthDivisions=points.length*96
 const lengths=curve.getLengths(),length=curve.getLength()
 const wrap=d=>(d%length+length)%length
 const chapters=route.flatMap((r,i)=>r[3]?[{name:r[3],d:wrap(lengths[i*96]-75)}]:[])
 const at=d=>curve.getPointAt(wrap(d)/length)
 function pose(d){
  const a=at(d),b=at(d+64)
  // The look target stays above the terrain even where the hill bends sharply.
  const ground=height(a.x,a.z),alt=Math.max(20,a.y-ground)
  const pitch=Math.atan2(height(b.x,b.z)+5-ground-alt,Math.hypot(b.x-a.x,b.z-a.z))
  const chapter=chapters.findLastIndex(c=>c.d<=wrap(d))
  return {x:a.x,z:a.z,alt,yaw:Math.atan2(a.x-b.x,a.z-b.z),pitch:Math.min(-.11,pitch),
   chapter:chapter<0?chapters.length-1:chapter}
 }
 return {length,chapters,pose}
}

export function wallTour(height,exit){
 const box=document.querySelector('#wall-tour')
 const select=box.querySelector('select'),pause=box.querySelector('.pause')
 const rate=box.querySelector('.rate'),slider=box.querySelector('input')
 let path,d=0,speed=1,paused=false,active=false,pan=0,tilt=0
 function toggle(){
  paused=!paused
  pause.textContent=paused?'계속':'정지'
  pause.setAttribute('aria-pressed',String(paused))
 }
 function seek(distance){
  d=distance;pan=tilt=0
 }
 select.onchange=()=>{seek(path.chapters[select.selectedIndex].d);select.blur()}
 slider.oninput=()=>seek(Number(slider.value))
 pause.onclick=()=>{toggle();pause.blur()}
 rate.onclick=()=>{speed=speed===4?1:speed*2;rate.textContent=speed+'×';rate.blur()}
 box.querySelector('.end').onclick=exit
 return {
  get active(){return active},
  toggle,
  start(){
   if(!path){
    path=flightPath(height)
    path.chapters.forEach((c,i)=>select.add(new Option(c.name,i)))
    slider.max=path.length
   }
   if(paused)toggle()
   speed=1;rate.textContent='1×'
   active=true;box.hidden=false
   document.body.classList.add('touring')
   seek(path.chapters[0].d)
   history.replaceState(null,'','#wall-tour')
  },
  stop(){
   if(!active)return
   box.hidden=true;active=false
   document.body.classList.remove('touring')
   if(location.hash==='#wall-tour')history.replaceState(null,'',location.pathname+location.search)
  },
  drag(x,y){
   pan-=x*.004;tilt=Math.max(-.57,Math.min(.67,tilt-y*.004))
  },
  update(dt){
   if(!paused)d=(d+dt*18*speed)%path.length
   const p=path.pose(d)
   p.yaw+=pan;p.pitch=Math.max(-1.54,p.pitch+tilt)
   if(select.selectedIndex!==p.chapter)select.selectedIndex=p.chapter
   slider.value=d
   return p
  }
 }
}
