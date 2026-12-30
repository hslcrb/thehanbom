import { mountPanel } from './mesh/panel.js'
import {starfield,starfieldViews,starfieldFootprint,starfieldLift,starfieldClear,starfieldBlocked} from './starfield.js'
import {libraryViews} from './library-path.js'
import {library,starfieldLights} from './library.js'
import {classroom} from './classroom.js'
import {hallViews} from './passage.js'
import {indoorViews} from './classroom-layout.js'
import {basketballLink,courtGame} from './basketball.js'
import {fence} from './fence.js'
import {courtSurface} from './court-surface.js'
import {sportsTurf} from './sports-turf.js'
import {railService,trainView} from './train.js'
import {railwaySample} from './line-one.js'
import {railBridges} from './rail-bridges.js'
import {catenary} from './catenary.js'
import {hwaseoStop,hwaseoStopFootprint,hwaseoStopBlocked,hwaseoStopLift,hwaseoStopClear} from './hwaseo-stop.js'
import {stadiumLights} from './night-stadium.js'
import {stationLights} from './night-station.js'
import {fortressVenues,fortressViews,fortressLift,fortressBlocked,fortressFootprint,fortressClear} from './fortress.js'
import {commandPosts} from './command-posts.js'
import {windowTour} from './window-tour.js'
import {wallTour} from './wall-tour.js'
import {ramparts} from './rampart-mesh.js'
import {hwahongWater} from './hwahong.js'
import {monumentLights} from './floodlights.js'
import {lamplight} from './lamplight.js'
import {schoolShade} from './occlusion.js'
import {streetside,streetsideClear,streetsideBlocked,streetsideWalkBlocked} from './streetside.js'
import {golf,golfClear,golfBlocked} from './golf.js'
import {schoolWindows} from './facade.js'
import {rear,rearClear,rearBlocked} from './rear.js'
import {ridges} from './ridges.js'
import {corner,cornerBlocked} from './corner.js'
import {parking} from './parking.js'
import {farmland} from './farmland.js'
import {traffic} from './traffic.js'
import {railway,railwayClear} from './tracks.js'
import {parcelAtlas} from './parcels.js'
import {gwonseon,gwonseonBlocked,gwonseonFootprint,gwonseonClear} from './gwonseon.js'
import {busService} from './bus.js'
import {hwaseo,hwaseoFootprint,placeTowers} from './hwaseo.js'
import {tapdongFootprint} from './tapdong.js'
import {cityHall,cityHallFootprint,cityHallClear,cityHallBlocked} from './cityhall.js'
import {referencePanel} from './photos.js'
import {sunlightPanel,schoolClock,twilight,moonlight} from './sunlight.js'
import {streetscape} from './crossings.js'
import {station,stationFootprint,stationClear,stationBlocked,stationLift} from './station.js'
import {motoring} from './motoring.js'
import {horizon} from './horizon.js'
import {football} from './football.js'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {streets} from './streets.js'
import {landscape,schoolPlantingBlocked} from './landscape.js'
import {city,elevation,terrain} from './city.js'
import {water,flattenLakes} from './water.js'
import {windowView,besideWindow} from './window-view.js'
import {frontageViews,school,campusLift,gate,stadium,palace,palaceFootprint,palacePassage,spots,local,landing,landmarkCollision,step,replaced,keepClear} from './places.js'
import {atlas} from './atlas.js'
import {presence} from './presence.js'
import {areas,walkSpeed} from './presence-protocol.js'

