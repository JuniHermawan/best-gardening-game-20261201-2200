// Deterministic randomness: every random choice in the game comes from a mulberry32
// stream seeded at reset, never from Math.random, so the same seed and the same
// inputs always give the same garden.

/** A small fast seeded PRNG (mulberry32). Returns a function yielding [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one entry of `weights` (which need not sum to 1) with `rand`. */
export function pickWeighted(rand, weights) {
  let total = 0;
  for (const w of weights) total += w;
  let roll = rand() * total;
  for (let i = 0; i < weights.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return i;
  }
  return weights.length - 1;
}

/** A stable hash of a small integer, for cosmetic placement that must not depend on call order. */
export function hash01(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519) >>> 0;
  x ^= x >>> 13;
  return x / 4294967296;
}
