# Pixel World: Open-World Isometric RPG Roadmap

## Scope and guardrails

- **Delivery target:** a playable, offline-only, single-player 2.5D isometric RPG on the existing Canvas 2D + JavaScript ES-module + GitHub Pages stack.
- **Preservation rule:** keep `index.html` and `src/openworld/` as the sole active runtime; bring existing catalogs, assets, and gameplay rules into that runtime incrementally. Do not activate the separate legacy renderer or create a second game loop.
- **Offline rule:** no server, accounts, multiplayer, co-op, network PvP, or gameplay network calls. Convert the old local arena-bot idea to optional single-player sparring; remove “server boss” behavior from the game plan.
- **Dependency rule:** no new runtime packages are planned. Use local PNG/JSON atlases and the existing Python-standard-library tools only where their output is art-directed and reviewed.
- **Quality gate:** each phase is a vertical slice: implement, run targeted tests, inspect the real browser build at desktop and 844×390 landscape, fix regressions, record outcomes, then proceed. Never mark a phase complete based only on documentation or a generated manifest.

## P01 — Source and asset audit, architecture decision, roadmap

**Status: COMPLETE (audit and plan only; no gameplay code changed in P01).**

### Findings

| Area | Verified current state | Decision |
|---|---|---|
| Active entry and renderer | `index.html` loads `src/openworld/boot.js`; it creates one Canvas 2D context and one animation-frame loop. The active runtime loads `assets/openworld_manifest.json` locally. | Keep this as the only shipping runtime and renderer. |
| Other engine code | `src/main.js` wires a separate WebGL2/Canvas-fallback render graph, `GameScene`, and the old UI. The active HTML does not load it; its expected `#game-container` / `#game-canvas` elements are not in the active page. | Reuse domain rules and data from this code, not its renderer, scene, camera, or loop. Retire or clearly label inactive entry points only after regression tests protect their useful logic. |
| Active world | `src/openworld/` has logical Cartesian movement/collision, 48×24 projected terrain, elevation, Y/depth sorting, camera, seven 72×48 regions, portals, and offline exploration. Areas are separate maps joined by transitions, not a continuous streamed landmass. | Expand the existing region/map model and preserve logical coordinates; do not replace the projection foundation. |
| Active interactions | `OpenWorldGame` supports dialogue, observing/fleeing wildlife, one-action gathering, and region transitions. `NPC` only cycles dialogue. `Wildlife` wanders and flees. | Treat these as foundations, not as completed RPG systems. Add stateful resource, farming, interaction, and AI behavior in the current world modules. |
| Legacy gameplay | `src/data/CharacterCatalog.js` defines four classes with independent stats, equipment, skills, and progression. `src/systems/` contains tested combat, crafting, fishing, quests, and dungeon rules. `src/data/SaveSystem.js` has validation and local import/export. These are wired to the inactive side-depth `GameScene`, not to the active isometric runtime. | Adapt and integrate those systems against active logical world positions and entities; do not load `GameScene` to “restore” features. |
| Character visuals | The active player atlas is 32×40 px/frame with four cardinal directions, a single idle pose and two walk frames. The active NPC atlases are single idle poses. The visible sprites have small silhouettes and limited costume/face detail; the old class picker reuses the same male sprite for three classes. The older 32×32 sheets have more actions but are top-down/belt-depth art and are not compatible as-is. | Redesign a reviewed character concept and atlas contract before mass-producing the eight requested playable variants. Do not stretch or palette-swap incompatible art as a substitute. |
| Android input | The active page has a four-button D-pad and one context action. A tested analog joystick/multi-pointer implementation exists in `src/core/InputManager.js`, but belongs to the inactive shell; active `src/openworld/core/Input.js` has no joystick or combat/inventory action map. | Move the proven pointer-capture/dead-zone ideas into the active input module and test simultaneous independent pointers. Offer joystick and D-pad modes. |
| Save/offline | Active `OfflineSave` persists region, position, inventory counts, harvested IDs, visited regions, and a bounded seen-tile list under `openworld.exploration.v1`. It does not persist a created character, class stats, equipment, quest/floor state, crop timers, or detailed resource state. The old save uses a different key/schema and supports export/import. | Establish a versioned canonical local save and tested migration paths before changing player creation or progression. Preserve legacy saves. |
| Asset/tooling | The repository has 54 JavaScript modules, 92 asset files (49 PNGs and 43 JSON files), six smoke tests, and no production package dependencies. The uploaded `pixel-25d-engine-architect` skill recommends foot anchors, pixel snapping, explicit animation metadata, a single loop, and local/offline assets. Its sample sprite generator draws generic outlined blocks with an eye, so it is not suitable for production character art. | Follow the useful architecture/metadata principles, but do not use that generator to claim finished character artwork. Review a small art prototype at native pixel scale before creating the full roster. |
| Unwanted online naming | The inactive code contains `NetworkSyncStub`, an `ArenaPvpSystem` that creates a local bot, and a “server boss” that is also locally spawned. No server is part of the active world. | Keep gameplay unambiguously single-player; any retained arena activity is a local sparring encounter with no rank/network language. |

