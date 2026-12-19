import test from "node:test";
import assert from "node:assert/strict";
import { houseDealer, solve, textbook } from "../solver.mjs";
import "../../public/writeup/sims.js";
globalThis.window = globalThis;
await import("../../public/writeup/data.js");
const D = globalThis.DATA;

test("the solver gives the numbers on the page", () => {
  assert.equal((100 * solve(houseDealer).total).toFixed(2), "-0.33");
  assert.equal((100 * solve(houseDealer, textbook).total).toFixed(2), "-0.52");
});

test("simulated hands agree with the exact results", () => {
  const best = D.models[0], play = Sims.player(best.answers, D.hands), rnd = Sims.random(7), deck = [...Sims.FRESH], N = 2_000_000;
  for (const [dealer, exact] of [[Sims.houseDealer, best.house], [Sims.gridDealer(D.jevDealer, D.dealerHands), best.jev]]) {
    let total = 0;
    for (let i = 0; i < N; i++) total += Sims.playHand(play, dealer, rnd, deck);
    assert.ok(Math.abs((100 * total) / N - exact) < 0.32, `${(100 * total) / N} against ${exact}`); // four standard errors
  }
});
