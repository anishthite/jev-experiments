// Playing card markup. The same file ships with blackjack and poker.
const PATHS = {
  h: '<path d="M12 21.5C5 15.5 2 12 2 8c0-3 2.2-5 4.9-5C9.1 3 11 4.2 12 6.2 13 4.2 14.9 3 17.1 3 19.8 3 22 5 22 8c0 4-3 7.5-10 13.500Z"/>',
  d: '<path d="M12 1.5 20.5 12 12 22.5 3.5 12Z"/>',
  s: '<path d="M12 1.500c5 5 9.5 8.5 9.5 12.7 0 2.7-2 4.5-4.4 4.5-1.7 0-3.1-.8-4-2.1.2 2 .9 3.9 2.4 5.400h-7c1.5-1.5 2.2-3.4 2.4-5.4-.9 1.3-2.3 2.1-4 2.1-2.4 0-4.4-1.8-4.4-4.500C2.5 10 7 6.5 12 1.500Z"/>',
  c: '<circle cx="12" cy="6.6" r="4.7"/><circle cx="6.6" cy="14" r="4.7"/><circle cx="17.4" cy="14" r="4.7"/><path d="M10 9h4l1 6h-1.700c.2 3 .9 5 2.5 7H8.200c1.6-2 2.3-4 2.5-7H9Z"/>',
};
const NAMES = { h: "hearts", d: "diamonds", s: "spades", c: "clubs" };
const RANKS = { A: "Ace", K: "King", Q: "Queen", J: "Jack", T: "10" };
const svg = (suit, cls) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[suit]}</svg>`;
const BACK = '<svg viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round"><path d="M7 7v4M17 7v4M7 17q5 4 10 0"/></svg>';

/** rank: 2–10, T, J, Q, K, A. suit: s, h, d, c. Leave both out for a face-down card. */
export function cardEl(rank, suit, animation = "") {
  const el = document.createElement("div");
  el.setAttribute("role", "img");
  if (!rank) {
    el.className = `card back ${animation}`;
    el.setAttribute("aria-label", "Face-down card");
    el.innerHTML = BACK;
    return el;
  }
  el.className = `card ${"hd".includes(suit) ? "red" : ""} ${animation}`;
  el.setAttribute("aria-label", `${RANKS[rank] || rank} of ${NAMES[suit]}`);
  el.innerHTML = `<b>${rank === "T" ? "10" : rank}</b>${svg(suit, "pip")}${svg(suit, "suit")}`;
  return el;
}
