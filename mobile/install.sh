#!/bin/sh
# Builds apps on a Mac and installs them on the iPhone plugged into it. See README.md for the one-time setup.
# Usage: install.sh [menu|all|blackjack|poker|chess|craps]...
# The default, menu, is one app with all four games. "all" is the four separate apps.
set -eu
cd "$(dirname "$0")"

[ $# -gt 0 ] || set -- menu
[ "$*" != all ] || set -- blackjack poker chess craps
for app in "$@"; do
  [ "$app" = menu ] || [ -f "games/$app.json" ] || { echo "There is no app called $app."; exit 1; }
done

[ "$(uname)" = Darwin ] || { echo "Run this on a Mac."; exit 1; }
missing=
for tool in xcodebuild cargo pod ideviceinstaller; do
  command -v "$tool" >/dev/null || missing="$missing $tool"
done
[ -z "$missing" ] || { echo "Missing:$missing. See \"One-time setup\" in mobile/README.md."; exit 1; }
cargo tauri --version >/dev/null 2>&1 || { echo "Missing the Tauri CLI: cargo install tauri-cli --version '^2' --locked"; exit 1; }
# Sign with the same team as the Board app, when its repository is next to this one.
board=../../board/mobile/src-tauri/tauri.conf.json
if [ -z "${APPLE_DEVELOPMENT_TEAM:-}" ] && [ -f "$board" ]; then
  APPLE_DEVELOPMENT_TEAM=$(sed -n 's/.*"developmentTeam": *"\([^"]*\)".*/\1/p' "$board")
fi
: "${APPLE_DEVELOPMENT_TEAM:?Set it to your 10-character Apple team ID, the same one the Board app uses}"
export APPLE_DEVELOPMENT_TEAM

rustup target add aarch64-apple-ios
for app in "$@"; do
  echo "== $app"
  ./prepare.sh "$app"
  rm -rf src-tauri/gen/apple/build
  (cd src-tauri && cargo tauri ios build --export-method debugging)
  ipa=$(find src-tauri/gen/apple/build -name '*.ipa' | head -1)
  [ -n "$ipa" ] || { echo "The $app build did not make an .ipa file."; exit 1; }
  ideviceinstaller install "$ipa"
done
echo "Done. Installed: $*"
