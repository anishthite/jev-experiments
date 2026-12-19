// Names the best hand in two to seven cards, and says which cards make it. The server still decides who wins.
const ORDER = "23456789TJQKA";
const ONE = { A: "ace", K: "king", Q: "queen", J: "jack", T: "10" };
const MANY = { 6: "6s", ...Object.fromEntries(Object.entries(ONE).map(([r, n]) => [r, n + "s"])) };
const one = (v) => ONE[ORDER[v]] || ORDER[v];
const many = (v) => MANY[ORDER[v]] || ORDER[v] + "s";

function rank(cards) {
  const values = cards.map((c) => ORDER.indexOf(c[0])).sort((a, b) => b - a);
  const counts = {};
  for (const v of values) counts[v] = (counts[v] || 0) + 1;
  const groups = Object.entries(counts).map(([v, n]) => [Number(v), n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  const kinds = groups.map((g) => g[0]), [first, second] = groups.map((g) => g[1]);
  if (cards.length === 5) {
    const flush = cards.every((c) => c[1] === cards[0][1]);
    const wheel = values.join() === "12,3,2,1,0";
    const high = wheel ? 3 : groups.length === 5 && values[0] - values[4] === 4 ? values[0] : -1;
    if (flush && high >= 0) return [8, high];
    if (first === 4) return [7, ...kinds];
    if (first === 3 && second === 2) return [6, ...kinds];
    if (flush) return [5, ...values];
    if (high >= 0) return [4, high];
  }
  if (first === 3) return [3, ...kinds];
  if (first === 2 && second === 2) return [2, ...kinds];
  if (first === 2) return [1, ...kinds];
  return [0, ...values];
}
const NAMES = [
  (a) => `${one(a)} high`,
  (a) => `pair of ${many(a)}`,
  (a, b) => `two pair, ${many(a)} and ${many(b)}`,
  (a) => `three ${many(a)}`,
  (a) => `straight to the ${one(a)}`,
  (a) => `${one(a)}-high flush`,
  (a, b) => `full house, ${many(a)} over ${many(b)}`,
  (a) => `four ${many(a)}`,
  (a) => (a === 12 ? "royal flush" : `straight flush to the ${one(a)}`),
];
const compare = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
function* pick(cards, n, start = 0, chosen = []) {
  if (chosen.length === n) yield chosen;
  else for (let i = start; i < cards.length; i++) yield* pick(cards, n, i + 1, [...chosen, cards[i]]);
}
export function bestHand(cards) {
  let best = null;
  for (const five of pick(cards, Math.min(5, cards.length))) {
    const score = rank(five);
    if (!best || compare(score, best.score) > 0) best = { score, cards: five };
  }
  return { name: NAMES[best.score[0]](best.score[1], best.score[2]), cards: best.cards };
}
