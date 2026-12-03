# aleph-t02-firewall-gate
SKT ALEPH T02 Browser Game

## 용광로 투기장

[리벳으로 플레이](https://t02-ashen-keep-redesign.firewall-gate-game.pages.dev/forge/) · [무기고에서 캐릭터 보기](https://t02-ashen-keep-redesign.firewall-gate-game.pages.dev/forge/workshop.html) · [게임 안내와 소스](./forge/) · [T02 카드별 검증](./forge/qa/)

리벳이 미니건과 대포를 바꿔 가며 몬스터를 사냥하는 3D 액션 RPG입니다. 이 브랜치에서는 `/forge/`에서 열립니다.

## ASHEN KEEP · 잔불의 성채

- 접속 경로: `/ashen/` (`ashen/index.html`)
- 로컬 실행: 저장소 루트에서 `python3 -m http.server 8000`, 브라우저에서 `http://localhost:8000/ashen/`
- 조작: WASD/방향키 이동, J 기본 공격(연속 3타), K 잔불의 일격, L 특수기, Space 회피, Esc/P 일시정지, 1~3 능력 선택.
- 저장: `aleph-t02-ashen-keep-v1`, 스키마 1. 기존 게임의 저장 키와 독립적으로 동작한다.
- 기준 참조: 사용자 제공 T02 공식 카드 1~5. 작업 시작 시 main은 `063873e480649e9994cb3d8cc9ab59bcc576abc5`였으며 기존 SECURE MAZE는 루트에서 실행된다.

### 그래픽과 음원

- `ashen/assets/cover.webp`: 이 프로젝트를 위해 이미지 생성 도구로 제작한 카인과 성채의 제목 화면 일러스트. 제공된 텍스트 묘사를 바탕으로 만든 오리지널 시안이다.
- `ashen/art.js`, `ashen/assets/kain.svg`: 프로젝트용으로 직접 작성한 픽셀 스프라이트, 배경과 초상화.
- `ashen/game.js`: Web Audio 발진기로 전투 효과와 지역별 음을 합성한다. 외부 음원 또는 외부 서버 호출은 없다.

### 검증 구분

브라우저 자동 검증과 사람의 플레이 평가는 별개다. 난이도 실험에서 일반 몬스터 공격 보정값 10/12만 바꾸고 같은 시드와 같은 입력 정책으로 각 10회 실행했다. 두 조건 모두 자동 입력에서 10회 승리, 평균 32.8초였다. 공격력을 높일 근거가 부족해 기본값 10을 유지했다. 이 시간은 자동 입력 환경의 게임 시간이며 사람의 클리어 시간으로 사용하지 않는다.
