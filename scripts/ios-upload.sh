#!/bin/sh
# Build NP3 Lab for iPhone/iPad and upload it to App Store Connect (then TestFlight / review).
# Needs Xcode signed in (Settings > Accounts) to an Apple Developer Program team, with that team set as
# the App target's DEVELOPMENT_TEAM, and the app created in App Store Connect
# with bundle id io.github.mj-best.np3lab. The version comes from package.json (npm run version).
set -eu
cd "$(dirname "$0")/.."
OUT=build/ios
COMMIT=$(git rev-parse --short HEAD 2>/dev/null || echo "unknown")
echo "Preparing iOS release from commit ${COMMIT}..."
rm -rf "$OUT" dist ios/App/App/public
if [ "${SKIP_VERSION:-0}" != "1" ]; then
  npm run version
fi
npm run build:ios
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$OUT/NP3Lab.xcarchive" \
  -allowProvisioningUpdates -packageAuthorizationProvider netrc clean archive

SRC_SHA=$(shasum -a 256 dist/index.html | awk '{print $1}')
ARC_HTML="$OUT/NP3Lab.xcarchive/Products/Applications/App.app/public/index.html"
if [ ! -f "$ARC_HTML" ]; then
  echo "ERROR: Archived App.app/public/index.html is missing!" >&2
  exit 1
fi
ARC_SHA=$(shasum -a 256 "$ARC_HTML" | awk '{print $1}')
if [ "$SRC_SHA" != "$ARC_SHA" ]; then
  echo "ERROR: Stale web bundle in archive! dist=$SRC_SHA archive=$ARC_SHA" >&2
  exit 1
fi
echo "Verified archive bundle matches dist/index.html (commit ${COMMIT}, sha256 ${ARC_SHA})."

xcodebuild -exportArchive -archivePath "$OUT/NP3Lab.xcarchive" \
  -exportOptionsPlist ios/release/ExportOptions.plist -exportPath "$OUT/export" \
  -allowProvisioningUpdates
echo "Uploaded (commit ${COMMIT}). It shows up in App Store Connect > TestFlight after processing (about 10-30 minutes)."
