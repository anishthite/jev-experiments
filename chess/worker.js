import { Chess } from "chess.js";

const games = new Map();
const json = (body, status = 200) => Response.json(body, { status });

function snapshot(game, configured) {
  const chess = game.chess;
  let result = null;
  if (chess.isCheckmate()) result = chess.turn() === "w" ? "black" : "white";
  else if (chess.isDraw()) result = "draw";
  return {
    id: game.id,
    fen: chess.fen(),
    turn: chess.turn() === "w" ? "white" : "black",
    playerColor: game.playerColor,
    status: chess.isGameOver() ? "finished" : "playing",
    result,
    check: chess.inCheck(),
    jevConfigured: configured,
    lastMove: game.lastMove,
    history: chess.history({ verbose: true }).map(({ from, to, san, color, piece, captured, promotion }) => ({ from, to, san, color, piece, captured, promotion })),
    legalMoves: chess.moves({ verbose: true }).map(({ from, to, san, promotion }) => ({ from, to, san, promotion })),
    createdAt: game.createdAt,
    updatedAt: game.updatedAt,
  };
}

function play(game, input) {
  if (game.chess.isGameOver()) throw new Error("Game is already over");
  const move = game.chess.move({ from: input.from, to: input.to, promotion: input.promotion || "q" });
  if (!move) throw new Error("Illegal move");
  game.lastMove = { from: move.from, to: move.to, san: move.san };
  game.updatedAt = new Date().toISOString();
  return move;
}

async function chooseJevMove(game, env, url) {
  if (!env.OPENROUTER_API_KEY) throw new Error("Set OPENROUTER_API_KEY to play against Jev");
  const legalMoves = game.chess.moves({ verbose: true }).map(({ from, to, san, promotion }) => ({ from, to, san, promotion }));
  const moveIds = new Map(legalMoves.map((move) => [`${move.from}-${move.to}${move.promotion ? `-${move.promotion}` : ""}`, move]));
  const response = await fetch("https://openrouter.ai/api/alpha/decisions", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.OPENROUTER_API_KEY}`, "Content-Type": "application/json", "HTTP-Referer": url.origin, "X-Title": "Jev Chess" },
    body: JSON.stringify({
      model: "~typesafe/jev-latest",
      state: { fen: game.chess.fen(), history: game.chess.history() },
      questions: { move: { type: "choice", instructions: "Choose the strongest legal chess move for the side to move. Prefer checkmate, material gain, king safety, development, and positional strength in that order.", criteria: Object.fromEntries([...moveIds].map(([id, move]) => [id, move.san])) } },
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message || `OpenRouter returned ${response.status}`);
  const selected = moveIds.get(payload.answers?.move?.choice);
  if (!selected) throw new Error("Jev returned a move that is not legal in this position");
  return selected;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const parts = url.pathname.split("/").filter(Boolean);
    const configured = Boolean(env.OPENROUTER_API_KEY);
    if (parts[0] !== "api") return env.ASSETS.fetch(request);
    if (url.pathname === "/api" && request.method === "GET") return json({ name: "Jev Chess API", endpoints: { create: "POST /api/games", game: "GET /api/games/:id", move: "POST /api/games/:id/moves", jevMove: "POST /api/games/:id/jev-move" } });
    if (url.pathname === "/api/games" && request.method === "POST") {
      const { playerColor = "white" } = await request.json().catch(() => ({}));
      if (!["white", "black"].includes(playerColor)) return json({ error: "playerColor must be white or black" }, 400);
      const now = new Date().toISOString();
      const game = { id: crypto.randomUUID(), playerColor, chess: new Chess(), lastMove: null, createdAt: now, updatedAt: now };
      games.set(game.id, game);
      return json(snapshot(game, configured), 201);
    }
    const game = parts[1] === "games" ? games.get(parts[2]) : null;
    if (!game) return json({ error: "Game not found" }, 404);
    if (parts.length === 3 && request.method === "GET") return json(snapshot(game, configured));
    if (parts[3] === "moves" && request.method === "POST") {
      const { from, to, promotion } = await request.json().catch(() => ({}));
      if (typeof from !== "string" || typeof to !== "string") return json({ error: "from and to are required squares, e.g. e2 and e4" }, 400);
      try {
        const move = play(game, { from, to, promotion });
        return json({ move: { from: move.from, to: move.to, san: move.san }, game: snapshot(game, configured) }, 201);
      } catch (error) {
        return json({ error: error.message, legalMoves: game.chess.moves() }, 422);
      }
    }
    if (parts[3] === "jev-move" && request.method === "POST") {
      if (game.chess.isGameOver()) return json({ error: "Game is already over" }, 409);
      const jevColor = game.playerColor === "white" ? "black" : "white";
      if ((game.chess.turn() === "w" ? "white" : "black") !== jevColor) return json({ error: "It is not Jev’s turn" }, 409);
      if (game.jevRequest) return json({ error: "Jev is already thinking" }, 409);
      game.jevRequest = true;
      try {
        const position = game.chess.fen();
        const selected = await chooseJevMove(game, env, url);
        if (game.chess.fen() !== position) throw new Error("Position changed while Jev was thinking");
        const move = play(game, selected);
        return json({ move: { from: move.from, to: move.to, san: move.san }, game: snapshot(game, configured) }, 201);
      } catch (error) {
        return json({ error: error.message }, error.message.startsWith("Set OPENROUTER") ? 503 : 502);
      } finally {
        game.jevRequest = false;
      }
    }
    return json({ error: "Not found" }, 404);
  },
};
