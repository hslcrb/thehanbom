import {starfieldViews} from './starfield.js'
import {libraryViews} from './library-path.js'
import {passageViews} from './passage.js'
import {classroomViews} from './classroom-layout.js'
import {fortressViews} from './fortress.js'
import {streetsideView} from './streetside.js'
import profile from './school-profile.json' with {type:'json'}
import sashes from './sashes-camera.json' with {type:'json'}
import southwest from './southwest-camera.json' with {type:'json'}
import fence from './fence-camera.json' with {type:'json'}
import layout from './court-layout.json' with {type:'json'}
import apron from './apron-camera.json' with {type:'json'}
import tiles from './tiles-camera.json' with {type:'json'}
import stage from './stage-camera.json' with {type:'json'}
import portal from './gate-camera.json' with {type:'json'}
import assembly from './assembly-camera.json' with {type:'json'}
import field from './front-camera.json' with {type:'json'}
import {golfView} from './golf.js'
import {rearView} from './rear.js'
import {gwonseonView,gwonseonWalkView,healthCenterWalkView} from './gwonseon.js'
import {tapdongBlocked} from './tapdong.js'
import {cityHallView,cityHallWalkView} from './cityhall.js'
import reference from './school-camera.json' with {type:'json'}
import {seohoBridgeView} from './rail-bridges.js'
import {hwaseoStopView,hwaseoStopPlatformView} from './hwaseo-stop.js'
import {suwonPlatformView,stationView,stationWalkView,stationHallView} from './station.js'
// Coordinates on the Suwon grid: metres east and south of 126.97 E, 37.26 N.
export const school={x:-55,z:68,angle:.16}
// Paired heads on the east crossing. See docs/frontage.md.
export const schoolSignals=[[89.92,75.13,1775],[91.68,62.37,-1366]]
export const palace={x:3870,z:-2428,angle:0}
export const gate={x:4148,z:-1954,angle:.025}
export const stadium={x:5935.27,z:-2937.16,angle:0}

export function local(x,z,place=school){
 const c=Math.cos(place.angle),s=Math.sin(place.angle)
 return [(x-place.x)*c-(z-place.z)*s,(x-place.x)*s+(z-place.z)*c]
}

function campusView(a,b,alt,yaw,pitch){
 const c=Math.cos(school.angle),s=Math.sin(school.angle)
 return [school.x+a*c+b*s,school.z-a*s+b*c,alt,school.angle+yaw,pitch]
}

export const frontageViews=[
 ['교실 창문 밖','study-window',campusView(14.02,6.72,11.47,.025,-.097),null,46],
 ['창 너머 칠판','study-side',campusView(17.79,2.54,10.98,.80,-.094),null,55],
 ['창 너머 책상','study-desks',campusView(11.62,1.58,11.32,-.107,-.35),null,65],
 ['운동장에서 본 교실 창문','sashes',campusView(...sashes.pose),null,sashes.pose[5],4/3],
 ['본관 교명','school-sign',campusView(30.5,13.5,19.43,-.005,.039),null,39],
 ['동쪽 계단실','east-stair',campusView(60,-10.4,15.4,1.36,-.016),null,49],
 ['본관 유리문','entry-close',campusView(.22,4.45,1.73,.053,.009),null,62]
]

