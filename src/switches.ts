import { svg } from './dom.ts';
import { reveal } from './motion.ts';
import { isSoundOn, play, setSound } from './sound.ts';
import { chooseTheme, currentTheme, followSystem } from './theme.ts';

const rays = [0, 45, 90, 135, 180, 225, 270, 315]
  .map((angle) => {
    const [x, y] = [Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)];
    return `M${(12 + x * 7.2).toFixed(1)} ${(12 + y * 7.2).toFixed(1)}L${(12 + x * 10).toFixed(1)} ${(12 + y * 10).toFixed(1)}`;
  })
  .join('');

const pictures = {
  night: () =>
    svg('0 0 24 24', 'icon', {
      sun: `M16.6 12a4.6 4.6 0 1 1-9.2 0a4.6 4.6 0 1 1 9.2 0z${rays}`,
      moon: 'M14.5 3.2A9 9 0 1 0 20.8 14.5A7.4 7.4 0 0 1 14.5 3.2z',
    }),
  sound: () =>
    svg('0 0 24 24', 'icon', {
      bell: 'M12 4.2C8.6 4.2 7.2 6.8 7.2 9.8C7.2 13.6 6 15.2 4.6 16.6H19.4C18 15.2 16.8 13.6 16.8 9.8C16.8 6.8 15.4 4.2 12 4.2zM12 4.2V2.4M10 19.2a2.1 2.1 0 0 0 4 0',
      ringing: 'M3.6 6.6C2.8 8.4 2.6 10.2 2.9 12M20.4 6.6C21.2 8.4 21.4 10.2 21.1 12',
      silent: 'M3.5 3.5L20.5 20.5',
    }),
};

/** The switches for night and sound. They are on the page more than once, so all copies change together. */
export function setUpSwitches(): void {
  const all = [...document.querySelectorAll<HTMLButtonElement>('[data-switch]')];
  const update = () => {
    for (const button of all) {
      const isPressed = button.dataset.switch === 'night' ? currentTheme() === 'night' : isSoundOn();
      button.setAttribute('aria-pressed', String(isPressed));
    }
  };
  for (const button of all) {
    const kind = button.dataset.switch as keyof typeof pictures;
    button.prepend(pictures[kind]());
    button.addEventListener('click', () => {
      if (kind === 'sound') {
        setSound(!isSoundOn());
        play('bell');
        update();
        return;
      }
      const next = currentTheme() === 'night' ? 'day' : 'night';
      play(next === 'night' ? 'owl' : 'bird');
      reveal(button, () => {
        chooseTheme(next);
        update();
      });
    });
  }
  followSystem(update);
  update();
}
