import { allowsMalware, fullYears } from './classify.ts';
import { birdPaths, crowPaths, flowers, handPaths } from './creatures.ts';
import { compact } from './epitaph.ts';
import { caps, silhouette } from './shapes.ts';
import { chooseStones, headline, isPeaceful, statusNames, tally, years, type Grave } from './summary.ts';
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

/** Writes text on several lines and returns where the next one would go. */
function writeLines(c: CanvasRenderingContext2D, text: string, x: number, y: number, width: number, step: number, most: number): number {
  const lines: string[] = [''];
  // Long addresses may break after a slash.
  for (const part of text.split(/(?<=\s)|(?<=\/)(?!\/)/)) {
    const longer = `${lines.at(-1)}${part}`;
    if (c.measureText(longer.trimEnd()).width <= width || !lines.at(-1)) lines[lines.length - 1] = longer;
    else lines.push(part);
  }
  const shown = lines.slice(0, most).map((line) => line.trim());
  if (lines.length > most) shown[most - 1] = `${shown[most - 1]?.replace(/[\s.,;:]+$/, '')}...`;
  shown.forEach((line, i) => {
    let fitting = line;
    while (c.measureText(fitting).width > width && fitting.length > 4) fitting = `${fitting.replace(/\.\.\.$/, '').slice(0, -1)}...`;
    c.fillText(fitting, x, y + i * step);
  });
  return y + shown.length * step;
}

type Drawing = [path: string, line: keyof Palette, fill?: keyof Palette][];

const crow: Drawing = [[crowPaths.legs, 'ink'], [crowPaths.body, 'ink', 'feather'], [crowPaths.feathers, 'stone']];
const bird: Drawing = [[birdPaths.legs, 'ink'], [birdPaths.body, 'ink', 'stone'], [birdPaths.wing, 'ink']];
const hand: Drawing = [[handPaths.skin, 'ink', 'stone'], [handPaths.bone, 'ink']];
const flower = (kind: number): Drawing => {
  const { stem, leaf, petal } = flowers[kind % flowers.length] ?? { stem: '', leaf: '', petal: '' };
  return [[stem, 'moss'], [leaf, 'moss', 'stone'], [petal, 'madder', 'stone']];
};

/** Draws a creature or a plant with its left foot at `x` and the ground at `y`. */
function drawThing(c: CanvasRenderingContext2D, colours: Palette, thing: Drawing, x: number, y: number, height: number, scale: number) {
  c.save();
  c.translate(x, y - height * scale);
  c.scale(scale, scale);
  c.lineWidth = 1.8 / scale;
  c.lineJoin = c.lineCap = 'round';
  for (const [path, line, fill] of thing) {
    const shape = new Path2D(path);
    if (fill) {
      c.fillStyle = colours[fill];
      c.fill(shape);
    }
    c.strokeStyle = colours[line];
    c.stroke(shape);
  }
  c.restore();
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
  if (isPeaceful(graves)) return link ? `No burials today at ${link}` : 'No burials today';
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

/** An empty image, once the letters are there. */
async function begin(canvas: HTMLCanvasElement): Promise<CanvasRenderingContext2D> {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw images.');
  await Promise.all([document.fonts.load(`40px ${serif}`), document.fonts.load(`20px ${sans}`)]);
  c.textAlign = 'left';
  c.fillStyle = palettes[currentTheme()].paper;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return c;
}

function drawFoot(c: CanvasRenderingContext2D, { ink, faded }: Palette) {
  const { width } = c.canvas;
  c.fillStyle = ink;
  c.textAlign = 'left';
  fitText(c, 'Node Mortem', 60, 596, 400, 36, serif);
  c.fillStyle = faded;
  c.textAlign = 'right';
  fitText(c, 'yatinannam.github.io/node-mortem', width - 60, 594, 640, 24, sans);
}

/** Flowers along the ground and birds on the stones, for a yard without burials. */
function drawSpring(c: CanvasRenderingContext2D, colours: Palette, stones: Grave[], step: number) {
  const { width } = c.canvas;
  let seed = 5;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let x = 8; x < width - 40; x += 22 + random() * 40) {
    const place = (x + 12 - 60) % step;
    const isBetween = x < 36 || place > step - 34 || place > step * stones.length;
    // Low in front of a stone, where the last line of the writing is not far.
    drawThing(c, colours, flower(Math.floor(random() * 3)), x, ground, 60, isBetween ? 0.9 + random() * 0.4 : 0.5 + random() * 0.22);
  }
  stones.forEach(({ verdict: { status } }, i) => {
    // The lower stones leave room for a bird below the row in the back.
    if (i % 2) drawThing(c, colours, bird, 60 + i * step + (i === 1 ? 160 : 60), ground - 244 + (status === 'alive' ? 8 : 5), 32, 1.1);
  });
}

