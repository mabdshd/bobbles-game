#!/bin/bash
# Signed builds for Google Play.
#   Closed test:    bash scripts/release.sh test 0.32.0    (with the tester log)
#   Public release: bash scripts/release.sh store 1.0.0    (without it)
set -eo pipefail
cd "$(dirname "$0")/.."
KIND="$1"; V="$2"
if [[ ! "$KIND" =~ ^(test|store)$ || ! "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "Use: bash scripts/release.sh test 0.32.0   or   bash scripts/release.sh store 1.0.0"; exit 1
fi
[ -f "$HOME/bobbles-keys/keystore.properties" ] || { echo "The signing key is missing (~/bobbles-keys)."; exit 1; }
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64

echo "Checking types and running every test..."
npx tsc --noEmit
npx vitest run 2>&1 | tail -6

npm version "$V" --no-git-tag-version --allow-same-version > /dev/null
perl -0pi -e "s/Version \d+\.\d+\.\d+/Version $V/; s/Bobbles \d+\.\d+\.\d+ play notes/Bobbles $V play notes/" src/App.tsx
perl -0pi -e "s/versionCode (\d+)/'versionCode '.(\$1+1)/e; s/versionName \"[^\"]*\"/versionName \"$V\"/" android/app/build.gradle

if [ "$KIND" = test ]; then npm run build:test; else VITE_TESTING= npm run build; fi
npx cap sync android
(cd android && ./gradlew bundleRelease assembleRelease)

OUT="$HOME/Downloads/bobbles-$V-$KIND"
cp android/app/build/outputs/bundle/release/app-release.aab "$OUT.aab"
cp android/app/build/outputs/apk/release/app-release.apk "$OUT.apk"

echo; echo "===== RESULT ====="
grep -E "versionCode|versionName" android/app/build.gradle
grep -oE "Version [0-9.]+|Bobbles [0-9.]+ play notes" src/App.tsx
"$JAVA_HOME/bin/jarsigner" -verify "$OUT.aab" | grep -iE "verified|unsigned" || echo "SIGNING NOT CONFIRMED"
SDK="${ANDROID_HOME:-$(grep -s '^sdk.dir=' android/local.properties | cut -d= -f2 || true)}"
AAPT=$(ls "${SDK:-$HOME/Android/Sdk}"/build-tools/*/aapt2 2>/dev/null | tail -1 || true)
if [ -n "$AAPT" ]; then
  PERMS=$("$AAPT" dump permissions "$OUT.apk")
  echo "$PERMS"
  if echo "$PERMS" | grep -q "permission.INTERNET"; then echo "WARNING: the internet permission is still there"; else echo "NO INTERNET PERMISSION: OK"; fi
else
  echo "Could not check the permissions (aapt2 not found)"
fi
ls -lh "$OUT".*
echo "BUILD READY"
