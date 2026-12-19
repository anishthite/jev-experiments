import { jev } from "/jev.js";

const $ = (s) => document.querySelector(s);
const FILES = "abcdefgh", NAME = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const latest = (list) => list[list.length - 1];
const board = $("#board"), squares = {}, pieces = {};

// positions[n] is the board after n half-moves. view is the one on screen.
let game = null, positions = [], view = 0, selected = null, drag = null, busy = false, stuck = false;

// ---------- positions ----------
function startPosition() {
  const at = {};
  for (const [i, t] of [..."rnbqkbnr"].entries()) {
    const f = FILES[i];
    at[f + 1] = { id: f + 1, color: "w", type: t };
    at[f + 2] = { id: f + 2, color: "w", type: "p" };
    at[f + 7] = { id: f + 7, color: "b", type: "p" };
    at[f + 8] = { id: f + 8, color: "b", type: t };
  }
  return { at, taken: [] };
}
function play({ at, taken }, { from, to, promotion }) {
  at = { ...at };
  const piece = at[from];
  // En passant: a pawn changes file but lands on an empty square.
  const caught = at[to] ? to : piece.type === "p" && from[0] !== to[0] ? to[0] + from[1] : null;
  if (caught) { taken = [...taken, at[caught]]; delete at[caught]; }
  delete at[from];
  at[to] = promotion ? { ...piece, type: promotion } : piece;
  if (piece.type === "k" && Math.abs(FILES.indexOf(from[0]) - FILES.indexOf(to[0])) === 2) {
    const [rookFrom, rookTo] = to[0] === "g" ? ["h", "f"] : ["a", "d"];
    at[rookTo + to[1]] = at[rookFrom + to[1]];
    delete at[rookFrom + to[1]];
  }
  return { at, taken };
}
function setGame(next) {
  const wasLive = !game || game.id !== next.id || view === positions.length - 1;
  game = next;
  positions = game.history.reduce((list, move) => [...list, play(latest(list), move)], [startPosition()]);
  if (wasLive || view >= positions.length) view = positions.length - 1;
  selected = null;
  draw();
}
const live = () => view === positions.length - 1;
const mine = () => game && game.status === "playing" && game.turn === game.playerColor && !busy;
const side = () => game.playerColor[0];

// ---------- drawing ----------
const spot = (square) => {
  const f = FILES.indexOf(square[0]), r = Number(square[1]) - 1;
  return side() === "w" ? [f, 7 - r] : [7 - f, r];
};
for (let r = 8; r >= 1; r--) for (let f = 0; f < 8; f++) {
  const el = document.createElement("button"), name = FILES[f] + r;
  el.dataset.square = name;
  el.setAttribute("role", "gridcell");
  el.tabIndex = -1;
  squares[name] = el;
  board.append(el);
}
squares.e2.tabIndex = 0;

