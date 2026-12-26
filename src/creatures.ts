// Everything in the yard that is not a stone, as path data. Used by the page and the share images.

/** What a zombie does. Comes out of the ground at the foot of its stone. 60 by 64. */
export const handPaths = {
  skin:
    'M22 70C23 58 22 52 19 46C15 40 9 36 6 31C4 27 8 24 12 27C15 30 18 33 20 34C19 27 16 18 15 11C14 6 20 5 22 10C24 16 26 23 27 29' +
    'C27 21 27 12 28 5C29 0 35 0 35 6C35 14 35 22 35 29C37 23 39 15 41 9C43 4 49 6 47 12C46 18 43 26 42 32C44 28 47 24 50 20C53 16 58 19 56 24C53 31 48 39 45 46C42 52 41 60 42 70Z',
  bone: 'M17 14L20 13M29.5 9L33.5 9M43 13L46 14M28 38C30 36 34 36 37 38M27 44C31 42 35 42 39 44M9 29L11 27',
};

const round = (value: number) => value.toFixed(1);

/** Petals in a ring around a point. */
function ring(x: number, y: number, count: number, length: number, width: number): string {
  let path = '';
  for (let i = 0; i < count; i++) {
    const angle = (i * 2 * Math.PI) / count;
    const at = (along: number, aside: number) =>
      `${round(x + along * Math.cos(angle) - aside * Math.sin(angle))} ${round(y + along * Math.sin(angle) + aside * Math.cos(angle))}`;
    path += `M${at(2, 0)}C${at(length * 0.5, -width)} ${at(length, -width)} ${at(length, 0)}C${at(length, width)} ${at(length * 0.5, width)} ${at(2, 0)}Z`;
  }
  return path;
}

export type Flower = {
  stem: string;
  leaf: string;
  petal: string;
};

/** 40 by 60, with the ground at the bottom. */
export const flowers: Flower[] = [
  // Daisy
  {
    stem: 'M20 60C19 48 21 38 20 17',
    leaf: 'M20 50C13 49 9 44 8 37C15 39 20 43 20 50Z',
    petal: ring(20, 14, 9, 12, 3.6),
  },
  // Tulip
  {
    stem: 'M20 60C21 50 19 42 20 32',
    leaf: 'M20 59C11 52 8 42 9 31C16 38 20 48 20 59ZM21 58C28 53 31 46 31 38C25 43 21 50 21 58Z',
    petal: 'M12 16C10 26 14 32 20 32C26 32 30 26 28 16L24 21L20 13L16 21Z',
  },
  // Bluebell
  {
    stem: 'M17 60C16 44 16 30 21 21C24 16 29 16 30 21M17 41C19 34 23 33 24 37',
    leaf: 'M17 60C10 54 6 46 6 36C12 42 17 50 17 60Z',
    petal: 'M30 20C25 23 26 29 24 34L27.5 32L30 35L32.5 32L36 34C34 29 35 23 30 20ZM24 36C20 38.5 20.5 43 19.5 47L22 45.5L24 48L26 45.5L28.5 47C27.5 43 28 38.5 24 36Z',
  },
];

/** A small bird that sits, 40 by 32, with its feet at the bottom. Looks to the right. */
export const birdPaths = {
  legs: 'M19 25L18 32M23 25L23 32',
  body: 'M2 19L13 14C16 8 21 4 26 4C31 4 33 7 33.5 10L39 12L33.5 14C33 21 28 26 21 26C15 26 11 23 9 20Z',
  wing: 'M12 15C17 13 23 15 25 20C20 22 15 20 12 15ZM28.6 9.2L28.8 9.4',
};

/** The crow at rest, 100 by 80, with its feet at the bottom. Looks to the right. */
export const crowPaths = {
  legs: 'M50 58L51 78M59 57L62 78M46 79H56M57 79H68',
  body:
    'M97 23C91 17 86 14 82 12C76 5 65 5 60 12C56 18 52 21 45 24C32 29 18 39 2 57L6 61L15 58L12 64L22 61C30 64 42 64 51 61' +
    'C64 57 72 47 74 35C75 30 78 28 82 27C88 26 93 25 97 23Z',
  feathers: 'M52 30C42 35 28 44 15 58M58 36C48 44 36 51 23 56M62 44C54 51 46 55 36 57M82 19C87 20 91 21 95 22.5M75.5 13a1.3 1.3 0 1 0 0.1 0Z',
};

/** The crow in the air, 120 by 100. The wings beat around the height of the shoulder. */
export const flightPaths = {
  shoulder: 52,
  far: 'M70 50C72 34 80 18 95 4L91 17L100 12L94 26L102 23L93 38C90 44 84 50 78 53Z',
  body: 'M117 50C112 45 107 43 103 42C96 37 87 39 82 44C70 45 52 47 40 52L6 54L16 58L4 62L18 63L12 68L38 63C54 66 76 65 88 59C94 56 98 54 103 54C108 53 113 52 117 50Z',
  near: 'M80 49C74 32 58 14 34 2L41 14L24 8L35 21L18 18L32 30L18 30L36 40C44 48 54 54 64 56Z',
};
