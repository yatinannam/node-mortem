import { birdPaths, crowPaths, flightPaths, flowers, handPaths } from './creatures.ts';
import { el, svg } from './dom.ts';

/** Small four-pointed stars around the edges, where no stone covers them. Only shown at night. */
export function stars(): SVGSVGElement {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const groups = ['', '', ''];
  for (let i = 0; i < 46; i++) {
    const x = random() * 1000;
    const y = random() ** 1.4 * 400;
    const size = 1.2 + random() * 3.2;
    const waist = size * 0.18;
    const [left, right, top, low] = [x - size, x + size, y - size, y + size].map((at) => at.toFixed(1));
    const [w, e, n, s] = [x - waist, x + waist, y - waist, y + waist].map((at) => at.toFixed(1));
    groups[i % 3] += `M${left} ${y.toFixed(1)}L${w} ${n}L${x.toFixed(1)} ${top}L${e} ${n}L${right} ${y.toFixed(1)}L${e} ${s}L${x.toFixed(1)} ${low}L${w} ${s}Z`;
  }
  const image = svg('0 0 1000 400', 'stars', { star: groups });
  image.setAttribute('preserveAspectRatio', 'xMidYMin slice');
  return image;
}

/** What a zombie does. Comes out of the ground at the foot of its stone. */
export const hand = (): SVGSVGElement => svg('0 0 60 64', 'hand', { ...handPaths });

/** One of three kinds. */
export const flower = (kind: number): SVGSVGElement => svg('0 0 40 60', 'flower', { ...flowers[kind % flowers.length] });

/** What someone left at the stone of a living package. */
export const posy = (): HTMLElement => el('span', { class: 'posy' }, flower(0), flower(1));

export const bird = (): SVGSVGElement => svg('0 0 40 32', 'bird', { ...birdPaths });

export const crow = (): SVGSVGElement => svg('0 0 100 80', 'crow-image', { ...crowPaths });

export const flyingCrow = (): SVGSVGElement => {
  const { far, body, near } = flightPaths;
  return svg('0 0 120 100', 'flight', { 'wing far': far, body, 'wing near': near });
};

/** A weeping willow in pen strokes, the usual companion of old headstones. Same tree every time. */
export function willow(): SVGSVGElement {
  let seed = 23;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (low: number, high: number) => low + random() * (high - low);
  const point = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`;

  const foot = 480;
  let limbs = '';
  const curtains: string[] = [];
  // Limbs fan out from the trunk. Strands hang from the outer part of each one.
  for (const [reach, top] of [[-128, 150], [-92, 88], [-50, 48], [-8, 30], [38, 44], [84, 80], [126, 142]] as const) {
    const start = [165 + reach * 0.06, 300] as const;
    const bend = [165 + reach * 0.35, top + 70] as const;
    const end = [165 + reach, top] as const;
    for (const offset of [-2, 0, 2]) {
      limbs += `M${point(start[0] + offset, start[1])}Q${point(bend[0] + offset, bend[1])} ${point(end[0], end[1])}`;
    }
    let strands = '';
    for (let i = 0; i < 26; i++) {
      const t = between(0.42, 1);
      const x = (1 - t) ** 2 * start[0] + 2 * t * (1 - t) * bend[0] + t ** 2 * end[0];
      const y = (1 - t) ** 2 * start[1] + 2 * t * (1 - t) * bend[1] + t ** 2 * end[1];
      const out = (reach / 9 + between(-16, 16)) * 1.1;
      const low = Math.min(y + between(110, 250), foot - between(28, 90));
      strands += `M${point(x, y)}C${point(x + out * 0.6, y - 14)} ${point(x + out, y + 6)} ${point(x + out, y + 40)}S${point(x + out * 1.25, low - 40)} ${point(x + out * 1.1, low)}`;
    }
    curtains.push(strands);
  }

  let bark = '';
  for (let i = 0; i <= 10; i++) {
    const x = 152 + i * 2.6;
    const root = x + (i - 5) * 4.5;
    bark += `M${point(x, 296 + random() * 10)}C${point(x - 2, 360)} ${point(x + 2, 420)} ${point(root, foot - random() * 5)}`;
  }
  // One path of strands for each limb, so that the wind can move them one after the other.
  return svg(`0 0 330 ${foot}`, 'willow', { strands: curtains, limbs, bark });
}
