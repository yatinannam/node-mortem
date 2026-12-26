import { byId, openModal } from './dom.ts';
import { raiseOne } from './motion.ts';
import { renderStone } from './stone.ts';
import type { Grave } from './summary.ts';

interface Listener {
  /** Previous (-1) or Next (1) was pressed. */
  step(by: 1 | -1): void;
  /** The sheet went away. */
  closed(): void;
  /** The headstone moved from the sheet to the side of the yard, or back. */
  moved(): void;
}

/** Shows one full headstone: beside the yard on wide windows, in a sheet over it on narrow ones. */
export class Detail {
  readonly #panel = byId('detail', HTMLElement);
  readonly #sheet = byId('sheet', HTMLDialogElement);
  readonly #content = byId('detail-content', HTMLElement);
  readonly #stone = byId('detail-stone', HTMLElement);
  readonly #position = byId('position', HTMLElement);
  readonly #previous = byId('previous', HTMLButtonElement);
  readonly #next = byId('next', HTMLButtonElement);
  readonly #wide = matchMedia('(min-width: 62rem)');

  constructor(listener: Listener) {
    this.#previous.addEventListener('click', () => listener.step(-1));
    this.#next.addEventListener('click', () => listener.step(1));
    byId('close-sheet', HTMLButtonElement).addEventListener('click', () => this.#sheet.close());
    this.#sheet.addEventListener('click', (event) => {
      if (event.target === this.#sheet) this.#sheet.close();
    });
    this.#sheet.addEventListener('close', () => listener.closed());
    this.#wide.addEventListener('change', () => {
      this.#sheet.close();
      this.#place();
      listener.moved();
    });
    this.#place();
  }

  get isBeside(): boolean {
    return this.#wide.matches;
  }

  #place(): void {
    (this.#wide.matches ? this.#panel : this.#sheet).append(this.#content);
  }

  clear(): void {
    this.#content.hidden = true;
  }

  show(grave: Grave, index: number, total: number, now: Date): void {
    const headstone = renderStone(grave, now);
    this.#content.hidden = false;
    this.#position.textContent = `${index + 1} of ${total}`;
    this.#previous.disabled = this.#next.disabled = total < 2;
    this.#stone.replaceChildren(headstone);
    this.#panel.scrollTop = 0;
    this.#sheet.scrollTop = 0;
    const stone = headstone.querySelector('.stone');
    if (stone) raiseOne(stone);
  }

  /** Opens the sheet on narrow windows. Beside the yard there is nothing to open. */
  open(): void {
    if (!this.isBeside && !this.#sheet.open) openModal(this.#sheet);
  }
}
