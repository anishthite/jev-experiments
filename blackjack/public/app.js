import { cardEl } from "/cards.js";
import { jev } from "/jev.js";

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? ms / 3 : ms));
const money = (n) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const START = 1000, SMALLEST = 5, CHIPS = [500, 100, 25, 5];

// before: the bankroll before the current bet, so a hand that has expired can be given back.
const fresh = { bank: START, before: START, bet: 25, gameId: null };
let save = fresh;
try { save = { ...fresh, ...JSON.parse(localStorage.getItem("jev-blackjack")) }; } catch {}
const persist = () => { try { localStorage.setItem("jev-blackjack", JSON.stringify(save)); } catch {} };

let phase = "betting", busy = false, game = null;

// ---------- hands ----------
function total(cards) {
  let sum = 0, aces = 0;
  for (const c of cards) {
    if (c.rank === "A") { sum += 11; aces++; } else sum += Number(c.rank) || 10;
  }
  while (sum > 21 && aces) { sum -= 10; aces--; }
  return { sum, soft: aces > 0 };
}
const label = (cards) => {
  if (cards.length === 2 && total(cards).sum === 21) return "Blackjack";
  const { sum, soft } = total(cards);
  return soft && sum < 21 ? `${sum - 10} or ${sum}` : String(sum);
};
const shown = { player: [], dealer: [] };
function setTotal(side) {
  const el = $(`#${side}-total`);
  el.hidden = !shown[side].length;
  if (shown[side].length) el.textContent = label(shown[side]);
}
function addCard(side, card, animation = "in") {
  $(`#${side}`).append(card.hidden ? cardEl(null, null, animation) : cardEl(card.rank, card.suit[0], animation));
  if (!card.hidden) shown[side].push(card);
}
function clearHands() {
  for (const side of ["player", "dealer"]) { $(`#${side}`).replaceChildren(); shown[side] = []; setTotal(side); }
}

