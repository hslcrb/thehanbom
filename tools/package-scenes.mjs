// Distribute the editable scenes without loading them into a play session.
// Only the named models, local screenshots, documentation and camera setup ship.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync } from 'three/addons/libs/fflate.module.js'

const files = [
  'tools/Hanbom.blend', 'tools/Stadium.blend', 'tools/Palace.blend', 'tools/Paldalmun.blend',
  'tools/Station.blend', 'tools/Vehicle.blend',
  'tools/render_scene.py', 'tools/fit_aerial.py', 'school-camera.json', 'DEVLOG.md', 'README.md',
  ...['station','vehicle','crossings','driving','football','palace','paldal','stadium','streets','trees','water'].map(n => 'docs/'+n+'.md'),
  ...['aerial','north','driving','station','hall','hanbom','front','paldalmun','haenggung','bigbird','gwanggyo'].map(n => 'docs/views/'+n+'.jpg')
]
const entries = Object.fromEntries(files.map(path => ['hanbom-blender/'+path, readFileSync(path)]))
// Blender sources are already compressed. Fix the ZIP timestamp so local
// builds and Workers Builds have identical digests independent of timezone.
const zip = zipSync(entries, {level:0, mtime:new Date(1980,0,1)})
if (zip.length > 25 * 1024 * 1024) throw Error('Blender archive exceeds Workers static asset limit')
mkdirSync('dist/downloads', {recursive:true})
writeFileSync('dist/downloads/hanbom-blender.zip', zip)
const digest = createHash('sha256').update(zip).digest('hex')
writeFileSync('dist/downloads/SHA256SUMS', digest+'  hanbom-blender.zip\n')
console.log('Blender source archive', zip.length, 'bytes', digest)
