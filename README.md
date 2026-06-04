# Passive — Isometric Town Sim

Passive tower-defense / idle town sim in the browser, set in **Hoor-Ah** (Tethara canon — see `tools/agent-scripts/tethara.md`). Place towers and flags; NPCs respond autonomously. Phaser 3.90 + Vite + TypeScript.

## Development

```bash
npm install
npm run dev
```

## Deploy (GitHub Pages)

```bash
npm run build
# Publish dist/ to gh-pages branch or GitHub Actions pages artifact
```

`vite.config.ts` uses `base: './'` for relative asset paths on GitHub Pages.

## Architecture

| Path | Role |
|------|------|
| `src/iso/` | Tile ↔ screen math (no Phaser) |
| `src/simulation/` | Pure state: resources, morale, reputation, growth, prestige |
| `src/entities/` | NPC, Building, Tower, Enemy |
| `src/systems/` | Map, proc-gen, NPCs, raids, towers, settlement, tax collector |
| `src/scenes/` | `GameScene` (world), `UIScene` (HUD) |
| `src/events/` | Typed cross-scene event names and payloads |
| `src/ui/` | Layout tokens, HUD helpers, overlays |
| `src/playtest/` | Headless economy/progression sim tests |
| `src/campaign/` | Level roster, seeds, and browser progress |
| `tools/agent-scripts/` | Agent instructions for this repo |

## Core loop

1. **Iso map** — diamond tiles, camera pan/zoom, elevation-aware click → tile
2. **Proc-gen** — FBM terrain, invasion-connected land, castle + starter farm
3. **NPC + flags** — heroes with portraits; explore/hunt flags; autonomous AI
4. **Raids** — skirmishes and major raids from map fronts; towers and heroes defend
5. **Campaign** — ten fixed-seed levels on the start screen; clear each by surviving a major raid (progress in `localStorage`)

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck + production bundle |
| `npm test` | Vitest unit + playtest suite |
| `npm run playtest` | Focused HUD + economy + tax tests |

## Controls

- **Drag** — pan camera (map, right/middle button, or Space + drag)
- **Scroll** — zoom (DOM wheel over map; see `src/utils/domInput.ts`)
- **WASD / arrows** — pan
- **Explore / Hunt / Tower / Guild** — arm placement, then click a tile
- **Esc** — cancel placement
- **F9** or `?debug=1` — HUD layout debug overlay
