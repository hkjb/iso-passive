import { parseSeedInput } from '@/utils/seed';

import type { StartGamePromptPayload } from '@/events/gameEvents';



export type StartGameHandler = (seed?: number) => void;



/**

 * Accessible HTML start dialog — mirrors {@link GameOverOverlay} styling.

 */

export class StartGameOverlay {

  private readonly root: HTMLElement;

  private readonly seedInput: HTMLInputElement;

  private onStart?: StartGameHandler;

  private visible = false;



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

      <p class="start-game-preview-label">Your world preview</p>

      <div class="start-game-stack">

        <h1 class="start-game-brand">Passive</h1>

        <p class="start-game-subtitle">Isometric Town</p>

        <div class="start-game-card">

          <h2 id="start-game-title" class="game-over-title start-game-title">Begin your settlement</h2>

          <p class="game-over-lead start-game-lead">Survive raids. Grow your town. One castle.</p>

          <label class="game-over-seed-label start-game-seed-label" for="start-game-seed">World seed <span class="game-over-seed-hint">(optional — blank = random)</span></label>

          <input id="start-game-seed" class="game-over-seed start-game-seed-input" type="text" inputmode="text" autocomplete="off" spellcheck="false" maxlength="24" placeholder="e.g. 4242 or my-town" />

          <button type="button" class="game-over-respawn start-game-start">Start game</button>

          <p class="game-over-foot start-game-foot">Press Enter to begin · same seed replays this map layout</p>

        </div>

      </div>

    `;



    parent.appendChild(this.root);



    this.seedInput = this.root.querySelector('#start-game-seed')!;



    const start = () => this.triggerStart();

    this.root.querySelector('.start-game-start')!.addEventListener('click', start);

    this.seedInput.addEventListener('keydown', (e) => {

      if (e.key === 'Enter') {

        e.preventDefault();

        start();

      }

    });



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

    if (e.key === 'Enter') {

      e.preventDefault();

      this.triggerStart();

    }

  };



  private triggerStart(): void {

    if (!this.visible) return;

    const seed = parseSeedInput(this.seedInput.value);

    this.hide();

    this.onStart?.(seed);

  }

}



/** Whether choosing this seed requires regenerating the world. */

export function startSeedRequiresRestart(

  previewSeed: number,

  chosen?: number

): boolean {

  return chosen !== undefined && chosen !== previewSeed;

}

