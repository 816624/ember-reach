// A small seeded generator, so the same seed always builds the same Reach:
// the star map, the screenshot poses and every playtest repeat exactly.

/** mulberry32: a tiny, fast seeded PRNG with a full 32-bit period. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    /** A float in [min, max). */
    range(min, max) {
      return min + this.next() * (max - min);
    },
    /** An integer in [min, max]. */
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    /** One element of `items`. */
    pick(items) {
      return items[Math.floor(this.next() * items.length)];
    },
  };
}
