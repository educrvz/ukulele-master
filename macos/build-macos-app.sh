#!/usr/bin/env bash
set -euo pipefail

# Builds the native macOS Ukulele Master.app (AppKit + WKWebView, no Brave/Chromium app_mode_loader).
# Default install target: /Applications/Ukulele Master.app (override with --out <path>).

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
OUT_APP="/Applications/Ukulele Master.app"

if [[ "${1:-}" == "--out" && -n "${2:-}" ]]; then
  OUT_APP="$2"
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

APP_TMP="$TMP_DIR/Ukulele Master.app"
mkdir -p "$APP_TMP/Contents/MacOS" "$APP_TMP/Contents/Resources"

# 1. Compile native Swift binary
# Pin the deployment target: without it swiftc uses the SDK's newest macOS (28.0 on 2026-12-09), and
# LaunchServices refuses to open the app on older systems (error -10825), even though running the binary works.
swiftc -O -target "$(uname -m)-apple-macos13.0" \
  -framework Cocoa \
  -framework WebKit \
  -framework UniformTypeIdentifiers \
  "$SCRIPT_DIR/UkuleleMaster.swift" \
  -o "$APP_TMP/Contents/MacOS/UkuleleMaster"

# 2. Build crisp .icns from icons/icon-512.png
ICONSET="$TMP_DIR/AppIcon.iconset"
mkdir -p "$ICONSET"
SRC_PNG="$REPO_ROOT/icons/icon-512.png"
for sz in 16 32 128 256 512; do
  sips -z "$sz" "$sz" "$SRC_PNG" --out "$ICONSET/icon_${sz}x${sz}.png" >/dev/null
done
for sz in 32 64 256 512; do
  half=$((sz / 2))
  sips -z "$sz" "$sz" "$SRC_PNG" --out "$ICONSET/icon_${half}x${half}@2x.png" >/dev/null
done
cp "$SRC_PNG" "$ICONSET/icon_512x512@2x.png"
iconutil -c icns "$ICONSET" -o "$APP_TMP/Contents/Resources/AppIcon.icns"

# 3. Write Info.plist
cat > "$APP_TMP/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleDisplayName</key>
  <string>Ukulele Master</string>
  <key>CFBundleExecutable</key>
  <string>UkuleleMaster</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>com.dccruz.ukulele-master</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>Ukulele Master</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>5.6.0</string>
  <key>CFBundleVersion</key>
  <string>560</string>
  <key>LSApplicationCategoryType</key>
  <string>public.app-category.music</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
  <key>CFBundleURLTypes</key>
  <array>
    <dict>
      <key>CFBundleURLName</key>
      <string>com.dccruz.ukulele-master.import</string>
      <key>CFBundleURLSchemes</key>
      <array><string>ukulelemaster</string></array>
    </dict>
  </array>
  <key>NSMicrophoneUsageDescription</key>
  <string>Ukulele Master listens to your ukulele to tune strings and verify chords and strumming.</string>
</dict>
</plist>
PLIST

# 3b. Vercel access key (Deployment Protection "automation bypass") so the app opens without a Vercel sign-in.
# Read from a local file that is never committed; the repo is public. See docs/RUNBOOK.md secrets table.
BYPASS_FILE="${UKE_BYPASS_FILE:-$HOME/.config/ukulele-master/vercel-bypass}"
if [ -s "$BYPASS_FILE" ]; then
  /usr/libexec/PlistBuddy -c "Add :UKVercelBypass string $(tr -d '[:space:]' < "$BYPASS_FILE")" "$APP_TMP/Contents/Info.plist"
  echo "Vercel access key added (no sign-in needed)."
else
  echo "No Vercel access key at $BYPASS_FILE: the app will show the Vercel sign-in."
fi

# 4. Ad-hoc sign so macOS Gatekeeper / microphone TCC permissions persist cleanly
codesign --force --deep --sign - "$APP_TMP"

# 5. Install cleanly to destination
rm -rf "$OUT_APP"
cp -R "$APP_TMP" "$OUT_APP"
echo "Built native macOS app: $OUT_APP"
codesign --verify --deep --strict "$OUT_APP" && echo "Signature verified."
