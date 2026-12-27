# 별마당도서관을 6층에서 내려다보면

[6층에서 시작](https://twin.thehanbom.rhee.life/#library) · [4층 계단](https://twin.thehanbom.rhee.life/#library-stairs) · [서가 가까이](https://twin.thehanbom.rhee.life/#library-detail) · [천창](https://twin.thehanbom.rhee.life/#library-sky) · [사진과 모델 비교](https://twin.thehanbom.rhee.life/references/compare/#library)

[![계단과 돌출된 서가를 바라보는 6층 게임 화면](views/measure-library.jpg)](https://twin.thehanbom.rhee.life/references/compare/#library)

4층에서는 계단을 바라보고 오른쪽 통로를 따라 올라간다. 중간참을 가로지르면 반대쪽 계단도 이용할 수 있다. 5층은 계단과 연결되고 6층과 7층은 층 메뉴로 바로 이동한다. 스페이스나 앉기 버튼으로 여섯 자리 중 평면상 가장 가까운 좌석에 앉는다. 다시 누르면 그 옆 통로에서 일어난다. Esc를 누르면 [화서역 쪽 출입구](https://twin.thehanbom.rhee.life/#starfield-entry)로 이동한다.

## 사진 찾기

전경과 건물 구조를 찾을 때는 ‘스타필드 수원 별마당도서관 7층에서 본 모습’, ‘화서 스타필드 수원 별마당도서관 평면도 4층 5층’ 등 네이버 이미지 검색어 18개를 썼다. 주소 중복을 제거한 결과 448개 중 제목으로 323개를 추린 뒤 앞쪽 192개의 미리보기를 훑었다. 다음 일곱 글은 본문 사진을 함께 살펴봤다. 별도 조사인 [외벽과 옥상](starfield.md), [계단과 가구](library-reading.md), [서가의 목공과 조명](library-shelves.md)에는 겹치는 결과가 있어 검색 건수를 합산하지 않았다.

| 원문 | 대조한 부분 |
| --- | --- |
| [스타필드 공식 안내](https://www.starfield.co.kr/suwon/starfieldLibrary/library.do) | 수원점의 4층부터 7층까지 이어지는 공간과 높은 서가 |
| [계단을 마주 본 방문기](https://blog.naver.com/whitepapi/224383895083) | 왼쪽 위 커다란 푸른 구체, 가운데 두 단의 꺾인 서가와 그 아래 계단을 함께 찍은 사진 |
| [층별 안내와 사진](https://blog.naver.com/kh750/223461043798) | 건물 안에서 도서관이 놓이는 방향과 중앙 공간의 폭 |
| [4층의 열람 공간](https://blog.naver.com/star7sss/223422494545) | 진열대, 단마다 들어간 조명과 옆 통로 |
| [열람석이 보이는 전경](https://blog.naver.com/jjinlove1720/224088591866) | 낮은 칸과 촘촘한 계단이 이어지는 방식 |
| [별마당도서관 방문 사진](https://blog.naver.com/peanut_0206/223566203577) | 다른 시기와 구도에서 보이는 공용부 |
| [위쪽으로 올려다본 홀](https://blog.naver.com/violetnk/223339210124) | 천창의 흰 격자와 공중에 매달린 조형물 |
| [위층의 통로와 서가](https://blog.naver.com/jjoyf/223524522149) | 벽이 꺾이는 방향, 난간 위로 보이는 천장 |

## 계단 양 끝에서 가장 크게 벌어진 이유

원문 사진의 743 × 557픽셀 사본에서 계단 6곳과 발코니 서가 12곳을 표시했다. 6층 바닥을 4층보다 11.2m 높게 두고 그 위 1.61m에 카메라를 고정했다. 위치 두 축과 좌우 각도, 상하 각도, 세로 화각을 바꿔 사진과 모델의 좌표 차이 제곱합을 줄였다. 세로 화각은 약 73.68도다. 붙임 파일 [library-camera.json](../library-camera.json)의 각 점은 오른쪽 거리, 계단이 올라가는 방향의 반대쪽 거리, 높이, 사진의 왼쪽과 위에서 잰 픽셀 순이다.

| 구역 | 지점 | 오차 중앙값 | 최대 오차 |
| --- | ---: | ---: | ---: |
| 계단 | 6 | 14.96 px | 31.29 px |
| 서가 | 12 | 9.23 px | 20.98 px |
| 시점을 맞춘 전체 | 18 | 11.18 px | 31.29 px |
| 시점을 정한 뒤 비교한 구형등 중심 | 5 | 16.60 px | 35.59 px |

사진에서 계단 밑의 두 끝은 가로로 339픽셀 떨어져 있다. 같은 점을 모델에서 보면 약 276픽셀이다. 두 끝이 각각 약 31픽셀씩 안쪽으로 들어간다. 계단의 실제 폭과 경사, 카메라와의 거리, 렌즈 왜곡 중 무엇이 얼마만큼 영향을 줬는지는 한 장의 사진만으로 분리하기 어렵다. 이 수치로 실제 치수 오차나 도시 전체의 정확도를 판정할 수 없다. Blender와 Three.js에서 18개 기준점 앞을 난간이나 조형물이 가리는지 별도로 확인했다.

| [4층 서가](https://twin.thehanbom.rhee.life/#library-detail) | [천창 아래](https://twin.thehanbom.rhee.life/#library-sky) |
| --- | --- |
| ![입체로 만든 책등과 표지](views/library-detail.jpg) | ![격자형 천창과 조형물](views/library-sky.jpg) |

## 빛과 재료

14개 구체 중 정면 사진에서 잘 보이는 여섯 개는 화면상의 중심과 반지름을 읽어 깊이를 가정하고 배치했다. 나머지 위치와 금속 고리, 구체의 무늬는 연출했다. 사진에 나온 미술품과 책 표지, 사람은 복제하지 않았다. 열람대와 진열대 수, 층고, 계단 단수, 외벽과 내부가 만나는 위치는 추정이다. 주변 매장과 에스컬레이터는 배경이다. 건물 입구에서 도서관으로 바로 이동하며 매장 전체를 통과하는 경로는 없다.

웹 모델은 삼각형 146,617개, 재질 56개, 내장 이미지 19개로 구성했다. 천창과 유리판을 통과하는 빛을 계산할 때 철골과 선반은 그대로 남기고 투명한 표면만 제외했다. 12.5cm 간격으로 고른 12,950,880곳에서 각각 24개 방향으로 광선을 쏴 가까운 물체에 가려지는 정도와 천창 쪽으로 열린 정도를 구했다. 결과를 3,840 × 3,456픽셀 WebP 한 장에 보관한다. 웹에서는 수원 시각에 따라 천창 색과 직사광 방향을 바꾸고, 고화질 모드에서 마루 반사를 더한다. 조도계로 측정한 값은 없다.

## 편집과 재현

[편집본 내려받기](https://twin.thehanbom.rhee.life/downloads/starfield-blender.zip)에서 `tools/Library.blend`를 연다. 1, 97, 193, 289, 385 프레임에서 각각 6층, 4층, 천창, 5층, 7층 카메라로 전환된다. 24fps로 20초 동안 다섯 구도를 보여 준다. 게임 엔진의 반사와 색 보정이 달라 Blender 렌더와 웹 화면에는 차이가 있다.

압축을 푼 폴더에서 아래 두 명령으로 내장 이미지와 3D 기준점, 카메라를 확인할 수 있다. 첫 명령은 Blender 4.3.2, 둘째 명령은 NumPy와 SciPy를 사용한다.

```sh
blender -b tools/Library.blend --python-exit-code 1 -P tools/verify_library.py
python tools/fit_library.py
```

모델 재생성에는 시스템 Python의 NumPy와 Pillow, 한글 Noto CJK와 DejaVu 글꼴이 필요하다. `blender -b -P tools/library_atrium.py`가 편집 파일과 웹용 GLB를 만든다. `python tools/library_light.py`로 조명 데이터를 다시 계산한다. 이 단계에는 SciPy, trimesh, embreex도 필요하다. 저장소의 `node --test test/library*.test.js`는 웹 모델과 보행 경로를 함께 검사한다.
