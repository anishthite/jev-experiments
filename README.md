# Jev Games

Play against [Jev by TypeSafe](https://openrouter.ai/~typesafe/jev-latest) across three games. Each app includes a browser interface and a JSON API for programmatic play.

| Game | Source | Live |
| --- | --- | --- |
| ♟️ Chess | [Open chess](./chess/) | [Play chess](https://chess.thite.site) |
| ♠️ Poker | [Open poker](./poker/) | [Play poker](https://poker.thite.site) |
| 🂡 Blackjack | [Open blackjack](./blackjack/) | [Play blackjack](https://blackjack.thite.site) |

[Craps](https://craps.thite.site) belongs to the set too, from its own private repository.

**[The dealer that can see your cards](https://blackjack.thite.site/writeup/)** is an interactive write-up of how 40 decision models play blackjack, with the [solver and data](blackjack/writeup) behind it. The [craps half](https://craps.thite.site/writeup/) is on the craps site.

The [`mobile`](mobile) folder makes an iPhone app for each game, or one app with all four, and [`art`](art) draws the link previews and icons.

## Deploys

Every pull request is tested. A push to `main` deploys each game whose folder changed, using the `CLOUDFLARE_API_TOKEN` repository secret. To deploy all three, run the **Test and deploy** workflow by hand.

## Local development

Each game is self-contained. Enter its directory and follow its README:

```bash
cd chess       # or poker / blackjack
npm install
npm start
```

The Jev-powered routes require an OpenRouter API key. Copy the relevant `.env.example` when present or configure `OPENROUTER_API_KEY` in the deployment environment. Never commit API keys.