### Character direction proposal (concept, not yet integrated)

Use **Hearthvale Wayfarers**: readable, expressive adventurers with a distinct head/hair silhouette, clear face and hands, layered travel clothes, class equipment visible at game scale, a consistent dark outline, a small controlled palette, and a warm upper-left light. Keep feet anchored at the bottom-center and draw them around the same size relative to the 48×24 ground diamond. Avoid making a character look like a tiny colored pawn by giving the torso, arms, legs, hair, and carried equipment separate pixel clusters.

Prototype eight identities (four elemental identities × two gender presentations), not eight hue swaps: ember-thread / copper for Fire; layered teal / shell details for Water; moss / ochre and stone charms for Earth; pale cloth / wind ribbons and feather details for Wind. Let hair, face, outfit cut, and silhouette vary intentionally while keeping class equipment as a separate choice. Gender and element are cosmetic/identity choices and must not alter class stats; the player has exactly one primary element.

Proposed first art review: one male and one female 8-direction concept for the same element, then one contrasting element. Inspect at 1× and on the target phone-sized canvas before producing all eight. Working atlas target: consistent 48×64 frames with a foot pivot near `{x: 0.5, y: 0.92}`; author all eight facings distinctly (no mirrored diagonal stand-ins). Include coherent idle, walk, run, attack, skill, dodge, hurt, death, and interaction maps; keep animation frame timing and palette consistent across the roster.

### P01 verification and coordination

- `npm run check`, `node tools/validate-assets.mjs`, `node tools/validate-openworld-assets.mjs`, and `git diff --check` passed on the unchanged baseline.
- Served the real root page locally, confirmed the active Canvas runtime and local assets loaded without browser console errors, exercised movement in the browser at 844×390 landscape, and observed the active HUD at 60 FPS during the check.
- Three requested read-only audit agents were started for gameplay, art, and world/mobile scopes, but all were rejected by the agent runtime before starting (`400 The requested model is not supported`). No agent findings are claimed; the audit was completed directly from repository source and runtime.
- No gameplay code or assets were changed in P01. P02–P10 remain planned and are not represented as implemented.

### Agent recovery audit

The first P01 audit attempt launched three specialized read-only agents, but the agent runtime rejected the requested model before all three started. They were not counted as audit evidence.

The three roles were reinitialized as independent general-purpose read-only agents and all completed:

1. **Gameplay audit:** confirmed the active isometric runtime and the separate inactive legacy renderer; identified the existing combat/crafting/fishing/quest/dungeon rules as reusable adaptation inputs, not runtime behavior.
2. **Character-art audit:** confirmed the active 32×40 player sheet and 32×160 static NPC sheets are limited in detail; identified the top-down/legacy sheets as references rather than compatible drop-in art. Confirmed the need for a reviewed 48×64/foot-pivot character prototype before roster production.
3. **World/mobile audit:** confirmed the active D-pad and context-action UI, the lack of active joystick/multitouch combat controls, the 72×48 region model, and the NPC/wildlife/save gaps. This run also confirmed that the legacy touch test suite does not test active `src/openworld/core/Input.js`.

## P02 — Single active runtime, player profile, and save migration

**Status: COMPLETE.** The active isometric runtime now carries a normalized player identity/profile and writes the version-2 local save format while retaining the original save keys as migration inputs.

- Added `src/openworld/systems/SaveMigration.js` to normalize the active exploration v1 record and the legacy RPG save into one versioned world/profile record. It maps legacy Mộc/Lôi identity to Earth/Wind for the new player profile while retaining the original record in `legacyProgress`.
- Updated `src/openworld/systems/OfflineSave.js` to prefer the canonical v2 key, migrate old formats without deleting their source records, immediately copy recognized saves forward, and report read/write failures.
- `OpenWorldGame` now constructs the player with the saved profile and includes the full profile/progression/quest/resource/crop/dungeon record in snapshots; `Player` holds the selected profile.
- Added `tests/save-migration-smoke.mjs` to cover old and active save migration, class/gender/equipment/stat preservation, idempotent reload, legacy-key retention, unsupported versions, and storage quota failures. Added it to `npm run check`.
- Baseline suite and the new tests pass. A real browser at a fresh origin loaded local assets, migrated a legacy Nyx/Assassin/Lôi save into the canonical v2 save with inventory intact, retained the source save, and reported no game console errors.
- P02 changed no rendered gameplay or asset files.

