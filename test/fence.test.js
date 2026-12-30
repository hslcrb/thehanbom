import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {mkdirSync,mkdtempSync,rmSync} from 'node:fs'
import {Miniflare,convertV4MiniflareOptions} from 'miniflare'
import {anchors,cleanMessage,validSlot} from '../fence-data.js'
import {fenceApi} from '../worker/fence.js'

test('each persistent slot is a real picket or wire crossing, with no overlap',()=>{
 const seen=new Set()
 for(const {slot,x,y,z,area} of anchors){
  assert(validSlot(slot))
  assert(!seen.has([x,y,z].join()))
  seen.add([x,y,z].join())
  const integer=n=>assert(Math.abs(n-Math.round(n))<1e-6)
  if(area==='south'){
   assert((x>=-55&&x<50)||(x>61&&x<62))
   integer((x*6-1)/2)
   assert.equal(z,63.2)
  }else if(area==='east'){
   assert.equal(x,62)
   integer((63.2-z)*6)
  }else{
   assert.equal(x,31)
   for(const sign of [-1,1])integer((z-17.5+sign*y/1.18)/.151)
   assert(Math.abs(z-2.5-Math.round((z-2.5)/5)*5)>.21)
  }
 }
 assert.equal(seen.size,539)
})

const origin='https://twin.example'
const url=origin+'/api/fence'
const headers={Origin:origin,'Content-Type':'application/json'}
const note={slot:12,kind:'ribbon',color:'#83cdf2',message:'함께 걸었던 길'}
test('reject cross-site writes, spoofed identity, malformed and oversized notes before storage',async()=>{
 const send=(data,options={},subject='alice')=>fenceApi(new Request(url,{method:'POST',headers,body:JSON.stringify(data),...options}),{},subject)
 assert.equal((await send(note,{headers:{...headers,'X-Fence-Owner':'alice'}},null)).status,401)
 for(const h of [{},{...headers,Origin:'https://other.example'},{...headers,'Sec-Fetch-Site':'cross-site'}])
  assert.equal((await send(note,{headers:h})).status,403)
 assert.equal((await send(note,{headers:{Origin:origin}})).status,415)
 assert.equal((await send(note,{body:'{'})).status,400)
 assert.equal((await send(note,{body:'a'.repeat(1025)})).status,413)
 for(const patch of [{slot:'12'},{slot:1.5},{slot:-1},{slot:539},{kind:'paper'},{color:'red'},{message:null},{message:'💚'.repeat(81)}])
  assert.equal((await send({...note,...patch})).status,400)
 for(const s of ['\u200b','a\nb','a\u202eb','https://other.example','010-1234-5678','name@example.com'])
  assert.equal(cleanMessage(s),null)
 assert.equal(cleanMessage('💙'.repeat(80)).length,160)
})

test('SQLite fence keeps the first note through restart and restricts deletion to its owner',async t=>{
 mkdirSync('.wrangler',{recursive:true})
 const state=mkdtempSync(join('.wrangler','fence-test-'))
 const boot=()=>new Miniflare(convertV4MiniflareOptions({
  modules:[{type:"ESModule",path:"test-fence.js",contents:`import {fenceApi,FenceWall} from './worker/fence.js';
   export {FenceWall};
   export default {fetch(r,env){return fenceApi(r,env,r.headers.get('mock-user'))}}`,
  },{type:'ESModule',path:'worker/fence.js'},{type:'ESModule',path:'fence-data.js'}],cf:false,
  compatibilityDate:'2026-01-01',resourcePersistencePath:state,
  durableObjects:{FENCE_WALL:{className:'FenceWall',useSQLite:true}}
 }))
 let runtime=boot()
 t.after(async()=>{await runtime.dispose();rmSync(state,{recursive:true,force:true})})
 function send(user,body,method='POST',extra={}){
  return runtime.dispatchFetch(url,{method,body:JSON.stringify(body),headers:{...headers,'mock-user':user,...extra}})
 }
 const read=(who='',extra={})=>send(who,undefined,'GET',extra)
 const race=await Promise.all([send('alice',note),send('alice',{...note,message:'나중에 쓴 글'})])
 assert.deepEqual(race.map(r=>r.status).sort(),[201,409])
 const res=await read('alice')
 const {items}=await res.json()
 assert.equal(items.length,1)
 assert.equal(items[0].mine,1)
 assert(!Object.hasOwn(items[0],'owner'))
 const tag={'If-None-Match':res.headers.get('ETag')}
 assert.equal((await read('alice',tag)).status,304)
 assert.equal((await read('bob',tag)).status,200)
 await runtime.dispose()
 runtime=boot()
 const visible=await (await read()).json()
 assert.equal(visible.items.length,1)
 assert.equal(visible.items[0].mine,0)
 const {slot,id}=visible.items[0]
 const remove=who=>send(who,{slot,id},'DELETE',{'X-Fence-Owner':'alice'})
 assert.equal((await remove('bob')).status,404)
 assert.equal((await remove('alice')).status,200)
 assert.equal((await send('alice',{...note,kind:'lock'})).status,201)
 assert.equal((await remove('alice')).status,404)
 assert.equal((await (await read('alice',tag)).json()).items[0].kind,'lock')
 for(let n=0;n<10;n++)assert.equal((await send('spam',note)).status,409)
 assert.equal((await send('spam',note)).status,429)
})
