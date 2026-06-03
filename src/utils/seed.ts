/**
 * Turn user-typed seed text into a world seed. Blank input means "random"
 * (undefined). Pure-numeric input is used directly; any other string is hashed
 * so players can share memorable word seeds.
 */
export function parseSeedInput(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) % 100000;
  }
  return hashStringToSeed(trimmed);
}

/** Deterministic 32-bit FNV-1a hash, reduced to the generator's seed range. */
export function hashStringToSeed(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return Math.abs(h) % 100000;
}