// name, permalink, camera pose (X,Z,height above ground,yaw,pitch), map pin
export const spots=[
 ['한봄고등학교','hanbom',[-76,146,23,-.26,-.195],[-55,68]],
 ['수원역','station',stationView,[2665,-623]],
 ['화성행궁','haenggung',[4030,-2374,76,1.23,-.44],[3820,-2460]],
 ['팔달문','paldalmun',[4164,-1890,22,.245,-.22],[4148,-1954]],
 ['수원시청','city-hall',cityHallView,[5206,-381]],
 ['만석공원','manseok',[2760,-4168,38,.15,-.22],[2700,-4420]],
 ['수원월드컵경기장','bigbird',[stadium.x+168,stadium.z+221,155,.65,-.46],[stadium.x,stadium.z]],
 ['광교호수공원','gwanggyo',[8300,-1750,55,.14,-.22],[8270,-2040]],
 ['수원 전경','suwon',[3600,2810,9300,0,-1.19]],
 ['본관 정면','front',campusView(0,63,12,0,-.06)],
 ['농구장','court',campusView(34.74,51,1.73,.53,.03)],
 ['체육관','gym',campusView(6,34,1.73,Math.PI/2,.075)],
 ['교문','entrance',campusView(55.5,70.96,1.73,0,.075),null,54],
 ['경기장 잔디 구장','pitch',[stadium.x,stadium.z,1.73,1.49,.09]],
 ['신대호수','sindae',[9150,-2600,56,-.2,-.26],[9190,-2850]],
 ['원천호수 산책로','boardwalk',[8128,-1845,1.73,.49,-.09]],
 ['신풍루','sinpungnu',[3960,-2427,1.73,1.51,.13]],
 ['수원역 광장','station-plaza',stationWalkView],
 ['수원역 대합실','station-hall',stationHallView],
 ['본관 북측','north',campusView(14,-102,16,Math.PI-.145,-.064)],
 ['한봄고 항공 시점','aerial',campusView(...reference.pose),null,reference.pose[5]],
 ['수원시청 정문','city-hall-gate',cityHallWalkView],
 ['운동장 남측','south',campusView(3,15.2,1.73,Math.PI-.176,.112),null,65],
 ['서수원우체국','post-office',campusView(59,91,1.73,Math.PI-.315,.212)],
 ['수원기후변화체험교육관','dodream',campusView(-101,192,1.73,-.32,.12)],
 ['한봄고 정류장','school-stop',campusView(37.6,80,1.73,0,.12),null,64],
 ['화서역 파크푸르지오','hwaseo',[1985,-3108,39,-.766,.163],null,50],
 ['지동 전경','jidong',[4660,-2192,47,-1.12,-.353],null,54],
 ['권선구청 일대','gwonseon',gwonseonView],
 ['권선구청 정문','gwonseon-gate',gwonseonWalkView],
 ['권선구보건소','health-center',healthCenterWalkView],
 ['수원역 북쪽 경부선','gyeongbu',[2275.4,-1490,25,-2.6856,-.245]],
 ['동관 주차장','east-wing',campusView(46.21,50.5,1.73,.333,-.01),null,67],
 ['동관 보행로','east-walk',campusView(54.64,50.51,1.73,.412,.012),null,70],
 ['탑동시민농장','tapdong-farm',[795,-375,26.9,.52,-.35],null,55],
 ['한봄고 북동쪽 농지','school-fields',[110,-41,33,-.55,-.285],null,58],
 ['교문 동쪽 거리','corner',campusView(49,73,1.73,-.56,.153),null,56],
 ['팔달산에서 본 광교산','paldal-view',[3556,-2282,30,-.29,-.046],null,31],
 ['광교산 시루봉 상공','sirubong',[5716,-9428,48,2.824,-.147],null,42],
 ['칠보산 동쪽 전경','chilbo',[-3345,-76,45,-1.054,-.067],null,32],
 ['권선로 상가','rear',rearView,null,58],
 ['본관 시계와 현관','clock',campusView(3.6,26.7,1.73,.137,.277),null,52],
 ['농구 코트 안쪽','court-floor',campusView(20.03,36.25,1.73,-.62,.073),null,57],
 ['운동장에서 본 현관','field',campusView(...field.pose),null,field.pose[5],16/9],
 ['관람석 벽돌길','brick-walk',campusView(-22.9,5.13,1.73,-1.545,.032),null,67],
 ['단상 옆 계단','steps',campusView(-7.25,5.26,1.73,-2.075,-.107),null,70],
 ['푸른지대 골프클럽','golf',golfView,[716,-664],58],
 ['운동장 중앙에서 본 본관','assembly',campusView(...assembly.pose),null,assembly.pose[5],16/9],
 ['권선구청고가차도','overpass',streetsideView,[302,36],57],
 ['교문 건너편','portal',campusView(...portal.pose),null,portal.pose[5],800/580],
 ['교문 표찰','gate-sign',campusView(58.73,65.93,1.73,-.57,-.008),null,51],
 ['본관 단상에서 본 그늘막','shade',campusView(stage.pose[0],stage.pose[1],stage.pose[2]-.8,...stage.pose.slice(3)),null,stage.pose[5],16/9],
 ['그늘막 목재 무대','deck',campusView(-2.3,53,1.73,-.045,.12),null,77],
 ['웹툰창작체험관 앞','webtoon',campusView(48.22,-.74,1.62,Math.PI/2,-.033),null,42],
 ['교문 옆 자전거 보관대','cycle',campusView(38.8,73.7,1.73,-.502,.098),null,48],
 ['운동장 앞 횡단보도','crossing',campusView(-19.18,81.52,1.73,-.56,.066),null,61],
 ['편의점 동쪽 횡단보도','signal',campusView(85.29,80.6,1.73,.203,.134),null,59],
 ['보관대 안쪽','rack',campusView(45.79,66.62,1.73,.534,-.264),null,57],
 ['삼거리 위에서 본 한봄고','southwest',campusView(...southwest.pose),null,southwest.pose[5],700/455],
 ['카페 동쪽 출입구','cafe',campusView(95.12,32.65,1.73,2.382,.22),null,62],
 ['정다운 다리','jeongdaun',[9040,-3095,8,-.55,-.38]],
 ['봉수당 앞마당','bongsudang',[3842,-2434.15,1.73,1.51,.075],null,50],
 ['팔달문 북쪽','paldal-north',[4140,-1992,5.7,-2.934,.084],null,52],
 ['수원역 1호선 승강장','suwon-platform',suwonPlatformView,null,63],
 ['화서역','hwaseo-stop',hwaseoStopView,[1743,-2652],51],
 ['화서역 1호선 승강장','hwaseo-platform',hwaseoStopPlatformView,null,65],
 ['서호육교','seoho-bridge',seohoBridgeView,null,59],
 ['농구장 펜스','fence',campusView(...fence.pose),null,fence.pose[5],1200/676],
 ['본관 앞 연습 코트','tiles',campusView(...tiles.pose),null,tiles.pose[5],900/506],
 ...fortressViews,
 ...classroomViews(campusView),
 ...passageViews(campusView),
 ...starfieldViews,
 ...libraryViews,
 ...frontageViews,
 ['연습 코트 옆 잔디길','apron',campusView(...apron.pose),null,apron.pose[5],900/506]
]

