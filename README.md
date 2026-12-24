# 전선 (FRONTLINE) — 백업

SSD 장애에 대비한 백업. 원본은 claude.ai 아티팩트에 있다.

- `frontline-prototype/` : 전선 프로토타입 (index.html + map/ + flags/), 2026-11-28 버전
  - 원본: https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5
  - 로컬에서 `index.html`을 서버로 열어 실행 (map/*.json을 fetch하므로 `python3 -m http.server` 등 필요)
- `docs/` : Kessel docx, 게임 스크린샷
- 기획서: https://claude.ai/artifact/Lr4MrBMgPAUPs29YGUox3Z

## mini-rts : 세로 RTS 프로토타입

전선과 별개인 새 게임. 모바일 세로 화면에서 하는 쉬운 RTS(PvE)이고, 지금은 재화를 모으는 데까지다. 적보다 먼저 6000을 모으면 이긴다.

- `mini-rts/index.html`을 브라우저로 열면 바로 된다. 서버도 빌드도 필요 없다.
- 재화는 셋이고 맡은 일이 하나씩이다. 철은 광부를 뽑고, 석탄은 공장을 돌리고(들어오는 철과 금이 두 배), 금은 곡괭이를 강화한다. 안개 속에서 찾을 때마다 화면에 하나씩 나타난다.
- 맵은 화면 한 장(9×9칸)을 가로세로 9장씩 이어 붙인 크기(81×81칸)이고, 가 보지 않은 곳은 검은 안개다.
- 비스듬히 내려다보는 쿼터뷰다. 길, 강, 밭, 마을은 건물 벽과 같은 기울기(가로 2에 세로 1)로 놓는다.
- `map.js` 지도와 길 찾기, `sim.js` 규칙(가격·속도·시야·적 난이도는 맨 위 `R`), `art.js` 그림, `game.js` 화면과 입력
- 캐릭터, 건물, 나무 그림은 전에 만든 '가스등의 제국'의 그림 코드를 옮겨 온 것이다. UI는 이 게임 것을 쓴다.
- 규칙 검사: `node mini-rts/sim.test.js`
