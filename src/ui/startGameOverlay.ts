import { CAMPAIGN_LEVELS } from '@/campaign/levels';
import {
  isCampaignLevelCompleted,
  isCampaignLevelUnlocked,
  loadCampaignProgress,
} from '@/campaign/progress';
import type { StartGamePromptPayload } from '@/events/gameEvents';
import { shieldTextInputFromGameKeys } from '@/utils/domInput';
import { parseSeedInput } from '@/utils/seed';

export type StartGameHandler = (
  seed?: number,
  campaignLevelId?: number
) => void;

type StartTab = 'freeplay' | 'campaign';

/**
 * Accessible HTML start dialog — free play seed or campaign level picker.
 */
export class StartGameOverlay {
  private readonly root: HTMLElement;
  private readonly seedInput: HTMLInputElement;
  private readonly freePanel: HTMLElement;
  private readonly campaignPanel: HTMLElement;
  private readonly levelList: HTMLElement;
  private readonly levelBlurb: HTMLElement;
  private readonly campaignPlayBtn: HTMLButtonElement;
  private readonly tabButtons: HTMLButtonElement[];
  private onStart?: StartGameHandler;
  private visible = false;
  private activeTab: StartTab = 'freeplay';
  private selectedLevelId = 1;

  constructor(parent: HTMLElement = document.body) {
    parent.querySelector('#start-game-overlay')?.remove();
    this.root = document.createElement('div');
    this.root.id = 'start-game-overlay';
    this.root.className = 'game-over-overlay start-game-overlay';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'start-game-title');
    this.root.hidden = true;

    this.root.innerHTML = `
      <div class="game-over-backdrop start-game-backdrop" data-action="backdrop"></div>
      <div class="start-game-stack">
        <h1 class="start-game-brand">Passive</h1>
        <p class="start-game-subtitle">Isometric Town</p>
        <div class="start-game-card">
          <div class="start-game-tabs" role="tablist">
            <button type="button" class="start-game-tab is-active" data-tab="freeplay" role="tab" aria-selected="true">Free play</button>
            <button type="button" class="start-game-tab" data-tab="campaign" role="tab" aria-selected="false">Campaign</button>
          </div>
          <div class="start-game-panel start-panel-freeplay" data-panel="freeplay">
            <h2 id="start-game-title" class="game-over-title start-game-title">Begin your settlement</h2>
            <p class="game-over-lead start-game-lead">Survive raids. Grow your town. One castle.</p>
            <label class="game-over-seed-label start-game-seed-label" for="start-game-seed">World seed <span class="game-over-seed-hint">(optional — blank = random)</span></label>
            <input id="start-game-seed" class="game-over-seed start-game-seed-input" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="24" placeholder="e.g. 4242 or my-town" />
            <button type="button" class="game-over-respawn start-game-start">Start game</button>
            <p class="game-over-foot start-game-foot">Press Enter to begin · same seed replays this map layout</p>
          </div>
          <div class="start-game-panel start-panel-campaign" data-panel="campaign" hidden>
            <h2 class="game-over-title start-game-title">Campaign</h2>
            <p class="game-over-lead start-game-lead">Ten fixed worlds. Clear each by surviving a <strong>major raid</strong>.</p>
            <ul class="campaign-level-list" role="listbox" aria-label="Campaign levels"></ul>
            <p class="campaign-level-blurb" data-blurb></p>
            <button type="button" class="game-over-respawn start-game-campaign-play">Play level</button>
            <p class="game-over-foot start-game-foot">Progress saved in this browser</p>
          </div>
        </div>
      </div>
    `;

    parent.appendChild(this.root);

