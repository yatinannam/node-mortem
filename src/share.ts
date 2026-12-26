import { fullYears } from './classify.ts';
import { caps, silhouette } from './shapes.ts';
import { chooseStones, countOf, headline, statusNames, tally, years, type Grave } from './summary.ts';
import { currentTheme, palettes, type Palette } from './theme.ts';
import type { Cause, Status } from './types.ts';

const serif = '"IM Fell English", Georgia, serif';
const sans = '"Alegreya Sans", system-ui, sans-serif';
const ground = 520;

const statusColour: Record<Status, keyof Palette> = { dead: 'madder', dying: 'madder', zombie: 'ink', unmarked: 'ink', alive: 'moss' };

const shortCauses: Partial<Record<Cause, string>> = {
  malware: 'Malware',
  removed: 'Removed by npm',
  deprecated: 'Deprecated',
  retired: 'Retired',
  archived: 'Archived',
};

function shortCause({ facts, verdict }: Grave, now: Date): string {
  const known = verdict.causes[0] && shortCauses[verdict.causes[0]];
  if (known) return known;
  if (verdict.status === 'alive' || !facts.lastRelease) return 'Recent releases';
  return `Quiet for ${fullYears(facts.lastRelease, now)} years`;
}

/** Writes text as large as fits, down to a minimum size, then cuts it. */
function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size: number, font: string) {
  let shown = text;
  let current = size;
  c.font = `${current}px ${font}`;
  while (c.measureText(shown).width > width && current > 17) c.font = `${--current}px ${font}`;
  while (c.measureText(shown).width > width && shown.length > 4) shown = `${shown.replace(/\.\.\.$/, '').slice(0, -1)}...`;
  c.fillText(shown, x, y);
}

function drawStone(c: CanvasRenderingContext2D, colours: Palette, grave: Grave, x: number, width: number, height: number, now: Date) {
  const { stone, ink, faded } = colours;
  const { status } = grave.verdict;
  const cap = caps[status];
  const scale = width / 300;
  const capHeight = cap.height * scale;
  const top = ground - height;

  c.save();
  c.translate(x, top);
  if (status === 'dying') {
    c.translate(width / 2, height);
    c.rotate(-0.03);
    c.translate(-width / 2, -height);
  }
  c.fillStyle = stone;
  c.strokeStyle = ink;
  c.fillRect(0, capHeight - 1, width, height - capHeight + 12);
  c.lineWidth = 2.5;
  c.beginPath();
  for (const side of [0, width]) {
    c.moveTo(side, capHeight - 1);
    c.lineTo(side, height + 12);
  }
  c.stroke();

  c.save();
  c.scale(scale, scale);
  c.lineWidth = 2.5 / scale;
  c.fill(new Path2D(cap.outline));
  c.stroke(new Path2D(cap.outline));
  c.lineWidth = 1.5;
  c.stroke(new Path2D(cap.lines));
  c.fillStyle = ink;
  c.fill(new Path2D(cap.solid));
  c.restore();

  c.textAlign = 'center';
  const middle = width / 2;
  const room = width - 28;
  c.fillStyle = ink;
  fitText(c, grave.facts.name, middle, capHeight + 34, room, 36, serif);
  c.fillStyle = faded;
  fitText(c, years(grave.facts, status) ?? '', middle, capHeight + 61, room, 22, serif);
  c.fillStyle = colours[statusColour[status]];
  fitText(c, statusNames[status], middle, capHeight + 98, room, 30, serif);
  c.fillStyle = ink;
  fitText(c, shortCause(grave, now), middle, capHeight + 130, room, 24, sans);
  c.restore();
}

