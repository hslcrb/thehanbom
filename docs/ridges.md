# 팔달산과 광교산, 칠보산의 능선

[팔달산에서 본 광교산](https://twin.thehanbom.rhee.life/#paldal-view) · [시루봉 상공](https://twin.thehanbom.rhee.life/#sirubong) · [칠보산 동쪽](https://twin.thehanbom.rhee.life/#chilbo)

## 사진과 대조한 방향

산과 시가지, 일출과 일몰에 관한 네이버 이미지 검색 12건에서 미리보기 주소 415개를 구분했다. 산이나 전망대와 관련된 제목의 블로그 사진 중 192개를 모아 구도를 비교했다. 한 장소에서 찍어도 망원 사진에서는 봉우리 사이 거리가 다르게 보인다. 산 방향은 지도 좌표로 정하고 사진에서는 봉우리가 겹치는 순서와 공기 중에 흐려지는 정도를 참고했다.

- [칠보산에서 본 광교산](https://blog.naver.com/mical59/223216463924)과 [눈 온 날의 칠보산](https://blog.naver.com/parkbg0714/224109682968)에서는 아파트 너머로 낮은 봉우리들이 이어진다. 경계 바깥의 백운산까지 연결했다.
- [서장대의 가을 풍경](https://blog.naver.com/7607song/221133152524)과 [팔달산의 겨울 조망](https://blog.naver.com/yko53/222204430230)에서 북쪽의 광교산과 오른쪽 형제봉의 상대적인 높이를 비교했다. 게임에서는 팔달산 위쪽 공중에 시점을 두었다. 서장대 건물은 별도로 모델링하지 않았다.
- [광교산 아침 파노라마](https://blog.naver.com/bonoboss1/30008641709), [광교산에서 본 능선](https://blog.naver.com/drlmdc/223672293830)에서는 앞산이 뒷산보다 짙게 보인다. 아침 파노라마 글에서는 장군바위와 형제봉 등에서 촬영한 조망을 소개한다. 시루봉 상공의 시점과 달라 사진은 능선과 대기의 색을 정할 때만 참고했다. [지동 노을빛전망대](https://blog.naver.com/goodjcs/221692639144)와 [해질 무렵](https://blog.naver.com/sinsemi0717/222994113521)도 참고했다. 게임의 안개와 햇빛은 연출한 값이다.

## 고도와 적용 범위

지도의 봉우리에서 가장 가까운 40m 격자점의 높이를 비교했다. OpenStreetMap의 봉우리 위치와 표고는 검토 기준으로 사용했다. 모델의 꼭짓점 높이는 원시 고도 자료에서 보간한 값이다.

| 봉우리 | 지도 표기 | 이전 격자 | 새 격자 |
| --- | ---: | ---: | ---: |
| [광교산 시루봉](https://www.openstreetmap.org/node/445993704) | 582m | 553m | 571m |
| [형제봉](https://www.openstreetmap.org/node/445993776) | 443m | 426m | 436m |
| [칠보산](https://www.openstreetmap.org/node/7480406719) | 239m | 211m | 235m |
| [광교산 수리봉](https://www.openstreetmap.org/node/13965034529) | 560m | 541m | 560m |

기존 20.48km 정사각형의 북쪽 경계에서 약 145m 떨어진 [백운산](https://www.openstreetmap.org/node/445993581) 정상은 배경 지형에 포함된다. 바깥 지형은 160m 격자로 만들었다. 시가지 쪽 경계에서는 40m 격자에 1대4로 맞물린다. 2,048개 경계 구간의 높이와 삼각형의 방향, 전체 면적을 검사한다. 직접 이동하는 영역은 기존과 같다. 산에서 운전으로 바꾸면 주행 가능한 가까운 도로로 옮기고 이동 거리가 300m를 넘으면 알린다.

코페르니쿠스의 DSM에는 수목과 건물 높이가 섞일 수 있다. 기존 자료의 130m 아래에서는 고도를 유지하고 130~200m에서 부드럽게 섞었다. 한 지점의 변화량은 35m 이내로 제한했다. 기존 시내 격자 263,169개 중 32,621개의 고도가 바뀌었다. 배경의 서쪽 등 Sentinel-2 영상이 없는 9.11%는 토지 피복에 따른 색으로 채웠다. 고도와 경사는 등산이나 측량에 사용할 수 없다.

## 자료와 다시 만들기

- [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)의 Terrarium 11레벨, [지도 자료 표시](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{x}/{y}.png`의 x 1744~1748, y 793~797 타일을 `/tmp/{x}-{y}.png`로 저장한다.
- [Copernicus DEM GLO-30](https://registry.opendata.aws/copernicus-dem/)의 [동경 126도](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N37_00_E126_00_DEM/Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif)와 [동경 127도](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N37_00_E127_00_DEM/Copernicus_DSM_COG_10_N37_00_E127_00_DEM.tif) 원본을 같은 이름으로 `/tmp`에 보관한다. [이용 조건](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM)을 따른다.
- [위성 영상·토지 피복 출처](../DEVLOG.md)의 `/tmp/suwon.tif`와 `/tmp/land.tif`를 사용한다. Contains modified Copernicus Sentinel data (2026). © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- 저장소 최상위에서 기존 지도 생성 후 `python tools/ridges.py`를 실행한다. NumPy, Rasterio, Pillow가 필요하다. `public/heights.bin`, `public/outskirts.bin`, `public/outskirts.webp`가 생성된다.

Terrain produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.