function draw() {
  const { at } = positions[view], last = game.history[view - 1];
  const targets = new Set(selected ? game.legalMoves.filter((m) => m.from === selected).map((m) => m.to) : []);
  const inCheck = last && /[+#]$/.test(last.san || "") ? (last.color === "w" ? "b" : "w") : null;
  for (const [name, el] of Object.entries(squares)) {
    const [x, y] = spot(name), piece = at[name];
    el.style.left = `${x * 12.5}%`;
    el.style.top = `${y * 12.5}%`;
    el.className = ["square", (FILES.indexOf(name[0]) + Number(name[1])) % 2 && "dark",
      (last?.from === name || last?.to === name) && "last", selected === name && "selected",
      targets.has(name) && "target", targets.has(name) && piece && "capture",
      piece?.type === "k" && piece.color === inCheck && "check",
      live() && mine() && piece?.color === side() && "mine"].filter(Boolean).join(" ");
    el.setAttribute("aria-label", `${name}${piece ? `, ${piece.color === "w" ? "white" : "black"} ${NAME[piece.type]}` : ""}${targets.has(name) ? ", can move here" : ""}`);
    el.innerHTML = (x === 0 ? `<i class="rank">${name[1]}</i>` : "") + (y === 7 ? `<i class="file">${name[0]}</i>` : "");
  }
  const seen = new Set();
  for (const [name, { id, color, type }] of Object.entries(at)) {
    seen.add(id);
    const el = pieces[id] ||= board.appendChild(Object.assign(document.createElement("div"), { className: "piece" }));
    el.style.backgroundImage = `url(/pieces/${color}${type.toUpperCase()}.svg)`;
    el.style.transform = `translate(${spot(name).map((n) => n * 100 + "%").join()})`;
  }
  for (const id of Object.keys(pieces)) if (!seen.has(id)) { pieces[id].remove(); delete pieces[id]; }
  drawTaken();
  drawMoves();
  drawStatus();
}
function drawTaken() {
  const { at, taken } = positions[view];
  const worth = (color) => Object.values(at).reduce((sum, p) => sum + (p.color === color ? VALUE[p.type] : 0), 0);
  for (const [who, color] of [["you", side()], ["jev", side() === "w" ? "b" : "w"]]) {
    const other = color === "w" ? "b" : "w", lead = worth(color) - worth(other);
    const won = taken.filter((p) => p.color === other).map((p) => p.type).sort((a, b) => "pnbrq".indexOf(a) - "pnbrq".indexOf(b));
    $(`#taken-${who}`).innerHTML = (won.length ? `<div>${won.map((t) => `<img src="/pieces/${other}${t.toUpperCase()}.svg" alt="${NAME[t]}">`).join("")}</div>` : "") + (lead > 0 ? `<span>+${lead}</span>` : "");
  }
}
function drawMoves() {
  const list = $("#moves"), button = (n) => {
    const b = document.createElement("button");
    b.textContent = game.history[n].san;
    if (view === n + 1) b.setAttribute("aria-current", "true");
    b.onclick = () => show(n + 1);
    return b;
  };
  list.replaceChildren();
  for (let n = 0; n < game.history.length; n += 2) {
    const row = document.createElement("li");
    row.append(`${n / 2 + 1}.`, button(n));
    if (game.history[n + 1]) row.append(button(n + 1));
    list.append(row);
  }
  // Scroll only the list. scrollIntoView would move the page too.
  const current = list.querySelector("[aria-current]");
  if (current) {
    list.scrollTop = current.offsetTop - list.offsetTop - list.clientHeight / 2;
    list.scrollLeft = current.offsetLeft - list.offsetLeft - list.clientWidth / 2;
  }
  for (const b of document.querySelectorAll("[data-step]")) b.disabled = "firstback".includes(b.dataset.step) ? view === 0 : live();
}
function drawStatus() {
  const over = game.status === "finished", won = game.result === game.playerColor;
  let title = over ? (game.result === "draw" ? "Draw" : won ? "You win" : "Jev wins") : game.turn === game.playerColor ? "Your move" : "Jev's move";
  let detail = over ? (game.result === "draw" ? (game.legalMoves.length ? "Neither side can force a win" : "Stalemate") : "Checkmate") : game.check && game.turn === game.playerColor ? "You're in check" : "";
  if (!live()) { title = "Looking back"; detail = view ? `After move ${Math.ceil(view / 2)}` : "Starting position"; }
  $("#status").textContent = title;
  $("#detail").textContent = detail;
  const action = !live() ? "Back to the game" : over ? "Play again" : stuck ? "Ask Jev again" : "";
  $("#action").hidden = !action;
  $("#action").textContent = action;
}
function show(n) {
  view = Math.max(0, Math.min(positions.length - 1, n));
  selected = null;
  draw();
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
function comment() {
  const m = latest(game.history);
  if (game.status === "finished") return game.result === "draw" ? jev("idle", "A draw. Fair enough.") : game.result === game.playerColor ? jev("sad", "You got me. Good game.") : jev("happy", "Checkmate. Good game.");
  if (!m) return jev("idle", game.playerColor === "white" ? "You have white. Go ahead." : "I have white. I'll start.");
  if (m.color === side()) return;
  if (m.san.includes("+")) jev("happy", "Check.");
  else if (m.promotion) jev("happy", `I have a new ${NAME[m.promotion]}.`);
  else if (m.captured) jev("happy", `I'll take that ${NAME[m.captured]}.`);
  else if (m.san.startsWith("O-O")) jev("idle", "I'll castle. Your move.");
  else jev("idle", `${NAME[m.piece][0].toUpperCase() + NAME[m.piece].slice(1)} to ${m.to}. Your move.`);
}
function begin(next) {
  stuck = false;
  busy = false;
  for (const id of Object.keys(pieces)) { pieces[id].remove(); delete pieces[id]; }
  setGame(next);
  history.replaceState(null, "", `?game=${game.id}`);
  try { localStorage.setItem("jev-chess", game.id); } catch {}
  comment();
  if (game.status === "playing" && game.turn !== game.playerColor) askJev();
}
async function newGame(playerColor) {
  jev("idle", "Setting up the board.");
  try { begin(await request("/api/games", { playerColor })); }
  catch (e) { toast(e.message); jev("sad", "I couldn't start a game. Try New."); }
}
async function move(from, to, promotion) {
  const legal = game.legalMoves.filter((m) => m.from === from && m.to === to);
  if (!legal.length || !mine()) return draw();
  if (legal.length > 1 && !promotion) return choosePromotion(from, to);
  const before = game, chosen = legal.find((m) => m.promotion === promotion) || legal[0];
  const { type, color } = latest(positions).at[from];
  busy = true;
  // Show the move now. The server's answer replaces it.
  setGame({ ...game, turn: game.turn === "white" ? "black" : "white", check: false, legalMoves: [], history: [...game.history, { ...chosen, piece: type, color }] });
  jev("think", "Let me think.");
  try {
    const data = await request(`/api/games/${before.id}/moves`, { from, to, promotion: chosen.promotion });
    if (game.id !== before.id) return;
    busy = false;
    setGame(data.game);
  } catch (e) {
    if (game.id !== before.id) return;
    busy = false;
    toast(e.message);
    setGame(before);
    jev("idle", "That didn't go through. Still your move.");
    return;
  }
  if (game.status === "finished") comment();
  else await askJev();
}
async function askJev() {
  const { id } = game;
  busy = true;
  stuck = false;
  jev("think", "Let me think.");
  drawStatus();
  try {
    const data = await request(`/api/games/${id}/jev-move`, {});
    if (game.id !== id) return;
    busy = false;
    setGame(data.game);
    comment();
  } catch (e) {
    if (game.id !== id) return;
    busy = false;
    stuck = true;
    jev("sad", e.status === 503 ? "I'm not connected to my model here." : "I lost my train of thought.");
    drawStatus();
  }
}
// Moves can also arrive through the API, so keep an eye on the game.
async function refresh() {
  if (!game || busy || drag || document.hidden || game.status === "finished") return;
  const { id, updatedAt } = game;
  const fresh = await request(`/api/games/${id}`).catch(() => null);
  if (!fresh || busy || drag || game.id !== id || game.updatedAt !== updatedAt || fresh.updatedAt === updatedAt) return;
  stuck = false;
  setGame(fresh);
  comment();
}
setInterval(refresh, 2500);

function choosePromotion(from, to) {
  $("#promote-options").replaceChildren(...["q", "r", "b", "n"].map((t) => {
    const b = document.createElement("button");
    b.innerHTML = `<img src="/pieces/${side()}${t.toUpperCase()}.svg" alt="">${NAME[t]}`;
    b.onclick = () => { $("#promote").close(); move(from, to, t); };
    return b;
  }));
  promotePressed = false;
  $("#promote").showModal();
}

// ---------- board input ----------
function choose(square) {
  if (!live() || !mine()) return false;
  if (selected && game.legalMoves.some((m) => m.from === selected && m.to === square)) { move(selected, square); return true; }
  const own = positions[view].at[square]?.color === side();
  selected = own && selected !== square ? square : null;
  draw();
  return false;
}
const squareAt = (x, y) => document.elementFromPoint(x, y)?.closest?.("[data-square]")?.dataset.square;
const clearOver = () => board.querySelector(".over")?.classList.remove("over");
board.addEventListener("pointerdown", (e) => {
  if (e.button || drag) return;
  const square = e.target.closest("[data-square]")?.dataset.square;
  if (!square) return;
  e.preventDefault();
  const again = selected === square;
  if (again) selected = null;
  if (choose(square) || selected !== square) return;
  board.setPointerCapture(e.pointerId);
  drag = { square, again, pointer: e.pointerId, x: e.clientX, y: e.clientY, moved: false, el: pieces[positions[view].at[square].id] };
});
board.addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.pointer) return;
  if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return;
  drag.moved = true;
  drag.el.classList.add("dragging");
  const box = board.getBoundingClientRect(), half = box.width / 16;
  drag.el.style.transform = `translate(${e.clientX - box.left - half}px, ${e.clientY - box.top - half}px)`;
  clearOver();
  const over = squareAt(e.clientX, e.clientY);
  if (over && squares[over].classList.contains("target")) squares[over].classList.add("over");
});
function drop(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  const { square, again, moved, el } = drag;
  drag = null;
  clearOver();
  const to = moved && e.type === "pointerup" && squareAt(e.clientX, e.clientY);
  if (to && to !== square && game.legalMoves.some((m) => m.from === square && m.to === to)) {
    move(square, to);
    void el.offsetWidth; // settle in place with no slide
  } else {
    if (moved || again) selected = null;
    draw();
  }
  el.classList.remove("dragging");
}
board.addEventListener("pointerup", drop);
board.addEventListener("pointercancel", drop);
board.addEventListener("click", (e) => {
  // Pointer clicks are handled above. This is Enter or Space, or a screen reader.
  const square = e.target.closest("[data-square]")?.dataset.square;
  if (square && e.detail === 0) choose(square);
});
board.addEventListener("keydown", (e) => {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  const square = e.target.dataset.square;
  if (!step || !square) return;
  e.preventDefault();
  e.stopPropagation();
  const flip = side() === "w" ? 1 : -1;
  const next = FILES[FILES.indexOf(square[0]) + step[0] * flip] + (Number(square[1]) + step[1] * flip);
  if (!squares[next]) return;
  e.target.tabIndex = -1;
  squares[next].tabIndex = 0;
  squares[next].focus();
});

