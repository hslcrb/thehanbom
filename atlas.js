import {spots} from './places.js'
import outline from './outline.json'
const $=s=>document.querySelector(s)
const position=(x,z)=>[(x+5120)/12.8,(z+10240)/12.8]
export function atlas(jump,move){
 const modal=$('#atlas'),map=$('#map'),frame=$('#frame')
 $('#boundary').setAttribute('points',outline.map(p=>p.join(',')).join(' '))
 // Label anchors in map percentages. Keep markers on their actual coordinates.
 const anchors={0:[15,55],1:[31,63],2:[18,35],3:[27,44],4:[55,58],5:[34,19],6:[58,25],7:[81,50],14:[86,32]}
 for(const [i,[label,,,pin]] of spots.entries()){
  if(!pin)continue
  const [x,z]=position(...pin)
  const button=document.createElement('button')
  button.className='pin'
  const [left,top]=anchors[i]??[x/16,z/16]
  button.style.left=left+'%';button.style.top=top+'%'
  const svg=$('#frame svg')
  const line=document.createElementNS(svg.namespaceURI,'path')
  line.setAttribute('d','M'+x+' '+z+'L'+left*16+' '+top*16)
  line.setAttribute('stroke','#fff');line.setAttribute('stroke-width','4')
  svg.insertBefore(line,$('#here'))
  const dot=document.createElementNS(svg.namespaceURI,'circle')
  for(const [k,v] of Object.entries({cx:x,cy:z,r:17,fill:'#d4ff8a',stroke:'#1b3419','stroke-width':5}))dot.setAttribute(k,v)
  svg.insertBefore(dot,$('#here'))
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
