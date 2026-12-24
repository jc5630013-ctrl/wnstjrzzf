# 전선 (FRONTLINE) — 백업

SSD 장애에 대비한 백업. 원본은 claude.ai 아티팩트에 있다.

- `frontline-prototype/` : 전선 프로토타입 (index.html + map/ + flags/), 2026-11-28 버전
  - 원본: https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5
  - 로컬에서 `index.html`을 서버로 열어 실행 (map/*.json을 fetch하므로 `python3 -m http.server` 등 필요)
- `docs/` : Kessel docx, 게임 스크린샷
- 기획서: https://claude.ai/artifact/Lr4MrBMgPAUPs29YGUox3Z

## 60초 광산

- `mine-prototype/` : 위에서 내려다보는 2D 광산 오토배틀러 (전선과 별개). `index.html`을 바로 열면 실행된다
  - 버려진 광산의 낡은 연장 10개가 도깨비가 되었다. 셋을 골라 덱을 짜면 알아서 캐고 싸운다. 스킬은 아래 카드나 연장을 눌러 쓴다. 닭이 울기 전 60초 안에 광물과 몬스터 목표를 채우면 다음 층이 열린다
  - 해 보기: https://claude.ai/artifact/ASUAJh5bu5e5ywR5iUe52g
  - `config.js` 숫자와 지도 (시간, 한꺼번에 나오는 몬스터 수, 광물, 몬스터, 연장, 역할 색, 굴 색, 글자로 그린 지도), `art.js` 그림과 그림체 규칙, `game.js` 게임 본체
  - 그림 파일은 없다. `art.js`가 다각형으로 그때그때 그린다. 그림체 규칙은 그 파일 맨 위에 있다
  - 화면은 어디서나 세 층이다. 위 판(엽전이나 시간과 목표), 굴, 아래 받침(메뉴 줄이나 스킬 카드). 판과 단추와 카드는 모양이 하나고, 그 모양은 `index.html`의 `--cut`에 있다
  - 글꼴 연장체는 주아와 블랙한산스의 곡선을 곧게 깎은 것이다 (SIL OFL 1.1, `fonts/LICENSE.txt`)
