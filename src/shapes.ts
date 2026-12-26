import type { Status } from './types.ts';

/** Line art for the top of a stone, drawn 300 units wide. Used by the page and the share image. */
export interface Cap {
  height: number;
  /** Spans 0 to 300 and is open at the bottom, where the body of the stone begins. */
  outline: string;
  /** Engraved lines. */
  lines: string;
  /** Solid ink. */
  solid: string;
}

const wing =
  'M132 58C118 36 92 38 72 54C86 52 92 56 95 61C102 58 106 62 108 67C114 64 119 66 123 71C127 68 131 67 134 67' +
  'M124 56C114 46 102 46 92 50M126 62C119 57 112 56 106 58';
const mirror = (path: string) =>
  path.replace(/([\d.]+) ([\d.]+)/g, (_, x: string, y: string) => `${300 - Number(x)} ${y}`);

export const caps: Record<Status, Cap> = {
  // Round-shouldered stone with a winged skull.
  dead: {
    height: 90,
    outline: 'M0 90V86C0 34 66 1 150 1C234 1 300 34 300 86V90',
    lines:
      `${wing}${mirror(wing)}M134 60C131 40 139 31 150 31C161 31 169 40 166 60C166 66 162 68 160 70V79H140V70C138 68 134 66 134 60Z` +
      'M145 73V79M150 73V79M155 73V79',
    solid:
      'M139 56C139 52 141 50 144 50C147 50 148 53 147 57C146 60 140 60 139 56ZM161 56C161 52 159 50 156 50C153 50 152 53 153 57C154 60 160 60 161 56ZM150 61L147 67H153Z',
  },
  // Broken stone with a crack and an hourglass that has nearly run out.
  dying: {
    height: 90,
    outline: 'M0 90V44C0 20 52 5 122 2L138 17L158 11L176 33L198 29L220 55L252 52L300 82V90',
    lines:
      'M176 33L168 50L181 64L173 90M181 64L194 72M80 26H112M80 82H112M84 26C84 42 94 48 95 54C94 60 84 66 84 82M108 26C108 42 98 48 97 54C98 60 108 66 108 82M96 56V74',
    solid: 'M86 82C88 74 92 72 96 71C100 72 104 74 106 82ZM93 47C94 50 95 52 96 53C97 52 98 50 99 47Z',
  },
  // Shouldered stone with a snuffed candle.
  zombie: {
    height: 90,
    outline:
      'M0 90V54C0 42 10 37 26 37H44C52 37 56 35 58 29C66 10 104 1 150 1C196 1 234 10 242 29C244 35 248 37 256 37H274C290 37 300 42 300 54V90',
    lines:
      'M143 82V48C146 45 154 45 157 48V82M132 82H168M137 86H163M150 46V40M150 36C144 31 156 27 150 21C146 17 150 14 152 12M157 54C160 56 160 61 157 63',
    solid: 'M148.6 40H151.4V46.5H148.6Z',
  },
  // Low plain marker with a living sprig.
  alive: {
    height: 52,
    outline: 'M0 52V26L16 9H284L300 26V52',
    lines:
      'M108 34C130 40 170 40 194 26M126 37C122 28 114 26 110 27C112 34 118 38 126 37ZM146 38.5C144 28 136 24 131 24C132 32 138 38 146 38.5ZM166 36C168 26 162 20 156 18C155 27 158 33 166 36ZM140 38C144 46 152 48 158 46C154 40 148 38 140 38ZM162 37C168 44 176 44 181 41C176 36 169 35 162 37Z',
    solid: '',
  },
  // Rough unworked stone.
  unmarked: {
    height: 52,
    outline: 'M0 52C3 38 10 30 26 26C40 14 62 20 84 12C108 4 132 14 158 8C186 3 206 14 232 14C254 16 266 26 280 30C292 36 298 42 300 52',
    lines: 'M60 34C66 30 74 32 80 30M196 30C206 26 214 30 224 28M130 26C138 24 144 26 150 25',
    solid: '',
  },
};

export interface Silhouette {
  width: 300;
  height: number;
  /** A closed outline of the whole stone. */
  path: string;
}

/** A whole stone without its writing, for the plan, the legend and the share image. */
export function silhouette(status: Status): Silhouette {
  const { height, outline } = caps[status];
  const isLow = status === 'alive' || status === 'unmarked';
  const total = height + (isLow ? 90 : 210);
  return { width: 300, height: total, path: `${outline}V${total}H0Z` };
}
