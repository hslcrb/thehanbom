import * as T from 'three'
import {anchors,cleanMessage,fenceColors,fenceNames,validSlot} from './fence-data.js'
import {fenceDisplay} from './fence-render.js'
import './fence.css'

const start=anchors.find(a=>a.area==='south'&&a.x===9.5)
const types={ribbon:'리본',lock:'자물쇠'}
const colors=['하늘','노랑','분홍','연두','보라','살구']
const address=a=>fenceNames[a.area]+' · '+(a.slot+1)+'번'
const inlineLabel=entry=>types[entry.kind]+' · '+address(anchors[entry.slot])
const errors={
 invalid:'한 줄로 80자까지 쓸 수 있어요. 연락처와 링크는 빼 주세요.',
 login:'로그인하고 다시 시도해 주세요.',
 occupied:'다른 사람이 먼저 달았어요. 빈자리를 선택하면 쓰던 글이 남아 있어요.',
 quota:'한 사람당 12개까지 달 수 있어요. 내 글을 거둔 뒤 다시 시도하세요.',
 not_found:'이미 거뒀거나 내 글이 아니에요.',
 rate:'잠시 쉬었다가 1분 뒤에 다시 시도해 주세요.'
}
const endpoint='/api/fence'
const requestOptions={mode:'same-origin',credentials:'same-origin',redirect:'error',referrerPolicy:'strict-origin'}
const resumeKey='fence-slot'
function resumeSlot(){
 if(location.hash!=='#ribbons')return null
 try{
  const [slot,expires]=JSON.parse(sessionStorage.getItem(resumeKey)||'[]')
  sessionStorage.removeItem(resumeKey)
  if(validSlot(slot)&&expires>Date.now())return slot
 }catch{/* Storage can be disabled in a private tab. */}
 return null
}

function createPanel(){
 const panel=document.createElement('dialog')
 panel.id='fence-panel'
 panel.setAttribute('aria-labelledby','fence-title')
 panel.innerHTML=`
  <button id="fence-close" aria-label="닫기" autofocus>닫기 ×</button>
  <span id="fence-location"></span>
  <h2 id="fence-title">소원 담장</h2>
  <div id="fence-nav">
   <select aria-label="담장에 남긴 글 읽기"></select>
   <button id="fence-next">빈자리 찾기</button>
  </div>
  <div id="fence-read" hidden>
   <p id="fence-note"></p>
   <button id="fence-take" hidden>내 글 거두기</button>
  </div>
  <form id="fence-write" hidden>
   <fieldset>
    <legend>담장에 달 물건</legend>
    <label><input type="radio" name="kind" value="ribbon" checked>리본</label>
    <label><input type="radio" name="kind" value="lock">자물쇠</label>
   </fieldset>
   <div id="fence-palette"><input aria-label="직접 색 고르기" type="color"></div>
   <label for="fence-message">남길 글 <span id="fence-length"></span></label>
   <input id="fence-message" type="text" placeholder="이곳에 남기고 싶은 한마디" autocomplete="off" aria-describedby="fence-notice" required>
   <p id="fence-notice">이름 없이 모두에게 공개됩니다. 자물쇠에도 비밀 글은 남길 수 없어요. 이름과 연락처는 쓰지 마세요.</p>
   <button class="on" id="fence-save">담장에 공개하기</button>
  </form>
  <div id="fence-auth" hidden>
   <p>글은 누구나 읽을 수 있어요. 내 리본이나 자물쇠를 달려면 먼저 로그인하세요.</p>
   <a href="/api/mesh/login">Google로 로그인</a>
  </div>
  <p id="fence-status" role="status"></p>
  <button id="fence-retry" hidden>다시 불러오기</button>`
 document.body.append(panel)
 return panel
}

// Transform the camera ray into the model's own metre coordinates. A tap on
// the hanging tail should select its knot, rather than a neighbouring wire.
function pick(ray){
 let best=Infinity,slot=null
 const p=new T.Vector3()
 for(const a of anchors){
  const axis=a.area==='south'?'z':'x'
  const t=(a[axis]-ray.origin[axis])/ray.direction[axis]
  if(!Number.isFinite(t)||t<0||t>8)continue
  ray.at(t,p)
  const side=Math.hypot(p.x-a.x,p.z-a.z)
  const drop=a.y-p.y
  if(side>.19||drop<-.14||drop>(a.area==='court'?.57:1.28))continue
  const score=side+.1*Math.abs(drop-.18)+t*.05
  if(score<best){best=score;slot=a.slot}
 }
 return slot
}

