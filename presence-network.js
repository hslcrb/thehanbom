import {heartbeat,pose,samePosition,validDescription,validPose} from './presence-protocol.js'

// Exchange a bounded, complete SDP once. No separate user-supplied ICE server
// configuration or candidate relay. If ICE fails the socket is already carrying updates.
export function directLink(initiator,signal,receive,changed){
 const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
 let channel,closed=false,received=false,gathering
 const timeout=setTimeout(close,14000)
 function close(){
  if(closed)return
  closed=true
  clearTimeout(timeout)
  gathering?.()
  channel?.close()
  pc.close()
  changed()
 }
 function attach(value){
  if(channel||value.label!=='walk'||value.ordered||value.maxRetransmits!==0){value.close();return}
  channel=value
  channel.onopen=()=>{clearTimeout(timeout);changed()}
  channel.onerror=channel.onclose=close
  let count=0,t=performance.now()
  channel.onmessage=event=>{
   const now=performance.now()
   if(now-t>=1000){count=0;t=now}
   if(++count>48||typeof event.data!=='string'||event.data.length>100)return close()
   try{
    const data=JSON.parse(event.data)
    if(!validPose(data))return close()
    receive(data)
   }catch{close()}
  }
 }
 pc.onconnectionstatechange=()=>{
  if(['failed','closed','disconnected'].includes(pc.connectionState))close()
 }
 pc.ondatachannel=e=>attach(e.channel)
 async function offerOrAnswer(){
  await pc.setLocalDescription(await (initiator?pc.createOffer():pc.createAnswer()))
  if(pc.iceGatheringState!=='complete'&&!closed){
   await new Promise(resolve=>{
    const timer=setTimeout(finish,2800)
    function finish(){
     pc.onicegatheringstatechange=null
     clearTimeout(timer);resolve()
    }
    gathering=finish
    pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')finish()}
   })
  }
  if(closed)return
  const {type,sdp}=pc.localDescription
  if(validDescription(type,sdp))signal({type,sdp})
  else close()
 }
 if(initiator){
  attach(pc.createDataChannel('walk',{ordered:false,maxRetransmits:0}))
  offerOrAnswer().catch(close)
 }
 return {
  close,
  get open(){return !closed&&channel?.readyState==='open'},
  send(data){
   if(this.open&&channel.bufferedAmount<2048){
    try{channel.send(data)}catch{close()}
   }
  },
  async negotiate({type,sdp}){
   if(closed||received||!validDescription(type,sdp)||initiator!==(type==='answer'))return
   received=true
   try{
    await pc.setRemoteDescription({type,sdp})
    if(!initiator)await offerOrAnswer()
   }catch{close()}
  }
 }
}

export function connectPresence(direct,onPose,onRemove,status){
 const peers=new Map()
 let socket,me,shard,timer,watchdog,retry=0,closed=false,pong=0
 let seq=0,lastPacket,lastRelay,lastTick=0,lastRelayTime=0,links=0
 function update(){
  lastRelay=lastPacket=null
  links=Array.from(peers.values()).filter(p=>p.link?.open).length
  if(me&&!closed)status({connected:true,shard,total:peers.size+1,links,slot:me.slot,direct:me.direct})
 }
 function add({id,position,direct}){
  if(!me||peers.has(id)||id===me.id)return
  const peer={seq:0}
  peers.set(id,peer)
  peer.receive=value=>{
   if(validPose(value)&&value[0]>peer.seq&&peers.get(id)===peer){
    peer.seq=value[0]
    onPose(id,value)
   }
  }
  if(position)peer.receive(position)
  if(me.direct&&direct){
   const signal=data=>{
    if(peers.get(id)===peer&&socket?.readyState===1)socket.send(JSON.stringify({...data,to:id}))
   }
   try{peer.link=directLink(me.id<id,signal,peer.receive,update)}catch{ /* Unsupported WebRTC. */ }
  }
 }
 function remove(id){
  const peer=peers.get(id)
  peers.delete(id)
  peer?.link?.close()
  onRemove(id)
 }
 function message({data}){
  if(data==='pong'){pong=Date.now();return}
  const event=JSON.parse(data)
  const {type,id}=event
  switch(type){
   case 'welcome':
    me=event
    shard=event.shard
    retry=seq=0
    for(const peer of event.peers)add(peer)
    update()
    break
   case 'join':add(event.peer);update();break
   case 'leave':remove(id);update();break
   case 'pose':peers.get(id)?.receive(event.position);break
   case 'offer':
   case 'answer':peers.get(id)?.link?.negotiate(event);break
  }
 }
 function disconnect(){
  clearInterval(watchdog)
  if(socket){
   socket.onmessage=socket.onclose=null
   socket.close()
   socket=null
  }
  me=null
  for(const id of peers.keys())remove(id)
  if(closed)return
  status({connected:false})
  timer=setTimeout(open,Math.min(30000,1000*2**retry++)*(.8+.4*Math.random()))
 }
 function open(){
  const url=new URL('/api/presence',location.href)
  url.protocol=location.protocol==='https:'?'wss:':'ws:'
  if(direct)url.searchParams.set('direct','1')
  try{socket=new WebSocket(url)}catch{return disconnect()}
  socket.onmessage=message
  socket.onclose=disconnect
  pong=Date.now()
  watchdog=setInterval(()=>{
   if(!me||Date.now()-pong>heartbeat*3){disconnect();return}
   if(socket.readyState===1)socket.send('ping')
  },heartbeat)
 }
 open()
 return {
  close(){closed=true;clearTimeout(timer);disconnect()},
  frame(area,p,yaw,sitting){
   if(!me||socket?.readyState!==1)return
   const now=performance.now()
   if(now-lastTick<50)return
   lastTick=now
   const current=pose(++seq,area,p,yaw,sitting)
   if(!validPose(current))return
   const changed=!samePosition(current,lastPacket)
   // With a fully connected mesh the server only needs a recovery snapshot.
   // Mixed rooms continue to relay to clients without an open data channel.
   const interval=peers.size&&links===peers.size?1000:100
   const relay=!lastRelay||now-lastRelayTime>=interval&&(!samePosition(current,lastRelay)||now-lastRelayTime>=heartbeat)
   if(!relay&&(!changed||!links))return
   const data=JSON.stringify(current)
   if(links)for(const peer of peers.values())peer.link?.send(data)
   if(relay&&socket.bufferedAmount<4096){
    socket.send(data)
    lastRelay=current
    lastRelayTime=now
   }
   lastPacket=current
  }
 }
}
