// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Crow } from '../src/crow.ts';

let isStill = false;
const button = () => document.querySelector<HTMLButtonElement>('#crow')!;
const flights = () => document.querySelectorAll('.flight').length;
const isAway = () => button().classList.contains('away');

beforeEach(() => {
  isStill = false;
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', () => ({ matches: isStill }));
  document.body.innerHTML = '<p id="announcer"></p><button id="crow"></button>';
  button().getBoundingClientRect = () => new DOMRect(300, 40, 60, 50);
});
afterEach(() => vi.useRealTimers());

it('flies off once however often it is pressed, and says so', () => {
  new Crow();
  button().click();
  button().click();
  expect(flights()).toBe(1);
  expect(isAway()).toBe(true);
  expect(button().getAttribute('aria-disabled')).toBe('true');
  expect(document.querySelector('#announcer')?.textContent).toBe('The crow flies off.');
});

it('starts its way home after a while', () => {
  new Crow();
  button().click();
  document.querySelector('.flight')?.remove();
  vi.advanceTimersByTime(7100);
  expect(flights()).toBe(1);
  expect(isAway()).toBe(true);
});

it('does not stay away longer because someone presses the empty place', () => {
  new Crow();
  button().click();
  document.querySelector('.flight')?.remove();
  vi.advanceTimersByTime(5000);
  document.querySelector('#announcer')!.textContent = '';
  button().click();
  expect(document.querySelector('#announcer')?.textContent).toBe('');
  vi.advanceTimersByTime(2100);
  expect(flights()).toBe(1);
});

it('only disappears and comes back when the visitor asks for less motion', () => {
  isStill = true;
  new Crow();
  button().click();
  expect(flights()).toBe(0);
  expect(isAway()).toBe(true);
  vi.advanceTimersByTime(7100);
  expect(isAway()).toBe(false);
});

it('stays away while another screen is on show, and is there when the stone returns', () => {
  const crow = new Crow();
  button().click();
  vi.advanceTimersByTime(7100);
  expect(flights()).toBe(1);
  crow.leave();
  // It was on its way home, and does not land on another screen.
  expect(flights()).toBe(0);
  vi.advanceTimersByTime(20_000);
  expect(isAway()).toBe(true);
  crow.settle();
  expect(isAway()).toBe(false);
  expect(flights()).toBe(0);
});
