# 효원로에서 본 수원시청

| [수원시청](https://twin.thehanbom.rhee.life/#city-hall) | [정문](https://twin.thehanbom.rhee.life/#city-hall-gate) |
|---|---|
| ![수원시청과 효원로](views/cityhall.jpg) | ![정문에서 본 시청 현관](views/cityhall-gate.jpg) |

위 이미지는 웹 탐방의 실행 화면이다.

수원시 팔달구 인계동 청사의 남쪽 정문에서 본관까지 걸어가는 구간이다. 효원로 쪽에서 보면 낮게 내민 출입구와 수평 창을 낸 석재 본관 뒤로 청록색 유리 별관이 겹쳐 보인다. 두 건물 사이에는 연결 통로가 있다. 정문 진입로 우측에서 건물을 향해 바로 걸으면 약 49m 뒤에 출입문이 나온다. 실내는 구현하지 않았다.

## 위치와 크기

[수원시청 부지](https://www.openstreetmap.org/way/38141277)에서 효원로를 따라 동쪽으로 향한 축을 약 0.313라디안 기울여 모델을 배치했다. 게임 좌표 중심은 (5206, −381)이다. 약 135 × 162m인 부지 안에서 [본관](https://www.openstreetmap.org/way/656614689)과 [별관](https://www.openstreetmap.org/way/656614690)의 꺾이는 외곽선, [정문 회차로](https://www.openstreetmap.org/way/656614696), [서쪽 회차로](https://www.openstreetmap.org/way/656614695)를 기준으로 삼았다. 지도 추출본에서 두 건물 외곽선에 독립적인 건물 태그가 없어 일반 건물 생성 과정에서는 빠진다. 지도 자료는 © OpenStreetMap 기여자, [ODbL 1.0](https://www.openstreetmap.org/copyright).

## 사진 대조

| 공개 자료 | 모델에 반영한 부분 |
| --- | --- |
| [뉴스1 전경](https://n.news.naver.com/mnews/article/421/0000587141), [이뉴스투데이 전경](https://www.enewstoday.co.kr/news/articleView.html?idxno=1560209) | 좌우 원통형 계단실, 본관 옥상 태양광 패널, 출입부 옥상 테라스와 설비 위치 |
| [수원시 공식 블로그의 교통정책발전포럼 현장](https://blog.naver.com/suwonloves/223117481578) | 전면의 밝은 현판과 낮은 잔디섬, 둥글게 다듬은 나무 |
| [정문 주차장 사진](https://blog.naver.com/fordahye/221581438497), [시민계획단 방문 사진](https://blog.naver.com/musicalplus/223255501622) | 주차 관제기의 곡면 지붕과 정문 석재 기둥, 세로 표찰 |
| [별관 외관](https://blog.naver.com/bioco/130034208338), [수원일보 보도 사진](https://www.suwonilbo.kr/news/articleView.html?idxno=204168), [별관 방문기](https://blog.naver.com/ssol_life/223181199538) | 별관 유리벽의 수직 프레임과 기둥, 연결 통로의 층별 분리 |
| [KBS 별관 보도 사진](https://n.news.naver.com/mnews/article/056/0010733432), [본관 좌측 근접 사진](https://blog.naver.com/jyj0596/221310498790) | 지붕의 깃대, 본관의 석재 줄눈과 띠창 비율 |

검색 결과 중 광양시청 등 다른 지자체 청사와 수원시청역 주변 상가는 제외했다. 여러 시기에 촬영한 사진을 비교했고, 녹색 홍보물이 있는 옛 정면 사진과 밝은 현판이 있는 사진 중 후자를 따랐다. 본관 높이 약 23m와 별관 높이 약 42m, 창 간격, 수목과 화단 위치는 사진 비례로 추정했다. 일부 측벽과 후면, 깃발 문양, 주차장, 연결 통로와 외부 보행 충돌 범위는 단순화했다. 현재 상태나 특정 촬영일의 경관 전체를 실측한 자료는 아니다.

## 다시 만들기

Blender 4.3.2와 Noto Sans CJK Bold를 설치한 환경에서 저장소 루트의 다음 명령으로 모델을 다시 생성한다. 재질은 코드로 만든 석재, 잔디, 수관, 유리, 포장 패턴을 사용한다. 참고 사진은 모델에 포함하지 않았다.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/cityhall.py
node --test test/cityhall.test.js
```

편집본은 `tools/CityHall.blend`, 실행용 모델은 `public/cityhall.glb`에 저장된다. `cityhall.js`가 항공 시점, 정문 보행 시점과 충돌 판정을 정의한다.
