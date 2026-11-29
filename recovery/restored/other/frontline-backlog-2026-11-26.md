---
name: frontline-backlog-2026-11-26
description: FRONTLINE tester feedback backlog (2026-11-26) not yet implemented — apply to web prototype and Godot port
metadata:
  node_type: memory
  type: project
  originSessionId: 243f94f6-4a88-414f-b84e-8e16c388334e
  modified: 2026-11-26T15:12:38.371Z
---

Tester/user feedback received 2026-11-26 after Godot pass 2 (buildings/rail/reform) finished. User asked to only remember these (session limit), implement next session. Project: C:\Users\USER\Desktop\frontline (web frontline.html + godot/). Related: [[no-emoji]], [[korean-replies]].

1. 침공 속도가 너무 빠르다 — 테스터들이 하츠 오브 아이언(HOI)과 많이 비교. Slow conquest (runAttacks budget / pixCost), AI expansion also fast (China 19k cells in 300 days in Godot sim).
2. 전선이 두 개(양쪽 공격)일 때 반대쪽(상대 쪽)에도 병력 수를 표시. Front tag currently only at one point per attack.
3. 마을·공장 길 범위(LINK_R = 30*RS)가 너무 넓다 — 줄이기.
4. 동맹/제안이 올 때 그 나라 위치 표시 + 누르면 그 나라로 카메라 이동 (지도 "내 위치" 같은 핀 아이콘). Drawn icon, not emoji.
5. 국가 중점 트리를 예쁘게: 거미줄(방사형)이나 위로 뻗는 트리 모양.
6. 정치체제 변경 위치/시기 질문 — 답: 내 나라 패널 [개혁] 버튼, 조건 충족 시 언제든. UI에서 더 눈에 띄게 할지 고려.
7. 악명: 기다리면 내려가는 것 외에 현실적인 감소 방법 추가 (예: 배상금/조공, 점령지 반환, 국제 위신 외교, 평화 조약, 원조). 이 장르 매니아 테스터 있음.
8. AI가 동맹 요청을 너무 바로 받는다 — 답변에 지연(며칠 텀) 두기.
9. 호감도(관계)를 "0 / n" 형식으로 표시 (악명 12/100처럼).
10. 가끔 화면(카메라)이 안 움직이는 버그 — 웹 v22에서 한 원인 수정: 전함 도구 선택 시 미리보기가 BUILD.warship(없음)을 읽다 오류 → rAF 루프 중단. frame()이 rAF를 먼저 예약하고 try/catch로 감싸게 바꿈. 다른 원인이 있는지 사용자 확인 필요. Godot 4차(전함 이식) 때 같은 실수 주의.
11. 전함 등 진행 중인 것이 얼마나 남았는지(건조 남은 일수 등) 표시.