export function replaced([h,x,z]){
 if(!(h>0))return false
 return (x>=4121&&x<=4174&&z>=-1960&&z<=-1924)||
  (x===5866&&z===-3018)||(x===5999&&z===-3040)
}

export function palaceFootprint([h,x,z]){
 return h>0&&x>=3785&&x<=3965&&z>=-2575&&z<=-2374
}
export function palacePassage(x,z){
 if(x<3825||x>3946)return false
 const d=Math.abs(z+2428-(x-3936)*.06)
 return x>3928&&x<3944?d>2.5&&d<5.1:d<1.65
}
export function keepClear(x,z){
 return palaceFootprint([1,x,z])||Math.hypot(x-gate.x,z-gate.z)<36||Math.hypot(x-stadium.x,z-stadium.z)<150
}

// Bay numbers count from the north wall. Parked cars are illustrative.
export const parked=[
 [39.83,1,0],[39.83,2,2],[39.83,5,0],[39.83,6,4],[39.83,7,1],
 [50.17,3,5],[50.17,4,4],[50.17,6,0],[50.17,8,3],[50.17,9,7],[50.17,11,3]
].map(([a,i,tint])=>({a,b:14.1+2.52*(i+.5),tint,dx:a<45?1:-1,dz:0}))

// Cars facing the school and the two parallel spaces at the shop. Do not
// infer individual makes or registration numbers from the photographs.
export const gateParking=[
 {a:41.04,b:60.59,tint:3,dx:0,dz:-1},
 {a:48.37,b:60.59,tint:0,dx:0,dz:-1},
 {a:65.89,b:61.87,tint:4,dx:-1,dz:0},
 {a:72.37,b:62.27,tint:3,dx:-1,dz:0},
 {a:81.65,b:58.97,tint:3,dx:0,dz:1},
 {a:86.81,b:58.97,tint:0,dx:0,dz:1}
]
function parkBlocked(cars,a,b){
 return cars.some(({a:x,b:y,dx,dz})=>
  Math.abs((a-x)*dx+(b-y)*dz)<2.4&&Math.abs((a-x)*dz-(b-y)*dx)<1.14)
}

function gateBlocked(a,b){
 if(b<55.7||b>66.5||a<38||a>89)return false
 if(parkBlocked(gateParking,a,b))return true
 if(a>60.77&&a<62.25&&b>56&&b<63.42)return true
 if(Math.hypot(a-61.19,b-63.86)<.627||Math.hypot(a-70.68,b-63.65)<.35)return true
 return Math.abs(b-66.94+.04466*a)<.26&&[60.94,62.46,65.65,68.55].some(x=>Math.abs(a-x)<.26)
}

