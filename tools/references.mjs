import {report,markCount} from './measure.mjs'
// Compile public source links, not third-party photos, from the production notes.
import {mkdirSync,copyFileSync,readFileSync,writeFileSync} from 'node:fs'
import {photos} from '../photos.js'

const sections=[
 ['한봄고등학교','aerial','aerial hanbom front north gym','DEVLOG'],
 ['한봄고 본관 로비와 계단, 복도','school-lobby','school-lobby school-shelf school-stairs school-landing school-gallery school-corridor class-door','school-walk school-lobby lobby-camera school-stairs school-corridor'],
 ['본관 창틀과 현관 유리문','study-window','study-window study-side study-desks sashes school-sign east-stair entry-close','window-view school-sashes school-cladding school-threshold'],
 ['한봄고 교실과 칠판, 창가','classroom','classroom class-seat class-rear class-window class-board','classroom class-board class-rear pupil-desk'],
 ['한봄고 야외 농구장과 슛 연습','basketball','tiles apron fence','basketball court court-ratio fence-fit hoop-details february court-surface basketball-ball hoops'],
 ['한봄고 체육관과 배구 서브 연습','volleyball','gym','gym'],
 ['수원역에서 화서역까지 1호선','train','suwon-platform','line-one commuter'],
 ['화서역과 2번 승강장','hwaseo-stop','hwaseo-stop hwaseo-platform','hwaseo-stop'],
 ['스타필드 수원과 화서역 쪽 출입구','starfield','starfield starfield-entry starfield-roof','starfield'],
 ['별마당도서관 4층부터 7층까지','library','library library-stairs library-books library-sky library-landing library-top library-seat library-detail','library library-shelves library-reading'],
 ['서호육교와 경부선 전차선','seoho-bridge','seoho-bridge','rail-bridges catenary'],
 ['수원 야경과 문화유산 조명','night-gate','paldalmun paldal-north bongsudang sinpungnu school-stop','night night-windows',true],
 ['정다운 다리와 호수 야경','night-water','jeongdaun boardwalk manseok','night-water',true],
 ['야간 경기의 지붕과 그라운드','night-stadium','bigbird pitch','night-stadium',true],
 ['수원역 광장과 야간 주행','night-station','station-plaza station station-hall','night-station night-drive',true],
 ['한봄고 교문과 진입로','entrance','entrance portal gate-sign','gatehouse'],
 ['자전거 보관대와 횡단보도','cycle','cycle rack signal crossing southwest cafe','frontage parked'],
 ['본관 시계와 현관','field','field assembly clock','portico bays'],
 ['관람석과 단상 옆 계단','brick-walk','brick-walk steps','portico trees'],
 ['한봄고 농구장과 축구 골대','court-floor','court-floor court','court goalposts sports-turf'],
 ['그늘막과 남쪽 무대','shade','shade deck','shade'],
 ['웹툰창작체험관 앞 통로','webtoon','webtoon','webtoon'],
 ['동관 주차장과 보행로','east-wing','east-wing east-walk','east'],
 ['교문 동쪽 상가','corner','corner','corner'],
 ['탑동 푸른지대 골프클럽','golf','golf','golf'],
 ['권선구청고가차도','overpass','overpass','streetside'],
 ['권선로 상가','rear','rear','rear'],
 ['탑동시민농장과 학교 주변 농지','tapdong-farm','tapdong-farm school-fields','farmland'],
 ['88번 저상버스','bus','bus','bus'],
 ['권선구청과 보건소','gwonseon','gwonseon gwonseon-gate health-center','gwonseon'],
 ['탑동 거리','south','south post-office dodream','tapdong'],
 ['수원역과 AK플라자','station','station station-plaza station-hall','station'],
 ['경부선 선로','gyeongbu','gyeongbu','tracks'],
 ['수원시청','cityhall','city-hall city-hall-gate','cityhall'],
 ['화성행궁','haenggung','haenggung sinpungnu','palace'],
 ['장안문과 북옹성','janganmun','janganmun jangan-court jangan-arch','jangan'],
 ['화홍문과 수원천','hwahong','hwahong hwahong-side hwahong-north hwahong-bridge','hwahong'],
 ['화홍문 야경','night-hwahong','hwahong','hwahong',true],
 ['창룡문과 홍예의 청룡','changnyong','changnyong east-arch east-dragon','changnyong'],
 ['화서문과 서북공심돈','hwaseomun','hwaseomun gongshimdon west-arch','west-gate'],
 ['팔달산과 북쪽 성곽길','north-wall','north-wall east-wall ridge-wall fortress','ramparts'],
 ['동장대와 서장대','east-command','east-command west-command','command-posts'],
 ['수원화성 봉돈','beacon','beacon','ramparts'],
 ['팔달문','paldalmun','paldalmun','paldal'],
 ['수원월드컵경기장','bigbird','bigbird pitch','stadium'],
 ['광교산과 칠보산','paldal-view','paldal-view sirubong chilbo','ridges skyline'],
 ['광교호수공원과 만석공원','gwanggyo','gwanggyo boardwalk sindae manseok','water'],
 ['화서역 파크푸르지오','hwaseo','hwaseo','hwaseo'],
 ['지동과 수원 주택가','jidong','jidong suwon','facade'],
 ['가로수와 숲','school-stop','school-stop','trees'],
 ['거리와 차량','driving','drive','streets vehicle traffic'],
 ['주차장과 녹지','gwonseon-gate','gwonseon-gate','parcels']
]
const notes={
 'study-window':'운동장에서 찍은 사진의 창 모서리 52곳을 대조했습니다. 현관 유리 너머의 로비와 3층 창 너머의 교실을 볼 수 있습니다. 교실 층수와 위치는 추정입니다.',
 'school-lobby':'2021년 실내 사진 네 장에서 옥색 교명 벽과 책장, 금속 손잡이를 대조했습니다. 로비에서 계단과 복도를 지나 교실까지 걸을 수 있습니다. 층과 동선은 추정입니다.',
 basketball:'한봄고 운동장의 농구대 세 개를 살펴보세요. 사진에서 펜스 쪽 연습 코트와 이동식 골대를 구분했습니다. 공의 돌기와 바닥의 눈금은 참고 사진을 보고 직접 만들었습니다.',
 train:'수원역에서 광운대행 열차에 탑니다. 사진에서 확인한 311×95편성의 정면, 실내 좌석과 손잡이를 살펴보세요. C를 눌러 시점을 바꿀 수 있습니다.',
 'seoho-bridge':'화서역 남쪽에서 철로를 가로지르는 흰 아치 두 개와 그 아래 네 선로를 확인해 보세요. 케이블과 전차선 기둥 간격은 추정했습니다.',
 volleyball:'주 전광판의 화면 크기와 무대로 사진 구도를 맞췄습니다. 교내 대회와 훈련 장면의 네트와 바닥을 살펴보세요. 창 수와 조명은 추정했습니다.',
 'night-gate':'팔달문 돌벽과 단청, 화성행궁 격자문에 비치는 조명을 비교했습니다. 한봄고의 점등 상태와 도시의 창 불빛은 추정했습니다.',
 'night-hwahong':'홍예 아래의 따뜻한 조명과 수면에 비친 빛을 비교했습니다. 등기구와 물의 움직임은 추정했습니다.',
 'night-water':'신대호수 정다운 다리를 따라 구형 조명과 수면에 비친 불빛을 살펴보세요. 조명 간격과 수위는 추정했습니다.',
 'night-stadium':'수원월드컵경기장의 푸른 지붕과 입구 위 따뜻한 조명을 비교했습니다. 야간 경기가 열렸을 때의 예시입니다.',
 'night-station':'수원역 광장에서 역명과 대합실 입구를 확인해 보세요. 버스와 승용차의 야간 주행도 체험할 수 있습니다.',
 cycle:'교문 옆 작은 지붕과 바퀴 고정대, 그 너머의 승강장을 구분했습니다. 건너편에서는 편의점 옆 횡단보도와 카페, 주차 차량을 살펴보세요. 차종과 보관대 크기는 추정했습니다.',
 bus:'수원역 방면 88번의 지붕과 창, 문을 비교했습니다. 16개 정류장 순서는 경기버스정보 자료를 따랐고 차로와 시간은 추정했습니다.',
 drive:'수원 골목의 차선과 보도, 승용차의 비례를 참고했습니다. 운전할 수 있는 승용차의 외관과 번호판은 창작했습니다.',
 trees:'남쪽 담장의 나무가 드리우는 그늘과 빛이 통과하는 잎을 비교했습니다. 수종과 개별 위치, 가지는 추정했습니다.',
 parcels:'주차장의 포장과 농지, 운동장 경계를 비교했습니다. 지도에 표면 정보가 부족한 주차장에는 아스팔트를 적용했습니다.'
}
const sources=new Set(),viewpoints=new Set()
const hosts=new Set(['www.starfield.co.kr','www.heritage.go.kr','www.swcf.or.kr','www.dbdt.co.kr','www.kgnews.co.kr','www.spochoo.com','blog.naver.com','n.news.naver.com','cafe.naver.com','hanbom-h.goesw.kr','www.goegh.kr','www.enewstoday.co.kr',
 'www.suwonilbo.kr','www.kyeonggi.com','cnbnews.com','news-s.kr','www.joongboo.com','www.kyeongin.com',
 'www.m-i.kr','www.kns.tv','commons.wikimedia.org','brunch.co.kr','namu.wiki','shop1.phinf.naver.net','www.crowdpic.net','unsplash.com','www.gettyimagesbank.com'])
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const repo='https://github.com/hslcrb/thehanbom/blob/main/'
const home='https://twin.thehanbom.rhee.life/'
const dir='dist/references'
mkdirSync(dir,{recursive:true})
const cards=sections.map(([title,image,slugs,files,evening=false],i)=>{
 const entries=new Map()
 const slug=slugs.split(' ')[0]
 // A group has one lead photograph but several in-game viewpoints.
 const aliases=(evening?'야경 야간 밤 조명 20:30 ':'')+slugs.split(' ').filter(id=>photos[id]).map(id=>photos[id][0]+' '+photos[id][2]).join(' ')
 const text=notes[image]??notes[files]??notes[slug]??photos[slug][2]
 const insert=(url,label)=>{
  const u=new URL(url)
  if(!hosts.has(u.hostname)||!['https:','http:'].includes(u.protocol))return
  if(!entries.has(u.href))entries.set(u.href,label)
  sources.add(u.href)
 }
 for(const id of slugs.split(' '))if(photos[id]){
  const [name,url]=photos[id]
  insert(url,name)
  viewpoints.add(id)
 }
 let doc
 for(const f of files.split(' ')){
  const path=f==='DEVLOG'?'DEVLOG.md':'docs/'+f+'.md'
  doc??=path
  for(const [,label,url] of readFileSync(path,'utf8').matchAll(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g)){
   if(f==='DEVLOG'&&/공식 홈페이지|팔달문|광교|탑동 건물|수원시청|수원 도심|화서역|정자동|호매실|전망대|지동|골목|블루시티|뒤쪽|승하차문/.test(label))continue
   insert(url,label)
  }
 }
 if(entries.size===0)throw Error('No sources for '+title)
 copyFileSync('docs/views/'+image+'.jpg',dir+'/'+image+'.jpg')
 const links=Array.from(entries,([url,label])=>{
  const u=new URL(url)
  const by=u.host==='blog.naver.com'?u.pathname.split('/')[1]:u.host.replace(/^www\./,'')
  return '<li><a href="'+escape(url)+'" target="_blank" rel="noopener noreferrer"><span>'+escape(label)+'</span><small>'+escape(by)+' ↗</small></a></li>'
 }).join('')
 const visit=image==='school-lobby'?home+'#school-walk':image==='basketball'?home+'#basketball':image==='train'?home+'#train-front':image==='volleyball'?home+'gym/':home+(evening?'?time=20:30':'')+'#'+slug
 return '<article id="'+image+'" data-places="'+escape(aliases)+'"><a class="image" href="'+visit+'"><img loading="'+(i<2?'eager':'lazy')+'" alt="'+title+' 게임 화면" src="'+image+'.jpg"><span>'+(evening?'20시 30분 야경':'3D 탐방')+' ↗</span></a>'+
  '<div class="info"><h2>'+title+'</h2><p>'+escape(text)+'</p><a class="doc" href="'+repo+doc+'" target="_blank" rel="noopener noreferrer">제작 과정과 한계 ↗</a>'+
  '<details><summary>원문 '+entries.size+'건</summary><ul>'+links+'</ul></details></div></article>'
}).join('\n')
if(viewpoints.size!==Object.keys(photos).length)throw Error('A viewpoint is missing a source')
const html=readFileSync('tools/references.html','utf8').replaceAll('{{count}}',sources.size).replaceAll('{{groups}}',sections.length).replace('{{marks}}',markCount).replace('{{cards}}',cards)
writeFileSync(dir+'/index.html',html)
console.log('References:',sources.size,'unique source URLs for',viewpoints.size,'viewpoints')
report(dir)