const $=s=>document.querySelector(s),canvas=$('#world'),clamp=T.MathUtils.clamp
$('#volley').onclick=()=>location.assign('/gym/'+location.search)
async function fetchAsset(file){
 const r=await fetch(file)
 if(!r.ok)throw new Error(file+' '+r.status)
 return r
}
async function start(){
 const context=canvas.getContext('webgl2',{antialias:innerWidth>720,powerPreference:'high-performance'})
 if(!context)throw new Error('WebGL 2 unavailable')
 const renderer=new T.WebGLRenderer({canvas,context})
 const debug=context.getExtension('WEBGL_debug_renderer_info')
 const software=!!(debug&&/swiftshader|llvmpipe/i.test(context.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
 const low=innerWidth<=720||software||navigator.deviceMemory<=4
 const prefix=low?'/compact/':'/'
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,1,.2,24000),p=cam.position
 cam.rotation.order='YXZ'
 let lens,photoAspect
 function viewAngle(vertical,aspect=640/427){
  photoAspect=aspect
  lens=vertical
  // Keep the photographic frame in view on narrower displays.
  const ratio=Math.max(1,aspect/cam.aspect)
  cam.fov=lens?Math.min(91,2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(lens/2))*ratio))):cam.aspect<1?75:58
  cam.updateProjectionMatrix()
 }
 function resize(){
  renderer.setPixelRatio(Math.min(software?.8:low?1.1:1.7,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
  cam.aspect=innerWidth/innerHeight
  viewAngle(lens,photoAspect)
 }
 resize();window.onresize=resize
 const loader=new GLTFLoader(),texture=new T.TextureLoader()
 const [buf,model,sky,lightMap]=await Promise.all([
  fetchAsset('/heights.bin').then(r=>r.arrayBuffer()),
  loader.loadAsync('/campus.glb'),
  texture.loadAsync(prefix+'sky.jpg'),
  texture.loadAsync('/campus-light.webp').catch(()=>null)
 ])
 const shade=schoolShade(lightMap)
 const height=elevation(flattenLakes(new Int16Array(buf)))
 const lakes=water(scene,height)
 sky.colorSpace=T.SRGBColorSpace;sky.mapping=T.EquirectangularReflectionMapping
 if(!low)scene.environment=sky
 scene.environmentIntensity=.58
 scene.fog=new T.FogExp2(0xafbec4,.00065)
 const winter={value:0}
 scene.userData.night={value:0}
 const layer=scene.userData.lesson=windowView(renderer,low)
 const setSky=horizon(scene)
 const sun=new T.DirectionalLight(),hemi=new T.HemisphereLight(0xd8eaff,0xffdeb2,.72)
 scene.add(sun,hemi,sun.target)
 sun.castShadow=true
 sun.shadow.mapSize.setScalar(low?1024:2048)
 Object.assign(sun.shadow.camera,{left:-125,right:125,top:125,bottom:-125,near:1,far:650})
 // Compensate for the larger footprint of each texel on the 250 m shadow map.
 sun.shadow.normalBias=.04;sun.shadow.bias=low?-.0005:-.00028
 const direction=new T.Vector3()
 let evening=false,dusk
 let moment
 const daySun=new T.Color(0xfff1dc),warmSun=new T.Color(0xff9a55)
 const dayHaze=new T.Color(0xaabed8),warmHaze=new T.Color(0xe7ada0)
 const twilightHaze=new T.Color(0x536996),nightHaze=new T.Color(0x283557)
 const coolSky=new T.Color(0xadcaff),daySky=hemi.color.clone()
 const groundLight=new T.Color(0xa79ab4),dayGround=hemi.groundColor.clone()
 const setDial=schoolClock(model.scene)
 function lighting(minute,position){
  setDial(minute)
  moment=[minute,position]
  winter.value=position.winter?1:0
  const {x,y,z,altitude}=position
  const phase=twilight(altitude)
  const {night,blue,dark,direct}=phase
  scene.userData.night.value=night
  const glow=1-T.MathUtils.smoothstep(altitude,3,24)
  evening=glow>.53
  sun.color.copy(daySun).lerp(warmSun,glow)
  sun.intensity=(3.03+.35*y)*(1-.22*glow)*direct
  direction.set(x,y,z).multiplyScalar(294)
  if(glow>0&&!dusk){
   dusk=texture.load(prefix+'dusk.jpg',()=>lighting(...moment))
   dusk.colorSpace=T.SRGBColorSpace;dusk.mapping=T.EquirectangularReflectionMapping
  }
  const sunset=dusk?.image?dusk:sky
  if(!low)scene.environment=evening?sunset:sky
  // Match each panorama's bright side to the local solar bearing.
  const angle=.64-Math.atan2(z,x)
  setSky(sky,sunset,angle,direction,glow,phase,moonlight(minute,position.winter))
  scene.environmentIntensity=(.58-.26*glow)*(1-.92*blue)
  scene.fog.color.copy(dayHaze).lerp(warmHaze,glow).lerp(twilightHaze,blue).lerp(nightHaze,dark)
  hemi.color.copy(daySky).lerp(coolSky,blue)
  hemi.groundColor.copy(dayGround).lerp(groundLight,blue)
  hemi.intensity=(.84-.22*glow+(low?.47:0))*(1-.52*blue-.19*dark)
 }
 sunlightPanel(lighting,slug=>jump(spots.findIndex(s=>s[1]===slug)))
 // Load the detailed venues as they approach the camera. Flight between
 // destinations reuses the same decoded scenes.
 const buildings=[],stations={}
 let towers
 const venues=[
  ...fortressVenues,
  {site:school,file:'tapdong'},
  {site:gwonseon,file:'gwonseon'},
  {site:station,file:'station'},
  {site:hwaseoStop,file:'hwaseo-stop'},
  {site:hwaseo,file:'hwaseo'},
  {site:starfield,file:'starfield',lights:starfieldLights},
  {site:cityHall,file:'cityhall'},
  {site:gate,file:'paldal'},
  {site:stadium,file:'stadium'},
  {site:palace,file:'palace'}
 ]
 const progress=$('#progress')
 let loadingCity=true,cityError=false
 function updateVenues(){
  let pending=false,failed=cityError
  for(const venue of venues){
   const d=Math.hypot(p.x-venue.site.x,p.z-venue.site.z)
   if(d>1600+alt)continue
   if(!venue.state){
    venue.state='loading'
    loader.loadAsync('/'+venue.file+'.glb').then(model=>{
     place(model,venue.site)
     if(venue.site===hwaseoStop||venue.site===station)stations[venue.file]=model.scene
     if(venue.lights)venue.lights(model.scene,scene.userData.night)
     else if(venue.file==='station')stationLights(model.scene,scene.userData.night)
     else if(venue.file==='stadium')stadiumLights(model.scene,scene.userData.night)
     else monumentLights(model.scene,venue.file,scene.userData.night)
     venue.state='loaded'
    }).catch(e=>{
     venue.state='error'
     if(venue.site===station)stations.unavailable=true
     console.error(e)
    })
   }
   pending ||= venue.state==='loading'
   failed ||= venue.state==='error'
  }
  const status=room.pending?'본관 실내 불러오는 중…':failed?'일부 도시 자료를 불러오지 못했습니다. 새로고침해 주세요.':pending?'건축물 불러오는 중…':loadingCity?'도시 불러오는 중…':''
  if(progress.textContent!==status)progress.textContent=status
  if(progress.hidden===!!status)progress.hidden=!status
 }
 const campusScene=model.scene,schoolMaterials=new WeakSet()
 function place(model,origin){
  const group=model.scene
  group.position.set(origin.x,height(origin.x,origin.z),origin.z)
  group.rotation.y=origin.angle
  if(origin===hwaseo){placeTowers(group,height);towers=group}
  group.traverse(o=>{
   if(!o.isMesh)return
   o.castShadow=o.receiveShadow=true
   if(o.material.map)o.material.map.anisotropy=low?2:8
   if((origin===station&&o.material.name==='psd')||(origin===hwaseoStop&&o.material.transparent)){
    o.material.depthWrite=false;o.material.forceSinglePass=true;o.castShadow=false
   }
   if(origin===school&&!schoolMaterials.has(o.material)){
    schoolMaterials.add(o.material)
    schoolWindows(scene,o.material,low)
    if(o.material.name==='Grass')roads.turf(o.material)
    if(group===campusScene){shade(o.material);courtSurface(o.material,low)}
    if(['Interlock','Tactile','Livery','Cabinet','Rack','GateSteel','PierGrey','PierPale','Ivory','Brick','GateBrick','Stainless','Pavers'].includes(o.material.name))
     lamps.apply(o.material)
   }
   if(o.material.name==='Glass'&&!low){o.material.metalness=.56;o.material.envMapIntensity=1.6}
  })
  scene.add(group);buildings.push(group)
 }
 const parcels=parcelAtlas()
 const roads=streets(parcels)
 const viaduct=streetside(scene,height,low)
 const lamps=lamplight(scene,height,viaduct)
 place(model,school)
 const updateTurf=sportsTurf(scene,school,height,low,winter)
 buildings.push(viaduct,corner(scene,height,low),rear(scene,height,low),golf(scene,height,low))
 const updateParking=parking(model.scene,low)
 const updateRail=railway(scene,height,low)
 buildings.push(...railBridges(scene,height,low))
 const updateWire=catenary(scene,railwaySample(height),low)
 const signals=streetscape(scene,height,low)
 terrain(scene,height,s=>{roads.shader(s);lamps.shader(s)},prefix)
 Promise.all([fetchAsset('/outskirts.bin').then(r=>r.arrayBuffer()),texture.loadAsync('/outskirts.webp')])
  .then(([data,atlas])=>ridges(scene,height,new Int16Array(data),atlas))
  .catch(e=>console.warn('Regional terrain unavailable',e))
 const fields=farmland(scene,height,low)
 const updatePosts=commandPosts(scene,height,low)
 const walls=ramparts(scene,height,low),falls=hwahongWater(scene,height,low)
 let feet=0
 const blocked=(x,z,level=0)=>fortressBlocked(x,z,level)||streetsideBlocked(x,z)||landmarkCollision(x,z)||schoolPlantingBlocked(x,z)||cornerBlocked(x,z)||rearBlocked(x,z)||golfBlocked(x,z)||fields.blocks(x,z)||starfieldBlocked(x,z)||hwaseoStopBlocked(x,z)||stationBlocked(x,z)||cityHallBlocked(x,z)||gwonseonBlocked(x,z)||lakes.contains(x,z)||(roads.blocked(x,z)&&!palacePassage(x,z))
 const footBlocked=(x,z)=>streetsideWalkBlocked(x,z)||blocked(x,z,feet)
 const cars=traffic(scene,height,low,(x,z)=>blocked(x,z)||railwayClear(x,z))
 let stream=()=>{},trees=()=>{}
 async function cityAssets(){
  const [usage,storeys,raw,infill]=await Promise.all([
   fetchAsset('/usage.bin').then(r=>r.arrayBuffer()),
   fetchAsset('/storeys.bin').then(r=>r.arrayBuffer()),
   fetchAsset('/suwon.json').then(r=>r.json()),
   fetchAsset('/infill.json').then(r=>r.json())
  ])

  const labels=new Uint8Array(usage),attributes=new Uint8Array(storeys)
  if(labels.length!==raw.length||attributes.length!==raw.length)throw new Error('OSM building indices are out of sync')
  const types=new Map(),levels=new Map()
  raw.forEach((path,i)=>{
   if(!(path[0]>0))return
   types.set(path,labels[i])
   // Bit 7 indicates a metric height tag. Low bits hold whole storeys.
   const count=attributes[i]&127
   if(count)levels.set(path,count)
  })
  const data=raw.filter(item=>!fortressFootprint(item)&&!replaced(item)&&!stationFootprint(item)&&!starfieldFootprint(item)&&!hwaseoStopFootprint(item)&&!cityHallFootprint(item)&&!gwonseonFootprint(item))
  // Overture provides these separate footprints without a use or floor count.
  // Assign low-rise cladding and keep the OSM-only driving graph unchanged.
  for(const path of infill){
   if(fortressFootprint(path)||starfieldClear(path[1],path[2]))continue
   types.set(path,(path[1]+path[2])%2===0?1:6)
   data.push(path)
  }
  roads.index(data)
  fetchAsset('/parcels.json').then(r=>r.json()).then(rows=>parcels.index(rows,data))
   .catch(()=>console.warn('Using satellite surface classes without parcel outlines.'))
  auto.index(raw)
  bus.index(raw)
  Promise.all(['/driveways.json','/lanes.json'].map(file=>fetchAsset(file).then(r=>r.json())))
    .then(([meta,lanes])=>cars.index(raw,meta,lanes))
    .catch(e=>console.warn('Ambient traffic unavailable',e))
  const skyline=city(scene,height,data.filter(p=>!palaceFootprint(p)&&!tapdongFootprint(p)&&!hwaseoFootprint(p)),types,levels,true)
  const distant=city(scene,height,data.filter(hwaseoFootprint),types,levels,true)
  stream=(pos,range)=>{
   skyline(pos,range)
   // Unload the batched proxies only once the local model is visible.
   distant(pos,range,!towers?.visible)
  }
  trees=landscape(scene,height,data,(x,z)=>fortressClear(x,z)||streetsideClear(x,z)||keepClear(x,z)||cornerBlocked(x,z)||rearClear(x,z)||golfClear(x,z)||starfieldClear(x,z)||hwaseoStopClear(x,z)||stationClear(x,z)||cityHallClear(x,z)||gwonseonClear(x,z)||railwayClear(x,z)||lakes.contains(x,z)||roads.blocked(x,z),winter)

  if(!reading.active&&!room.active&&!hoops.active&&!train.active&&!game.active&&!bus.active&&walking&&footBlocked(p.x,p.z))land()
  loadingCity=false
 }
 const select=$('#travel')
 select.add(new Option('장소 이동',-1))
 const classroomIds=[...indoorViews,...hallViews].map(([,slug])=>spots.findIndex(s=>s[1]===slug))
 const mallIds=starfieldViews.map(v=>spots.indexOf(v)),readingIds=libraryViews.map(v=>spots.indexOf(v))
 const groups=[['한봄고등학교',[0,...classroomIds,...frontageViews.map(v=>spots.indexOf(v)),20,9,43,47,41,44,45,19,10,67,68,spots.findIndex(s=>s[1]==='apron'),42,11,22,51,52,53,32,33,12,50,49,54,57,55,58,56,59,25,36,23,24,40,35]],['스타필드 수원',[...mallIds,...readingIds]],['수원시',[48,8,3,63,66,64,65,2,62,16,61,1,17,18,31,4,21,28,29,30,26,27,6,13]],['수원화성',fortressViews.map(v=>spots.indexOf(v))],['호수와 산, 공원',[7,15,14,60,5,34,46,37,38,39]]]
 for(const [title,ids] of groups){
  const group=document.createElement('optgroup');group.label=title
  for(const i of ids)group.append(new Option(spots[i][0],i))
  if(title==='한봄고등학교')group.prepend(new Option('소원 담장 · 리본과 자물쇠',-5),new Option('본관에서 교실까지 자동 걷기',-3),new Option('창가를 따라 자동 조망',-4))
  if(title==='수원화성')group.prepend(new Option('성곽 자동 조망',-2))
  select.append(group)
 }
 const tour=wallTour(height,()=>tour.stop())
 function flyWalls(){
  mode(false)
  tour.start()
  $('#place').textContent='수원화성'
  select.value=-1
 }
 let walking=false,yaw=0,pitch=0,alt=0
 const keys=new Set(),joy=new T.Vector2()
 const glide=windowTour($('#window-play'),$('#window-seek'),state=>{
  p.x=state.x;p.z=state.z;alt=state.alt;yaw=state.yaw;pitch=state.pitch
  viewAngle(state.fov,1.5)
 })
 function showWindows(){
  jump(spots.findIndex(s=>s[1]==='study-window'))
  history.replaceState(null,'','#window-tour')
  glide.start()
 }
 const room=classroom({loader,campus:campusScene,renderer,low,layer,
  swapWindow:outside=>jump(spots.findIndex(s=>s[1]===(outside?'class-window':'study-window'))),
  exitLobby:x=>{
   mode(true)
   const c=Math.cos(school.angle),s=Math.sin(school.angle)
   p.x=school.x+x*c+1.84*s;p.z=school.z-x*s+1.84*c
   $('#place').textContent='본관 현관'
   history.replaceState(null,'','#clock')
  },
  turn:(a,t)=>{yaw=a;pitch=t;if(lens)viewAngle()},toSchool:()=>jump(spots.findIndex(s=>s[1]==='clock'))})
 const reading=library({loader,renderer,low,base:height(starfield.x,starfield.z),
  turn:(a,t)=>{yaw=a;pitch=t;if(lens)viewAngle()},
  jump:slug=>jump(spots.findIndex(s=>s[1]===slug)),exit:()=>jump(mallIds[1])})
 const lobby=classroomIds[indoorViews.length]
 function visit(){jump(lobby);room.start()}
 const nearMall=()=>Math.hypot(p.x-starfield.x,p.z-starfield.z)<257
 $('#class-go').onclick=()=>jump(nearMall()?readingIds[0]:nearEntry()?lobby:classroomIds[0])
 function nearEntry(){
  if(!walking)return false
  const [x,z]=local(p.x,p.z)
  return Math.abs(x)<5&&z>0&&z<10
 }
 const game=football(scene,height)
 const hoops=courtGame(campusScene,low)
 const auto=motoring(scene,loader,height,(x,z)=>blocked(x,z)||stationLift(x,z)>0||hwaseoStopLift(x,z)>0||railwayClear(x,z),file=>fetchAsset(file).then(r=>r.json()))
 const bus=busService(scene,loader,height,blocked,([x,z],angle,name)=>{
  mode(true)
  p.set(x,height(x,z)+1.73,z)
  yaw=angle;pitch=.02
  $('#place').textContent=name
 },file=>fetchAsset(file).then(r=>r.json()))
 const train=railService(scene,loader,height,stations,viewAngle,end=>jump(end?65:63))
 let field='campus',lastScore=0
 function showMatch(playing){
  document.body.classList.toggle('playing',playing)
  $('#scoreboard').hidden=$('#actions').hidden=!playing
  $('#play').classList.toggle('on',playing)
  $('#play').setAttribute('aria-pressed',String(playing))
  $('#walk').classList.toggle('on',!playing&&walking)
  $('#walk').setAttribute('aria-pressed',String(!playing&&walking))
  if(!playing)game.end()
 }
 function resetPlayer([x,z,angle,tilt]){
  p.set(x,height(x,z)+1.73,z)
  yaw=angle;pitch=tilt;alt=1.73
 }
 function play(site){
  field=site
  const campus=site==='campus'
  mode(true)
  resetPlayer(game.start(field))
  showMatch(true)
  $('#match').textContent=$('#place').textContent=campus?'한봄고 운동장':'수원월드컵경기장'
  $('#goals').textContent='0 골';lastScore=0
  $('#kick').disabled=false
  $('#swap').textContent=campus?'빅버드로':'한봄고로'
  history.replaceState(null,'','#football-'+site)
 }
 $('#play').onclick=()=>{
  if(!game.active)play(Math.hypot(p.x-stadium.x,p.z-stadium.z)<400?'stadium':'campus')
 }
 $('#kick').onclick=()=>game.kick(yaw,pitch)
 $('#reset').onclick=()=>resetPlayer(game.reset())
 $('#swap').onclick=()=>play(field==='campus'?'stadium':'campus')
 function practice(i=0){
  mode(true)
  viewAngle(66,.85)
  hoops.start(i)
  $('#place').textContent='한봄고 농구장'
  $('#walk').classList.remove('on')
  $('#walk').setAttribute('aria-pressed','false')
  hoops.update(0,cam)
 }
 $('#basketball').onclick=()=>{if(!hoops.active)practice()}
 function mode(w){
  reading.leave()
  glide.stop()
  room.leave()
  feet=0
  tour.stop()
  hoops.leave()
  if(train.active){
   const [name,,[x,z,,angle]]=spots[train.nearHwaseo?65:63]
   if(w){p.x=x;p.z=z;yaw=angle}
   $('#place').textContent=w?name:'경부선'
  }
  train.leave()
  if(bus.active){
   const vehicle=bus.vehicle
   if(w){
    const dest=landing(vehicle.x+3*Math.cos(vehicle.yaw),vehicle.z-3*Math.sin(vehicle.yaw),footBlocked)
    if(dest)[p.x,p.z]=dest
   }
   yaw=vehicle.yaw
  }
  bus.leave()
  if(lens)viewAngle()
  if(auto.active){
   p.x=auto.car.x;p.z=auto.car.z
   yaw=auto.car.yaw
   $('#place').textContent=$('#roadname').textContent
  }
  auto.leave()
  if(game.active){
   showMatch(false)
   if(location.hash.startsWith('#football-'))history.replaceState(null,'',field==='campus'?'#hanbom':'#pitch')
  }
  walking=w;$('#walk').classList.toggle('on',w);$('#fly').classList.toggle('on',!w)
  $('#walk').setAttribute('aria-pressed',String(w));$('#fly').setAttribute('aria-pressed',String(!w))
  pitch=w?0:-.38;alt=w?1.73:40
 }
 function land(){
  const dest=landing(p.x,p.z,footBlocked)
  if(!dest){mode(false);return}
  ;[p.x,p.z]=dest
  mode(true)
 }
 function jump(i){
  const [name,slug,[x,z,h,angle,tilt]]=spots[i]
  const indoor=classroomIds.includes(i)
  const books=readingIds.includes(i)
  mode(books||indoor||h<2||slug==='suwon-platform'||slug==='hwaseo-platform'||slug==='hwahong-bridge')
  if(spots[i][4])viewAngle(spots[i][4],spots[i][5])
  p.set(x,height(x,z)+h,z)
  if(books)reading.enter(slug)
  else if(besideWindow(slug))room.observe()
  else if(indoor)room.enter(slug)
  else if(walking&&footBlocked(p.x,p.z))land()
  yaw=angle;alt=walking&&h>=2?1.73:h;pitch=tilt
  $('#place').textContent=name;select.value=-1
  history.replaceState(null,'','#'+slug)
 }
 function drive(tour=false){
  if(auto.active||auto.pending)return
  mode(false)
  auto.start(p.x,p.z,yaw,tour)
 }
 $('#drive').onclick=()=>drive()
 function board(ref){
  mode(false)
  bus.start(ref)
 }
 $('#bus').onclick=()=>{if(!bus.active&&!bus.pending)board()}
 function ride(view=0){
  mode(false)
  train.start(view)
 }
 $('#train').onclick=()=>{if(!train.active&&!train.pending)ride()}
 const wishes=fence({campus:campusScene,canvas,camera:cam,arrive:a=>{
  mode(true)
  const focus=campusScene.localToWorld(new T.Vector3(a.x,a.y-.21,a.z))
  p.set(a.x+1.94*Math.sin(a.angle),1.73,a.z+1.94*Math.cos(a.angle))
  campusScene.localToWorld(p)
  const safe=landing(p.x,p.z,footBlocked)
  if(safe)[p.x,p.z]=safe
  yaw=Math.atan2(p.x-focus.x,p.z-focus.z)
  pitch=Math.atan2(focus.y-p.y,Math.hypot(p.x-focus.x,p.z-focus.z))
  $('#place').textContent='한봄고 소원 담장'
  select.value=-1
  history.replaceState(null,'','#ribbons')
 }})
 const initial=()=>{
  if(location.hash==='#ribbons'){wishes.travel();return}
  if(location.hash==='#window-tour'){showWindows();return}
  if(location.hash==='#school-walk'){visit();return}
  if(location.hash==='#wall-tour'){flyWalls();return}
  const shot=basketballLink(location.hash)
  if(shot>=0){practice(shot);return}
  const view=trainView(location.hash)
  if(view>=0){
   jump(63);ride(view)
   return
  }
  if(/^#bus(-[0-9]{5})?$/.test(location.hash)){
   const ref=location.hash.slice(5)
   jump(0)
   board(ref)
   return
  }
  if(location.hash==='#drive'||location.hash==='#drive-tour'){
   const tour=location.hash==='#drive-tour'
   jump(0)
   drive(tour)
   return
  }
  if(location.hash==='#football-campus')play('campus')
  else if(location.hash==='#football-stadium')play('stadium')
  else jump(Math.max(0,spots.findIndex(s=>s[1]===location.hash.slice(1))))
 }
 const visitors=presence(([x,z,angle])=>{
  jump(0)
  p.set(x,0,z);yaw=angle
  land()
  $('#place').textContent='한봄고 운동장'
 })
 initial();window.onhashchange=initial
 select.onchange=()=>{if(select.value==='-5')wishes.travel();else if(select.value==='-4')showWindows();else if(select.value==='-3')visit();else if(select.value==='-2')flyWalls();else if(select.value>=0)jump(+select.value);select.blur()}
 $('#fly').onclick=()=>reading.active?jump(mallIds[0]):room.active?jump(0):mode(false)
 $('#walk').onclick=()=>{
  if(room.active){room.manual();return}
  if(hoops.active||train.active||bus.active||game.active||auto.active){mode(true);return}
  if(walking)return
  if(Math.hypot(p.x+55,p.z-68)<150){[p.x,p.z,yaw]=visitors.spot}
  land()
 }
 referencePanel(spots,jump)
 $('#help').onclick=()=>$('#guide').showModal()
 const compass=atlas(jump,(x,z)=>{
  mode(false);p.x=x;p.z=z;alt=260;pitch=-1.25;yaw=0
  $('#place').textContent='수원시'
  history.replaceState(null,'',location.pathname+location.search)
 })
 window.onkeydown=e=>{
  if(e.target.matches('select,input,[data-mesh-account],[data-mesh-open]')||$('dialog[open]'))return
  if(room.exterior&&e.code==='Space'){
   e.preventDefault()
   if(!e.repeat)glide.toggle()
   return
  }
  if(tour.active&&e.code==='Space'){
   e.preventDefault()
   if(!e.repeat)tour.toggle()
   return
  }
  if(reading.key(e)||room.key(e)||hoops.key(e))return
  if(train.active&&['Space','KeyC'].includes(e.code)){
   e.preventDefault()
   if(!e.repeat)(e.code==='Space'?train.togglePause():train.switchView())
   return
  }
  if(bus.active&&['Space','KeyC'].includes(e.code)){
   e.preventDefault()
   if(!e.repeat)(e.code==='Space'?bus.togglePause():bus.toggleView())
   return
  }
  if(auto.active&&['Space','KeyR','KeyT'].includes(e.code)){
   e.preventDefault()
   if(e.code==='Space')keys.add(e.code)
   if(!e.repeat&&e.code==='KeyR')auto.reset()
   if(!e.repeat&&e.code==='KeyT')auto.toggleTour()
   return
  }
  if(game.active&&['Space','KeyR'].includes(e.code)){
   e.preventDefault()
   if(!e.repeat){
    if(e.code==='Space')game.kick(yaw,pitch)
    else resetPlayer(game.reset())
   }
   return
  }
  keys.add(e.code)
  if(e.code==='KeyN'&&!e.repeat&&!e.ctrlKey&&!e.metaKey)wishes.visit()
  if(e.code==='KeyH')jump(0)
  if(e.code==='KeyM')$('#map').click()
  if(e.code==='KeyP')$('#shot').click()
 }
 window.onkeyup=e=>keys.delete(e.code)
 window.onblur=()=>keys.clear()
 const pointers=new Map(),distance=()=>{
  const [a,b]=pointers.values()
  return Math.hypot(a.x-b.x,a.y-b.y)
 }
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
 }
 canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
 canvas.onpointermove=e=>{
  const old=pointers.get(e.pointerId)
  if(!old)return
  const d=pointers.size===2?distance():0
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  glide.stop()
  if(pointers.size===2){
   if(bus.active&&d>0)bus.zoom(d/Math.max(1,distance()))
   else if(auto.active&&d>0)auto.zoom(d/Math.max(1,distance()))
   else if(!walking&&d>0)alt=clamp(alt*d/Math.max(1,distance()),2,9500)
  }else{
   if(tour.active){tour.drag(e.clientX-old.x,e.clientY-old.y);return}
   if(hoops.active){hoops.drag(e.clientX-old.x,e.clientY-old.y);return}
   if(train.active){train.rotate(e.clientX-old.x,e.clientY-old.y);return}
   if(bus.active){bus.rotate(e.clientX-old.x,e.clientY-old.y);return}
   if(auto.active){auto.rotate(e.clientX-old.x,e.clientY-old.y);return}
   if(room.active)room.manual()
   yaw-=(e.clientX-old.x)*.004
   pitch=clamp(pitch-(e.clientY-old.y)*.004,-1.56,1.48)
  }
 }
 const stick=$('#stick')
 stick.onpointerdown=e=>stick.setPointerCapture(e.pointerId)
 stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId))return
  const r=stick.getBoundingClientRect()
  joy.set(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2).divideScalar(34).clampLength(0,1)
  stick.firstElementChild.style.transform='translate('+joy.x*34+'px,'+joy.y*34+'px)'
 }
 stick.onlostpointercapture=()=>{joy.set(0,0);stick.firstElementChild.style.transform=''}
 const walkBlocked=(x,z)=>footBlocked(x,z)||bus.blocks(x,z)||cars.blocks(x,z)
 function move(side,fwd){
  if(!side&&!fwd)return
  glide.stop()
  if(reading.active){reading.move(side*.65,fwd*.65,yaw);return}
  if(room.active){room.move(side*.54,fwd*.54,yaw);return}
  const x=clamp(p.x+side*Math.cos(yaw)-fwd*Math.sin(yaw),-5110,15350)
  const z=clamp(p.z-side*Math.sin(yaw)-fwd*Math.cos(yaw),-10230,10230)
  if(walking){[p.x,p.z]=step(p.x,p.z,x-p.x,z-p.z,walkBlocked)}
  else{p.x=x;p.z=z}
 }
 canvas.onwheel=e=>{
  if(train.active)return
  if(bus.active){bus.zoom(1+Math.sign(e.deltaY)*.11);return}
  if(auto.active){auto.zoom(1+Math.sign(e.deltaY)*.11);return}
  if(walking)return
  const amount=-Math.sign(e.deltaY)*Math.max(3,alt*.14)
  move(0,amount*Math.cos(pitch));alt+=amount*Math.sin(pitch)
 }
 const clock=new T.Clock(),key=(a,b)=>Number(keys.has(a)||keys.has(b))
 $('#shot').onclick=()=>{
  if(reading.active)reading.render(cam,moment,sun)
  else renderer.render(scene,cam)
  if(room.active)room.render(cam)
  const photo=document.createElement('canvas')
  photo.width=canvas.width;photo.height=canvas.height
  const ctx=photo.getContext('2d')
  ctx.drawImage(canvas,0,0)
  // Only the standalone atrium has no map or city data in the image.
  if(!reading.active){
   ctx.fillStyle='#0009';ctx.fillRect(0,photo.height-28,photo.width,28)
   ctx.fillStyle='white';ctx.font='11px sans-serif'
   ctx.fillText('© OpenStreetMap contributors · Overture · Q. Shi et al. · Copernicus Sentinel (2026) · ESA WorldCover (2021) · twin.thehanbom.rhee.life',10,photo.height-10,photo.width-20)
  }
  const link=document.createElement('a')
  link.download='수원-'+$('#place').textContent+'.jpg'
  link.href=photo.toDataURL('image/jpeg',.94);link.click()
 }
 let elapsed=0
 function render(){
  const dt=Math.min(.1,clock.getDelta())
  const speed=dt*(walking?walkSpeed:Math.max(16,alt*.68))*(keys.has('ShiftLeft')?2.65:1)
  const paused=!!$('dialog[open]')
  if(paused)keys.clear()
  const stepTime=paused?0:dt*(train.active?train.pace:bus.pace)
  elapsed+=stepTime
  if(tour.active){
   const state=tour.update(paused||!progress.hidden?0:dt)
   p.x=state.x;p.z=state.z;alt=state.alt;yaw=state.yaw;pitch=state.pitch
  }else if(hoops.active){
   const state=hoops.update(paused?0:dt,cam)
   alt=state.alt;yaw=state.yaw
  }else if(train.active){
   const power=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
   const state=train.update(paused?0:dt,power,cam)
   alt=state.alt;yaw=state.yaw
  }else if(bus.active){
   const state=bus.update(stepTime,elapsed,cam,evening)
   if(state){alt=state.alt;yaw=state.yaw}
  }else if(auto.active){
   const side=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+joy.x
   const fwd=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-joy.y
   const state=auto.drive(paused?0:dt,paused?0:fwd,paused?0:side,keys.has('Space'),cam,evening)
   alt=state.alt;yaw=state.yaw
  }else if(!paused&&!train.pending&&!auto.pending&&!bus.pending){
   const side=key('KeyD','ArrowRight')-key('KeyA','ArrowLeft')+joy.x
   const fwd=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-joy.y
   const length=Math.max(1,Math.hypot(side,fwd))
   if(keys.has('KeyE')||keys.has('KeyQ'))glide.stop()
   move(side*speed/length,fwd*speed/length)
   glide.update(!progress.hidden||room.pending?0:dt)
   if(!walking)alt=clamp(alt+(key('KeyE')-key('KeyQ'))*speed,2,9500)
  }
  // The enclosed library fills the viewport. Do not redraw the entire city behind it.
  if(reading.active){
   alt=reading.update(p)
   cam.rotation.set(pitch,yaw,0,'YXZ')
   wishes.update(false,elapsed)
   $('#class-go').hidden=true
   progress.hidden=!reading.pending
   if(reading.pending)progress.textContent='별마당도서관 불러오는 중…'
   compass(p,alt,yaw)
   reading.render(cam,moment,sun,visitors)
   requestAnimationFrame(render)
   return
  }
  if(room.active){
   room.update(paused?0:dt,p,moment,sun)
   alt=p.y-campusScene.position.y
   cam.rotation.set(pitch,yaw,0,'YXZ')
  }else if(!hoops.active&&!train.active&&!bus.active&&!auto.active){
   const [lateral,forward]=local(p.x,p.z)
   const stair=walking?campusLift(lateral,forward):0
   feet=walking?fortressLift(p.x,p.z,feet,height):0
   p.y=height(p.x,p.z)+alt+stair+feet+(walking?lakes.deckHeight(p.x,p.z)+stationLift(p.x,p.z)+hwaseoStopLift(p.x,p.z)+starfieldLift(p.x,p.z):0)
   cam.rotation.set(pitch,yaw,0,'YXZ')
  }
  if(!room.active)visitors.frame(scene,cam,areas.city,walking&&!hoops.active)
  // Preserve depth precision on the high overview without clipping at ground level.
  const near=(hoops.active||train.active&&alt<4)?.058:alt>500?10:alt>80?1:.16
  if(cam.near!==near){cam.near=near;cam.updateProjectionMatrix()}
  scene.fog.density=.00045/(1+alt/470)
  const tx=Math.round(p.x/4)*4,tz=Math.round(p.z/4)*4
  sun.target.position.set(tx,height(tx,tz),tz)
  sun.position.copy(sun.target.position).add(direction)
  if(alt<300)roads.update(p)
  if(alt<720)parcels.update(p,moment[1])
  if(!bus.active)bus.street(stepTime,elapsed,p,evening,walking,auto.active||auto.pending||train.active)
  cars.update(p,stepTime,elapsed,evening,walking,bus.vehicle,auto.active||auto.pending||bus.active||bus.pending||train.active)
  lamps.update(p)
  signals(p,elapsed)
  updateTurf(p,elapsed)
  updateParking(p)
  updateRail(p)
  updateWire(p.x,p.z,alt)
  updateVenues()
  $('#class-go').hidden=room.active||room.exterior||game.active||hoops.active||tour.active||auto.active||train.active||bus.active||
   !nearMall()&&p.distanceTo(campusScene.position)>112
  wishes.update(!$('#class-go').hidden&&!nearMall(),elapsed)
  if(!$('#class-go').hidden){
   const label=nearMall()?'도서관 입장':nearEntry()?'본관 입장':'교실로'
   if($('#class-go').textContent!==label)$('#class-go').textContent=label
  }
  updatePosts(p);walls(p);falls(p,clock.elapsedTime,scene.userData.night)
  for(const group of buildings)group.visible=group.position.distanceTo(p)<1500+alt
  fields(p);trees(p);stream(p,Math.min(low?2400:3900,(low?980:1650)+alt));lakes.update(p,clock.elapsedTime,evening)
  if(game.active&&!$('dialog[open]')){
   game.update(dt,p)
   $('#kick').disabled=!game.near
   if(lastScore!==game.score){
    lastScore=game.score
    $('#goals').textContent=lastScore+' 골'
    $('#goals').animate([{transform:'scale(1.5)',color:'#fff'},{transform:'scale(1)'}],{duration:480})
   }
  }
  compass(bus.active?bus.vehicle:auto.active?auto.car:p,alt,auto.active?auto.car.yaw:yaw)
  room.viewFromYard(dt,cam,moment,sun)
  renderer.render(scene,cam)
  if(room.active)room.render(cam,visitors)
  requestAnimationFrame(render)
 }
 render();$('#loading').remove()
 cityAssets().catch(err=>{
  console.error(err)
  cityError=true;auto.index(null);bus.index(null)
 })
}
mountPanel('school')
start().catch(e=>{console.error(e);$('#loading').textContent='로딩 실패 · WebGL 2 및 네트워크를 확인하세요'})
