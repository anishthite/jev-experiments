# Link previews and icons

`social.html` draws every game's link preview and icon from the games' own styles, cards and pieces. Serve the repository root (`python3 -m http.server`) and take a screenshot of:

- `/art/social.html?game=chess` at 1200x630 for `chess/public/og.png`
- `/art/social.html?game=chess&icon=180` at 180x180 for `chess/public/icon.png`
- `/art/social.html?icon=1024` at 1024x1024 for `mobile/icon-source.png`
- `/art/social.html?game=chess&icon=1024` at 1024x1024 for `mobile/games/chess.png`

The games are `blackjack`, `poker`, `chess` and `craps`. After changing a preview, raise the `?v=` number on `og.png` in that game's `index.html`, because apps keep old previews for a long time.
