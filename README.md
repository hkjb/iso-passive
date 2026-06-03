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
| `src/iso/` | Pure tile ↔ screen math (`coords.ts`, `depth.ts`) |
| `src/simulation/` | Resources, morale (hidden), reputation |
| `src/entities/` | NPC, Building, Tower data |
| `src/systems/` | Phaser rendering & game loops |
| `src/scenes/` | GameScene (world), UIScene (HUD) |
| `src/utils/` | Noise proc-gen, names, canvas portraits |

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