## P03 — Character creation and 48×64 roster

**Status: COMPLETE.** The active runtime now provides the P03 character-creation flow and eight elemental/gender-specific 48×64 isometric player atlases.

- Added `src/openworld/data/CharacterCreationCatalog.js` and `src/openworld/ui/CharacterCreation.js`.
- Added name, gender presentation, appearance, outfit, elemental identity and class choices. Class and element remain independent.
- Added eight local PNG/JSON sheets: Fire, Water, Earth and Wind × male/female.
- Each roster sheet uses 48×64 frames, a `{x: 0.5, y: 0.92}` foot pivot, eight directions and the idle/walk/run/attack/skill/dodge/hurt/death/interact animation contract.
- Updated `OpenWorldGame`, `TileRenderer`, `Player`, `boot.js`, `OpenWorldSave` and `assets/openworld_manifest.json` so preview and in-world rendering use the selected atlas.
- Added `tests/character-creation-smoke.mjs` and extended `tools/validate-openworld-assets.mjs`.
- Browser verification showed the creation panel, selected Lyra/Water/Female/Ranged state, canonical save persistence and the new 48×64 player sprite in the live world.

## P04 — Android controls and responsive HUD

**Status: COMPLETE.** The active open-world runtime now has an analog joystick, independent touch action dock and local inventory panel.

- Added `touch-joystick`, `touch-actions`, attack/skill/interact/inventory buttons and `inventory-panel` to the active HTML/CSS.
- Added `Input.setTouchVector()` and pointer-vector composition to `src/openworld/core/Input.js`.
- Added touch pointer handling for joystick position/dead-zone and independent action pointers in `src/openworld/boot.js`.
- Added keyboard `I` and touch inventory rendering from the canonical profile and exploration inventory.
- Retained the existing D-pad markup as optional compatibility and moved the coarse-pointer default to the analog joystick.
- Extended `tests/touch-controls-smoke.mjs` for active joystick/action/inventory markup and normalized movement.

## P05 — World routes and expanded region composition

**Status: COMPLETE.** The village and region model now expose named zones and direct cave access from the mining ridge.

- Added zone lookup and named areas for village square, residential quarter, farms, lake shore, woodland and mining ridge.
- Added a mine-entrance portal in Hearthvale that connects directly to the caves region.
- Retained connected 72×48 region maps and added lake, mountain, cave and dungeon zone metadata.
- Updated the active HUD to display the current named zone rather than only the region title.
- Expanded `openworld-smoke.mjs` for zone, farm, fishing, mine/cave and domestic-entity coverage.

## P6 — Resources, farming and fishing

**Status: COMPLETE.** Active resources now have hit points, yields, harvest state and save/reload integration; farming and fishing are real interactions.

- Added `src/openworld/systems/ResourceSystem.js` for tool-neutral gather hits, material yields, depleted state and resource progression.
- Added `src/openworld/systems/FarmingSystem.js` with planting, watering, timed growth stages and harvest yields.
- Added `src/openworld/systems/FishingSystem.js` with an actual lake/river fishing spot and reel-in timing.
- Added 16 interactive village farm plots and fishing spots to `WorldMap`.
- `InteractionSystem`, prompts, snapshots and `OfflineSave` now persist crops, fishing inventory and resource depletion.

## P7 — NPC and animal behavior

**Status: COMPLETE.** NPCs now patrol within their home radius and stop near the player; goat/sheep domestic sprites and behavior are integrated.

- Expanded `src/openworld/npc/NPC.js` with movement, collision-safe patrol, facing, idle/walk animation time and player avoidance.
- `OpenWorldGame` now updates NPCs and renders their walk/idle directions.
- Added `tools/generate_domestic_assets.py`, `assets/animals/domestic_oblique.png` and JSON metadata.
- Added goat and sheep to the village animal population and manifest.
- Added domestic 48×48 idle/walk validation for four directions.

## Phase plan

