import test from 'node:test'
import assert from 'node:assert/strict'
import {connectPresence,directLink} from '../presence-network.js'

function replace(t,key,value){
 const prior=Object.getOwnPropertyDescriptor(globalThis,key)
 Object.defineProperty(globalThis,key,{configurable:true,value})
 t.after(()=>prior?Object.defineProperty(globalThis,key,prior):delete globalThis[key])
}

const header='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'
const tcp='a=candidate:1 1 tcp 1 127.0.0.1 7 typ host tcptype active\r\n'
const udp='a=candidate:2 1 UDP 1 192.0.2.1 43210 typ srflx raddr 10.0.0.1 rport 52844\r\n'
test('the one-shot exchange keeps STUN UDP mappings and declines TCP-only or empty offers',async t=>{
 const signals=[],descriptions=[]
 let closed=0
 replace(t,'RTCPeerConnection',class{
  constructor(options){
   assert.deepEqual(options.iceServers,[{urls:'stun:stun.cloudflare.com:3478'}])
   this.iceGatheringState='complete'
  }
  setRemoteDescription(value){descriptions.push(value)}
  createAnswer(){return {type:'answer',sdp:header+tcp+udp}}
  setLocalDescription(value){this.localDescription=value}
  close(){closed++}
 })
 for(const candidates of ['',tcp,tcp+udp]){
  const link=directLink(false,value=>signals.push(value),assert.fail,assert.fail)
  t.after(link.close)
  await link.negotiate({type:'offer',sdp:header+candidates})
 }
 assert.equal(closed,2)
 assert.deepEqual(descriptions,[{type:'offer',sdp:header+udp}])
 assert.deepEqual(signals,[{type:'answer',sdp:header+udp}])
})

test('an open but stalled channel restores normal relay, resumes after a fresh reply and handles backpressure',t=>{
 t.mock.timers.enable({apis:['setInterval','setTimeout','Date'],now:5000})
 t.mock.method(performance,'now',()=>Date.now())
 const sent=[],wire=[],shown=[]
 let pc,ws,state
 replace(t,'location',new URL('https://campus.test/'))
 replace(t,'WebSocket',class{
  constructor(){ws=this;this.readyState=1;this.bufferedAmount=0}
  send(data){sent.push(JSON.parse(data))}
  close(){this.readyState=3}
 })
 replace(t,'RTCPeerConnection',class{
  constructor(){pc=this}
  close(){}
 })
 const client=connectPresence(true,(_,value)=>shown.push(value[0]),()=>{},value=>{state=value})
 t.after(client.close)
 const event=data=>ws.onmessage({data:JSON.stringify(data)})
 event({type:'welcome',id:'b',slot:1,shard:1,direct:true,peers:[{id:'a',direct:true}]})
 const channel={label:'walk',ordered:false,maxRetransmits:0,bufferedAmount:0,readyState:'open',
  send:data=>wire.push(data),close(){this.readyState='closed'}}
 pc.ondatachannel({channel})
 const tick=ms=>t.mock.timers.tick(ms)
 const incoming=data=>channel.onmessage({data})
 const frame=()=>client.frame(1,{x:Date.now()/1000,y:1,z:0},0,false)
 assert.deepEqual(wire,['?1'])
 frame()
 assert.equal(state.links,0)
 incoming('!1')
 assert.equal(state.links,1)
 tick(100);frame()
 const snapshot=sent.length
 tick(100);frame()
 assert.equal(sent.length,snapshot)
 incoming('?9')
 assert.equal(wire.at(-1),'!9')
 // Fake packet loss in both directions while readyState remains open.
 for(let i=0;i<3;i++)tick(500)
 assert.equal(channel.readyState,'open')
 assert.equal(state.links,0)
 incoming('!1')
 incoming('!2')
 incoming('!999')
 assert.equal(state.links,0)
 frame()
 tick(100);frame()
 assert.equal(sent.length,snapshot+2)
 incoming('!4')
 assert.equal(state.links,1)
 tick(100);frame()
 channel.bufferedAmount=2048
 tick(50);frame()
 assert.equal(state.links,0)
 assert.equal(sent.length,snapshot+4)
 channel.bufferedAmount=0
 tick(500)
 incoming('!5')
 assert.equal(state.links,1)
 const position=[7,1,1,2,3,4,0]
 incoming(JSON.stringify(position))
 event({type:'pose',id:'a',position})
 event({type:'pose',id:'a',position:[6,...position.slice(1)]})
 assert.deepEqual(shown,[7])
 pc.iceConnectionState='disconnected'
 pc.oniceconnectionstatechange()
 assert.equal(state.links,0)
 incoming('invalid')
 assert.equal(channel.readyState,'closed')
 const stopped=wire.length
 tick(1500)
 assert.equal(wire.length,stopped)
})
