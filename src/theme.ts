import { recall, remember } from './memory.ts';

export type Theme = 'day' | 'night';

/** The colours of the style sheet, for the share image and the browser bar. A test keeps both the same. */
export const palettes = {
  day: { paper: '#dde2da', stone: '#eff1ec', ink: '#1d2833', faded: '#4c5963', madder: '#7a2b3b', moss: '#3f5c3b', feather: '#1d2833' },
  night: { paper: '#1b2632', stone: '#293643', ink: '#dbe2d8', faded: '#a3b1b3', madder: '#ec9a96', moss: '#a5c795', feather: '#121b25' },
} as const satisfies Record<Theme, Record<string, string>>;

export type Palette = (typeof palettes)[Theme];

const root = document.documentElement;

export const currentTheme = (): Theme => (root.dataset.theme === 'night' ? 'night' : 'day');

export function setTheme(theme: Theme): void {
  // Without this, buttons fade to their new colours while everything else has already changed.
  root.classList.add('is-switching');
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', palettes[theme].paper);
  void root.offsetWidth;
  root.classList.remove('is-switching');
}

/** Follows the system until the visitor chooses. `changed` runs after every change that came from the system. */
export function followSystem(changed: () => void): void {
  setTheme(currentTheme());
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ({ matches }) => {
    if (recall('theme')) return;
    setTheme(matches ? 'night' : 'day');
    changed();
  });
}

export function chooseTheme(theme: Theme): void {
  remember('theme', theme);
  setTheme(theme);
}
