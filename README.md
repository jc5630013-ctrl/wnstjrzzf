# 전선 (FRONTLINE) — 백업

SSD 장애에 대비한 백업. 원본은 claude.ai 아티팩트에 있다.

- `frontline-prototype/` : 전선 프로토타입 (index.html + map/ + flags/), 2026-11-28 버전
  - 원본: https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5
  - 로컬에서 `index.html`을 서버로 열어 실행 (map/*.json을 fetch하므로 `python3 -m http.server` 등 필요)
- `docs/` : Kessel docx, 게임 스크린샷
- 기획서: https://claude.ai/artifact/Lr4MrBMgPAUPs29YGUox3Z

## mini-rts : 세로 RTS 프로토타입

전선과 별개인 새 게임. 모바일 세로 화면에서 하는 쉬운 RTS(PvE)이고, 지금은 1단계(광부 뽑기와 광물 캐기)까지다.

- `mini-rts/index.html`을 브라우저로 열면 바로 된다. 서버도 빌드도 필요 없다.
- `sim.js` 규칙(9×9 맵은 맨 위 `MAP`, 가격·속도·적 난이도는 `R`), `art.js` 그림, `game.js` 화면과 입력
- 규칙 검사: `node mini-rts/sim.test.js`
