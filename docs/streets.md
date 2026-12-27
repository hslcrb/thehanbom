# 수원 지표와 차선

멀리서 읽히는 위성 영상은 도보 시점에서 픽셀이 커진다. 지면에 가까울수록 월드 좌표의 미터 단위로 아스팔트, 보도 포장, 흙, 잔디를 샘플링한다. 위성의 음영과 물 색상은 남기고, 서로 다른 크기와 방향으로 잔디를 겹쳐 반복을 줄였다.

- `public/surface.png`는 ESA WorldCover 2021 분류를 수원 격자에 투영하고 OpenStreetMap의 공원, 숲, 수계로 보정한 재질 마스크다. 한 픽셀은 약 10m다.
- `public/lanes.json`은 OpenStreetMap에서 일방통행, 회전교차로와 차로 수 정보를 추출했다. 팔달문 회전교차로처럼 일방통행인 구간은 황색 중앙선을 생략하고 차로 사이에는 백색 점선을 넣었다. 도로 폭과 누락된 차로 수는 등급으로 추정하며 교차로의 도색 위치는 실측과 다르다.
- 플레이어 주변 256m 사각형 안에 도로와 차선을 그린다. 주행 시 가는 선이 흐리지 않도록 차선 마스크 해상도는 1m당 8픽셀로 높였다. 포장 질감은 이동하는 마스크와 별개로 월드에 고정한다.

재생성은 [지도 제작 절차](../DEVLOG.md)에 따라 `/tmp/w`와 `/tmp/land.tif`를 준비한 뒤 저장소 루트에서 `python tools/surfaces.py`를 실행한다. NumPy, Pillow, Rasterio가 필요하다.

[ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221) © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 지도와 차로 파생 데이터는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 재질은 [Poly Haven](https://polyhaven.com/) CC0.
