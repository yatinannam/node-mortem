import { gsap } from 'gsap';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/** Asked every time, because the setting can change while the page is open. */
const isStill = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

let scroller: Lenis | undefined;

/**
 * Smooth wheel scrolling. Touch, keyboard and the scroll bar stay as the system has them.
 * `autoToggle` rests while the style sheet locks the page behind an open dialog.
 */
export function smoothScrolling(): void {
  const set = () => {
    scroller?.destroy();
    scroller = isStill()
      ? undefined
      : new Lenis({ autoRaf: true, autoToggle: true, allowNestedScroll: true, lerp: 0.14 });
  };
  set();
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', set);
}

export function jumpTo(top: number): void {
  scroller?.reset();
  scrollTo({ top, behavior: 'instant' });
}

/** Scrolls only as far as needed. Ends a glide first, which would carry the page away again. */
export function bringIntoView(element: Element): void {
  scroller?.reset();
  element.scrollIntoView({ block: 'nearest', behavior: 'instant' });
}

/** One gust of wind through the willow. Returns whether it blew: never two at a time. */
export function gust(tree: SVGSVGElement): boolean {
  const strands = tree.querySelectorAll('.strands');
  if (isStill() || gsap.isTweening(strands)) return false;
  gsap.to(strands, {
    keyframes: { skewX: [0, 2.6, -1.6, 0.9, -0.4, 0], ease: 'none', easeEach: 'sine.inOut' },
    transformOrigin: '50% 0%',
    duration: 6,
    stagger: 0.12,
  });
  return true;
}

/** Runs `change` and lets the new look spread over the page from where `from` is. */
export function reveal(from: Element, change: () => void): void {
  if (isStill() || !('startViewTransition' in document)) return change();
  const { left, top, width, height } = from.getBoundingClientRect();
  const [x, y] = [left + width / 2, top + height / 2];
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const at = `at ${x}px ${y}px`;
  document.startViewTransition(change).ready.then(
    () =>
      document.documentElement.animate(
        { clipPath: [`circle(0 ${at})`, `circle(${radius}px ${at})`] },
        { duration: 550, easing: 'cubic-bezier(0.45, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      ),
    // Skipped, for example in a hidden tab. The change has happened all the same.
    () => undefined,
  );
}

/** The large stone goes into the ground, then `next` runs. Out of reach at once, so no press counts twice. */
export function sink(slab: HTMLElement, next: () => void): void {
  slab.inert = true;
  if (isStill()) return next();
  gsap.to(slab, { yPercent: 102, duration: 0.38, ease: 'power2.in', overwrite: true, onComplete: next });
}

/** Comes back from wherever it is, also from halfway down. Then `next` of `sink` never runs. */
export function surface(slab: HTMLElement): void {
  slab.inert = false;
  const duration = isStill() ? 0 : 0.5;
  gsap.to(slab, { yPercent: 0, duration, ease: 'power3.out', overwrite: true, clearProps: 'transform' });
}

/** The stones in view come up: the living first, the dead last. Nobody waits for the ones further down. */
export function raiseAll(allLiving: Element[], allDead: Element[]): void {
  if (isStill()) return;
  const isInView = (stone: Element) => stone.getBoundingClientRect().top < innerHeight;
  const living = allLiving.filter(isInView);
  const dead = allDead.filter(isInView);
  const each = Math.min(0.03, 0.6 / (living.length + dead.length));
  const rise = { yPercent: 105, duration: 0.45, ease: 'power3.out', stagger: each, clearProps: 'transform' };
  const story = gsap.timeline();
  if (living.length) story.from(living, rise);
  if (dead.length) story.from(dead, rise, living.length ? '-=0.2' : 0);
}

/** Stones that have just been set, in a yard that is already there. */
export function raiseFew(stones: Element[]): void {
  if (isStill() || !stones.length) return;
  const stagger = Math.min(0.03, 0.3 / stones.length);
  gsap.from(stones, { yPercent: 105, duration: 0.4, ease: 'power3.out', stagger, clearProps: 'transform' });
}

export interface Flight {
  stop(): void;
}

/**
 * Flies a bird off a perch and out of the window, or from outside back to it. The perch is asked for
 * all the time, because the page can move below the bird.
 */
export function fly(bird: SVGSVGElement, perch: () => DOMRect, way: 'off' | 'home', done: () => void): Flight {
  const start = perch();
  if (isStill() || !start.width) {
    done();
    return { stop() {} };
  }
  // The drawing in the air is a fifth wider than the one at rest, and its body sits further to the right.
  const size = start.width * 1.2;
  const edge = way === 'off' ? innerWidth + size - start.left : start.left + size;
  const flight = { left: 1 };
  bird.style.width = `${size}px`;
  document.body.append(bird);
  const beat = gsap.to(bird.querySelectorAll('.wing'), {
    scaleY: -0.65,
    svgOrigin: '0 52',
    duration: 0.15,
    repeat: -1,
    yoyo: true,
    ease: 'sine.inOut',
  });
  const place = () => {
    const { left, top } = perch();
    const away = way === 'off' ? 1 - flight.left : flight.left;
    const direction = way === 'off' ? 1 : -1;
    const along = away ** 1.4 * edge * direction;
    // Drops from the perch and climbs again, and the other way round on the way home.
    const drop = Math.sin(away * Math.PI) * innerHeight * 0.17;
    const slope = (Math.cos(away * Math.PI) * Math.PI * innerHeight * 0.17) / (1.4 * away ** 0.4 * edge + 1);
    gsap.set(bird, {
      x: left - size * 0.21 + along,
      y: top - size * 0.12 + drop,
      rotation: direction * Math.max(-24, Math.min(24, (Math.atan(slope) * 180) / Math.PI)),
    });
  };
  place();
  const stop = () => {
    beat.kill();
    trip.kill();
    bird.remove();
  };
  const trip = gsap.to(flight, {
    left: 0,
    duration: Math.min(2.6, Math.max(1.1, edge / 420)),
    ease: way === 'off' ? 'none' : 'sine.out',
    onUpdate: place,
    onComplete() {
      stop();
      done();
    },
  });
  return { stop };
}

let lastRise = 0;

/** The chosen headstone comes up. Someone stepping through quickly gets every stone at once instead. */
export function raiseOne(stone: Element): void {
  const now = performance.now();
  const isHurried = now - lastRise < 450;
  lastRise = now;
  if (isStill() || isHurried) return;
  gsap.from(stone, { yPercent: 100, duration: 0.42, ease: 'expo.out', clearProps: 'transform' });
  const atFoot = stone.parentElement?.querySelectorAll('.hand, .posy .flower');
  if (atFoot?.length) gsap.from(atFoot, { yPercent: 110, delay: 0.55, duration: 0.8, stagger: 0.12, ease: 'back.out(1.8)', clearProps: 'transform' });
}
