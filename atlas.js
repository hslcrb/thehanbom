import {spots} from './places.js'
import outline from './outline.json'
const $=s=>document.querySelector(s)
const position=(x,z)=>[(x+5120)/12.8,(z+10240)/12.8]
export function atlas(jump,move){
 const modal=$('#atlas'),map=$('#map'),frame=$('#frame')
 $('#boundary').setAttribute('points',outline.map(p=>p.join(',')).join(' '))
 for(const [i,[label,,,pin]] of spots.entries()){
  if(!pin)continue
  const [x,z]=position(...pin)
  const button=document.createElement('button')
  button.className='pin'
  button.style.left=(x/16)+'%';button.style.top=(z/16)+'%'
  button.textContent=label;button.title=label
  button.onclick=e=>{e.stopPropagation();jump(i);modal.close()}
  frame.append(button)
 }
 map.onclick=()=>modal.showModal()
 frame.onclick=e=>{
  const r=frame.getBoundingClientRect()
  move((e.clientX-r.left)/r.width*20480-5120,(e.clientY-r.top)/r.height*20480-10240)
  modal.close()
 }
 let last=''
 return (p,alt,yaw)=>{
  const state=[p.x,p.z,alt,yaw].join(',')
  if(last===state)return
  last=state
  $('#coords').textContent=(37.26-p.z/111000).toFixed(5)+'° N   '+(126.97+p.x/88700).toFixed(5)+'° E'
  $('output').textContent='지상 '+Math.round(alt).toLocaleString('ko')+' m'
  const [x,z]=position(p.x,p.z)
  map.style.backgroundPosition='calc(50% - '+(x-800)+'px) calc(50% - '+(z-800)+'px)'
  $('em').style.transform='rotate('+(-yaw)+'rad)'
  $('#here').setAttribute('cx',x);$('#here').setAttribute('cy',z)
 }
}
