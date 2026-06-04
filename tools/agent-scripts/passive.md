# Agent Script: Passive — Isometric Town Sim

**Repo:** single-game (`src/` only)  
**Engine:** Phaser 3.90 + Vite + TypeScript  
**Deploy:** GitHub Pages (`base: './'`)

---

## Lore (Tethara / Hoor-Ah)

When changing player-facing terrain, raid, POI, or campaign copy, read **`tools/agent-scripts/tethara.md`** and `src/world/tethara.ts`. Do not resolve OPEN canon gaps in code.

---

## Rules

- Game logic uses **tile coordinates**; screen coords only at render boundaries via `src/iso/coords.ts` and `MapSystem.screenToTile()`.
- Cross-scene events: emit/listen on **GameScene's emitter** using `GAME_EVENTS` and payload types from `src/events/gameEvents.ts` — never `scene.game.events`.
- Prefer extending existing systems over new parallel implementations.

---

## Layout

```
src/
  iso/           coords.ts, depth.ts
  simulation/    resources, morale, reputation, growth, prestige, tax, guild
  entities/      NPC, Building, Tower, Enemy
  systems/       map, procgen, npcs, npcAi, raids, towers, settlement, autopilot, taxCollector*
  scenes/        GameScene.ts, UIScene.ts  (large — split along event/HUD seams when touching)
  events/        gameEvents.ts
  ui/            layout.ts, overlays, HUD formatters
  playtest/      headless sim tests (no Phaser render)
```

---

## Key loops

- **Economy:** tax collector visits farms/houses/markets; population from farms; markets at higher pop.
- **Growth:** `settlement.ts` + `simulation/growth.ts` auto-place buildings near castle.
- **Heroes:** guild halls recruit; fieldable slots = reputation prestige + hall capacity.
- **Raids:** edge fronts, skirmish cadence then majors; reputation/morale from outcomes.
- **Autopilot:** `systems/autopilot.ts` spends gold (towers-first policy).

---

## Tests

```bash
npm test          # full suite
npm run playtest  # layout + economy + tax subset
```

Automated tests do not render Phaser; confirm visual changes in browser (`docs/PLAYTEST.md`).