export function fence({campus,canvas,camera,arrive}){
 const display=fenceDisplay(campus)
 const panel=createPanel()
 const $=s=>panel.querySelector(s)
 const go=document.createElement('button')
 go.id='fence-go'
 go.textContent='소원 담장'
 go.title='리본이나 자물쇠 달기 (N)'
 go.setAttribute('aria-haspopup','dialog')
 document.querySelector('#class-go').after(go)
 const help=document.createElement('p')
 help.innerHTML='<a href="#ribbons">한봄고 소원 담장</a>에서 하얀 난간이나 농구장 철망을 누르세요. 리본과 자물쇠를 달거나 글을 읽을 수 있습니다. N을 눌러도 가까운 자리를 골라 줍니다.'
 help.firstChild.onclick=e=>{e.preventDefault();help.closest('dialog').close();travel()}
 document.querySelector('#guide h2').after(help)

 const form=$('#fence-write'),text=$('#fence-message'),status=$('#fence-status')
 const select=$('#fence-nav select'),save=$('#fence-save'),take=$('#fence-take')
 const picker=$('#fence-palette input'),swatches=[]
 const place=new T.Vector3()
 let selected=start.slot,allowed=false,signedIn=false,ready=false,busy=false
 let items=new Map(),version='',loading,nextRead=0,delay=15000
 let pendingDelete=null,resume=resumeSlot()
 $('#fence-auth a').onclick=()=>{
  try{
   sessionStorage.setItem('mesh-return',JSON.stringify(['/#ribbons',false]))
   sessionStorage.setItem(resumeKey,JSON.stringify([selected,Date.now()+600000]))
  }catch{/* Interactive login works even without saving the selection. */}
 }
 function palette(color){
  picker.value=color
  swatches.forEach((b,i)=>b.setAttribute('aria-pressed',String(color===fenceColors[i])))
  text.style.backgroundColor=color
  const rgb=new T.Color(color)
  text.style.color=rgb.r*.21+rgb.g*.72+rgb.b*.07<.18?'white':'#142723'
 }
 fenceColors.forEach((color,i)=>{
  const b=document.createElement('button')
  b.type='button'
  b.setAttribute('aria-label',colors[i]+'색')
  b.style.backgroundColor=color
  b.onclick=()=>palette(color)
  picker.before(b);swatches.push(b)
 })
 picker.oninput=()=>palette(picker.value)
 palette(fenceColors[0])
 function count(){
  $('#fence-length').textContent=[...text.value.trim().normalize('NFC')].length+' / 80'
  const valid=!!cleanMessage(text.value)
  if(!form.hidden&&!valid&&text.value.trim())status.textContent=errors.invalid
  else if(status.textContent===errors.invalid)status.textContent=''
  save.disabled=busy||!valid
 }
 text.oninput=count
 function show(){
  const note=items.get(selected)
  pendingDelete=null
  $('#fence-location').textContent=address(anchors[selected])
  $('#fence-title').textContent=note?types[note.kind]+'에 쓴 글':'소원 담장'
  $('#fence-read').hidden=!ready||!note
  form.hidden=!ready||!!note||!signedIn
  $('#fence-auth').hidden=!ready||!!note||signedIn
  $('#fence-retry').hidden=ready||!!loading
  $('#fence-note').textContent=note?.message||''
  $('#fence-note').style.borderColor=note?.color||''
  take.hidden=!note?.mine
  take.textContent='내 글 거두기'
  select.replaceChildren(new Option('담장 글 '+items.size+'개 읽기',''))
  for(const item of items.values()){
   select.append(new Option((item.mine?'내 ':'')+inlineLabel(item),item.slot))
  }
  select.value=note?String(selected):''
  select.disabled=busy||!items.size||!ready
  $('#fence-next').disabled=busy||!ready||items.size===anchors.length
  count()
  display.select(panel.open?selected:null)
 }
 function choose(slot){
  selected=slot
  status.textContent=''
  show()
 }
 select.onchange=()=>{if(select.value!=='')choose(+select.value)}
 $('#fence-next').onclick=()=>{
  const a=anchors[selected]
  let distance=Infinity,slot=selected
  for(const b of anchors){
   if(items.has(b.slot)||b.slot===selected)continue
   const d=(b.x-a.x)**2+(b.y-a.y)**2+(b.z-a.z)**2
   if(d<distance){distance=d;slot=b.slot}
  }
  choose(slot)
 }
 function refresh(){
  if(loading)return loading
  loading=(async()=>{
   try{
    const r=await fetch(endpoint,{...requestOptions,headers:version?{'If-None-Match':version}:{},cache:'no-store',signal:AbortSignal.timeout(9000)})
    if(r.status===304&&version){
     delay=Math.min(60000,delay*1.5)
    }else{
     if(!r.ok)throw Error()
     const state=await r.json()
     items=new Map(state.items.map(item=>[item.slot,item]))
     version=r.headers.get('ETag')||''
     signedIn=state.signedIn
     display.paint(items)
     delay=15000
    }
    ready=true
   }catch{
    delay=Math.min(120000,delay*2)
    items.clear();version='';ready=false
    display.paint(items)
   }finally{
    loading=null
    nextRead=performance.now()+delay
   }
  })()
  return loading
 }
 async function open(slot){
  if(!allowed||panel.open||busy||document.querySelector('dialog[open]'))return
  selected=slot
  status.textContent='담장의 글을 확인하고 있어요.'
  const read=refresh()
  panel.showModal()
  show()
  select.disabled=$('#fence-next').disabled=save.disabled=take.disabled=true
  await read
  take.disabled=false
  status.textContent=ready?'':'담장을 불러오지 못했어요. 연결을 확인해 주세요.'
  show()
 }
 $('#fence-retry').onclick=async()=>{
  status.textContent='담장의 글을 확인하고 있어요.'
  $('#fence-retry').hidden=true
  await refresh()
  status.textContent=ready?'':'담장을 불러오지 못했어요. 연결을 확인해 주세요.'
  show()
 }
 $('#fence-close').onclick=()=>panel.close()
 panel.onclose=()=>{display.select(null);nextRead=0}
 async function send(method,body){
  if(loading||busy||!ready)return
  busy=true
  status.textContent='서버에 저장하고 있어요.'
  for(const field of panel.querySelectorAll('button,input,select'))field.disabled=true
  let message
  try{
   const response=await fetch(endpoint,{...requestOptions,method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)})
   if(!response.ok){
    const {error}=await response.json()
    message=errors[error]
   }else{
    message=method==='POST'?'담장에 달았어요.':'담장에서 거뒀어요.'
    if(method==='POST')text.value=''
   }
  }catch{/* A lost response is not proof of a failed write. Read back first. */}
  await refresh()
  busy=false
  for(const field of panel.querySelectorAll('button,input,select'))field.disabled=false
  status.textContent=(message||'저장 결과를 확인할 수 없어요. 같은 자리를 다시 확인하세요.')+
   (ready?'':' 최신 담장을 불러오지 못했어요.')
  show()
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const message=cleanMessage(text.value)
  if(!message||items.has(selected)||!signedIn)return
  send('POST',{slot:selected,kind:form.elements.kind.value,color:picker.value,message})
 }
 take.onclick=()=>{
  const item=items.get(selected)
  if(!item?.mine)return
  if(pendingDelete!==item.id){
   pendingDelete=item.id
   take.textContent='정말 거두기'
   status.textContent='글이 지워지고 다른 사람이 이 자리를 쓸 수 있어요.'
  }else send('DELETE',{slot:selected,id:item.id})
 }

 const raycaster=new T.Raycaster(),inverse=new T.Matrix4()
 function aim(x=0,y=0){
  raycaster.setFromCamera({x,y},camera)
  return pick(raycaster.ray.applyMatrix4(inverse.copy(campus.matrixWorld).invert()))
 }
 function travel(){arrive(anchors[resume]||start)}
 function visit(){
  if(!allowed)return
  const slot=aim()
  if(slot!==null){open(slot);return}
  let nearest=null,d=4
  for(const a of anchors){
   const next=place.distanceToSquared(a)
   if(next<d){d=next;nearest=a.slot}
  }
  if(nearest===null){travel();nearest=start.slot}
  open(nearest)
 }
 go.onclick=visit
 let tap=null
 canvas.addEventListener('pointerdown',e=>{
  tap=e.isPrimary&&e.button===0&&allowed?{id:e.pointerId,x:e.clientX,y:e.clientY}:null
 })
 canvas.addEventListener('pointermove',e=>{
  if(tap&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>6)tap=null
 })
 canvas.addEventListener('pointercancel',()=>tap=null)
 canvas.addEventListener('pointerup',e=>{
  if(!tap||tap.id!==e.pointerId||!allowed)return
  tap=null
  const rect=canvas.getBoundingClientRect()
  const slot=aim((e.clientX-rect.left)*2/rect.width-1,1-(e.clientY-rect.top)*2/rect.height)
  if(slot!==null)open(slot)
 })
 document.addEventListener('visibilitychange',()=>{nextRead=0})
 window.addEventListener('online',()=>{nextRead=0})
 return {
  travel,visit,
  update(active,time){
   allowed=active
   if(go.hidden===active)go.hidden=!active
   if(!active){display.update(0,0,time,false);return}
   campus.worldToLocal(place.copy(camera.position))
   if(resume!==null&&!document.querySelector('dialog[open]')){
    open(resume);resume=null
   }
   const {x,y,z}=place
   const near=y<18&&x>-75&&x<82&&z>3&&z<84
   display.update(x,z,time,near)
   if(near&&!panel.open&&!busy&&!loading&&!document.hidden&&performance.now()>=nextRead)refresh()
  }
 }
}
