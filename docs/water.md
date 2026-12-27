# 수원 호수와 산책로

## 자료 대조

공개 사진 검색에서 만석거·원천저수지·신대저수지 전경을 각각 8장씩 살폈다. 수면이 비스듬히 보이는 곳에서는 하늘과 아파트의 반사가 강하고, 내려다보면 녹청색이 짙어진다. 원천저수지에는 긴 데크와 난간이, 신대저수지에는 작은 섬과 굽은 산책교가 보인다. 참고한 사진은 게임에 포함하지 않았다.

- [만석거 수면과 아파트 반사](https://blog.naver.com/suwonloves/222995260398) · [수변 데크](https://blog.naver.com/kmsy53/150137710251)
- [원천저수지 전경](https://blog.naver.com/kangllee/223030630668) · [수원 광교호수공원 산책로](https://blog.naver.com/ewanblue/110163890227) · [수풀과 호안](https://blog.naver.com/djdhso/224061246525)
- [신대저수지 굽은 다리](https://blog.naver.com/ansuk6531/222023093220) · [다리에서 본 호수](https://blog.naver.com/yuh4706/221569062978)

## 지형 보정과 표현

기존 단일 윤곽 추출에서 [신대저수지 관계 10744610](https://www.openstreetmap.org/relation/10744610)이 빠졌다. 바깥 경계와 섬 여섯 곳을 구분해 복원했다. 일월·광교·파장저수지까지 여섯 곳에서 물과 겹치는 40m 격자점을 각 호수의 고도 중앙값에 맞췄다. 경사면은 호안 바깥에서 원래 고도로 서서히 돌아간다. 이 값은 지도용 근사치이며 실측 수위와는 차이가 있을 수 있다.

한 번에 가장 가까운 호수 하나에만 Three.js Reflector를 사용해 건물과 하늘을 반사한다. 먼 호수는 하늘색과 수면색을 혼합한다. 크기가 다른 물결은 서로 다른 속도로 이동한다. 호숫가의 갈대와 산책교의 폭, 난간, 상판 재질과 높이는 추정했다. 지도에 보행교로 표시된 선을 데크로 만들었으며 실제 교량의 아치 높이나 교차부 접합 구조를 재현하지는 않았다. 보행은 다리 위에서 허용하고 수면으로 이어지는 이동은 막는다.

## 재생성

기존 지도 추출과 동일한 OSM 데이터를 사용한다. 저장소 루트에서 직접 만든 /tmp/w 및 public/heights.bin 파일을 준비하고 NumPy, Shapely가 설치된 환경에서 `python tools/water.py`를 실행하면 `lakes.json`이 만들어진다. OSM 식별자는 2026년 12월 26일자 지도의 선과 관계에 맞춰져 있어 최신 추출본에서는 재확인이 필요하다.

lakes.json은 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)에 따라 제공한다. 고도는 [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)를 사용했다.