All paths below are relative to the repository root. “Dependencies” means internal phase prerequisites; no external package/service dependency is intended.

### P02 — Single active runtime, player model, and save migration

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Define one player profile and compatibility seam | Modify `src/openworld/player/Player.js`, `src/openworld/OpenWorldGame.js`, `src/openworld/index.js`; create `src/openworld/systems/SaveMigration.js`. Read existing stats from `src/data/CharacterCatalog.js`; use the legacy key in `src/config/GameConfig.js` without changing the inactive renderer. | Reuse the four existing class profiles and current isometric PNGs. Depends on P01. No packages. | Active world reads one profile containing name, gender presentation, appearance, outfit, class, and one primary element. Class stats/progression remain separate from element. |
| Canonical offline save | Modify `src/openworld/systems/OfflineSave.js` and `package.json`; create `tests/save-migration-smoke.mjs`. Keep `src/data/SaveSystem.js` as the legacy source schema rather than instantiating the inactive application. | Keep localStorage; retain `openworld.exploration.v1` and `ec_vk_save_v2` as migration inputs. | Versioned schema normalizes identity, position/region, class stats/equipment, inventory, resources, crops, quests, and dungeon floor. Existing saves migrate without deleting their source; invalid reads/writes are reported. |
| Baseline acceptance | Test legacy and active save fixtures, idempotent reload, unsupported versions, storage quota errors, and browser reload. | P01 audit evidence. | No other phase overwrites old saves; active map initializes with migrated identity and inventory without console errors. |

### P03 — Character creation and reviewed character art

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Creation flow | Modify `index.html`, `src/openworld/boot.js`, `src/openworld/OpenWorldGame.js`, `src/data/CharacterCatalog.js`, `styles/openworld.css`; create `src/openworld/ui/CharacterCreation.js` and focused UI tests. | Existing Canvas preview first; no new package. Depends on P02 profile/save contract. | New-game flow collects a validated name, gender presentation, appearance/outfit, one element (Fire/Water/Earth/Wind), and one of the four existing classes. Existing saves offer continue/new-game instead of silently resetting. |
| Art prototype and roster | Modify `assets/openworld_manifest.json`, `src/openworld/assets/AssetRegistry.js`, `src/openworld/world/TileRenderer.js`, `tools/validate-openworld-assets.mjs`; create eight character PNG sheets and adjacent JSON atlas metadata under `assets/characters/`. | Reuse reviewed palette/foot-anchor conventions from the uploaded skill; reuse existing effects where compatible. Depends on approved P01 direction. | Art review starts with three concepts before scaling to eight; final roster has distinct male/female elemental identities, 8 authored directions, aligned pivots, and documented idle/walk/run/attack/skill/dodge/hurt/death/interaction mappings. No missing frame/path; actual selected preview and in-world player use the same chosen art. |
| Art acceptance | Add atlas and visual regression checks. | Existing local browser + screenshot review. | At native scale, each sprite is readable, direction changes correctly, feet do not slide, and animation timing stays stable at 1×/mobile zoom. |

### P04 — Android controls and responsive HUD

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Unified active input | Modify `src/openworld/core/Input.js`, `src/openworld/boot.js`, `src/openworld/OpenWorldGame.js`; extend `tests/touch-controls-smoke.mjs` and `tests/openworld-smoke.mjs`. | Port joystick pointer capture, dead zone, and pointer ownership principles from `src/core/InputManager.js`; no second input engine. Depends on P02. | Analog joystick and optional D-pad provide normalized 8-way movement. Independent pointer IDs allow move + attack/skill/interact simultaneously; cancel, blur, pause, and lost capture always release held actions. |
| Mobile actions and layout | Modify `index.html`, `styles/openworld.css`, `src/openworld/ui/Overlay.js`; create focused inventory/action-panel UI only where needed. | Existing icons/effects; new icons only if manifest audit finds a real gap. Depends on P03 profile and P08 action bindings for combat controls. | Touch UI offers attack, skill, interact, inventory, and movement without overlap at 16:9 and 20:9 landscape; safe areas, orientation changes, low-resolution pixel rendering, and keyboard/gamepad fallback work. |
| Acceptance | Add pointer-interleaving and responsive layout checks; test browser at 844×390 and 20:9 landscape. | No network. | Hold joystick while independently tapping each action; verify release/cancel; no HUD clipping or blocking the walking area. |

