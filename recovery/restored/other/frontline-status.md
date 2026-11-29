---
name: frontline-status
description: "FRONTLINE (전선) project state as of 2026-11-28 — web v44 and Godot parity, user display rules, what is next"
metadata:
  node_type: memory
  type: project
  originSessionId: 243f94f6-4a88-414f-b84e-8e16c388334e
  modified: 2026-11-28T14:31:23.303Z
---

FRONTLINE (전선) is a real-time pixel-territory grand strategy game on a real world map. It starts in 1830 and targets a Steam release. Two codebases:
- Web prototype: frontline.html, the artifact https://claude.ai/artifact/26gm22FQyFzmBv9Yikpeu5 (v44). Testers use it. Korean only.
- Godot 4.7.2 C# port: godot/. This is the main game. 7 languages (ko, en, ja, zh, de, fr, es), about 718 keys each in lang/*.json.
- Design doc: Claude Doc project a0b7264c-56f0-477e-8891-2de44e16f650, body node a92a699f-0609.

Done in both as of 2026-11-28 (godot/README.md lists each pass 1–11):
- stability and integration
- goals
- peace and protectorates
- sound (synthesized)
- armor with military base
- two-tab dock
- AI personalities and counter-coalitions
- tank patrol
- spy tooltips
- support sliders and requests in the nation context window
- AI coalition troop aid (not when the helper is itself under attack)
- warship cap of 2 per port
- (web v47, 2026-11-28) request sliders with a "comfortable amount"
- land tax is full only in year 1, then falls to 25% over 2 years; train income is doubled (user: money came too easily)
- building gap 13; no town within 30 px of a military base
- second click needed to declare war; [보기 전용] view-only toggle (V)
- dynamic national power (Nation.Pow / n.power, quantile-mapped so the world average stays fixed)
- personality/style one-line descriptions; the AI builds more rails
- lag fix: pockets() spread over ticks with a budget

Rules the user set:
- Values that have a maximum are shown as "x / max". Money and territory never get "/ ∞".
- Government change stays on the [개혁] button.
- Animations must be smooth.
- Keep manual control of warships and tanks even though they patrol on their own.
- Unit caps follow the same pattern: armor 2 per base, warships 2 per port.

Testing:
- Godot: run with `--ticks=N` and always pass `--shot=path`, or the window never exits. `--ctx --ally` opens the nation window with an ally.
- Web: serve.ps1 on port 8766, then load localhost:8766/frontline.html. Wait about 4 s before openPick().
- In a headless tick loop, roads never finish: e.rb advances only in render. Set e.rb=1 by hand.
- When the browser pane is hidden, rAF runs at about 1 fps, so time functions directly.
- Wrapping window[fn] to time functions works for top-level function declarations.
- PowerShell 5.1 scripts that contain Korean need a UTF-8 BOM.

Next (backlog):
- armored train
- era progression
- research
- deeper government systems
- coups
- budget
- provinces
- scenarios
- play-style tags
- ironman
- exile
- autosave
- multiplayer
- diplomacy extras (land swap, sanctions, casus belli)

Decisions made 2026-11-28:
- New features go into Godot only. The web stays a frozen demo (v48) and gets only bug fixes.
- Order of work:
  1. research and eras: a pictorial tree that expands on hover or click; the focus tree gets the same style
  2. terrain buildings: mine, farm, university, station
  3. regions and uprisings: they apply to the player too; admin buildings absorb the governor idea
  4. tutorial
- The dock already has four tabs: build, army, navy, air.
- Write code with multiplayer in mind (deterministic simulation, player actions as commands). Multiplayer itself is far later.
- Deferred: government in exile and chronicle, ironman, scenarios.
- Budget policy is absorbed into other systems.
- Drag-arrow attack is removed.
- One tester plays on a tablet; mobile is deferred.

Godot also has, as of 2026-11-28:
- research and eras (WorldTech) and the pictorial TreeView
- political-only focuses (reform, diplomacy line, ideology, society)
- 2,904 real regions (WorldRegion; RegionBuilder from Natural Earth admin-1)
- resources iron and fuel, munitions factories and equipment ratio (WorldSupply)
- mine, farm, university and station buildings
- a peace-offer window with a map that pauses the game (HudOffer)
- a region picker for returning land (HudReturn)
- a banner above the dock (HudBanner)
- profiling with `--prof`

On 2026-11-28 the user said to run the next batch all at once. The order is in the design doc under "다음 작업 순서":
1. AI diplomacy needs reasons (no automatic renewal requests)
2. subtler UI animations
3. regional uprisings
4. units (the first air research is the airfield; also armored train, submarine, transport fleet)
5. tutorial and short building descriptions, aimed at light users
6. diplomacy extras: puppet-state installation, protectorate without war, land swap, sanctions, casus belli
7. small fixes
8. a new test build after each big batch, shared on an itch.io private page

