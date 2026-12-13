# Frontline 1914 (Roblox)
1차대전 서부전선 임무형 오픈월드 (레데리 스타일). 영감: 1914.

## 실행
1. `aftman install` 또는 Rojo 설치 → `rojo serve` → Studio의 Rojo 플러그인으로 연결
2. Play 하면 TerrainGen이 1024×1024 지형을 생성 (수 초 소요), 이후 임무 1 시작

## 구조
- `src/shared/Missions.lua` 임무 데이터 (Goto / Interact / Defend)
- `src/server/TerrainGen.server.lua` 절차적 지형 (강·참호선·포탄구덩이·숲·철조망)
- `src/server/MissionService.server.lua` 진행/판정
- `src/client/MissionHUD.client.lua` 목표 HUD

## 다음 단계
적 NPC AI, 무기(볼트액션 소총), 말/탈것, 컷신/대사, 저장, 오디오·연기 파티클
