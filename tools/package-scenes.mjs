// Distribute editable scenes independently from web gameplay. Only named assets ship.
import {checkScene} from './check-scenes.mjs'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync } from 'three/addons/libs/fflate.module.js'

const models = names => names.map(n => 'tools/'+n+'.blend')
const docs = names => names.map(n => 'docs/'+n+'.md')
const published = (dir,pattern) => readdirSync(dir).filter(file=>pattern.test(file)).sort().map(file=>dir+'/'+file)
const bundles = {
  'hanbom-blender': [
    ...models(['Hanbom','Palace','Paldalmun']),
    'public/hanbomgo.svg','tools/hanbom_sign.py','tools/school_sign.py',
    'tools/fit_sashes.py','sashes-camera.json','tools/school_cladding.py','tools/school_sashes.py','tools/school_threshold.py',
    ...docs(['school-cladding','school-sashes','school-threshold']),
    'tools/render_scene.py', 'tools/evening.py', 'tools/fit_court.py', 'tools/court_layout.py', 'tools/court_fence.py', 'tools/court_ratio.py',
    'tools/basketball.py', 'tools/hoop_details.py', 'tools/february.py', 'february.json', 'docs/february.md', 'court-layout.json', 'apron-camera.json', 'tiles-camera.json', 'fence-camera.json', 'tools/fit_southwest.py', 'southwest-camera.json', 'tools/fit_aerial.py', 'tools/fit_front.py', 'tools/fit_stage.py', 'tools/stage_profile.py', 'stage-camera.json', 'tools/fit_gate.py', 'gate-camera.json', 'tools/bays.py', 'tools/school_profile.py',
    'assembly-camera.json', 'school-profile.json', 'front-camera.json', 'school-camera.json', 'DEVLOG.md', 'README.md',
    ...docs(['night','night-drive','night-station','night-windows','frontage','parked','shade','webtoon','bays','goalposts','gatehouse','portico','court','court-ratio','fence-fit','hoop-details','east','corner','crossings','driving','football','palace','paldal','streets','trees','water'])
  ],
  'suwon-blender': [
    ...models(['CityHall','Tapdong','Hwaseo','Gwonseon','Stadium','Vehicle']),
    'tools/render_scene.py', 'tools/evening.py',
    ...docs(['night','night-stadium','night-water','streetside','golf','rear','ridges','skyline','cityhall','tapdong','hwaseo','infill','stadium','vehicle','gwonseon','tracks','parcels','facade','traffic','farmland','corner'])
  ],
  'line-one-blender': [
    ...models(['Commuter','HwaseoStop','Station','Bus88']),
    'tools/bus.py','tools/bus_signs.py','bus-route.json','bus-line.js','bus.js','docs/bus.md',
    'tools/commuter.py','tools/commuter_scene.py','tools/verify_departure.py','tools/evening.py','tools/departure.mjs','tools/hwaseo_stop.py','tools/station.py','tools/render_scene.py',
    'tools/line_one.py','tools/tracks.py','line-one.json','line-one.js','station.js','hwaseo-stop.js',
    'catenary.js','rail-bridges.js','train-motion.js','commuter.js','train-displays.js','train.js',
    ...docs(['line-one','commuter','hwaseo-stop','station','catenary','rail-bridges','tracks']),
    ...['train','train-car','train-night','suwon-departure','suwon-platform','hwaseo-stop','seoho-bridge'].map(n=>'docs/views/'+n+'.jpg')
  ],
  'fortress-blender': [
    ...models(['Ramparts','Jangan','WestGate']),
    'tools/assemble_fortress.py','tools/fortress-flight.json','tools/flight.mjs','tools/ramparts_scene.py',
    'tools/walls_export.mjs','tools/ramparts.py','tools/masonry.py','tools/jangan.py','tools/west_gate.py',
    'command-posts.js','docs/command-posts.md','ramparts.json','rampart-path.js','rampart-mesh.js','wall-tour.js','jangan.js','west-gate.js',
    ...docs(['ramparts','west-gate','jangan'])
  ],
  'fortress-east-blender': [
    ...models(['Hwahong','Changnyong']),
    'tools/changnyong.py','tools/hwahong.py','tools/gate_style.py','tools/render_scene.py',
    'east-barbican.json','changnyong.js','hwahong.js',
    ...docs(['ramparts','changnyong','hwahong'])
  ],
  'hoops-blender': [
    ...models(['Hoops']),'tools/hoops_scene.py','tools/verify_hoops.py','tools/hoops_motion.mjs',
    'court-layout.json','basketball-physics.js','basketball-ball.js','basketball.js','court-surface.js','package.json',
    ...docs(['hoops','basketball','basketball-physics','basketball-ball','court','court-ratio','fence-fit','hoop-details','court-surface']),
    ...['basketball','basketball-corner','basketball-east','basketball-rim'].map(n=>'docs/views/'+n+'.jpg')
  ],
  'starfield-blender': [
    ...models(['Starfield','Library']),
    'tools/starfield.py','tools/library_atrium.py','tools/library_reading.py','tools/library_shelves.py',
    'tools/library_patterns.py','tools/library_light.py','tools/verify_library.py','tools/fit_library.py',
    'library-reading.json','library-camera.json','library-path.js','starfield.js','library.js','library-render.js',
    ...docs(['library','library-shelves','library-reading','starfield']),
    ...['library','library-stairs','library-detail','library-sky','starfield','starfield-night','measure-library'].map(n=>'docs/views/'+n+'.jpg')
  ],
  'passage-blender': [
    ...models(['Passage']),
    'tools/school_passage.py','tools/school_gallery.py','tools/school_corridor.py','tools/school_stairs.py',
    'tools/school_lobby.py','tools/school_route.mjs','tools/verify_passage.py','tools/class_shell.py','tools/school_profile.py',
    'tools/passage_light.py','passage.js','passage-render.js','classroom-layout.js','classroom-camera.json',
    'classroom-plan.json','school-profile.json','lobby-camera.json',
    ...docs(['school-walk','school-stairs','school-corridor','school-lobby','lobby-camera','classroom']),
    ...['school-lobby','school-stairs','school-landing','school-corridor','school-gallery','measure-school-shelf'].map(n=>'docs/views/'+n+'.jpg')
  ],
  'window-blender': [
    ...models(['Window']),
    'tools/school_window.py','tools/verify_window.py','tools/window_track.py',
    'tools/fit_sashes.py','tools/school_profile.py','tools/bays.py',
    'sashes-camera.json','school-profile.json','classroom-plan.json','places.js',
    'window-view.js','window-tour.js','window-track.json',
    ...docs(['window-view','window-blender','classroom','bays','school-cladding','school-sashes','school-threshold']),
    ...['window-blender','study-window','study-side','study-night','entry-close','entry-night',
        'measure-sashes','east-stair','school-sign'].map(n=>'docs/views/'+n+'.jpg')
  ],
  'classroom-blender': [
    ...models(['Classroom']),
    'tools/classroom.py','tools/class_shell.py','tools/class_rear.py','tools/class_board.py','tools/pupil_desk.py',
    'tools/class_light.py','tools/fit_classroom.py','tools/fit_aerial.py','tools/school_profile.py',
    'school-profile.json','classroom-plan.json','classroom-camera.json',
    'classroom.js','classroom-layout.js','classroom-render.js','passage.js','passage-render.js','lobby-camera.json',
    ...docs(['classroom','class-board','class-rear','pupil-desk','bays']),
    ...['classroom','class-seat','class-window','class-rear','class-night','measure-class-board'].map(n=>'docs/views/'+n+'.jpg')
  ],
  'gym-blender': [
    ...models(['Gym']), 'tools/gym.py', 'tools/fit_aerial.py', 'tools/fit_gym.py',
    'gym-camera.json', 'tools/school_profile.py', 'school-profile.json', 'docs/gym.md', 'docs/views/volleyball.jpg',
    'docs/views/volleyball-stage.jpg', 'docs/views/volleyball-floor.jpg', 'serve.js'
  ],
  'suwon-guide': [
    'README.md', 'DEVLOG.md',
    ...published('docs',/^[a-z0-9-]+\.md$/),
    ...published('docs/views',/^[a-z0-9-]+\.jpg$/)
  ]
}

mkdirSync('dist/downloads', {recursive:true})
const checksums = []
for (const [name, files] of Object.entries(bundles)) {
  const entries = Object.fromEntries(files.map(path => {
    // Compress binary metadata and meshes too. Store JPEGs as supplied.
    const level = /\.jpg$/.test(path) ? 0 : 6
    const bytes=readFileSync(path)
    checkScene(path,bytes)
    return [name+'/'+path,[bytes,{level}]]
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