const titles: Record<Status, (name: string) => string> = {
  dead: (name) => `Here lies ${name}`,
  dying: (name) => `${name} is dying`,
  zombie: (name) => `${name} still walks`,
  alive: (name) => `${name} is alive`,
  unmarked: (name) => name,
};

/** What the obituary of one package says besides its cause. */
function obituary({ facts, verdict: { status }, use }: Grave): string[] {
  const count = facts.weeklyDownloads;
  const names = use.slice(0, 3).map((option) => (typeof option === 'string' ? option : option.text));
  const heirs = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return [
    count ? `${status === 'dead' ? 'Still downloaded' : 'Downloaded'} ${compact(count)} times last week.` : '',
    heirs && (status === 'dead' || status === 'dying') ? `Survived by ${heirs}.` : '',
  ].filter(Boolean);
}

/** One headstone, large, with its obituary beside it. */
export async function drawStoneImage(canvas: HTMLCanvasElement, grave: Grave, now: Date): Promise<void> {
  const c = await begin(canvas);
  const { width, height } = canvas;
  const colours = palettes[currentTheme()];
  const { facts, verdict: { status }, epitaph } = grave;
  const scale = 1.62;

  c.save();
  c.translate(72, ground);
  c.scale(scale, scale);
  c.translate(0, -ground);
  drawStone(c, colours, grave, 0, 246, 268, now);
  c.restore();
  if (status === 'dead') drawThing(c, colours, crow, 292, ground - 268 * scale + 5, 80, 0.95);
  if (status === 'zombie') drawThing(c, colours, hand, 392, ground + 8, 70, 1.3);
  if (status === 'alive' && !allowsMalware(facts)) {
    for (const [i, x] of [28, 420, 470].entries()) drawThing(c, colours, flower(i), x, ground, 60, 1.7 - i * 0.2);
  }
  drawGround(c, colours, width, height);

  const [left, room] = [550, 590];
  const words = titles[status](facts.name);
  c.textAlign = 'left';
  c.fillStyle = colours.ink;
  fitText(c, words, left, 176, room, 68, serif);
  c.font = `32px ${sans}`;
  let y = writeLines(c, epitaph.cause, left, 236, room, 41, 4);
  c.font = `700 32px ${sans}`;
  for (const line of obituary(grave)) y = writeLines(c, line, left, y + 14, room, 41, 2);
  drawFoot(c, colours);
  canvas.setAttribute('aria-label', [`${words}.`, `${statusNames[status]}.`, epitaph.cause, ...obituary(grave)].join(' '));
}

export async function drawShareImage(
  canvas: HTMLCanvasElement,
  graves: Grave[],
  now: Date,
  link?: string,
): Promise<void> {
  const c = await begin(canvas);
  const { width, height } = canvas;
  const colours = palettes[currentTheme()];
  const { paper, ink } = colours;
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

  if (isPeaceful(graves)) drawSpring(c, colours, stones, stoneWidth + gap);
  drawGround(c, colours, width, height);
  drawFoot(c, colours);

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
