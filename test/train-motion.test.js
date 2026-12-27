import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runLength} from '../line-one.js'
import {newTrip,advance,doorSide} from '../train-motion.js'

test('automatic service locks doors before motion and releases the opposite side after stopping',()=>{
 const trip=newTrip()
 assert.equal(doorSide(trip),1)
 advance(trip,3.4)
 assert.ok(doorSide(trip)>0&&doorSide(trip)<1)
 assert.equal(trip.distance,0)
 let elapsed=3.4
 for(;elapsed<160&&!trip.arrived;elapsed+=.1){
  const {speed,distance}=trip
  advance(trip,.1)
  assert.ok(trip.distance>=distance&&trip.distance<=runLength)
  assert.ok(trip.speed>=0&&trip.speed<=75/3.6&&Math.abs(speed-trip.speed)<.1)
  if(trip.speed)assert.equal(Math.abs(doorSide(trip)),0)
 }
 assert.ok(elapsed>130&&elapsed<135,elapsed)
 assert.equal(trip.speed,0)
 assert.equal(trip.distance,runLength)
 assert.equal(Math.abs(doorSide(trip)),0)
 advance(trip,1)
 assert.ok(doorSide(trip)<0&&doorSide(trip)>-1)
 advance(trip,1)
 assert.equal(doorSide(trip),-1)
})
test('manual coasting, braking to a standstill, resuming and terminal stop protection',()=>{
 const trip=newTrip(1)
 advance(trip,10,-1)
 const v=trip.speed
 advance(trip,5)
 assert.ok(trip.manual&&trip.speed<v&&trip.speed>v-1)
 advance(trip,10,-1)
 assert.equal(trip.speed,0)
 const at=trip.distance
 advance(trip,1)
 assert.equal(trip.distance,at)
 advance(trip,5,1)
 assert.ok(trip.speed>4)
 trip.manual=false
 advance(trip,21)
 assert.equal(trip.speed,75/3.6)
 const end=newTrip(2)
 advance(end,26,1)
 assert.ok(end.protection)
 advance(end,30,1)
 assert.deepEqual([end.distance,end.speed,doorSide(end)],[runLength,0,-1])
 assert.equal(doorSide(newTrip(3)),-1)
})
