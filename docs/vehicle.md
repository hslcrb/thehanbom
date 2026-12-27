# 수원 주행용 준중형 세단

[팔달문 주변 거리 사진](https://blog.naver.com/ssambo21/221692407565), [수원역과 교동사거리 보도 사진](https://n.news.naver.com/mnews/article/421/0007631857), [수원역과 팔달문 일대 기록](https://cafe.naver.com/smartvip/61863)에서 교차로를 지나는 흰색 승용차의 크기와 차선 사이 여백을 살폈다. [준중형 세단의 제원 비교](https://blog.naver.com/kcarplay/224375111099)와 [국내 세단의 외관 사진](https://brunch.co.kr/@newautopost/3028)을 참고해 지붕의 곡률과 뒷유리 경사, 좌석 높이를 정했다.

이 차는 수원에서 볼 수 있는 4도어 세단을 참고해 직접 설계한 가상 차량이다. 실제 차량의 상표와 등록번호는 사용하지 않았다. 차체 치수와 등화류는 설계값이며 실내는 외부에서 보이는 좌석, 대시보드, 운전대, 거울 위주로 단순화했다. 사진을 재배포하거나 텍스처로 사용하지 않았다.

## 모델 재생성

저장소 루트에서 Blender 4.3으로 실행한다.

```sh
blender -b --python-exit-code 1 -P tools/vehicle.py
node --test --test-name-pattern=vehicle test/assets.test.js
```

- `tools/Vehicle.blend`에는 전방 사선 카메라, 면광원 3개와 촬영용 바닥이 있다. Blender 좌표계에서 앞은 +Y, 위는 +Z이다.
- `public/vehicle.glb`에는 차량만 들어간다. 타이어의 홈과 가상 번호판 HB 2026의 픽셀 무늬는 스크립트가 만들고 파일 안에 PNG로 저장한다.
- 전장 약 4.55 m, 전폭 약 1.80 m, 미러 포함 2.04 m, 지붕 높이 1.46 m, 축거 2.66 m이다. 기준점은 차체 중앙 아래의 지면이다.

## 주행 연결

Three.js에서 앞은 −Z, 위는 +Y이다. 바퀴는 반지름 0.318 m이며 좌우 중심은 X = ±0.770 m, 지면에서 Y = 0.318 m이다. 앞바퀴 `wheel_FL`, `wheel_FR`의 Z는 −1.335 m이고 뒷바퀴 `wheel_RL`, `wheel_RR`는 +1.325 m이다. 각 그룹의 오일러 순서를 YXZ로 지정하고 전진 거리(m)를 반지름으로 나눈 값을 X 회전각에서 뺀다. 앞바퀴의 Y 회전각은 좌회전 시 양수이다.

`Headlamp`는 전조등, `TailLamp`는 후미등, `BrakeLamp`는 제동등이다. 제동 시 마지막 재질의 발광 강도를 높일 수 있다. 추적 카메라의 시작점은 차량 기준 (0, 2.2, 6.1), 주시점은 (0, 0.92, −2.2)를 권장한다.