function drawGround(c: CanvasRenderingContext2D, { paper, ink }: Palette, width: number, height: number) {
  c.fillStyle = paper;
  c.fillRect(0, ground, width, height - ground);
  c.strokeStyle = ink;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, ground);
  c.lineTo(width, ground);
  c.stroke();
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.lineWidth = 1.4;
  c.beginPath();
  for (let x = 6; x < width; x += 18 + random() * 26) {
    for (const lean of [-6, 1, 7]) {
      c.moveTo(x + lean / 2, ground);
      c.quadraticCurveTo(x + lean / 2, ground - 8, x + lean * 1.4, ground - 9 - random() * 9);
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let x = random() * 60; x < width; x += 60 + random() * 90) {
      c.moveTo(x, ground + 9 + row * 8);
      c.lineTo(x + 50 - row * 14, ground + 9 + row * 8);
    }
  }
  c.stroke();
}

function title(graves: Grave[], link: string | undefined): string {
  const troubled = (['dead', 'dying', 'zombie'] as Status[]).some((status) => countOf(graves, status) > 0);
  if (!troubled) return link ? `No burials today at ${link}` : 'No burials today';
  return link ? `Here lie the dependencies of ${link}` : 'Here lie my dependencies';
}

/** Every package as a small shape behind the four large stones. Shapes only, so no private name shows. */
function drawRidge(
  c: CanvasRenderingContext2D,
  { stone, ink, madder }: Palette,
  graves: Grave[],
  base: number,
  left: number,
  width: number,
) {
  const step = Math.min(46, width / graves.length);
  const size = Math.max(3, step * 0.78);
  c.lineWidth = 1.5;
  c.strokeStyle = ink;
  c.beginPath();
  c.moveTo(0, base);
  c.lineTo(c.canvas.width, base);
  c.stroke();
  graves.forEach(({ verdict: { status } }, i) => {
    const { width: full, height, path } = silhouette(status);
    const scale = size / full;
    c.save();
    c.translate(left + i * step, base - height * scale);
    c.scale(scale, scale);
    c.lineWidth = 1.5 / scale;
    c.fillStyle = status === 'dead' ? ink : stone;
    c.strokeStyle = status === 'dying' ? madder : ink;
    c.setLineDash(status === 'unmarked' ? [3 / scale, 3 / scale] : []);
    const shape = new Path2D(path);
    c.fill(shape);
    c.stroke(shape);
    c.restore();
  });
}

export async function drawShareImage(
  canvas: HTMLCanvasElement,
  graves: Grave[],
  now: Date,
  link?: string,
): Promise<void> {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw images.');
  await Promise.all([document.fonts.load(`40px ${serif}`), document.fonts.load(`20px ${sans}`)]);

  const { width, height } = canvas;
  const colours = palettes[currentTheme()];
  const { paper, ink, faded } = colours;
  c.textAlign = 'left';
  c.fillStyle = paper;
  c.fillRect(0, 0, width, height);
  c.fillStyle = ink;
  fitText(c, title(graves, link), 60, 88, 1080, 70, serif);
  fitText(c, `${tally(graves)}, out of ${graves.length}`, 62, 142, 1076, 42, sans);

  drawRidge(c, colours, graves, 236, 60, 1080);
  c.fillStyle = paper;
  c.fillRect(0, 237, width, ground - 237);

  const stones = chooseStones(graves);
  const stoneWidth = 246;
  const gap = (width - 120 - 4 * stoneWidth) / 3;
  stones.forEach((grave, i) => drawStone(c, colours, grave, 60 + i * (stoneWidth + gap), stoneWidth, 256 - (i % 2) * 12, now));

  drawGround(c, colours, width, height);
  c.fillStyle = ink;
  c.textAlign = 'left';
  fitText(c, 'Node Mortem', 60, 596, 400, 36, serif);
  c.fillStyle = faded;
  c.textAlign = 'right';
  fitText(c, 'yatinannam.github.io/node-mortem', width - 60, 594, 640, 24, sans);

  const shown = stones.map((grave) => {
    const { facts, verdict } = grave;
    return `${facts.name}, ${statusNames[verdict.status].toLowerCase()}, ${shortCause(grave, now).toLowerCase()}`;
  });
  canvas.setAttribute('aria-label', `${title(graves, link)}. ${headline(graves)}, out of ${graves.length}. Shown: ${shown.join('; ')}.`);
}

export const toPng = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image could not be made.'))), 'image/png');
  });
