import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Scene, Matrix4} from 'three'
import {elevation} from '../city.js'
import {streetscape,roadSignals} from '../crossings.js'
import data from '../crossings.json' with {type:'json'}

test('paint lies on rendered roads with the matching width, including divided roads',()=>{
  const roads=new Set()
  for(const row of JSON.parse(readFileSync('public/suwon.json'))) {
    if (!(row[0]<=-4)) continue
    for(let i=1;i<row.length;i+=2) roads.add([row[i],row[i+1],-row[0]].join())
  }
  const seen=new Set()
  for(const [x,z,a,w,left=w/2,right=w/2] of data.paint) {
    assert.ok(roads.has([x,z,w].join()))
    assert.ok(Number.isFinite(a)&&left<=w*.5&&right<=w*.5&&left+right>=3)
    assert.ok(!seen.has([x,z].join()))
    seen.add([x,z].join())
  }
  assert.ok(seen.size>600)
  const pair=data.paint.filter(([x,z])=>x===226&&z===-355||x===237&&z===-356)
  assert.equal(pair.length,2)
  assert.ok(pair.every(row=>row.length===6))
})

test('Hanbom stop references remain strings and stream in both directions',()=>{
  const stops=data.stops.filter(r=>r[3]==='한봄고등학교')
  assert.deepEqual(stops.map(r=>r[4]).sort(),['02084','02085'])
  assert.ok(Math.cos((stops[0][2]-stops[1][2])*.001)<-.99)
  const scene=new Scene()
  const update=streetscape(scene,()=>21,true)
  update({x:-20,z:130})
  const mesh=scene.getObjectByName('Suwon stops')
  const matrix=new Matrix4(), coords=[]
  for(let i=0;i<mesh.count;i++) {
    mesh.getMatrixAt(i,matrix)
    coords.push(matrix.elements.slice(12,15))
  }
  for(const [x,z] of stops) assert.ok(coords.some(([u,h,v])=>h===21&&Math.hypot(x-u,z-v)<.001))
  update({x:-5000,z:-9900})
  assert.equal(mesh.count,0)
  assert.ok(scene.getObjectByName('Suwon streetscape').children.every(m=>!m.visible))
})

test('zebra markings follow the DEM even where stripes cross tile diagonals',()=>{
  const bytes=readFileSync('public/heights.bin')
  const height=elevation(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2))
  const scene=new Scene()
  const update=streetscape(scene,height,false)
  let triangles=0
  for(const [x,z] of data.paint) {
    update({x,z})
    const paint=scene.getObjectByName('Suwon zebra crossings')
    assert.ok(paint.visible)
    const pos=paint.geometry.attributes.position,idx=paint.geometry.index.array
    for(let i=0;i<idx.length;i+=3) {
      const [a,b,c]=[idx[i],idx[i+1],idx[i+2]]
      const u=(pos.getX(a)+pos.getX(b)+pos.getX(c))/3
      const v=(pos.getZ(a)+pos.getZ(b)+pos.getZ(c))/3
      const y=(pos.getY(a)+pos.getY(b)+pos.getY(c))/3
      assert.ok(Math.abs(height(u,v)+.012-y)<.001)
      triangles++
    }
  }
  assert.ok(triangles>10000)
})

test('Paldalmun approach has instanced signal heads and lighting on both quality settings',()=>{
  for(const low of [true,false]) {
    const scene=new Scene()
    const update=streetscape(scene,()=>10,low)
    update({x:4145,z:-2028})
    for (const name of ['signals','lights']) {
      const mesh=scene.getObjectByName('Suwon '+name)
      assert.ok(mesh.isInstancedMesh&&mesh.count>=2&&mesh.visible)
      assert.ok(mesh.count<=mesh.instanceMatrix.count)
    }
    update({x:4145,z:-2028,y:9200})
    assert.equal(scene.getObjectByName('Suwon streetscape').visible,false)
    const geo=scene.getObjectByName('Suwon zebra crossings').geometry
    update({x:4145,z:-2020})
    assert.ok(scene.getObjectByName('Suwon streetscape').visible)
    assert.equal(scene.getObjectByName('Suwon zebra crossings').geometry,geo)
  }
})

test('simulated signal clock switches both road axes through amber and all-red without moving',()=>{
  const scene=new Scene()
  const update=streetscape(scene,()=>10,true)
  const p={x:4145,z:-2028}
  update(p,0)
  const mesh=scene.getObjectByName('Suwon signals')
  assert.equal(mesh.material,scene.getObjectByName('Suwon wide').material)
  const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <emissivemap_fragment>'}
  mesh.material.onBeforeCompile(shader)
  const version=mesh.instanceMatrix.version
  const red=1,amber=2,green=3
  for(const [seconds,a,b] of [
    [0,green,red],[15.99,green,red],[16,amber,red],[18.99,amber,red],
    [19,red,red],[20.99,red,red],[21,red,green],[36.99,red,green],
    [37,red,amber],[39.99,red,amber],[40,red,red],[41.99,red,red],[42,green,red]
  ]) {
    update(p,seconds)
    assert.deepEqual(shader.uniforms.litLens.value.toArray(),[a,b])
    assert.equal(mesh.instanceMatrix.version,version)
  }
})

test('opposed signals on nearby parallel approaches share a phase, perpendicular pairs alternate',()=>{
  const scene=new Scene(), update=streetscape(scene,()=>10,true)
  const matrix=new Matrix4(), axes=new Map()
  const coords=(x,z)=>[x,z].map(v=>Math.round(v*10)/10).join()
  for(const [x,z] of roadSignals) {
    if(axes.has(coords(x,z))) continue
    update({x,z},12)
    for(const kind of ['signals','wide']) {
      const batch=scene.getObjectByName('Suwon '+kind)
      const axis=batch.geometry.getAttribute('signalAxis')
      for(let i=0;i<batch.count;i++) {
        batch.getMatrixAt(i,matrix)
        const key=coords(matrix.elements[12],matrix.elements[14])
        if(axes.has(key)) assert.equal(axis.getX(i),axes.get(key))
        axes.set(key,axis.getX(i))
      }
    }
  }
  assert.equal(axes.size,roadSignals.length)
  for(const [x,z,a] of roadSignals) for(const [u,v,b] of roadSignals) {
    if(Math.hypot(x-u,z-v)>=60) continue
    const align=Math.abs(Math.cos((a-b)*.001))
    const same=axes.get(coords(x,z))===axes.get(coords(u,v))
    if(align>.94) assert.ok(same)
    if(align<.34) assert.ok(!same)
  }
})
