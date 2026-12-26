import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getJson, getText, mapLimit, startClock } from '../src/http.ts';

let answers: (() => Response)[];
let tries: number;
const reply = (status: number, headers = {}) => () => new Response('{}', { status, headers });

beforeEach(() => {
  vi.useFakeTimers();
  tries = 0;
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    init.signal?.throwIfAborted();
    return (answers[tries++] ?? reply(503))();
  });
});
afterEach(() => vi.useRealTimers());

/** Milliseconds the request took, or the error it ended with. */
async function timed(retries?: number) {
  const start = Date.now();
  const outcome = getJson('https://example.com/x', {}, retries).then(
    () => Date.now() - start,
    (error: Error) => error.message,
  );
  await vi.runAllTimersAsync();
  return outcome;
}

it('tries three times, waiting longer each time', async () => {
  answers = [reply(503), reply(500), reply(200)];
  expect(await timed()).toBe(1200);
  tries = 0;
  answers = [];
  expect(await timed()).toBe('example.com answered 503');
  expect(tries).toBe(3);
});

it('respects Retry-After, within reason', async () => {
  answers = [reply(429, { 'retry-after': '3' }), reply(200)];
  expect(await timed()).toBe(3000);
  tries = 0;
  answers = [reply(429, { 'retry-after': '3600' }), reply(200)];
  expect(await timed()).toBe(5000);
});

it('does not repeat a request that was refused', async () => {
  answers = [reply(403)];
  expect(await timed()).toBe('example.com answered 403');
  expect(tries).toBe(1);
});

it('stops everything when the clock runs out', async () => {
  const clock = new AbortController();
  startClock(clock.signal);
  clock.abort();
  answers = [reply(200)];
  const start = Date.now();
  expect(await timed()).toMatch(/abort/i);
  expect(tries).toBe(0);
  expect(Date.now()).toBe(start);
  startClock(undefined);
});

it('keeps order and the limit', async () => {
  let running = 0;
  let most = 0;
  const work = mapLimit([3, 1, 2, 5, 4], 2, async (n) => {
    most = Math.max(most, ++running);
    await new Promise((resolve) => setTimeout(resolve, n * 10));
    running--;
    return n * 2;
  });
  await vi.runAllTimersAsync();
  expect(await work).toEqual([6, 2, 4, 10, 8]);
  expect(most).toBe(2);
});

it('ends a pause between tries at once when nobody waits any more', async () => {
  const stop = new AbortController();
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    init?.signal?.throwIfAborted();
    return new Response('', { status: 503 });
  });
  const start = Date.now();
  const outcome = getText('https://example.com', stop.signal).catch(() => Date.now() - start);
  setTimeout(() => stop.abort(), 100);
  await vi.runAllTimersAsync();
  expect(await outcome).toBe(100);
});
