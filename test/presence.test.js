import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {Scene,PerspectiveCamera,Vector3} from 'three'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {areas,pose,validPose,validDescription,maxPeople,maxDirect,walkSpeed} from '../presence-protocol.js'
import {avatars,meetingSpot} from '../presence-avatars.js'
import {landmarkCollision} from '../places.js'

const point={x:3.711,y:1.73,z:4}
test('walking speed, indexed spawn points and bounded snapshots',()=>{
 assert.equal(walkSpeed,4.2)
 const spots=Array.from({length:maxPeople},(_,i)=>meetingSpot(i))
 for(const [i,[x,z,angle]] of spots.entries()){
  assert.ok(!landmarkCollision(x,z))
  assert.ok(validPose(pose(i+1,areas.city,{x,y:30,z},angle)))
  for(const [u,v] of spots.slice(i+1))assert.ok(Math.hypot(x-u,z-v)>.78)
 }
 const packet=pose(1,areas.city,point,19*Math.PI)
 assert.deepEqual(packet.slice(1,5),[1,371,173,400])
 assert.ok(validPose(packet))
 assert.ok(!validPose([...packet,'echo']))
 for(const bad of [null,'',{},[1,1,1],[-1,1,3,4,5,6,0],[2,1,Infinity,6,1,0,0],
  [1,0,1,1,1,1,0],[2,1,1,1,1,1,99],[1,6,0,0,0,0,0],[1,2,0,999999,0,0,1]])assert.equal(validPose(bad),false)
 assert.deepEqual(pose(4,areas.spectator,point,1),[4,0,0,0,0,0,0])
})

test('visitors are instanced, interpolate between samples and vanish across scene changes',()=>{
 const remote=avatars(),scene=new Scene(),camera=new PerspectiveCamera()
 camera.position.set(0,1.73,0)
 const set=x=>remote.update('137aad',pose(1,areas.city,{...point,x},0))
 set(1)
 remote.frame(scene,areas.city,camera,.1)
 const [body,face]=scene.children[0].children
 assert.ok(body.count>0&&face.count>0)
 const at=()=>new Vector3().fromArray(body.instanceMatrix.array,12).x
 assert.equal(at(),1)
 set(2)
 remote.frame(scene,areas.city,camera,.03)
 assert.ok(at()>1&&at()<2)
 remote.frame(scene,areas.gym,camera,.1)
 assert.equal(scene.children.length,0)
 remote.frame(scene,areas.city,camera,.1)
 remote.remove('137aad')
 remote.frame(scene,areas.city,camera,.1)
 assert.equal(scene.children.length,0)
})

const sdp='v=0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n'
test('negotiation rejects media, multiple channels, unexpected types and oversize SDP',()=>{
 assert.ok(validDescription('offer',sdp))
 for(const input of [sdp+sdp,sdp+'m=audio 9 RTP/AVP 0',sdp+'a'.repeat(7000)])assert.ok(!validDescription('offer',input))
 assert.ok(!validDescription('candidate',sdp))
})

const origin='https://campus.test'
async function room(t){
 const mf=new Miniflare(convertV4MiniflareOptions({cf:false,
  compatibilityDate:'2026-01-01',
  modules:[
   {type:'ESModule',path:'entry.js',contents:`
    import {handlePresence} from './worker/presence.js'
    export {PresenceRoom} from './worker/presence.js'
    export default {fetch:handlePresence}`},
   {type:'ESModule',path:'worker/presence.js'},
   {type:'ESModule',path:'presence-protocol.js'}
  ],
  durableObjects:{PRESENCE:{className:'PresenceRoom',useSQLite:true}}
 }))
 t.after(()=>mf.dispose())
 const dispatch=(direct,headers)=>mf.dispatchFetch(origin+'/api/presence?direct='+Number(direct),{headers})
 const connect=async direct=>{
  const response=await dispatch(direct,{Upgrade:'websocket',Origin:origin})
  assert.equal(response.status,101)
  const socket=response.webSocket
  const read=async()=>JSON.parse((await once(socket,'message'))[0].data)
  const promise=read()
  socket.accept()
  const welcome=await promise
  t.after(()=>socket.close())
  return {socket,read,welcome}
 }
 return {dispatch,connect}
}

test('real Durable Object upgrade, snapshot, relay, leave and rate policy',{timeout:15000},async t=>{
 const {connect,dispatch}=await room(t)
 assert.equal((await dispatch(false,{})).status,426)
 assert.equal((await dispatch(false,{Upgrade:'websocket',Origin:origin+'.evil'})).status,403)
 const a=await connect(false)
 assert.equal(a.welcome.shard,1)
 assert.deepEqual(a.welcome.peers,[])
 const position=pose(1,areas.city,point,0)
 a.socket.send(JSON.stringify(position))
 const ack=once(a.socket,'message')
 a.socket.send('ping')
 assert.equal((await ack)[0].data,'pong')
 const join=a.read(),b=await connect(true)
 assert.equal((await join).peer.id,b.welcome.id)
 assert.deepEqual(b.welcome.peers[0],{id:a.welcome.id,direct:false,position})
 const received=b.read(),changed=pose(2,areas.city,point,1)
 a.socket.send(JSON.stringify(changed))
 assert.deepEqual(await received,{type:'pose',id:a.welcome.id,position:changed})
 const leave=b.read(),closed=once(a.socket,'close')
 a.socket.send(JSON.stringify(changed))
 assert.equal((await closed)[0].code,1008)
 assert.deepEqual(await leave,{type:'leave',id:a.welcome.id})
 const overflow=once(b.socket,'close')
 for(let i=1;i<=40;i++)b.socket.send(JSON.stringify(pose(i,areas.city,point,0)))
 assert.equal((await overflow)[0].code,1008)
})

test('direct signalling is peer-specific, opt-in only, capped and bound to server identity',{timeout:15000},async t=>{
 const {connect}=await room(t)
 const a=await connect(true),b=await connect(true)
 const [offerer,answerer]=a.welcome.id<b.welcome.id?[a,b]:[b,a]
 const received=answerer.read()
 offerer.socket.send(JSON.stringify({id:'forged',to:answerer.welcome.id,type:'offer',sdp,extra:true}))
 assert.deepEqual(await received,{id:offerer.welcome.id,type:'offer',sdp})
 const c=await connect(false)
 const denied=once(c.socket,'close')
 c.socket.send(JSON.stringify({to:a.welcome.id,type:'answer',sdp}))
 assert.equal((await denied)[0].code,1008)
 for(let i=2;i<=maxDirect;i++)assert.equal((await connect(true)).welcome.direct,i<maxDirect)
})
