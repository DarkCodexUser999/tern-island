// The LEVEL number that every visual upgrade hangs on, and the fixed seeds behind every random choice.
const Level = (() => {
  // 0 is how the game first looked. Each number above it adds one more layer of realism. Keys 0 to 9 switch it live.
  const NAMES = ['how the game first looked', 'a full world', 'real materials'], TOP = NAMES.length - 1, asked = new URLSearchParams(location.search), heard = [];
  const fit = n => Math.max(0, Math.min(9, Math.round(n)));
  let LEVEL = asked.has('level') ? fit(+asked.get('level') || 0) : TOP;
  return {
    TOP, asked,
    get LEVEL() { return LEVEL; },
    get name() { return NAMES[LEVEL] || `same as LEVEL ${TOP} until it is built`; },
    // is the upgrade that arrives at level n showing?
    on: n => LEVEL >= n,
    // f runs now, and again whenever the number changes
    watch(f) { heard.push(f); f(LEVEL); },
    set(n) { n = fit(n); if (n === LEVEL) return; LEVEL = n; heard.forEach(f => f(n)); }
  };
})();

// Nothing in the game calls Math.random. Each kind of choice has its own stream of numbers from a fixed seed, so a fresh
// start always plays out the same way, and what one LEVEL adds can never change who walks past at another.
const Seed = (() => {
  const stream = n => () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  // for library code that insists on Math.random
  const borrow = (n, make) => { const own = Math.random; Math.random = stream(n); try { return make(); } finally { Math.random = own; } };
  // shapes made for a LEVEL draw from their own numbers, so the ones that were always there keep theirs
  const aside = (n, make) => { const own = all.shape; all.shape = stream(n); try { return make(); } finally { all.shape = own; } };
  const all = { stream, borrow, aside, play: stream(1907), shape: stream(2609), noise: stream(4111) };
  return all;
})();
