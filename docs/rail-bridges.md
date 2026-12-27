# 수원역과 화서역 사이의 두 교량

## 서호육교

[2022년 승강기 설치 보도](https://blog.naver.com/life84940/222924249626)에 나온 준공 연도는 1997년이고 길이는 100m, 폭은 2.8m다. [수원일보의 건설 경위와 전경 사진](http://www.suwonilbo.kr/news/articleView.html?idxno=304891)을 [지도에 그려진 보도교](https://www.openstreetmap.org/way/589958525)와 대조했다. 지도상 선분은 약 92m다. 이 선분의 중심과 방향을 유지하고 양쪽으로 약 4m씩 늘려 보도 길이를 맞췄다. 폭은 사람이 걷는 부분에 적용했다.

| 현장 사진 | 반영한 부분 |
| --- | --- |
| [2019년 철도와 덕영대로 전경](https://blog.naver.com/nova234/221679913369), [2020년 선로 쪽 사진](https://blog.naver.com/jeon704/222112164309) | 경부선과 도로를 한 번씩 건너는 두 아치와 서쪽 경사로 |
| [2022년 4월 서호육교](https://blog.naver.com/stculture09/222718678845) | 중앙에서 가까워지는 흰 강관, 상부 가로대와 매달린 케이블, 도로 옆 계단과 굽은 등주 |
| [육교 위 보행로](https://blog.naver.com/ceres701/223551208369), [승강기 설치 후 모습](https://blog.naver.com/chp0819/223767692743) | 회색 포장과 붉은 띠, 부채꼴 난간, 양쪽 승강기 구조물 |

철도 쪽 아치는 약 51m, 도로 쪽은 약 46m로 나눴다. 두 아치 높이와 강관 지름, 케이블 수, 철망의 범위, 계단과 승강기 위치는 사진 비례와 지형에 맞춘 추정이다. [서쪽 접근로](https://www.openstreetmap.org/way/43051200)와 [동쪽 연결 보도](https://www.openstreetmap.org/way/589958526)는 방향을 참고했다. 사진과 로고는 복제하지 않았다.

## 수인로 철도 횡단교

[교량 외곽](https://www.openstreetmap.org/way/501172039)과 [한쪽 차도](https://www.openstreetmap.org/way/102532329), [반대편 차도](https://www.openstreetmap.org/way/495344593)를 기준으로 철로를 비스듬히 가로지르는 두 차도를 배치했다. 이 지점의 하부 구조를 확정할 사진은 확보하지 못했다. 폭 18.76m의 상판, 차선, 중앙분리대, 방호망, 보강판, 강재 거더, 교각과 접속부 경사는 모델의 가정이다. 양 끝이 지면과 만나는 거리가 달라 동쪽 접속부가 특히 가파르다.

지도는 © [OpenStreetMap 기여자](https://www.openstreetmap.org/copyright), ODbL 1.0을 따른다.

## 구현과 검증

두 구조물은 각각 삼각형 메시 하나와 철망·장식용 선 묶음 하나로 구성했다. 저사양 모드에서는 도장 입자와 일부 부재를 생략한다. 승강기 작동과 차량·보행자 충돌은 포함하지 않는다. 서호육교 전망의 눈높이는 보도 위 약 1.7m이고 서호공원 방향이다.

`node --test test/rail-bridges.test.js test/catenary.test.js test/line-one.test.js test/tracks.test.js`로 네 본선에서 레일 위 7.4m 이내에 교량 부재가 있는지, 보행로 중심의 머리 위 공간이 충분한지 확인한다. 7.4m는 [전차선 모델](catenary.md)과 간섭을 피하려고 정한 값이다. 현장의 실측 통과 높이는 확인하지 못했다. 독립 WebGL 장면에서도 운전실, 보도, 계단과 교량 측면을 대조했다.
