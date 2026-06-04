# Passive — Isometric Town Sim

Passive tower-defense / idle town sim in the browser. Place towers and flags; NPCs respond autonomously. Phaser 3.90 + Vite + TypeScript.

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
| `core/iso/` | Tile ↔ screen math (shared) |
| `core/map/` | Procedural generation (shared) |
| `core/entity/` | Entity/stat/state machine (shared) |
| `core/controller/` | Normalized input interface (shared) |
| `core/ai/` | Behavior tree / utility AI (shared) |
| `core/ui/` | HUD primitives (shared) |
| `core/simulation/` | Resources, morale, reputation (shared) |
| `src/` | Passive game (existing, unchanged) |
| `games/tactics/` | Turn-based iso combat (future) |
| `games/fighter/` | 2D physics fighter (future) |
| `games/majesty/` | Top-down RTS (future) |
| `tools/agent-scripts/` | Agent instruction docs |

## Core loop (scaffolded)

1. **Iso map** — diamond tiles, camera pan/zoom, click → tile via `screenToIso`
2. **Proc-gen** — FBM terrain, castle on best grass tile, 1–2 nearby buildings
3. **NPC + flags** — named/classed NPC with cached portrait; explore/hunt flags; walks to target
4. **Raids** — periodic raids; towers fire by range/cooldown; reputation/morale updated

## Controls

- **Drag** — pan camera
- **Scroll** — zoom
- **Explore / Hunt / Tower** — arm placement, then click a tile
- First raid ~20s; then every ~45s
