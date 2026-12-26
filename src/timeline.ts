import { byId } from './dom.ts';

/** The slider above the stones: the yard in any year since the first package was published. */
export class Timeline {
  readonly #row = byId('time', HTMLElement);
  readonly #slider = byId('year', HTMLInputElement);
  readonly #shown = byId('year-shown', HTMLElement);
  readonly #button = byId('play', HTMLButtonElement);
  readonly #changed: (year: number) => string;
  readonly #ended: () => void;
  #timer: number | undefined;

  /** `changed` shows a year and returns it in words. `ended` runs when the years stop playing. */
  constructor(changed: (year: number) => string, ended: () => void) {
    this.#changed = changed;
    this.#ended = ended;
    this.#slider.addEventListener('input', () => {
      this.pause();
      this.#show();
    });
    this.#button.addEventListener('click', () => {
      if (this.#timer !== undefined) {
        this.pause();
        this.#ended();
      } else this.#play();
    });
  }

  get #last(): number {
    return Number(this.#slider.max);
  }

  /** Starts at the last year, which is today. Without a past there is nothing to show. */
  open(first: number | undefined, last: number): void {
    this.close();
    if (first === undefined || first >= last) return;
    this.#slider.min = String(first);
    this.#slider.max = String(last);
    this.#slider.value = String(last);
    this.#slider.style.setProperty('--years', String(last - first));
    this.#row.hidden = false;
    this.#label('');
  }

  close(): void {
    this.pause();
    this.#row.hidden = true;
  }

  pause(): void {
    clearInterval(this.#timer);
    this.#timer = undefined;
    this.#button.textContent = 'Play the years';
  }

  #label(words: string): void {
    this.#shown.textContent = this.#slider.value;
    this.#slider.setAttribute('aria-valuetext', words || this.#slider.value);
  }

  #show(): void {
    this.#label(this.#changed(Number(this.#slider.value)));
  }

  /** From the first year, or from the one on show. About seven seconds for a long history. */
  #play(): void {
    if (Number(this.#slider.value) >= this.#last) this.#slider.value = this.#slider.min;
    this.#button.textContent = 'Pause';
    this.#show();
    const pace = Math.min(700, Math.max(350, 7000 / (this.#last - Number(this.#slider.min))));
    this.#timer = window.setInterval(() => {
      this.#slider.value = String(Number(this.#slider.value) + 1);
      const isOver = Number(this.#slider.value) >= this.#last;
      if (isOver) this.pause();
      this.#show();
      if (isOver) this.#ended();
    }, pace);
  }
}
