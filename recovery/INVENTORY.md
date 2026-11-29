# 프론트 라인(전선 FRONTLINE) 소스 복원 가능 목록 (부분 결과)

경고: 조사가 끝나지 않았다. 세션 B(session_01YN9A8JC3b7N77Eojo3nF7z)는 최신쪽에서 거슬러 올라가다가 2026-11-28T04:55 에서 멈췄다. 세션 B의 11-26 15:14 ~ 11-28 04:55 구간(대부분의 초기 소스 Write가 있을 가능성이 큼)은 아직 확인하지 않았다. 아래 "높음"은 확인한 구간 안의 판단일 뿐이다.

## 요약
- 세션 A (session_01YN9A8LC3QRcjrgghDecJhA): assistant 이벤트 710개, 2026-11-28T12:31:13Z ~ 16:43:47Z. 처음부터 끝까지 전부 확인함(has_more 종료).
- 세션 B (session_01YN9A8JC3b7N77Eojo3nF7z): assistant 이벤트 1652개 확인, 2026-11-28T04:55:13Z ~ 12:24:15Z. 거슬러 올라가는 중 중단. 마지막으로 본 가장 오래된 이벤트 id = 523a6577-1a7f-4000-b152-ab5f6de638c5 (이어서 하려면 list_events before_id=523a6577-1a7f-4000-b152-ab5f6de638c5).
- 세션 B 12:24~12:28 한 페이지는 파일로 저장되지 않아 수동 반영(Main.cs Edit 1건 12:24:49). 12:28~12:31 사이 끝부분은 assistant 응답 텍스트뿐이었음.
- 그 밖에 더 오래된 프론트 라인 관련 세션: list_sessions(mine, limit 100) 결과 6개뿐이며 "NAK"(11-19), "애니메이션 만들기"(11-14), "Claude 채팅 기기 간 동기화"는 무관. 추가 프론트 라인 세션 없음.
- 확인한 파일 수: 45개 (경로에 godot 또는 frontline 포함, Write/Edit만 집계). 복원 "높음"(전체 Write 있음): 25개.
- Write/Edit만 집계했다. PowerShell로 쓴 파일, 이미지/바이너리는 포함되지 않음.

