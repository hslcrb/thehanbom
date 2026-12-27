import test from 'node:test'
import assert from 'node:assert/strict'
import {TextureLoader} from 'three'
import {streets} from '../streets.js'

// Capture canvas strokes and texture updates without a browser or remote assets.
function harness(t){
 const doc=globalThis.document
 t.after(()=>{if(doc===undefined)delete globalThis.document;else globalThis.document=doc})
 t.mock.method(TextureLoader.prototype,'load',()=>({}))
 globalThis.document={createElement(){
  const ctx={strokes:[],resetTransform(){},setTransform(){},clearRect(){this.strokes=[]},
   beginPath(){this.points=[]},moveTo(x,z){this.points.push([x,z])},lineTo(x,z){this.points.push([x,z])},
   stroke(){this.strokes.push({width:this.lineWidth,color:this.strokeStyle,points:this.points})},
   setLineDash(){}}
  const canvas={getContext:()=>ctx}
  return canvas
 }}
 const roads=streets()
 const shader={uniforms:{},vertexShader:'#include <worldpos_vertex>',fragmentShader:'#include <map_fragment>'}
 roads.shader(shader)
 const {marks,district}=shader.uniforms
 return {roads,marks:marks.value,district:district.value}
}

test('Hanbom frontage retains the same pavement orientation on either side of a map split',t=>{
 const {roads,district}=harness(t)
 const segment=[-11,-49,141,-174,168]
 roads.index([segment,[-11,-174,168,-174,168,-49,141]])
 roads.update({x:-135,z:163})
 const strokes=district.image.getContext('2d').strokes
 assert.equal(strokes.length,4)
 const [a,b,c,d]=strokes
 assert.equal(a.color,b.color)
 assert.equal(c.color,d.color)
 const rgb=s=>s.color.slice(4,-1).split(',').map(Number)
 assert.deepEqual(rgb(a).slice(0,2),rgb(c).slice(0,2))
 assert.ok(Math.abs((rgb(a)[1]-128)/(rgb(a)[0]-128)+27/125)<.006)
 assert.equal(c.width,11)
})

test('curb passes precede asphalt at intersections and avoid footpaths',t=>{
 const {roads,marks}=harness(t)
 roads.index([[-11,-80,0,80,0],[-6,0,-80,0,80],[-2,10,70,12,74]])
 roads.update({x:0,z:0})
 const strokes=marks.image.getContext('2d').strokes
 const caps=strokes.filter(s=>s.color==='#560000')
 assert.deepEqual(caps.map(s=>s.width).sort((a,b)=>a-b),[6.5,11.5])
 const asphalt=strokes.findIndex(s=>s.color==='#ff0000')
 assert.ok(asphalt>0&&strokes.slice(asphalt).every(s=>s.color!=='#560000'&&s.color!=='#a20000'))
 assert.equal(strokes.filter(s=>s.color==='#ff0000').length,2)
})

test('district and paint masks update together and building shading keeps the footprint intact',t=>{
 const {roads,marks,district}=harness(t)
 roads.index([[7,270,-5,277,-5,277,10,270,10,270,-5],[-6,250,21,265,21]])
 roads.update({x:0,z:0})
 const ctx=district.image.getContext('2d')
 assert.ok(ctx.strokes.some(s=>s.color.startsWith('rgba(')))
 assert.ok(roads.blocked(273,2))
 assert.ok(!roads.blocked(269,2))
 const versions=()=>[marks.version,district.version]
 const initial=versions()
 roads.update({x:35,z:0})
 assert.deepEqual(versions(),initial)
 roads.update({x:36,z:0})
 assert.deepEqual(versions(),initial.map(v=>v+1))
})

test('Hanbom stop lines interrupt the centre stripe without changing the through road width',t=>{
 const {roads,marks}=harness(t)
 roads.index([[-11,290,75,134,103,57,119,-49,141,-174,168]])
 roads.update({x:0,z:133})
 const strokes=marks.image.getContext('2d').strokes
 const middle=strokes.findIndex(s=>s.color==='#ffff00')
 assert.ok(middle>=0)
 const gaps=strokes.slice(middle+1)
 assert.ok(gaps.every(s=>s.color==='#ff0000'&&s.width<.5))
 const local=([x,z])=>[(x+55)*Math.cos(.16)-(z-68)*Math.sin(.16),
                       (x+55)*Math.sin(.16)+(z-68)*Math.cos(.16)]
 function cleared(a,offset){
  return gaps.some(({points})=>{
   const [[x,z],[u,v]]=points.map(local)
   if(a<x||a>u)return false
   const b=z+(v-z)*(a-x)/(u-x)
   return Math.abs(b-(72.769-.04468*a)-offset)<.2
  })
 }
 assert.ok(cleared(-14,0)&&cleared(3.45,0)&&cleared(91,0))
 assert.ok(cleared(55.5,-5.11))
 assert.ok(!cleared(55.5,5.11)&&!cleared(55.5,0)&&!cleared(22,0))
 assert.ok(cleared(102,5.11)&&cleared(102,-5.11))
})
