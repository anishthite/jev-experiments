// Everything interactive on the page. Data comes from data.js, simulators from sims.js.
const D = window.DATA, $ = (id) => document.getElementById(id);
const JEV = "typesafe/jev-1.16", GEMINI = "google/gemini-decision-2";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const money = (x, n = 2) => (x < 0 ? "−$" : "$") + Math.abs(x).toFixed(n);
const signed = (x, n = 2) => (x > 0 ? "+" : "") + money(x, n);
const short = (id) => id.split("/")[1];
const MOVES = { h: "hit", s: "stand", d: "double" };
const jevDealer = Sims.gridDealer(D.jevDealer, D.dealerHands);
const deck = () => [...Sims.FRESH];

function el(tag, props = {}, ...kids) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}
function svgEl(tag, attrs = {}, text) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const k in attrs) node.setAttribute(k, attrs[k]);
  if (text !== undefined) node.textContent = text;
  return node;
}
/** Buttons where exactly one is pressed. Returns a function that reads the current choice. */
function segmented(box, options, onChange) {
  let current = options[0][0];
  for (const [value, label] of options) {
    const b = el("button", { type: "button", textContent: label, onclick: () => set(value) });
    b.dataset.value = value;
    box.append(b);
  }
  const paint = () => [...box.children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.value === current));
  function set(value) { current = value; paint(); onChange(value); }
  paint();
  return { get: () => current, set };
}
const tip = $("tip");
function hover(node, text) {
  node.addEventListener("pointermove", (e) => {
    tip.textContent = typeof text === "function" ? text() : text;
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, e.clientX + 14)) + "px";
    tip.style.top = (e.clientY + h + 24 > innerHeight ? e.clientY - h - 12 : e.clientY + 16) + "px";
  });
  node.addEventListener("pointerleave", () => { tip.hidden = true; });
}
addEventListener("scroll", () => { tip.hidden = true; }, { passive: true });

/** Redraws a chart at its real width, so text stays the same size on phones. */
function responsive(svg, draw) {
  let last = 0;
  new ResizeObserver(() => {
    const w = Math.round(svg.parentElement.clientWidth);
    if (w && w !== last) { last = w; draw(w); }
  }).observe(svg.parentElement);
}
function frame(svg, w, h) {
  svg.replaceChildren();
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
}
const handName = (h) => {
  const t = h.replace(/\D/g, "");
  return h[0] === "s" ? "soft " + t : t;
};
const valueOf = (dealer, hand, up) => D.values[dealer][D.hands.indexOf(hand)]?.[D.upcards.indexOf(up)];
const asMoves = (v) => Object.fromEntries(v.map((x, i) => [["hit", "stand", "double"][i], x]));