## 핵심 파일 유무 (확인 구간 기준)
- WorldTech.cs: 없음(Write/Edit 모두 미발견, 미확인 구간에 있을 가능성)
- World.cs: Edit 13건만, 전체 Write 없음 -> 부분(변경분만). 전체 Write는 미확인 구간에 있을 수 있음
- WorldRegion.cs: Edit 1건만(09:32) -> 부분
- Hud*.cs: HudForm.cs, HudTips.cs, HudUnlock.cs는 Write 있음(높음). Hud.cs(Edit 1), HudDiplo.cs(Edit 18), HudTutorial.cs(Edit 3)는 Edit만
- lang/*.json: 없음 (Loc.cs Edit 1건만 있음)
- godot/README.md: Edit 42건만, 전문 Write 없음 (전문은 확인 구간에서 발견 못 함)
- Main.cs, MapData.cs 등 중요 파일도 Edit만 -> 초기 전문은 미확인 구간 확인 필요

## 파일별 표 (시각은 UTC, 최초 / 최후)
세션 A = session_01YN9A8LC3QRcjrgghDecJhA, 세션 B = session_01YN9A8JC3b7N77Eojo3nF7z

| 파일 경로 (frontline\ 이하) | Write 횟수 | Edit 횟수 | 가장 이른 / 늦은 시각 | 세션 | 복원 판단 |
|---|---|---|---|---|---|
| memory/frontline-status.md | 0 | 11 | 2026-11-28T05:04:21 / 2026-11-28T14:44:36 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 부분(변경분만) |
| memory/korean-replies.md | 0 | 1 | 2026-11-28T16:04:24 / 2026-11-28T16:04:24 | A(LC3Q..ghDecJhA) | 부분(변경분만) |
| memory/no-midline-comments.md | 1 | 0 | 2026-11-28T11:33:49 / 2026-11-28T11:33:49 | B(JC3b..ojo3nF7z) | 높음 |
| memory/ui-fixed-windows.md | 1 | 0 | 2026-11-28T10:01:19 / 2026-11-28T10:01:19 | B(JC3b..ojo3nF7z) | 높음 |
| build/win/테스터_안내.txt | 2 | 5 | 2026-11-28T05:17:34 / 2026-11-28T10:07:23 | B(JC3b..ojo3nF7z) | 높음 |
| frontline.html | 0 | 2 | 2026-11-28T05:43:51 / 2026-11-28T05:43:51 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/README.md | 0 | 53 | 2026-11-28T05:03:51 / 2026-11-28T16:40:32 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/export_presets.cfg | 1 | 0 | 2026-11-28T05:15:34 / 2026-11-28T05:15:34 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/AutoPauseCfg.cs | 1 | 2 | 2026-11-28T07:20:50 / 2026-11-28T14:14:25 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/Hud.cs | 0 | 1 | 2026-11-28T15:16:17 / 2026-11-28T15:16:17 | A(LC3Q..ghDecJhA) | 부분(변경분만) |
| godot/scripts/HudDiplo.cs | 0 | 18 | 2026-11-28T06:38:39 / 2026-11-28T14:13:27 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/HudForm.cs | 1 | 0 | 2026-11-28T07:02:47 / 2026-11-28T07:02:47 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/HudTips.cs | 1 | 1 | 2026-11-28T14:51:52 / 2026-11-28T15:41:58 | A(LC3Q..ghDecJhA) | 높음 |
| godot/scripts/HudTutorial.cs | 1 | 7 | 2026-11-28T05:32:26 / 2026-11-28T14:49:04 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/HudUnlock.cs | 1 | 0 | 2026-11-28T14:13:50 / 2026-11-28T14:13:50 | A(LC3Q..ghDecJhA) | 높음 |
| godot/scripts/Loc.cs | 0 | 1 | 2026-11-28T07:01:59 / 2026-11-28T07:01:59 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/Main.cs | 0 | 21 | 2026-11-28T06:05:40 / 2026-11-28T16:00:45 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/MainPlay.cs | 1 | 0 | 2026-11-28T07:38:49 / 2026-11-28T07:38:49 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/MapData.cs | 0 | 4 | 2026-11-28T06:53:42 / 2026-11-28T07:02:10 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/MapModeLayer.cs | 1 | 0 | 2026-11-28T12:04:29 / 2026-11-28T12:04:29 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/MenuScreen.cs | 0 | 1 | 2026-11-28T07:21:02 / 2026-11-28T07:21:02 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/Overlay.cs | 0 | 4 | 2026-11-28T05:00:52 / 2026-11-28T10:08:25 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/OverlayFx.cs | 1 | 0 | 2026-11-28T15:11:01 / 2026-11-28T15:11:01 | A(LC3Q..ghDecJhA) | 높음 |
| godot/scripts/Ui.cs | 0 | 1 | 2026-11-28T07:02:10 / 2026-11-28T07:02:10 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/World.cs | 0 | 21 | 2026-11-28T05:33:51 / 2026-11-28T16:29:30 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldAir.cs | 1 | 0 | 2026-11-28T05:28:22 / 2026-11-28T05:28:22 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldBuild.cs | 0 | 4 | 2026-11-28T06:36:27 / 2026-11-28T06:44:21 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldCrisis.cs | 1 | 0 | 2026-11-28T07:20:26 / 2026-11-28T07:20:26 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldDev.cs | 1 | 0 | 2026-11-28T09:50:59 / 2026-11-28T09:50:59 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldDiplo.cs | 0 | 8 | 2026-11-28T05:22:35 / 2026-11-28T07:20:36 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldEquipNames.cs | 1 | 0 | 2026-11-28T05:31:46 / 2026-11-28T05:31:46 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldForm.cs | 1 | 2 | 2026-11-28T07:01:59 / 2026-11-28T07:04:02 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldIsland.cs | 1 | 0 | 2026-11-28T09:53:08 / 2026-11-28T09:53:08 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldLogistics.cs | 1 | 2 | 2026-11-28T11:33:20 / 2026-11-28T15:24:30 | A(LC3Q..ghDecJhA),B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldPeace.cs | 0 | 4 | 2026-11-28T15:54:32 / 2026-11-28T16:14:33 | A(LC3Q..ghDecJhA) | 부분(변경분만) |
| godot/scripts/WorldRegion.cs | 0 | 2 | 2026-11-28T06:35:44 / 2026-11-28T09:32:54 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldRevolt.cs | 1 | 4 | 2026-11-28T14:26:15 / 2026-11-28T14:46:17 | A(LC3Q..ghDecJhA) | 높음 |
| godot/scripts/WorldSave.cs | 0 | 1 | 2026-11-28T07:02:33 / 2026-11-28T07:02:33 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldSea.cs | 0 | 1 | 2026-11-28T05:29:53 / 2026-11-28T05:29:53 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldStab.cs | 0 | 1 | 2026-11-28T06:37:03 / 2026-11-28T06:37:03 | B(JC3b..ojo3nF7z) | 부분(변경분만) |
| godot/scripts/WorldStrike.cs | 1 | 0 | 2026-11-28T07:06:21 / 2026-11-28T07:06:21 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldSupply.cs | 1 | 3 | 2026-11-28T04:58:11 / 2026-11-28T06:37:03 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldSwap.cs | 1 | 0 | 2026-11-28T07:05:09 / 2026-11-28T07:05:09 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldUnrest.cs | 1 | 3 | 2026-11-28T05:23:30 / 2026-11-28T06:59:05 | B(JC3b..ojo3nF7z) | 높음 |
| godot/scripts/WorldWarReport.cs | 1 | 0 | 2026-11-28T15:41:28 / 2026-11-28T15:41:28 | A(LC3Q..ghDecJhA) | 높음 |

## 판단 기준 및 한계
- "높음": 확인 구간에서 전체 내용 Write가 있음 (이후 Edit은 모두 확인 구간 안에 있음). Write 이전 Edit은 Write에 덮여 무관.
- "부분(변경분만)": Write 없이 Edit만 있어 old_string/new_string 조각만 복원 가능. 전문 Write가 미확인 구간(세션 B 11-26 ~ 11-28 04:55)에 있을 가능성이 높으므로 조사를 이어서 해야 함.
- Write 입력의 content가 길어 잘렸을 가능성은 확인하지 않음. 복원 단계에서 확인 필요.
