const FIRST = [
  'Aldric', 'Bryn', 'Cedric', 'Dara', 'Ewan', 'Fenn', 'Greta', 'Hale',
  'Iris', 'Joss', 'Kira', 'Lorn', 'Mira', 'Noll', 'Orin', 'Pella',
];
const LAST = [
  'Ashford', 'Briar', 'Crown', 'Dale', 'Ember', 'Frost', 'Glen', 'Hearth',
  'Ivy', 'Jade', 'Keel', 'Lark', 'Moss', 'North', 'Oak', 'Pine',
];
const CLASSES = ['scout', 'archer', 'militia', 'herbalist'] as const;
const PERSONALITIES = ['cautious', 'reckless', 'steady'] as const;
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const RAID_EPITHETS = ['Raid', 'Incursion', 'Assault', 'Sortie'];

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

export function randomRaidName(rng: () => number = Math.random): string {
  const season = SEASONS[Math.floor(rng() * SEASONS.length)];
  const epithet = RAID_EPITHETS[Math.floor(rng() * RAID_EPITHETS.length)];
  return `the ${season} ${epithet}`;
}
