# 화서역 파크푸르지오

[![남서쪽에서 바라본 14개 동의 웹 화면](views/hwaseo.jpg)](https://twin.thehanbom.rhee.life/#hwaseo)

장안구 대평로 27 일대의 높이가 다른 아파트 14개 동을 Blender에서 각각 편집할 수 있다. 101동부터 114동까지의 외곽선과 높이, 지상층 수는 [OpenStreetMap 878591987](https://www.openstreetmap.org/way/878591987)부터 [878592000](https://www.openstreetmap.org/way/878592000)까지의 14개 way에서 읽었다. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 외곽선은 수원 월드의 1m 격자에 맞춘다.

| 동 | 높이 | 층수 | 동 | 높이 | 층수 |
|---|---:|---:|---|---:|---:|
| 101 | 64m | 20 | 108 | 137m | 45 |
| 102 | 107m | 35 | 109 | 134m | 43 |
| 103 | 137m | 45 | 110 | 145m | 46 |
| 104 | 131m | 43 | 111 | 137m | 45 |
| 105 | 128m | 41 | 112 | 137m | 45 |
| 106 | 131m | 43 | 113 | 145m | 46 |
| 107 | 104m | 34 | 114 | 78m | 25 |

[경기도 수원시 공동주택현황](https://www.data.go.kr/data/15068914/fileData.do) 2026년 9월 15일자에서 도로명과 단지명으로 조회했다. 기재된 지상 20~46층 범위는 위 표의 최솟값과 최댓값에 맞는다. 이 자료는 단지별 집계여서 동별 높이는 독립적으로 검증하지 못했다.

## 사진에서 확인한 부분

- [단지 바깥에서 본 전경](https://blog.naver.com/hs01e/224485479091)에는 흰 수직선 사이로 청록색 유리와 밝은 색 작은 창이 번갈아 나온다. 수직 부재는 벽에서 돌출되도록 만들었다.
- [현관과 동 사이에서 위를 본 사진](https://blog.naver.com/hppgamja/223918139171)과 [먼 거리의 실루엣](https://blog.naver.com/feelsogood486/224309083175)으로 저층부와 상층부 색, 동별 옥탑의 높이 차이를 살폈다. [다른 방향의 외벽](https://blog.naver.com/musk209/223721540714)도 대조했다.
- 8개 층과 4개 창 구간을 한 묶음으로 그린 재질을 층수에 맞춰 반복했다. 개별 창의 너비, 블라인드 상태, 옥탑과 환기구 위치는 추정했다. 입구 시설과 조경, 실내는 재현 대상에서 빠져 있다. 웹에서 보이는 주변 나무와 도로는 도시 데이터로 만든 것이다.

## 제작과 검증

저장소 루트에서 Blender 4.3.2로 실행한다. 지도 데이터와 층수 인덱스가 필요하다.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/hwaseo.py -P tools/render_scene.py
node --test test/hwaseo.test.js
```

GLB에 지도 식별자와 기준점, 높이와 층수를 기록한다. 세부 모델은 웹에서 각 동의 기준점 높이를 따르며, 불러오는 동안과 멀리 떨어졌을 때는 같은 외곽선으로 만든 간략한 모델을 사용한다. Blender 편집본에는 렌더링용 평면과 조명, 카메라가 있다.
