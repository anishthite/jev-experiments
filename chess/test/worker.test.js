import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.js";

const env = { OPENROUTER_API_KEY: "test", ASSETS: { fetch: () => new Response("page") } };
const call = async (path, body) => {
  const response = await worker.fetch(new Request(`https://chess.test${path}`, body && { method: "POST", body: JSON.stringify(body) }), env);
  return { status: response.status, data: await response.json() };
};

test("a game takes legal moves and refuses illegal ones", async () => {
  const { status, data: game } = await call("/api/games", { playerColor: "white" });
  assert.equal(status, 201);
  assert.equal(game.legalMoves.length, 20);
  assert.equal((await call(`/api/games/${game.id}/moves`, { from: "e2", to: "e5" })).status, 422);
  const moved = await call(`/api/games/${game.id}/moves`, { from: "e2", to: "e4" });
  assert.equal(moved.status, 201);
  assert.equal(moved.data.game.turn, "black");
  assert.equal((await call(`/api/games/${game.id}`)).data.history[0].san, "e4");
});
test("Jev plays the move the model picks, and bad answers are refused", async (t) => {
  const { data: game } = await call("/api/games", { playerColor: "black" });
  let choice = "e2-e4";
  t.mock.method(globalThis, "fetch", async () => Response.json({ answers: { move: { choice } } }));
  const reply = await call(`/api/games/${game.id}/jev-move`, {});
  assert.equal(reply.data.move.san, "e4");
  assert.equal((await call(`/api/games/${game.id}/jev-move`, {})).status, 409);
  await call(`/api/games/${game.id}/moves`, { from: "e7", to: "e5" });
  choice = "e4-e8";
  assert.equal((await call(`/api/games/${game.id}/jev-move`, {})).status, 502);
});
test("unknown games are not found", async () => assert.equal((await call("/api/games/nope")).status, 404));
