import { el, svg } from './dom.ts';
import { compact } from './epitaph.ts';
import { miniature } from './stone.ts';
import { statusNames, type Grave } from './summary.ts';
import type { Status } from './types.ts';

const hint = 'Every shape is one package. Choose one to go to its stone.';
/** The living rise first and the dead last, after a pause. */
const order: Status[] = ['alive', 'unmarked', 'zombie', 'dying', 'dead'];
const pauseBeforeTheDead = 160;

const emptyPlot = () => svg('0 0 300 300', 'stub', { shape: 'M40 300V215H260V300' });

const describe = ({ facts, verdict }: Grave): string => {
  const downloads = facts.weeklyDownloads === undefined ? '' : `, ${compact(facts.weeklyDownloads)} downloads last week`;
  return `${facts.name}: ${statusNames[verdict.status].toLowerCase()}${downloads}`;
};

/** The yard seen from above: one small plot per package, first dug, then filled. Doubles as an index. */
export class Plan {
  readonly #list: HTMLUListElement;
  readonly #line: HTMLElement;
  readonly #choose: (grave: Grave) => void;
  #plots = new Map<string, HTMLLIElement>();
  #links: HTMLAnchorElement[] = [];

  constructor(list: HTMLUListElement, line: HTMLElement, choose: (grave: Grave) => void) {
    this.#list = list;
    this.#line = line;
    this.#choose = choose;
    list.addEventListener('keydown', (event) => this.#move(event));
  }

  /** Digs one empty plot per package. */
  begin(names: string[]): void {
    this.#plots = new Map(names.map((name) => [name, el('li', {}, emptyPlot())]));
    this.#links = [];
    this.#list.setAttribute('aria-hidden', 'true');
    this.#list.replaceChildren(...this.#plots.values());
  }

  /** Marks a plot as looked up. Says nothing about the verdict, which needs every check. */
  markRead(name: string): void {
    this.#plots.get(name)?.classList.add('read');
  }

  say(text: string): void {
    this.#line.textContent = text;
  }

  /** Raises the stones, now that every check has ended. */
  reveal(graves: Grave[]): void {
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const rising = [...graves].sort((a, b) => order.indexOf(a.verdict.status) - order.indexOf(b.verdict.status));
    const step = Math.min(28, 700 / graves.length);

    rising.forEach((grave, i) => {
      const plot = this.#plots.get(grave.facts.name);
      if (!plot) return;
      const stone = miniature(grave.verdict.status);
      const link = el('a', { href: '#graves', tabindex: '-1', 'aria-label': describe(grave) }, el('span', {}, stone));
      link.addEventListener('click', (event) => {
        event.preventDefault();
        this.#choose(grave);
      });
      for (const event of ['pointerenter', 'focus']) link.addEventListener(event, () => this.say(describe(grave)));
      for (const event of ['pointerleave', 'blur']) link.addEventListener(event, () => this.say(hint));
      plot.replaceChildren(link);
      if (isStill) return;
      const delay = i * step + (grave.verdict.status === 'dead' ? pauseBeforeTheDead : 0);
      stone.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], {
        duration: 420,
        delay,
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        fill: 'backwards',
      });
    });

    this.#links = [...this.#list.querySelectorAll('a')];
    this.#links[0]?.setAttribute('tabindex', '0');
    this.#list.removeAttribute('aria-hidden');
    this.say(hint);
  }

  /** The plan is one tab stop. Arrow keys, Home and End move inside it. */
  #move(event: KeyboardEvent): void {
    // Leave shortcuts such as Alt+Left to the browser.
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const current = this.#links.findIndex((link) => link === document.activeElement);
    if (current < 0) return;
    const tops = [...this.#plots.values()].map((plot) => plot.offsetTop);
    const wrap = tops.findIndex((top) => top !== tops[0]);
    const perRow = wrap < 0 ? tops.length : wrap;
    const targets: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current + perRow,
      ArrowUp: current - perRow,
      Home: 0,
      End: this.#links.length - 1,
    };
    const next = this.#links[targets[event.key] ?? -1];
    if (!(event.key in targets)) return;
    event.preventDefault();
    if (!next) return;
    this.#links[current]?.setAttribute('tabindex', '-1');
    next.setAttribute('tabindex', '0');
    next.focus();
  }
}
