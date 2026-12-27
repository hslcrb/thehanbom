# thehanbom
2026년 병오년, 한봄고등학교 디지털트윈 프로젝트

## [수원 3D 탐방 열기](https://twin.thehanbom.rhee.life)

한봄고등학교 운동장을 시작점으로 하는 웹 기반 야외 탐방 프로토타입. [제작 과정과 데이터 출처](DEVLOG.md) · [Blender 원본](tools/Hanbom.blend)

- Node 22.12 이상에서 `npm ci`, `npm run dev`. 배포 파일은 `npm run build`로 생성한다.
- WebGL 2가 필요하다. 드래그로 회전하고 WASD로 이동한다. Q/E는 하강/상승, Shift는 가속, H는 학교 복귀. 지도나 장소 목록으로 순간 이동한다.
- Cloudflare Workers Builds에서 main만 연결한다. 루트에서 npm run build 후 npx wrangler deploy. 인증 정보는 Cloudflare에만 보관한다.
- 도시 건물은 OSM 윤곽과 추정 높이에 기반한다. 지명은 이동 기준점이며 문화재 상세 복원이나 실내 관람은 지원하지 않는다.
