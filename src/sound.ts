import { recall, remember } from './memory.ts';

/** Writes one sound into `out`, starting at `at` seconds. */
type Sound = (audio: BaseAudioContext, out: AudioNode, at: number) => void;

/** A gain that glides through the given points: [seconds from the start, level]. Rises evenly, dies away like a bell. */
function envelope(audio: BaseAudioContext, out: AudioNode, at: number, points: [time: number, level: number][]): GainNode {
  const gain = audio.createGain();
  let before = 0.0001;
  gain.gain.setValueAtTime(before, at);
  for (const [time, level] of points) {
    if (level > before) gain.gain.linearRampToValueAtTime(level, at + time);
    else gain.gain.exponentialRampToValueAtTime(level, at + time);
    before = level;
  }
  gain.connect(out);
  return gain;
}

function tone(
  audio: BaseAudioContext,
  out: AudioNode,
  at: number,
  [from, to]: [from: number, to: number],
  length: number,
  points: [number, number][],
  type: OscillatorType = 'sine',
): void {
  const oscillator = audio.createOscillator();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, at);
  oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
  oscillator.connect(envelope(audio, out, at, points));
  oscillator.start(at);
  oscillator.stop(at + length);
}

function noise(
  audio: BaseAudioContext,
  out: AudioNode,
  at: number,
  filter: { type: BiquadFilterType; q: number; frequencies: [time: number, hertz: number][] },
  length: number,
  points: [number, number][],
): void {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const shape = audio.createBiquadFilter();
  shape.type = filter.type;
  shape.Q.value = filter.q;
  const [first, ...rest] = filter.frequencies;
  if (first) shape.frequency.setValueAtTime(first[1], at);
  for (const [time, hertz] of rest) shape.frequency.exponentialRampToValueAtTime(hertz, at + time);
  source.connect(shape).connect(envelope(audio, out, at, points));
  source.start(at);
}

/** Partials of a church bell: how high above the strike note, how loud, and how many seconds they last. */
const partials = [
  [0.5, 0.2, 5],
  [1, 0.26, 3.6],
  [1.19, 0.16, 2.8],
  [1.5, 0.09, 2],
  [2, 0.15, 1.7],
  [2.52, 0.07, 1.1],
  [3.01, 0.05, 0.8],
  [4.17, 0.04, 0.5],
] as const;

/** Every sound is made on the spot, so there are no files to load. */
export const sounds = {
  /** One toll, when there are dead to bury. */
  bell(audio, out, at) {
    for (const [height, level, length] of partials) {
      tone(audio, out, at, [196 * height, 195.4 * height], length, [[0.006, level], [length, 0.0001]]);
    }
    noise(audio, out, at, { type: 'bandpass', q: 1.5, frequencies: [[0, 1800]] }, 0.06, [[0.002, 0.12], [0.06, 0.0001]]);
  },
  /** A headstone set down. */
  stone(audio, out, at) {
    noise(audio, out, at, { type: 'lowpass', q: 0.8, frequencies: [[0, 900], [0.12, 260]] }, 0.14, [[0.02, 0.22], [0.08, 0.1], [0.14, 0.0001]]);
    tone(audio, out, at + 0.05, [92, 46], 0.2, [[0.008, 0.5], [0.2, 0.0001]]);
  },
  /** The large stone going down: three falls of earth. */
  earth(audio, out, at) {
    for (const [delay, level] of [[0, 0.9], [0.13, 0.65], [0.25, 0.4]] as const) {
      noise(audio, out, at + delay, { type: 'bandpass', q: 0.6, frequencies: [[0, 1100], [0.2, 300]] }, 0.22, [[0.015, level], [0.22, 0.0001]]);
    }
    tone(audio, out, at + 0.3, [70, 40], 0.25, [[0.01, 0.4], [0.25, 0.0001]]);
  },
  /** The gust in the willow. */
  wind(audio, out, at) {
    noise(audio, out, at, { type: 'bandpass', q: 1.4, frequencies: [[0, 280], [1.1, 720], [2.2, 380], [4, 240]] }, 4, [[0.9, 0.5], [1.9, 0.28], [2.5, 0.4], [4, 0.001]]);
  },
  /** Night falls. */
  owl(audio, out, at) {
    for (const [delay, length, level] of [[0, 0.34, 0.24], [0.52, 0.16, 0.16], [0.74, 0.5, 0.26]] as const) {
      const points: [number, number][] = [[0.05, level], [length * 0.7, level * 0.8], [length, 0.0001]];
      tone(audio, out, at + delay, [372, 338], length, points);
      tone(audio, out, at + delay, [744, 676], length, points.map(([time, height]) => [time, height * 0.12]));
    }
  },
  /** Two caws, while the crow leaves its stone. */
  crow(audio, out, at) {
    const throat = audio.createBiquadFilter();
    throat.type = 'bandpass';
    throat.frequency.setValueAtTime(1250, at);
    throat.Q.value = 1.1;
    throat.connect(out);
    for (const [delay, length] of [[0, 0.3], [0.42, 0.36]] as const) {
      const points: [number, number][] = [[0.04, 0.3], [length * 0.6, 0.22], [length, 0.0001]];
      // Two rough voices that do not quite agree.
      tone(audio, throat, at + delay, [560, 430], length, points, 'sawtooth');
      tone(audio, throat, at + delay, [523, 409], length, points, 'sawtooth');
      noise(audio, throat, at + delay, { type: 'bandpass', q: 0.8, frequencies: [[0, 1600]] }, length, points);
    }
  },
  /** Day breaks, or there is nobody to bury. */
  bird(audio, out, at) {
    for (const [delay, from, to] of [[0, 3100, 4200], [0.12, 4300, 3300], [0.3, 3100, 4400], [0.42, 4400, 3600], [0.54, 3600, 4300]] as const) {
      tone(audio, out, at + delay, [from, to], 0.08, [[0.015, 0.16], [0.08, 0.0001]]);
    }
  },
} satisfies Record<string, Sound>;

export type SoundName = keyof typeof sounds;

export const loudness = 0.55;

let isOn = recall('sound') === 'on';
let audio: AudioContext | undefined;
let out: GainNode | undefined;
const lastPlayed = new Map<SoundName, number>();

export const isSoundOn = (): boolean => isOn;

/** Off until the visitor asks for it. The choice is remembered. */
export function setSound(on: boolean): void {
  isOn = on;
  remember('sound', on ? 'on' : 'off');
  // Cuts a bell that is still ringing.
  if (!on) void audio?.suspend().catch(() => undefined);
}

export function play(name: SoundName): void {
  if (!isOn || typeof AudioContext === 'undefined') return;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? -Infinity) < 120) return;
  lastPlayed.set(name, now);
  if (!audio || !out) {
    audio = new AudioContext();
    out = audio.createGain();
    out.gain.value = loudness;
    out.connect(audio.destination);
  }
  const target = out;
  const context = audio;
  const start = () => sounds[name](context, target, context.currentTime + 0.02);
  if (context.state === 'running') return start();
  // Browsers allow sound only after a press or a key. By then an old sound would make no sense.
  context.resume().then(
    () => {
      if (isOn && performance.now() - now < 400) start();
    },
    () => undefined,
  );
}
