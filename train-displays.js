import * as T from 'three'
import {runLength} from './line-one.js'

function screen(w,h){
 const panel=document.createElement('canvas')
 panel.width=w;panel.height=h
 const texture=new T.CanvasTexture(panel)
 texture.colorSpace=T.SRGBColorSpace
 const material=new T.MeshBasicMaterial({map:texture,toneMapped:false})
 const g=panel.getContext('2d')
 g.textAlign='center';g.textBaseline='middle'
 function label(text,x,y,size,color='#d9fbff'){
  g.fillStyle=color;g.font='bold '+size+'px system-ui,sans-serif';g.fillText(text,x,y)
 }
 function clear(){
  g.fillStyle='#07161d';g.fillRect(0,0,w,h)
  texture.needsUpdate=true
 }
 function mount(pivot,width,height,x,y,z,reverse=false){
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),material)
  mesh.position.set(x,y,z)
  if(reverse)mesh.rotation.y=Math.PI
  pivot.add(mesh)
 }
 return {g,label,clear,mount}
}

export function trainDisplays({front,cars}){
 const cab=screen(512,182),saloon=screen(512,230)
 cab.mount(front,.439,.16,.375,2.213,-9.37)
 for(const {pivot} of cars.slice(0,4))for(const z of [-4.5,4.5]){
  saloon.mount(pivot,.518,.234,.279,3.174,z+.111)
  saloon.mount(pivot,.518,.234,-.279,3.174,z-.111,true)
 }
 let previous='',message=''
 return trip=>{
  const v=Math.round(trip.speed*3.6),m=Math.round(runLength-trip.distance)
  const phase=trip.arrived?'화서':trip.wait?'수원':m<280?'이번 역  화서':'다음 역  화서'
  const state=trip.opened?'문 열림':trip.protection?'제동':trip.manual?'수동':'자동'
  if(message!==phase){
   message=phase
   saloon.clear()
   saloon.label(phase,256,84,64,'#ffb54e')
   saloon.label(trip.arrived?'왼쪽 문이 열립니다':trip.wait?'광운대 방면':'Hwaseo   ·   Left',256,168,38,'#8ee7ac')
  }
  const key=v+'/'+m+'/'+state
  if(key===previous)return
  previous=key
  cab.clear()
  const {g,label}=cab
  for(const [x,heading,value,tint] of [[82,'K656',state,'#ffbd54'],[425,'화서까지',m+' m','#85dfcf']]){
   label(heading,x,60,25)
   label(value,x,111,35,tint)
  }
  g.lineWidth=11
  const a=.81*Math.PI,b=2.19*Math.PI
  for(const [color,end] of [['#32545f',b],['#7ee8d3',a+(b-a)*v/90]]){
   g.strokeStyle=color;g.beginPath();g.arc(256,104,87,a,end);g.stroke()
  }
  label(v,256,89,74)
  label('km/h',256,145,23,'#90bdca')
 }
}
