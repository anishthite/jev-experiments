#!/bin/sh
# Builds the app on a Mac and installs it on the iPhone plugged into it. See README.md for the one-time setup.
set -eu
cd "$(dirname "$0")"

[ "$(uname)" = Darwin ] || { echo "Run this on a Mac."; exit 1; }
missing=
for tool in xcodebuild cargo pod ideviceinstaller; do
  command -v "$tool" >/dev/null || missing="$missing $tool"
done
[ -z "$missing" ] || { echo "Missing:$missing. See \"One-time setup\" in mobile/README.md."; exit 1; }
cargo tauri --version >/dev/null 2>&1 || { echo "Missing the Tauri CLI: cargo install tauri-cli --version '^2' --locked"; exit 1; }
: "${APPLE_DEVELOPMENT_TEAM:?Set it to your 10-character Apple team ID, the same one the Board app uses}"
export APPLE_DEVELOPMENT_TEAM

rustup target add aarch64-apple-ios
./prepare.sh
cd src-tauri
rm -rf gen/apple/build
cargo tauri ios build --export-method debugging
ipa=$(find gen/apple/build -name '*.ipa' | head -1)
[ -n "$ipa" ] || { echo "The build did not make an .ipa file."; exit 1; }
ideviceinstaller install "$ipa"
echo "Done. Look for Jev on your home screen."
