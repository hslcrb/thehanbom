# 수원 저층 건물 외곽선 보충

`public/infill.json`은 기존 지도에서 건물 윤곽이 드문 구역을 보완하는 **추정 건물 9,114동**이다. 기존 `public/suwon.json`의 건물 55,910동과 분리했다. 한봄고 교정에서 500 m 안에는 추가 후보가 없다. 서호서로와 팔달문 동쪽 주거지에서 차이가 크다.

| 기준점 | 로컬 좌표 (동쪽, 남쪽) m | 반경 300 m 내 추가 후보 |
| --- | --- | ---: |
| 서호서로·서둔로192번길 일대 | (1100, −1100) | 230 |
| 팔달문로·세지로 일대 | (4750, −2250) | 181 |
| 화양로21번길 일대 | (2300, −2100) | 138 |

위 수치는 모델별 충돌 영역과 카메라 주변을 별도로 비우기 전 파일 기준이다. 건물 중심점의 수평거리로 집계했다. 격자에는 수원시 경계 밖의 인접 지역도 들어간다.

## 원자료와 이용 조건

- [Overture Maps Foundation, Buildings 2026-12-16.0](https://stac.overturemaps.org/2026-12-16.0/buildings/building/collection.json)의 [GeoParquet 00504](https://stac.overturemaps.org/2026-12-16.0/buildings/building/00504/00504.json)에서 읽었다. [건물 테마의 출처와 라이선스](https://docs.overturemaps.org/attribution/#buildings)는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)이다.
- 개별 행의 단일 출처가 [Qian Shi, Jiajun Zhu, Zhengyu Liu, Haonan Guo, Mengxi Liu, Zihong Liu, Xiaoping Liu (2023), *A first high-quality vector data of buildings in East Asian countries based on a comprehensive large-scale mapping framework*](https://doi.org/10.5281/zenodo.8174931)이고 이용 조건이 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)인 항목만 사용했다. 출처 메타데이터의 버전은 2024-11-01이다.
- 기존 도로·녹지·건물·물 경계는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0이다. 지표면 마스크는 © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)이다.
- 선별, 좌표 변환, 단순화와 높이 추정을 거친 **보충 데이터베이스는 ODbL 1.0으로 제공**한다. [전체 가공본](../public/infill.json)과 [가공 코드](../tools/infill.py)를 함께 공개한다. 공공기관의 건물대장이나 현황도와 다른 부분이 있을 수 있다.

## 취득과 재생성

저장소 최상위에서 기존 `public/suwon.json`, `public/surface.png`, `lakes.json`을 그대로 둔 상태로 실행한다. 검증에 사용한 환경은 Python 3.12, NumPy 2.5.5, Pillow 13.0.0, PyArrow 27.0.0, Shapely 2.2.0이다.

```sh
python -m pip install numpy pillow pyarrow 'shapely>=2.1'
python tools/infill.py
```

공식 STAC 항목에서 AWS 파일 주소와 크기를 읽는다. HTTP 범위 요청으로 파일 끝의 메타데이터를 받아 경위도 경계가 앱 격자와 겹치는 행 그룹 9개를 추린다. 해당 그룹만 임시 파일로 읽으므로 전체 세계 지도를 받을 필요가 없다. 재현 시 같은 배포본이 공개 서버에 남아 있어야 한다. 새 배포본을 쓸 경우 공간 분할 번호가 달라질 수 있어 해당 버전의 컬렉션 경계와 출처를 다시 확인해야 한다.

## 선별 과정

1. 원점 126.97° E, 37.26° N에서 동쪽으로 경도 1°당 88,700 m, 남쪽으로 위도 1°당 111,000 m를 적용했다. 앱의 동서 −5,120…15,360 m, 남북 −10,240…10,240 m 안에 완전히 들어오는 해당 출처의 외곽선은 39,125개였다.
2. 단일 폴리곤 중 구멍이 없고 닫힘점 포함 21점 이하, 면적 36~520 ㎡, 둘레의 제곱이 면적의 26배 미만인 형태만 채택했다. 대형 건물, 차량과 적치물, 가늘고 긴 온실의 오인식을 줄이기 위한 기준이다. 표본 대조에서 재개발이나 화물 적치가 의심되는 팔달문 동쪽과 격자 서북쪽의 두 구역도 보수적으로 비웠다.
3. 후보 외곽선에서 기존 건물·공원·수림까지 1.5 m 초과, 저수지·물 경계까지 3 m 초과, 하천 중심선까지 5 m 초과의 간격을 요구했다. 도로는 중심선에서 지도상 반폭에 0.85 m를 더한 폭을 비웠다. 이 단계에서 21,170개가 남았다.
4. 정수 미터 격자에 맞추고 0.48 m 허용 오차로 단순화했다. 면적 변화가 15%를 넘는 형상을 제외하고 유효성·범위·간격을 다시 검사해 20,744개가 남았다.
5. 중심점의 10 m 지표면 마스크가 녹지·농지·나지·수면 등으로 칠해진 곳을 제외했다. 폭 4 m 이상의 지도상 도로가 중심점에서 72 m 이내에 있는 11,758개가 남았다. 후보끼리 간격이 0.75 m 이하면 양쪽 모두 제외했다. 외벽에서 95 m 안에 다른 후보가 4개 이상인 곳만 남겼다.

최종 파일의 한 행은 `[높이, x0, z0, x1, z1, …, x0, z0]` 형식이다. 좌표와 높이는 정수 미터다. 저장한 파일을 다시 읽어 모든 폴리곤이 유효하고 서로 교차하지 않음을 확인했다. 기존 건물과의 최단거리는 1.516 m, 도로 반폭을 뺀 여유는 최소 0.853 m였다.

| 양자화 후 바닥 면적 | 추정 높이 | 건물 수 |
| --- | ---: | ---: |
| 36 ㎡ 이상 68 ㎡ 미만 | 4 m | 2,600 |
| 68 ㎡ 이상 155 ㎡ 미만 | 7 m | 4,110 |
| 155 ㎡ 이상 330 ㎡ 미만 | 10 m | 1,990 |
| 330 ㎡ 이상 520 ㎡ 이하 | 13 m | 414 |

## 정확도의 한계

개별 후보의 높이, 층수, 용도와 신뢰도 점수는 확인되지 않았다. 표의 높이는 화면에서 저층 시가지를 표현하기 위한 가정이다. [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)의 17개 표본 구역과 비교했을 때 주택 밀집 구역이 대체로 보였으나 개별 지붕과 외곽선의 위치 차이, 건물 분할 및 합침, 철거·재개발 시점 차이도 관찰됐다. 영상은 대조에만 사용했다. 현재 주차장, 컨테이너, 비닐하우스, 공터인 곳에 후보가 남거나 실제 주택이 빠질 수 있다.
