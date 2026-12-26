// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { palettes } from '../src/theme.ts';

const root = document.documentElement;
const style = readFileSync('src/style.css', 'utf8');
/** Both colours of a token in the style sheet. */
const token = (name: string) => {
  const [, day, night] = new RegExp(`--${name}: light-dark\\((#\\w+), (#\\w+)\\);`).exec(style) ?? [];
  return { day: day!, night: night! };
};

let isDark = false;
let systemChanged: (event: { matches: boolean }) => void;
let clock = 0;
let contexts: FakeAudio[] = [];

/** Counts the sounds that start. Browsers keep it suspended until the visitor has pressed something. */
class FakeAudio {
  static state = 'running';
  state = FakeAudio.state;
  currentTime = 0;
  sampleRate = 10;
  destination = {};
  started = 0;
  allow = () => {};
  constructor() {
    contexts.push(this);
  }
  #node = () => {
    const ramp = { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
    const node = { gain: ramp, frequency: ramp, Q: ramp, connect: (next: unknown) => next, start: () => this.started++, stop() {} };
    return node;
  };
  createGain = this.#node;
  createOscillator = this.#node;
  createBiquadFilter = this.#node;
  createBufferSource = this.#node;
  createBuffer = (_: number, length: number) => ({ getChannelData: () => new Float32Array(length) });
  resume = () => new Promise<void>((resolve) => (this.allow = resolve));
  suspend = async () => void (this.state = 'suspended');
}

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  isDark = false;
  clock = 1000;
  contexts = [];
  FakeAudio.state = 'running';
  vi.stubGlobal('AudioContext', FakeAudio);
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('dark') ? isDark : true;
    },
    addEventListener: (_: string, listener: typeof systemChanged) => {
      if (query.includes('dark')) systemChanged = listener;
    },
  }));
  document.head.innerHTML = '<meta name="theme-color" content="#dde2da" />';
  document.body.innerHTML = '<button data-switch="night"></button><button data-switch="sound"></button><button data-switch="night"></button>';
});

/** What happens before the first paint. */
const firstPaint = () => (0, eval)(readFileSync('public/theme.js', 'utf8'));
async function open(): Promise<void> {
  firstPaint();
  (await import('../src/switches.ts')).setUpSwitches();
}
const pressed = (kind: string) => [...document.querySelectorAll(`[data-switch=${kind}]`)].map((button) => button.getAttribute('aria-pressed'));
const press = (kind: string) => document.querySelector<HTMLButtonElement>(`[data-switch=${kind}]`)!.click();

describe('colours', () => {
  it('are the same in the style sheet and in the share image', () => {
    for (const name of ['paper', 'stone', 'ink', 'faded', 'madder', 'moss', 'feather'] as const) {
      expect(token(name), name).toEqual({ day: palettes.day[name], night: palettes.night[name] });
    }
  });

  it('can be read by day and by night', () => {
    const light = (hex: string) => {
      const full = hex.length === 4 ? hex.replace(/\w/g, '$&$&') : hex;
      const [r, g, b] = [1, 3, 5].map((at) => {
        const value = parseInt(full.slice(at, at + 2), 16) / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      }) as [number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [low, high] = [light(a), light(b)].sort((x, y) => x - y) as [number, number];
      return (high + 0.05) / (low + 0.05);
    };
    for (const theme of ['day', 'night'] as const) {
      for (const ground of ['paper', 'stone']) {
        for (const text of ['ink', 'faded', 'madder', 'moss']) {
          expect(contrast(token(text)[theme], token(ground)[theme]), `${text} on ${ground} by ${theme}`).toBeGreaterThan(4.5);
        }
      }
      expect(contrast(token('hint')[theme], token('field')[theme]), `hint by ${theme}`).toBeGreaterThan(4.5);
    }
  });
});

describe('night', () => {
  it('follows the system until the visitor chooses', async () => {
    isDark = true;
    await open();
    expect(root.dataset.theme).toBe('night');
    expect(pressed('night')).toEqual(['true', 'true']);
    expect(document.querySelector('meta')?.content).toBe(palettes.night.paper);
    systemChanged({ matches: false });
    expect(root.dataset.theme).toBe('day');
    expect(pressed('night')).toEqual(['false', 'false']);
    press('night');
    systemChanged({ matches: false });
    expect(root.dataset.theme).toBe('night');
  });

  it('is remembered, and there before the first paint', async () => {
    await open();
    press('night');
    expect(root.dataset.theme).toBe('night');
    delete root.dataset.theme;
    firstPaint();
    expect(root.dataset.theme).toBe('night');
    localStorage.setItem('node-mortem-theme', 'nonsense');
    firstPaint();
    expect(root.dataset.theme).toBe('day');
  });

  it('works when the browser blocks storage', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    });
    await open();
    press('night');
    press('sound');
    expect(root.dataset.theme).toBe('night');
    expect(pressed('sound')).toEqual(['true']);
  });
});

