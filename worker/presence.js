import {heartbeat,maxPeople,maxDirect,validDescription,validPose} from '../presence-protocol.js'

const unavailable=()=>new Response('Room full',{status:503,headers:{'Retry-After':'15'}})
export async function handlePresence(request,env){
 const url=new URL(request.url)
 if(request.method!=='GET'||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426})
 if(request.headers.get('Origin')!==url.origin)return new Response(null,{status:403})
 // Remove credentials before crossing the boundary to the ephemeral room.
 const direct=url.searchParams.get('direct')==='1'
 for(let shard=1;shard<=4;shard++){
  const id=env.PRESENCE.idFromName('suwon-v1-'+shard)
  const response=await env.PRESENCE.get(id).fetch('https://room.local/'+shard+'?direct='+Number(direct),
   {headers:{Upgrade:'websocket'}})
  if(response.status!==503)return response
 }
 return unavailable()
}

function send(socket,message){
 try{socket.send(message)}catch{ /* A close event removes the peer. */ }
}
function summary({id,direct,position}){return {id,direct,position}}

// No database writes. WebSocket attachments retain just enough state to recover
// the current room when a quiet Durable Object wakes from hibernation.
export class PresenceRoom{
 constructor(ctx){
  this.ctx=ctx
  this.members=new Map()
  for(const socket of ctx.getWebSockets()){
   const member=socket.deserializeAttachment()
   if(member)this.members.set(member.id,{socket,member})
  }
 }
 broadcast(except,message){
  const data=JSON.stringify(message)
  for(const {socket,member} of this.members.values())if(member.id!==except)send(socket,data)
 }
 prune(now){
  for(const {socket,member} of this.members.values())if(now-member.seen>heartbeat*5)this.drop(socket,1001)
 }
 fetch(request){
  const now=Date.now()
  this.prune(now)
  if(this.members.size>=maxPeople)return unavailable()
  const url=new URL(request.url),peers=Array.from(this.members.values(),({member})=>summary(member))
  const id=crypto.randomUUID()
  const occupied=new Set(Array.from(this.members.values(),({member})=>member.slot))
  let slot=0
  while(occupied.has(slot))slot++
  const direct=url.searchParams.get('direct')==='1'&&peers.filter(p=>p.direct).length<maxDirect
  const [client,socket]=Object.values(new WebSocketPair())
  const member={id,direct,slot,position:null,seen:now,window:now,count:0,signals:0,signalWindow:now}
  this.ctx.acceptWebSocket(socket,[id])
  socket.serializeAttachment(member)
  this.members.set(id,{socket,member})
  send(socket,JSON.stringify({type:'welcome',id,direct,slot,shard:Number(url.pathname.slice(1)),peers}))
  this.broadcast(id,{type:'join',peer:summary(member)})
  return new Response(null,{status:101,webSocket:client})
 }
 webSocketMessage(socket,raw){
  const id=this.ctx.getTags(socket)[0],entry=this.members.get(id)
  if(!entry)return
  const member=entry.member,now=Date.now()
  if(typeof raw!=='string'||raw.length>7168)return this.drop(socket,1009)
  if(now-member.window>=1000){member.window=now;member.count=0}
  if(++member.count>25)return this.drop(socket,1008)
  member.seen=now
  if(raw==='ping'){
   this.prune(now)
   send(socket,'pong')
  }else{
   let data
   try{data=JSON.parse(raw)}catch{return this.drop(socket,1007)}
   if(validPose(data)){
    if(data[0]<=(member.position?.[0]??0))return this.drop(socket,1008)
    member.position=data
    this.broadcast(id,{type:'pose',id,position:data})
   }else if(member.direct&&validDescription(data?.type,data?.sdp)){
    // Only the lower UUID initiates. Never relay caller-supplied identity or extra fields.
    if(now-member.signalWindow>=30000){member.signals=0;member.signalWindow=now}
    if(++member.signals>12)return this.drop(socket,1008)
    const peer=this.members.get(data.to)
    if(peer?.member.direct&&id!==data.to&&(id<data.to)===(data.type==='offer')){
     send(peer.socket,JSON.stringify({type:data.type,id,sdp:data.sdp}))
    }
   }else return this.drop(socket,1008)
  }
  socket.serializeAttachment(member)
 }
 drop(socket,code){
  const id=this.ctx.getTags(socket)[0]
  if(!this.members.delete(id))return
  socket.serializeAttachment(null)
  try{socket.close(code,'')}catch{ /* Already closed. */ }
  this.broadcast(id,{type:'leave',id})
 }
 webSocketClose(socket){this.drop(socket,1000)}
 webSocketError(socket){this.drop(socket,1011)}
}
