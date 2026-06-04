# Agent Script: Tethara lore in Passive

**Ground truth:** `tethara_agent_spec.pdf` (v1.0) — World Bible v6 + story canon.

**Engineering name:** Passive (`src/`). **Player-facing era:** Hoor-Ah (see `src/world/tethara.ts`).

---

## Rules when touching lore

1. **Do not close OPEN items** (Underlier intent, automaton, Soleic outbuildings, Dar-A-Ten, conjunction effects table). Flavor only.
2. **Mnemonic = physics in fiction**, not “magic” in UI copy — bone, water, inscription, routes.
3. **No faction is fully correct** — use tradition-appropriate labels; avoid one true cosmology.
4. **Star-burns** — never systematize; omit or vary ad hoc.
5. **Passage-tooth ground rule** — if adding chit/delivery mechanics later: tooth on ground = irrevocable.
6. **Material hierarchy** — hint in inspect lines; don’t lecture the player (§13.7).
7. **Fiction precedes canon** — if the game establishes something good, update the spec, not the story.

---

## Passive ↔ spec mapping

| Spec | Passive system |
|------|----------------|
| Cut / anrath | `road` terrain — invasion highways |
| Maru (old way) | `maru` terrain — `scatterAncientPathRemnants` |
| Ghost rivers | `river` — scout rep when flag/explore touches river |
| Ost-cairn / shrine / mnemon | POI kinds `cairn`, `shrine`, `relic` |
| Kurgali marches | Raid names via `randomMarchName()` |
| Cut-watchers | Tower guards (inspect copy) |
| Mnemonic cycle | Graveyard + memorial strings |

---

## Key files

- `src/world/tethara.ts` — march names, ghost-river helper
- `src/world/poi.ts` — POI labels + discovery rewards
- `src/ui/tileInspect.ts` — terrain inspect copy
- `src/campaign/levels.ts` — level names (root-flavored)
- `src/world/terrain.ts` — `maru` vs `road` movement costs
- `tools/agent-scripts/passive.md` — engineering conventions
