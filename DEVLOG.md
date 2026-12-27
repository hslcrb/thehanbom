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
