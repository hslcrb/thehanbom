# 화성행궁 · 광장에서 봉수당까지

신풍루의 태극 문양을 지나 좌익문과 중앙문을 거쳐 봉수당으로 가는 동선을 따라 건물을 배치했다. 동쪽 광장에서 바라보면 신풍루가 앞을 향하고, 뒤로 긴 행각이 마당을 나누는 모습이 보인다.

## 배치와 사진 대조

[OpenStreetMap 기여자](https://www.openstreetmap.org/copyright)의 건물 윤곽에서 중심과 장축을 읽고 꺾이는 행각은 직선 구간으로 나눴다. [신풍루](https://www.openstreetmap.org/way/476044731), [좌익문](https://www.openstreetmap.org/way/1360926467), [중앙문](https://www.openstreetmap.org/way/477614256), [봉수당](https://www.openstreetmap.org/way/477608581) 외에도 북군영, 집사청, 남군영, 서리청, 비장청, 외정리소, 유여택, 복내당, 장락당, 경룡관, 낙남헌, 우화관 일대를 모델링했다. 스크립트에 기록한 위치 자료는 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)으로 제공한다.

네이버 이미지 검색에서 전경, 신풍루, 봉수당 사진 후보 54건을 검토했다. 사진을 배포 파일에 넣지 않고 건물 배치, 기와의 굴곡, 창호와 현판을 비교하는 데 사용했다.

| 참고 사진 | 반영한 점 |
|---|---|
| [화성행궁길 전경](https://blog.naver.com/summit1416/60201731285) · [서쪽에서 본 모습](https://blog.naver.com/genesis740/30070397056) | 동서 축과 행각, 마당 간격, 광장 쪽 돌출부 |
| [신풍루 정면](https://blog.naver.com/teamjiyu/224424022853) · [신풍루 문과 난간](https://blog.naver.com/rw1116/120101366655) | 중앙문의 태극, 석재 기단, 양옆 통로, 난간과 흰 현판 |
| [봉수당](https://blog.naver.com/freshtea/60169939572) | 마당을 가로지르는 길, 세 계단과 격자문 |
| [연합뉴스의 복원 후 모습](https://n.news.naver.com/mnews/article/001/0014650214) | 용마루와 기와 방향, 겹쳐 보이는 처마 |

높이, 가구 구조, 행각의 연결부, 외곽 담, 문양과 수종은 실측하지 않았다. 건물과 지붕이 겹치는 구간은 단순화했으며 일부 외곽 전각과 실내는 생략했다. 현판은 Noto Serif CJK로 조판했다. 게임에서는 신풍루 양옆을 통과할 수 있다.

## 생성과 확인

저장소 루트에서 Blender 4.3.2 및 Noto Serif CJK Bold 환경으로 `blender -b -t 4 -P tools/palace.py`를 실행한다. 스크립트가 [원본](../tools/Palace.blend)과 [GLB](../public/palace.glb)를 만든다. 기준점은 수원 월드 좌표 (3870, -2428)이다. 기와와 흙, 돌, 창호의 네 가지 패턴을 생성해 내장했다. 삼각형 89,582개를 내보냈으며 Chromium의 Three.js에서 전체 조망, 신풍루 정면과 사선, 봉수당 정면을 확인했다.
