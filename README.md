# 한봄고등학교에서 시작하는 수원 3D 탐방

[**웹에서 열기**](https://twin.thehanbom.rhee.life/) · [수원 전경](https://twin.thehanbom.rhee.life/#suwon) · [한봄고 슛 연습](https://twin.thehanbom.rhee.life/#football-campus) · [빅버드 슛 연습](https://twin.thehanbom.rhee.life/#football-stadium) · [제작기와 출처](DEVLOG.md)

[![한봄고 운동장에서 본 본관과 농구장](docs/views/hanbom.jpg)](https://twin.thehanbom.rhee.life/)

학교에서 출발해 수원시를 날아다니거나 지상으로 내려가 걸을 수 있다. 위 화면은 웹 앱을 실행해 캡처한 것이다. [본관 정면](https://twin.thehanbom.rhee.life/#front)에서 창문과 시계를 보고, [농구장](https://twin.thehanbom.rhee.life/#court)으로 내려가 체육관과 동관을 살펴볼 수 있다.

## 수원 둘러보기

| [팔달문](https://twin.thehanbom.rhee.life/#paldalmun) | [화성행궁](https://twin.thehanbom.rhee.life/#haenggung) |
|---|---|
| ![팔달문 문루와 옹성](docs/views/paldalmun.jpg) | ![행궁과 팔달산](docs/views/haenggung.jpg) |
| [수원월드컵경기장](https://twin.thehanbom.rhee.life/#bigbird) | [광교호수공원](https://twin.thehanbom.rhee.life/#gwanggyo) |
| ![빅버드 지붕과 좌석](docs/views/bigbird.jpg) | ![노을로 전환한 원천호수](docs/views/gwanggyo.jpg) |

## 조작

| 모드 | 조작법 |
|---|---|
| 조망 | 드래그로 방향 전환, WASD 또는 화살표로 이동, 휠로 전후 이동, Q/E로 고도 조절, 왼쪽 Shift로 가속 |
| 걷기 | 걷기 버튼으로 착지한다. 휴대폰은 가상 조이스틱으로 이동하고 두 손가락으로 비행 고도를 바꾼다. |
| 지도 | M을 누르고 지도 위에서 목적지를 선택한다. H는 한봄고로 돌아간다. 장소 이동 목록에는 17개 시점이 있다. |
| 사진 | 오후 버튼으로 노을로 바꾼다. P 또는 카메라 버튼으로 풍경을 JPEG로 저장한다. |
| [축구](docs/football.md) | 시선으로 슛을 조준하고 스페이스 또는 슛 버튼을 누른다. R로 공을 다시 놓는다. 구장 변경으로 두 곳을 오간다. |

## 구현 범위

수원시 경계를 포함한 20.48km × 20.48km 영역에 OpenStreetMap의 도로와 건물, 40m 간격 고도, 10m 위성 영상과 토지 피복 분류를 결합했다. 광역 데이터의 건물 윤곽 55,910개 중 첫 꼭짓점이 수원시 안에 있는 것은 37,081개다. 수원시 전체 건물의 공식 집계가 아니며, 전용 모델 주변의 겹치는 윤곽은 표시하지 않는다.

한봄고, 화성행궁, 팔달문, 수원월드컵경기장은 사진과 지도를 참고해 Blender로 만들었다. 시내 일반 건물은 지도에서 얻은 윤곽에 추정 높이와 용도별 재질을 적용했다. 사진 연도와 자료 해상도가 서로 달라 현재 상태와 다를 수 있다. 실내, 차량 통행과 보행자 시뮬레이션은 제공하지 않는다.

## 개발 환경과 Blender

[**Blender 원본 4개와 제작기 다운로드**](https://twin.thehanbom.rhee.life/downloads/hanbom-blender.zip) · [SHA-256 확인](https://twin.thehanbom.rhee.life/downloads/SHA256SUMS)

ZIP 안의 `tools` 폴더에서 원하는 건물을 열고 F12를 눌러 렌더링한다. 건물별 편집본은 텍스처·카메라·조명을 포함한다. 도시 지형은 웹 앱에서 불러온다. 이 다운로드는 현재 운영 빌드를 따른다.

Node.js 22.12 이상과 WebGL 2 지원 브라우저가 필요하다. 지도와 모델은 저장소에 포함되어 있다.

```sh
npm ci
npm test
npm run dev
```

운영용 정적 파일은 `npm run build`로 생성한다. Cloudflare Workers Builds가 GitHub의 `main` 푸시를 받아 빌드하고 `npx wrangler deploy`로 배포한다. GitHub Actions는 사용하지 않는다.

| Blender 4.3.2 원본 | 제작 기록 |
|---|---|
| [Hanbom.blend](tools/Hanbom.blend) | [한봄고 사진 대조와 렌더링](DEVLOG.md#12--한봄고-사진-재대조와-blender-편집본) |
| [Palace.blend](tools/Palace.blend) | [화성행궁](docs/palace.md) |
| [Paldalmun.blend](tools/Paldalmun.blend) | [팔달문](docs/paldal.md) |
| [Stadium.blend](tools/Stadium.blend) | [수원월드컵경기장](docs/stadium.md) |

지도와 화면에는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) 자료가 포함된다. Contains modified Copernicus Sentinel data (2026). © ESA WorldCover project 2021, contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [지형·재질·라이선스와 가공 과정](DEVLOG.md)을 참고한다.
