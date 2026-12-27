// Three.js → Blender source mesh data. Run automatically by ramparts_scene.py.
// Positions are still in web order (east, elevation, south) in this stream.
import {readFileSync} from 'node:fs'
import {Scene} from 'three'
import {commandPosts} from '../command-posts.js'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'
import {wallSections} from '../rampart-mesh.js'
import {posts,traces} from '../rampart-path.js'
import {jangan} from '../jangan.js'
import {westGate} from '../west-gate.js'
import {gate} from '../places.js'
import {changnyong} from '../changnyong.js'
import {hwahong} from '../hwahong.js'

const bytes=readFileSync(new URL('../public/heights.bin',import.meta.url))
const height=elevation(flattenLakes(new Int16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)))
const detail=!process.argv.includes('--coarse')
const anchors=[
 ['장안문','Jangan',jangan],['화서문','WestGate',westGate],['팔달문','Paldalmun',gate],
 ['창룡문','Changnyong',changnyong],['화홍문','Hwahong',hwahong]
].map(([name,file,{x,z,angle}])=>({name,file,x,z,y:height(x,z),angle}))

function geometry(g){
 if(!g)return null
 const {position,uv,color}=g.attributes
 if(!g.index||!position.count||uv.count!==position.count||color.count!==position.count)
  throw Error('Expected indexed position, uv and color in each wall surface')
 return {
  position:Array.from(position.array),uv:Array.from(uv.array),
  color:Array.from(color.array),index:Array.from(g.index.array)
 }
}

const sections=wallSections(height).map(({x,z,post,build},i)=>{
 const name=post?posts.find(p=>p.x===x&&p.z===z)?.name:'성벽 '+String(i+1).padStart(2,'0')
 if(!name)throw Error('Unnamed guard post at '+x+', '+z)
 return {name,post:!!post,x,z,y:height(x,z),surfaces:build(detail).map(geometry)}
})

// The two command posts and the stepped crossbow platform use world-space
// vertex colours. Canvas-only plaque lettering is omitted in Blender.
const scene=new Scene()
commandPosts(scene,height,!detail)({x:4144,z:-2950})
scene.updateMatrixWorld()
for(const mesh of scene.children){
 const {x,y,z}=mesh.position
 const g=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld)
 sections.push({name:mesh.name,post:true,x,y,z,surfaces:[null,null,null,geometry(g)]})
}

// A removable relief underlay sampled from the exact, lake-flattened play map.
// It keeps the buried wall footings out of daylight without filling gate gaps.
const terrain={x:2560,z:-4040,step:20,columns:157,rows:157,elevations:[]}
for(let j=0;j<terrain.rows;j++)for(let i=0;i<terrain.columns;i++){
 terrain.elevations.push(height(terrain.x+i*terrain.step,terrain.z+j*terrain.step))
}

// Additional cameras, anchored to the same paths rather than external views.
function locate(trace,d,offset,h){
 const p=traces[trace].at(d,offset)
 return [p.x,-p.z,height(p.x,p.z)+p.h+h]
}
const views=[
 ['북포루로 가는 길',locate(0,311,2.36,1.73),locate(0,343,2.36,1.42),24],
 ['연무대 성곽길',locate(3,343,2.36,1.73),locate(3,380,2.36,.77),24],
 ['성 밖에서 본 여장',locate(0,147,-10,-4.1),locate(0,178,-.8,-.35),29]
]

process.stdout.write(JSON.stringify({detail,anchors,sections,terrain,views}))
