import {commandClear,commandFootprint,commandBlocked} from './command-posts.js'
import {jangan,janganViews,janganLights,janganLift,janganBlocked,janganFootprint,janganClear} from './jangan.js'
import {westGate,westGateViews,westGateLights,westGateBlocked,westGateFootprint} from './west-gate.js'
import {hwahong,hwahongViews,hwahongLights,hwahongLift,hwahongBlocked,hwahongFootprint} from './hwahong.js'
import {changnyong,changnyongViews,changnyongLift,changnyongBlocked,changnyongFootprint} from './changnyong.js'
import {traces,rampartBlocked,rampartClear,rampartFootprint,rampartLift} from './rampart-path.js'

export const foundations=[[jangan,80,125],[westGate,80,120],[hwahong,72,125],[changnyong,65,110],
 [{x:4696.795,z:-3151.11},59,95],[{x:3567.955,z:-2302.71},59,95]]
export const fortressVenues=[
 {site:jangan,file:'jangan',lights:janganLights},
 {site:westGate,file:'west-gate',lights:westGateLights},
 {site:hwahong,file:'hwahong',lights:hwahongLights},
 {site:changnyong,file:'changnyong'}
]
function walk(label,id,path,d,step,tilt){
 const {x,z}=traces[path].at(d,2.36),q=traces[path].at(d+step,2.36)
 return [label,id,[x,z,1.73,Math.atan2(x-q.x,z-q.z),tilt],null,61]
}
export const fortressViews=[
 ['수원화성 전경','fortress',[4047,-1230,1150,-.073,-.856],null,59],
 ...janganViews,...hwahongViews,...changnyongViews,...westGateViews,
 walk('북포루로 가는 길','north-wall',0,311,33,-.069),
 walk('연무대 성곽길','east-wall',3,343,37,-.077),
 ['동장대','east-command',[4713.5,-3131.95,1.68,.71,.135],null,41],
 ['서장대','west-command',[3589.6,-2307.78,1.68,1.8,.145],null,40],
 ['봉돈','beacon',[4573,-2363,12.8,1.216,-.143],null,35],
 ['팔달산 성곽길','ridge-wall',[3469,-2296,58,-1.513,-.442],null,49]
]
const outside=(x,z)=>x<3320||x>4980||z< -3320||z> -1640
export function fortressFootprint(row){
 if(row[0]<=0||outside(row[1],row[2]))return false
 return commandFootprint(row)||janganFootprint(row)||westGateFootprint(row)||hwahongFootprint(row)||changnyongFootprint(row)||rampartFootprint(row)
}
export function fortressClear(x,z){
 return !outside(x,z)&&(commandClear(x,z)||janganClear(x,z)||Math.hypot(x-westGate.x,z-westGate.z)<36||
  Math.hypot(x-changnyong.x,z-changnyong.z)<34||x>4207&&x<4243&&z> -3116&&z< -2994||!!rampartClear(x,z))
}
export function fortressBlocked(x,z,feet=0){
 return !outside(x,z)&&(commandBlocked(x,z)||janganBlocked(x,z,feet)||westGateBlocked(x,z)||hwahongBlocked(x,z)||
  changnyongBlocked(x,z,feet)||rampartBlocked(x,z,feet))
}
export function fortressLift(x,z,feet=0,height=null){
 if(outside(x,z))return 0
 if(Math.abs(x-hwahong.x)<20.12&&Math.abs(z-hwahong.z)<5.3)return hwahongLift(x,z)
 if(Math.abs(z-changnyong.z)<8.4&&Math.abs(x-changnyong.x)<5.6)return changnyongLift(x,z,feet)
 return janganLift(x,z,feet)||changnyongLift(x,z,feet)||rampartLift(x,z,feet,height)
}
