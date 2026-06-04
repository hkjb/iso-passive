# Agent Script: Fighter — 2D Physics Sidescroller
**Game:** `games/fighter/`
**Engine:** Phaser 3.90 + Vite + TypeScript
**Physics:** Phaser Arcade Physics

---

## What already exists in `core/` — use it, don't reimplement

| Import | Use for |
|--------|---------|
| `@core/controller` — `ControllerInput`, `Controller`, `Vec2`, `EMPTY_INPUT` | All character input |
| `@core/entity` — `Entity`, `StatBlock`, `Faction`, `makeStatBlock`, `isEnemy` | Character data |
| `@core/ai` — `BehaviorTreeController`, `SelectorNode`, `SequenceNode`, `AIContext` | CPU opponent |

---

## Architecture

```
games/fighter/
  scenes/
    FighterScene.ts
  systems/
    PhysicsSystem.ts      ← applies ControllerInput to Arcade body
    HitboxSystem.ts       ← frame-active hitbox registration and overlap
    CombatSystem.ts       ← hit confirm, hitstun, knockback, damage
  entities/
    Fighter.ts            ← implements core Entity, owns Arcade body
  controllers/
    KeyboardController.ts ← keyboard state → ControllerInput
    CPUController.ts      ← BehaviorTreeController subclass
  map/
    StageGen.ts           ← floor, walls, platforms
  ui/
    HealthBars.ts
  index.ts
```

---

## Implementation Order

1. Stage + Arcade physics world — floor, walls, gravity ~800. **Done when:** stage renders.
2. Fighter + KeyboardController — move, jump, attack mapped to ControllerInput. **Done when:** one character moves and jumps.
3. Second fighter + CPUController — `Selector(AttackIfClose, MoveToward)`. **Done when:** CPU walks toward player.
4. Hitbox system — separate rectangle, frame-active, debug graphics visible. **Done when:** hitbox activates/deactivates correctly.
5. CombatSystem — damage, hitstun frames, knockback impulse. **Done when:** hits feel responsive.
6. HealthBars — drain on damage, flash on hit. **Done when:** bars reflect live HP.
7. Round system — 3 rounds best of 3, reset on KO. **Done when:** full match plays to winner.
8. CPU behavior polish — `Selector(DodgeIfHurt, AttackIfInRange, JumpAttackIfFar, MoveToward)`. **Done when:** CPU feels like a real opponent.

---

## Rules
- Arcade Physics only — no Matter.js
- All velocity changes through `PhysicsSystem` only
- Hitboxes are separate GameObjects, never the sprite body
- Jump = `action: 'dodge'` + `moveVector.y = -1`, `PhysicsSystem` checks `onFloor()`

---

## Acceptance Criteria
- [ ] Two fighters on stage with working physics
- [ ] Player controls one fighter via keyboard
- [ ] CPU controls other with behavior tree
- [ ] Hitboxes activate/deactivate correctly
- [ ] Hits apply damage, hitstun, knockback
- [ ] Health bars update correctly
- [ ] Round system works to a winner
- [ ] `tsc --noEmit` passes
