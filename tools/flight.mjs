import {readFileSync,writeFileSync} from 'node:fs'
import {elevation} from '../city.js'
import {flattenLakes} from '../water.js'
import {flightPath} from '../wall-tour.js'

const buf=readFileSync('public/heights.bin')
const height=elevation(flattenLakes(new Int16Array(buf.buffer,buf.byteOffset,buf.length/2)))
const flight=flightPath(height)
const intervals=Math.round(flight.length/3)
const keys=[]
for(let i=0;i<=intervals;i++){
 const {x,z,alt,yaw,pitch}=flight.pose(i*flight.length/intervals)
 keys.push([x,-z,height(x,z)+alt,yaw,pitch].map(v=>+v.toFixed(6)))
}
const chapters=flight.chapters.map(({name,d})=>[name,Math.round(d*intervals*4/flight.length)+1])
writeFileSync('tools/fortress-flight.json',JSON.stringify({keys,chapters})+'\n')
console.log(flight.length.toFixed(1),'m',intervals*4,'frames',chapters)
