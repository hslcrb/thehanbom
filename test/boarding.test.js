import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DoubleSide,Raycaster,Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {platformDoors,commuter} from '../commuter.js'
import {runLength,railPoint,railWorld,railOffset} from '../line-one.js'
import {station,stationLift,stationBlocked,suwonPlatformView} from '../station.js'
import {hwaseoStop,hwaseoStopBlocked,hwaseoStopClear,hwaseoStopFootprint,
 hwaseoStopLift,hwaseoStopPlatformView} from '../hwaseo-stop.js'

// Keep all geometry, including panes and trim, but skip DOM image decoding.
async function model(file,site){
 const b=readFileSync(new URL('../public/'+file+'.glb',import.meta.url))
 const loader=new GLTFLoader().register(()=>({name:'Node textures',loadTexture:async()=>new Texture()}))
 const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
 scene.traverse(o=>{if(o.isMesh)o.material.side=DoubleSide})
 if(site)scene.position.set(site.x,0,site.z)
 return scene
}

const [suwon,hwaseo,emu]=await Promise.all([
 model('station',station),model('hwaseo-stop',hwaseoStop),model('commuter')
])
const stops={station:suwon,'hwaseo-stop':hwaseo}
const train=commuter(emu,()=>0)
function pose(distance,opening){
 train.update(distance,opening,0)
 platformDoors(stops,opening)
 for(const root of [train.root,suwon,hwaseo])root.updateMatrixWorld(true)
}

for(const [name,distance,side,platform] of [['Suwon',0,1,suwon],['Hwaseo',runLength,-1,hwaseo]]){
 test(name+' opens all 40 matching doorway pairs and keeps the opposite side closed',()=>{
  const ray=new Raycaster()
  const errors=[]
  for(const opening of [0,side]){
   pose(distance,opening)
   for(const [i,{pivot}] of train.cars.entries()){
    const out=new Vector3(side,0,0).transformDirection(pivot.matrixWorld)
    for(const center of [-6.75,-2.25,2.25,6.75])for(const dx of [-.54,.54]){
     // Trace from just inside the coach to the platform, 2.44 m above the rail.
     const origin=pivot.localToWorld(new Vector3(side*1.1,2.44,center+dx))
     ray.set(origin,out)
     ray.far=1.16
     for(const [part,obj] of [['coach',pivot],['platform',platform]]){
      const hit=ray.intersectObject(obj,true)[0]
      if(Boolean(hit)!==(opening===0))errors.push([i,center,dx,opening,part,hit?.object.material.name])
     }
     ray.set(pivot.localToWorld(new Vector3(-side*1.1,2.44,center+dx)),out.clone().negate())
     if(!ray.intersectObject(pivot,true).length)errors.push([i,center,dx,opening,'opposite'])
    }
   }
  }
  assert.equal(errors.length,0,JSON.stringify(errors.slice(0,8)))
 })
}

test('Hwaseo platform camera stands in the clear, off the tracks and behind the doors',()=>{
 const [x,z,y,yaw,pitch]=hwaseoStopPlatformView
 assert.equal(hwaseoStopBlocked(x,z),false)
 assert.equal(hwaseoStopClear(x,z),true)
 assert.equal(hwaseoStopLift(x,z),1.41)
 assert.ok(Math.abs(y-1.73-1.41)<1e-6)
 assert.ok(hwaseoStopBlocked(hwaseoStop.x,hwaseoStop.z))
 assert.equal(hwaseoStopLift(hwaseoStop.x,hwaseoStop.z),0)
 assert.ok(hwaseoStopFootprint([6,1658,-2776]))
 assert.equal(hwaseoStopFootprint([-2,1658,-2776]),false)
 pose(runLength,0)
 const ray=new Raycaster(new Vector3(x,y,z),new Vector3(-Math.sin(yaw),Math.tan(pitch),-Math.cos(yaw)).normalize())
 assert.equal(ray.intersectObject(hwaseo,true)[0].object.material.name,'glass')
 // The narrowest route behind the northbound PSDs reaches even the front car.
 for(const {pivot} of train.cars)for(const offset of [-6.75,-2.25,2.25,6.75]){
  const aisle=pivot.localToWorld(new Vector3(-2.94,0,offset))
  const threshold=pivot.localToWorld(new Vector3(-1.88,0,offset))
  assert.equal(hwaseoStopLift(aisle.x,aisle.z),1.41)
  assert.equal(hwaseoStopBlocked(aisle.x,aisle.z),false)
  assert.equal(hwaseoStopBlocked(threshold.x,threshold.z),true)
 }
})

test('only the served platform and the matching train leaves move, then return to rest',()=>{
 for(const [distance,side,served] of [[0,1,['SuwonSouth','SuwonNorth']],[runLength,-1,['HwaseoPSDN','HwaseoPSDS']]]){
  pose(distance,0)
  const parked=new Map()
  for(const root of [suwon,hwaseo,train.root])root.traverse(o=>parked.set(o,o.matrix.clone()))
  const moving=new Set()
  for(const name of served)moving.add((side===1?suwon:hwaseo).getObjectByName(name))
  for(const {doors} of train.cars)for(const {part,dx} of doors)if(dx===side)moving.add(part)
  assert.equal(moving.size,22)
  for(const amount of [.5,1,0]){
   pose(distance,amount*side)
   for(const [node,matrix] of parked){
    if(!moving.has(node)||!amount){
     assert.ok(node.matrix.equals(matrix),node.name+' moved away from its parked transform')
    }else{
     const travel=node.position.distanceTo(new Vector3().setFromMatrixPosition(matrix))
     const expected=served.includes(node.name)&&side===1 ? .69 : .65
     assert.ok(Math.abs(travel/amount-expected)<.001,node.name+' unexpected slide '+travel)
    }
   }
  }
 }
})

test('the collector clears the Suwon slab and the Hwaseo footway over the railway',()=>{
 const ray=new Raycaster()
 for(const [site,a,b] of [[suwon,-34,216],[hwaseo,2120,2370]]){
  for(let d=a;d<b;d+=2){
   const p=railPoint(d,()=>0)
   for(const u of [-.75,0,.75]){
    const q=railWorld(d,railOffset(d)+u)
    ray.set(new Vector3(q.x,p.y+3.75,q.z),new Vector3(0,1,0))
    ray.far=1.56
    // Only test surfaces spanning this location.
    const hit=ray.intersectObject(site,true)[0]
    assert.ok(!hit,'d = '+d+', material '+hit?.object.material.name)
   }
  }
 }
})

test('Suwon walking route follows the north end without stepping onto rails or into the hall',()=>{
 const [x,z,h]=suwonPlatformView
 assert.equal(stationLift(x,z),1.46)
 assert.equal(stationBlocked(x,z),false)
 assert.ok(Math.abs(h-1.73-stationLift(x,z))<1e-6)
 for(let d=124;d<177;d+=.25){
  const aisle=railWorld(d,railOffset(d)+3)
  const gate=railWorld(d,railOffset(d)+1.88)
  assert.equal(stationLift(aisle.x,aisle.z),1.46)
  assert.equal(stationBlocked(aisle.x,aisle.z),false)
  assert.ok(stationBlocked(gate.x,gate.z))
 }
 for(const d of [122,178]){
  const limit=railWorld(d,railOffset(d)+3)
  assert.ok(stationBlocked(limit.x,limit.z))
 }
})