// ---------- screen ----------
function show(next) {
  phase = next;
  $("#betting").hidden = next !== "betting";
  $("#playing").hidden = $("#bet-line").hidden = next !== "playing";
  $("#after").hidden = next !== "after";
  $("#broke").hidden = next !== "broke";
  const betting = next === "betting" || next === "broke" && !shown.player.length;
  $("#spot").hidden = !betting;
  $("#player").hidden = betting;
  controls();
}
function controls() {
  $("#bank").textContent = money(phase === "betting" ? save.bank - save.bet : save.bank);
  document.querySelectorAll(".chip").forEach((c) => { c.disabled = save.bet + Number(c.dataset.value) > save.bank; });
  if (game) $("#bet-line").textContent = `Your bet: ${money(game.wager)}`;
  $("#clear").disabled = !save.bet;
  $("#deal").disabled = busy || !save.bet;
  $("#deal").textContent = save.bet ? `Deal for ${money(save.bet)}` : "Place a bet";
  $("#again").textContent = `Deal again for ${money(save.bet)}`;
  $("#again").disabled = busy;
  document.querySelectorAll("[data-act]").forEach((b) => {
    b.disabled = busy || !game?.availableActions.includes(b.dataset.act);
  });
}
function drawBet() {
  $("#spot").classList.toggle("set", save.bet > 0);
  $("#spot-label").textContent = save.bet ? money(save.bet) : "Your bet";
  let left = save.bet;
  const pile = [];
  for (const v of CHIPS) while (left >= v && pile.length < 9) { pile.push(v); left -= v; }
  const stack = $("#stack");
  while (stack.children.length > pile.length) stack.lastChild.remove();
  pile.forEach((v, i) => {
    const chip = stack.children[i] || stack.appendChild(document.createElement("i"));
    chip.className = `c${v}`;
    chip.style.setProperty("--i", i);
  });
  stack.style.setProperty("--n", pile.length);
}
function result(title, detail) {
  $("#result").replaceChildren();
  $(".middle").classList.toggle("done", !!title);
  if (!title) return;
  const small = document.createElement("small");
  small.textContent = detail;
  $("#result").append(title, small);
}
function toast(text) {
  const el = $("#toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3200);
}

// ---------- flow ----------
async function request(path, body) {
  let res;
  try {
    res = await fetch(path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  } catch { throw new Error("No connection. Try again."); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || "That did not go through. Try again."), { status: res.status });
  return data;
}
async function locked(fn) {
  if (busy) return;
  busy = true;
  controls();
  try { await fn(); } finally { busy = false; controls(); }
}
function bettingScreen() {
  game = null;
  clearHands();
  result();
  if (save.bank < SMALLEST) return broke();
  save.bet = Math.min(save.bet, Math.floor(save.bank / SMALLEST) * SMALLEST);
  persist();
  drawBet();
  jev("idle", "Place your bet.");
  show("betting");
}
function broke() {
  jev("happy", "That was the last of your chips. I can spot you more.");
  show("broke");
}

const deal = () => locked(async () => {
  if (!save.bet || save.bet > save.bank) return bettingScreen();
  const before = save.bank;
  const g = await request("/api/games", { chips: save.bank, wager: save.bet }).catch((e) => toast(e.message));
  if (!g) return;
  game = g;
  save = { ...save, before, bank: g.status === "complete" ? before - g.wager : g.chips, gameId: g.id };
  persist();
  clearHands();
  result();
  jev("idle", "Good luck.");
  show("playing");
  for (const [side, i] of [["player", 0], ["dealer", 0], ["player", 1], ["dealer", 1]]) {
    const card = g[side].hand[i];
    // The API shows the hole card at once when the hand ends on the deal. Keep it face down until the reveal.
    addCard(side, side === "dealer" && i === 1 ? { hidden: true } : card);
    setTotal(side);
    await wait(230);
  }
  if (g.status === "complete") await finish(g);
  else jev("idle", g.dealer.hand[0].rank === "A" ? "I have an ace showing." : `I have ${total(shown.dealer).sum} showing. Your turn.`);
});

const act = (action) => locked(async () => {
  if (phase !== "playing" || !game?.availableActions.includes(action)) return;
  if (action !== "hit") jev("think", "Let me think.");
  const g = await request(`/api/games/${encodeURIComponent(game.id)}/actions`, { action }).catch((e) => e);
  if (g instanceof Error) {
    jev("idle", "Still your turn.");
    toast(g.message);
    if (g.status === 404) giveBack();
    return;
  }
  game = g;
  if (action === "double") { save.bank = save.before - g.wager; controls(); }
  for (const card of g.player.hand.slice(shown.player.length)) {
    addCard("player", card);
    setTotal("player");
    await wait(380);
  }
  if (g.status === "complete") await finish(g);
  else { save.bank = g.chips; persist(); }
});

async function finish(g) {
  const bust = total(shown.player).sum > 21;
  // Save the outcome first, so leaving during the reveal cannot lose or repeat it.
  save.bank = g.chips;
  save.gameId = null;
  persist();

  const hole = cardEl(g.dealer.hand[1].rank, g.dealer.hand[1].suit[0], "flip");
  $("#dealer").children[1].replaceWith(hole);
  shown.dealer.push(g.dealer.hand[1]);
  setTotal("dealer");
  await wait(650);

  const calls = g.jevDecisions || [];
  const sure = (d) => (d?.confidence ? ` I'm ${Math.round(d.confidence * 100)}% sure.` : "");
  const draws = g.dealer.hand.slice(2);
  for (const [i, card] of draws.entries()) {
    jev("think", `${total(shown.dealer).sum}. I'll take a card.${sure(calls[i])}`);
    await wait(1000);
    addCard("dealer", card);
    setTotal("dealer");
    await wait(550);
  }
  const mine = total(shown.dealer).sum;
  if (!bust && mine < 21 && g.result !== "blackjack") {
    jev("think", `I'll stand on ${mine}.${sure(calls[draws.length])}`);
    await wait(900);
  }

  const you = total(shown.player).sum;
  const ends = {
    blackjack: ["Blackjack!", `You win ${money(g.wager * 1.5)}`, "sad", "Straight off the deal. Nice."],
    win: [mine > 21 ? "Jev busts" : "You win", `You win ${money(g.wager)}`, "sad", mine > 21 ? "One card too many." : `${you} beats my ${mine}.`],
    push: ["Push", "You get your bet back", "idle", "Even. Nobody pays."],
    lose: [bust ? "Bust" : "Jev wins", `You lose ${money(g.wager)}`, "happy", bust ? `${you} is over. My hand.` : `My ${mine} beats your ${you}.`],
  };
  const [title, detail, mood, line] = ends[g.result] || ends.push;
  result(title, detail);
  jev(mood, line);
  if (save.bank < SMALLEST) return broke();
  if (save.bet > save.bank) save.bet = Math.floor(save.bank / SMALLEST) * SMALLEST;
  persist();
  show("after");
}
function giveBack() {
  save.bank = save.before;
  save.gameId = null;
  toast("That hand is gone, so your bet is back in your stack.");
  bettingScreen();
}

// ---------- input ----------
document.querySelectorAll(".chip").forEach((c) => {
  c.onclick = () => {
    if (busy || save.bet + Number(c.dataset.value) > save.bank) return;
    save.bet += Number(c.dataset.value);
    persist(); drawBet(); controls();
  };
});
$("#clear").onclick = () => { if (busy) return; save.bet = 0; persist(); drawBet(); controls(); };
$("#deal").onclick = deal;
$("#again").onclick = deal;
$("#change").onclick = () => busy || bettingScreen();
$("#refill").onclick = () => { save = { ...fresh }; persist(); bettingScreen(); };
document.querySelectorAll("[data-act]").forEach((b) => { b.onclick = () => act(b.dataset.act); });
$("#help").onclick = () => { $("#rules").showModal(); $("#rules").scrollTop = 0; };
$("[data-close]").onclick = () => $("#rules").close();
$("#rules").onclick = (e) => { if (e.target === $("#rules")) $("#rules").close(); };
// Drop focus after a mouse or touch click, so Space deals instead of pressing the last chip again.
addEventListener("click", (e) => { if (e.detail) e.target.closest("button")?.blur(); });
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || $("#rules").open) return;
  const key = e.key.toLowerCase();
  if (phase === "playing" && "hsd".includes(key)) act({ h: "hit", s: "stand", d: "double" }[key]);
  // A focused button already handles Space and Enter itself.
  else if ((key === " " || key === "enter") && !e.target.closest("button, a")) {
    e.preventDefault();
    if (phase === "betting" || phase === "after") deal();
    else if (phase === "broke") $("#refill").click();
  }
});

// Pick up a hand that was in progress before a reload.
async function resume() {
  if (!save.gameId) return bettingScreen();
  let g;
  try { g = await request(`/api/games/${encodeURIComponent(save.gameId)}`); }
  catch { return giveBack(); }
  game = g;
  clearHands();
  g.player.hand.forEach((c) => addCard("player", c, ""));
  addCard("dealer", g.dealer.hand[0], "");
  addCard("dealer", { hidden: true }, "");
  setTotal("player"); setTotal("dealer");
  show("playing");
  jev("idle", "Welcome back. Still your turn.");
  if (g.status === "complete") await locked(() => finish(g));
}
resume();
