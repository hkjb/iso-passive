import { parseSeedInput } from '@/utils/seed';
import { shieldTextInputFromGameKeys } from '@/utils/domInput';
import type { GameOverPayload } from '@/events/gameEvents';

export type GameOverRespawnHandler = (
  seed?: number,
  campaignLevelId?: number
) => void;

/**
 * Accessible HTML game-over dialog (not canvas/DOM-in-canvas).
 * Avoids misaligned clicks and seed inputs that drift on scale changes.
 */
export class GameOverOverlay {
  private readonly root: HTMLElement;
  private readonly statsEl: HTMLElement;
  private readonly seedInput: HTMLInputElement;
  private onRespawn?: GameOverRespawnHandler;
  private visible = false;
  private campaignLevelId?: number;
  private readonly seedLabel: HTMLElement;

  constructor(parent: HTMLElement = document.body) {
    parent.querySelector('#game-over-overlay')?.remove();
    this.root = document.createElement('div');
    this.root.id = 'game-over-overlay';
    this.root.className = 'game-over-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'game-over-title');
    this.root.hidden = true;

    this.root.innerHTML = `
      <div class="game-over-backdrop" data-action="backdrop"></div>
      <div class="game-over-card">
        <button type="button" class="game-over-close" aria-label="Respawn town" title="Respawn">×</button>
        <h2 id="game-over-title" class="game-over-title">Castle Fallen</h2>
        <p class="game-over-lead">Your castle was destroyed. You lose your town layout, but keep what you learned.</p>
        <p class="game-over-stats" data-stats></p>
        <label class="game-over-seed-label" for="game-over-seed">World seed <span class="game-over-seed-hint">(optional — blank = random)</span></label>
        <input id="game-over-seed" class="game-over-seed" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="24" placeholder="e.g. 4242 or my-town" />
        <button type="button" class="game-over-respawn">Respawn town</button>
        <p class="game-over-foot">Press Enter or Esc to respawn · same seed replays this map layout</p>
      </div>
    `;

    parent.appendChild(this.root);

    this.statsEl = this.root.querySelector('[data-stats]')!;
    this.seedLabel = this.root.querySelector('.game-over-seed-label')!;
    this.seedInput = this.root.querySelector('#game-over-seed')!;
    shieldTextInputFromGameKeys(this.seedInput);

    const respawn = () => this.triggerRespawn();
    this.root.querySelector('.game-over-respawn')!.addEventListener('click', respawn);
    this.root.querySelector('.game-over-close')!.addEventListener('click', respawn);
    this.seedInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        respawn();
      }
    });

    document.addEventListener('keydown', this.onDocumentKey);
  }

  setOnRespawn(handler: GameOverRespawnHandler): void {
    this.onRespawn = handler;
  }

  show(payload: GameOverPayload): void {
    this.visible = true;
    this.root.hidden = false;
    const title = this.root.querySelector('#game-over-title')!;
    const lead = this.root.querySelector('.game-over-lead')!;
    this.campaignLevelId = payload.campaignLevel?.id;
    if (payload.campaignLevel) {
      title.textContent = `${payload.campaignLevel.name} failed`;
      lead.textContent =
        'Your castle fell. Retry this campaign level or pick another from the map.';
      this.seedLabel.hidden = true;
      this.seedInput.hidden = true;
    } else {
      title.textContent = 'Castle Fallen';
      lead.textContent =
        'Your castle was destroyed. You lose your town layout, but keep what you learned.';
      this.seedLabel.hidden = false;
      this.seedInput.hidden = false;
      this.seedInput.value = String(payload.worldSeed);
    }
    this.statsEl.textContent = `Seed ${payload.worldSeed} · Gold ${Math.floor(payload.gold)} · Population ${Math.floor(payload.population)} at fall`;
    requestAnimationFrame(() => this.seedInput.focus());
  }

  hide(): void {
    this.visible = false;
    this.root.hidden = true;
    this.seedInput.blur();
  }

  isVisible(): boolean {
    return this.visible;
  }

  destroy(): void {
    document.removeEventListener('keydown', this.onDocumentKey);
    this.root.remove();
  }

  private readonly onDocumentKey = (e: KeyboardEvent) => {
    if (!this.visible) return;
    if (e.key === 'Escape' || e.key === 'Enter') {
      e.preventDefault();
      this.triggerRespawn();
    }
  };

  private triggerRespawn(): void {
    if (!this.visible) return;
    const seed = this.campaignLevelId
      ? undefined
      : parseSeedInput(this.seedInput.value);
    this.hide();
    this.onRespawn?.(seed, this.campaignLevelId);
  }
}
