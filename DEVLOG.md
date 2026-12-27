# 수원 월드 제작기

## 01 · 행정 경계와 실제 데이터
Geofabrik South Korea 261226 자료에서 한봄고 부지(302048376), 본관과 서쪽 동(763497387–8), 운동장(763497389)을 찾았다. 기준점은 126.97°E, 37.26°N. 동쪽이 +X, 남쪽이 +Z이고 1단위는 약 1m다. 직사각형으로 추출해 시 경계를 넘는 도로도 이어진다. 첫 노드와 격자 범위로 거르므로 외곽과 복합 폴리곤 일부는 빠진다. 건물 55,910동에 층수나 높이가 없으면 용도와 ID로 추정했다. 지형은 AWS Terrain Tiles Terrarium 11레벨을 40m 간격으로 보간했다. 측량 용도로 쓸 수 없다.

### 출처와 재생성
- public/suwon.json © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 이 파생 데이터도 ODbL 1.0으로 제공한다.
- [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) Mapzen, SRTM 등 [고도 자료 출처](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).
- [Poly Haven](https://polyhaven.com/) CC0 재질과 kloppenheim_06 하늘.
- Python 3.12, osmium, numpy, Pillow 사용. Geofabrik south-korea-latest.osm.pbf를 /tmp/kr.pbf로 받아 python tools/scan.py 실행. https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{x}/{y}.png (x 1745–1747, y 794–795)를 /tmp/{x}-{y}.png로 저장하고 python tools/map.py 실행. /tmp/w는 방금 직접 생성한 중간 파일만 사용한다.

## 02 · 한봄고
본관 앞 벽 중앙을 (-55,68)에 놓고 동쪽으로 갈수록 북쪽으로 약 9도 기울였다. 서쪽 동과 운동장을 따로 배치했다. Blender에서 창마다 유리와 커튼을 나누고 차양과 창틀에 깊이를 줬다. GLB로 내보내면 브라우저에서 같은 모델을 읽는다. 5층 본관과 3층 서관, 벽돌, 간판, 벤치와 잔디는 현장 확인 전의 가설이다. 실내는 구현하지 않았다. 원본 재생성은 저장소 루트에서 Blender 4.3.2 및 Noto Sans CJK 설치 후 `blender -b -t 4 -P tools/campus.py`로 한다.

## 03 · 조망과 걷기
한 화면에 건물 전체를 그리면 가까이에서 움직일 때도 멀리 있는 메시를 처리한다. 400m 구역별로 묶고 근거리부터 프레임당 최대 3구역을 만든다. tools/atlas.py가 도로와 녹지, 물을 4개 지형 텍스처로 굽는다. 지상에서 도로 가장자리가 흐려지는 한계가 있다. 수목은 tools/trees.py에서 가지와 잎을 그린 뒤 교차 평면 두 장으로 표현했다. 주요 도로변과 숲 경계를 따라 배치했으며 실제 식생 조사는 하지 않았다.

## 04 · 배포
기존 호주 사이트와 기존 수원 사이트는 유지했다. 별도 Worker thehanbom-suwon에 twin.thehanbom.rhee.life를 연결했다. GitHub main 푸시로 Cloudflare Workers Builds 성공을 확인했다. 인증서 검증 중에는 503이 나타났고 발급 이후 HTTPS 200이 반환됐다. GitHub Actions는 사용하지 않는다.

## 05 · 지상 이동 검증
첫 화면에서 운동장에도 나무가 자라는 오류가 보였다. 자동 식재에서 운동장 주변을 제외하고 학생 동선 바깥의 나무를 따로 배치했다. 지상 주변 512m는 별도 도로 마스크와 반복 아스팔트로 덧그린다. 중앙선과 도로 폭은 등급별 추정치다. 건물은 128m 격자에 색인해 걷기 중 진입을 제한한다. 벤치, 울타리와 수면에는 아직 충돌이 없다. npm test로 지형, GLB, 건물 충돌을 검사한다.

## 06 · 사진 대조로 외관 수정

[한봄고 공식 홈페이지](https://hanbom-h.goesw.kr/hanbom-h/main.do)의 주소는 수원시 권선구 호매실로 46-93이다. 학교명, 옛 교명, 교정, 운동장, 정문, 항공사진, 체육관 등으로 검색했다. 네이버 이미지 검색과 학교 앨범에서 모은 후보 중 224개 썸네일을 훑어 교내 풍경이 보이는 사진을 골랐다. 검색 결과에는 다른 학교, 실내 사진, 중복 전경도 섞여 있었다. 해당 사진은 관찰에만 사용했고 배포본에 넣지 않았다.

| 참고 자료 | 관찰과 변경 |
|---|---|
| [학교 전경](https://hanbom-h.goesw.kr/upload/hanbom-h/widg/img_241074aa-ad94-4e7e-ab13-2a4cce7d87a1cdcaf9150c3661542401.png) | 5층 본관 창 배열, 우측 상단 교명, 흰색·회색 패널과 붉은 띠, 옥탑, 농구장 옆 붉은 상층부 |
| [외벽 시계](https://blog.naver.com/ainnet/221686599821) | 정중앙의 시계와 계단형 패널, 입구 아치 |
| [정면 전경](https://blog.naver.com/haru_2228/224056713109) | 좌우에 모두 건물이 있다. 서쪽에는 녹색 체육관, 동쪽에는 OSM에서 빠진 별동을 배치했다. |
| [관람석 근접 사진](https://blog.naver.com/kimhj821/223022962173) | 차양 단면과 적갈색 기둥, 붉은 보행로. 마른 흙으로 보이는 운동장도 있어서 지면은 공식 사진의 잔디로 정했다. |
| [농구장과 체육관](https://blog.naver.com/morning_ginger/223145465371) · [농구장 옆 보행로](https://blog.naver.com/amicusmin/223635970686) | 파란 바닥, 흰 농구대, 녹색 울타리, 체육관 세로창 |
| [교문](https://blog.naver.com/com2636/222886061804) · [측면](https://blog.naver.com/pgj5987/222411569454) | 어두운 석재 기둥, 외벽 색상과 창 배치 |

촬영 연도가 서로 다르다. 특히 별동 상단 마감이 흰색인 사진과 붉은색인 사진이 공존한다. 공식 전경을 기준으로 삼았다. 절대 치수, 교문 위치, 가려진 후면, 지붕 설비와 운동장 선은 추정이다. 현재 상태의 실측 일치율을 산출할 수 없다.

## 07 · 사진과 비슷한 시점으로 이동
장소 목록에 본관 정면, 농구장, 체육관, 교문을 추가했다. 사진에서 보이는 지붕선과 건물 간격을 현장에서 비교할 수 있도록 고도와 방향을 지정했다. 운동장 남쪽 울타리와 농구장 펜스, 관람석 일부에 보행 제한을 적용했다. 현관 계단에서는 시선 높이도 변한다.

## 08 · 위성 영상과 행정 경계

이전 지형은 고도만으로 평지와 산을 칠해서 서수원 농경지와 시가지가 비슷하게 보였다. 이제 같은 위치의 Sentinel-2 RGB를 10m 격자로 투영한다. 토지 피복에 따라 색을 조절하고 OSM 도로와 수계를 겹친다. 위성 자료로 건물 외벽이나 현재 공사 상황을 판별할 수는 없다.

- Contains modified Copernicus Sentinel data (2026). [Sentinel-2 L2A 52SCG 2026-05-31 TCI](https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/52/S/CG/2026/5/S2B_52SCG_20260531_0_L2A/TCI.tif) → `/tmp/suwon.tif`. Earth Search가 보고한 전체 타일의 운량은 약 0.007%다.
- © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. [WorldCover 10m v200](https://doi.org/10.5281/zenodo.7254221), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [N36E126 Map](https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_N36E126_Map.tif) → `/tmp/land.tif`. 토지 분류를 색상 혼합에 사용했다.
- 앞서 생성한 suwon.json과 두 TIFF를 준비하고 rasterio, numpy, Pillow로 `python tools/atlas.py`를 실행한다. OSM 파생 지도는 ODbL 1.0이다. osmium과 shapely로 `python tools/outline.py`를 실행하면 [수원시 경계](https://www.openstreetmap.org/relation/2409182) 전체가 변환 영역 안에 있는지 검사하고 지도 윤곽을 만든다. 24개 경계 선분을 결합했다. 첫 좌표 기준 시내 건물 37,081동, 도로·보행로 15,409구간이다. 경계 포함 검사는 개별 시설의 누락이나 오차를 검증하지 않는다.

## 09 · 문루와 경기장, 수변 산책로

- [팔달문](docs/paldal.md) 주변의 일반 건물 17개를 걸러내고 전용 모델을 놓았다. 홍예 중앙을 걸어서 지날 수 있다. 회전교차로의 차량 통행과 실제 출입 통제는 반영하지 않았다.
- [빅버드](docs/stadium.md)는 경기장 지붕 두 곳의 지도 형상을 교체했다. 경기장 전체 조망 외에 잔디에서 관중석을 볼 수 있는 시점이 있다.
- [수원 호수](docs/water.md) 여섯 곳의 수위와 외곽선을 맞추고, 물에 들어가지 않으면서 산책교 위를 걸을 수 있도록 했다.
- [Poly Haven Belfast Sunset](https://polyhaven.com/a/belfast_sunset_puresky) CC0 하늘을 추가했다. 노을 모드의 광원과 색은 연출이며 특정 날짜의 실제 기상은 아니다.
- 지도에 시 경계와 지점을 표시했다. 카메라 버튼으로 UI를 제외한 장면을 로컬에 저장한다. 지점마다 주소 조각이 있어 같은 시점으로 다시 들어올 수 있다.

## 10 · 행궁과 시가지

[화성행궁](docs/palace.md)의 행각과 신풍루는 OSM 윤곽 위에 별도 모델로 배치했다. 중앙문이 닫힌 신풍루의 좌우 통로로 걷도록 통행 영역을 정했다. [가로수와 숲](docs/trees.md)은 가까이에서 가지가 보이고, [지면 재질과 차선](docs/streets.md)은 도로 분류와 토지 피복을 따른다.

팔달문 주변과 광교를 오가며 같은 창문이 모든 건물에 반복되는 현상을 확인했다. [팔달문 상가](https://blog.naver.com/goodac8989/221146107471), [광교 아파트](https://blog.naver.com/chpl58/223239507387), [탑동 건물](https://blog.naver.com/fulfill36500/224437127041) 등을 참고해 외벽, 개구부, 난간, 유리 색이 다른 재질을 그렸다. 건물 용도는 OSM 분류가 있으면 사용하고 그 외는 위치와 높이로 추정한다. 개별 상호와 간판은 복원하지 않았다.

지도 데이터를 교체했다면 새로 생성한 /tmp/w와 public/suwon.json을 사용해 Python 3.12와 Pillow, numpy로 `python tools/facades.py`를 실행한다. ODbL 1.0 파생 자료인 usage.bin은 지도 레코드 순서당 한 바이트다. facades.webp에 저장된 여덟 가지 표면은 절차적으로 만들었다.

## 11 · 조작과 파일 검증

[축구 연습](docs/football.md)에서는 한봄고 운동장과 수원월드컵경기장을 오갈 수 있다. 두 구장의 방향과 골대 폭이 달라 각각의 좌표계에서 공의 위치를 계산한다. 웹에서 스페이스와 슛 버튼으로 득점한 뒤 조망으로 돌아가 JPEG를 저장해 검증했다.

학교는 먼저 불러온다. 팔달문, 경기장과 화성행궁은 카메라가 가까워지면 읽고 다음 이동에 재사용한다. 작은 화면, 메모리 4GB 이하로 보고된 기기와 소프트웨어 렌더러는 긴 변이 최대 2,048픽셀인 지형과 하늘을 사용한다. 원본 이미지를 갱신하면 Pillow를 설치하고 `python tools/compact.py`로 작은 버전도 만든다. 실제 휴대폰 기종별 성능을 측정하지는 않았다.

`npm test`는 Three.js로 네 GLB를 파싱해 정점, 인덱스, 내장 이미지와 재질을 검사한다. 도로 분류와 건물 용도, 지도 좌표계, 보행, 축구 궤적도 검사한다. 이미지 헤더 검사만으로 렌더링을 보증할 수 없어 브라우저 화면과 별도로 비교했다.

## 12 · 한봄고 사진 재대조와 Blender 편집본

[학교 전경](https://hanbom-h.goesw.kr/upload/hanbom-h/widg/img_241074aa-ad94-4e7e-ab13-2a4cce7d87a1cdcaf9150c3661542401.png), [항공사진을 실은 기사](https://n.news.naver.com/mnews/article/666/0000107977), [정면](https://blog.naver.com/haru_2228/224056713109), [시계](https://blog.naver.com/ainnet/221686599821), [현관](https://blog.naver.com/kimhj821/223022962173), [농구장 옆](https://blog.naver.com/amicusmin/223635970686)을 다시 대조했다.

- 양쪽 흰 계단실 사이의 창문 묶음을 층당 19개에서 16개로 수정했다. 시계는 중앙 두 묶음 사이에 놓고 붉은 외장재의 폭을 위에서부터 2, 4, 6칸으로 넓혔다. 80m로 가정한 정면의 한 칸은 5m다.
- 아치 앞 기둥과 금속 고리, 케이블, 농구장 옆 펜스와 보행로 난간을 추가했다. 동관은 북쪽에 경사 금속 지붕을 놓고 남쪽에는 옥상 설비와 계단실을 배치했다. 외장 패널 줄눈과 운동장 잔디 결은 직접 생성했다.
- 첫 GLB에서는 Blender의 곱하기 노드가 지정한 색이 사라져 잔디와 붉은 띠가 하얗게 표시됐다. `tools/glb_materials.py`로 glTF의 기본색 계수를 보존하고 색상 회귀 검사를 추가했다.

[한봄고](tools/Hanbom.blend), [화성행궁](tools/Palace.blend), [팔달문](tools/Paldalmun.blend), [빅버드](tools/Stadium.blend) 편집본은 개별 건축물 단위다. 웹 지형이 함께 들어 있지 않다. 각각 텍스처를 포함하고 미터 단위, 카메라, 태양과 하늘 조명을 설정했다. Blender 4.3.2에서 F12로 1,920×1,080 크기, Cycles 48샘플을 렌더링할 수 있다. 확인에는 768×432, 6샘플을 사용했다. 이 환경의 Blender에서 지원하지 않는 노이즈 제거는 껐다.

건축물 생성 스크립트가 Blender 원본을 덮어쓰므로 편집 중인 파일은 따로 보관한다. 웹 GLB까지 새로 만든 뒤 해당 모델에 대해 아래 스크립트를 실행하면 조명과 카메라를 복원할 수 있다.

```sh
for model in Hanbom Palace Paldalmun Stadium; do
  blender -b "tools/$model.blend" -t 4 --python-exit-code 1 -P tools/render_scene.py
done
```

## 13 · 원경과 실행 화면

![창문과 외장재를 조정한 한봄고 정면](docs/views/front.jpg)

WebGL 실행 화면에서 하늘 파노라마의 원래 지평선이 수원 지형과 맞닿아 이중 능선처럼 보였다. 새 셰이더는 지평선 근처에서 하늘을 안개 색으로 혼합한다. 시가지에서는 높이 25m 이상으로 모델링된 건물을 주변 건물보다 최대 2.6km 더 먼 곳까지 표시한다. 같은 구역에 가까워지면 원경용 건물을 일반 건물과 함께 다시 그리고 이전 메시를 해제한다. 25m는 표시 기준이며 실측을 의미하지 않는다.

[학교와 수원 주요 지점의 웹 실행 화면](README.md)은 Chromium의 WebGL 2 소프트웨어 렌더링에서 촬영했다. 학교·경기장의 재생성 결과를 GLB와 바이트 단위로 대조했고, 네 Blender 파일을 별도 폴더에 복사해 카메라, 조명, 이미지 내장을 확인했다. 노을과 구름, 식생은 연출된 요소다.

## 14 · 한봄고 뒤편과 수원역

학교 전경을 북쪽에서 보면 정면의 시계와 현관이 보이지 않는다. 옛 교명과 현재 교명으로 건물 뒤편, 체육관 외관, 정류장 등을 다시 검색했다. 새로 검색한 썸네일 133건과 앞서 모은 자료에서 [본관 뒷면](https://blog.naver.com/sunmiplusyou/222423240969), [본관 측면](https://blog.naver.com/pgj5987/222411569454), [항공사진](https://n.news.naver.com/mnews/article/666/0000107977)을 대조했다. 이전 검색과 겹치거나 관련이 없는 결과도 있었다. [본관 북측](https://twin.thehanbom.rhee.life/#north)에 유리 계단실, 흰 교명과 붉은 띠를 표현하고 체육관 수납문을 더했다. 교표의 세부 모양, 건물 높이와 창 간격은 추정했다.

[예전 전경](https://blog.naver.com/lys30050/223676611641)과 [운동장에 차량이 보이는 사진](https://blog.naver.com/w1000np/222176081871)처럼 촬영 시기에 따라 지면과 사용 모습이 다르다. 운동장은 학교 공식 사진에서 확인한 녹색을 유지했다. 사진의 인물, 번호판이나 사진 원본은 배포에 포함하지 않았다.

[수원역](docs/station.md)은 전경과 대합실 등 이미지 후보 160건에서 다른 역과 중복 자료를 걸러 참고했다. 광장에서 중앙 계단을 거쳐 대합실까지 걸을 수 있도록 바닥 높이와 통행 영역을 나눴다. 승강장과 환승센터는 주로 외관을 볼 수 있다. 모델을 다시 만들 때 `tools/Station.blend`에 12절의 조명 스크립트를 적용한다. 차량은 `tools/vehicle.py`에 자체 촬영 설정이 있다.

## 15 · 교문 앞에서 출발하는 운전

[한봄고 한 바퀴](docs/driving.md)에서는 운전자가 언제든 자동 주행을 중단하고 계속 달릴 수 있다. 도로 지도를 64m 단위로 나눠 바퀴가 올라간 위치를 찾는다. [세단](docs/vehicle.md)의 축거와 타이어 반지름을 Blender 원본과 맞췄다. 실제 GLB를 불러와 앞바퀴 방향과 네 바퀴의 회전 중심, 등화류, 경사진 지면에서의 기울기를 검사한다.

[도로 시설](docs/crossings.md)은 시 경계 안쪽 자료 중 횡단보도 686개, 신호주 526개, 가로등 4,865개와 정류장 표지판 878개를 표시한다. 교문 양쪽 정류장 번호는 02084, 02085다. 신호는 42초 주기로 전환한다. 현장에 있는 신호기의 실제 주기나 교통량은 알 수 없다.

## 16 · 햇빛과 그림자

위성 영상의 날짜인 2026년 5월 31일을 기준으로 수원 위도 37.26°, 경도 126.97°에서의 태양 방위각과 고도를 계산했다. Python에 [Astral 3.2](https://pypi.org/project/astral/3.2/)를 설치하고 `python tools/daylight.py`를 실행하면 한국 표준시 06시부터 19시 30분까지 10분 간격의 표가 만들어진다. 대기 굴절을 제외했고 웹에서는 5분 단위로 보간한다. 12시 30분의 태양 고도는 약 74.6°, 19시 10분은 약 5.6°다. 하늘과 안개 색은 연출했으며 실제 기상 기록을 사용하지 않았다.

낮은 시선으로 체육관을 바라보면 운동장에 줄무늬가 생겼다. 같은 화면에서 잔디 재질과 그림자 수신 여부, 깊이 보정값을 각각 바꿔 비교했다. 그림자 지도의 해상도에 맞춰 깊이 보정값을 조절한 뒤 원래 잔디 재질로 돌아가 Chromium에서 재확인했다.

`npm run build`는 웹 실행 파일과 함께 [Blender 장면 여섯 개와 제작기](https://twin.thehanbom.rhee.life/downloads/hanbom-blender.zip)를 묶고 [SHA-256 검증 파일](https://twin.thehanbom.rhee.life/downloads/SHA256SUMS)을 만든다. 웹 탐방에서는 이 ZIP을 내려받을 필요가 없다.

## 17 · 항공사진과 시점 대조

[웹 항공 시점](https://twin.thehanbom.rhee.life/#aerial)에서 **참고 사진**을 누르면 [한봄고 항공사진이 실린 기사](https://n.news.naver.com/mnews/article/666/0000107977)를 열 수 있다. 본관 양 끝, 외벽 시계, 동관과 체육관의 모서리 등 13개 지점을 640×427 미리보기에서 골랐다. 웹의 가로 화면 수직 화각 58°를 고정하고 3차원 위치와 좌우·상하 각도를 조절했다. 사진 중앙이 투영 중심이라고 가정했다. 카메라의 좌우 기울기와 렌즈 왜곡은 추정하지 않았다.

NumPy와 SciPy를 설치하고 `python tools/fit_aerial.py`를 실행하면 카메라 위치와 각도, 점별 오차의 중앙값과 최댓값을 얻는다. 오차는 모델의 기준점을 화면으로 투영했을 때 사진 속 대응 지점과 떨어진 거리다. 같은 13점으로 카메라를 맞췄기 때문에 이 수치로 모델 전체의 정확도를 판단할 수 없다.

| 기준 화면 | 중앙값 | 최대 |
|---|---:|---:|
| 640×427 카메라 계산 | 12.8픽셀 | 49.1픽셀 |
| Blender 카메라에서 재투영 | 12.8픽셀 | 49.1픽셀 |

가장 차이가 큰 곳은 체육관 계단실이다. 한 장의 사진으로 폭과 깊이를 동시에 결정하기 어려워 형상은 추정으로 남겼다. 실제 크기나 위치의 오차를 알기 위해서는 다른 각도의 보정된 사진이나 측량 자료가 필요하다.

Blender에서는 Hanbom.blend를 열고 오른쪽 위 아웃라이너에서 **Aerial reference**를 선택한다. 마우스를 3D 뷰에 두고 Ctrl과 숫자패드 0을 함께 누른 뒤 출력 해상도를 640×427로 바꾸면 된다. 기본 카메라 Overview는 그대로 남아 있다. 웹에서 표시되는 도시와 가로수는 개별 Blender 장면에 포함되지 않는다.

[수원시청](https://n.news.naver.com/mnews/article/421/0000587141)과 [수원 도심](https://blog.naver.com/goodjcs/221074916154)은 추가 검색한 이미지 후보 72건에서 다른 도시의 청사와 주제에 맞지 않는 사진을 제외한 뒤 골랐다. 청사에는 일반 건물 생성 방식을 사용했다. 21개 시점의 참고 자료, 관찰한 부분과 추정한 부분을 [장소별로 정리했다](https://github.com/hslcrb/thehanbom/blob/main/photos.js). 원문은 외부 사이트에서 제공하며 게시 상태가 달라질 수 있다.

## 18 · 체육관과 계단실 다시 맞추기

이 절의 모델과 오차 계산은 17절 이후의 개정판이다. 한봄고의 현재 교명과 이전 교명으로 새로 검색해 이전 두 목록과 썸네일 주소가 겹치지 않는 이미지 후보 136건을 살폈다. 그중 실내, 다른 학교, 배구 대회 사진이 많았다. 사진 원본은 프로젝트에 수록하지 않았다.

[체육관의 지도 윤곽](https://www.openstreetmap.org/way/763497388)을 본관 기준 좌표로 환산하니 중심이 서쪽 약 60.4m, 남쪽 약 33.4m에 있었다. 이전에는 서쪽 52m에 두었다. 본체를 서쪽으로 8.4m, 북쪽으로 1.6m 옮기고 건물 크기를 약 18.5m × 40.4m로 맞췄다. 지도 자료는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0이다.

| 공개 자료 | 관찰한 점과 반영 방법 |
|---|---|
| [학교 제공 항공사진](https://n.news.naver.com/mnews/article/666/0000107977) | 민트색 계단실과 녹색 체육관 사이에는 틈이 보인다. 옥상 턱, 두 개의 마름모, 남쪽 창을 표현했다. 두 건물 사이 간격과 계단실 깊이는 사진 비례로 잡았다. |
| [운동장 쪽 외관](https://blog.naver.com/j0415741122/221540443221) · [농구장 쪽 사진](https://blog.naver.com/morning_ginger/223145465371) | 길게 이어지는 세로 창 11칸과 그 아래 녹색 문, 계단실의 다른 두 방향 창을 확인했다. 창틀의 두께는 추정했다. |
| [운동장에서 남쪽을 본 사진](https://blog.naver.com/pgj5987/222411569454) | 흰 아치형 차양과 그 뒤에 보이는 우체국·한국전력공사의 위치 관계를 대조했다. 골문 앞과 운동장 중간에서 잔디가 닳은 모습은 미터 단위 좌표로 합성했다. |
| [교문과 정류장 사진](https://blog.naver.com/didzhxld/222396246852) | 교문 바깥의 곡면 지붕, 가로등, 접이식 철문, 동관 하층의 주차 공간을 모델링했다. 정류장 02085를 기준으로 지붕을 배치했다. 기둥 수, 벤치와 주차선 간격은 추정했다. 사진 속 동관 상단은 밝은 색이고 항공사진은 붉은 색이다. 항공사진을 따랐다. |

운동장과 체육관 사이로 걸을 때 건물과 창고를 구분해 충돌을 계산한다. 교문과 동관 주차 공간에서는 기둥 사이를 통과할 수 있다. 게임상 통행 구역이며 실제 학교의 출입 안내로 쓸 수 없다.

### 같은 조건에서의 카메라 비교

기존 시계 높이를 실제 Blender 모델의 시계 중심에 맞추고 나무에 가려진 지면 대신 옥탑과 동관 아래쪽 모서리를 골랐다. 새 기준점 13개와 같은 최적화 방식을 두 모델에 적용했다. 이번에는 화각도 함께 추정했다. 17절의 고정 화각 결과와 직접 비교할 수 없다.

| 640×427 이미지에서 계산한 위치 차이 | 중앙값 | 최댓값 |
|---|---:|---:|
| 이전 체육관과 계단실 형상으로 다시 계산 | 9.8픽셀 | 60.5픽셀 |
| 지도와 보조 사진으로 변경한 형상 | 7.5픽셀 | 19.2픽셀 |

`python tools/fit_aerial.py`는 위 비교를 다시 계산한다. `--save`로 실행하면 새 모델의 값과 기준점이 school-camera.json에 기록된다. 웹의 항공 시점과 Blender의 Aerial reference 카메라는 같은 파일을 읽는다. 카메라 위치의 높이는 약 27.8m, 수직 화각은 약 50.1°로 추정했다. Blender와 Three.js에서 기준점을 각각 재투영해 오차를 확인했다. 휴대폰 세로 화면에서는 보이는 범위가 달라진다. 모델과 카메라를 맞추는 데 사용한 사진 한 장에서의 오차로, 실측 위치 오차나 전체 도시의 정확도를 뜻하지 않는다.

## 19 · 탑동과 수원시청

[서수원우체국과 주변 공공건물](https://github.com/hslcrb/thehanbom/blob/main/docs/tapdong.md)은 외관과 간판, 토지와 건물의 관계를 살폈다. 탑동 일대의 이미지 후보 190건에서 다른 지역의 지사, 시설 내부와 무관한 홍보물을 제외했다. 지도 건물 4개를 전용 Blender 모델로 교체하고 지도 윤곽은 보행과 차량 충돌에 남겼다. 옥상과 출입구 사진이 부족한 부분은 추정했다. 교육관과 우체국의 주차면도 모델링을 위해 배치한 것이다.

[수원시청](https://github.com/hslcrb/thehanbom/blob/main/docs/cityhall.md)의 본관과 별관은 기존 지도에 독립된 건물 태그가 없어 자동 생성에서 빠졌었다. 건물 외곽선과 여러 방향에서 본 사진으로 별관, 정문, 진입로와 조경을 만들었다. 정문에서 청사 현관 앞까지 약 49m를 걸을 수 있고 실내는 연결하지 않았다.

[한봄고와 주요 장소 6개 장면](https://twin.thehanbom.rhee.life/downloads/hanbom-blender.zip)과 [탑동·수원시청 2개 장면](https://twin.thehanbom.rhee.life/downloads/suwon-blender.zip)을 분리해 각각 Workers의 정적 파일 제한인 25MiB 이내로 만들었다. 두 파일과 [검증값](https://twin.thehanbom.rhee.life/downloads/SHA256SUMS)을 같은 디렉터리에 저장한 뒤 `sha256sum -c SHA256SUMS`로 온전하게 받았는지 검사할 수 있다.

## 20 · 지도에 있는 층수로 창문 줄 맞추기

도시 외벽에서 층수를 높이 ÷ 3.15m로 계산하니, 지도에서 18층으로 표기한 48m 아파트에 창이 15줄만 보였다. 지도 자료를 다시 읽어 미터 높이와 지상층 수를 별도로 처리했다. 25층처럼 단위가 있는 표기도 읽고, 한 윤곽에 여러 동의 층수가 함께 적힌 경우에는 단일 층수를 지정하지 않았다. 높이가 유효하고 층수를 읽기 어려운 경우에는 미터 높이를 유지한다.

| 20.48km 사각형 안 기존 건물 윤곽 55,910개 | 윤곽 수 |
|---|---:|
| 높이와 단일 지상층 수가 모두 있음 | 8,585 |
| 높이만 있음 | 38 |
| 단일 지상층 수만 있음 | 2,080 |
| 둘 다 유효한 값이 없음 | 45,207 |

단일 지상층 수 10,665개 중 7,831개가 높이에서 역산한 층수와 달랐다. 최초 꼭짓점이 수원시 경계 안에 있는 37,081개로 좁히면 층수는 4,470개, 미터 높이는 3,561개에 있다. 지도 태그가 현재의 건축물대장이나 실측값과 일치하는지는 확인하지 못했다.

`tools/map.py`가 `public/suwon.json`과 같은 순서로 `public/storeys.bin`을 만든다. 한 행당 한 바이트이며 최상위 비트는 유효한 높이 표기, 나머지 7비트는 지상층 수를 나타낸다. 0은 단일 층수 자료가 없음을 뜻한다. © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).

수원 아파트 외관·전경 관련 이미지 후보 192건에서 [화서역](https://blog.naver.com/hs01e/224485479091), [정자동](https://blog.naver.com/tack2080/221768701186), [호매실동과 금곡동](https://blog.naver.com/present-today/223395194735) 사진을 비교했다. [화서역 파크푸르지오](https://github.com/hslcrb/thehanbom/blob/main/docs/hwaseo.md)는 14개 동을 따로 만들었다. 수원시 공동주택현황과 대조한 범위, 동별 수치와 가정은 별도 문서에 적었다.

## 21 · 지동의 주택과 옥상

공개 이미지 후보 115건 중 [노을빛전망대](https://blog.naver.com/kiy8915/220023239623), [지동 옥상에서 본 주택](https://blog.naver.com/ji_dong479/20139018771), [골목에서 보이는 지붕](https://blog.naver.com/suwonloves/223839032847)을 대조했다. 20절과 이 절의 검색 결과에는 중복 사진과 무관한 장소도 섞여 있다. [지동 전경](https://twin.thehanbom.rhee.life/#jidong)은 지도상의 전망대 위치 부근에서 동북쪽을 본다. 시점 높이 47m는 연출값이다. 가까운 주택은 옥상 테두리를 세우고 지붕 삼각형 안에 들어가는 경우 계단실과 덮개를 놓는다. 옥상 색과 계단실 위치는 개별 건물마다 확인하지 못했다.

[Overture Maps 건물 테마와 Qian Shi 외의 동아시아 건물 자료](https://github.com/hslcrb/thehanbom/blob/main/docs/infill.md)에서 기존 지도와 겹치지 않는 윤곽 9,114개를 추가했다. OSM 관계 2409182로 경계를 만들고 첫 꼭짓점의 포함 여부를 확인하니 추가분 중 4,591개가 수원시 안에 있었다. 두 자료를 합친 광역 윤곽은 65,024개, 같은 기준으로 시 안에는 41,672개다. 필터에서 빠진 집과 촬영 시기에 따른 차이로 실제 주택 사진에 비해 집 사이가 넓게 비어 보이는 구역이 있다. 실측 자료나 공식 건물 총계로 사용할 수 없다.

보충 자료는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공한다. © Overture Maps Foundation, © OpenStreetMap contributors, [Qian Shi 외 (2023)](https://doi.org/10.5281/zenodo.8174931), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 선별, 좌표 변환, 단순화와 높이 추정을 거쳤다.

## 22 · 학교 건너편에서 88번 타기

[경기버스정보](https://www.gbis.go.kr/gbis2014/schBus.action?gubun=busInfo&searchText=88&routeId=200000107) 노선별 정류장 목록과 좌표를 대조했다. 한봄고 정류장은 교문과 같은 쪽에 02085, 맞은편에 02084가 있다. [수원역 방면 승차](https://twin.thehanbom.rhee.life/#bus)는 맞은편에서 시작한다. 88번 3번째 정류장 서부공영차고지부터 18번째 정류장 수원역6번출구.AK플라자까지 16개를 이었다. 실제 노선은 그 뒤에도 계속된다. 모의 주행 거리는 전체 약 6.67km, 학교부터 약 5.69km다.

버스와 탑동 정류장을 두 차례 검색해 얻은 이미지 후보는 각각 177건과 83건이다. 다른 회사와 다른 노선도 섞여 있어서 [블루시티 사선 사진](https://blog.naver.com/busmuseum/223666346249), [뒤쪽](https://blog.naver.com/busmuseum/223343263443), [승하차문](https://blog.naver.com/rdq030425/222145204862)과 다른 연식의 외관을 비교했다. [버스 제작 기록](https://github.com/hslcrb/thehanbom/blob/main/docs/bus.md)에 쓴 형태를 골라 Blender에서 앞뒤 문, 좌석, 손잡이와 와이퍼를 분리했다. 실제 번호판과 광고는 옮기지 않았다.

[차 밖에서 본 정차 장면](https://github.com/hslcrb/thehanbom/blob/main/docs/views/bus.jpg)과 [차내 시점](https://github.com/hslcrb/thehanbom/blob/main/docs/views/bus-cabin.jpg)은 브라우저에서 캡처했다. 학교 근처를 걸을 때에도 버스가 다가온다. 진행 방향의 신호에 맞춰 감속하고 문을 닫은 뒤 출발한다. 경로를 0.5m 간격으로 나눠 차축과 범퍼 위치를 검사하니 한국산업인력공단 직전 우회전에서 연석 쪽으로 너무 빨리 접근했다. 급커브 근처는 차로를 유지하게 수정했다. 16개 하차 지점에서 표지판과 차체를 피하도록 했고, 수원역 하차 후에는 광장 계단 앞으로 향하는 약 171m의 보행 경로를 검사했다. 실제 교통량, 배차 시각이나 보행자 흐름을 모델링하지 않았다.

## 23 · 권선구청에서 보건소로

[구청 청사안내도](https://ksun.suwon.go.kr/submain_view.asp?TopID=sub01&MenuID=sub0106)와 [보건소 위치](https://health.suwon.go.kr/sub.asp?page_code=sub010302)를 확인하고 청사 출입구와 주차장, 녹지에 주목했다. [추가 검색](https://github.com/hslcrb/thehanbom/blob/main/docs/gwonseon.md)에서는 미리보기 185건을 더 살폈다. 2016년 게시물에서 회색으로 보이던 현관 차양은 2023년과 2026년 사진에 맞춰 노란색으로 만들었다. 게시일과 촬영일은 다를 수 있다. [구청 앞](https://twin.thehanbom.rhee.life/#gwonseon-gate)과 [보건소 주차장](https://twin.thehanbom.rhee.life/#health-center)에서 출입문 앞까지 걸어갈 수 있다. 실내와 개별 주차 차량의 위치는 확인하지 못했다.

## 24 · 지동의 저층 건물과 지면

[저층 주택 선별 과정](https://github.com/hslcrb/thehanbom/blob/main/docs/infill.md)을 바꿨다. 2026년 5월 31일 Sentinel-2 적색·근적외선 영상과 갱신된 토지 경계를 대조해 1,959개 윤곽을 추가하고 648개를 제외했다. 지동 시점 반경 300m의 보충 윤곽은 131개에서 195개가 됐다. 광역 보충 자료는 10,425개다. OSM과 합치면 **66,335개**이고 첫 꼭짓점이 시 경계에 있는 것은 **42,496개**다. 21절과 동일한 집계 기준이며 누락과 시점 차이가 있다. Contains modified Copernicus Sentinel data (2026).

[수원 지면 사진과 출처](https://github.com/hslcrb/thehanbom/blob/main/docs/parcels.md)는 주차장과 공원, 농지 등 3,355개 지도 구역의 표면을 구분하는 데 참고했다. 검색 결과 485건에는 중복과 타 지역도 포함된다. 나무는 [탑동과 영통 등지의 수관 사진](https://github.com/hslcrb/thehanbom/blob/main/docs/trees.md)을 비교하고 가지, 역광과 그림자를 조정했다. [창문과 저층 현관](https://github.com/hslcrb/thehanbom/blob/main/docs/facade.md)은 수원 사진에서 자주 보이는 특징을 참고했다. 주택 앞 길을 향한 벽면을 찾아 현관 위치를 추정한다. 각 집의 실제 모습이나 문 위치를 확인한 것은 아니다.

## 25 · 수원역 밖의 경부선

[수원역 북쪽 조망](https://twin.thehanbom.rhee.life/#gyeongbu)에서는 역을 향해 들어오는 선로가 갈라진다. [선로 사진과 지도](https://github.com/hslcrb/thehanbom/blob/main/docs/tracks.md)에서 지상의 표준궤 경부선을 골랐다. 40개 지도 선형에서 얻은 99개 구간은 병행 선로와 측선을 각각 더해 28.9km다. 철길 사진 후보 70건에서 승강장과 육교 등 시점이 다른 6건을 자세히 비교했다. 게임 지형의 비탈에 묻히던 침목을 줄이기 위해 선로 양옆의 고도도 읽었다. 레일과 침목의 입체 정점 1,167,100개를 지형과 대조했을 때 최소 높이 차는 약 1.5cm였다. 실제 높이나 운행 가능성을 검증하는 수치는 아니다. 철교와 지하 구간, 열차는 생략했다.

[원본 6개](https://twin.thehanbom.rhee.life/downloads/hanbom-blender.zip)와 [추가 5개](https://twin.thehanbom.rhee.life/downloads/suwon-blender.zip)에 나눠 Blender 편집본을 배포한다. 웹 탐방에는 32개 시점과 각각의 사진 출처가 있다. 지면과 선로, 골목의 일반 건물은 웹에서 지도 자료로 생성한다. 도로·건물·선로·토지 경계의 지도 원본은 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), 가공 자료는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다.

## 26 · 사진 자료실

[수원 사진 자료실](https://twin.thehanbom.rhee.life/references/)에는 위 글과 주제별 제작 기록, 32개 탐방 시점에서 참고한 원문 주소를 모았다. 16개 주제에 걸쳐 같은 주소는 한 번만 세어 145곳이다. 검색 결과에 나타났던 후보 수와 구별하며, 원문에 실린 개별 사진 장수나 서로 다른 촬영자의 수는 알 수 없다.

자료실의 미리보기는 전부 게임 화면이다. 실제 사진은 원문에서 볼 수 있다. 검색창에 장소나 설명, 출처 이름을 넣으면 관련된 주제를 펼친다. 원문은 사진 외에 차량 제원, 방문 기록, 다른 지역의 비교 사례도 담고 있다. 일부 원문은 로그인 또는 글쓴이의 공개 설정에 따라 접근이 달라질 수 있다.

## 27 · 교문에서 동관 주차장으로

[교문](https://twin.thehanbom.rhee.life/#entrance)에서 앞으로 걸어가면 차량 통로가 농구장 옆까지 이어진다. [동관 주차장](https://twin.thehanbom.rhee.life/#east-wing)에서 돌아서서 교문 방향으로 나오고, 왼쪽으로 돌아 배수로를 건너면 [체크무늬 천장 아래 보행로](https://twin.thehanbom.rhee.life/#east-walk)가 있다. 주차장 벽으로 막혀 있던 공간을 열고 차륜 멈춤턱과 원형 난간, 노란 유도선, 회색 보도블록을 만들었다. 웹에서는 승용차 11대와 그늘을 별도로 배치했다. Blender 파일에는 주차장 카메라와 천장 쪽 보조광을 넣었다.

이번 검색의 새 이미지 후보는 800개 주소였다. 제목과 주변 지명을 기준으로 53건을 추렸다. [동관 제작 기록](https://github.com/hslcrb/thehanbom/blob/main/docs/east.md)에 같은 건물을 서로 다른 연도와 각도에서 찍은 사진을 정리했다. 주차장 안에서는 같은 줄의 기둥 너머로 세 대가 나란히 서고, 천장의 체크무늬가 보행로 위에만 이어지는 모습이 보였다. 덕분에 단순히 교문 쪽 세 칸만 열어 둔 기존 모델을 수정할 수 있었다.

640×427 항공사진의 기준점 13개를 그대로 두고 건물과 카메라를 다시 맞췄다. 중앙값은 7.53픽셀에서 4.87픽셀로 줄었다. 동관을 제외한 9개 기준점에만 맞춘 카메라에서도 동관 네 점의 평균 오차가 19.50픽셀에서 11.50픽셀로 줄었다. 최대 오차 16.27픽셀과 위치별 차이가 남아 있다. 이 값은 한 사진 위의 차이로, 실제 위치 오차를 m로 환산할 수 없다.

## 28 · 교문 옆 점포와 탑동시민농장

[학교 앞 상가](https://twin.thehanbom.rhee.life/#corner)는 두 건물 목록에 없었다. [주소와 건축면적, 연도별 사진](https://github.com/hslcrb/thehanbom/blob/main/docs/corner.md)을 확인하고 상가를 따로 만들었다. 2021년과 2023년의 간판이 달라 2023년 모습으로 잡았다. 출입문, ATM, 탁자와 옆길이 겹치지 않도록 배치했다. 실내는 생략했다.

[학교 북동쪽](https://twin.thehanbom.rhee.life/#school-fields)의 비닐하우스를 지나 [탑동시민농장](https://twin.thehanbom.rhee.life/#tapdong-farm)으로 갈 수 있다. [농지 조사](https://github.com/hslcrb/thehanbom/blob/main/docs/farmland.md)에서 미리보기 138건을 찾고, 수원시의 안내와 여러 시기에 촬영한 방문 사진을 구분해 비교했다. 학교 주변 지도에 나온 경작지 13곳의 이랑 3,603구간과 시민농장에 배치한 183구간은 지형을 따라간다. 실제 농장의 필지별 작물과 경계, 온실 배치는 확인하지 못했다.

## 29 · 보행자와 88번에 양보하는 차

학교 앞 도로와 수원 시내의 차로에서 [주변 승용차](https://github.com/hslcrb/thehanbom/blob/main/docs/traffic.md)가 달린다. 일방통행 방향과 도로 폭을 확인하고 보행자와 88번 버스, 다른 차량과의 간격을 계산한다. 가까운 곳에 최대 31대, 저사양 모드에는 최대 17대를 표시한다. 직접 운전하거나 버스에 탑승하면 주변 승용차를 숨긴다. 신호 주기, 차량 수와 속도는 장면을 위한 설정이다.

[사진 자료실](https://twin.thehanbom.rhee.life/references/)에서 19개 주제, 37개 시점과 원문 주소 157개를 검색할 수 있다. 사진은 원문에서 열고, 자료실의 대표 이미지는 해당 시점의 게임 화면으로 확인할 수 있다. 원문 링크 수에는 지도·기사·학교 자료도 포함된다.

## 30 · 운동장에서 시계를 올려다보기

[현관](https://twin.thehanbom.rhee.life/#clock)에서 해 모양 버튼을 누르고 시간을 바꾸면 시침과 분침, 그늘, 창문에 비치는 구름의 색이 바뀐다. 양쪽 계단을 이용해 운동장에서 단상 위로 걸어갈 수 있다. [시계와 골조를 참고한 사진](https://github.com/hslcrb/thehanbom/blob/main/docs/portico.md)에서 보이는 시계판을 따라 숫자와 눈금을 만들고, Blender에서는 시침과 분침을 독립된 물체로 두었다. 웹에서는 빛의 방향을 정하는 시각에 맞춰 돌린다.

[농구 코트 안쪽](https://twin.thehanbom.rhee.life/#court-floor)에서 본관 쪽을 보면 파란 보호대를 댄 받침이 보인다. [2021년과 2023년 사진, 두 기사의 전경](https://github.com/hslcrb/thehanbom/blob/main/docs/court.md)을 비교해 파란 타일과 가장자리 선을 넣었다. [펜스 바깥](https://twin.thehanbom.rhee.life/#court)에서는 마름모 그물과 동관 사이에 배수 덮개가 이어진다. 이동식 농구대의 위치와 사진 촬영 후의 변화는 확인하기 어렵다.

## 31 · 담장과 권선로 너머

[운동장 남쪽](https://twin.thehanbom.rhee.life/#south)에서는 낮은 목재 바닥과 차양 너머로 지주대가 달린 나무가 보인다. [운동장과 가로수 사진](https://github.com/hslcrb/thehanbom/blob/main/docs/trees.md) 미리보기 234건을 검토해 담장 안쪽의 키 큰 나무와 낮게 다듬은 울타리, 흙길과 금속 배수로를 구분했다. 수목의 종류와 개별 위치는 추정했다.

[권선로 상가](https://twin.thehanbom.rhee.life/#rear)는 학교 항공사진에서 동관 너머로 보이던 건물들이다. [주소와 건축면적](https://github.com/hslcrb/thehanbom/blob/main/docs/rear.md)을 바탕으로 배치한 세 동이 학교 항공 시점에서 사진보다 왼쪽으로 약 35~53픽셀 치우쳐 보인다. 한 장의 사진에 맞추면 실제 주소와 어긋날 수 있어 주소 기반 배치를 유지했다. 학교 건물 자체는 640×427 항공사진의 기준점 13개에서 오차 중앙값 4.87픽셀, 최대 16.27픽셀이다. 두 비교는 대상이 다르다.

## 32 · 팔달산에서 광교산까지

[팔달산 북동쪽 조망](https://twin.thehanbom.rhee.life/#paldal-view)에서 지도에 있는 건물 위로 [광교산](https://twin.thehanbom.rhee.life/#sirubong)이 올라온다. [칠보산](https://twin.thehanbom.rhee.life/#chilbo)에서는 여러 겹의 봉우리가 시내 너머로 이어진다. 사진 검색에서 중복을 뺀 미리보기 주소 415개 중 192개를 모아 봉우리가 겹치는 순서와 원근감을 비교했다. [산지 고도](https://github.com/hslcrb/thehanbom/blob/main/docs/ridges.md)를 보정한 뒤 광교산 시루봉에 가장 가까운 격자점은 553m에서 571m가 됐다. 지도 표고와는 11m 차이가 난다.

20.48km 사방의 이동 영역 바깥에 160m 간격 배경 지형을 연결했다. [원경에 남기는 고층 건물](https://github.com/hslcrb/thehanbom/blob/main/docs/skyline.md)은 가까이 다가가면 같은 자리에서 창과 옥상이 보이는 모델로 바뀐다. 건물별 높이 정보가 빠진 곳은 추정했다.

[사진 자료실](https://twin.thehanbom.rhee.life/references/)의 23개 주제에 43개 시점과 원문 주소 172개를 연결했다. 기사와 방문기, 학교와 차량 관련 자료 등을 한 주소에 한 번씩 세었다. 미리보기는 3D 화면이며 실제 사진은 각 원문에서 확인한다.

## 33 · 벽돌길에서 단상까지

관람석 뒤에서 찍은 사진이 계단의 방향을 다시 살피는 단서가 됐다. 차양 밑은 단상과 붉은 통로 사이의 턱이 낮고, 운동장으로 내려가는 계단 쪽은 여러 단이다. [현관 자료](https://github.com/hslcrb/thehanbom/blob/main/docs/portico.md)를 대조하고 계단을 운동장 쪽으로 돌렸다. 뒤쪽 [벽돌길](https://twin.thehanbom.rhee.life/#brick-walk)을 높여 단상 너머까지 연결했다. 모형에서 눈높이 변화를 계산할 때 벽돌길은 0.681m, 단상은 0.8m 높이로 설정했다. 실제 높이는 확인되지 않았다. 내보낸 GLB에 수직 광선을 쏘아 계단 한 단씩과 벽돌길 네 곳에서 보행 높이와 맞는지 확인한다.

[단상 옆](https://twin.thehanbom.rhee.life/#steps)에서 접근하면 은색 지붕의 이음매와 지주 받침, 둥근 화분을 볼 수 있다. 본관 남쪽 [창](https://github.com/hslcrb/thehanbom/blob/main/docs/facade.md)에는 각도에 따라 유리 안쪽으로 들어가 보이는 커튼을 달았다. 창가에는 [조경수와 관목](https://github.com/hslcrb/thehanbom/blob/main/docs/trees.md)을 심었다. 수종과 창 안쪽의 모습은 추정했다.

## 34 · 카메라로 비교한 현관과 학교 뒤 풍경

[정면 사진과 모델](https://twin.thehanbom.rhee.life/references/compare/#field)에서 시계와 벽, 기둥 등의 기준점 12개를 비교했다. 800×450 사진에서 거리 오차 중앙값은 12.15에서 6.83픽셀로 줄었다. 최대 오차는 41.83에서 42.27픽셀로 늘었다. 기둥 밑동 두 곳은 사진보다 높게 보인다. [항공 시점](https://twin.thehanbom.rhee.life/references/compare/#aerial)은 기준점 13개로 따로 검사했다. 수치는 원본 사진 속 거리이고, 지도에서 몇 m 차이인지 판단할 수 없다.

북동쪽 [푸른지대 골프클럽](https://twin.thehanbom.rhee.life/#golf)은 [지도 윤곽과 사진](https://github.com/hslcrb/thehanbom/blob/main/docs/golf.md)에 맞춰 초록색 그물과 철탑, 세 층의 타석을 만들었다. 학교에서 본 그물의 위치는 사진과 가로 약 60픽셀 차이가 있다. 학교 항공사진과 연결한 시설의 이름은 추정이다.

[사진 자료실](https://twin.thehanbom.rhee.life/references/)에서 25개 주제와 원문 주소 181개, 47개 탐방 시점을 볼 수 있다. 미리보기와 위치 비교 화면의 배경은 모두 게임에서 촬영했다. 사진은 원문을 열어 확인할 수 있다.

## 35 · 운동장 두 곳에서 본 본관

34장에서 가장 많이 어긋난 곳은 지주 밑동이었다. 단상과 벽돌길에 올라서 보면 교실 창턱이 길에서 불과 27cm가량 높았다. 1층의 기준 높이와 위층의 반복 간격을 따로 확인했다.

[창틀 비교](docs/bays.md)에서 정면 44곳과 사선 52곳의 모서리를 표시했다. 지도에 보이는 계단실 사이의 폭 약 74.08m를 16등분하면 창 한 묶음의 간격이 약 4.63m다. 두 사진에서 각각 추정한 상층 높이는 3.613m와 3.607m였다. 모델 상층의 층고 3.64m는 유지했다. 1층 바닥과 창을 올리고 지주 간격과 차양을 고쳤다. 5층 흰색 가림판, 연두색과 미색 커튼, 양끝 옥탑 사이의 실외기 네 무리, 서쪽 끝의 둥근 차양도 반영했다.

| 사진별 기준점 | 중앙값 변화 | 최대 차이 변화 |
|---|---:|---:|
| [항공 13곳](https://twin.thehanbom.rhee.life/references/compare/#aerial) | 4.87 → 3.56 | 16.27 → 11.59 |
| [운동장 사선 12곳](https://twin.thehanbom.rhee.life/references/compare/#field) | 6.83 → 3.73 | 42.27 → 7.31 |
| [운동장 정면 12곳](https://twin.thehanbom.rhee.life/references/compare/#assembly) | 5.78 → 2.38 | 31.37 → 4.33 |

항공은 640×427, 운동장은 각각 800×450 크기에서 잰 픽셀 거리다. 같은 게시물에서 찾은 운동장 두 장은 서로 다른 구도다. 각 사진에 시야각과 시점을 맞춘 뒤 Blender와 브라우저에서 같은 기준점을 다시 투영했다. 이 수치는 [모델을 만드는 데 쓴 사진과의 차이](docs/portico.md)다. 1층 높이와 창호 재료, 가려진 부분의 실제 치수는 여전히 확인되지 않았다.

## 36 · 운동장의 그늘과 골대

[벽돌길](https://twin.thehanbom.rhee.life/#brick-walk)에서는 둥근 차양 밑과 운동장 바깥쪽이 서로 다른 양의 빛을 받는다. Blender에서 내보낸 학교 장면의 바닥과 차양 밑, 남쪽 벽에 약 202만 곳을 잡아 64방향씩 광선을 쏘았다. 이 결과로 [건물과 지붕이 가리는 간접광](docs/facade.md)을 줄였다. 시간에 따라 움직이는 햇빛과 나무 그림자는 웹에서 따로 계산한다. 하늘을 가리는 물체와 카메라에서 보이는 물체가 다른 곳에서는 어둡기가 어긋날 수 있다.

[운동장 사진 다섯 묶음](docs/goalposts.md)을 비교했다. 2023년에는 청색 기둥 보호대와 경사진 흰 그물을 가진 작은 골대가 두 개 보인다. 골대를 Blender에 만들고 [슛 연습](https://twin.thehanbom.rhee.life/#football-campus)에서도 동일한 가로대와 기둥이 공을 막도록 했다. 골라인 안쪽으로 조금 더 걸어갈 수 있고 양옆과 뒤의 그물이 보행을 막는다. 촬영일과 잔디 상태가 제각각이라 골대 위치와 규격은 추정했다.

## 37 · 권선로와 서부로가 만나는 높이

[권선구청고가차도](https://twin.thehanbom.rhee.life/#overpass)의 두 진입 경사와 측도, 방호망, 가로등을 [항공사진과 상가에서 본 사진](docs/streetside.md)에 맞춰 만들었다. 고가를 올라간 승용차가 교차로에서 방향을 바꾸거나 후진해도 상판 위에 남도록 진입 경로를 추적한다. 아래쪽 서부로를 지나는 [88번](https://twin.thehanbom.rhee.life/#bus)은 교량에 다가가면 외부 카메라를 낮춘다. 화면 비율 두 가지와 확대 양끝, 여덟 방향, 다섯 위치에서 버스와 카메라 사이에 상판이 끼는지 검사했다. 실제 경사도와 통과 높이는 측량하지 않았다.

[사진 자료실](https://twin.thehanbom.rhee.life/references/)에 26개 주제, 49개 탐방 시점과 중복을 뺀 원문 주소 193개를 연결했다. 학교 안내 책자의 배경은 편집되어 있어 먼 산의 위치를 판단하는 근거로 사용하지 않았다. 자료실과 비교 화면의 배경은 웹에서 촬영한 게임 화면이다.

## 38 · 도로에서 본 한봄고 정문

[2023년 길 건너편 사진과 같은 구도](https://twin.thehanbom.rhee.life/#portal)로 보면, 왼쪽에는 동관 아래 주차장이 있고 교문 오른쪽에 편의점이 있다. 그 사이로 동관 옆 진입로가 보여야 한다. 이전 모델은 교문 가운데를 주차장 아래 통로에 맞춰 놓았다. [교문 사진 여러 장](docs/gatehouse.md)과 학교 배치를 대조해 위치를 동쪽으로 12m 옮겼다. 두 돌기둥 사이를 걸어 들어갈 수 있고 왼쪽으로 꺾으면 주차장으로 이어진다. 기둥 사이 간격은 추정했다.

[교문 표찰 앞](https://twin.thehanbom.rhee.life/#gate-sign)에서 보면 녹색 바탕 금색 한글, 교대로 밝아지는 석판, 안쪽 홈에 들어간 접이식 철문이 보인다. 표찰을 처음 만들 때 글자 주변 여백까지 글자 크기로 계산해 글자가 작게 나왔다. 글자의 외곽으로 폭과 높이를 정하고 돌출 깊이는 따로 제한했다. Blender에서 생성하려면 Noto Sans CJK Bold와 Noto Serif CJK Bold가 필요하다. 완성본에는 입체 글자가 메시로 들어 있다.

[교문 비교 화면](https://twin.thehanbom.rhee.life/references/compare/#portal)의 원문 사진은 800×580이다. 카메라를 맞춘 14곳에서 픽셀 거리의 중앙값은 2.37, 최대는 6.14다. 별도로 확인한 상가의 모서리는 20.57픽셀 어긋난다. 같은 사진 안에서도 검증 결과가 달라지는 예다. 카메라를 맞출 때 사용한 좌표와 계산 과정은 gate-camera.json과 tools/fit_gate.py에서 확인할 수 있다.

## 39 · 동관에서 편의점까지

[한봄고 브로슈어와 주차장 사진](docs/east.md)에서 동관의 붉은 돌출부와 창 위치, 실외기 앞줄, 남서쪽 낮은 벽과 계단의 방향을 확인했다. 북쪽 계단이 위층에 닿기 전에 수평 바닥과 겹치던 부분을 고쳤다. 계단과 복도는 외관으로만 볼 수 있다. 학교 실내를 추정해 열지 않았다. [상가 외장 시공 사진](docs/corner.md)에서 옆면의 창과 배관을 확인했다. 1층 진열대와 상품의 배치, 주변에 세워 둔 차의 색과 종류는 연출했다.

Blender 원본은 학교·수원역 등 다섯 장면과 시청·차량 등 여섯 장면으로 나눴다. 게임 화면과 제작기는 [별도 ZIP](https://twin.thehanbom.rhee.life/downloads/suwon-guide.zip)에 모았다. [사진 자료실](https://twin.thehanbom.rhee.life/references/)에는 27개 주제에 탐방 시점 51개와 중복을 뺀 사진·기사 원문 주소 200개를 연결했다. 한 글에 사진이 여러 장 포함되기도 하므로 원문 수와 사진 수는 다르다.

## 40 · 단지 최고층수와 건물 한 동의 높이

[수원시 공동주택 현황](https://www.data.go.kr/data/15068914/fileData.do)과 시청 자료에서 층수 표기가 일치한 432개 단지를 대조했다. 지도상 한 주거 구역 안에 대표점이 있고 이름 또는 도로명 주소가 일치하며 층수가 하나의 숫자로 적힌 120개 단지를 골랐다. 그 경계 안에서 찾은 공동주택 윤곽 782개 중 261개는 지도에 기록된 층수와 시 자료의 값이 달랐다. 단지의 최고층수는 낮은 동의 층수를 알려주지 않는다. 이 수치를 개별 건물에 적용하지 않았다.

주변 도시를 포함한 20.48km 정사각형 안의 기존 지도 윤곽 55,910개 가운데 독립적인 높이와 층수 기록이 모두 있는 경우는 8,585개, 높이만 38개, 층수만 2,080개다. 나머지 45,207개에는 두 항목이 모두 없다. [추가한 저층 건물](docs/infill.md) 10,425개도 높이를 추정했다. 지상의 건물을 하나씩 실측한 자료가 있어야 이 부분을 검증할 수 있다.
