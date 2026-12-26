import { breakable, el, svg } from './dom.ts';
import { bringIntoView, raiseAll } from './motion.ts';
import { miniature } from './stone.ts';
import { statusNames, type Grave } from './summary.ts';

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

  show(graves: Grave[]): void {
    this.#plots = new Map(graves.map((grave) => [grave, this.#plot(grave)]));
    this.#list.removeAttribute('aria-hidden');
    this.#list.replaceChildren(...[...this.#plots.values()].map((plot) => el('li', {}, plot)));
  }

  /** Shows the stones and lets them come up, now that every check has ended. */
  raise(graves: Grave[]): void {
    this.show(graves);
    const stones = (isDead: boolean) =>
      [...this.#plots].flatMap(([grave, plot]) =>
        (grave.verdict.status === 'dead') === isDead ? [...plot.querySelectorAll('svg')] : [],
      );
    raiseAll(stones(false), stones(true));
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

  #plot(grave: Grave): HTMLButtonElement {
    const { status } = grave.verdict;
    const plot = el(
      'button',
      { type: 'button', class: 'plot', tabindex: '-1' },
      el('span', { class: 'pit' }, miniature(status)),
      el('span', { class: 'plot-name' }, el('span', {}, ...breakable(grave.facts.name, /(?<=[/.])/))),
      el('span', { class: 'visually-hidden' }, `, ${statusNames[status].toLowerCase()}`),
    );
    plot.addEventListener('click', () => this.#choose(grave, false));
    return plot;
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
