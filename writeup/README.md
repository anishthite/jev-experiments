# The dealer that can see your cards

An interactive write-up: 40 decision models at blackjack and craps, and what happens when one of them deals.

Open `index.html` in a browser. There is no build step and no server.

| File | What it is |
| --- | --- |
| `index.html`, `page.css`, `page.js` | The page and its charts |
| `sims.js` | The blackjack and craps simulators that run on the page |
| `solver.mjs` | The exact blackjack solver |
| `data/answers.json` | Every model's blackjack answers, as a player and as the dealer |
| `data/craps-models.json` | Summary of each model's craps results |
| `build-data.mjs` | Scores the answers and writes `data.js` |

Rebuild the numbers with `node build-data.mjs` (three or four minutes). Run the tests with `node --test`. Both need Node 22 and neither needs an API key.

The answers were collected through OpenRouter in December 2026. Models change, so the same names may answer differently today.
