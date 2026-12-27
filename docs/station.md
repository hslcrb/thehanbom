# 수원역 · 동쪽 광장부터 대합실까지

## 위치와 크기

[OpenStreetMap 수원역](https://www.openstreetmap.org/way/316509661)의 남북 양 끝과 철도 승강장 선형을 대조했다. 경부선 축은 월드 남쪽에서 동쪽으로 약 26.1도 기운다. 월드 기준점은 (2665, -623)이다. 현지 좌표 u는 부산 방면, v는 덕영대로 쪽으로 증가한다. 옛 건물 중 수원역, [AK& 수원](https://www.openstreetmap.org/way/1562468970), [수원역환승센터](https://www.openstreetmap.org/way/556954296)의 세 윤곽만 교체한다. 위치 데이터는 © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다.

## 사진과 모델의 관계

네이버 이미지 검색에서 전경, 광장, AK플라자, 대합실, 환승센터, 승강장 등 11개 검색어로 나온 후보 160장을 살폈다. 검색에 섞인 다른 지점과 일러스트, 중복을 구분했다. 사진을 재배포하거나 모델의 표면에 붙이지 않았다.

| 관찰한 부분 | 공개 자료와 반영 방식 |
|---|---|
| 정면과 지붕 | [항공 사진](https://cafe.naver.com/gyeonggilife/139)과 [2014년 전경](https://n.news.naver.com/mnews/article/421/0001765204)을 대조해 물러난 곡면 외벽, 원통형 유리 건물, 동쪽의 수원역 글자를 배치했다. |
| 출입구 | [정면](https://blog.naver.com/dino5730/222341346657)과 [환승 후기](https://blog.naver.com/kwonhc11/223805585622)에서 기둥 위의 유리 차양과 계단, 전광판 위치를 확인했다. |
| 상업 시설 | [AK플라자 남쪽](https://blog.naver.com/jamkkanhere/224360652866), [북쪽 별관](https://blog.naver.com/jumpo119/220145378721) 사진에 따라 돌과 금속 외장, 수평 띠와 유리 부분을 나눴다. |
| 대합실 | [천장과 상층 회랑](https://blog.naver.com/stculture09/224430427588), [쌍둥이 전광판](https://blog.naver.com/koreancheer/224485000497), [매대와 바닥](https://blog.naver.com/folktale/224090423641)을 참고해 타원형 중정과 채광창, 보행 유도선을 구성했다. |
| 서쪽 환승센터 | [개통 당시 지붕](http://www.kns.tv/news/articleView.html?idxno=316171)과 [차양 아래](https://blog.naver.com/tyoonkr/224237158896) 사진을 참고해 서로 다른 높이의 곡면과 가지형 지지대를 배치했다. |

촬영 시기가 서로 달라 변경된 시설은 현재와 다를 수 있다. 역사의 높이, 계단 수와 경사, 대합실 크기와 출입 위치, 점포, 보행교, 선로와 차양의 세부 형상은 추정했다. 광고판에는 별도 도안을 넣었다. 가상 탐방에서는 동쪽 중앙 계단을 통해 대합실을 걸어볼 수 있다. [1호선 승강장](line-one.md)은 장소 이동에서 따로 선택할 수 있다. 상층 상가, 대합실과 승강장을 잇는 계단, 지하철 통로는 연결되지 않는다. 실제 환승 안내에는 사용할 수 없다.

## 제작과 검증

저장소 루트에서 Blender 4.3.2, Pillow와 Noto Sans CJK Bold 설치 후 `blender -b -t 4 -P tools/station.py`를 실행한다. [Blender 원본](../tools/Station.blend)과 [GLB](../public/station.glb)에는 스크립트로 만든 석재, 패널, 유리, 노반 자갈, 역명판, 점자 블록 등 텍스처 12개가 내장된다. 게임용 모델의 삼각형 수는 89,632개다. Chromium에서 Three.js를 이용해 독립 모델을 일곱 시점으로 확인하고 출입구 중앙에서 대합실까지 25cm 간격으로 충돌 검사를 했다.
