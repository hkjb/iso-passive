# Agent Script: Tethara Tactics — Turn-Based Iso Combat
**Game:** `games/tactics/`
**World:** Tethara (Hoor-Ah era — after the Chthonic Moon's arrival, before the Flood)
**Engine:** Phaser 3.90 + Vite + TypeScript
**Base repo:** https://github.com/hkjb/iso-passive

---

## What already exists in `core/` — use it, don't reimplement

| Import | Use for |
|--------|---------|
| `@core/controller` — `ControllerInput`, `Controller`, `ActionType` | All unit input, player clicks and AI turns |
| `@core/entity` — `Entity`, `EntityConfig`, `StatBlock`, `Faction`, `makeStatBlock`, `isEnemy` | All unit data and helpers |
| `@core/ai` — `BehaviorTreeController`, `BehaviorNode`, `SelectorNode`, `SequenceNode`, `AIContext` | Enemy AI turn logic |
| `src/iso/coords.ts` — `isoToScreen`, `screenToIso` | All tile ↔ screen math |
| `src/utils/noise.ts` | Terrain heightmap generation |

---

## World ground rules (implement as mechanics, not flavor)

- **Mnemonic physics is real.** Bone accumulates memory. Teeth are the most durable record. This is physics, not metaphor.
- **No faction is correct.** Vethara, Mehara, Lectors, Emardu, Kurgali each operate in one register while blind to the other. Implement as genuine stat/ability asymmetry, not moral alignment.
- **Material hierarchy is felt before understood.** Characters act on it instinctively — do not narrate it.
- **The varel is technical.** Treat it like a surgeon uses "incision." Not reverently.

---

## Stat Block — `TetharaStatBlock` (extends `StatBlock`)

Replace the generic `StatBlock` with these six Tethara-attuned core stats. All combat stats are derived from them.

```typescript
interface TetharaStatBlock {
  // Core six — set at unit creation
  varath: number;   // Physical force, command presence (1–10)
  osrath: number;   // Memory, endurance, permanence (1–10)
  vethis: number;   // Vital principle, blood, mobility (1–10)
  karev: number;    // Connective medium, transmission, reach (1–10)
  ansath: number;   // Active decisiveness, initiative (1–10)
  avar: number;     // Obligation carried, route-knowledge (1–10)

  // Derived — computed, never set directly
  maxHp: number;        // vethis * 4
  currentHp: number;
  moveRange: number;    // floor((vethis + karev) / 3)
  attack: number;       // varath + weapon bonus
  defense: number;      // osrath + elevation bonus
  range: number;        // karev + elevation bonus (archers/lectors only)
  initiative: number;   // ansath
}
```
