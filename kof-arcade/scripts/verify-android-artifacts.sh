#!/usr/bin/env bash
# F112: verification on the actual GitHub runner after Gradle builds.
set -euo pipefail
export LC_ALL=C
mode="${1:?debug or release}"
case "$mode" in debug|release) ;; *) echo "invalid build mode" >&2; exit 1;; esac
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
test -n "$sdk" && test -d "$sdk/build-tools" || { echo "Android build-tools missing"; exit 1; }
apksigner="$(find "$sdk/build-tools" -name apksigner -type f | sort -V | tail -n 1)"
test -x "$apksigner" || { echo "apksigner missing"; exit 1; }
aapt="$(dirname "$apksigner")/aapt"
test -x "$aapt" || { echo "aapt missing"; exit 1; }
app="$(node -p 'require("./native/release.json").appId')"
version="$(node -p 'require("./native/release.json").versionName')"
code="${GITHUB_RUN_NUMBER:?versionCode missing}"
out="release-artifacts/$mode"
mkdir -p "$out"
shopt -s nullglob
apks=("android/app/build/outputs/apk/$mode/"*.apk)
test "${#apks[@]}" -eq 1 || { echo "Se esperaba una APK $mode"; exit 1; }
for apk in "${apks[@]}"; do
  "$apksigner" verify --verbose --print-certs "$apk"
  badging="$("$aapt" dump badging "$apk")"
  package="$(printf '%s\n' "$badging" | grep '^package: ' | head -n1)"
  [[ "$package" == *"name='$app'"* && "$package" == *"versionCode='$code'"* && "$package" == *"versionName='$version'"* ]] || { echo "Identidad/versión del APK no coincide"; exit 1; }
  cp "$apk" "$out/"
done
if [[ "$mode" == release ]]; then
  bundles=("android/app/build/outputs/bundle/release/"*.aab)
  test "${#bundles[@]}" -eq 1 || { echo "Se esperaba un AAB"; exit 1; }
  for aab in "${bundles[@]}"; do
    # Release AAB has the existing release identity/signing config.
    # jarsigner can return success for an unsigned archive: require the verified string too.
    result="$(jarsigner -verify "$aab")"
    printf '%s\n' "$result"
    grep -q 'jar verified\.' <<< "$result"
    cp "$aab" "$out/"
  done
fi
packages=("$out/"*.apk "$out/"*.aab)
node scripts/android-artifact-report.mjs "$mode" "$out" "${packages[@]}"
(cd "$out" && sha256sum -c SHA256SUMS)
