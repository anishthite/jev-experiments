# Jev for iPhone

Each game can be its own app (Jev Blackjack, Jev Poker, Jev Chess and Jev Craps), and there is one app with a menu of all four. They can all be on the phone together. Games load from their live sites, so **deploying a game also updates its app**. It uses [Tauri 2](https://v2.tauri.app/), set up the same way as the Board app.

Rebuild it only when something in this folder changes.

## One-time setup on the Mac

If the Board app builds on this Mac, you already have all of this.

1. Install Xcode, open it once, and sign in under Settings → Accounts.
2. Install the tools:

   ```sh
   curl https://sh.rustup.rs -sSf | sh
   cargo install tauri-cli --version '^2' --locked
   brew install cocoapods libimobiledevice ideviceinstaller
   ```

## Put it on your phone

Plug in the phone, unlock it, and run one of these from the repository root:

```sh
mobile/install.sh all          # the four games as separate apps
mobile/install.sh chess        # one game, or name several
mobile/install.sh              # the single app with the menu
```

It signs with the team in Board's `mobile/src-tauri/tauri.conf.json` when the `board` repository is next to this one. Otherwise, put `APPLE_DEVELOPMENT_TEAM=XXXXXXXXXX` in front. The team ID stays out of this repository because the repository is public.

## Add a game

Add `games/<name>.json` with its name, ID, address and background color, and `games/<name>.png`, a 1024x1024 icon without transparency. Then add it to `all` in `install.sh` and to the **iPhone app** workflow.

In an app with one game, links to the other games are hidden and links to other sites open in Safari.

## If it fails

- **"A valid provisioning profile for this executable was not found"**: Apple does not know this phone yet. Turn on Developer Mode on the phone, open `src-tauri/gen/apple/*.xcodeproj` in Xcode, choose the phone at the top, and press Cmd+B. That build may fail with `cargo: command not found`, but the phone is registered by then. Run `install.sh` again.
- **Signing or login error**: open Xcode → Settings → Accounts and sign in again to every account with a warning. One broken account stops them all.
- **"Untrusted Developer" on the phone**: Settings → General → VPN & Device Management → trust the team.

## Checks

The **iPhone app** workflow builds the app on a Mac in GitHub Actions, opens it in an iPhone simulator, and saves screenshots of every app and the home screen. It does not sign the app, so it cannot make one for a real phone.

## Files

- `app/index.html` is the menu.
- `games/` has the settings and icon of each separate app. `prepare.sh` copies the chosen settings to `src-tauri/tauri.ios.conf.json`, which is not committed.
- `icon-source.png` comes from `../art`. After changing it, run `cargo tauri icon ../icon-source.png` in `src-tauri`.
- `src-tauri/gen/` is the Xcode project. It is generated and not committed.
