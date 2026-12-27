# 수원 지표와 차선

멀리서 읽히는 위성 영상은 도보 시점에서 픽셀이 커진다. 지면에 가까울수록 월드 좌표의 미터 단위로 아스팔트, 보도 포장, 흙, 잔디를 샘플링한다. 위성의 음영과 물 색상은 남기고, 서로 다른 크기와 방향으로 잔디를 겹쳐 반복을 줄였다.

- `public/surface.png`는 ESA WorldCover 2021 분류를 수원 격자에 투영하고 OpenStreetMap의 공원, 숲, 수계로 보정한 재질 마스크다. 한 픽셀은 약 10m다.
- `public/lanes.json`은 OpenStreetMap에서 일방통행, 회전교차로와 차로 수 정보를 추출했다. 팔달문 회전교차로처럼 일방통행인 구간은 황색 중앙선을 생략하고 차로 사이에는 백색 점선을 넣었다. 도로 폭과 누락된 차로 수는 등급으로 추정하며 교차로의 도색 위치는 실측과 다르다.
- 플레이어 주변 256m 사각형 안에 도로와 차선을 그린다. 주행 시 가는 선이 흐리지 않도록 차선 마스크 해상도는 1m당 8픽셀로 높였다. 포장 질감은 이동하는 마스크와 별개로 월드에 고정한다.

재생성은 [지도 제작 절차](../DEVLOG.md)에 따라 `/tmp/w`와 `/tmp/land.tif`를 준비한 뒤 저장소 루트에서 `python tools/surfaces.py`를 실행한다. NumPy, Pillow, Rasterio가 필요하다.

[ESA WorldCover 2021 v200](https://doi.org/10.5281/zenodo.7254221) © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). 지도와 차로 파생 데이터는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 재질은 [Poly Haven](https://polyhaven.com/) CC0.

## 한봄고 순환 주행에서 비교한 자료

| 사진 | 관찰한 특징 |
|---|---|
| [한봄고 교문 근접 사진](https://blog.naver.com/com2636/222886061804) | 아스팔트와 밝은 회색 경계석의 명도 차이 |
| [한봄고 항공사진](https://n.news.naver.com/mnews/article/666/0000107977) | 운동장 남쪽 가로수 열과 그 앞을 따라가는 보도 |
| [수원 탑동 주택가](https://blog.naver.com/fulfill36500/224421233781) | 건물 입구와 차도 사이의 서로 다른 바닥 재질 |
| [수원 보도 블록](https://blog.naver.com/water3491/223080438454) | 이음매가 어긋나는 회색 블록과 부분적으로 섞인 짙은 색 블록 |
| [영통 도로 개통 당시 사진](https://blog.naver.com/elephant-rea/220987091833) | 차도 가장자리에서 밝은 경계석 아래로 생기는 그늘 |

사진은 색과 구조를 비교하는 용도로만 사용했다. [교문 앞 도로](https://www.openstreetmap.org/way/472077882)는 OpenStreetMap에 아스팔트로 기록돼 있다. 개별 보도 폭, 도색, 포장 블록 배치에 관한 실측 자료는 확보하지 못했다. 교문 앞 횡단보도처럼 항공사진에 일부 보이지만 지도를 통해 위치를 확인하지 못한 시설은 새로 추가하지 않았다.

## 가까운 보도와 도심 바닥

기존 256m 마스크에서 차도와 바깥쪽 포장 사이를 구분해 밝은 경계석과 그늘을 그렸다. 도로 폭이 6m 이상인 구간을 대상으로 하며, 시선 방향에 따라 12cm 높이로 보이도록 투영한다. 이 높이는 연출값이다. 실제 지형과 바퀴 접촉점, 보행 충돌 판정은 그대로다. 주택가의 경계석 유무나 낮은 진입부는 구간별 현황과 다를 수 있다.

768m 사각형의 두 번째 마스크에 도로 방향과 차도 범위, 건물과 지면이 만나는 곳의 그늘을 기록한다. 포장 블록의 방향은 인접 도로 선분에서 얻는다. 같은 선분의 좌표 순서를 뒤집어도 방향은 유지된다. 멀어지면서 차선이 사라진 뒤에도 도로의 윤곽을 이어 주고, 상공에서는 위성 영상으로 전환한다.

도로 밖에서는 위성 영상의 밝기와 녹색 정도, 기존 토지 피복 분류에 따라 아스팔트, 콘크리트, 잔디의 혼합 비율을 조정한다. 수원시 전체에서 건물 사이의 바닥 재질이나 소규모 녹지의 경계를 현장과 정확히 맞출 수는 없다.

검증에는 `node --test test/streets.test.js`와 로컬 개발 서버의 `#drive-tour` 화면을 사용했다. Chromium에서 WebGL 2로 한봄고 앞 출발 장면을 확인했다.