    this.seedInput = this.root.querySelector('#start-game-seed')!;
    this.freePanel = this.root.querySelector('[data-panel="freeplay"]')!;
    this.campaignPanel = this.root.querySelector('[data-panel="campaign"]')!;
    this.levelList = this.root.querySelector('.campaign-level-list')!;
    this.levelBlurb = this.root.querySelector('[data-blurb]')!;
    this.campaignPlayBtn = this.root.querySelector('.start-game-campaign-play')!;
    this.tabButtons = Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('.start-game-tab')
    );

    shieldTextInputFromGameKeys(this.seedInput);

    this.root.querySelector('.start-game-start')!.addEventListener('click', () =>
      this.triggerFreePlay()
    );
    this.campaignPlayBtn.addEventListener('click', () => this.triggerCampaign());
    this.seedInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && this.activeTab === 'freeplay') {
        e.preventDefault();
        this.triggerFreePlay();
      }
    });

    for (const btn of this.tabButtons) {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as StartTab;
        if (tab) this.setTab(tab);
      });
    }

    document.addEventListener('keydown', this.onDocumentKey);
  }

  setOnStart(handler: StartGameHandler): void {
    this.onStart = handler;
  }

  show(payload: StartGamePromptPayload): void {
    this.visible = true;
    this.root.hidden = false;
    this.seedInput.value = '';
    this.seedInput.placeholder = `Preview ${payload.previewSeed} — or enter your own`;
    this.renderCampaignLevels();
    this.setTab('freeplay');
    requestAnimationFrame(() => {
      if (this.activeTab === 'freeplay') this.seedInput.focus();
    });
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

  private setTab(tab: StartTab): void {
    this.activeTab = tab;

    for (const btn of this.tabButtons) {
      const on = btn.dataset.tab === tab;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    }
    this.freePanel.hidden = tab !== 'freeplay';
    this.campaignPanel.hidden = tab !== 'campaign';
    if (tab === 'campaign') {
      this.updateCampaignSelectionUi();
      this.campaignPlayBtn.focus();
    } else {
      this.seedInput.focus();
    }
  }

  private renderCampaignLevels(): void {
    const progress = loadCampaignProgress();
    if (!isCampaignLevelUnlocked(this.selectedLevelId, progress)) {
      const first = CAMPAIGN_LEVELS.find((l) =>
        isCampaignLevelUnlocked(l.id, progress)
      );
      this.selectedLevelId = first?.id ?? 1;
    }

    this.levelList.innerHTML = '';
    for (const level of CAMPAIGN_LEVELS) {
      const unlocked = isCampaignLevelUnlocked(level.id, progress);
      const completed = isCampaignLevelCompleted(level.id, progress);

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'campaign-level-btn';
      btn.dataset.levelId = String(level.id);
      if (!unlocked) btn.classList.add('is-locked');
      if (completed) btn.classList.add('is-cleared');
      if (level.id === this.selectedLevelId) btn.classList.add('is-selected');

      const statusClass = !unlocked
        ? 'campaign-level-status--locked'
        : completed
          ? 'campaign-level-status--cleared'
          : 'campaign-level-status--open';
      btn.innerHTML = `<span class="campaign-level-num">${level.id}</span><span class="campaign-level-name">${level.name}</span><span class="campaign-level-status ${statusClass}" aria-hidden="true"></span>`;

      btn.disabled = !unlocked;
      btn.addEventListener('click', () => {
        this.selectedLevelId = level.id;
        this.renderCampaignLevels();
        this.updateCampaignSelectionUi();
      });

      li.appendChild(btn);
      this.levelList.appendChild(li);
    }
    this.updateCampaignSelectionUi();
  }

  private updateCampaignSelectionUi(): void {
    const level = CAMPAIGN_LEVELS.find((l) => l.id === this.selectedLevelId);
    if (!level) return;
    this.levelBlurb.textContent = `${level.blurb} · seed ${level.seed}`;
    const progress = loadCampaignProgress();
    const unlocked = isCampaignLevelUnlocked(level.id, progress);
    this.campaignPlayBtn.disabled = !unlocked;
    this.campaignPlayBtn.textContent = isCampaignLevelCompleted(level.id, progress)
      ? `Replay ${level.name}`
      : `Play ${level.name}`;

    for (const btn of this.levelList.querySelectorAll<HTMLButtonElement>(
      '.campaign-level-btn'
    )) {
      btn.classList.toggle(
        'is-selected',
        Number(btn.dataset.levelId) === this.selectedLevelId
      );
    }
  }

  private readonly onDocumentKey = (e: KeyboardEvent) => {
    if (!this.visible) return;
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (this.activeTab === 'campaign') {
      this.triggerCampaign();
    } else {
      this.triggerFreePlay();
    }
  };

  private triggerFreePlay(): void {
    if (!this.visible) return;
    const seed = parseSeedInput(this.seedInput.value);
    this.hide();
    this.onStart?.(seed, undefined);
  }

  private triggerCampaign(): void {
    if (!this.visible || this.campaignPlayBtn.disabled) return;
    const level = CAMPAIGN_LEVELS.find((l) => l.id === this.selectedLevelId);
    if (!level) return;
    this.hide();
    this.onStart?.(level.seed, level.id);
  }
}

/** Whether choosing this seed requires regenerating the world. */
export function startSeedRequiresRestart(
  previewSeed: number,
  chosen?: number
): boolean {
  return chosen !== undefined && chosen !== previewSeed;
}
