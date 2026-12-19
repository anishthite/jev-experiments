# Jev for iPhone

One app with all four games. It opens a small menu, and each game loads from its live site, so **deploying a game also updates the app**. It uses [Tauri 2](https://v2.tauri.app/), set up the same way as the Board app.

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

Plug in the phone, unlock it, and run this from the repository root:

```sh
APPLE_DEVELOPMENT_TEAM=XXXXXXXXXX mobile/install.sh
```

The team ID is the `developmentTeam` value in Board's `mobile/src-tauri/tauri.conf.json`. It stays out of this repository because the repository is public.

## If it fails

- **"A valid provisioning profile for this executable was not found"**: Apple does not know this phone yet. Turn on Developer Mode on the phone, open `src-tauri/gen/apple/*.xcodeproj` in Xcode, choose the phone at the top, and press Cmd+B. That build may fail with `cargo: command not found`, but the phone is registered by then. Run `install.sh` again.
- **Signing or login error**: open Xcode → Settings → Accounts and sign in again to every account with a warning. One broken account stops them all.
- **"Untrusted Developer" on the phone**: Settings → General → VPN & Device Management → trust the team.

## Checks

The **iPhone app** workflow builds the app on a Mac in GitHub Actions, opens it in an iPhone simulator, and saves screenshots of the menu and of a live game. It does not sign the app, so it cannot make one for a real phone.

## Files

- `app/index.html` is the menu.
- `icon-source.png` comes from `../art`. After changing it, run `cargo tauri icon ../icon-source.png` in `src-tauri`.
- `src-tauri/gen/` is the Xcode project. It is generated and not committed.