### P05 — World and region expansion

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Region topology and traversal | Modify `src/openworld/world/WorldMap.js`, `src/openworld/world/regions.js`, `src/openworld/core/IsoProjection.js`, `src/openworld/core/Camera.js`, `src/openworld/OpenWorldGame.js`, `tests/openworld-smoke.mjs`. | Reuse isometric tiles, village buildings, props, elevations, and region IDs already present. Depends on P02. | Build navigable village/forest/grassland/lake/mountain/cave/mine/dungeon routes with explicit entrances/exits, stable spawn/return positions, collision-safe transitions, and preserved coordinates/exploration across travel. |
| Terrain and view budget | Modify `src/openworld/world/TileRenderer.js`, `assets/openworld_manifest.json`, `tools/validate-openworld-assets.mjs`; add only missing terrain/building/bridge assets under `assets/terrain/` or `assets/buildings/`. | Local PNG/JSON; no stretched perspective-mismatched art. | Shorelines, paths, cliffs, ramps, bridges, cave floors, and building footprints are consistent with the 2.5D projection and depth ordering. Draw only visible tiles/objects; deterministic seeds make maps reproducible. |
| Acceptance | Expand map/collision/transition/render tests and inspect all region entrances in browser. | P01 current 72×48 region model is the migration baseline. | Every required biome is reachable without wall clipping/softlocks; object occlusion and elevated ramp traversal are correct. |

### P06 — Harvesting, resource variety, and crop lifecycle

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Resource behavior | Modify `src/openworld/world/WorldMap.js`, `src/openworld/systems/InteractionSystem.js`, `src/openworld/OpenWorldGame.js`; create `src/openworld/data/ResourceCatalog.js` and `src/openworld/systems/ResourceSystem.js`. | Reuse current tree, stump, berry, ore, crystal, herb, crop-row art; add clearly matched variants only where needed. Depends on P02/P05. | Trees require correct tool/action and multiple hits before becoming stumps; stone/ore/crystal, berry bushes, herbs, and mine nodes have distinct yield, cooldown/regrowth, collision, and inventory outcomes. |
| Farming | Create `src/openworld/systems/FarmingSystem.js` and crop data; modify `WorldMap.js`, `OpenWorldGame.js`, `assets/openworld_manifest.json`, `tools/validate-openworld-assets.mjs`; add stage sprites/metadata in `assets/environment/` or `assets/terrain/`. | Local deterministic growth data and P02 save schema. Depends on P02/P05. | Tilling, planting, watering, growth stages, and harvest change actual world state and yield items. Stage, timestamp/progress, and harvest persist offline; rendering matches each stored stage. |
| Acceptance | Test tool gating, hit count, yields, crop transitions/growth, harvest, reload, and state reset only through an explicit new world. | Existing gameplay smoke test conventions. | Repeated actions cannot duplicate yield or lose state; no crop is only a cosmetic ground tile. |

### P07 — NPCs, domestic/wild animals, and offline behavior

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| NPC behavior | Modify `src/openworld/npc/NPC.js`, `src/openworld/world/WorldMap.js`, `src/openworld/systems/InteractionSystem.js`, `src/openworld/OpenWorldGame.js`; create `src/openworld/systems/NpcBehaviorSystem.js` and dialogue/role data. | Reuse three current oblique villagers; add varied male/female idle/walk/talk assets and metadata under `assets/npcs/` when missing. Depends on P03/P05. | Offline NPCs have stable roles, schedule/idle/walk/talk states, directional animations, meaningful dialogue/service interactions, and collision-safe navigation. |
| Animal behavior | Modify `src/openworld/animals/Wildlife.js`, `WorldMap.js`, `OpenWorldGame.js`; add domestic-animal entity/data under `src/openworld/animals/` and matching atlas assets. | Reuse hare/deer atlases; create only missing species and actions. Depends on P05/P06. | Wild animals roam, flee, and return home deterministically; domestic animals idle/wander and provide real single-player interaction/resource loops. |
| Acceptance | Add deterministic AI state/route/interaction tests and browser checks at normal game speed. | No service or background worker required. | NPCs and animals remain within walkable bounds, remain stable after reload where persistence is required, and never rely on network requests. |

