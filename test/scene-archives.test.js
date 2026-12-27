import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as zlib from 'node:zlib'
import {canReadScenes,checkScene} from '../tools/check-scenes.mjs'

test('the distributed scenes retain the four evening cameras and exterior classroom path',
 {skip:!canReadScenes&&'Node.js with Zstd support required'},()=>{
  for(const key of ['Hanbom','Palace','Paldalmun','Stadium','Window']){
   const path='tools/'+key+'.blend'
   checkScene(path,readFileSync(path))
  }
  const dayOnly=zlib.zstdCompressSync(Buffer.from('BLENDER-v403\0SCScene\0'))
  assert.throws(()=>checkScene('tools/Hanbom.blend',dayOnly),/Suwon 20.30 KST/)
  assert.throws(()=>checkScene('tools/Window.blend',dayOnly),/Window dolly/)
 })
