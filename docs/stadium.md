# 수원월드컵경기장 · 빅버드

경기장을 일반 건물로 표시하던 지도에는 관중석 위 지붕이 두 개의 건물로 기록돼 있었다. [경기장](https://www.openstreetmap.org/way/175910262)과 [잔디 구장](https://www.openstreetmap.org/way/175910272), [서쪽 지붕](https://www.openstreetmap.org/way/175910258), [동쪽 지붕](https://www.openstreetmap.org/way/175910269)을 따로 대조했다. 경기장 중심은 월드 X 5935.27m, Z −2937.16m다. 피치 장축은 북쪽에서 서쪽으로 약 6.67° 기울어 있다. 회전을 모델에 반영했다.

## 사진과 대조한 특징

- [항공 전경](https://blog.naver.com/shinyhyonae300/223902913073)과 [양쪽 지붕](https://blog.naver.com/sogogilove_1004/224478026774)에서 지붕 길이와 끝단 모양을 비교했다. 서쪽 주 지붕은 관중석을 넘어 양쪽으로 뻗고, 동쪽은 짧은 부채꼴이다.
- [서측 외관](https://n.news.naver.com/mnews/article/002/0002267688)에서 두 봉우리로 휘어진 지붕선, V자 기둥, 진입 계단과 유리 외벽을 참고했다.
- [피치에서 본 관중석](https://blog.naver.com/minai01/222284001088)과 [상층 관중석 시야](https://blog.naver.com/kokolu0212/220086849635)를 바탕으로 지붕 아래 격자형 강재 트러스와 조명대를 만들고, 좌석 구역별로 청색에서 황색과 적색으로 이어지는 배색을 넣었다.

참고 사진은 배포본에 포함하지 않았다. 경기장 선은 105 × 68m 규격으로 그렸다. 지붕과 좌석 높이, 외부 광장, 지지대 간격, 전광판과 세부 구조는 사진과 지도에서 추정했다. 좌석은 반복 무늬로 표현하며 실제 좌석 수나 경기별 현수막은 재현하지 않는다. 실내와 관중석 내부 통로는 모델링하지 않았다.

## 다시 만들기

저장소 루트에서 Blender 4.3.2와 Noto Sans CJK Bold를 사용해 `blender -b -t 4 --python-exit-code 1 -P tools/stadium.py`를 실행한다. 편집용 원본은 [Stadium.blend](../tools/Stadium.blend), 웹 에셋은 [stadium.glb](../public/stadium.glb)다. Blender가 glTF로 내보낼 때 누락할 수 있는 텍스처 색상 계수를 스크립트에서 복원한다.

좌석, 잔디와 포장 무늬는 절차적으로 제작했다. 콘크리트는 [Poly Haven](https://polyhaven.com/a/concrete_wall_004)의 CC0 재질이다. 지도 자료는 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0.
