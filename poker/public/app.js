import { cardEl } from "/cards.js";
import { bestHand } from "/hands.js";
import { jev } from "/jev.js";

const $ = (s) => document.querySelector(s);
const wait = (ms) => new Promise((r) => setTimeout(r, matchMedia("(prefers-reduced-motion: reduce)").matches ? ms / 3 : ms));
const fmt = (n) => n.toLocaleString("en-US");
const START = 1000; // the server's default stack
const SEATS = ["human", "jev"], BOARD = { preflop: 0, flop: 3, turn: 4, river: 5 };

// game is what the server last said. table is what is on screen, which catches up one action at a time.
let game = null, table = null, busy = true, size = 0;

// ---------- table ----------
function applyEvent({ seat, type, amount }) {
  const target = type === "raise to" ? amount : table.bets[seat] + (["small blind", "big blind", "call"].includes(type) ? amount : 0);
  const added = Math.min(target - table.bets[seat], table.stacks[seat]);
  table.bets[seat] += added;
  table.stacks[seat] -= added;
  table.pot += added;
  table.played++;
  if (type === "fold") $(`#${seat}-cards`).classList.add("folded");
  drawChips();
}
function drawChips() {
  for (const s of SEATS) {
    $(`#${s}-stack`).textContent = fmt(table.stacks[s]);
    $(`#${s}-bet`).textContent = table.bets[s] ? fmt(table.bets[s]) : "";
  }
  $("#pot").textContent = `Pot ${fmt(table.pot)}`;
}
function drawCards(seat, cards, animation) {
  $(`#${seat}-cards`).className = "hand";
  $(`#${seat}-cards`).replaceChildren(...[0, 1].map((i) => {
    const el = cards ? cardEl(cards[i][0], cards[i][1], animation) : cardEl(null, null, animation);
    if (cards) el.dataset.card = cards[i];
    el.style.animationDelay = `${i * 90}ms`;
    return el;
  }));
}
function drawBoard(count, animate = true) {
  const had = table.board;
  table.board = count;
  $("#board").replaceChildren(...[0, 1, 2, 3, 4].map((i) => {
    if (i >= count) return Object.assign(document.createElement("div"), { className: "slot" });
    const c = game.hand.board[i], el = cardEl(c[0], c[1], animate && i >= had ? "in" : "");
    el.dataset.card = c;
    el.style.animationDelay = `${Math.max(0, i - had) * 110}ms`;
    return el;
  }));
  const cards = [...game.players.human.hole, ...game.hand.board.slice(0, count)];
  $("#holding").textContent = `You have ${withArticle(bestHand(cards).name)}`;
}
const withArticle = (name) => (/^(pair|straight|full|royal|\w+-high|\w+ high)/.test(name) ? (/^(ace|8)/.test(name) ? "an " : "a ") + name : name).replace(/^an? (\w+) high$/, "$1 high");
async function dealStreet(street) {
  if (table.bets.human || table.bets.jev) { await wait(350); table.bets = { human: 0, jev: 0 }; drawChips(); }
  table.street = street;
  drawBoard(BOARD[street]);
  await wait(650);
}
function newTable(stacks) {
  table = { stacks, bets: { human: 0, jev: 0 }, pot: 0, street: "preflop", board: 0, played: 0 };
  for (const s of SEATS) $(`#${s}-button`).hidden = game.button !== s;
  drawChips();
  drawBoard(0);
}

