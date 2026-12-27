// Render the same pairs of image marks as the Blender and Three.js checks.
// No original photographs, tracking data or external scripts are included.
import {PerspectiveCamera,Vector3} from 'three'
import {readFileSync,copyFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {photos} from '../photos.js'
import sashes from '../sashes-camera.json' with {type:'json'}
import assembly from '../assembly-camera.json' with {type:'json'}
import front from '../front-camera.json' with {type:'json'}
import gate from '../gate-camera.json' with {type:'json'}
import fence from '../fence-camera.json' with {type:'json'}
import apron from '../apron-camera.json' with {type:'json'}
import tiles from '../tiles-camera.json' with {type:'json'}
import stage from '../stage-camera.json' with {type:'json'}
import southwest from '../southwest-camera.json' with {type:'json'}
import school from '../school-camera.json' with {type:'json'}
import lobby from '../lobby-camera.json' with {type:'json'}
import classroom from '../classroom-camera.json' with {type:'json'}
import library from '../library-camera.json' with {type:'json'}
import gym from '../gym-camera.json' with {type:'json'}

const frames=[
 ['aerial',640,427,school,
  ['본관 서쪽 끝','서쪽 계단실','본관 동쪽 끝','본관 시계','서쪽 옥탑','동쪽 계단실','동관 북쪽 지붕','동관 남서쪽 지붕','동관 남동쪽 지붕','동관 주차장 입구','체육관 남쪽 끝','체육관 옆 건물','체육관 북쪽 끝']],
 ['field',800,450,front,
  ['본관 시계','윗단 왼쪽','윗단 오른쪽','가운데 단 왼쪽','가운데 단 오른쪽','아랫단 왼쪽','아랫단 오른쪽','왼쪽 지주 상단','오른쪽 지주 상단','왼쪽 지주 밑동','오른쪽 지주 밑동','차양 꼭대기']]
]
frames.push(['assembly',800,450,assembly,frames[1][4]])
frames.push(['portal',800,580,gate,[
 '서쪽 법인 표찰','동쪽 학교 표찰',
 '서쪽 기둥 왼쪽 위','서쪽 기둥 오른쪽 위','서쪽 기둥 왼쪽 아래','서쪽 기둥 오른쪽 아래',
 '동쪽 기둥 왼쪽 위','동쪽 기둥 오른쪽 위','동쪽 기둥 왼쪽 아래','동쪽 기둥 오른쪽 아래',
 '서쪽 위 가로대','동쪽 위 가로대','서쪽 아래 가로대','동쪽 아래 가로대'
]])
frames.push(['shade',1344,756,stage,[
 '앞 아치 왼쪽 발','앞 아치 오른쪽 발','앞 아치 바깥쪽 정점','앞 아치 안쪽 정점',
 '가운데 아치 정점','뒤 아치 정점','뒤 아치 왼쪽 발','뒤 아치 오른쪽 발',
 '무대 앞 왼쪽 위','무대 앞 오른쪽 위','무대 앞 왼쪽 아래','무대 앞 오른쪽 아래',
 '무대 뒤 왼쪽 위','무대 뒤 오른쪽 위'
]])
frames.push(['southwest',700,455,southwest,[
 '본관 서쪽 끝','서쪽 계단실 안쪽','본관 분홍 띠 중앙','동쪽 계단실 안쪽','본관 동쪽 끝',
 '서쪽 옥탑 모서리','중앙 옥탑 모서리','현관 앞 아치 정점','동관 주차층 남서쪽 천장',
 '동관 주차층 남동쪽 천장','체육관 지붕 남동쪽','민트색 별동 북서쪽','민트색 별동 북동쪽',
 '별동 계단실 남동쪽','별동 계단실 남서쪽','운동장 그늘막 앞 아치 정점'
],['횡단보도 중심','학교 쪽 정지선 중점']])
frames.push(['stage',1170,878,gym,[
 '주 전광판 왼쪽 아래','주 전광판 오른쪽 아래','주 전광판 오른쪽 위','주 전광판 왼쪽 위',
 '무대 앞판 왼쪽 위','무대 앞판 오른쪽 위',
 '띠 전광판 왼쪽 아래','띠 전광판 오른쪽 아래','띠 전광판 오른쪽 위','띠 전광판 왼쪽 위'
],['상단 막의 교표 중심','왼쪽 스피커 하단 중앙','오른쪽 스피커 하단 중앙'],{
 image:'volleyball-stage',visit:'/gym/#stage',
 url:'http://www.dbdt.co.kr/bbs/board.php?bo_table=product&wr_id=151'
}])
frames.push(['fence',1200,676,fence,
 Array.from({length:7},(_,i)=>['기둥 '+(i+1)+' 상단','기둥 '+(i+1)+' 하단']).flat(),
 ['북쪽 림','본관 시계','남쪽 림','코트 남동쪽 흰 선 모서리']])
frames.push(['tiles',900,506,tiles,[
 '타일 북동쪽','타일 북서쪽','흰 선 북동쪽','흰 선 북서쪽','3점선 시작','3점선 원호 시작',
 '자유투 선 북쪽','자유투 선 남쪽','적갈색 띠 북동쪽','이동식 받침 하단','백보드 하단 중앙',
 '백보드 오른쪽 위','백보드 왼쪽 위','백보드 오른쪽 아래','백보드 왼쪽 아래'
],['그늘막 앞 아치 정점','동쪽 연습대 림'],{visit:'/?date=2023-02-05#tiles'}])
const court=frames.find(([slug])=>slug==='tiles')
frames.push(['apron',900,506,apron,court[4].slice(0,7),
 ['그늘막 앞 아치 정점','축구 골대 가로대 중앙'],{visit:'/?date=2023-02-05#apron'}])
const indoor=frames.find(([slug])=>slug==='stage')
frames.push(['floor',1170,878,gym.court,[...indoor[4],...indoor[5]],
 ['엔드라인 왼쪽 끝','엔드라인 오른쪽 끝'],{
 image:'volleyball-floor',visit:'/gym/#floor',url:indoor[6].url
}])
frames.push(['school-shelf',960,720,lobby,lobby.labels,lobby.verify])
frames.push(['class-board',895,512,classroom,[
 '외곽 틀 왼쪽 아래','외곽 틀 오른쪽 위','외곽 틀 오른쪽 아래',
 '필기면 왼쪽 위','필기면 오른쪽 위','필기면 오른쪽 아래','필기면 왼쪽 아래',
 '교훈 중심','태극기 중심','오른쪽 표찰 중심','칠판등 왼쪽 끝','칠판등 첫 이음부','칠판등 둘째 이음부','칠판등 오른쪽 끝'
],['TV 오른쪽 아래','TV 오른쪽 위','교탁 상판 오른쪽 앞','교탁 왼쪽 앞발','디지털 시계 중심']])
frames.push(['sashes',800,600,sashes,sashes.labels,sashes.verify])
frames.push(['library',743,557,library,library.labels,library.verify])
export const markCount=frames.reduce((total,frame)=>total+frame[3].points.length,0)
export function measure([slug,width,height,{pose,points,checks=[]},labels,verify=[],source={}]){
 const {image='measure-'+slug,visit='/#'+slug,url=photos[slug][1]}=source
 const [x,z,h,yaw,pitch,vertical]=pose
 const cam=new PerspectiveCamera(vertical,width/height,.16,24000)
 cam.position.set(x,h,z)
 cam.rotation.set(pitch,yaw,0,'YXZ')
 cam.updateMatrixWorld()
 if(points.length!==labels.length||checks.length!==verify.length)throw Error('Check reference labels for '+slug)
 const project=(data,names)=>data.map(([a,b,c,u,v],i)=>{
  const p=new Vector3(a,c,b).project(cam)
  const r=(1+p.x)*width/2,s=(1-p.y)*height/2
  if(!(r>=0&&s>=0&&r<=width&&s<=height&&Math.abs(p.z)<1))throw Error('Invalid mark '+i)
  return {label:names[i],u,v,r,s,error:Math.hypot(u-r,v-s)}
 })
 const marks=project(points,labels)
 const half=marks.length/2
 const numbers=marks.map(m=>m.error).sort((a,b)=>a-b)
 const median=(numbers[Math.floor(half)]+numbers[Math.ceil(half)-1])/2
 return {slug,width,height,url,visit,image,marks,checks:project(checks,verify),median,max:numbers.at(-1)}
}

export function report(root){
 const dir=root+'/compare'
 mkdirSync(dir,{recursive:true})
 const content=frames.map(measure)
 for(const {slug,image} of content)copyFileSync('docs/views/'+image+'.jpg',dir+'/'+slug+'.jpg')
 const html=readFileSync('tools/measure.html','utf8').replace('{{frames}}',JSON.stringify(content))
 writeFileSync(dir+'/index.html',html)
}
