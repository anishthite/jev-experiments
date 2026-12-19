// Scores every model's recorded answers with the exact solver and writes data.js for the page.
// Run: node build-data.mjs   (three or four minutes, no key or network needed)
import fs from "node:fs";
import { houseDealer, solve, textbook } from "./solver.mjs";
import "./sims.js";

const here = (p) => new URL(p, import.meta.url);
const A = JSON.parse(fs.readFileSync(here("data/answers.json")));
const craps = JSON.parse(fs.readFileSync(here("data/craps-models.json")));
const JEV = "typesafe/jev-1.16";
const round = (x, n = 4) => +x.toFixed(n);
const per100 = (x) => round(100 * x, 2);

// Dealers get asked about player totals from 12 up. Below that, use the answer for 12. Unanswered: house rules.
const dealerFrom = (letters) => {
  const row = new Map(A.dealerHands.map((h, i) => [h, i * 10]));
  return (t, soft, p) => {
    const at = row.get((soft ? "s" : "h") + t), m = at === undefined ? "." : letters[at + Math.max(12, p) - 12];
    return m === "." ? houseDealer(t) : +(m === "h");
  };
};
const playerFrom = (letters) => {
  const row = new Map(A.hands.map((h, i) => [h, i * 10]));
  return (t, soft, up, first) => {
    const name = (soft ? "s" : "h") + t, col = up === 11 ? 9 : up - 2;
    const m = letters[(first ? row.get(name) : row.get(name + "+") ?? row.get(name)) + col];
    return m === "d" ? (first ? "double" : "hit") : m === "h" ? "hit" : "stand"; // unanswered counts as standing
  };
};
const lettersOf = (pick) => A.hands.flatMap((h) => A.upcards.map((u) => pick(h, u))).join("");
const bestLetters = (table) => lettersOf((h, u) => {
  const cell = table[h]?.[u];
  return cell ? ["stand", "hit", "double"].filter((m) => m in cell).reduce((a, b) => (cell[b] > cell[a] ? b : a))[0] : "s";
});

const jev = dealerFrom(A.dealer[JEV]);
const vsHouse = solve(houseDealer), vsJev = solve(jev);
const charts = {
  house: bestLetters(vsHouse.table),
  jev: bestLetters(vsJev.table),
  textbook: lettersOf((h, u) => textbook(parseInt(h.slice(1)), h[0] === "s", u === "A" ? 11 : +u, !h.endsWith("+"))[0]),
};
const score = (letters) => [per100(solve(houseDealer, playerFrom(letters)).total), per100(solve(jev, playerFrom(letters)).total)];

const models = Object.entries(A.player).map(([id, v]) => {
  const [house, againstJev] = score(v.full);
  const one = (letters) => (letters ? per100(solve(houseDealer, playerFrom(letters)).total) : null);
  return { id, house, jev: againstJev, short: one(v.short), cards: one(v.cards), order: one(v.order), answers: v.full, cardAnswers: v.cards };
}).sort((a, b) => b.house - a.house);

const dealers = Object.entries(A.dealer).map(([id, letters]) => {
  const d = dealerFrom(letters);
  return { id, perfect: per100(solve(d).total), textbook: per100(solve(d, textbook).total) };
}).sort((a, b) => a.perfect - b.perfect);
const cruel = (t, soft, p) => +(t < p); // always draws when behind, always stops when level or ahead

// Where the dealer ends up, for each total the player stops on. Fresh deck, hands with a dealt blackjack left out.
const endings = (dealer) => Object.fromEntries([12, 13, 14, 15, 16, 17, 18, 19, 20, 21].map((p) => {
  const out = {};
  const walk = (deck, left, hand, chance) => {
    const [t, s] = Sims.value(hand);
    if (t === 21 && hand.length === 2) return;
    const go = hand.length < 2 ? 1 : t >= 21 ? 0 : dealer(t, s, p);
    if (!go) { const end = t > 21 ? "bust" : t; out[end] = (out[end] || 0) + chance; return; }
    for (let r = 1; r <= 10; r++) if (deck[r]) { const q = deck[r] / left; deck[r]--; walk(deck, left - 1, [...hand, r], chance * q); deck[r]++; }
  };
  walk([0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 16], 52, [], 1);
  const all = Object.values(out).reduce((a, b) => a + b);
  return [p, Object.fromEntries(Object.entries(out).map(([k, v]) => [k, round(v / all)]))];
}));

// Value of each move [hit, stand, double] per $100 bet, and how often the two-card situation comes up.
const values = (table) => A.hands.map((h) => A.upcards.map((u) => {
  const c = table[h]?.[u];
  return c ? ["hit", "stand", "double"].filter((m) => m in c).map((m) => round(100 * c[m], 1)) : null;
}));

const N = 100_000;
const crapsRuns = Object.fromEntries(Object.keys(Sims.STRATEGIES).map((name) => {
  const rnd = Sims.random(2026), n = name === "flat" ? 40_000 : N;
  let won = 0, rolls = 0;
  for (let i = 0; i < n; i++) { const r = Sims.session(name, rnd); won += r.won; rolls += r.rolls; }
  return [name, { won: round(won / n), rolls: Math.round(rolls / n) }];
}));

const DATA = {
  hands: A.hands, upcards: A.upcards, dealerHands: A.dealerHands,
  jevDealer: A.dealer[JEV], jevHitChance: A.jevDealerHitChance,
  exact: {
    perfectHouse: per100(vsHouse.total), perfectJev: per100(vsJev.total),
    chartHouse: score(charts.house), chartJev: score(charts.jev), textbook: score(charts.textbook),
    cruel: per100(solve(cruel).total),
    copy: per100(solve(houseDealer, (t) => (t >= 17 ? "stand" : "hit")).total),
    neverBust: per100(solve(houseDealer, (t) => (t >= 12 ? "stand" : "hit")).total),
  },
  charts, models, dealers,
  endings: { house: endings(houseDealer), jev: endings(jev) },
  values: { house: values(vsHouse.table), jev: values(vsJev.table) },
  craps: { models: craps, runs: crapsRuns },
};
fs.writeFileSync(here("data.js"), "// Made by build-data.mjs. Do not edit.\nwindow.DATA = " + JSON.stringify(DATA) + ";\n");
console.log(DATA.exact, DATA.craps.runs, DATA.endings);