// ---------- playback ----------
function say({ type, amount }, opening) {
  jev("idle", {
    check: "Check.",
    call: `I'll call ${fmt(amount)}.`,
    "raise to": opening ? `I'll bet ${fmt(amount)}.` : `Raise to ${fmt(amount)}.`,
    fold: "I fold. It's yours.",
  }[type]);
}
async function catchUp() {
  const h = game.hand;
  for (const event of h.history.slice(table.played)) {
    if (event.street !== table.street) await dealStreet(event.street);
    const opening = !table.bets.human && !table.bets.jev;
    applyEvent(event);
    if (event.type.endsWith("blind")) continue;
    if (event.seat === "jev") { say(event, opening); await wait(850); }
  }
  if (!h.result) {
    if (h.street !== table.street) await dealStreet(h.street);
    return;
  }
  if (h.result.reason === "showdown") {
    await wait(300);
    drawCards("jev", game.players.jev.hole, "flip");
    await wait(700);
    for (const street of ["flop", "turn", "river"]) if (BOARD[street] > table.board) { await dealStreet(street); await wait(350); }
  }
  showResult();
}
function showResult() {
  const { winner, reason, amount } = game.hand.result;
  table.stacks = { human: game.players.human.stack, jev: game.players.jev.stack };
  table.bets = { human: 0, jev: 0 };
  drawChips();
  let detail = winner === "human" ? "Jev folded" : "You folded";
  if (reason === "showdown") {
    const best = Object.fromEntries(SEATS.map((s) => [s, bestHand([...game.players[s].hole, ...game.hand.board])]));
    const other = winner === "human" ? "jev" : "human";
    detail = winner === "split" ? `You both have ${withArticle(best.human.name)}` : `${best[winner].name} ${best[winner].name === best[other].name ? "with the better kicker" : `beats ${best[other].name}`}`;
    if (winner !== "split") document.querySelectorAll("[data-card]").forEach((el) => el.classList.add(best[winner].cards.includes(el.dataset.card) ? "best" : "rest"));
  }
  const over = game.status === "gameOver";
  const title = over ? (winner === "human" ? "You won the match" : "Jev won the match") : { human: `You win ${fmt(amount)}`, jev: `Jev wins ${fmt(amount)}`, split: "Split pot" }[winner];
  const strong = document.createElement("strong"), small = document.createElement("small");
  strong.textContent = title;
  small.textContent = detail[0].toUpperCase() + detail.slice(1);
  $("#pot").replaceChildren(strong, small);
  $("#holding").textContent = "";
  if (winner === "human") jev("sad", over ? "You took every chip. Again?" : reason === "fold" ? undefined : "Good hand.");
  else if (winner === "jev") jev("happy", over ? "That's all of your chips. Again?" : reason === "fold" ? "I'll take that." : "That's mine.");
  else jev("idle", "We share it.");
}

