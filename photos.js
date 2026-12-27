// The source pages open only when requested. No third-party thumbnails or scripts.
const blog=(author,post)=>'https://blog.naver.com/'+author+'/'+post
const news=(publisher,story)=>'https://n.news.naver.com/mnews/article/'+publisher+'/'+story
export const photos={
 'east-wing':['동관 기둥과 주차면',blog('morning_ginger','223145465371'),'운동장 쪽 주차면, 기둥의 황흑 사선과 천장 패널을 참고했습니다. 주차장 길이, 기둥 간격과 차량 배치는 추정했습니다.'],
 'east-walk':['필로티 아래 보행로',blog('terning','223132279470'),'원형 난간을 따라 걸으며 보행로 위 천장과 유도블록을 살펴보세요. 2023년의 사진에서 보이지 않는 북쪽 끝부분은 추정했습니다.'],
 'tapdong-farm':['탑동시민농장 전경',news('008','0004209581'),'농장 안내도와 항공사진으로 텃밭과 꽃밭을 배치했습니다. 세부 경계와 작물은 추정했습니다.'],
 'school-fields':['탑동 경작지와 작물',blog('suwonloves','223453650216'),'학교 인근 농지의 이랑은 지도에서 얻은 농지 윤곽 안에 배치했습니다. 작물은 탑동시민농장의 모습도 참고했고 비닐하우스 수는 추정했습니다.'],
 corner:['교문 동쪽 상가',blog('morning_ginger','223145465371'),'교문 너머 상가의 회색 석재와 유리창, 편의점을 참고했습니다. 실제 주소와 건축면적을 바탕으로 배치하고 벽 길이와 출입구 폭을 추정했습니다.'],
 gyeongbu:['수원역과 화서역 사이',blog('joltek','222210353632'),'나란히 달리는 경부선의 지상 선로를 지도에서 추출했습니다. 자갈과 침목을 사진과 비교했습니다. 철도 교량과 전차선, 운행 차량은 생략했습니다.'],
 gwonseon:['권선구청 부설 주차장',blog('suwon_sudc','222595045076'),'정문에서 청사로 이어지는 중앙 화단과 양쪽 주차장을 살펴보세요. 주차선과 차양 개수, 차량 위치는 추정했습니다.'],
 'gwonseon-gate':['권선구청 현관',blog('legorilla','224207541466'),'현관 양옆의 노란 벽과 돌출된 덮개, 띠창을 반영했습니다. 건물 높이와 뒷면은 추정했습니다.'],
 'health-center':['권선구보건소 입구',blog('flying_yy','223383551757'),'붉은 창틀과 출입구 기둥, 2층 난간을 확인했습니다. 주차장 조경과 옥상 설비는 단순화했습니다.'],
 jidong:['노을빛전망대에서 본 지동',blog('kiy8915','220023239623'),'주택의 낮은 옥상과 뒤편 아파트의 높이 차이를 살펴보세요. Overture Maps에서 건물 윤곽을 추가했습니다. 개별 높이와 옥상 색, 계단실은 추정값입니다.'],
 hwaseo:['화서역 파크푸르지오',blog('hs01e','224485479091'),'14개 동의 높이와 지상층 수는 지도 기록을 따랐습니다. 흰 수직 띠와 청록색 창을 사진에서 확인했습니다. 창의 너비와 옥탑 모양은 추정했습니다.'],
 hanbom:['학교 공식 전경','https://hanbom-h.goesw.kr/upload/hanbom-h/widg/img_241074aa-ad94-4e7e-ab13-2a4cce7d87a1cdcaf9150c3661542401.png',
  '본관의 붉은 계단 모양과 오른쪽 교명, 파란 농구장을 비교해 보세요. 운동장 지면과 별동의 색은 촬영 연도에 따라 다릅니다.'],
 aerial:['한봄고 항공사진',news('666','0000107977'),'본관과 동관 모서리 등 13개 지점을 기준으로 시선을 맞췄습니다. 체육관 본체는 지도의 윤곽에 맞췄습니다. 옆 건물의 폭과 동관의 깊이는 추정했습니다.'],
 front:['본관의 시계와 현관',blog('ainnet','221686599821'),'창문 사이의 시계와 입구 아치를 확인할 수 있습니다. 창문 간격과 현관의 깊이는 사진에서 추정했습니다.'],
 north:['본관 뒤편',blog('sunmiplusyou','222423240969'),'붉은 띠 위의 흰 교명과 두 개의 유리 계단실을 살펴보세요. 나무에 가려진 저층 창문은 위층의 배열을 따랐습니다.'],
 entrance:['한봄고 교문',blog('com2636','222886061804'),'회색 돌기둥과 맞은편 건물이 보입니다. 출입구의 위치와 폭은 추정했습니다.'],
 court:['농구장 옆 보행로',blog('amicusmin','223635970686'),'녹색 펜스와 보행로 사이의 간격, 파란 코트와 본관의 위치를 비교할 수 있습니다.'],
 gym:['체육관과 농구장',blog('morning_ginger','223145465371'),'체육관 위쪽의 긴 세로 창과 흰 농구대가 보입니다. 창살의 수와 수납문은 단순화했습니다.'],
 station:['수원역과 AK플라자 전경',news('421','0001765204'),'유리 외벽의 곡선과 상가의 위치를 확인할 수 있습니다. 사진 촬영 뒤 일부 시설이 바뀌었습니다.'],
 'station-plaza':['수원역 정면',blog('dino5730','222341346657'),'동쪽 출입구의 유리 차양과 기둥을 비교해 보세요. 계단 수와 경사는 추정했습니다.'],
 'station-hall':['대합실 채광창과 상층 회랑',blog('stculture09','224430427588'),'타원형 천장과 회랑을 참고했습니다. 점포와 내부 동선은 간략하게 구성했습니다.'],
 paldalmun:['팔달문과 돌계단',blog('lkh21040','224434525536'),'기단과 돌계단을 확인할 수 있습니다. 기와의 모양과 단청은 단순화했습니다.'],
 haenggung:['화성행궁길 전경',blog('summit1416','60201731285'),'행각과 여러 마당의 배치를 비교해 보세요. 건물 높이와 처마 깊이는 추정값입니다.'],
 sinpungnu:['신풍루 정면',blog('teamjiyu','224424022853'),'문 중앙의 태극과 양옆 통로, 난간을 참고했습니다. 내부 출입 가능 범위는 실제와 다릅니다.'],
 bigbird:['경기장 항공 전경',blog('shinyhyonae300','223902913073'),'두 지붕의 서로 다른 길이와 윤곽을 비교해 보세요. 지붕의 높이와 지지 구조는 추정했습니다.'],
 pitch:['잔디에서 본 관중석',blog('minai01','222284001088'),'지붕 아래 철골 구조와 관중석의 배색을 참고했습니다. 좌석 수는 실제와 다릅니다.'],
 manseok:['만석거와 아파트',blog('suwonloves','222995260398'),'지도에서 호안 윤곽을 가져왔습니다. 주변 아파트와 나무는 지도와 토지 피복에 따라 배치했습니다.'],
 gwanggyo:['원천호수 전경',blog('kangllee','223030630668'),'호수의 가장자리와 주변 건물의 배치를 살펴보세요. 개별 건물의 높이와 수위는 추정했습니다.'],
 boardwalk:['광교호수공원 산책로',blog('ewanblue','110163890227'),'호숫가 산책로와 수목을 비교할 수 있습니다. 보행교의 높이와 난간은 단순화했습니다.'],
 sindae:['신대호수의 굽은 다리',blog('ansuk6531','222023093220'),'산책교가 굽어지는 구간을 살펴보세요. 교량의 폭과 수면 높이는 추정했습니다.'],
 'city-hall':['수원시청 청사',news('421','0000587141'),'본관의 띠창 너머로 유리 별관과 두 건물을 잇는 통로가 보입니다. 층고와 옥상 설비는 사진 비례로 잡았습니다.'],
 'city-hall-gate':['효원로 쪽 정문',blog('fordahye','221581438497'),'출입구의 석재 표찰과 주차 관제기, 정면 현판을 비교할 수 있습니다. 화단과 나무의 위치는 추정했습니다.'],
 'school-stop':['한봄고 앞 버스 정류장과 교문',blog('didzhxld','222396246852'),'교문 서쪽의 얕은 곡면 지붕과 가로등을 참고했습니다. 정류장 위치는 지도에서 가져오고, 지붕 폭과 벤치는 추정했습니다.'],
 south:['운동장에서 본 탑동',blog('pgj5987','222411569454'),'아치형 천막 뒤로 서수원우체국과 한국전력공사 건물이 보입니다. 차양 크기와 잔디가 닳은 위치는 사진에서 추정했습니다.'],
 'post-office':['서수원우체국 전경',blog('csy9495','222627580932'),'흰색 건물의 띠창과 세로 유리 벽, 옥상 태양광 패널을 확인할 수 있습니다. 낮은 동과 캐노피는 일부 단순화했습니다.'],
 dodream:['기후변화체험교육관 입구',blog('kma_131','221151441119'),'주황색·황색 패널과 수직 정원을 참고했습니다. 앞마당의 보행로와 지붕 형태에는 추정이 들어갔습니다.'],
 suwon:['수원 도심 항공사진',blog('goodjcs','221074916154'),'시가지와 녹지의 경계를 비교해 보세요. 위성 영상은 10m, 지형 높이는 40m 간격으로 표시합니다.']
}

export function referencePanel(spots,jump){
 const panel=document.querySelector('#references')
 const source=document.querySelector('#source-link')
 const control=document.querySelector('#reference')
 const list=document.querySelector('#source-place')
 for(const [name,slug] of spots)list.add(new Option(name,slug))
 function render(){
  const [name,url,detail]=photos[list.value]
  source.href=url
  source.textContent=name+' ↗'
  document.querySelector('#observed').textContent=detail
 }
 control.onclick=()=>{
  const id=location.hash.slice(1)
  list.value=Object.hasOwn(photos,id)?id:'hanbom'
  render()
  panel.showModal()
 }
 list.onchange=render
 document.querySelector('#view-source').onclick=()=>{
  panel.close()
  jump(list.selectedIndex)
 }
}