describe('sound', () => {
  it('stays off, and loads nothing, until it is asked for', async () => {
    await open();
    press('night');
    (await import('../src/sound.ts')).play('bell');
    expect(contexts).toEqual([]);
    expect(pressed('sound')).toEqual(['false']);
  });

  it('answers at once when switched on, is remembered, and stops when switched off', async () => {
    await open();
    press('sound');
    expect(contexts[0]?.started).toBeGreaterThan(0);
    expect(localStorage.getItem('node-mortem-sound')).toBe('on');
    press('sound');
    expect(contexts[0]?.state).toBe('suspended');
    const before = contexts[0]?.started;
    (await import('../src/sound.ts')).play('stone');
    expect(contexts[0]?.started).toBe(before);
    expect(localStorage.getItem('node-mortem-sound')).toBe('off');
  });

  it('never plays a sound late, after the browser held it back', async () => {
    localStorage.setItem('node-mortem-sound', 'on');
    FakeAudio.state = 'suspended';
    const { play } = await import('../src/sound.ts');
    play('bell');
    clock += 5000;
    contexts[0]?.allow();
    await Promise.resolve();
    expect(contexts[0]?.started).toBe(0);
    play('stone');
    clock += 50;
    contexts[0]?.allow();
    await Promise.resolve();
    expect(contexts[0]?.started).toBeGreaterThan(0);
  });

  it('does not pile up when keys are held down', async () => {
    localStorage.setItem('node-mortem-sound', 'on');
    const { play } = await import('../src/sound.ts');
    play('stone');
    const once = contexts[0]!.started;
    clock += 30;
    play('stone');
    expect(contexts[0]?.started).toBe(once);
    clock += 200;
    play('stone');
    expect(contexts[0]?.started).toBe(2 * once);
  });
});

describe('weather', () => {
  const at = async (day: string, address = 'https://example.com/') => {
    vi.resetModules();
    (window as unknown as { happyDOM: { setURL(url: string): void } }).happyDOM.setURL(address);
    vi.useFakeTimers({ now: new Date(`${day}T12:00:00`), toFake: ['Date'] });
    delete root.dataset.weather;
    document.body.innerHTML = '<button data-switch="weather"></button><button data-switch="night"></button>';
    const weather = await import('../src/weather.ts');
    weather.showWeather();
    await open();
    vi.useRealTimers();
    return weather;
  };
  const button = () => document.querySelector<HTMLButtonElement>('[data-switch=weather]')!;

  it.each([
    ['2026-11-30', undefined],
    ['2026-12-01', 'snow'],
    ['2028-02-29', 'snow'],
    ['2027-03-01', undefined],
    ['2026-10-23', undefined],
    ['2026-10-24', 'fog'],
    ['2026-11-02', 'fog'],
    ['2026-11-03', undefined],
  ])('on %s is %s', async (day, expected) => {
    await at(day);
    expect(root.dataset.weather).toBe(expected);
    expect(button().hidden).toBe(!expected);
  });

  it('can be switched off, for that season only', async () => {
    await at('2026-12-24');
    expect(button().textContent).toBe('Snow');
    expect(pressed('weather')).toEqual(['true']);
    press('weather');
    expect(root.dataset.weather).toBeUndefined();
    expect(pressed('weather')).toEqual(['false']);
    await at('2027-01-10');
    expect(root.dataset.weather).toBeUndefined();
    expect(button().hidden).toBe(false);
    await at('2027-10-31');
    expect(root.dataset.weather).toBe('fog');
    expect(button().textContent).toBe('Fog');
  });

  it('can be seen on any day with an address', async () => {
    await at('2026-06-01', 'https://example.com/?season=fog');
    expect(root.dataset.weather).toBe('fog');
    await at('2026-06-01', 'https://example.com/?season=frogs');
    expect(root.dataset.weather).toBeUndefined();
  });

  it('lays snow on the stones in winter only', async () => {
    await at('2026-12-24');
    expect((await import('../src/stone.ts')).miniature('dead').querySelector('.snow')).not.toBeNull();
    await at('2026-06-01');
    expect((await import('../src/stone.ts')).miniature('dead').querySelector('.snow')).toBeNull();
  });
});
