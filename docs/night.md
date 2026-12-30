# 수원에서 해가 진 뒤

[한봄고 정류장](https://twin.thehanbom.rhee.life/?time=20:30#school-stop)에서 해 모양 버튼이나 L을 누르면 시간을 조절할 수 있다. **야경 명소로 이동**에서 골라 보면 된다. 낮에 이 목록을 쓰면 20시 30분으로 이동한다. 20시 이후라면 보고 있던 시각을 유지한다. 장소를 바꿔도 선택한 날짜와 시각을 유지한다. 날짜 버튼으로 [2월 5일의 해와 달](february.md)과 5월 31일의 하늘을 비교할 수 있다. 아래의 조명 수치는 2026년 5월 31일 기준이다. 아래 그림은 웹 모델을 캡처한 화면이다.

| [팔달문 옹성](https://twin.thehanbom.rhee.life/?time=20:30#paldalmun) | [신대호수 정다운 다리](https://twin.thehanbom.rhee.life/?time=20:30#jeongdaun) |
|---|---|
| ![팔달문 옹성 조명](views/night-gate.jpg) | ![정다운 다리 양쪽의 구형 조명](views/night-water.jpg) |
| [수원역 광장](https://twin.thehanbom.rhee.life/?time=20:30#station-plaza) | [수원월드컵경기장](https://twin.thehanbom.rhee.life/?time=20:30#bigbird) |
| ![수원역 동쪽 출입구](views/night-station.jpg) | ![푸른 지붕에 가려진 주황색 통로](views/night-stadium.jpg) |

## 하늘의 좌표

2026년 5월 31일, 북위 37.26도와 동경 126.97도에 고정했다. [Astral 3.2](https://pypi.org/project/astral/3.2/)에서 굴절을 제외한 태양 중심 고도를 10분 간격으로 구하고, 화면에서는 5분 단위로 보간했다. 한국 시각 19시 40분의 고도는 0.218도, 19시 50분은 −1.529도다. 태양의 윗부분이 보이지 않게 되는 시각은 대기와 주변 지형에 따라 달라진다. 고도 3도부터 직사광을 줄여 −0.83도에서 껐다. 하늘의 색, 구름과 안개는 그날의 기상 관측 기록을 사용하지 않았다.

[PyEphem 4.2](https://pypi.org/project/ephem/4.2/)는 UTC로 변환한 매 5분의 시각과 관측자 높이 40m를 사용했다. 달의 겉보기 중심이 남동쪽 수평선을 넘는 시점은 표에서 20시와 20시 5분 사이다. 20시 30분의 방위각은 128.96도, 고도는 3.54도, 각반지름은 0.246도이며 약 99.8%가 빛난다. 이 저녁에는 둥근 원판으로 표현했다. 산이나 건물에 가리면 보이지 않는다. 달의 지형은 생략했다.

## 조명 근거와 한계

두 묶음으로 나눠 네이버에서 한봄고와 옛 교명, 서수원 행정타운, 팔달문, 화성행궁, 수원역, 빅버드 등을 검색했다. 첫 묶음에서 미리보기 URL 632개, 두 번째에서 새 주소 534개를 추렸다. 연결 문서 주소는 두 묶음을 합쳐 635개였다. 다른 도시, 상점 내부, 낮 사진과 같은 사진을 재게시한 결과도 섞인 **검색 후보**다. 대전과 대구의 월드컵경기장 사진 등은 제외했다. 아래에는 실제로 활용한 원문을 적었다. 외부 사진을 게임과 내려받기 파일에 복제하지 않았다.

- **한봄고 앞**. [교문 앞 보행등](https://blog.naver.com/didzhxld/222396246852)과 [길 건너편에서 본 가로등](https://blog.naver.com/com2636/222886061804)을 바탕으로 만든 기둥에 맞춰 교문 주변 낮은 등 네 개와 차도등 다섯 개를 배치했다. [서수원 행정타운 사거리](https://blog.naver.com/chadol0126/222101292620)와 [권선동 야경](https://blog.naver.com/chadol0126/221619807591)을 보면 높은 조명에 흰빛이 강하고 낮은 수목과 도로에는 따뜻한 빛이 섞인다. 한봄고 자체의 밤 사진에서 교실이나 보행등의 실제 점등 상태를 판독하지 못해 색, 세기, 켜진 교실은 추정했다.
- **시내 도로**. [지도에 있는 가로등 4,865곳](crossings.md)에서 각 기둥의 방향에 따라 2.22m 옆의 등기구를 기준으로 빛을 떨어뜨렸다. 주위 512m 정사각형 안에서 노면과 보도에 닿은 빛을 계산한다. [권선구청고가차도](https://twin.thehanbom.rhee.life/?time=20:30#overpass) 상판의 28개 등은 아래 도로와 나누었다. 지도에 가로등이 빠진 도로는 어둡게 보일 수 있다. 난간과 가로수에 따라 생기는 세밀한 그림자는 생략했다.
- **팔달문**. [옹성과 문루](https://blog.naver.com/10hsl/185842393)에서는 기와가 어둡고 용마루와 단청은 밝다. [북쪽](https://blog.naver.com/s20th/220244478200)과 [석축 하단](https://blog.naver.com/bigmarine/220543688370)에서 돌벽을 비추는 불빛과 안쪽의 따뜻한 색을 대조했다. 사진마다 채도와 노출이 다르다. 차가 남긴 빛의 긴 궤적은 장노출 효과여서 고정 조명에서 뺐다.
- **화성행궁**. [신풍루와 봉수당](https://blog.naver.com/leeoskr2013/220447064666), [봉수당의 창호](https://blog.naver.com/harujoeun/224317556695), [야간 개장 때의 마당](https://blog.naver.com/phone7701/221567148409)을 참고했다. 봉수당에서는 기둥 쪽으로 올라가는 따뜻한 빛과 기단, 신풍루에서는 양옆 통로와 단청을 구분했다. 현장 관람 시간과 무관하게 보이는 연출이다.
- **팔달산 전망**. [서장대에서 본 시내](https://blog.naver.com/missionhkc/220722169322)와 [해가 진 뒤의 산 능선](https://blog.naver.com/ahg0717/222501255401)을 보고 원경의 밝기를 조절했다. [가까운 창과 멀리 보이는 아파트](night-windows.md), [버스와 승용차](night-drive.md), [수원역](night-station.md), [수원월드컵경기장](night-stadium.md), [호수 다섯 곳](night-water.md)의 근거와 생략한 부분을 따로 기록했다.

## Blender에서 열기

원본 두 묶음에 담긴 장면 9개 가운데 한봄고, 팔달문, 화성행궁, 수원월드컵경기장 네 파일에 **Suwon 20.30 KST** 장면을 추가했다. 상단의 장면 목록에서 선택하고 F12를 누른다. 각각 13개, 45개, 55개, 72개의 조명을 이동하거나 세기를 바꿀 수 있다. 건축물은 낮 장면과 공유한다. 한봄고 시곗바늘과 야간 카메라는 독립적으로 움직인다. Blender의 Cycles는 실제 조명 물체에서 빛을 계산한다. 웹에서는 실시간 이동을 위해 표면의 밝기 분포와 반사를 근사한다. 두 화면의 밝기와 교실 불빛, 주변 지형은 서로 다르다.

- 낮 모델을 새로 만든 경우에만 저장소 루트에서 예를 들어 `blender -b tools/Palace.blend -t 4 --python-exit-code 1 -P tools/evening.py`를 실행한다. 야경이 이미 있는 경우 덮어쓰지 않는다.
- 본관을 다시 만들 때는 저장소 루트에서 먼저 `npm ci`를 실행한다. Blender와 Noto Sans CJK가 필요하다. 운동장 쪽 간판은 [한봄고 SVG](../public/hanbomgo.svg)에서 윤곽을 읽는다. 가상 환경의 `python3`에 `python3 -m pip install numpy shapely svgpathtools mapbox-earcut`으로 변환 도구를 설치하고, 같은 터미널에서 아래 세 단계를 순서대로 실행한다. 두 번째 단계는 낮 장면과 카메라를 저장한다. 세 번째 단계에서 야간 카메라와 시곗바늘, 조명 13개를 추가한다. Zstd를 지원하는 Node.js에서는 빌드 시 네 파일에 야간 장면과 카메라가 남았는지도 검사한다.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/campus.py
blender -b tools/Hanbom.blend -t 4 --python-exit-code 1 -P tools/render_scene.py
blender -b tools/Hanbom.blend -t 4 --python-exit-code 1 -P tools/evening.py
```

- 하늘 표는 Python 환경에 `astral==3.2`와 `ephem==4.2`를 설치하고 `python tools/daylight.py`로 갱신할 수 있다. 웹 실행에는 Python이 필요하지 않다.
