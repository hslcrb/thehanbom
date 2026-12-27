# 수원화성 동문, 창룡문

[옹성 위](https://twin.thehanbom.rhee.life/#changnyong) · [성 안](https://twin.thehanbom.rhee.life/#east-arch) · [홍예 아래](https://twin.thehanbom.rhee.life/#east-dragon)

성 안에서 동쪽으로 홍예를 통과하면 벽돌로 된 곡면이 보인다. 왼쪽인 북쪽으로 돌아야 성 밖으로 나간다. 성 안 양쪽 계단으로는 문루 뒤쪽 좁은 길까지 올라갈 수 있다.

* [수원문화재단](https://www.swcf.or.kr/?p=59&listGubun=list&viewMode=view&idx=43)과 [수원시의 탐방 글](https://blog.naver.com/suwonloves/224393408754)을 대조했다. [안팎 사진](https://blog.naver.com/ydl1/222940747168), [성 안 홍예와 계단](https://blog.naver.com/ydl1/221192796639), [동문 외벽](https://blog.naver.com/wnsufl/80053251892)에서 낮은 옹성, 높은 단층 문루와 경사의 차이를 읽었다.
* [기와 아래 단청과 깃발](https://blog.naver.com/kspak56/222100024001), [용 그림](https://blog.naver.com/photo12518/220150669782)에서 색상 배치를 참고했다. 청룡의 몸, 구름과 여의주는 점과 선으로 새로 그렸다. 실물 문양, 현판 서체, 계단 수와 깃발 위치에는 차이가 있다.
* [성문](https://www.openstreetmap.org/way/1024546130)과 [옹성](https://www.openstreetmap.org/way/1024546133)의 평면은 © OpenStreetMap 기여자, [ODbL 1.0](https://www.openstreetmap.org/copyright). 문루 중심 기준 북·동 순서의 미터 좌표를 썼다. 옹성 안팎의 윤곽을 각각 호 길이로 보간했다. 석축 높이 5.8m와 문 너비 4.14m는 사진 비례에 따른 추정치다.

Blender 4.3에서 프로젝트 루트의 east-barbican.json과 Noto Serif CJK를 사용한다. 청룡 그림의 생성에는 시스템 python3에 Pillow와 NumPy가 필요하다. 웹 모델에는 13장 판재에 맞춘 1280×1280 그림이 들어 있다.

```sh
blender -b -t 4 --python-exit-code 1 -P tools/changnyong.py
blender -b tools/Changnyong.blend -t 4 --python-exit-code 1 -P tools/render_scene.py
```
