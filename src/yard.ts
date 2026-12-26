import { breakable, el, svg } from './dom.ts';
import { bringIntoView, raiseAll, raiseFew } from './motion.ts';
import { bird, flower } from './scenery.ts';
import { miniature } from './stone.ts';
import { statuses, statusNames, today, type Grave, type StatusOf } from './summary.ts';
import type { Status } from './types.ts';

const emptyPlot = () => el('li', {}, el('span', { class: 'pit' }, svg('0 0 300 300', 'stub', { shape: 'M40 300V215H260V300' })));

/** One small stone per package. First empty plots that show progress, then the way to every headstone. */
export class Yard {
  readonly #list: HTMLUListElement;
  readonly #choose: (grave: Grave, isStep: boolean) => void;
  #plots = new Map<Grave, HTMLButtonElement>();

  /** `isStep` is true when arrow keys moved to the stone, and false when it was pressed. */
  constructor(list: HTMLUListElement, choose: (grave: Grave, isStep: boolean) => void) {
    this.#list = list;
    this.#choose = choose;
    list.addEventListener('keydown', (event) => this.#move(event));
  }

  /** Digs empty plots. They stay nameless, because the order is only known at the end. */
  dig(count: number): void {
    this.#plots.clear();
    this.#list.setAttribute('aria-hidden', 'true');
    this.#list.replaceChildren(...Array.from({ length: count }, emptyPlot));
  }

  /** Counts one more package as looked up. Says nothing about verdicts, which need every check. */
  markRead(): void {
    this.#list.querySelector('li:not(.read)')?.classList.add('read');
  }

  /** `isPeaceful` lets flowers grow beside the living, and brings the birds. */
  show(graves: Grave[], statusOf: StatusOf, isPeaceful: boolean): void {
    this.#plots = new Map(graves.map((grave) => [grave, this.#plot(grave, statusOf(grave))]));
    this.#list.classList.remove('growing');
    this.#plant(statusOf, isPeaceful);
    this.#list.removeAttribute('aria-hidden');
    this.#list.replaceChildren(...[...this.#plots.values()].map((plot) => el('li', {}, plot)));
  }

  /** Shows the stones and lets them come up, now that every check has ended. */
  raise(graves: Grave[], isPeaceful = false): void {
    this.show(graves, today, isPeaceful);
    this.#list.classList.add('growing');
    const stones = (isDead: boolean) =>
      [...this.#plots].flatMap(([grave, plot]) =>
        (grave.verdict.status === 'dead') === isDead ? [...plot.querySelectorAll('.miniature')] : [],
      );
    raiseAll(stones(false), stones(true));
  }

  /** Shows the same plots at another time. New stones come up, old ones are gone at once. Returns how many died. */
  look(statusOf: StatusOf, isPeaceful: boolean): number {
    const risen: Element[] = [];
    let deaths = 0;
    for (const [grave, plot] of this.#plots) {
      const before = plot.dataset.status as Status | undefined;
      const status = statusOf(grave);
      if (before === status) continue;
      const stone = this.#dress(plot, status);
      if (!stone || !status) continue;
      if (!before || statuses.indexOf(status) < statuses.indexOf(before)) risen.push(stone);
      if (status === 'dead') deaths++;
    }
    raiseFew(risen);
    this.#list.classList.add('growing');
    this.#plant(statusOf, isPeaceful);
    return deaths;
  }

  #plant(statusOf: StatusOf, isPeaceful: boolean): void {
    let living = 0;
    for (const [grave, plot] of this.#plots) {
      const pit = plot.querySelector('.pit');
      const isWanted = isPeaceful && statusOf(grave) === 'alive';
      const planted = plot.querySelectorAll('.flower, .bird');
      if (!isWanted) for (const plant of planted) plant.remove();
      if (!isWanted || !pit) continue;
      const i = living++;
      if (planted.length) continue;
      const grown = [flower(i * 2), ...(i % 3 === 0 ? [flower(i * 2 + 1)] : [])];
      // One bird for every seven of the living, and the first one where it is seen.
      if (i % 7 === 1) grown.push(bird());
      for (const plant of grown) plant.style.setProperty('--turn', String(Math.min(i, 30)));
      pit.append(...grown);
    }
  }

  /** Makes one stone the way in for the Tab key. */
  point(grave: Grave, withFocus = false): void {
    for (const [other, plot] of this.#plots) plot.tabIndex = other === grave ? 0 : -1;
    const plot = this.#plots.get(grave);
    if (!withFocus || !plot) return;
    plot.focus({ preventScroll: true });
    bringIntoView(plot);
  }

  /** Marks the stone whose headstone is on show. */
  select(grave: Grave): void {
    this.point(grave);
    for (const [other, plot] of this.#plots) plot.setAttribute('aria-current', String(other === grave));
  }

  /** Follows someone who walks through the headstones with Previous and Next. */
  follow(grave: Grave): void {
    const plot = this.#plots.get(grave);
    if (plot) bringIntoView(plot);
  }

  #plot(grave: Grave, status: Status | undefined): HTMLButtonElement {
    const plot = el(
      'button',
      { type: 'button', class: 'plot', tabindex: '-1' },
      el('span', { class: 'pit' }),
      el('span', { class: 'plot-name' }, el('span', {}, ...breakable(grave.facts.name, /(?<=[/.])/))),
      el('span', { class: 'visually-hidden state' }),
    );
    this.#dress(plot, status);
    plot.addEventListener('click', () => this.#choose(grave, false));
    return plot;
  }

  /** Sets the stone for a status, or takes it away. */
  #dress(plot: HTMLElement, status: Status | undefined): Element | undefined {
    const state = plot.querySelector('.state');
    if (state) state.textContent = `, ${status ? statusNames[status].toLowerCase() : 'not published yet'}`;
    plot.querySelector('.miniature')?.remove();
    plot.classList.toggle('unborn', !status);
    if (!status) {
      delete plot.dataset.status;
      return undefined;
    }
    plot.dataset.status = status;
    const stone = miniature(status);
    plot.querySelector('.pit')?.prepend(stone);
    return stone;
  }

  /** The yard is one tab stop. Arrow keys, Home and End move inside it. */
  #move(event: KeyboardEvent): void {
    // Leave shortcuts such as Alt+Left to the browser.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const plots = [...this.#plots];
    const current = plots.findIndex(([, plot]) => plot === document.activeElement);
    if (current < 0) return;
    const tops = [...this.#list.children].map((item) => (item as HTMLElement).offsetTop);
    const wrap = tops.findIndex((top) => top !== tops[0]);
    const perRow = wrap < 0 ? tops.length : wrap;
    const targets: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current + perRow,
      ArrowUp: current - perRow,
      Home: 0,
      End: plots.length - 1,
    };
    if (!(event.key in targets)) return;
    event.preventDefault();
    const next = plots[targets[event.key] ?? -1];
    if (!next) return;
    this.point(next[0], true);
    this.#choose(next[0], true);
  }
}
