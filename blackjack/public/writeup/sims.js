// The simulators behind the page. Plain script, no build step: the page loads it with <script>, the tests import it.
(() => {
  // Small seeded generator, so a test run is repeatable.
  const random = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------- blackjack ----------
  const FRESH = Array.from({ length: 52 }, (_, i) => (i % 13) + 1); // 1 ace, 11 to 13 faces

  /** Total and softness of a hand of ranks 1 to 13. */
  function value(hand) {
    let total = 0, aces = 0;
    for (const r of hand) { if (r === 1) { total += 11; aces++; } else total += r > 10 ? 10 : r; }
    while (total > 21 && aces) { total -= 10; aces--; }
    return [total, aces > 0];
  }

  /** Turns an answer string (one letter per question) into a lookup. */
  function player(letters, hands) {
    const row = new Map(hands.map((h, i) => [h, i * 10]));
    return (total, soft, upcard, first) => { // upcard 1 to 13
      const name = (soft ? "s" : "h") + total, col = upcard === 1 ? 9 : Math.min(upcard, 10) - 2;
      const at = first ? row.get(name) : row.get(name + "+") ?? row.get(name);
      const m = letters[at + col];
      return m === "d" ? (first ? "double" : "hit") : m === "h" ? "hit" : "stand";
    };
  }

  const houseDealer = (total) => total < 17;

  /** Jev's recorded answers as a dealer. It was asked about player totals from 12 up. */
  function gridDealer(letters, hands) {
    const row = new Map(hands.map((h, i) => [h, i * 10]));
    return (total, soft, playerTotal) => {
      const at = row.get((soft ? "s" : "h") + total);
      const m = at === undefined ? "." : letters[at + Math.max(12, playerTotal) - 12];
      return m === "." ? total < 17 : m === "h";
    };
  }

  /** Plays one hand for a $1 bet and returns what it won or lost. */
  function playHand(play, dealerHits, rnd, deck) {
    let left = 52;
    const draw = () => { const j = Math.floor(rnd() * left), c = deck[j]; deck[j] = deck[--left]; deck[left] = c; return c; };
    const mine = [draw(), draw()], theirs = [draw(), draw()];
    const a = value(mine)[0], b = value(theirs)[0];
    if (a === 21 || b === 21) return a === b ? 0 : a === 21 ? 1.5 : -1;
    let bet = 1, total, soft;
    for (;;) {
      [total, soft] = value(mine);
      if (total >= 21) break;
      const move = play(total, soft, theirs[0], mine.length === 2);
      if (move === "stand") break;
      mine.push(draw());
      if (move === "double") { bet = 2; total = value(mine)[0]; break; }
    }
    if (total > 21) return -bet;
    for (;;) {
      const [t, s] = value(theirs);
      if (t > 21) return bet;
      if (t === 21 || !dealerHits(t, s, total)) return bet * Math.sign(total - t);
      theirs.push(draw());
    }
  }

  globalThis.Sims = { random, FRESH, value, player, houseDealer, gridDealer, playHand };
})();
