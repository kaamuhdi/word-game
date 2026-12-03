// A tiny seeded random generator (mulberry32), so a fixed seed always deals the
// same board and the same AI tie-breaks. Nothing here reads the clock or Math.random.
/** Returns a function that yields a deterministic pseudo-random number in [0, 1). */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Picks an integer in [0, n) from the seeded stream. */
export function randomInt(random, n) {
  return Math.floor(random() * n);
}
