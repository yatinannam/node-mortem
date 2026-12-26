/** Negative when a comes before b. Enough for exact versions, not a full semver order. */
export function compareVersions(a: string, b: string): number {
  const [coreA = '', preA] = a.split(/-(.*)/s);
  const [coreB = '', preB] = b.split(/-(.*)/s);
  const numbers = coreB.split('.').map(Number);
  const difference = coreA
    .split('.')
    .map((part, i) => Number(part) - (numbers[i] ?? 0))
    .find((step) => step !== 0);
  return difference ?? Number(preA === undefined) - Number(preB === undefined);
}