Done on 2026-11-28 (README passes 25–26):
- Colonies: land reached only by sea that lies more than 30 cells from the capital. Settlers and colonial offices exist.
- Rendering LOD.
- Reserve slots: 24 hidden nations, `MapData.ReserveN`. A rebelling colony that started on empty land becomes a new republic through `World.BirthNation`.
- 8-step tutorial: it blocks other buildings before the factory and has a front-width step.

Pass 27, done 2026-11-28:
- Food: farms produce it and troops eat it.
- Buildings cost +7% for each one already owned.
- Faster equipment wear; equipment cost shown in the dock.
- Locked [전차] button before the tank research.
- Encirclement fixes: lake shores don't count as coast; pockets with buildings hold out; alerts name the region.
- Warning at unrest 90.
- Military alliance: both sides join automatically, the player included.
- AI island landings and AI colonial offices.
Research already costs money: TechMoney is 40% of the tech cost.
Passes 28–29, 2026-11-28:
- Bug fixed: reserve nations were inserted before the real nations and shifted every nation's ID by 24.
- Test build #3 is build/frontline-test-1128-3.zip. Exports need an absolute output path.
- UI readability: a [자세히 보기] toggle for the detail rows.
- Stability spiral fixed: one home riot per nation every 20 days.
- ScanBorders now counts in flat arrays.
- Formable nations: 17 of them (WorldForm), including Unified Korea.
- Dominions and land swaps (WorldSwap); AI-to-AI alliances.
- Airborne troops and missiles (WorldStrike).
Pass 30, 2026-11-28 (WorldCrisis):
- Auto-pause, with settings in the menu.
- Revolution and coup, with suppression.
- Succession, federal secession, war weariness, imperial overextension.
- General mobilization.
Test build #4 (build/frontline-test-1128-4.zip) predates pass 30.
Pass 31: playtest harness `--play=cmdfile` (MainPlay.cs) and readability fixes, listed in README.
User feedback on 2026-11-28:
- The UI feels like an "Excel game", with too much to read.
- Diplomacy should pause the game.
- The left panel is too full.
- They asked about a promo video; hold it until the UI is polished.
Playtest rules:
- Back up settings.cfg and restore it afterwards.
- Set tutorial_done=false to experience the first run.
Passes 41–43 (README): anti-snowball (SizeEff, ExpandMul, FarMul, one counter-coalition per oversized nation), supply lines and occupation cost (WorldLogistics), map view modes (MapModeLayer, M key), a threat % row, and the HQ building (BType.HQ = 15, tech a_staff: +15% attack and defense within 25 cells, faster pocket collapse). BType is now 0–15.
Pass 44 and FEATURE FREEZE (2026-11-28): only value tuning, UI, bug fixes and "make it visible" work from now on; the one exception is per-nation differences (equipment flavor). Remaining order is in the design doc "남은 작업". The design doc was rewritten as current rules (history lives in godot/README.md). The user is the only tester; the weekly usage limit matters (resets Friday), so keep work lean.
Renamed 2026-11-28: the game is now "Kessel: Fronts of the World" (Korean 포위망). The user data folder moved to %APPDATA%\Kessel (project.godot custom_user_dir_name), so playtest settings backups use %APPDATA%\Kessel\settings.cfg. The code namespace and folder are still Frontline.
Superseded: government in exile, the chronicle, new eras, ironman.
Undecided items are listed in the design doc under "아직 정하지 않은 것".

Later work: formable nations (using the reserve slots), dominions, AI colonial offices.
Earlier request on 2026-11-28: a colonial system. Unrest is shown as "n / 100" and an uprising fires at 100. Per-nation equipment was un-deferred by the user and comes after the units.
Deferred: later eras, the 1830 historical scenario.
The first Godot test build was made on 2026-11-28: build/frontline-test-1128.zip (74MB), together with build/win/테스터_안내.txt. The export steps are in godot/README.md; Windows export templates are installed.
Build modes: BType values are 0–11; tool modes are 20–23. The working directory is the frontline root, so run `dotnet build C:\Users\USER\Desktop\frontline\godot`.

Known issues fixed in Godot on 2026-11-28: rail loss on load, armor.Hold not saved, slot names stuck in the save-time language. Autosave goes to slot 0. Web saves may still lose rails.

Related: [[korean-replies]], [[no-emoji]].

**Why:** this lets work continue across sessions without re-deriving the state.
**How to apply:** check the design doc's "다음에 만들 것" list before proposing work. Implement in Godot first, then the same rules on the web, then republish the artifact.
