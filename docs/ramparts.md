# 높이가 다른 두 길을 겹쳐 놓기

[성곽 자동 조망](https://twin.thehanbom.rhee.life/#wall-tour) · [북쪽 흙길](https://twin.thehanbom.rhee.life/#north-wall) · [봉돈](https://twin.thehanbom.rhee.life/#beacon) · [화홍문 야경](https://twin.thehanbom.rhee.life/?time=20:30#hwahong)

## 사진에서 본 안쪽과 바깥쪽

성 밖에서 보면 수직에 가까운 돌벽이지만 안쪽에서는 잔디 비탈을 따라 높은 길로 올라간다. [계절별 성벽 사진](https://blog.naver.com/ydl1/50193297448), [장안문과 북쪽 여장](https://blog.naver.com/indenwiesen/130119908965), [성 안쪽 녹지](https://blog.naver.com/mee1202/223979118572), [흙길과 성벽 위 깃발](https://blog.naver.com/damoolho/10179044775)에서 이 차이를 확인했다. 밝은 화강석 기단 위로 회색 전돌을 올리고 한 단에 구멍 세 개를 낸 뒤 얇은 덮개를 올렸다. 나란히 이어지는 깃대와 보행로는 반복 간격을 정해 생성했다. 오래된 돌의 얼룩, 모래와 잔자갈은 사진의 색을 참고해 만든 재질이다.

창룡문·성벽, 포루·각루, 방화수류정·서남암문 순서로 네이버 이미지 검색에서 세 번에 나눠 후보를 수집했다. 각 묶음에서 얻은 썸네일 URL은 430개, 397개, 138개였다. 제목으로 골라 작은 이미지로 검토한 것은 각각 158개, 126개, 37개다. 관련 없는 관광 사진, 중복 사진, 설계도와 겨울 사진도 포함한다. 아래 글의 사진 중 특징이 보이는 부분을 확대해 비교했다. 원본 사진은 배포하지 않는다.

* [동이포루 정면](https://blog.naver.com/jinhong3265/130184663471), [동일포루 야경](https://blog.naver.com/leegh1224/221928743671)에서 아래가 열린 붉은 기둥 사이를 확인했다. [북서포루](https://blog.naver.com/jinhong3265/130128092582), [북동포루](https://blog.naver.com/jinhong3265/130134498342), [남포루](https://blog.naver.com/jinhong3265/130104541175)는 아래를 막아 전돌 벽과 구멍을 표시했다.
* [서북각루](https://blog.naver.com/jinhong3265/130109561926), [서포루](https://blog.naver.com/jinhong3265/130105951762), [동북포루](https://blog.naver.com/leegh1224/221928663402)에서 처마가 성곽 쪽으로 뻗는 모습과 지붕의 높이를 비교했다.
* [봉돈](https://blog.naver.com/jjhkate1964/222102327089)의 다섯 화두와 [동북공심돈](https://blog.naver.com/sw_hwaseong/222619434223)의 둥근 벽을 각각 따로 만들었다. 둥근 벽의 지름, 개구부 수와 연기 통로에는 실측이 필요하다.
* [서남암문](https://blog.naver.com/whitecat69/221418042631)의 어두운 전돌과 [방화수류정](https://blog.naver.com/sonbidan/223540690368)의 겹쳐 보이는 추녀, [용연 쪽에서 본 문루](https://blog.naver.com/jinhong3265/130146405977)를 참고했다. 이 두 건물은 외형 모형으로 암문 통로와 정자 내부, 용연 수면은 아직 재현하지 않았다.

## 평면과 높이

© OpenStreetMap 기여자, [ODbL 1.0](https://www.openstreetmap.org/copyright). 기존 지도 추출물에서 tools/scan.py와 tools/ramparts.py로 아래 다섯 선과 성 위 건축물 17곳의 위치를 얻었다. 성문·옹성 파일과 맞닿는 지점에서 잘랐다. 남쪽 시장과 팔달문 주변에는 새 성벽을 잇지 않았다.

| 지도 구간 | 사용한 선의 길이 |
| --- | ---: |
| [장안문에서 화서문](https://www.openstreetmap.org/way/477619509) | 552.28m |
| [화서문에서 팔달산과 용도](https://www.openstreetmap.org/way/477619512) | 1,985.58m |
| [화홍문에서 장안문](https://www.openstreetmap.org/way/477630800) | 376.98m |
| [창룡문에서 화홍문](https://www.openstreetmap.org/way/477630804) | 982.37m |
| [남수문 인근에서 창룡문](https://www.openstreetmap.org/way/477729484) | 1,422.99m |

합계는 5,320.20m다. 성문 모델에 든 부분은 제외했고 서남각루로 가는 용도 양옆은 각기 집계했다. 이 수치를 문화유산의 공식 둘레나 실제 산책 거리로 사용할 수 없다. 도로가 만나는 8곳은 지상 이동이 가능하도록 상판을 띄웠다. 교차부 높이와 폭은 추정했다. 정조로 위 상판은 별도의 장안문 모형에 포함한다.

지표는 40m 간격 고도에서 보간한다. 상판은 각 지점의 지표 위 5.52m를 기준으로 성문 근처에서 각각의 높이에 맞췄다. 사진 또는 지도만으로 정확한 폭과 높이를 알 수 없는 곳이 많다. 가까이 다가가면 여장에 실제로 뚫린 총안이 보인다. 좁은 돌출부와 포루 안쪽에서는 걸을 수 없는 구간이 있어 성벽 안쪽 비탈로 내려와 우회해야 한다. 걸어서 전 구간이 이어지지는 않는다.

## 자동 조망과 Blender

시작은 팔달문 동쪽이다. 경로를 따라 18m/s로 이동하며 건물이 보이도록 64m 앞의 지형 위를 바라본다. 경로는 시계 방향으로 약 4.79km다. 기체가 장안문과 화홍문 지붕 위를 지나도록 조망용 곡선을 그었다. 실제 드론 비행 경로와는 차이가 있다. 화면 아래에서 구간 선택, 위치 이동, 정지, 2배속과 4배속, 자유 조망 전환이 가능하다.

성곽은 42개 구간과 건축물 17개로 나눴다. 여기에 동장대·서장대·서노대 세 곳의 별도 모형을 더했다. 장대 현판 글자는 웹에서만 표시한다. Blender 원본은 웹에서 가까이 접근했을 때의 지오메트리와 재질을 사용한다. Ramparts.blend의 지면은 고도 차이를 확인하는 단색 모형이고 도시와 웹 전용 물의 움직임은 포함하지 않는다.

* [성벽·장안문·화서문](https://twin.thehanbom.rhee.life/downloads/fortress-blender.zip), [창룡문·화홍문](https://twin.thehanbom.rhee.life/downloads/fortress-east-blender.zip), [팔달문이 포함된 기본 장면](https://twin.thehanbom.rhee.life/downloads/hanbom-blender.zip)을 같은 곳에 풀어 세 폴더가 나란히 놓이게 한다.
* 각 장면은 독립적으로 열린다. 다섯 곳을 성벽에 맞춰 조립하려면 세 폴더가 있는 위치에서 아래 명령을 실행한다. 생성하는 파일 이름은 Hwaseong.blend다. 이미 같은 이름의 파일이 있으면 중단한다. Blender 4.3에서 확인했다.

```sh
blender -b --python-exit-code 1 -P fortress-blender/tools/assemble_fortress.py
```

프로젝트 전체를 받은 경우 루트에서 아래 순서로 다시 만들 수 있다. 24fps에서 6,392프레임을 사용하고 구간별로 마커를 남긴다.

```sh
npm ci
node tools/flight.mjs
blender -b -t 4 --python-exit-code 1 -P tools/ramparts_scene.py
blender -b --python-exit-code 1 -P tools/assemble_fortress.py
```
