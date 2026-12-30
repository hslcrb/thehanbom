import {anchors,cleanMessage,validSlot} from '../fence-data.js'

const headers={'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-Frame-Options':'DENY',
 'Strict-Transport-Security':'max-age=31536000','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow',
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}
const reply=(data,status=200,extra={})=>Response.json(data,{status,headers:{...headers,...extra}})
const error=(error,status,extra)=>reply({error},status,extra)
const maxBody=1024,tooLarge=Symbol()

async function fingerprint(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))
 return [...new Uint8Array(bytes)].map(n=>n.toString(16).padStart(2,'0')).join('')
}

async function readBody(request){
 const reader=request.body?.getReader()
 if(!reader)return null
 const buffer=new Uint8Array(maxBody)
 let size=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  if(size+value.length>maxBody){
   await reader.cancel()
   return tooLarge
  }
  buffer.set(value,size)
  size+=value.length
 }
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(buffer.subarray(0,size)))}
 catch{return null}
}

// Only the outer Worker validates SSO. Never forward user-supplied identity
// headers, credentials or arbitrary JSON into the object.
export async function fenceApi(request,env,subject){
 const {origin,pathname,search}=new URL(request.url)
 const {method,headers}=request
 if(pathname!=='/api/fence'||search)return error('bad_path',400)
 if(!['GET','POST','DELETE'].includes(method))return error('method',405,{Allow:'GET, POST, DELETE'})
 const source=headers.get('Origin'),site=headers.get('Sec-Fetch-Site')
 if((source&&source!==origin)||(site&&site!=='same-origin'&&site!=='none'))return error('forbidden',403)
 const signedIn=typeof subject==='string'&&!!subject
 let body
 if(method!=='GET'){
  if(source!==origin)return error('forbidden',403)
  if(!signedIn)return error('login',401)
  if(!/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(headers.get('Content-Type')||''))return error('media',415)
  if(Number(headers.get('Content-Length'))>maxBody)return error('too_large',413)
  const input=await readBody(request)
  if(input===tooLarge)return error('too_large',413)
  if(!input||!validSlot(input.slot))return error('invalid',400)
  const {slot,kind,color,id}=input
  if(method==='DELETE'){
   if(typeof id!=='string'||!/^[0-9a-f-]{36}$/.test(id))return error('invalid',400)
   body=JSON.stringify({slot,id})
  }else{
   const message=cleanMessage(input.message)
   if(!message||!['ribbon','lock'].includes(kind)||typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color))return error('invalid',400)
   body=JSON.stringify({slot,kind,color:color.toLowerCase(),message})
  }
 }
 try{
  const owner=signedIn?await fingerprint('hanbom:fence:v1:'+subject):''
  const wall=env.FENCE_WALL.get(env.FENCE_WALL.idFromName('campus-v1'))
  return await wall.fetch('https://fence.internal/',{method,headers:{
   'X-Fence-Owner':owner,'If-None-Match':(headers.get('If-None-Match')||'').slice(0,80)
  },body})
 }catch{return error('unavailable',503,{'Retry-After':'30'})}
}

export class FenceWall{
 constructor(ctx){
  this.store=ctx.storage
  const {sql}=this.store
  sql.exec(`CREATE TABLE IF NOT EXISTS notes(
   slot INTEGER PRIMARY KEY CHECK(slot>=0 AND slot<${anchors.length}),
   id TEXT NOT NULL UNIQUE, kind TEXT NOT NULL CHECK(kind IN ('ribbon','lock')),
   color TEXT NOT NULL, message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 80),
   owner TEXT NOT NULL
  )`)
  sql.exec('CREATE INDEX IF NOT EXISTS notes_owner ON notes(owner)')
  sql.exec('CREATE TABLE IF NOT EXISTS limits(owner TEXT PRIMARY KEY, expires INTEGER, attempts INTEGER)')
  sql.exec('CREATE TABLE IF NOT EXISTS wall(id INTEGER PRIMARY KEY, revision INTEGER)')
  sql.exec('INSERT OR IGNORE INTO wall VALUES(1,0)')
 }

 async fetch(request){
  const owner=request.headers.get('X-Fence-Owner')
  const {sql}=this.store
  if(request.method==='GET'){
   if(new URL(request.url).pathname==='/count')return reply(sql.exec('SELECT count(*) AS count FROM notes').one())
   const variant=owner?(await fingerprint('revision:'+owner)).slice(0,24):'public'
   const {revision}=sql.exec('SELECT revision FROM wall WHERE id=1').one()
   const etag='"'+variant+'-'+revision+'"'
   if(request.headers.get('If-None-Match')===etag)return new Response(null,{status:304,headers:{...headers,ETag:etag}})
   const items=sql.exec('SELECT slot,id,kind,color,message,owner=? AS mine FROM notes ORDER BY slot',owner).toArray()
   return reply({items,signedIn:!!owner},200,{ETag:etag})
  }
  if(!owner)return error('login',401)
  const note=await request.json()
  return this.store.transactionSync(()=>{
   const now=Date.now()
   sql.exec('DELETE FROM limits WHERE expires<=?',now)
   const used=sql.exec('SELECT attempts FROM limits WHERE owner=?',owner).toArray()[0]
   if(used?.attempts>=10)return error('rate',429,{'Retry-After':'60'})
   sql.exec('INSERT INTO limits VALUES(?,?,1) ON CONFLICT(owner) DO UPDATE SET attempts=attempts+1',owner,now+60000)
   if(request.method==='DELETE'){
    // Match the immutable ID as well as the slot, even when its previous
    // owner filled it again while a confirmation dialog was open.
    const deleted=sql.exec('DELETE FROM notes WHERE slot=? AND id=? AND owner=? RETURNING slot',note.slot,note.id,owner).toArray()
    if(!deleted.length)return error('not_found',404)
   }else{
    if(sql.exec('SELECT count(*) AS n FROM notes WHERE owner=?',owner).one().n>=12)return error('quota',409)
    const saved=sql.exec('INSERT OR IGNORE INTO notes VALUES(?,?,?,?,?,?) RETURNING slot',
     note.slot,crypto.randomUUID(),note.kind,note.color,note.message,owner).toArray()
    if(!saved.length)return error('occupied',409)
   }
   sql.exec('UPDATE wall SET revision=revision+1 WHERE id=1')
   return reply({ok:true},request.method==='DELETE'?200:201)
  })
 }
}
