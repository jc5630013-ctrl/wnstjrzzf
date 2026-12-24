# 전선 (FRONTLINE) — 백업

SSD 장애에 대비한 백업. 원본은 claude.ai 아티팩트에 있다.

- `frontline-prototype/` : 전선 프로토타입 (index.html + map/ + flags/), 2026-11-28 버전
  - 원본: https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5
  - 로컬에서 `index.html`을 서버로 열어 실행 (map/*.json을 fetch하므로 `python3 -m http.server` 등 필요)
- `docs/` : Kessel docx, 게임 스크린샷
- 기획서: https://claude.ai/artifact/Lr4MrBMgPAUPs29YGUox3Z

## 60초 광산

- `mine-prototype/` : 위에서 내려다보는 2D 광산 오토배틀러 (전선과 별개). `index.html`을 바로 열면 실행된다
  - 캐릭터 10명 중 5명으로 덱을 짜면 알아서 캐고 싸운다. 스킬은 카드나 캐릭터를 눌러 쓴다. 60초 안에 광물과 몬스터 목표를 채우면 다음 층이 열린다
  - 머리 옆 그림이 지금 하는 일(캐기, 싸우기, 막기, 치료)이고, 바탕색은 역할이다. 발밑이 빛나면 스킬을 쓸 수 있다
  - 해 보기: https://claude.ai/artifact/ASUAJh5bu5e5ywR5iUe52g
  - `config.js` 숫자(시간, 광산 크기, 한꺼번에 나오는 몬스터 수, 광물, 몬스터, 캐릭터, 역할 색), `sprites.js` 도트 그림, `game.js` 게임 본체
  - 글꼴은 Galmuri11 (SIL OFL 1.1, `fonts/LICENSE.txt`)