Second batch (same day), not yet done:
12. AI가 가끔 이유 없이 공격해 온다 — 동기(숙적·적대·기회·야망)를 로그/카드에 보여주거나 조건 재점검.
13. 항구에서 너무 멀면 상륙 못 가는 제한 없애기 (seaSearch 한도 900000 / 거리 제한).
14. 악명 줄이는 방법 7번 항목 전부 구현하기로 확정 (점령지 반환, 배상금, 평화 조약, 원조, 국제 위신 등).
15. UI에 픽셀 그림(아이콘) 추가해서 직관성 높이기 (패널 행, 외교, 카드 등).
16. 건물 부수기(철거) 기능.
17. AI 개혁: 이미 웹·Godot에 있음(확률 .002) — 더 자주/눈에 띄게 할지 확인.
18. 정치체제 변경을 [개혁] 버튼 대신 국가 중점(HOI처럼 중점 트리 안의 체제 전환 중점)으로 바꾸기 — 테스터 의견. 아직 고치지 말라고 함(설계 먼저 논의).
19. 정치력(political power) 자원 추가: 외교단 파견 같은 외교 행동에 쓰는 자원 (HOI식).
20. 체제별 고유 시스템(왕국 귀족 충성도, 제국 위신, 연방 주 자치, 공화국 선거)은 기획서 "다음에 만들 것"에만 있고 미구현 — 지금 체제 차이는 수치 장단점 2~3개뿐. 18·19와 같이 설계할 것.
21. 배신 시스템 아이디어: 동맹·연합·불가침을 깨고 뒤통수 치기(플레이어·AI 모두). 지금은 friends 공격 시 breakTies로 조용히 끊기만 함. 배신 시 악명·전 세계 관계 하락, AI도 관계 나쁘고 야망 높으면 배신 가능, 배신 전 징후(관계 하락) 등 — 18~20 정치 설계와 같이 논의.
22. 물가 시스템: 많이 살수록(건물 등) 조금씩 비싸지게. 초강대국(영토·경제 상위)이 세계 경제(물가)를 주도. 설계 논의 필요.
23. AI 동맹 제안 상대를 납득되게: 국경이 맞닿았거나 가까운 나라, 공동의 적·같은 경계 대상이 있는 나라만 제안. 지금 aiPropose는 관계 점수만 보고 먼 나라도 고름 → 거리/이웃 조건 추가. (Godot 3차 외교 이식 때도 반영)
24. 수치 표기 통일: 최대치가 있는 값은 모두 "현재 / 최대" (관계 +30 / 100, 공사·중점·개혁·전함 3 / 8일, 동맹·불가침 남은 42 / 180일, 첩보 2 / 5일; 병력·악명은 이미 적용). 최대치 없는 값(자금, 수입, 영토 등)은 "/ ∞" 붙이지 않는다 — 한 번 넣었다가 사용자가 "돈이랑 영토는 그렇게 표시하지 마"라고 해서 v25에서 뺌. 아이콘(15번)으로만 보강. 9번(호감도 0/n)을 포함.
DONE in web v24 (2026-11-27): 1 (INV_PACE .4 / EXP_PACE .7, Godot too), 2 (front tag pair 우리|상대), 3 (LINK_R 18*RS, Godot too), 4 (proposal card pin button + bobbing map pin + ring flash), 5 (focus tree grows upward with connectors), 8 (player requests answered after 2–5 days via ask()/askTick, pending shown), 10 (frame try/catch), 11+24 (진행 중 queue: 공사·전함·답 기다림 n / d일; relation +x / 100; ally x / 180일; nap x / 90일; money and land "/ ∞"), 12 (AI attack reason in log/toast; opportunism/ambition vs player need rel<10; AI landings now need a reason + grace — that was the main "attack for no reason"), 13 (player landing seaSearch limit NP), 15 (pixel icons in my-nation rows, card relation), 16 (demolish tool, refund 25%/50%, kills roads), 17 (AI reform chance .004, Godot too), 23 (AI proposals need border / capital within 50*RS / same alert / common enemy; reason shown on card).
Godot (2026-11-27) got: pace, link range, AI reform .004, front tag pair, AI attack reasons/conditions, demolish tool (mode 6, TEdge.Dead), Building.By completion toast fix, HUD row icons, in-progress queue (construction/reform), relation "/ 100". Godot still lacks diplomacy (pass 3) so proposals/pins/answer delay/sensible offers/alliance renew buttons wait for pass 3.
DONE in web v26 (2026-11-27): 19 political power (PP_MAX 300, PPC costs, reform needs 50 PP), 20 gov gauges (GAUGE, gaugeTick, elections every 1461 days), 7/14 infamy relief (returnLand, reparations 100, makePeace via ask, aid −3, mission −2), 21 betrayal (betray() from breakTies; AI plot 30 days with warning), 22 prices (priceIdx from top-5 wars, +3%/owned building). 18 (gov change via focus) DROPPED by tester/user decision — keep [개혁] button.
DONE in web v28: encirclement set — directional attack (click = aim, k-sample nearest to aim), front width slider #width (narrow: sharper, +50% pace, bites exposed pixels), aim arrows (ours blue, enemy red "노리는 곳"), encirclement bonus (cutPx per nation: −0.5%/tick of pocket share troops, regen ×(1−share≤.5), cut pixels cost ×0.4, "포위 성공" toast), AI pincers findNeck() with AI_PINCER=[.1,.35,.7]. Drag-arrow (idea 2) deferred.
New (2026-11-27) user ideas, not done: UNITS — 기갑/장갑열차 (plains fast, mountains/rivers weak; built at factory/station, assign a front), 수송선단·잠수함 (convoy raiding), 전투기·폭격기 with 활주로 (air zone, attrition, strike factories/rail), 미사일·공수부대 (one-shot: cut rail, drop into pockets). Buildings needed: 역(station), 활주로(airfield), 격납고. Another AI's UI suggestions: lighter map icons (smaller, less white box), tooltip offset/delay, log filter, focus label nowrap; dock: wider .tool buttons, group separators (내정/방어/해양·교통), red price when poor, stronger selected state, hotkeys 1–7.
DONE web v30 UI pass (icons isc/alpha, card 150ms delay + compact/Shift, log filter/fold, focus one line, dock groups/red price/selected/hotkeys 1–8). DONE Godot pass 3 (2026-11-27): WorldDiplo.cs + HudDiplo.cs — treaties, coalitions, proposals+pins+bounce, AskFor delay, diplomacy panel, ctx menu, alerts, ally help, PP, gauges/elections, betrayal+plot, prices, infamy relief, directional attack/width/encirclement/AI pincer, UI pass. Godot pass 4 DONE 2026-11-27: WorldSea.cs (ships/landings/aid by sea/warships/bullets/trade), WorldFocus.cs (Mod + 12 focuses), HudFocus.cs (tree window), WorldSave.cs (user://save_N.json, edges saved by endpoints, ~2% rails lost on reload when road path is blocked), map wrap (3 tile copies, camera X folded). Godot now has parity with web v30 except: UI pass details? (done), drag-arrow (not in web either). Known: AI builds many warships (~100 by day 200). Next: units/buildings ideas (armor first). OLD: Godot still lacks: sea (ports trade/landing/warships), focus tree, save/load, map wrap. Godot sim: 95/161 nations alive at day 300 (web 145 at 231) — may need AI aggression tuning.
OLD NOTE — Not yet in Godot: PP, gauges, infamy actions, betrayal, prices (need Godot diplomacy pass 3 for most).
Still open: Godot ports of the diplomacy ones (diplomacy pass 3 etc.), and design items 6/7/14/18–22. Encirclement idea discussed (user wants ideas only): directional attacks.
Done in web v23: 완공 알림은 직접 지은 건물만(b.by), 외교 탭에 연합 [탈퇴]·동맹 [갱신]/[거절] 버튼 (pointerdown 위임). Godot에는 아직 없음(3차 외교 때 같이).

**Why:** Steam release target; testers compare to HOI and want realism.
**How to apply:** Next session, start with these before/alongside Godot pass 3 (diplomacy/espionage); confirm priority with user.
