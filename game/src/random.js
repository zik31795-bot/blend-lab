// A tiny seeded random number source (mulberry32). One seed drives the whole game, so a
// screenshot taken with ?seed=N always shows the same rounds, and a player who shares a
// seed shares the same game.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one of `count` options with the seeded random. */
export function pickIndex(random, count) {
  return Math.floor(random() * count);
}