// ---------- play against Jev ----------
{
  const SUITS = ["♠", "♥", "♦", "♣"], FACE = { 1: "A", 11: "J", 12: "Q", 13: "K" };
  let cards, mine = [], theirs = [], over = true, bet = 10, hands = 0, net = 0, cost = 0, note = "";
  const ranks = (hand) => hand.map((c) => c.r);
  const total = (hand) => Sims.value(ranks(hand));
  const say = (hand) => { const [t, s] = total(hand); return (s && t < 21 ? "soft " : "") + t; };
  const cardNode = (c) => c
    ? el("div", { className: "card" + ("♥♦".includes(c.s) ? " red" : ""), ariaLabel: (FACE[c.r] || c.r) + c.s }, el("span", { textContent: FACE[c.r] || c.r }), el("span", { textContent: c.s }))
    : el("div", { className: "card back", ariaLabel: "Face-down card" });
  const draw = () => cards.pop();

  function paint() {
    $("dealer-cards").replaceChildren(...(over ? theirs : [theirs[0], null]).map(cardNode));
    $("my-cards").replaceChildren(...mine.map(cardNode));
    $("dealer-name").textContent = over && theirs.length ? "Jev: " + say(theirs) : "Jev";
    $("my-name").textContent = mine.length ? "You: " + say(mine) : "You";
    $("b-hit").disabled = $("b-stand").disabled = over;
    $("b-double").disabled = over || mine.length !== 2;
    $("b-deal").disabled = !over;
    $("t-hands").textContent = hands;
    $("t-net").textContent = signed(net, net % 1 ? 2 : 0);
    $("t-cost").textContent = money(cost);
    $("play-read").textContent = note;
  }
  function finish(won, how) {
    over = true; hands++; net += won;
    note = [note, how, won > 0 ? `You win ${money(won, won % 1 ? 2 : 0)}.` : won < 0 ? `You lose ${money(-won, 0)}.` : "Nobody wins."].filter(Boolean).join(" ");
    paint();
  }
  function deal() {
    cards = [];
    for (let r = 1; r <= 13; r++) for (const s of SUITS) cards.push({ r, s });
    for (let i = 51; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
    mine = [draw(), draw()]; theirs = [draw(), draw()]; over = false; bet = 10; note = "";
    const a = total(mine)[0] === 21, b = total(theirs)[0] === 21;
    if (a || b) return finish(a && b ? 0 : a ? 15 : -10, a && b ? "You both have blackjack." : a ? "Blackjack." : "Jev has blackjack.");
    note = "Your move.";
    paint();
  }
  function judge(move) {
    const [t, s] = total(mine), name = (s ? "s" : "h") + t, up = theirs[0].r === 1 ? "A" : String(Math.min(theirs[0].r, 10));
    const v = (mine.length > 2 && valueOf("jev", name + "+", up)) || valueOf("jev", name, up);
    if (!v) return;
    const m = asMoves(v);
    if (mine.length > 2) delete m.double;
    const best = Object.keys(m).reduce((a, b) => (m[b] > m[a] ? b : a)), lost = (m[best] - m[move]) / 10;
    cost += lost;
    const verb = { hit: "Hitting", stand: "Standing", double: "Doubling" };
    note = lost < 0.05 ? `${verb[move]} on ${say(mine)} was right.` : `${verb[move]} on ${say(mine)} costs ${money(lost)} on average. The best move was to ${best}.`;
  }
  function dealerTurn() {
    const t = total(mine)[0];
    let drew = 0;
    while (total(theirs)[0] < 21 && jevDealer(...total(theirs), t)) { theirs.push(draw()); drew++; }
    const d = total(theirs)[0];
    finish(d > 21 || t > d ? bet : t < d ? -bet : 0, d > 21 ? `Jev busts with ${d}.` : `Jev ${drew ? "draws and " : ""}stops on ${d}.`);
  }
  function act(move) {
    judge(move);
    if (move === "stand") return dealerTurn();
    mine.push(draw());
    if (move === "double") bet = 20;
    const t = total(mine)[0];
    if (t > 21) return finish(-bet, "You bust.");
    if (move === "double" || t === 21) return dealerTurn();
    paint();
  }
  $("b-deal").onclick = deal;
  for (const m of ["hit", "stand", "double"]) $("b-" + m).onclick = () => act(m);
  deal();
}

// ---------- luck ----------
{
  const CHARTS = {
    best: ["best possible chart", D.charts.house, D.exact.chartHouse],
    textbook: ["textbook chart", D.charts.textbook, D.exact.textbook],
  };
  const who = (id) => {
    if (CHARTS[id]) { const [name, letters, exact] = CHARTS[id]; return { name, letters, exact }; }
    const m = D.models.find((x) => x.id === id);
    return { name: short(id), letters: m.answers, exact: [m.house, m.jev] };
  };
  for (const [box, start] of [["luck-a", GEMINI], ["luck-b", JEV]]) {
    $(box).append(el("optgroup", { label: "Charts" }, ...Object.entries(CHARTS).map(([v, c]) => el("option", { value: v, textContent: c[0] }))),
      el("optgroup", { label: "Models, best first" }, ...D.models.map((m) => el("option", { value: m.id, textContent: short(m.id) }))));
    $(box).value = start;
    $(box).onchange = () => reset();
  }
  const MAX = 1e6, svg = $("luck-svg"), H = 300, L = 46, T = 10, B = 28;
  const marks = Array.from({ length: 251 }, (_, i) => Math.round(10 ** (1 + i * 0.02)));
  let job = 0, width = 0, runs = [];
  const seat = segmented($("luck-dealer"), [["house", "Normal dealer"], ["jev", "Jev deals"]], () => reset());

  function draw() {
    if (!width) return;
    const w = width, R = 8, x = (n) => L + (Math.log10(n) - 1) / 5 * (w - L - R), lo = -30, hi = 20;
    const y = (v) => T + (hi - Math.max(lo, Math.min(hi, v))) / (hi - lo) * (H - T - B);
    frame(svg, w, H);
    for (const v of [20, 10, 0, -10, -20, -30]) svg.append(svgEl("line", { class: "axis", x1: L, x2: w - R, y1: y(v), y2: y(v) }), svgEl("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, signed(v, 0)));
    for (const [n, t] of [[10, "10"], [100, "100"], [1000, "1,000"], [1e4, "10K"], [1e5, "100K"], [1e6, "1M hands"]]) svg.append(svgEl("text", { x: x(n), y: H - 8, "text-anchor": n === 10 ? "start" : n === 1e6 ? "end" : "middle" }, t));
    svg.append(svgEl("line", { x1: x(370), x2: x(370), y1: T, y2: H - B, stroke: "var(--line-strong)" }), svgEl("text", { x: x(370) + 6, y: H - B - 6 }, "370 live hands"));
    runs.forEach((r, i) => {
      const color = ["var(--blue)", "var(--yellow)"][i];
      svg.append(svgEl("line", { x1: L, x2: w - R, y1: y(r.exact), y2: y(r.exact), stroke: color, "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
      if (r.points.length > 1) svg.append(svgEl("path", { d: "M" + r.points.map(([n, v]) => x(n).toFixed(1) + " " + y(v).toFixed(1)).join("L"), fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round" }));
    });
  }
  function reset() {
    job++;
    const col = seat.get() === "house" ? 0 : 1;
    runs = ["luck-a", "luck-b"].map((id) => { const p = who($(id).value); return { ...p, exact: p.exact[col], points: [], n: 0, total: 0, next: 0, deck: deck(), play: Sims.player(p.letters, D.hands) }; });
    $("luck-run").disabled = false;
    $("luck-read").textContent = `In the long run, ${runs.map((r) => `${r.name} ${r.exact < 0 ? "loses" : "wins"} ${money(Math.abs(r.exact))}`).join(" and ")} per $100 bet.`;
    draw();
  }
  function run() {
    reset();
    const mine = job, dealer = seat.get() === "house" ? Sims.houseDealer : jevDealer;
    $("luck-run").disabled = true;
    let step = 0;
    const tick = () => {
      if (mine !== job) return;
      const until = reduced ? marks.length : Math.min(marks.length, step + 2), clock = performance.now();
      while (step < until) {
        for (const r of runs) {
          while (r.n < marks[step]) { r.total += Sims.playHand(r.play, dealer, Math.random, r.deck); r.n++; }
          r.points.push([r.n, 100 * r.total / r.n]);
        }
        step++;
        if (performance.now() - clock > 60) break;
      }
      draw();
      const n = runs[0].n, at = (k) => runs.map((r) => `${r.name} ${signed(r.points.findLast((p) => p[0] <= k)[1])}`).join(", ");
      $("luck-read").textContent = `After ${n.toLocaleString("en-US")} hands: ${at(n)}.` + (n >= 400 ? ` After 370, it looked like ${at(380)}.` : "");
      if (step < marks.length) requestAnimationFrame(tick); else $("luck-run").disabled = false;
    };
    tick();
  }
  $("luck-run").onclick = run;
  responsive(svg, (w) => { width = w; draw(); });
  reset();
}

// ---------- value of each move ----------
{
  const hands = D.hands.filter((h) => !h.endsWith("+") && h !== "h4");
  $("v-hand").append(...hands.map((h) => el("option", { value: h, textContent: handName(h) })));
  $("v-up").append(...D.upcards.map((u) => el("option", { value: u, textContent: u === "A" ? "ace" : u })));
  $("v-hand").value = "h14"; $("v-up").value = "6";
  const seat = segmented($("v-dealer"), [["house", "Normal dealer"], ["jev", "Jev deals"]], () => draw());
  function draw() {
    const hand = $("v-hand").value, up = $("v-up").value, upName = up === "A" ? "an ace" : up === "8" ? "an 8" : "a " + up;
    const m = asMoves(valueOf(seat.get(), hand, up)), other = asMoves(valueOf(seat.get() === "jev" ? "house" : "jev", hand, up));
    const top = (o) => Object.keys(o).reduce((a, b) => (o[b] > o[a] ? b : a)), best = top(m);
    $("v-moves").replaceChildren(...Object.entries(m).map(([name, v]) => {
      const size = Math.min(50, Math.abs(v) / 2), bar = el("i");
      bar.style.left = (v < 0 ? 50 - size : 50) + "%"; bar.style.width = size + "%";
      return el("div", { className: "move" + (name === best ? " best" : "") }, el("span", { textContent: name }), el("div", { className: "track" }, bar), el("output", { textContent: (v < -100 ? "‹ " : "") + signed(v) }));
    }));
    $("v-read").textContent = `With ${handName(hand)} against ${upName}, ${best} is best when ${seat.get() === "jev" ? "Jev" : "a normal dealer"} is dealing. ` +
      (top(other) === best ? "The other dealer wouldn't change that." : `Against ${seat.get() === "jev" ? "a normal dealer" : "Jev"} you should ${top(other)}.`);
    const t = +hand.slice(1), soft = hand[0] === "s", names = ["A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "J", "Q", "K"];
    let bust = 0;
    $("v-next").replaceChildren(...names.map((n, i) => {
      const add = Math.min(i + 1, 10), raw = i === 0 && t + 11 <= 21 ? t + 11 : t + add, now = raw > 21 && soft ? raw - 10 : raw;
      if (now > 21) bust++;
      return el("div", { className: now > 21 ? "bust" : "" }, el("b", { textContent: n }), now > 21 ? "✕" : String(now));
    }));
    $("v-next-title").textContent = bust ? `If you hit, ${bust} of the 13 ranks bust you:` : "If you hit, no card can bust you:";
  }
  $("v-hand").onchange = $("v-up").onchange = draw;
  draw();
}

// ---------- ranking and mistake map ----------
{
  let chosen = GEMINI;
  const two = D.hands.filter((h) => !h.endsWith("+"));
  const rows = [...D.models.slice(0, 15).map((m) => [m.id, m.house]), ["perfect play", D.exact.perfectHouse], ["textbook chart", D.exact.textbook[0]], ["copy the dealer", D.exact.copy], ["never risk a bust", D.exact.neverBust]].sort((a, b) => b[1] - a[1]);
  const pick = (id) => { chosen = id; const has = D.models.find((m) => m.id === id).cardAnswers; if (!has && view.get() === "cards") view.set("full"); else draw(); };
  for (const [id, v] of rows) {
    const model = id.includes("/"), bar = el("span", { className: "bar" });
    bar.style.width = Math.max(1, -v / 8 * 100) + "%";
    const row = el(model ? "button" : "div", { className: "rank" + (model ? "" : " still") }, el("span", { textContent: model ? short(id) : id }), bar, el("span", { textContent: (-v).toFixed(2) }));
    if (model) { row.dataset.id = id; row.onclick = () => pick(id); }
    $("rank").append(row);
  }
  const view = segmented($("map-view"), [["full", "Told the total"], ["cards", "Cards only"]], () => draw());
  function draw() {
    const m = D.models.find((x) => x.id === chosen), cards = view.get() === "cards", letters = cards ? m.cardAnswers : m.answers;
    $("map-view").children[1].disabled = !m.cardAnswers;
    document.querySelectorAll("#rank button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.id === chosen));
    $("map-title").textContent = `${short(chosen)}: loses ${money(-(cards ? m.cards : m.house))}`;
    $("map-read").textContent = m.cardAnswers ? "Point at a square for the details." : "Point at a square for the details. This model wasn't tested with cards only.";
    $("map").replaceChildren(el("tr", {}, el("th", { textContent: "hand" }), ...D.upcards.map((u) => el("th", { textContent: u }))), ...two.map((h, i) => {
      const tr = el("tr", { className: h === "s12" ? "gap" : "" }, el("th", { scope: "row", textContent: handName(h) }));
      D.upcards.forEach((u, j) => {
        const a = letters[D.hands.indexOf(h) * 10 + j], v = asMoves(valueOf("house", h, u)), best = Object.keys(v).reduce((p, q) => (v[q] > v[p] ? q : p));
        const lost = v[best] - v[MOVES[a] || "stand"], td = el("td", { textContent: a === "." ? "–" : a.toUpperCase(), className: lost < 1 ? "" : lost < 10 ? "c1" : lost < 30 ? "c2" : "c3" });
        const text = `${handName(h)} against ${u === "A" ? "an ace" : u}: ` + (a === "." ? "no answer. " : `${MOVES[a]}. `) + (lost < 0.05 ? "That's the best move." : `${best[0].toUpperCase() + best.slice(1)} is better by ${money(lost)}.`);
        td.onpointerenter = td.onclick = () => { $("map-read").textContent = text; };
        tr.append(td);
      });
      return tr;
    }));
  }
  draw();
  const num = (x) => el("td", { className: "num", textContent: x === null ? "not run" : signed(x) });
  $("all-models").append(el("thead", {}, el("tr", {}, ...["#", "Model", "Normal dealer", "Short prompt", "Cards only", "Against Jev"].map((t, i) => el("th", { textContent: t, className: i === 1 ? "" : "num" })))),
    el("tbody", {}, ...D.models.map((m, i) => el("tr", {}, el("td", { className: "num", textContent: i + 1 }), el("td", {}, el("button", { className: "linkish", textContent: short(m.id), title: "Show this model's choices", onclick: () => { pick(m.id); $("models").scrollIntoView({ behavior: reduced ? "auto" : "smooth" }); } })), num(m.house), num(m.short), num(m.cards), num(m.jev)))));
}

// ---------- with and without the total ----------
responsive($("cards-svg"), (w) => {
  const svg = $("cards-svg"), list = D.models.filter((m) => m.cards !== null).sort((a, b) => b.cards - a.cards), L = w < 520 ? 150 : 210, R = 62, rh = 27, H = list.length * rh + 30;
  const x = (v) => L + -v / 34 * (w - L - R);
  frame(svg, w, H);
  for (const v of [0, -10, -20, -30]) svg.append(svgEl("line", { class: "axis", x1: x(v), x2: x(v), y1: 0, y2: H - 24 }), svgEl("text", { x: x(v), y: H - 8, "text-anchor": "middle" }, money(-v, 0)));
  list.forEach((m, i) => {
    const y = i * rh + 14, hit = svgEl("rect", { class: "hit", x: 0, y: y - rh / 2, width: w, height: rh });
    svg.append(svgEl("text", { x: 0, y: y + 4, class: m.id === GEMINI ? "strong" : "" }, w < 520 ? short(m.id).slice(0, 19) : short(m.id)), svgEl("line", { x1: x(m.house), x2: x(m.cards), y1: y, y2: y, stroke: "var(--line-strong)", "stroke-width": 2 }),
      ...[["house", "--blue"], ["cards", "--yellow"]].map(([k, c]) => svgEl("circle", { cx: x(m[k]), cy: y, r: 5, fill: `var(${c})`, stroke: "var(--bg)", "stroke-width": 2 })),
      svgEl("text", { x: x(m.cards) + 11, y: y + 4, class: "strong" }, money(-m.cards)), hit);
    hover(hit, `${short(m.id)}: loses ${money(-m.house)} with the total, ${money(-m.cards)} without it`);
  });
});

// ---------- the dealer's chair ----------
{
  let mine = 14, width = 0;
  const totals = [12, 13, 14, 15, 16, 17, 18, 19, 20, 21], svg = $("end-svg");
  const heads = totals.map((p) => el("button", { type: "button", textContent: p, ariaLabel: "You stop on " + p, onclick: () => choose(p) }));
  $("heat").append(el("tr", {}, el("th", { textContent: "Jev has" }), ...heads.map((b) => el("th", {}, b))), ...[12, 13, 14, 15, 16, 17, 18, 19, 20].map((t) => {
    const tr = el("tr", { className: t === 17 ? "rule" : "" }, el("th", { scope: "row", textContent: t }));
    totals.forEach((p, j) => {
      const h = D.jevHitChance[D.dealerHands.indexOf("h" + t) * 10 + j], td = el("td", { textContent: h, onclick: () => choose(p) });
      td.style.setProperty("--h", h);
      td.dataset.p = p;
      hover(td, `Jev has ${t}, you stopped on ${p}: ${h}% to draw. A normal dealer always ${t < 17 ? "draws" : "stops"}.`);
      tr.append(td);
    });
    return tr;
  }));
  const outcome = (end) => { let win = end.bust || 0, tie = 0; for (const k in end) if (k !== "bust") { if (+k < mine) win += end[k]; if (+k === mine) tie += end[k]; } return [win, tie, 1 - win - tie]; };
  function choose(p) {
    mine = p;
    heads.forEach((b) => b.setAttribute("aria-pressed", +b.textContent === p));
    document.querySelectorAll("#heat td").forEach((td) => td.classList.toggle("sel", +td.dataset.p === p));
    draw();
  }
  function draw() {
    const jev = D.endings.jev[mine], house = D.endings.house[mine], pc = (x) => Math.round(100 * x) + "%";
    $("end-title").textContent = `You stop on ${mine}. Where does the dealer finish?`;
    const a = outcome(jev), b = outcome(house);
    $("end-read").textContent = `You win ${pc(a[0])} of the time against Jev and ${pc(b[0])} against a normal dealer.` + (a[1] > 0.005 || b[1] > 0.005 ? ` Ties: ${pc(a[1])} and ${pc(b[1])}.` : "");
    if (!width) return;
    const w = width, H = 240, L = 36, B = 24, T = 8, keys = ["≤14", "15", "16", "17", "18", "19", "20", "21", "bust"], max = 0.45;
    const get = (e, k) => (k === "≤14" ? Object.keys(e).reduce((s, q) => s + (+q <= 14 ? e[q] : 0), 0) : e[k] || 0);
    const bw = (w - L) / keys.length, y = (v) => T + (1 - v / max) * (H - T - B), bar = Math.min(16, bw / 2 - 3);
    frame(svg, w, H);
    for (const v of [0, 0.1, 0.2, 0.3, 0.4]) svg.append(svgEl("line", { class: "axis", x1: L, x2: w, y1: y(v), y2: y(v) }), svgEl("text", { x: L - 6, y: y(v) + 4, "text-anchor": "end" }, pc(v)));
    keys.forEach((k, i) => {
      const cx = L + bw * (i + 0.5), vals = [get(jev, k), get(house, k)];
      vals.forEach((v, j) => {
        if (!v) return;
        const x = j ? cx + 1 : cx - bar - 1, top = y(v), r = Math.min(3, y(0) - top);
        svg.append(svgEl("path", { d: `M${x} ${y(0)}V${top + r}q0 -${r} ${r} -${r}h${bar - 2 * r}q${r} 0 ${r} ${r}V${y(0)}Z`, fill: j ? "var(--yellow)" : "var(--blue)" }));
      });
      svg.append(svgEl("text", { x: cx, y: H - 6, "text-anchor": "middle", class: k === "bust" ? "strong" : "" }, k));
      const hit = svgEl("rect", { class: "hit", x: cx - bw / 2, y: T, width: bw, height: H - T });
      svg.append(hit);
      hover(hit, `${k === "bust" ? "Busts" : "Finishes on " + (k === "≤14" ? "14 or less" : k)}: Jev ${pc(vals[0])}, normal dealer ${pc(vals[1])}`);
    });
  }
  responsive(svg, (w) => { width = w; draw(); });
  choose(14);
}
responsive($("chairs-svg"), (w) => {
  const svg = $("chairs-svg"), L = 10, R = 14, x = (v) => L + (v + 12) / 102 * (w - L - R), step = 11, placed = [];
  const spots = [...D.dealers].map((d) => { const cx = x(d.perfect); let k = 0; while (placed.some((p) => p.k === k && Math.abs(p.cx - cx) < step)) k++; placed.push({ cx, k }); return { d, cx, k }; });
  const tall = Math.max(...spots.map((s) => s.k)), base = 34 + tall * step, H = base + 44;
  frame(svg, w, H);
  for (const v of [0, 20, 40, 60, 80]) svg.append(svgEl("line", { class: "axis", x1: x(v), x2: x(v), y1: 20, y2: base + 12 }), svgEl("text", { x: x(v), y: base + 28, "text-anchor": "middle" }, v ? signed(v, 0) : "$0"));
  svg.append(svgEl("line", { class: "axis", x1: 0, x2: w, y1: base + 12, y2: base + 12 }));
  for (const { d, cx, k } of spots) {
    const cy = base - k * step, dot = svgEl("circle", { cx, cy, r: 4.5, fill: d.id === JEV ? "var(--blue)" : "var(--faint)", stroke: "var(--bg)", "stroke-width": 1.5 }), hit = svgEl("circle", { class: "hit", cx, cy, r: 9 });
    svg.append(dot, hit);
    hover(hit, `${short(d.id)}: a perfect player makes ${signed(d.perfect)} per $100`);
  }
  const j = spots[0], worst = spots.at(-1);
  svg.append(svgEl("text", { x: 0, y: base - 16, class: "strong" }, "Jev"), svgEl("text", { x: w - R, y: base - 16, "text-anchor": "end" }, short(worst.d.id)), svgEl("text", { x: x(0) + 18, y: 30 }, w < 520 ? "the casino rule" : "models that play the casino rule, or close to it"));
});
$("all-dealers").append(el("thead", {}, el("tr", {}, ...["#", "Dealer", "Perfect player", "Textbook player"].map((t, i) => el("th", { textContent: t, className: i === 1 ? "" : "num" })))),
  el("tbody", {}, ...D.dealers.map((d, i) => el("tr", {}, ...[i + 1, short(d.id), signed(d.perfect), signed(d.textbook)].map((t, j) => el("td", { textContent: t, className: j === 1 ? "" : "num" }))))));

// ---------- strategy chart ----------
{
  const rows = [["8 or less", "h8"], ["9", "h9"], ["10", "h10"], ["11", "h11"], ["12", "h12"], ["13", "h13"], ["14", "h14"], ["15", "h15"], ["16", "h16"], ["17 or more", "h17"], ["soft 17 or less", "s17"], ["soft 18", "s18"], ["soft 19 or more", "s19"]];
  const letter = (chart, h, j) => D.charts[chart][D.hands.indexOf(h) * 10 + j].toUpperCase();
  const view = segmented($("plan-view"), [["jev", "Against Jev"], ["textbook", "Textbook"]], () => draw());
  function draw() {
    const c = view.get();
    $("plan-grid").replaceChildren(el("tr", {}, el("th", { textContent: "your hand" }), ...D.upcards.map((u) => el("th", { textContent: u }))), ...rows.map(([name, h]) => el("tr", { className: h === "s17" ? "gap" : "" }, el("th", { scope: "row", textContent: name }), ...D.upcards.map((u, j) => {
      const td = el("td", { textContent: letter(c, h, j), className: letter("jev", h, j) !== letter("textbook", h, j) ? "diff" : "" });
      td.dataset.m = td.textContent;
      return td;
    }))));
    $("plan-read").textContent = c === "jev" ? `This chart loses ${money(-D.exact.chartJev[1])} per $100 against Jev. It's a poor guide to a normal casino, where it loses ${money(-D.exact.chartJev[0])}.` : `The textbook chart loses ${money(-D.exact.textbook[0])} per $100 in a normal casino and ${money(-D.exact.textbook[1])} against Jev.`;
  }
  draw();
}

// ---------- craps ----------
const barRow = (name, v, max, text, strong) => {
  const bar = el("span", { className: "bar" });
  bar.style.width = Math.max(v ? 0.6 : 0, v / max * 100) + "%";
  const row = el("div", { className: "rank" }, el("span", { textContent: name }), bar, el("span", { textContent: text }));
  if (strong) { row.style.color = "var(--strong)"; bar.style.background = "var(--blue)"; }
  return row;
};
$("edge-rows").append(...[["odds behind the line", 0], ["don't pass", 1.36], ["pass line", 1.41], ["place 6 or 8", 1.52], ["field", 2.78], ["place 5 or 9", 4], ["place 4 or 10", 6.67], ["hard 6 or 8", 9.09], ["hard 4 or 10, any craps", 11.11], ["any 7", 16.67]].map(([n, v]) => barRow(n, v, 17, v.toFixed(2), !v)));
{
  const NAMES = { sized: "Odds sized to the goal", allin: "Everything on the pass line", maxodds: "$25 plus the most odds", martingale: "Double after each loss", flat: "Flat $25 pass line", field: "Flat $25 on the field" };
  $("c-pick").append(...Object.entries(NAMES).map(([value, textContent]) => el("option", { value, textContent })));
  $("c-pick").value = "flat";
  const svg = $("c-svg"), SHOWN = 80;
  let width = 0, job = 0, paths = [], cut = 1e9;
  function draw() {
    if (!width) return;
    const w = width, H = 280, L = 54, R = 8, T = 10, B = 28, x = (n) => L + Math.log10(Math.max(1, n)) / 4.5 * (w - L - R), y = (c) => T + (1 - Math.min(c, 2200) / 2200) * (H - T - B);
    frame(svg, w, H);
    for (const c of [0, 1000, 2000]) svg.append(svgEl("line", { class: c === 2000 ? "ref" : "axis", x1: L, x2: w - R, y1: y(c), y2: y(c) }), svgEl("text", { x: L - 8, y: y(c) + 4, "text-anchor": "end" }, "$" + c.toLocaleString("en-US")));
    for (const [n, t] of [[1, "1 roll"], [10, "10"], [100, "100"], [1000, "1,000"], [10000, "10,000"]]) svg.append(svgEl("text", { x: x(n), y: H - 8, "text-anchor": n === 1 ? "start" : "middle" }, t));
    for (const p of paths) {
      let d = `M${L} ${y(1000)}`, px = L, end = null;
      for (const [n, c] of p.path) {
        if (n > cut) break;
        const q = x(n);
        end = [q, c];
        if (q - px >= 1 || n === p.rolls) { d += `L${q.toFixed(1)} ${y(c).toFixed(1)}`; px = q; }
      }
      const color = p.won ? "var(--blue)" : "var(--yellow)";
      svg.append(svgEl("path", { d, fill: "none", stroke: color, "stroke-width": 1, opacity: 0.45 }));
      if (end && p.rolls <= cut) svg.append(svgEl("circle", { cx: end[0], cy: y(end[1]), r: 3, fill: color }));
    }
  }
  const all = () => $("c-all").replaceChildren(...Object.entries(NAMES).map(([k, name]) => barRow(name, D.craps.runs[k].won, 0.5, (100 * D.craps.runs[k].won).toFixed(1) + "%", k === $("c-pick").value)));
  function run() {
    const mine = ++job, name = $("c-pick").value, N = 1000;
    let won = 0, rolls = 0;
    paths = [];
    for (let i = 0; i < N; i++) {
      const path = i < SHOWN ? [] : null, r = Sims.session(name, Math.random, path);
      won += r.won; rolls += r.rolls;
      if (path) paths.push({ path, ...r });
    }
    const avg = Math.round(rolls / N).toLocaleString("en-US");
    $("c-read").textContent = `${won} of 1,000 visits reached $2,000 and ${N - won} went broke. The average visit took ${avg} rolls. The chart shows ${SHOWN} of them: blue made it, yellow didn't.`;
    all();
    if (reduced) { cut = 1e9; return draw(); }
    const begin = performance.now(), tick = (now) => {
      if (mine !== job) return;
      const t = Math.min(1, (now - begin) / 1600);
      cut = t === 1 ? 1e9 : 10 ** (4.5 * t);
      draw();
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  $("c-run").onclick = run;
  $("c-pick").onchange = run;
  responsive(svg, (w) => { width = w; draw(); });
  all();
  // First run when the chart is nearly in view, so the animation is seen.
  new IntersectionObserver((entries, o) => { if (entries.some((e) => e.isIntersecting)) { o.disconnect(); run(); } }, { rootMargin: "0px 0px -20% 0px" }).observe(svg);
}

// ---------- knowing against doing ----------
responsive($("s-svg"), (w) => {
  const svg = $("s-svg"), H = 340, L = 46, R = 26, T = 22, B = 44, x = (v) => L + v * (w - L - R), y = (v) => T + (1 - v / 0.55) * (H - T - B);
  frame(svg, w, H);
  for (const v of [0, 0.1, 0.2, 0.3, 0.4, 0.5]) svg.append(svgEl("line", { class: "axis", x1: L, x2: w - R, y1: y(v), y2: y(v) }), svgEl("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, 100 * v + "%"));
  for (const v of [0, 0.25, 0.5, 0.75, 1]) svg.append(svgEl("text", { x: x(v), y: H - 24, "text-anchor": "middle" }, 100 * v + "%"));
  svg.append(svgEl("text", { x: L, y: 10 }, "doubled $1,000"), svgEl("text", { x: w - R, y: H - 5, "text-anchor": "end" }, "picked the best bet"));
  const groups = new Map();
  for (const m of D.craps.models) { const k = Math.round(m.right * 50) + "|" + Math.round(m.double * 100); (groups.get(k) || groups.set(k, []).get(k)).push(m); }
  for (const g of [...groups.values()].sort((a, b) => b.length - a.length)) {
    const m = g[0], r = 4 + 2 * Math.sqrt(g.length - 1), bad = m.double < 0.05, dot = svgEl("circle", { cx: x(m.right), cy: y(m.double), r, fill: g.some((q) => q.id === GEMINI) ? "var(--blue)" : bad ? "var(--yellow)" : "var(--faint)", stroke: "var(--bg)", "stroke-width": 2 });
    const hit = svgEl("circle", { class: "hit", cx: x(m.right), cy: y(m.double), r: r + 6 });
    svg.append(dot, hit);
    hover(hit, `${g.map((q) => short(q.id)).join(", ")}: best bet ${Math.round(100 * m.right)}%, doubled ${(100 * m.double).toFixed(1)}%`);
  }
  svg.append(svgEl("text", { x: x(1) - 14, y: y(0.004) - 12, "text-anchor": "end", class: "strong" }, "groundhog-1, microsoft-decision-1.1"), svgEl("text", { x: x(1) + R, y: y(0.493) - 18, "text-anchor": "end", class: "strong" }, "gemini-decision-2 and others"),
    svgEl("text", { x: x(0.02) + 10, y: y(0.418) + 18 }, "kev-4b"));
});
$("all-craps").append(el("thead", {}, el("tr", {}, ...["Model", "Best bet picked", "Doubled $1,000", "Average rolls", "Loss per 100 rolls"].map((t, i) => el("th", { textContent: t, className: i ? "num" : "" })))),
  el("tbody", {}, ...[...D.craps.models].sort((a, b) => b.double - a.double || b.right - a.right).map((m) => el("tr", {}, ...[short(m.id), Math.round(100 * m.right) + "%", (100 * m.double).toFixed(1) + "%", m.rolls.toLocaleString("en-US"), m.loss === null ? "not run" : "$" + m.loss + (m.idle > 0.2 ? " *" : "")].map((t, i) => el("td", { textContent: t, className: i ? "num" : "" }))))),
  el("caption", { textContent: "Loss is from the live game's rules with Jev's prompt. Differences of a few dollars are noise. * Sat out more than a fifth of the rolls." }));
$("all-craps").querySelector("caption").style.cssText = "caption-side:bottom;text-align:left;color:var(--muted)";
