# 수원의 숲과 가로수

2021년 ESA WorldCover의 나무 피복과 OpenStreetMap의 숲 영역을 합쳐 광교산 능선 안쪽도 채웠다. 한봄고는 운동장과 교문을 비워 두고 학교 남북쪽 가로수를 따로 배치했다. 학교 사진에서 보이는 남측 수관의 폭, 잎 사이로 드러나는 하늘과 길 위에 생기는 그늘을 중점적으로 비교했다.

## 사진에서 확인한 점

- [한봄고 전경](https://n.news.naver.com/mnews/article/666/0000107977)과 [운동장 쪽 시점](https://blog.naver.com/morning_ginger/223145465371)에서는 남측 담장에 넓은 수관이 이어진다. 이 줄은 기존 위치와 높이를 유지하고 폭을 넓혔다.
- [탑동으로 가는 길](https://blog.naver.com/amicusmin/222255362719)과 [수원일보의 수원 가로수 사진](http://www.suwonilbo.kr/news/articleView.html?idxno=307009)을 비교했다. 줄기가 갈라지는 높이와 가지의 굵기를 달리하고 수관의 폭과 방향을 나무마다 바꿨다.
- [영통 느티나무](https://blog.naver.com/kunoum/221310517327), [광교호수공원 산책로](https://blog.naver.com/kunoum/223551896423), [수원도시공사 가족캠핑장](https://blog.naver.com/suwon_sudc/222424441121) 사진에서는 그늘진 잎과 햇빛이 통과하는 잎 가장자리의 차이가 크다. 이를 참고해 수관 내부를 어둡게 하고 역광에 잎이 황록색으로 밝아지게 했다.

사진은 형태와 색을 비교할 때만 참고했다. 모든 나뭇잎과 껍질 이미지는 코드로 생성했다. 거리마다 다른 수종과 전정 형태, 개별 수목의 정확한 위치·높이는 확인하지 못했다. 현재 모델은 여름 활엽수를 가정한 근사치다.

## 전처리

1. [지도 데이터와 위성 자료 준비 절차](../DEVLOG.md)에 따라 `public/suwon.json`, `lakes.json`, `/tmp/land.tif`를 준비한다.
2. 저장소 최상위 디렉터리에서 NumPy, Pillow, rasterio로 `python tools/woodland.py`를 실행해 식재 후보를 기록한 `public/forest.bin`을 만든다.
3. 나무 이미지만 갱신할 때는 NumPy와 Pillow로 `python tools/trees.py`를 실행한다. `public/` 아래에 네 가지 잔가지를 합친 `leaf-cluster.webp`, 세로결 껍질 `tree-bark.webp`, 원경 이미지 `tree0.webp`부터 `tree2.webp`까지 다섯 파일이 생성된다.

20.48km 정사각형 월드의 10m 격자에서 식재 후보는 1,629,436칸이다. 이 수치는 인접 지자체를 포함한 피복 면적을 나타낸다. 물, 도로, 건물을 먼저 제외하고 실제 배치 시 수역과 건물, 주요 시설을 한 번 더 확인한다. 격자 안의 위치와 나무 높이는 고정된 난수로 정한다.

## 거리와 빛에 따른 표현

- 약 125m 이내에는 다섯 구간으로 휘어지는 줄기, 여덟 갈래 큰 가지와 곁가지, 끝에서 부채꼴로 퍼지는 잔가지 90개를 쓴다. 각 잔가지는 두 삼각형의 방향을 달리해 비스듬한 시점에서도 입체감을 남긴다. 잎 내부의 명암과 잎 사이의 투명한 틈은 이미지에 담았다.
- 직사광이 닿는 곳에서 시선과 태양 방향에 따라 투과광을 근사한다. 그림자 안에서는 투과광도 약해진다. 줄기 밑동은 고정하고 위쪽 가지는 천천히, 잎 끝은 작고 빠르게 흔든다. 일반 화면과 그림자에 같은 바람 계산을 적용한다. 바람은 실시간 관측값과 연동되지 않는다.
- 가까운 나무 한 그루는 삼각형 418개로 구성한다. 320m 구역마다 목질부와 잎을 각각 묶어 화면에 두 번 그린다. 바람에 맞춰 매 프레임 바꾸는 값은 셰이더의 시간 하나다.
- 멀어지면 수관 이미지 두 장을 교차해 나무 한 그루를 삼각형 4개로 표시한다. 850m 밖은 일부만 남기고 약 1.8km 너머는 지형의 위성색을 사용한다. 가까운 곳부터 프레임당 최대 다섯 구역씩 갱신해 경계에서는 나무 수나 윤곽이 바뀔 수 있다. 바로 아래에서 올려다보면 잔가지 이미지의 평평한 옆면이 드러나기도 한다.

## 확인 방법

`node --test test/trees.test.js`로 한봄고 교문과 수목 배치, 근거리 모델의 재사용, 잎과 그림자의 시간 동기화, 원경 전환을 확인할 수 있다. Chromium에서 교사동과 가로수 20그루를 함께 렌더링한 근거리 비교 장면의 화면 그리기 호출은 변경 전후 모두 39회였다. 전체 도시의 프레임 속도는 시야와 기기에 따라 달라진다.

## 지도 출처

- [ESA WorldCover 10 m 2021 v200](https://doi.org/10.5281/zenodo.7254221), © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- forest.bin의 지도 원본은 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)이며 파생 지도 데이터는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)에 따라 제공한다.
