# 수원의 숲과 가로수

이전에는 숲의 외곽선을 따라 나무를 심어서 광교산 능선 안쪽이 비어 보였다. 2021년 ESA WorldCover의 나무 피복 분류와 OpenStreetMap의 숲 폴리곤 내부를 함께 사용해 이 문제를 보완했다. 한봄고 주변은 운동장과 교문을 비워 두고 학교 남북쪽 가로수 열을 따로 배치한다.

## 전처리

1. [지도 데이터와 위성 자료 준비 절차](../DEVLOG.md)에 따라 public/suwon.json, lakes.json, /tmp/land.tif를 준비한다.
2. NumPy, Pillow, rasterio가 설치된 환경에서 저장소 최상위 디렉터리에서 `python tools/woodland.py`를 실행한다.
3. public/forest.bin과 public/leaf-cluster.webp가 생성된다. 먼 나무에 사용하는 세 가지 이미지의 생성기는 tools/trees.py다.

현재 20.48km 정사각형 월드의 10m 격자에서 식재 후보는 1,629,436칸이다. 인접 지자체도 포함한 범위이며 실제 나무 수를 의미하지 않는다. 물, 도로, 건물 영역을 먼저 제외하고 실제 배치 시 수역과 건물, 주요 시설을 한 번 더 확인한다. 나무 높이와 위치는 격자 안에서 고정 난수로 정한다. 수종이나 개별 수목의 현장 조사 자료는 없다.

## 거리별 표현과 확인

- 약 125m 이내의 나무는 가늘어지는 줄기와 여덟 갈래 가지, 작은 곁가지, 여러 각도로 뻗은 잎 무리로 구성했다. 목질부와 잎을 각각 묶어 한 나무마다 다시 그리는 비용을 줄였다.
- 더 멀리서는 수관 이미지 두 장을 교차해 표시한다. 850m 밖에서는 일부만 남기고 약 1.8km 너머에서는 지형의 위성색을 사용한다. 이동 시 경계에서 나무 수와 모양이 달라질 수 있다.
- 320m 구역별로 가까운 곳부터 프레임당 최대 다섯 구역을 갱신한다. Chromium에서 운동장 남쪽 가로수, 만석거, 신대저수지, 광교산 권역을 확인했다.

## 출처

- [ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- forest.bin의 지도 원본은 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)이며 파생 지도 데이터는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)에 따라 제공한다.
