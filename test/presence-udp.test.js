import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {createSocket} from 'node:dgram'
import {networkInterfaces} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {directLink} from '../presence-network.js'

// Opt in on a machine with native libwebrtc. All four UDP listeners use
// loopback and ephemeral ports. No public STUN, system NAT or firewall changes.
const host='127.0.0.1',magic=0x2112a442
async function listener(t){
 const socket=createSocket('udp4')
 socket.bind(0,host)
 await once(socket,'listening')
 t.after(()=>socket.close())
 return socket
}
async function mapping(t){
 const stun=await listener(t),outside=await listener(t)
 const local=Object.values(networkInterfaces()).flat().map(item=>item.address)
 const state={outside,port:outside.address().port,url:'stun:'+host+':'+stun.address().port,
  inside:null,allow:null,blocked:0,forwarded:0}
 // Minimal STUN Binding Success with XOR-MAPPED-ADDRESS for this client.
 stun.on('message',(request,from)=>{
  if(!local.includes(from.address)||request.length<20||request.readUInt16BE(0)!==1||
     request.readUInt32BE(4)!==magic)return
  if(state.inside&&!sameEndpoint(from,state.inside))return
  state.inside=from
  const response=Buffer.alloc(32)
  response.writeUInt16BE(0x101,0)
  response.writeUInt16BE(12,2)
  request.copy(response,4,4,20)
  response.writeUInt16BE(0x20,20)
  response.writeUInt16BE(8,22)
  response.writeUInt16BE(1,24)
  response.writeUInt16BE(state.port^(magic>>>16),26)
  response.writeUInt32BE(0x7f000001^magic,28)
  stun.send(response,from.port,from.address)
 })
 return state
}
function sameEndpoint(a,b){return a?.port===b.port&&a.address===b.address}
async function until(predicate,ms){
 const deadline=performance.now()+ms
 while(!await predicate()){
  assert.ok(performance.now()<deadline,'timed out waiting for the expected transport state')
  await wait(20)
 }
}

test('native ICE punches two simulated address/port filters, detects a UDP blackout and resumes',{
 skip:process.env.PRESENCE_NATIVE!=='1'&&'see docs/realtime.md for the optional libwebrtc test',timeout:25000
},async t=>{
 const wrtc=createRequire(import.meta.url)('@roamhq/wrtc')
 const nat=await Promise.all([mapping(t),mapping(t)])
 let blackout=false
 for(const [i,dst] of nat.entries()){
  const src=nat[1-i]
  // Each outgoing datagram opens the source filter only to its exact
  // destination. Forward from the mapped port once both sides have sent.
  dst.outside.on('message',(data,from)=>{
   if(!src.inside||!sameEndpoint(from,src.inside))return
   src.allow=dst.outside.address()
   if(!sameEndpoint(dst.allow,src.outside.address())){dst.blocked++;return}
   if(blackout)return
   src.outside.send(data,dst.inside.port,dst.inside.address)
   dst.forwarded++
  })
 }
 const pcs=[],received=[0,0]
 const prior=globalThis.RTCPeerConnection
 globalThis.RTCPeerConnection=class extends wrtc.RTCPeerConnection{
  constructor(){super({iceServers:[{urls:nat[pcs.length].url}]});pcs.push(this)}
 }
 const peers=[0,1].map(i=>directLink(i===0,({type,sdp})=>{
  // Disallow same-host shortcuts. Exchange only the mapped UDP endpoint.
  const lines=sdp.split('\r\n').filter(line=>!line.startsWith('a=candidate:')||
   line.includes(' '+host+' '+nat[i].port+' typ srflx '))
  peers[1-i].negotiate({type,sdp:lines.join('\r\n')})
 },()=>received[i]++,()=>{}))
 t.after(()=>{
  peers.forEach(p=>p.close())
  if(prior)globalThis.RTCPeerConnection=prior
  else delete globalThis.RTCPeerConnection
 })
 await until(()=>peers.every(p=>p.open),14500)
 // The first data ping can precede libwebrtc's next ICE stats snapshot.
 // Require both peers' nominated pairs, without assuming a reporting order.
 await until(async()=>{
  const reports=await Promise.all(pcs.map(pc=>pc.getStats()))
  return reports.length===2&&reports.every(stats=>{
   const selected=[...stats.values()].find(pair=>pair.type==='candidate-pair'&&pair.nominated&&pair.state==='succeeded')
   if(!selected)return false
   for(const id of [selected.localCandidateId,selected.remoteCandidateId]){
    const candidate=stats.get(id)
    if(!candidate)return false
    assert.equal(candidate.protocol,'udp')
    assert.equal(candidate.candidateType,'srflx')
   }
   return true
  })
 },2000)
 assert.ok(nat.some(entry=>entry.blocked>0))
 assert.ok(nat.every(entry=>entry.forwarded>0))
 for(let seq=1;seq<=8;seq++){
  peers.forEach(p=>p.send(JSON.stringify([seq,1,seq*21,173,400,0,0])))
  await wait(55)
 }
 await until(()=>received.every(n=>n===8),1000)
 t.diagnostic('srflx ↔ srflx UDP, blocked before reciprocal send: '+nat.reduce((sum,m)=>sum+m.blocked,0)+', positions: '+received.join(' + '))
 blackout=true
 await until(()=>peers.every(p=>!p.open),2600)
 assert.ok(pcs.every(pc=>pc.connectionState==='connected'))
 blackout=false
 await until(()=>peers.every(p=>p.open),3300)
 peers.forEach(p=>p.send('[9,1,189,173,400,0,0]'))
 await until(()=>received.every(n=>n===9),1000)
})