function shelter(a,b){
 return (b>63.93&&b<65.34&&a>26.51&&a<33.39)||
  (Math.abs(b-65.55)<.23&&[26.65,29.9,33.15].some(u=>Math.abs(a-u)<.234))
}
function frontageBlocked(a,b){
 if(b<61.8||b>81||a< -21||a>96)return false
 if(shelter(a,b)||shelter(49.9-a,144.48-b))return true
 if(schoolSignals.some(([u,v])=>Math.hypot(a-u,b-v)<.4))return true
 if(a>39.19&&a<46.29&&b>63.42&&b<64.61)return true
 if(Math.abs(a-40.87)<.62&&Math.abs(b-65.02)<.52)return true
 if(Math.abs(a-44.61)<.46&&Math.abs(b-64.69)<.37)return true
 const road=73.02-(a+5.71)*(a< -5.71?.0528:.04466)
 if(Math.abs(Math.abs(b-road)-5.98)<.36){
  const lamps=b<road?[-20,47.5]:[-10,83.25]
  if(lamps.some(x=>Math.abs(a-x)<.36))return true
 }
 if(Math.abs(Math.abs(b-road)-5.81)>.262)return false
 const posts=b<road?[48.66,49.32]:[84.6,86.65,89.01,92.12,94.6]
 return posts.some(x=>Math.abs(a-x)<.262)
}

function mainBlocked(a,b){
 if(a<=37.30)return a> -47&&b<(a< -37.04?1.24:.6)&&b> -20
 if(a>49||b<= -20||b>3)return false
 // Setback above the Webtoon Lab sign, glass doors and the planter.
 if(a<46.6&&b< -4.25||a<40.6&&b< -.27||a<46.3&&b< -2.66)return true
 if(a>38.32&&a<40.7&&b<.41)return true
 if(Math.abs(b+2.93)<.32&&[43.57,45.98,48.39].some(v=>Math.abs(a-v)<.32))return true
 return Math.abs(b-2.48)<.32&&(Math.abs(a-40.36)<.32||Math.abs(a-48.39)<.32)
}

function annexBlocked(a,b){
 if(a<33.62||a>55.44||b<2.50||b>52.72)return false
 if(a<40.63&&b>52.11&&a>35.77)return true
 if(b<14.26)return a>35.56||(a>33.68&&b>4.5&&b<10.62)
 if(Math.abs(a-36.08)<.23||Math.abs(a-53.92)<.23)return true
 const row=(b-14.1)/7.56
 if(Math.abs(row-Math.round(row))<.066&&
   [36.47,42.26,47.74,53.53].some(x=>Math.abs(a-x)<.48))return true
 if(parkBlocked(parked,a,b))return true
 return Math.abs(Math.abs(a-45.5)-9.69)<.22&&[29.2,45.96,51.8].some(y=>Math.abs(y-b)<.23)
}

export function campusLift(a,b){
 const x=Math.abs(a)
 if(b>48){
  const edge=Math.min(4.79-x,b-49.14,54.55-b)
  return .56*Math.max(0,Math.min(1,(edge+.18)/.36))
 }
 if(b<0||b>11.55)return 0
 const end=a<0?37.5:32.3
 if(x>6.5){
  if(b>7.78&&x<9.12&&b<9.46)return .575-.106*Math.floor((b-7.78)/.336)
  if(b>7.78||x>=end+1.37)return 0
  return x<=end ? .681 : .575-.106*Math.floor((x-end)/.274)
 }
 if(x<4.08||b<=9.95)return .8
 // Five treads lead up from the field on each side of the stage wall.
 const index=Math.min(4,Math.floor((b-9.95)/.32))
 return Math.min(.8-(index+1)*.124,(11.55-b)*1.1)
}

function frontBlocked(a,b){
 if(b<0||b>12)return false
 const x=Math.abs(a)
 if(x<6.68&&b<1.45)return true
 if(x>6.29&&x<6.74&&b>7.06&&b<=11.6)return true
 if(x<4.34&&b>10.92&&b<11.88)return true
 if(x>3.86&&x<4.34&&b>9.87&&b<11.73)return true
 if(x>8.89&&x<(a<0?37.62:32.45)&&b>7.21&&b<(a<0?11.1:10.01))return true
 if(x>6.45&&x<6.98&&b>6.98&&b<7.81)return true
 if(b>7.53&&b<8.05&&x>(a<0?37.32:32.12)&&x<(a<0?38.92:33.7))return true
 if(Math.abs(x-3.95)<.61&&b<2.06)return true
 if(Math.abs(x-profile.postX)<.39&&(Math.abs(b-5.7)<.39||Math.abs(b-profile.postZ)<.39))return true
 if(Math.hypot(x-2.8,b-10.63)<.64)return true
 if(a<0&&Math.abs(b-6.67)<.25&&Math.abs(x-7.83)<.23)return true
 return (Math.abs(x-12.75)<.73||Math.abs(x-26.4)<.73)&&Math.abs(b-1.2)<.69
}

