// Distribute editable scenes independently from web gameplay. Only named assets ship.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync } from 'three/addons/libs/fflate.module.js'

const models = names => names.map(n => 'tools/'+n+'.blend')
const docs = names => names.map(n => 'docs/'+n+'.md')
const views = names => names.map(n => 'docs/views/'+n+'.jpg')
const bundles = {
  'hanbom-blender': [
    ...models(['Hanbom','Stadium','Palace','Paldalmun','Station','Vehicle']),
    'tools/render_scene.py', 'tools/fit_aerial.py', 'tools/fit_front.py', 'tools/bays.py', 'tools/school_profile.py',
    'assembly-camera.json', 'school-profile.json', 'front-camera.json', 'school-camera.json', 'DEVLOG.md', 'README.md',
    ...docs(['bays','goalposts','portico','court','east','corner','station','vehicle','crossings','driving','football','palace','paldal','stadium','streets','trees','water']),
    ...views(['aerial','north','front'])
  ],
  'suwon-blender': [
    ...models(['CityHall','Tapdong','Hwaseo','Gwonseon','Bus88']),
    'tools/render_scene.py',
    ...docs(['streetside','golf','rear','ridges','skyline','cityhall','tapdong','hwaseo','infill','bus','gwonseon','tracks','parcels','facade','traffic','farmland','corner']),
    ...views(['east-wing','entrance','east-walk','corner','school-fields','tapdong-farm']),
    ...views(['paldal-view','rear','clock','court-floor','chilbo','sirubong','court']),
    ...views(['driving','station','hall','paldalmun','haenggung','bigbird','gwanggyo']),
    ...views(['cityhall','cityhall-gate','post-office','dodream','south','school-stop','hwaseo','jidong','bus','bus-cabin','gwonseon','gwonseon-gate','health-center','gyeongbu'])
  ]
}

mkdirSync('dist/downloads', {recursive:true})
const checksums = []
for (const [name, files] of Object.entries(bundles)) {
  const entries = Object.fromEntries(files.map(path => {
    // Compress binary metadata and meshes too. Store JPEGs as supplied.
    const level = /\.jpg$/.test(path) ? 0 : 6
    return [name+'/'+path,[readFileSync(path),{level}]]
  }))
  // ZIP dates are local civil times. Keep the same bytes in every time zone.
  const zip = zipSync(entries, {mtime:new Date(1980,0,1)})
  if (zip.length > 25 * 1024 * 1024) throw Error(name+' exceeds Workers static asset limit')
  writeFileSync('dist/downloads/'+name+'.zip', zip)
  const digest = createHash('sha256').update(zip).digest('hex')
  checksums.push(digest+'  '+name+'.zip')
  console.log(name, zip.length, 'bytes', digest)
}
writeFileSync('dist/downloads/SHA256SUMS', checksums.join('\n')+'\n')
