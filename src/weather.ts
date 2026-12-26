import { recall, remember } from './memory.ts';

export type Weather = 'snow' | 'fog';

/** Snow in the northern winter, fog in the days around Halloween. By the calendar of the visitor. */
export function weatherOn(day: Date): Weather | undefined {
  const [month, date] = [day.getMonth() + 1, day.getDate()];
  if (month === 12 || month <= 2) return 'snow';
  if ((month === 10 && date >= 24) || (month === 11 && date <= 2)) return 'fog';
  return undefined;
}

const asked = new URLSearchParams(location.search).get('season');

/** The weather of the season, if it has any. `?season=fog` shows it on any other day. */
export const weather: Weather | undefined = asked === 'snow' || asked === 'fog' ? asked : weatherOn(new Date());

let isOn = weather !== undefined && recall(weather) !== 'off';

export const isWeatherOn = (): boolean => isOn;

/** The style sheet does the rest. */
export function showWeather(): void {
  const { dataset } = document.documentElement;
  if (weather && isOn) dataset.weather = weather;
  else delete dataset.weather;
}

/** Whoever switches the snow off still gets the fog in autumn. */
export function setWeather(on: boolean): void {
  if (!weather) return;
  isOn = on;
  remember(weather, on ? 'on' : 'off');
  showWeather();
}