export function landmarkCollision(x,z){
 const dx=x-stadium.x,dz=z-stadium.z
 if(Math.abs(dx)<130&&Math.abs(dz)<130){
  const u=.99324*dx-.1161*dz,v=-.1161*dx-.99324*dz
  return !(Math.abs(u)<41&&Math.abs(v)<60)&& (u/92)**4+(v/110)**4<1
 }
 if(Math.abs(x-gate.x)<32&&Math.abs(z-gate.z)<34){
  const [a,b]=local(x,z,gate)
  return Math.abs(a)>2.05&&((Math.abs(a)<26.5&&Math.abs(b)<6.5)||
   (b>=6.5&&Math.abs(Math.hypot(a,b-7)-18)<2.2)||
   (Math.abs(a)<5&&b>23&&b<30))
 }
 if(Math.abs(x+55)>156||Math.abs(z-68)>205)return false
 const [a,b]=local(x,z)
 // OSM 763497388 (local east wall bends west toward the south), the
 // lockers on the pitch side and the separate mint annex with its awning.
 if(b>83)return tapdongBlocked(a,b)
 const hallX=a+.013*(b-33.35)
 const hall=hallX> -69.98&&hallX< -50.94&&b>12.83&&b<53.9
 const annex=a> -49.29&&a< -40.35&&b>40.62&&b<54.78
 const lockers=hallX> -51.14&&hallX< -48.62&&b>15.1&&b<41.8
 const shade=b>48.6&&b<55.4&&Math.abs(a)<6.69&&Math.abs(a)>(b>53.5?3.9:4.41)
 const depth=Math.max(-35-a,a-7),across=Math.abs(b-35)
 const net=depth>-.25&&depth<1.53&&across<1.81&&(across>1.3||depth>.53)
 const westDoors=Math.abs(a+41.13)<1.96&&b>0&&b<1.56
 if(frontageBlocked(a,b))return true
 if(a>79.24&&a<88.78&&b>34.88&&b<53.97)return true
 if(a>88.4&&a<89.96&&b>37.908&&b<42.24)return true
 if(Math.abs(a-84.23)<1&&Math.abs(b-57.137)<.26)return true
 return westDoors||net||hall||annex||lockers||shade||mainBlocked(a,b)||
 frontBlocked(a,b)||
 annexBlocked(a,b)||gateBlocked(a,b)||
 (Math.abs(b-63.2)<.98&&Math.abs(Math.abs(a-55.5)-4.5)<.98)||
 (Math.abs(b-63.2)<.56&&a>=-55&&a<=62.22&&(a<52.93||a>58.07))||
 (Math.abs(a-layout.fenceX)<.33&&b>=layout.posts[0]-.2&&b<=layout.posts.at(-1)+.2)||
 (a>layout.fenceX&&a<layout.fenceX+.72&&layout.posts.some((v,i)=>i%2===0&&Math.abs(v-b)<.27))||
 (Math.abs(a-layout.x)<.85&&Math.abs(Math.abs(b-layout.z)-layout.cartOffset)<1.05)
}

export function step(x,z,dx,dz,blocked){
 // Substeps keep even sprinting players from crossing narrow railings.
 const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.25))
 for(let i=0;i<count;i++){
  const nx=x+dx/count,nz=z+dz/count
  if(!blocked(nx,nz)){x=nx;z=nz}
  else if(!blocked(nx,z))x=nx
  else if(!blocked(x,nz))z=nz
 }
 return [x,z]
}

export function landing(x,z,blocked){
 if(!blocked(x,z))return [x,z]
 for(let r=2;r<=600;r+=2)for(let i=0;i<32;i++){
  const a=x+r*Math.cos(i*Math.PI/16),b=z+r*Math.sin(i*Math.PI/16)
  if(!blocked(a,b))return [a,b]
 }
 return null
}
