# 로비에서 교실까지 걸어 보기

[자동으로 걷기](https://twin.thehanbom.rhee.life/#school-walk) · [직접 걷기](https://twin.thehanbom.rhee.life/#school-lobby) · [선반 사진과 비교](https://twin.thehanbom.rhee.life/references/compare/#school-shelf) · [Blender 편집본](https://twin.thehanbom.rhee.life/downloads/passage-blender.zip)

![왼쪽 선반과 옥색 유리벽이 있는 로비](views/school-lobby.jpg)

운동장에서 단상 옆 계단을 올라 현관에 다가가 **본관 입장**을 누른다. 장소 이동 메뉴의 **본관에서 교실까지 자동 걷기**를 선택하면 로비에서 출발한다. 스페이스로 멈추거나 이어 간다. 막대를 옮기면 원하는 위치에서 멈춘다. 화면을 끌거나 이동 키를 누르면 그 자리에서 직접 조작할 수 있다. 조이스틱으로도 움직인다.

교명 벽 양쪽으로 돌아갈 수 있다. 계단참에서 창밖을 보고 몸을 돌려 다음 층으로 오른다. 전시 벽을 지나 긴 복도에 들어서면 두 곳에서 교실로 통한다. 한국어로 ‘교실’이라 쓴 표지 근처에 가면 문이 옆으로 열린다. 안에서 [책상에 앉거나 칠판에 글을 쓸 수 있다](classroom.md). 현관으로 되돌아 내려가 중앙문을 통과하거나 Esc로 밖에 나간다.

| [계단](https://twin.thehanbom.rhee.life/#school-stairs) | [계단참](https://twin.thehanbom.rhee.life/#school-landing) |
|---|---|
| ![밝은 돌계단과 목재 손잡이](views/school-stairs.jpg) | ![창 너머 나무와 금속 가로대](views/school-landing.jpg) |
| [전시 벽](https://twin.thehanbom.rhee.life/#school-gallery) | [교실 앞 복도](https://twin.thehanbom.rhee.life/#school-corridor) |
| ![사계절을 그린 액자 네 점](views/school-gallery.jpg) | ![창과 천장등이 이어지는 복도](views/school-corridor.jpg) |

## 사진으로 확인한 범위

이번 실내 탐색에서 한봄고, 수원전산여고, 학교 행사와 시험장 등을 조합한 네이버 이미지 검색 24건으로 서로 다른 미리보기 주소 747개를 찾았다. 제목으로 추린 106건을 모아 현관 내부와 건물 밖을 구별하고 원문에서 다른 방향의 사진을 확인했다. [로비](school-lobby.md)와 [계단](school-stairs.md), [복도](school-corridor.md)에서도 별도로 검색했다. 자료 사이에 같은 사진이나 글이 있어 집계는 합산하지 않았다.

- [2021년 로비 사진](https://blog.naver.com/gdg0310/222581001020)에서 좌우의 선반과 교명 벽을 확인했다. [세 번째 사진과 모델을 대조한 기록](lobby-camera.md)에는 벽에 가린 부분을 피하고도 남은 위치 차이를 표시했다. [2020년 실내 개선 공사](https://blog.naver.com/d_mijas/222049886623)와 [2018년 학교 방문 사진](https://blog.naver.com/lsb0865/221379520762)의 벽돌 벽과 좌석은 같은 공간인지 판단하기 어려웠다.
- [2023년 시험장 사진](https://blog.naver.com/morning_ginger/223145465371)에서 내려다본 계단과 위를 향한 계단, 창 앞을 비교했다. 복도의 전시 형식만 참고하고 수원의 사계절을 그렸다. 학교 표장 안의 잎, 계단 그림과 입간판도 새로 만들었다.
- [2022년 토익 시험장](https://blog.naver.com/wldydok818/222659169218)과 [텝스 시험장](https://blog.naver.com/com2636/222886061804), [2026년 시험장](https://blog.naver.com/jangggu_/224391018176) 사진에서 문선과 윗창, 교실 쪽 마감을 비교했다. 문이 자동으로 열리는 동작은 게임 조작을 돕기 위해 넣었다.

서로 다른 시기의 사진을 이어 만든 체험 공간이다. 현재 교내 전체 구조와 각 방의 위치, 층, 계단 단수와 복도 길이를 확인할 현장 실측 자료가 없다. 이 경로로 실제 학교 내부의 위치를 찾을 수 없다. 원본 사진과 학생 작품, 이름표 및 실제 학급 번호는 배포 파일에 넣지 않았다.

## 이동과 조명

[보행 코드](../passage.js)는 높이가 다른 계단과 복도가 평면에서 겹치므로 마지막으로 밟은 층을 함께 기억한다. 네 구간의 50개 디딤판 가운데에서는 표면 높이를 그대로 사용하고 경계에서만 완만하게 연결한다. 좁은 문틀을 건너뛰지 않도록 한 번의 이동을 6cm 이하로 나눈다. 자동 걷기도 같은 판정으로 약 61.18m를 걷는다. 이 수치는 모델에서 계산한 길이다.

웹은 실내 진입 시 교실과 통로를 함께 불러온다. 교실의 창, 현관과 계단실 너머는 같은 시각의 수원 장면이다. 실내에서 본관 외피의 중앙부만 가리고, 나갈 때 원상 복구한다. 창밖에 보이는 나무와 건물 위치에는 오차가 있다. 8cm 간격의 공간 표본 3,920,580곳에서 각각 32방향으로 광선을 쏴 가까운 면에 가려지는 정도를 구했다. 복도 바닥과 현관 바닥에는 천장등이 비치는 위치를 따로 계산한다. 교실 조명을 꺼도 통로 조명은 켜져 있다.

## Blender에서 열기

`tools/Passage.blend`를 열고 숫자 키패드 0으로 카메라를 확인한다. 24fps, 1,033프레임이며 스페이스로 재생한다. 로비에서 잠시 머문 뒤 교실까지 걸어가며, 517개 키프레임에 방문자 위치와 방향, 두 문짝의 위치가 기록돼 있다. 파일에는 실내와 운동장 일부, 조명과 텍스처가 들어 있다. 웹에서 보는 수원 시가지와 시각별 조명는 포함하지 않는다.

저장소에서 다시 생성하려면 먼저 [교실 생성 환경](classroom.md)과 Node.js 22.12 이상, Noto CJK 글꼴을 준비한다. ZIP만 받았다면 [교실 편집본](https://twin.thehanbom.rhee.life/downloads/classroom-blender.zip)의 `tools/Classroom.blend`를 같은 경로로 복사한다. 이미 저장된 애니메이션을 재생하거나 검증할 때는 이 복사가 필요 없다.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/school_passage.py
python tools/passage_light.py
blender -b tools/Passage.blend --python-exit-code 1 -P tools/verify_passage.py
```
