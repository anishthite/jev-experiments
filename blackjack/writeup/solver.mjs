// Exact blackjack solver for blackjack.thite.site's rules: one fresh 52-card deck per hand, blackjack pays 3:2,
// double on the first two cards, no splitting, naturals settled before anyone acts.
// It walks every possible deal, so results are averages over all hands, not samples.
//
// Cards are indexes: 0 = ace, 1..8 = 2..9, 9 = any ten-value card.
const FULL = [4, 4, 4, 4, 4, 4, 4, 4, 4, 16];

const sum = (a) => a.reduce((x, y) => x + y, 0);

/** Adds a card to a total. soft means an ace is being counted as 11. */
function add(total, soft, card) {
  if (card === 0) {
    if (total + 11 <= 21) return [total + 11, true];
    total += 1;
  } else total += card + 1;
  return total > 21 && soft ? [total - 10, false] : [total, soft];
}

export const houseDealer = (total) => (total < 17 ? 1 : 0);

/**
 * dealer(total, soft, playerTotal) returns the chance the dealer hits.
 * player(total, soft, upcard 2..11, firstTwoCards) returns "hit", "stand" or "double". Leave it out for perfect play.
 * Returns the average result per $1 bet, and the value of every move in every situation.
 */
export function solve(dealer, player) {
  const dealerMemo = new Map();
  const table = {};
  let total = 0;

  // Average result once the player has stopped on playerTotal. deck holds the cards nobody has seen.
  const dealerTurn = (deck, left, dt, soft, playerTotal) => {
    if (dt > 21) return 1;
    if (dt === 21) return playerTotal === 21 ? 0 : -1;
    const hit = dealer(dt, soft, playerTotal);
    const now = Math.sign(playerTotal - dt);
    if (!hit) return now;
    const key = deck.join("") + "|" + dt + (soft ? "s" : "h") + playerTotal;
    let drawn = dealerMemo.get(key);
    if (drawn === undefined) {
      drawn = 0;
      for (let r = 0; r < 10; r++) {
        if (!deck[r]) continue;
        const p = deck[r] / left;
        deck[r]--;
        drawn += p * dealerTurn(deck, left - 1, ...add(dt, soft, r), playerTotal);
        deck[r]++;
      }
      dealerMemo.set(key, drawn);
    }
    return hit * drawn + (1 - hit) * now;
  };

  // With an ace or ten showing, the hidden card cannot make blackjack: that hand would already be over.
  const impossibleHole = (up) => (up === 0 ? 9 : up === 9 ? 0 : -1);

  const standValue = (deck, up, playerTotal) => {
    const left = sum(deck), [upTotal, upSoft] = add(0, false, up);
    let value = 0, weight = 0;
    for (let hole = 0; hole < 10; hole++) {
      if (!deck[hole] || hole === impossibleHole(up)) continue;
      const count = deck[hole];
      deck[hole]--;
      value += count * dealerTurn(deck, left - 1, ...add(upTotal, upSoft, hole), playerTotal);
      deck[hole]++;
      weight += count;
    }
    return value / weight;
  };

  // Chance the next card is r, given that the hidden card is not the one ruled out above.
  const drawChance = (deck, up, r) => {
    const left = sum(deck), no = impossibleHole(up);
    const holes = left - (no < 0 ? 0 : deck[no]);
    const same = r === no ? 0 : deck[r];
    return ((holes - same) * deck[r] + same * (deck[r] - 1)) / (holes * (left - 1));
  };

  for (let up = 0; up < 10; up++) {
    const memo = new Map();
    const situations = new Map();
    const playerTurn = (deck, pt, soft, first) => {
      if (pt > 21) return -1;
      if (pt === 21) return standValue(deck, up, 21);
      const key = deck.join("") + pt + soft + first;
      if (memo.has(key)) return memo.get(key);
      const value = { hit: 0, stand: standValue(deck, up, pt) };
      if (first) value.double = 0;
      for (let r = 0; r < 10; r++) {
        if (!deck[r]) continue;
        const p = drawChance(deck, up, r);
        if (!p) continue;
        deck[r]--;
        const [t, s] = add(pt, soft, r);
        value.hit += p * playerTurn(deck, t, s, false);
        if (first) value.double += 2 * p * (t > 21 ? -1 : standValue(deck, up, t));
        deck[r]++;
      }
      const move = player
        ? player(pt, soft, up === 0 ? 11 : up + 1, first)
        : Object.keys(value).reduce((a, b) => (value[b] > value[a] ? b : a));
      memo.set(key, value[move]);
      situations.set(key, [(soft ? "s" : "h") + pt + (first ? "" : "+"), value]);
      return value[move];
    };
    const record = (name, weight, value) => {
      const cell = ((table[name] ||= {})[up === 0 ? "A" : up + 1] ||= { w: 0, hit: 0, stand: 0, ...("double" in value && { double: 0 }) });
      cell.w += weight;
      for (const move in value) cell[move] += weight * value[move];
    };

    for (let a = 0; a < 10; a++) for (let b = 0; b < 10; b++) {
      const deck = [...FULL];
      let p = deck[up]-- / 52;
      p *= deck[a]-- / 51;
      p *= deck[b]-- / 50;
      if (!p) continue;
      const no = impossibleHole(up), dealerBlackjack = no < 0 ? 0 : deck[no] / 49;
      const [t, s] = add(...add(0, false, a), b);
      if (t === 21) { total += p * (1 - dealerBlackjack) * 1.5; continue; }
      total += p * ((1 - dealerBlackjack) * playerTurn(deck, t, s, true) - dealerBlackjack);
      record(...((x) => [x[0], p, x[1]])(situations.get(deck.join("") + t + s + true)));
    }
    for (const [name, value] of situations.values()) if (name.endsWith("+")) record(name, 1, value);
  }
  for (const row of Object.values(table)) for (const cell of Object.values(row)) {
    for (const move of ["hit", "stand", "double"]) if (move in cell) cell[move] /= cell.w;
  }
  return { total, table };
}

/** The usual one-page strategy chart. */
export function textbook(t, soft, up, first) {
  if (soft) return t >= 19 ? "stand" : t === 18 ? (up >= 9 ? "hit" : "stand") : "hit";
  if (first && (t === 11 || (t === 10 && up < 10) || (t === 9 && up >= 3 && up <= 6))) return "double";
  if (t >= 17) return "stand";
  if (t >= 13) return up <= 6 ? "stand" : "hit";
  if (t === 12) return up >= 4 && up <= 6 ? "stand" : "hit";
  return "hit";
}
