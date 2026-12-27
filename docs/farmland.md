# 한봄고 주변 경작지와 탑동시민농장

학교에서 1 km 안에 들어오는 일반 농지를 조사하고 동북쪽의 실제 시민농장까지 범위를 넓혔다. 서둔로 155의 [농장 안내도](https://blog.naver.com/qkh7511/223395458470)와 [입구 위치를 기록한 방문기](https://blog.naver.com/20rok/222729380103)에 표시된 농장 중심은 약 37.26436° N, 126.97974° E다. 한봄고 기준점과의 직선거리는 약 1.07 km다.

## 현장 사진과 지도

네이버에서 항공 전경, 체험 텃밭 배치도, 온실, 양귀비와 연꽃, 한봄고 주변 농지, 도시개발·이전 등 여섯 주제로 이미지 검색을 했다. 중복을 뺀 미리보기 138건에 다른 지역의 농장·시설과 광고도 섞여 있어 원문과 지역을 대조했다.

- [농장 구획을 표시한 항공 사진](https://n.news.naver.com/mnews/article/008/0004209581), [사전교육 자료 사진](https://blog.naver.com/danbi_is_danbi/223048330717)과 안내도를 비교했다. 바깥쪽 세 구역에 텃밭을 배치하고 안쪽에는 보리밭, 꽃밭과 연밭을 나누었다. 구획별 실제 분양 번호는 재현하지 않았다.
- [수원시의 탑동시민농장 소개](https://blog.naver.com/suwonloves/223453650216), [수원시의 연꽃 군락지 소개](https://blog.naver.com/suwonloves/223151934851), [6월 현장 사진](https://blog.naver.com/loveeve_/224307873609)에서 경작지 사이의 길, 잎이 물 위를 덮는 연밭, 보리와 붉은 꽃의 색 차이를 확인했다. 연밭의 물은 재질로 표현했다. 계절과 개화 시기는 고정했다.
- [입구 사진](https://blog.naver.com/ydl1/222036735185)에 보이는 양쪽 문기둥과 윗덮개를 입구 위치에서 도로 안쪽에 배치했다. [학교 북동쪽 농지](https://www.openstreetmap.org/way/1154164062)의 밝은 평행 지붕은 [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9)와 센티널 영상의 지표 분포를 비교해 비닐하우스로 추정했다. 개별 동수와 치수는 확인되지 않아 폭 6 m의 아치형 3동으로 표현했다. **시민농장 내부 시설로 확인된 건물은 아니다.** 사진과 항공영상은 육안 참고용이며 배포본에 넣지 않았다.
- 지도에 온실로 명시된 오목천동 [첫째](https://www.openstreetmap.org/way/1016756496), [둘째](https://www.openstreetmap.org/way/1016756497), [셋째](https://www.openstreetmap.org/way/1016756498) 건물은 학교 남쪽 약 1 km 경계와 그 밖에 있다. 기존 건물 외곽선을 유지하고 모형을 겹쳐 놓지 않았다.

## 선별 과정과 한계

1. 원점과 축척은 [저층 외곽선](infill.md)과 같다. OSM의 `landuse=farmland` 경계를 기존 필지 자료에서 골랐다. 학교·행정청사 부지, 운동장, 물길, 건물, 도로, 산림 마스크와 가로수 띠를 제외했다. 폭 11 m 이상 도로는 반폭 밖으로 10 m, 그밖의 길은 3.5 m를 비웠다. 동쪽의 적치장과 공사 흔적이 보이는 농지 일부도 제외했다. 이 범위에서 13개 OSM 필지에 3,603구간이 남았다.
2. 원거리 이랑은 필지의 긴 변을 따라 3.75 m 간격으로 두었다. 각 구간의 세 지점에서 2026년 5월 31일 Sentinel-2 식생지수를 계산해 평균이 0.18~0.74이고 극단값이 없는 일반 농지만 남겼다. 10 m 영상으로 작물 종류나 개별 이랑 위치를 식별할 수 없다. 초록색이 옅은 패치는 낮게 표현했다.
3. 시민농장은 필지 정보가 부족해 사진과 안내도에서 추정한 별도 183구간을 배치했다. `public/farmland.json`의 `rows` 행은 `[OSM번호, 표현종류, x0, z0, x1, z1]`이다. 시민농장 추정 구역은 번호 0, 좌표 단위는 0.1 m다. `tunnels`의 축 양 끝과 폭, `posts`의 위치는 m 단위다. 문기둥과 비닐하우스는 장식용 외형이다. 보행·차량 충돌 경계에 추가하지 않았다.
4. 한 프레임에 새 타일을 최대 세 개 만든다. 근거리에서는 잎과 꽃을 인스턴싱한다. 저사양 모드는 반경 23 m, 잎 1,250포기와 꽃 430개, 일반 모드는 반경 34 m, 잎 2,700포기와 꽃 940개로 제한한다.

## 자료와 재생성

© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). 건물 제외용 보충 자료의 Overture·Qian Shi 출처 및 ESA WorldCover와 센티널 영상 출처, Python 패키지 설치와 B04·B08 파일 취득법은 [infill.md](infill.md)에 있다. Contains modified Copernicus Sentinel data (2026). 가공 데이터베이스는 ODbL 1.0으로 제공한다. 기존 지도·필지·산림·보충 자료가 있는 저장소 최상위에서 실행한다.

```sh
python tools/farmland.py --bands /tmp
node --test test/farmland.test.js
```
