import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parcelAtlas,surfaces,sweep} from '../parcels.js'
import {sunlight} from '../sunlight.js'

const rows=JSON.parse(readFileSync('public/parcels.json'))
test('surface polygons keep the municipal car parks, lawn and Tap-dong fields distinct',()=>{
 const ids=new Map()
 for(const [kind,id,...xy] of rows){
  assert.ok(Object.hasOwn(surfaces,kind))
  assert.ok(xy.length>=6&&xy.length%2===0)
  assert.ok(xy.every((a,i)=>Number.isInteger(a)&&(i%2?Math.abs(a)<10240:a> -5120&&a<15360)))
  ids.set(id,kind)
 }
 assert.equal(ids.size,rows.length)
 for(const id of [763497386,763497849,763497850,763497851])assert.equal(ids.get(id),'parking')
 assert.equal(ids.get(763497846),'grass')
 assert.equal(ids.get(1154164062),'field')
})

test('a morning shadow points west, then east in the evening and is capped for tall blocks',()=>{
 const path=[79]
 const [am]=sweep(path,sunlight(420)),[pm]=sweep(path,sunlight(1110))
 assert.ok(am<0&&pm>0)
 assert.ok(Math.hypot(...sweep([220],sunlight(360)))<=145)
 assert.deepEqual(sweep([36],{x:.8,y:.6,z:0}),[-48,-0])
})

test('the local surface atlas refreshes on travel or a change in daylight and draws large sites first',t=>{
 const doc=globalThis.document
 t.after(()=>{if(doc)globalThis.document=doc;else delete globalThis.document})
 const calls=[]
 const ctx={resetTransform(){},fillRect(){},setTransform(){},beginPath(){},moveTo(){},
  lineTo(){},closePath(){},stroke(){},fill(){calls.push(this.fillStyle)}}
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 const atlas=parcelAtlas()
 atlas.index([['park',12,-400,-30,400,-30,400,30,-400,30],['grass',32,-10,-10,10,-10,10,10,-10,10]],
  [[14,22,8,40,8,40,16,22,16,22,8],[-11,0,0,4,4]])
 const p={x:0,z:0}
 atlas.update(p,sunlight(420))
 assert.deepEqual(calls.slice(0,2),[surfaces.park,surfaces.grass])
 assert.equal(calls.length,3)
 assert.equal(ctx.globalCompositeOperation,'source-over')
 const initial=atlas.mask.version
 atlas.update({x:3,z:8},sunlight(420))
 assert.equal(atlas.mask.version,initial)
 atlas.update(p,sunlight(1100))
 assert.equal(atlas.mask.version,initial+1)
 atlas.update({x:120,z:0},sunlight(1100))
 assert.equal(atlas.mask.version,initial+2)
 // The land-cover paint stays in the atlas after sunset. Only the Sun's
 // swept building mask disappears, then remains cached through the night.
 calls.length=0
 atlas.update(p,sunlight(1180))
 assert.equal(calls.length,3)
 assert.ok(parseFloat(calls[2].split(',').at(-1))<.04)
 calls.length=0
 atlas.update(p,sunlight(1190))
 assert.deepEqual(calls,[surfaces.park,surfaces.grass])
 const afterSunset=atlas.mask.version
 atlas.update(p,sunlight(1260))
 assert.equal(atlas.mask.version,afterSunset)
 atlas.update(p,sunlight(750))
 assert.equal(atlas.mask.version,afterSunset+1)
 assert.equal(calls.length,5)
})
