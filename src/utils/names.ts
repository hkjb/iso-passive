import { randomMarchName } from '@/world/tethara';

const CLASSES = ['scout', 'archer', 'militia', 'herbalist'] as const;
const PERSONALITIES = ['cautious', 'reckless', 'steady'] as const;

/** Root-flavored given names (Hoor-Ah). */
const FIRST = [
  'Tev', 'Arven', 'Osre', 'Orvast', 'Serat', 'Maren', 'Keth', 'Varin',
  'Ostin', 'Marat', 'Gath', 'Kelda', 'Urven', 'Anri', 'Rath',
];
const LAST = [
  'Mar-Kel', 'Anvar', 'Gathrim', 'Ostven', 'Urthal', 'Kethmar',
  'Varath', 'Maren', 'Serat', 'Orvast',
];

export function randomNpcName(rng: () => number = Math.random): string {
  const f = FIRST[Math.floor(rng() * FIRST.length)];
  const l = LAST[Math.floor(rng() * LAST.length)];
  return `${f} ${l}`;
}

export function randomNpcClass(rng: () => number = Math.random): (typeof CLASSES)[number] {
  return CLASSES[Math.floor(rng() * CLASSES.length)];
}

export function randomPersonality(rng: () => number = Math.random): (typeof PERSONALITIES)[number] {
  return PERSONALITIES[Math.floor(rng() * PERSONALITIES.length)];
}

/** Kurgali march name (Tethara). */
export function randomRaidName(rng: () => number = Math.random): string {
  return randomMarchName(rng);
}
