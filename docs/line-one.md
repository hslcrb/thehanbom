# 수원역에서 화서역까지 1호선 타기

[운전실](https://twin.thehanbom.rhee.life/#train) · [객실](https://twin.thehanbom.rhee.life/#train-car) · [창가](https://twin.thehanbom.rhee.life/#train-window) · [선두차](https://twin.thehanbom.rhee.life/#train-front) · [항공](https://twin.thehanbom.rhee.life/#train-air) · [출입문](https://twin.thehanbom.rhee.life/#train-door)

[![수원역을 떠나는 전철](views/train.jpg)](https://twin.thehanbom.rhee.life/#train-front)

수원역에서 광운대 방면 열차에 타면 오른쪽 출입문이 닫히고 자동으로 출발한다. 서호공원 옆을 지나 흰 아치 아래로 들어가면 화서역이 가까워진다. 화서역에서는 왼쪽 문이 열린다. 수원에서 화서까지 한 구간만 운행한다. 실제 운행 시각과 열차 편성은 [코레일](https://www.korail.com/)에서 확인해야 한다.

## 직접 달려 보기

- C로 시점을 바꾸고 드래그로 시선을 돌린다. 구간 이동에서 수원역, 수인로 앞, 서호육교 앞, 화서역을 고른다. 시점 링크는 항상 수원역에서 시작한다.
- 스페이스로 일시 정지하고 1× 버튼으로 3배속과 6배속을 선택한다. 화면의 가속·제동 버튼을 길게 누르거나 W와 S로 수동 운전을 시작한다. 손을 떼면 관성으로 달리며 조금씩 느려진다.
- 수동 운전에서도 남은 거리가 짧으면 열차가 스스로 제동한다. 역 사이에서 하차를 고르면 버튼에 표시된 가까운 쪽 역으로 이동한다. [수원역](https://twin.thehanbom.rhee.life/#suwon-platform)은 북쪽 끝, [화서역](https://twin.thehanbom.rhee.life/#hwaseo-platform)은 2번 승강장의 통로를 걸을 수 있다. 계단과 개찰구를 통과해 대합실까지 가는 동선은 생략했다.
- 최고 속력 시속 75km, 가속도 0.82m/s², 자동 감속도 0.88m/s², 출발 전 정차 4.2초를 가정했다. 자동 주행으로 화서역에 멈출 때까지 게임 시간은 약 132초다. 운전 연습이나 실제 운행 예측에 사용할 수 없다.

[![차내 안내기와 서호공원 쪽 창](views/train-car.jpg)](https://twin.thehanbom.rhee.life/#train-car)

[![저녁 8시 30분의 운전실과 전조등](views/train-night.jpg)](https://twin.thehanbom.rhee.life/?time=20:30#train)

## 사진과 확인 범위

승강장과 두 교량을 찾은 24개 검색어에서 서로 다른 미리보기 주소 725개와 원문 주소 304개를 얻었다. 장소와 시설이 관련된 미리보기 202개를 선별해 비교했다. 같은 사진의 다른 크기와 한 게시물의 여러 컷이 포함될 수 있다. 검색 건수는 서로 다른 촬영 위치 수를 뜻하지 않는다. 사진 파일이나 인물은 게임에 넣지 않았다.

| 참고한 사진 | 반영한 부분 |
| --- | --- |
| [수원 P155 역명판](https://blog.naver.com/bronzebird/222818704074) | 수원과 양옆 역 화서·세류의 글자 크기 차이, 노란 방향 띠, 한글과 영문 역명. 문 방향에 맞춰 양면을 따로 조판했다. |
| [수원역 광운대행 열차](https://blog.naver.com/rooneykim2012/223226383937) | 건물 아래 천장과 전차선, 승강장 쪽 열차의 상대 높이, 지붕이 끝나는 구간. |
| [기둥과 승강장](https://blog.naver.com/345qqa/224003152655), [의자와 유도선](https://blog.naver.com/budongsan514/220807902356) | 금속 기둥 아래 민트색 부분, 긴 의자와 점자 블록. |
| [승강장안전문](https://blog.naver.com/rooneykim2012/222976198071) | 회색 상부, 진한 세로틀, 파란 안내 띠와 문 앞 넓어진 점자 블록. 회사 표장과 광고는 생략했다. |

[차량과 객실](commuter.md), [화서역](hwaseo-stop.md), [전차선](catenary.md), [서호육교와 수인로 교량](rail-bridges.md)의 사진 근거는 각각 따로 정리했다.

[![수원역 P155 승강장](views/suwon-platform.jpg)](https://twin.thehanbom.rhee.life/#suwon-platform)

## 선로와 열차 길이

[수원역 상행선](https://www.openstreetmap.org/way/495578268)에서 [화서역 상행선](https://www.openstreetmap.org/way/770798671)까지 네 본선의 절점을 가져왔다. 수원역에서 남쪽으로 향하는 지역 좌표 u에 음수를 곱하면 서울로 갈수록 커지는 d가 된다. 선두차 중심은 d가 170m인 곳에서 2,320m인 곳으로 이동한다. 중심선의 굽은 부분을 따라 계산한 평면 길이는 약 2,153m다. 공식 역간 거리와 기준점이 다르다.

차량 중심을 선로를 따라 20m마다 놓고 각 중심 앞뒤 6.9m에 있는 대차 두 개를 잇는 방향으로 차체를 돌린다. 지형 표고에는 육교와 역사의 높이가 섞여 있다. 선로 주변을 두 역의 지면 기준 높이 34m와 42.75m 사이에서 완만하게 이었다. 실제 종단 측량값과 곡선의 기울기는 확보하지 못했다.

카메라 근처의 차량은 실내를 그리고 먼 차량은 일부 실내를 생략한다. 두 역의 열차 출입문과 승강장안전문이 같은 쪽에서 열리는지는 실제 웹 모델에 광선을 쏘아 검사한다. 각 출입구 중심 양옆 54cm에서 열고 닫은 상태를 비교한다. 레일과 집전장치, 교량의 간격 검사는 게임 내부의 형상만 검증한다.

## 편집과 재생성

[화서역과 전철 Blender 원본](https://twin.thehanbom.rhee.life/downloads/line-one-blender.zip)에는 수원역을 출발하는 13초 애니메이션과 선두차·중간차 원형, 화서역과 제작 스크립트가 들어 있다. [수원역 Blender 원본](https://twin.thehanbom.rhee.life/downloads/hanbom-blender.zip)은 한봄고 묶음에 있다. 웹 앱이 선두차 두 대, 중간차 여덟 대와 선로, 교량, 수원시를 합친다. 편집용 두 차량은 한 파일에서 따로 볼 수 있다.

저장소에서 `tools/scan.py`로 만든 로컬 자료를 이용해 `python tools/line_one.py`로 `line-one.json`을 다시 만든다. 지도에서 파생한 좌표는 © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다. 저장소에 생성된 좌표가 있어 게임을 실행할 때는 이 단계가 필요 없다.

```sh
node --test test/{line-one,tracks,catenary,rail-bridges,train-motion,boarding}.test.js
```
