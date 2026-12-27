# 수원 저층 건물 외곽선 보충

`public/infill.json`은 기존 지도에서 건물 윤곽이 드문 구역을 보완하는 **추정 건물 10,425동**이다. 이전 판 9,114동에서 1,959동을 추가하고 648동을 제외했다. 기존 `public/suwon.json`의 건물 55,910동은 그대로다. [수원시 행정경계](https://www.openstreetmap.org/relation/2409182) 안에 첫 꼭짓점이 있는 보충 건물은 4,591동에서 5,415동으로 늘었다. 기존 37,081동을 합하면 42,496동이다. 격자에는 인접 시군도 포함된다.

| 기준점 | 로컬 좌표 (동쪽, 남쪽) m | 반경 300 m 내 이전 판 | 이번 판 |
| --- | --- | ---: | ---: |
| 지동 조망점 | (4660, −2192) | 131 | 195 |
| 서호서로·서둔로192번길 일대 | (1100, −1100) | 230 | 272 |
| 팔달문로·세지로 일대 | (4750, −2250) | 181 | 247 |
| 화양로21번길 일대 | (2300, −2100) | 138 | 164 |
| 한봄고 기준점 | (−55, 68) | 0 | 4 |

표는 보충 건물의 면적 중심점까지 수평거리로 집계했다. 모델별 충돌 영역과 카메라 주변을 별도로 비우기 전 파일 기준이다. 지동 반경 500 m에서는 280동에서 427동으로 늘었지만, 120 m 안에서는 39동에서 37동으로 줄었다. 한봄고 반경 120 m 안에 추가된 후보는 없다.

## 원자료와 이용 조건

- [Overture Maps Foundation, Buildings 2026-12-16.0](https://stac.overturemaps.org/2026-12-16.0/buildings/building/collection.json)의 [GeoParquet 00504](https://stac.overturemaps.org/2026-12-16.0/buildings/building/00504/00504.json)에서 읽었다. [건물 테마의 출처와 라이선스](https://docs.overturemaps.org/attribution/#buildings)는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다.
- 개별 행의 단일 출처가 [Qian Shi, Jiajun Zhu, Zhengyu Liu, Haonan Guo, Mengxi Liu, Zihong Liu, Xiaoping Liu (2023), *A first high-quality vector data of buildings in East Asian countries based on a comprehensive large-scale mapping framework*](https://doi.org/10.5281/zenodo.8174931)이고 이용 조건이 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)인 항목만 사용했다. 출처 메타데이터의 버전은 2024-11-01이다.
- 기존 도로·녹지·건물·물 경계는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0이다. 지표면 마스크는 © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)이다.
- 선별, 좌표 변환, 단순화와 높이 추정을 거친 **보충 데이터베이스는 ODbL 1.0으로 제공**한다. [전체 가공본](../public/infill.json)과 [가공 코드](../tools/infill.py)를 함께 공개한다. 공공기관의 건물대장이나 현황도와 다른 부분이 있을 수 있다.
- [Geofabrik 대한민국 추출본](https://download.geofabrik.de/asia/south-korea.html)에서 2026-12-26 21:21:21 UTC 기준 OSM 토지 경계도 확인했다. © OpenStreetMap contributors, ODbL 1.0.
- 식생 판별에는 [Sentinel-2 L2A, 타일 52SCG, 2026-05-31](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_52SCG_20260531_0_L2A)의 적색과 근적외선 밴드를 활용했다. Contains modified Copernicus Sentinel data (2026).

## 취득과 재생성

프로젝트 최상위에서 기존 `public/suwon.json`, `public/surface.png`, `lakes.json`을 유지한 채 실행한다. 검증 환경은 Python 3.12다. Geofabrik의 날짜별 추출본은 보관 기간이 제한되므로 동일한 결과를 재현하려면 원본 파일을 보관해야 한다. 다른 경로는 `--osm 파일 --bands 디렉터리`로 지정한다.

```sh
python -m pip install numpy==2.5.5 pillow==13.0.0 pyarrow==27.0.0 shapely==2.2.0 osmium==4.4.0 rasterio==1.5.2
curl -fL https://download.geofabrik.de/asia/south-korea/south-korea-261226.osm.pbf -o /tmp/kr.pbf
base=https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/52/S/CG/2026/5/S2B_52SCG_20260531_0_L2A
curl -fL "$base/B04.tif" -o /tmp/B04.tif
curl -fL "$base/B08.tif" -o /tmp/B08.tif
python tools/infill.py
node --test test/infill.test.js
```

공식 STAC 항목에서 AWS 파일 주소와 크기를 읽는다. HTTP 범위 요청으로 파일 끝의 메타데이터를 받아 격자와 겹치는 행 그룹 9개만 읽는다. 같은 배포본이 공개 서버에 남아 있어야 한다. 새 배포본에서는 공간 분할 번호가 달라질 수 있어 해당 컬렉션 경계와 출처를 다시 확인해야 한다.

## 선별 과정

1. 원점 126.97° E, 37.26° N에서 동쪽으로 경도 1°당 88,700 m, 남쪽으로 위도 1°당 111,000 m를 적용했다. 앱의 동서 −5,120…15,360 m, 남북 −10,240…10,240 m 안에 완전히 들어오는 해당 출처의 외곽선은 39,125개였다.
2. 면적 24~520 ㎡의 유효한 단일 폴리곤 중 구멍이 없고 닫힘점 포함 21점 이하인 것만 남겼다. 둘레의 제곱이 면적의 26배 미만이어야 한다. 36 ㎡ 미만은 21배 미만으로 제한했다. 길쭉한 온실이나 적치물 오인식을 줄이는 기준이다.
3. 외곽선에서 기존 건물까지 0.85 m 초과, 공원·수림까지 1.5 m 초과, 저수지·물 경계까지 3 m 초과, 하천 중심선까지 5 m 초과의 간격을 요구했다. 도로 중심선에서는 지도상 반폭에 0.4 m를 더해 비웠다. 별도로 공사장·아파트·학교·주차장·농지·운동장 등 OSM 닫힌 선 10,785개에서 1 m를 초과해 떨어져야 한다. 격자 서북쪽 화물 적치 추정 구역은 비웠다. 21,419개가 남았다.
4. 정수 미터 격자에 맞추고 0.48 m 허용 오차로 단순화했다. 면적 변화가 15%를 넘거나 원본 외곽선과 교집합 면적이 합집합의 80% 미만인 후보를 제외했다. 형태·범위·간격을 다시 검사해 20,764개가 남았다.
5. 중심점이 10 m 지표면 마스크의 녹지·농지·나지·수면 등에 해당하거나 폭 4 m 이상 도로가 72 m 안에 없으면 제외했다. 센티널 영상의 같은 위치에서 식생지수 `(B08−B04)/(B08+B04)`가 0.55 이상이거나 값이 없는 후보도 제외했다. 이 배포본은 반사도 오프셋을 이미 적용했다. 12,025개가 남았다.
6. 좌표를 반올림하기 전이나 후에 후보끼리 0.75 m 이하로 가까우면 충돌 수가 적은 것, 면적이 큰 것, 좌표 바이트 순으로 우선해 하나씩 남겼다. 11,986개가 남았다. 지동 조망점 주변에서는 이 조건보다 작은 집과 토지 경계 선별의 영향이 컸다.
7. 주변의 36~520 ㎡ 후보와 같은 면적의 기존 15 m 이하 건물을 셌다. 외곽선에서 95 m 안에 자신을 포함해 5동 이상이어야 한다. 36 ㎡ 미만은 55 m 안에 다른 건물 5동 이상이 있어야 한다.

최종 행은 `[높이, x0, z0, x1, z1, …, x0, z0]` 형식이며 단위는 정수 미터다. 저장본의 모든 외곽선이 유효하고 서로 겹치지 않음을 다시 검사했다. 최소 간격은 보충 건물끼리 0.753 m, 기존 건물과 0.859 m, 도로 반폭을 뺀 여유 0.405 m, 녹지·수림과 1.836 m, 추가 검사한 OSM 경계와 1.268 m였다.

| 양자화 후 바닥 면적 | 추정 높이 | 건물 수 |
| --- | ---: | ---: |
| 24 ㎡ 이상 68 ㎡ 미만 | 4 m | 3,604 |
| 68 ㎡ 이상 155 ㎡ 미만 | 7 m | 4,330 |
| 155 ㎡ 이상 330 ㎡ 미만 | 10 m | 2,049 |
| 330 ㎡ 이상 520 ㎡ 이하 | 13 m | 442 |

## 현황 대조와 한계

지동 조망점 반경 300 m에서 76동을 추가하고 12동을 제외했다. 추가분 중 28동은 면적 36 ㎡ 미만이고 44동은 종전의 일괄 제외 구역에 닿는다. 두 분류는 중복될 수 있다. 서호 기준점 반경 300 m에서는 48동을 추가하고 6동을 제외했다. 이곳의 추가분 중 30동이 36 ㎡ 미만이었다.

지동에서는 넓은 직사각형으로 통째로 비워 둔 구역 안에도 집이 밀집한 블록이 보였다. [수원시 공동주택 현황](https://www.data.go.kr/data/15068914/fileData.do)과 대조한 [수원성중흥S클래스](https://www.openstreetmap.org/way/1171032827), [공사 구역](https://www.openstreetmap.org/way/1152354843), [지동초](https://www.openstreetmap.org/way/468964183) 등의 경계를 따라 제외하도록 변경했다. [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)로 지동·서호·화양로와 주요 장면 주변의 지붕 분포를 표본 대조했다. 영상은 육안 확인에만 사용했다.

높이와 층수는 저층 시가지를 표현하기 위한 가정이다. 개별 건물의 용도와 신뢰도 점수는 확인되지 않았다. 10 m 영상 한 픽셀에 지붕·마당·가로수가 함께 들어올 수 있다. OSM에 경계가 누락되거나 복합 관계로만 기록된 곳은 필터가 놓칠 수 있다. 지붕 위치 오차, 건물의 분할·합침, 철거와 재개발 시점 차이로 지금은 주차장·컨테이너·비닐하우스·공터인 곳에 후보가 남거나 실제 주택이 빠질 수 있다.
