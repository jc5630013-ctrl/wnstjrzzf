# 전선 (FRONTLINE) — 백업

SSD 장애에 대비한 백업. 원본은 claude.ai 아티팩트에 있다.

- `frontline-prototype/` : 전선 프로토타입 (index.html + map/ + flags/), 2026-11-28 버전
  - 원본: https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5
  - 로컬에서 `index.html`을 서버로 열어 실행 (map/*.json을 fetch하므로 `python3 -m http.server` 등 필요)
- `docs/` : Kessel docx, 게임 스크린샷
- 기획서: https://claude.ai/artifact/Lr4MrBMgPAUPs29YGUox3Z

## 60초 광산

- `mine-prototype/` : 위에서 내려다보는 2D 광산 게임 첫 버전 (전선과 별개). `index.html`을 바로 열면 실행된다
  - 해 보기: https://claude.ai/artifact/ASUAJh5bu5e5ywR5iUe52g
  - `config.js` 숫자(시간, 광물, 몬스터, 카드), `sprites.js` 도트 그림, `game.js` 게임 본체
  - 글꼴은 Galmuri11 (SIL OFL 1.1, `fonts/LICENSE.txt`)
