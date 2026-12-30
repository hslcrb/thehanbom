import {connectPresence} from './presence-network.js'
import {avatars,meetingSpot} from './presence-avatars.js'
import {areas} from './presence-protocol.js'
import './presence.css'

export function presence(meet){
 const guide=document.querySelector('#guide'),map=document.querySelector('#map')
 const panel=document.createElement('div')
 panel.id='presence-controls'
 panel.innerHTML=`<b>함께 걷기</b> <span role="status"></span>
 <p>걷는 동안 같은 방에 있는 사람에게 아바타로 보여요. 가상 공간의 위치와 방향만 공유해요. 조망이나 차량에서는 내 모습이 숨겨져요.</p>
 <label>연결 방식
 <select aria-label="함께 걷기 연결 방식">
  <option value="relay">서버로 연결</option>
  <option value="direct">직접 연결 시도 + 서버</option>
  <option value="solo">혼자 걷기</option>
 </select></label>
 <p>직접 연결을 고르면 Cloudflare STUN과 상대방이 내 공인 IP를 알 수 있어요. 서로 선택한 경우에만 시도하고, 연결이 끊기면 서버로 이어져요.</p>`
 guide.querySelector('h2').after(panel)
 const badge=document.createElement('button')
 badge.id='presence-badge'
 badge.setAttribute('aria-haspopup','dialog')
 badge.onclick=()=>{guide.showModal();guide.scrollTop=0}
 map?.before(badge)
 const mode=panel.querySelector('select'),label=panel.querySelector('span')
 mode.querySelector('[value="direct"]').disabled=!window.RTCPeerConnection
 const visitor=avatars()
 let net,slot=0,last,join
 if(meet){
  join=document.createElement('button')
  join.textContent='한봄고 운동장에서 만나기'
  join.onclick=()=>{guide.close();meet(meetingSpot(slot))}
  panel.append(join)
 }
 function status({connected,total,links,shard,direct,slot:index}){
  const solo=mode.value==='solo'
  slot=index??0
  badge.textContent=connected?'함께 '+total+'명':solo?'혼자 걷기':'연결 대기'
  badge.classList.toggle('online',!!connected)
  badge.title='함께 걷기 설정'
  const link=links?'직접 연결 '+links+'명':direct?'직접 연결 대기 · 서버 이용 중':'서버 연결'
  label.textContent=connected?shard+'번 방 · 나 포함 '+total+'명 · '+link:solo?'나만 보기':'서버 연결을 기다리고 있어요.'
  if(join)join.disabled=!connected
 }
 function start(){
  net?.close()
  net=null
  status({})
  if(mode.value!=='solo')net=connectPresence(mode.value==='direct',visitor.update,visitor.remove,status)
 }
 // Never opt someone into direct IP exchange automatically on another visit.
 try{if(localStorage.getItem('walk-solo')==='1')mode.value='solo'}catch{}
 mode.onchange=()=>{
  try{localStorage.setItem('walk-solo',mode.value==='solo'?'1':'0')}catch{}
  start()
 }
 addEventListener('pagehide',()=>net?.close())
 addEventListener('pageshow',e=>{if(e.persisted)start()})
 start()
 return {
  get spot(){return meetingSpot(slot)},
  frame(scene,camera,area,walking,sitting=false){
   const now=performance.now()
   const dt=last?Math.min(.1,(now-last)/1000):0
   last=now
   net?.frame(walking?area:areas.spectator,camera.position,camera.rotation.y,sitting)
   return visitor.frame(scene,area,camera,dt)
  }
 }
}
