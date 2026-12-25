# 전선 (FRONTLINE) — 백업

SSD 장애에 대비한 백업. 원본은 claude.ai 아티팩트에 있다.

- `frontline-prototype/` : 전선 프로토타입 (index.html + map/ + flags/), 2026-11-28 버전
  - 원본: https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5
  - 로컬에서 `index.html`을 서버로 열어 실행 (map/*.json을 fetch하므로 `python3 -m http.server` 등 필요)
- `docs/` : Kessel docx, 게임 스크린샷
- 기획서: https://claude.ai/artifact/Lr4MrBMgPAUPs29YGUox3Z

## 60초 광산

- `mine-prototype/` : 위에서 내려다보는 2D 광산 오토배틀러 (전선과 별개). `index.html`을 바로 열면 실행된다
  - 버려진 광산의 낡은 연장 10개가 도깨비가 되었다. 셋을 골라 데려가면 알아서 캔다(자리는 엽전으로 다섯까지 늘린다). 새벽빛이 굴을 쓸고 지나가고, 빛 끝의 금빛 띠에서 잇달아 캘수록 두 배에서 다섯 배까지 불어난다. 광물로 문의 구멍을 메우고, 빛에 덮이기 전에 아래로 뛰어내린다. 빛에 잡히면 그냥 연장이 된다
  - 손으로 하는 일은 넷이다. 광물 찍기(캐는 중에 두드리면 더 캔다), 밤벌레 잡기, 문으로 뛰어내리기, 스킬 카드 누르기
  - 밤벌레는 떼로 한꺼번에 나와 밤을 뜯어 먹는다. 먹은 만큼 빛이 달려들고, 잡으면 도로 물러난다. 다섯 층마다 왕밤벌레가 나온다
  - 다섯 층마다 굴이 5x7칸에서 9x12칸까지 넓어진다. 연장은 3, 6, 10단계에서 겉모습이 바뀐다
  - 해 보기: https://claude.ai/artifact/ASUAJh5bu5e5ywR5iUe52g
  - `config.js` 숫자와 지도 (빛의 빠르기, 광물, 밤벌레, 연장, 덱 자리 값, 역할 색, 굴 색, 글자로 그린 지도), `art.js` 그림과 그림체 규칙, `sound.js` 소리와 진동, `game.js` 게임 본체
  - 그림 파일도 소리 파일도 없다. `art.js`가 다각형으로, `sound.js`가 소리 합성으로 그때그때 만든다. 그림체 규칙은 `art.js` 맨 위에 있다
  - 화면은 어디서나 세 층이다. 위 판(엽전이나 층과 남은 밤), 굴, 아래 받침(메뉴 줄이나 스킬 카드). 판과 단추와 카드는 모양이 하나고, 그 모양은 `index.html`의 `--cut`에 있다
  - 글꼴 연장체는 주아와 블랙한산스의 곡선을 곧게 깎은 것이다 (SIL OFL 1.1, `fonts/LICENSE.txt`)