// ---------- controls ----------
const legal = () => (!busy && game?.legalActions) || {};
function controls() {
  const done = !busy && !!game?.hand.result, l = legal(), bets = table?.bets;
  $("#playing").hidden = $("#sizing").hidden = done;
  $("#after").hidden = !done;
  $("#next").innerHTML = game?.status === "gameOver" ? "New match<kbd>Space</kbd>" : "Next hand<kbd>Space</kbd>";
  if (done) return;
  $("#fold").disabled = !l.fold;
  $("#call").disabled = !l.check && !l.call;
  $("#call").innerHTML = `${l.call ? `Call ${fmt(l.call.amount)}` : "Check"}<kbd>C</kbd>`;
  $("#raise").disabled = !l.raise;
  $("#sizing").classList.toggle("off", !busy && !l.raise);
  document.querySelectorAll("#sizing button, #size").forEach((el) => { el.disabled = !l.raise; });
  if (l.raise) {
    $("#size").min = l.raise.minTo;
    $("#size").max = l.raise.maxTo;
    $("#size").value = size;
    const allIn = size === bets.human + table.stacks.human;
    $("#raise").innerHTML = `${allIn ? "All in" : Math.max(bets.human, bets.jev) ? "Raise to" : "Bet"} ${fmt(size)}<kbd>R</kbd>`;
  } else if (!busy) $("#raise").textContent = "Raise";
}
function setSize(value) {
  const r = legal().raise;
  if (!r) return;
  size = Math.round(Math.max(r.minTo, Math.min(r.maxTo, value)));
  controls();
}
function preset(name) {
  const l = legal();
  if (!l.raise) return;
  const owed = l.call?.amount || 0, current = table.bets.human + owed, after = table.pot + owed;
  setSize({ min: l.raise.minTo, half: current + after / 2, pot: current + after, max: l.raise.maxTo }[name]);
}
function ready() {
  busy = false;
  size = game.legalActions?.raise?.minTo || 0;
  controls();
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
  if (!res.ok) throw Object.assign(new Error(data.error || "That did not go through. Try again."), { state: data.state });
  return data;
}
// Draw the server's state at once, with no playback.
function snap() {
  const h = game.hand;
  newTable({ human: game.players.human.stack, jev: game.players.jev.stack });
  if (!h.result) for (const e of h.history) {
    if (e.street !== h.street) continue;
    table.bets[e.seat] = e.type === "raise to" ? e.amount : table.bets[e.seat] + e.amount;
  }
  table.pot = h.pot;
  table.played = h.history.length;
  table.street = h.street;
  drawCards("human", game.players.human.hole);
  drawCards("jev", game.players.jev.hole);
  drawChips();
  drawBoard(h.board.length, false);
  if (h.result) showResult();
  else jev("idle", "Your turn.");
  ready();
}
async function dealHand(stacks) {
  newTable(stacks);
  drawCards("human", game.players.human.hole, "in");
  drawCards("jev", null, "in");
  jev("idle", game.button === "human" ? "New hand. You're first." : "New hand. I'm first.");
  await wait(550);
  await catchUp();
  ready();
}
async function newMatch() {
  busy = true;
  controls();
  jev("idle", "Shuffling.");
  try { game = await request("/api/games", {}); }
  catch (e) { toast(e.message); jev("sad", "I couldn't start a match."); busy = false; $("#playing").hidden = $("#sizing").hidden = true; $("#after").hidden = false; $("#next").textContent = "Try again"; return; }
  history.replaceState(null, "", `?game=${game.id}`);
  await dealHand({ human: START, jev: START });
}
async function nextHand() {
  if (busy) return;
  if (!game || game.status === "gameOver") return newMatch();
  const stacks = { human: game.players.human.stack, jev: game.players.jev.stack };
  busy = true;
  $("#next").disabled = true;
  if (game.button === "human") jev("think", "Dealing. I'm first this time.");
  try { game = await request(`/api/games/${game.id}/next-hand`, { revision: game.revision }); }
  catch (e) { return recover(e); }
  finally { $("#next").disabled = false; }
  controls();
  await dealHand(stacks);
}
async function act(type) {
  const l = legal();
  if (type === "call" && l.check) type = "check";
  if (!l[type]) return;
  const amount = type === "raise" ? size : undefined;
  busy = true;
  applyEvent({ seat: "human", type: type === "raise" ? "raise to" : type, amount: type === "raise" ? size : l.call?.amount });
  controls();
  jev("think", type === "fold" ? "Folding?" : "Let me think.");
  try { game = await request(`/api/games/${game.id}/actions`, { revision: game.revision, type, amount }); }
  catch (e) { return recover(e); }
  await catchUp();
  if (!game.hand.result && game.hand.history[game.hand.history.length - 1].seat === "human") jev("idle", "Your turn.");
  ready();
}
function recover(error) {
  toast(error.state ? "This match moved on somewhere else. Here is the latest." : error.message);
  if (error.state) game = error.state;
  snap();
}

// ---------- input ----------
$("#fold").onclick = () => act("fold");
$("#call").onclick = () => act("call");
$("#raise").onclick = () => act("raise");
$("#next").onclick = nextHand;
$("#size").oninput = (e) => {
  const v = Number(e.target.value), { min, max } = e.target;
  setSize(v === Number(min) || v === Number(max) ? v : Math.round(v / 5) * 5);
};
// Arrow keys move by a whole step, so rounding cannot cancel them out.
$("#size").onkeydown = (e) => {
  const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
  if (step) { e.preventDefault(); setSize(size + step); }
};
document.querySelectorAll("[data-size]").forEach((b) => { b.onclick = () => preset(b.dataset.size); });
$("#help").onclick = () => { $("#rules").showModal(); $("#rules").scrollTop = 0; };
$("#new-match").onclick = () => busy || $("#confirm").showModal();
$("#restart").onclick = () => { $("#confirm").close(); newMatch(); };
document.querySelectorAll("dialog").forEach((d) => {
  d.onclick = (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); };
});
addEventListener("keydown", (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
  const key = e.key.toLowerCase();
  if (!$("#after").hidden) {
    if ((key === " " || key === "enter") && !e.target.closest("button, a")) { e.preventDefault(); nextHand(); }
  } else if (key === "f") act("fold");
  else if (key === "c") act("call");
  else if (key === "r") act("raise");
});

const id = new URLSearchParams(location.search).get("game");
if (id) request(`/api/games/${encodeURIComponent(id)}`).then((g) => { game = g; snap(); }, newMatch);
else newMatch();
