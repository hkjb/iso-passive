# Agent Script: Majesty — Top-Down RTS / Autonomous Units
**Game:** `games/majesty/`
**Engine:** Phaser 3.90 + Vite + TypeScript
**Reference:** Majesty: The Fantasy Kingdom Sim — units act autonomously, player sets incentives

---

## What already exists in `core/` — use it, don't reimplement

| Import | Use for |
|--------|---------|
| `@core/controller` — `ControllerInput`, `Controller`, `Vec2` | Unit movement/action output |
| `@core/entity` — `Entity`, `EntityConfig`, `StatBlock`, `Faction`, `makeStatBlock`, `isAlive`, `isEnemy` | Unit data |
| `@core/ai` — `UtilityController`, `UtilityScorer`, `ScoredAction`, `AIContext`, `pickBestAction` | Autonomous unit decisions |
| `src/utils/noise.ts` | Terrain generation |

---

## Key design principle
Player never directly commands units. Player places buildings and reward/fear flags with gold bounties. Units use `UtilityScorer` to pick actions each tick.

---

## Architecture

```
games/majesty/
  scenes/
    MajestyScene.ts
    HUDScene.ts
  systems/
    IncentiveSystem.ts    ← reward flags, fear flags, bounties
    EconomySystem.ts      ← gold, upkeep, drops
    CombatSystem.ts       ← real-time, range + cooldown
    PathfindingSystem.ts  ← A* on tile grid
    SpawnSystem.ts        ← units from buildings on timer
  entities/
    MajestyUnit.ts        ← implements core Entity, adds class + home building
    Building.ts
    Threat.ts
  ai/
    UnitScorer.ts         ← UtilityScorer, class-weighted
    scorers/
      AttackScorer.ts
      RewardScorer.ts
      HealScorer.ts
      ExploreScorer.ts
      FearScorer.ts
  map/
    MajestyMapGen.ts      ← zone-based: castle → town → frontier → wilds
  ui/
    GoldDisplay.ts
    FlagPlacer.ts
    BuildingPlacer.ts
    UnitInspector.ts
  index.ts
```

---

## Implementation Order

1. Top-down zoned map — safe/frontier/threat zones radiating outward. **Done when:** zones render visually distinct.
2. Buildings + castle — `Building` data type, castle + barracks at center. **Done when:** buildings visible.
3. Unit spawn + pathfinding — A* pathing, warriors spawn from barracks every 15s. **Done when:** units walk to target.
4. UtilityScorer + UtilityController — `ExploreScorer`, `AttackScorer`, `HealScorer`. **Done when:** units move purposefully without player input.
5. IncentiveSystem + reward flags — `RewardScorer` = bounty/distance, `FearScorer` = negative. **Done when:** placing reward flag diverts nearby units.
6. Enemy threats + CombatSystem — threats spawn on threat tiles, real-time combat. **Done when:** units fight threats, both can die.
7. EconomySystem — gold, upkeep, drops, building costs. **Done when:** economy ticks correctly.
8. Class variety — add rogue (values gold) and paladin (values healing). **Done when:** classes behave visibly differently.

---

## Utility AI Rules
- `scoreActions()` must return a score for every action every tick
- Scores normalized 0–1
- `AIContext.world` must contain `{ flags, threats, tiles }` — populated by `MajestyScene` each tick

## Pathfinding Rules
- A* on tile grid, not world coordinates
- Cache paths, recompute only on target change or blocked path
- Units always move via velocity toward next waypoint

---

## Acceptance Criteria
- [ ] Top-down zoned map generates
- [ ] Units spawn and pathfind autonomously
- [ ] Player reward flags divert units
- [ ] Player fear flags repel units
- [ ] Threats spawn and engage in combat
- [ ] Economy ticks correctly
- [ ] 2+ unit classes with distinct behavior
- [ ] `tsc --noEmit` passes
