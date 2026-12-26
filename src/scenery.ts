import { svg } from './dom.ts';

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
export const hand = (): SVGSVGElement =>
  svg('0 0 60 64', 'hand', {
    skin:
      'M22 70C23 58 22 52 19 46C15 40 9 36 6 31C4 27 8 24 12 27C15 30 18 33 20 34C19 27 16 18 15 11C14 6 20 5 22 10C24 16 26 23 27 29' +
      'C27 21 27 12 28 5C29 0 35 0 35 6C35 14 35 22 35 29C37 23 39 15 41 9C43 4 49 6 47 12C46 18 43 26 42 32C44 28 47 24 50 20C53 16 58 19 56 24C53 31 48 39 45 46C42 52 41 60 42 70Z',
    bone: 'M17 14L20 13M29.5 9L33.5 9M43 13L46 14M28 38C30 36 34 36 37 38M27 44C31 42 35 42 39 44M9 29L11 27',
  });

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
