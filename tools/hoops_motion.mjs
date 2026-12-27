// Three genuine attempts in the same school-local frame as the web game.
// Sample every physics step, including changes in angular velocity at impact.
import {basketballCourt,basketballPractice,shotGuide} from '../basketball-physics.js'

const hz=480,fps=24
const shots=[
 {index:0,name:'North',cuts:[[1,0],[25,116],[58,456],[92,632],[116,953]]},
 {index:3,name:'South',speed:8.13,cuts:[[117,0],[152,443],[197,668],[225,944]]},
 {index:8,name:'East',cuts:[[226,0],[269,542],[311,774],[366,1233]]}
]
for(const shot of shots){
 const game=basketballPractice(shot.index)
 const {x,y,z}=game.station.hoop
 const guide=shotGuide(game.station)
 if(shot.speed)guide.speed=shot.speed
 game.shoot(guide)
 shot.hoop=[x,-z,y]
 shot.samples=[]
 const events={}
 for(let tick=0;tick<=shot.cuts.at(-1)[1];tick++){
  const {x,y,z,wx,wy,wz}=game.ball
  shot.samples.push([x,-z,y,wx,-wz,wy])
  if(game.board)events.board??=tick
  if(game.rim)events.rim??=tick
  if(game.result)events.basket??=tick
  if(game.bounces)events.floor??=tick
  game.update(1/hz)
 }
 if(!game.result?.made||game.result.board!==!!shot.speed||!events.floor)
  throw Error('Unexpected shot trajectory at '+shot.name)
 shot.events=events
}
process.stdout.write(JSON.stringify({hz,fps,radius:basketballCourt.radius,shots}))