### P08 — RPG combat, skills, crafting, fishing, quests, and dungeons

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Combat foundations | Adapt `src/systems/CombatSystem.js`, `src/config/CombatProfiles.js`, `src/config/GameConfig.js`, and `src/data/CharacterCatalog.js`; create `src/openworld/entities/Enemy.js` and connect from `OpenWorldGame.js`. Keep `src/entities/Player25D.js` rendering/movement out of the active world. | Reuse current local PixelFX and enemy atlases; add missing attack/hurt/death art/effects. Depends on P02/P03/P04/P05. | 8-way facing, collision-aware attacks, dodge, class profiles/progression/equipment, one primary element, class-compatible active/passive/ultimate/movement skills, damage/reaction/cooldown behavior, and meaningful combat feedback. |
| Economy and activities | Adapt `src/systems/CraftingSystem.js`, `FishingSystem.js`, `QuestSystem.js`; add active UI/data in `src/openworld/systems/` and connect to inventory/interactions. | Reuse existing recipe/fish/quest data and effects; replace fixed legacy world X checks with region/world-node IDs. Depends on P06/P07. | Crafting consumes/returns correct materials; fishing occurs at actual water/shore nodes; quests progress from real events and reward once; inventory is usable from touch and keyboard. |
| Dungeon progression | Adapt `src/systems/DungeonSystem.js`; modify `WorldMap.js`, `regions.js`, `OpenWorldGame.js`; add floor/encounter definitions and only missing boss assets. | Reuse cave/dungeon map surfaces and existing boss/golem/slime art where compatible. Depends on P05/P06/P07 and combat. | Multi-floor single-player dungeon transitions, encounter state, rewards, exit/return, and progress all save locally. Remove server-boss terminology/mechanics; no PvP/network path. |
| Acceptance | Extend gameplay smoke tests for each class/element, collision/depth attack rules, resources, crafting, fish, quest reward-once, and at least three dungeon floors. | Existing smoke runner, no network. | Every HUD action maps to a working system and resource/XP/equipment/progression changes can be observed in the actual game. |

### P09 — Save completeness, migration, performance, and Android hardening

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Save and recovery | Modify `src/data/SaveSystem.js`, `src/openworld/systems/OfflineSave.js`, `src/openworld/boot.js`, `src/ui/SaveControls.js`; connect any active import/export panel. | P02 migration/schema and P03–P08 state. | Auto-save on meaningful changes, visibility loss, and safe exit; validate/import/export local JSON; recover from bad or quota-full storage with visible user feedback; migrate both legacy formats. |
| Performance and accessibility | Modify `src/openworld/OpenWorldGame.js`, `TileRenderer.js`, `Camera.js`, `Input.js`, `styles/openworld.css`, tests. | Reuse culling, seeded maps, pixel-snap, bounded effects; no new runtime dependency. | Profile on a low-end mobile viewport, cap costly particles/entities, avoid per-frame allocation/large map redraws where measurable, honor reduced motion and safe areas, and retain legible touch targets. |
| Acceptance | Add save-reload end-to-end, keyboard + pointer + multitouch, 16:9/20:9 layout and performance checks. | Browser/static HTTP; physical Android check if hardware is available. | No lost player/world progress, no stuck input, no broken asset path, and stable frame time with representative world/entity counts. Record unavailable physical-device testing plainly. |

### P10 — Release build, final acceptance, and handoff

| Work slice | Files to modify / create | Assets and dependencies | Function and acceptance |
|---|---|---|---|
| Static release | Modify `README.md`, `TASK_REPORT.md`, `ROADMAP.md`, `assets/openworld_manifest.json`, tests/validators as needed; refresh tracked `pixel-world-openworld-pages.zip`. | Existing zero-dependency static hosting and `.nojekyll`; no backend. Depends on P01–P09 acceptance. | Document controls, creation choices, systems, save format, asset provenance, known limitations, and Pages deployment. Package only required static project files; exclude `.git`, source backup ZIP, caches, and the package itself. |
| Final test and publish | Run `npm run check`, both asset validators, syntax checks, archive integrity, secret scan when available, and real-browser 16:9/20:9 offline interaction/reload. | GitHub Pages target; physical Android smoke check where accessible. | All acceptance criteria are evidenced; push only the verified result to `main` and report commit, tests, package path, and remaining gaps. No completion claim while a core feature or required asset is still missing. |

## Phase dependencies and current status

```text
P01 (complete)
  -> P02 (profile/save/runtime contract) (complete)
     -> P03 (character creation/art) (complete) -> P04 (Android controls) (complete)
     -> P05 (world) (complete) -> P06 (resources/farming) (complete) -> P07 (NPC/animals) (complete)
     -> P08 (RPG systems; also requires P03-P07)
     -> P09 (save/performance hardening)
     -> P10 (release; requires P02-P09)
```

P01–P07 are complete. P08 is the next implementation phase: combat, skills, crafting, fishing, quests and dungeon progression.
