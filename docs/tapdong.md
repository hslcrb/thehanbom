# 한봄고 맞은편 공공시설 네 곳

| [학교 운동장](https://twin.thehanbom.rhee.life/#south) | [학교 앞 정류장](https://twin.thehanbom.rhee.life/#school-stop) |
|---|---|
| ![운동장 차양과 건너편 탑동](views/south.jpg) | ![정류장과 교문](views/school-stop.jpg) |
| [서수원우체국](https://twin.thehanbom.rhee.life/#post-office) | [기후변화체험교육관](https://twin.thehanbom.rhee.life/#dodream) |
| ![우체국 앞마당](views/post-office.jpg) | ![두드림](views/dodream.jpg) |

위 이미지는 웹 탐방의 실행 화면이다.

[한봄고 운동장에서 남쪽을 본 사진](https://blog.naver.com/pgj5987/222411569454)에서 왼쪽의 우체국과 무대 지붕 위로 보이는 한국전력 건물을 확인했다. 두 건물의 방향과 창 배열을 가까이서 찍은 사진과 대조했다. 아래 표의 지도 링크는 각 건물의 바닥 외곽선이다. 원본 지도 자료는 [© OpenStreetMap 기여자, ODbL 1.0](https://www.openstreetmap.org/copyright)에서 왔다.

| 시설과 지도 | 사진으로 확인한 형태 | 모델에서 추정한 부분 |
| --- | --- | --- |
| [서수원우체국·경인지방우정청](https://www.openstreetmap.org/way/471670541) | [주차장 전경](https://commons.wikimedia.org/wiki/File:Gyeongin_regional_communications_office_and_Seosuwon_Post_office.JPG), [북측 외장](https://blog.naver.com/csy9495/222627580932), [옥상과 청사 글자](https://blog.naver.com/kanazuri23/223819933230)에서 높은 흰색 본동과 낮은 회색 익동, 모서리를 감싸는 연속창, 세로 틈창과 차양을 확인했다. | 본동 벽체 높이 약 31 m, 뒤쪽 창 배열과 옥상 설비 배치, 익동의 경사 지붕 단면 |
| [한국전력공사](https://www.openstreetmap.org/way/302048380) | [주차장 쪽 사진](https://cafe.naver.com/allfm01/57843)과 학교 운동장에서 본 모습에서 흰색 계단실, 좁은 발코니 열, 우측 청색 유리와 위가 뚫린 지붕틀이 일치한다. [두드림에서 본 측면](https://blog.naver.com/stardw0124/222805764874)에도 푸른 유리와 수평 차양이 보인다. | 옥상틀 높이 약 21 m, 반대쪽 출입부와 주차선 간격 |
| [한국산업인력공단](https://www.openstreetmap.org/way/302048381) | [진입로와 시험장](https://blog.naver.com/didzhxld/222396246852), [정면 전경](https://blog.naver.com/cys3369/221257837545), [유리 외벽과 간판](https://blog.naver.com/80wind/222777039096)에서 왼편의 각진 유리실, 낮은 아치 차양과 세 층의 녹청색 창을 확인했다. | 주벽 높이 약 13 m, 정문 방향과 위치, 지도에 따로 표시되지 않은 유리실 돌출 폭 및 주차면 수 |
| [수원시 기후변화체험교육관 두드림](https://www.openstreetmap.org/way/471670542) | [정면과 식생 벽](https://blog.naver.com/stardw0124/222805764874), [입구와 야외 체험 공간](https://blog.naver.com/steve0315/220891831156), [외장 색상과 울타리](https://blog.naver.com/kma_131/221151441119)를 비교해 따뜻한 색 패널과 수직 녹화부, 소형 풍력 터빈을 배치했다. | 주벽 높이 약 10 m, 측면 창 배열, 체험 시설의 크기와 위치 |

높이는 층수와 건물 비례를 활용한 모델링 값이다. 사진별 촬영 시점이 다르며, 현장 측량이나 현재의 시설 배치를 보증하지 않는다. 외장 패널, 유리, 포장재는 스크립트에서 무늬를 만들었다. 간판은 한글을 메시로 변환하고 기관 상징은 단순한 색 띠로 표현했다. 참고 사진 픽셀은 모델에 포함하지 않았다.

## 다시 만들기

Blender 4.3과 Noto Sans CJK Bold 글꼴을 설치한 뒤 저장소 루트에서 실행한다. 재생성할 때만 글꼴 파일이 필요하다.

```sh
blender -b --python-exit-code 1 -P tools/tapdong.py
node --test --test-name-pattern=tapdong test/assets.test.js
```

`tools/Tapdong.blend`와 `public/tapdong.glb`는 한봄고와 같은 좌표계를 쓴다. 스크립트의 좌표는 동쪽, 남쪽, 높이 순서로 미터 단위다. Blender의 Y는 남쪽 거리의 음수이고 GLB의 Z는 남쪽 거리와 같다. 웹에서는 학교와 같은 원점과 회전각을 적용한다. 학교에서 우체국과 한국전력을 함께 보려면 모델 좌표 (−7, 77, 11)에서 (0, 148, 12)를 향해 수평 시야각 약 87°로 설정하면 된다.
