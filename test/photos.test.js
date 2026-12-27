import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spots} from '../places.js'
import {photos} from '../photos.js'

test('every camera has an explicit source, caption and perspective notes',()=>{
 assert.equal(Object.keys(photos).length,spots.length)
 for(const [,slug] of spots){
  const [caption,href,note]=photos[slug]
  assert.ok(caption&&note,slug)
  const u=new URL(href)
  assert.equal(u.protocol,'https:')
  if(slug==='school-sign'){
   // The September match photo on Misa Gangbyeon Middle School's site
   // resolves the shield and raised lettering on the opposite building.
   assert.equal(u.href,'https://www.goegh.kr/msgb-m/na/ntt/selectNttInfo.do?mi=3255&nttSn=1235686')
  }else{
   assert.ok(['hanbom-h.goesw.kr','blog.naver.com','n.news.naver.com'].includes(u.host),slug)
  }
 }
})
