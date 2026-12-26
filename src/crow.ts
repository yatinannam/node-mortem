import { byId } from './dom.ts';
import { fly, type Flight } from './motion.ts';
import { crow, flyingCrow } from './scenery.ts';
import { play } from './sound.ts';

const secondsAway = 7;

/** The crow on the large stone. Flies off when it is pressed or when the stone sinks, and comes back. */
export class Crow {
  readonly #button = byId('crow', HTMLButtonElement);
  #flight: Flight | undefined;
  #timer: number | undefined;
  #isAway = false;
  #isReturning = false;

  constructor() {
    this.#button.append(crow());
    this.#button.addEventListener('click', () => {
      if (this.#isAway) return;
      play('crow');
      byId('announcer', HTMLElement).textContent = 'The crow flies off.';
      this.leave();
      this.#timer = window.setTimeout(() => this.#return(), secondsAway * 1000);
    });
  }

  leave(): void {
    clearTimeout(this.#timer);
    if (this.#isReturning) this.#flight?.stop();
    this.#isReturning = false;
    if (this.#isAway) return;
    this.#setAway(true);
    this.#flight = this.#fly('off', () => undefined);
  }

  /** Sits on the stone again at once, for when the stone itself comes back. */
  settle(): void {
    clearTimeout(this.#timer);
    this.#flight?.stop();
    this.#isReturning = false;
    this.#setAway(false);
  }

  #return(): void {
    this.#flight?.stop();
    this.#isReturning = true;
    this.#flight = this.#fly('home', () => {
      this.#isReturning = false;
      this.#setAway(false);
    });
  }

  #fly(way: 'off' | 'home', done: () => void): Flight {
    return fly(flyingCrow(), () => this.#button.getBoundingClientRect(), way, done);
  }

  /** The button stays where it is, so the keyboard keeps its place. */
  #setAway(isAway: boolean): void {
    this.#isAway = isAway;
    this.#button.classList.toggle('away', isAway);
    this.#button.setAttribute('aria-disabled', String(isAway));
  }
}
