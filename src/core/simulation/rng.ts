export interface Rng {
  next(): number;
  int(min: number, max: number): number;
  chance(probability: number): boolean;
  range(min: number, max: number): number;
  normal(mean: number, stdDev: number): number;
  pick<T>(items: readonly T[]): T;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const range = (min: number, max: number): number => min + next() * (max - min);
  const int = (min: number, max: number): number => Math.floor(range(min, max + 1));
  const chance = (probability: number): boolean => next() < Math.max(0, Math.min(1, probability));
  const normal = (mean: number, stdDev: number): number => {
    const u1 = Math.max(next(), 1e-9);
    const u2 = next();
    return mean + stdDev * Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  };
  const pick = <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;

  return { next, int, chance, range, normal, pick };
}

export function randomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0]!;
  }
  return Math.floor(Math.random() * 0xffffffff) >>> 0;
}
