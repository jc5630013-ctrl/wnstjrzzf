---
name: frontline-status
description: "FRONTLINE (전선) project state as of 2026-11-28 — web v44 and Godot parity, user display rules, what is next"
metadata:
  node_type: memory
  type: project
  originSessionId: 243f94f6-4a88-414f-b84e-8e16c388334e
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

Deferred: per-nation equipment, later eras, the 1830 historical scenario.
The first Godot test build was made on 2026-11-28: build/frontline-test-1128.zip (74MB), together with build/win/테스터_안내.txt. The export steps are in godot/README.md; Windows export templates are installed.
Build modes: BType values are 0–11; tool modes are 20–23. The working directory is the frontline root, so run `dotnet build C:\Users\USER\Desktop\frontline\godot`.

Known issues fixed in Godot on 2026-11-28: rail loss on load, armor.Hold not saved, slot names stuck in the save-time language. Autosave goes to slot 0. Web saves may still lose rails.

Related: [[korean-replies]], [[no-emoji]].

**Why:** this lets work continue across sessions without re-deriving the state.
**How to apply:** check the design doc's "다음에 만들 것" list before proposing work. Implement in Godot first, then the same rules on the web, then republish the artifact.
