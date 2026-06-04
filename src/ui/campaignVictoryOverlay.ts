import type { CampaignCompletePayload } from '@/events/gameEvents';
import { getCampaignLevel } from '@/campaign/levels';

export type CampaignVictoryHandler = (
  action: 'next' | 'map' | 'freeplay',
  nextLevelId?: number
) => void;

/** Shown when a campaign level is cleared (survived required major raid). */
export class CampaignVictoryOverlay {
  private readonly root: HTMLElement;
  private readonly titleEl: HTMLElement;
  private readonly leadEl: HTMLElement;
  private readonly statsEl: HTMLElement;
  private readonly nextBtn: HTMLButtonElement;
  private onAction?: CampaignVictoryHandler;
  private visible = false;
  private nextLevelId: number | null = null;

  constructor(parent: HTMLElement = document.body) {
    parent.querySelector('#campaign-victory-overlay')?.remove();
    this.root = document.createElement('div');
    this.root.id = 'campaign-victory-overlay';
    this.root.className = 'game-over-overlay campaign-victory-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'campaign-victory-title');
    this.root.hidden = true;

    this.root.innerHTML = `
      <div class="game-over-backdrop campaign-victory-backdrop" data-action="backdrop"></div>
      <div class="game-over-card campaign-victory-card">
        <h2 id="campaign-victory-title" class="game-over-title campaign-victory-title">Level cleared</h2>
        <p class="game-over-lead campaign-victory-lead" data-lead></p>
        <p class="game-over-stats campaign-victory-stats" data-stats></p>
        <button type="button" class="game-over-respawn campaign-victory-next">Next level</button>
        <button type="button" class="campaign-victory-secondary campaign-victory-map">Campaign map</button>
        <button type="button" class="campaign-victory-secondary campaign-victory-free">Free play</button>
        <p class="game-over-foot campaign-victory-foot">Your progress is saved in this browser.</p>
      </div>
    `;

    parent.appendChild(this.root);

    this.titleEl = this.root.querySelector('#campaign-victory-title')!;
    this.leadEl = this.root.querySelector('[data-lead]')!;
    this.statsEl = this.root.querySelector('[data-stats]')!;
    this.nextBtn = this.root.querySelector('.campaign-victory-next')!;

    this.nextBtn.addEventListener('click', () => this.fire('next'));
    this.root
      .querySelector('.campaign-victory-map')!
      .addEventListener('click', () => this.fire('map'));
    this.root
      .querySelector('.campaign-victory-free')!
      .addEventListener('click', () => this.fire('freeplay'));

    document.addEventListener('keydown', this.onDocumentKey);
  }

  setOnAction(handler: CampaignVictoryHandler): void {
    this.onAction = handler;
  }

  show(payload: CampaignCompletePayload): void {
    this.visible = true;
    this.root.hidden = false;
    this.nextLevelId = payload.nextLevelId;

    const level = getCampaignLevel(payload.levelId);
    this.titleEl.textContent = `${level.name} cleared`;
    this.leadEl.textContent =
      payload.nextLevelId === null
        ? 'You held the realm through every frontier. Campaign complete!'
        : `Level ${payload.levelId} of 10 — the next march awaits.`;

    this.statsEl.textContent = `Seed ${payload.worldSeed} · Gold ${Math.floor(payload.gold)} · Major raids survived ${payload.majorsSurvived}`;

    if (payload.nextLevelId === null) {
      this.nextBtn.textContent = 'Campaign complete';
      this.nextBtn.disabled = true;
    } else {
      const next = getCampaignLevel(payload.nextLevelId);
      this.nextBtn.disabled = false;
      this.nextBtn.textContent = `Next: ${next.name}`;
    }
  }

  hide(): void {
    this.visible = false;
    this.root.hidden = true;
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
    if (e.key === 'Enter' && !this.nextBtn.disabled) {
      e.preventDefault();
      this.fire('next');
    }
  };

  private fire(action: 'next' | 'map' | 'freeplay'): void {
    if (!this.visible) return;
    this.hide();
    this.onAction?.(
      action,
      action === 'next' ? this.nextLevelId ?? undefined : undefined
    );
  }
}
