# Playtest report (code review + headless sim)

_Last updated after tax collector, UI layout pass, DOM wheel zoom, and building anchor fix._

## How we playtest without manual QA each time

| Command | What it checks |
|---------|----------------|
| `npm run playtest` | HUD layout stacking + economy rules (no market gold until markets exist; tax pays on farms/houses) |
| `npm run test` | Full unit suite including pathfinding, connectivity, morale |
| `npm run dev` + F9 | Live debug overlay for HUD rect overlaps |
| `?debug=1` in URL | Auto-enable layout overlay at boot |

**Limitation:** Automated tests do not render Phaser; visual alignment is inferred from layout math and iso coordinate conventions. Confirm in browser after changes.

---

## UX findings

### Fixed in this pass

1. **No gold income early game** — Passive gold only came from markets (pop ≥ 7). Added **tax collector** (¤) who leaves the castle every ~2s, paths to nearby farms/houses/markets, collects gold, returns. Farms pay 5g, houses 8g, markets 12g.
2. **Wheel zoom not working** — UIScene sits above GameScene; Phaser wheel never reached the map. **DOM `wheel` listener** on canvas/container maps mouse coords through Scale.FIT transform.
3. **HUD text overlap** — Status column packed rep, morale, prestige, hero list, and footer lines into ~280px. Expanded panel, wrapped prestige, capped hero list to 3 lines, shortened stat line, hide empty memorial.
4. **Buildings misaligned on tiles** — Sprites used mixed origins (0.55 vs towers offset). All buildings now anchor **feet at tile center** (`origin 0.5, 1`).

### Still worth improving

| Area | Issue | Best practice |
|------|--------|----------------|
| **Onboarding** | Tax collector role is subtle | Brief tooltip on first run: “¤ collects taxes from homes” |
| **Camera** | Pan/zoom discoverability | Optional minimap or “Home” button to recenter on castle |
| **Raid pressure** | Raids start ~18s in | Consider gentler first skirmish or tutorial pause |
| **Hero UI** | Only first hero gets card detail | Click hero in list to focus card |
| **Passive fantasy** | Many buttons (explore, hunt, guild, tower) | Group into “Build” / “Command” modes |
| **Feedback** | Tax +gold float is small | Stronger SFX or HUD pulse on collection |
| **Accessibility** | Footer hints only | Add key legend overlay (?) |

### Controls (expected behavior)

- **Wheel** over map (center area, not side panels): zoom in/out
- **Drag** map: pan
- **Space + drag**: pan
- **WASD / arrows**: pan
- **Esc**: cancel placement
- **F9**: HUD debug rects

If zoom still fails, check browser extensions that capture scroll, or click once on the canvas to focus.

---

## Economy playtest (simulated 60s)

Starting state: 40 gold, 1 farm, 1 castle, pop 2.

- `tickPopulation` for 60s with only farm: **gold unchanged** (no market).
- Tax collector (in-game): visits farm every cycle → **+5g per trip** ≈ sustainable early income before first house (pop 5).

---

## Visual / layout checklist (manual)

- [ ] Houses sit centered on grass diamonds, not floating off tiles
- [ ] Castle towers align with keep footprint
- [ ] Status panel: no text crossing rep/morale bars
- [ ] Hero list does not cover “Growing …” line when 3+ heroes
- [ ] Raid banner does not obscure tool buttons
- [ ] Tax collector ¤ visible at castle, walks to buildings, +Ng float

---

## Architecture notes (best practices)

- **Income sources** should be visible in UI (`Gold X · last +5g`) — done for tax.
- **Input** for zoom should use DOM + scale transform when using Phaser Scale.FIT — done.
- **HUD** should use one layout source (`layout.ts`) and tests for vertical rhythm — done.
- **World sim** tests belong in `src/playtest/` separate from Phaser scenes — started.
