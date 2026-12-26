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
  /** What lies on top in winter. */
  snow: string;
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
    snow: 'M38 30C46 14 70 2 96 -2C114 -5 132 -6 150 -6C168 -6 186 -5 204 -2C230 2 254 14 262 30C256 32 250 24 244 24C236 24 232 30 224 26C216 20 208 14 198 17C188 20 184 14 174 12C162 9 154 15 144 13C134 11 128 8 116 12C106 16 102 22 92 19C84 16 78 20 70 25C62 30 56 24 50 27C46 30 42 34 38 30Z',
  },
  // Broken stone with a crack and an hourglass that has nearly run out.
  dying: {
    height: 90,
    outline: 'M0 90V44C0 20 52 5 122 2L138 17L158 11L176 33L198 29L220 55L252 52L300 82V90',
    lines:
      'M176 33L168 50L181 64L173 90M181 64L194 72M80 26H112M80 82H112M84 26C84 42 94 48 95 54C94 60 84 66 84 82M108 26C108 42 98 48 97 54C98 60 108 66 108 82M96 56V74',
    solid: 'M86 82C88 74 92 72 96 71C100 72 104 74 106 82ZM93 47C94 50 95 52 96 53C97 52 98 50 99 47Z',
    snow: 'M6 34C14 14 60 -2 122 -5C127 -5 130 2 126 6C120 12 112 8 104 11C94 15 88 10 78 14C68 18 60 17 50 22C40 28 32 24 24 31C18 36 8 40 6 34ZM140 16C146 10 154 5 160 8C164 11 160 16 154 16C150 18 142 20 140 16ZM179 33C186 26 196 23 200 28C202 32 196 35 190 35C186 37 180 37 179 33ZM222 55C230 47 246 45 256 52C262 57 256 60 248 58C240 57 226 62 222 55Z',
  },
  // Shouldered stone with a snuffed candle.
  zombie: {
    height: 90,
    outline:
      'M0 90V54C0 42 10 37 26 37H44C52 37 56 35 58 29C66 10 104 1 150 1C196 1 234 10 242 29C244 35 248 37 256 37H274C290 37 300 42 300 54V90',
    lines:
      'M143 82V48C146 45 154 45 157 48V82M132 82H168M137 86H163M150 46V40M150 36C144 31 156 27 150 21C146 17 150 14 152 12M157 54C160 56 160 61 157 63',
    solid: 'M148.6 40H151.4V46.5H148.6Z',
    snow: 'M70 16C84 2 116 -6 150 -6C184 -6 216 2 230 16C226 22 218 15 210 16C202 18 198 13 188 12C178 11 172 14 162 11C152 8 144 13 134 12C124 10 118 13 108 14C98 16 94 14 86 19C80 23 72 22 70 16ZM4 46C8 34 18 31 28 31C38 30 48 32 50 36C50 41 42 40 34 42C26 45 20 42 14 48C10 52 4 52 4 46ZM296 46C292 34 282 31 272 31C262 30 252 32 250 36C250 41 258 40 266 42C274 45 280 42 286 48C290 52 296 52 296 46Z',
  },
  // Low plain marker with a living sprig.
  alive: {
    height: 52,
    outline: 'M0 52V26L16 9H284L300 26V52',
    lines:
      'M108 34C130 40 170 40 194 26M126 37C122 28 114 26 110 27C112 34 118 38 126 37ZM146 38.5C144 28 136 24 131 24C132 32 138 38 146 38.5ZM166 36C168 26 162 20 156 18C155 27 158 33 166 36ZM140 38C144 46 152 48 158 46C154 40 148 38 140 38ZM162 37C168 44 176 44 181 41C176 36 169 35 162 37Z',
    solid: '',
    snow: 'M8 14C14 4 26 2 40 3C80 -1 110 4 150 1C190 -1 230 4 262 2C276 1 288 5 292 14C290 20 282 15 274 16C262 19 252 13 238 15C222 18 210 13 196 14C180 16 168 12 150 15C134 18 122 13 106 14C90 16 78 19 62 15C48 12 38 18 26 17C18 16 10 20 8 14Z',
  },
  // Rough unworked stone.
  unmarked: {
    height: 52,
    outline: 'M0 52C3 38 10 30 26 26C40 14 62 20 84 12C108 4 132 14 158 8C186 3 206 14 232 14C254 16 266 26 280 30C292 36 298 42 300 52',
    lines: 'M60 34C66 30 74 32 80 30M196 30C206 26 214 30 224 28M130 26C138 24 144 26 150 25',
    solid: '',
    snow: 'M18 28C30 10 60 14 84 6C108 -2 132 8 158 2C186 -3 206 8 234 8C254 10 268 20 278 28C274 33 262 26 250 23C238 20 228 23 214 19C200 15 188 14 174 15C160 17 148 20 134 17C118 13 104 17 92 20C78 25 66 22 54 25C42 27 28 35 18 28Z',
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
