import { ago } from './epitaph.ts';
import { caps } from './shapes.ts';
import { chooseStones, countOf, statusNames, tally, years, type Grave } from './summary.ts';
import type { Status } from './types.ts';

const paper = '#dde2da';
const stone = '#eff1ec';
const ink = '#1d2833';
const faded = '#4c5963';
const serif = '"IM Fell English", Georgia, serif';
const sans = '"Alegreya Sans", system-ui, sans-serif';
const ground = 520;

const shortCause = ({ facts, verdict }: Grave, now: Date): string => {
  switch (verdict.causes[0]) {
    case 'deprecated':
      return 'Deprecated';
    case 'retired':
      return 'Retired by its maintainers';
    case 'archived':
      return 'Repository archived';
    default:
      return `Last release ${facts.lastRelease ? ago(facts.lastRelease, now) : 'unknown'}`;
  }
};

/** Writes text as large as fits, down to a minimum size, then cuts it. */
function fitText(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, size: number, font: string) {
  let shown = text;
  let current = size;
  c.font = `${current}px ${font}`;
  while (c.measureText(shown).width > width && current > 17) c.font = `${--current}px ${font}`;
  while (c.measureText(shown).width > width && shown.length > 4) shown = `${shown.replace(/\.\.\.$/, '').slice(0, -1)}...`;
  c.fillText(shown, x, y);
}

function drawStone(c: CanvasRenderingContext2D, grave: Grave, x: number, width: number, height: number, now: Date) {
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
  fitText(c, grave.facts.name, middle, capHeight + 40, room, 36, serif);
  c.fillStyle = faded;
  fitText(c, years(grave.facts, status) ?? '', middle, capHeight + 70, room, 22, serif);
  c.fillStyle = ink;
  fitText(c, statusNames[status], middle, capHeight + 112, room, 28, serif);
  c.fillStyle = faded;
  fitText(c, shortCause(grave, now), middle, capHeight + 142, room, 20, sans);
  c.restore();
}

function drawGround(c: CanvasRenderingContext2D, width: number, height: number) {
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

const headline = (graves: Grave[]): string => {
  const troubled = (['dead', 'dying', 'zombie'] as Status[]).some((status) => countOf(graves, status) > 0);
  return troubled ? 'Here lie my dependencies' : 'No burials today';
};

export async function drawShareImage(canvas: HTMLCanvasElement, sorted: Grave[], now: Date): Promise<void> {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw images.');
  await Promise.all([document.fonts.load(`40px ${serif}`), document.fonts.load(`20px ${sans}`)]);

  const { width, height } = canvas;
  const counts = tally(sorted);
  c.textAlign = 'left';
  c.fillStyle = paper;
  c.fillRect(0, 0, width, height);
  c.fillStyle = ink;
  fitText(c, headline(sorted), 60, 104, 1080, 76, serif);
  c.fillStyle = faded;
  fitText(c, `${counts}, out of ${sorted.length}`, 62, 152, 1080, 32, sans);

  const stones = chooseStones(sorted);
  const stoneWidth = 246;
  const gap = (width - 120 - 4 * stoneWidth) / 3;
  stones.forEach((grave, i) => drawStone(c, grave, 60 + i * (stoneWidth + gap), stoneWidth, 300 - (i % 2) * 18, now));

  drawGround(c, width, height);
  c.fillStyle = ink;
  c.textAlign = 'left';
  fitText(c, 'Node Mortem', 60, 596, 400, 36, serif);
  c.fillStyle = faded;
  c.textAlign = 'right';
  fitText(c, 'yatinannam.github.io/node-mortem', width - 60, 594, 640, 24, sans);
  canvas.setAttribute('aria-label', `${headline(sorted)}: ${counts}. Shown: ${stones.map((one) => one.facts.name).join(', ')}.`);
}

export const toPng = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The image could not be made.'))), 'image/png');
  });