// ---------- other input ----------
const STEPS = { first: () => 0, back: () => view - 1, next: () => view + 1, last: () => positions.length - 1 };
document.querySelectorAll("[data-step]").forEach((b) => { b.onclick = () => show(STEPS[b.dataset.step]()); });
addEventListener("keydown", (e) => {
  if (!game || e.ctrlKey || e.metaKey || e.altKey || document.querySelector("dialog[open]")) return;
  const step = { ArrowLeft: "back", ArrowRight: "next", Home: "first", End: "last" }[e.key];
  if (step) { e.preventDefault(); show(STEPS[step]()); }
  else if (e.key === "Escape") { selected = null; draw(); }
});
function openNew() {
  $("#new-note").textContent = game?.status === "playing" && game.history.length ? "This ends the game you're playing. White moves first." : "White moves first.";
  $("#new").showModal();
}
$("#new-game").onclick = openNew;
$("#action").onclick = () => (!live() ? show(positions.length - 1) : game.status === "finished" ? openNew() : askJev());
document.querySelectorAll("[data-color]").forEach((b) => { b.onclick = () => { $("#new").close(); newGame(b.dataset.color); }; });
$("#help").onclick = () => {
  const url = `${location.origin}/api/games/${game?.id || "GAME_ID"}`;
  $("#api-code").textContent = `# Position and legal moves\ncurl ${url}\n\n# Make a move\ncurl -X POST ${url}/moves \\\n  -H 'Content-Type: application/json' \\\n  -d '{"from":"e2","to":"e4"}'\n\n# Ask Jev to reply\ncurl -X POST ${url}/jev-move`;
  $("#api").showModal();
  $("#api").scrollTop = 0;
};
$("#copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("#api-code").textContent); $("#copy").textContent = "Copied"; }
  catch { $("#copy").textContent = "Copy failed"; }
  setTimeout(() => { $("#copy").textContent = "Copy"; }, 1600);
};
// A tap opens this dialog on pointerdown, so the click from that same tap must not choose a piece or close it.
let promotePressed = false;
$("#promote").addEventListener("pointerdown", () => { promotePressed = true; });
$("#promote").addEventListener("click", (e) => { if (e.detail && !promotePressed) e.stopImmediatePropagation(); }, true);
document.querySelectorAll("dialog").forEach((d) => {
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
  d.addEventListener("close", () => { if (d.id === "promote" && game) { selected = null; draw(); } });
});

// Pick up the game in the link, or the last one played here.
let id = new URLSearchParams(location.search).get("game");
try { id ||= localStorage.getItem("jev-chess"); } catch {}
if (id) request(`/api/games/${encodeURIComponent(id)}`).then(begin, () => newGame("white"));
else newGame("white");
