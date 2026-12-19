# The numbers behind the blackjack write-up

The page is at [blackjack.thite.site/writeup](https://blackjack.thite.site/writeup/): 40 decision models at blackjack, and what happens when one of them deals. Its source is in [`../public/writeup`](../public/writeup), and it has no build step. The craps half is at [craps.thite.site/writeup](https://craps.thite.site/writeup/).

| File | What it is |
| --- | --- |
| `solver.mjs` | The exact blackjack solver |
| `data/answers.json` | Every model's answers, as a player and as the dealer |
| `build-data.mjs` | Scores the answers and writes `../public/writeup/data.js` |

Rebuild the numbers with `node build-data.mjs` (three or four minutes). `npm test` in `blackjack` covers the solver and the page's simulator. Both need Node 22 and neither needs an API key.

The answers were collected through OpenRouter in December 2026. Models change, so the same names may answer differently today.
