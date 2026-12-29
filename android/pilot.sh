#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ ! -x "${JAVA_HOME:-}/bin/java" && -x /opt/homebrew/opt/openjdk@17/bin/java ]]; then
  export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
fi
export PATH="${JAVA_HOME:+$JAVA_HOME/bin:}$PATH"
export ANDROID_HOME="${ANDROID_HOME:-/opt/homebrew/share/android-commandlinetools}"
keys="${PRODIGY_ANDROID_KEYS:-$HOME/.local/share/prodigy/android-dev}"
apk="$PWD/build/Prodigy-dev.apk"
id=in.leadschool.prodigy.dev
case "${1:-}" in
  setup)
    sdkmanager --sdk_root="$ANDROID_HOME" 'platforms;android-36' 'build-tools;35.0.0'
    ;;
  init-key)
    umask 077
    mkdir -p "$keys"
    if [[ -e "$keys/pilot.p12" ]]; then echo 'Signing files already exist.' >&2; exit 1; fi
    [[ -f "$keys/password" ]] || openssl rand -hex 32 > "$keys/password"
    keytool -genkeypair -storetype PKCS12 -keystore "$keys/pilot.p12" -storepass:file "$keys/password" -alias prodigy-dev -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Prodigy Android Dev'
    ;;
  fingerprint)
    keytool -exportcert -keystore "$keys/pilot.p12" -storepass:file "$keys/password" -alias prodigy-dev |
      openssl x509 -inform der -noout -fingerprint -sha256 | cut -d= -f2
    ;;
  build)
    tools="$ANDROID_HOME/build-tools/35.0.0"
    [[ -x "$tools/apksigner" ]] || { echo "Run pnpm android:setup first." >&2; exit 1; }
    fingerprint=$(bash pilot.sh fingerprint)
    node -e 'const a=require("../canvas/public/.well-known/assetlinks.json"); if(!a.some(x=>x.target.package_name===process.argv[1] && x.target.sha256_cert_fingerprints.includes(process.argv[2])))throw Error("Signing certificate does not match the dev domain")' "$id" "$fingerprint"
    ./gradlew :app:assembleRelease --console plain
    mkdir -p "$PWD/build"
    "$tools/apksigner" sign --ks "$keys/pilot.p12" --ks-key-alias prodigy-dev --ks-pass "file:$keys/password" --out "$apk" app/build/outputs/apk/release/app-release-unsigned.apk
    "$tools/apksigner" verify --verbose --print-certs "$apk"
    shasum -a 256 "$apk"
    ;;
  install)
    adb install -r "$apk"
    adb shell am start -n "$id/.LauncherActivity"
    ;;
  *) echo "Usage: bash android/pilot.sh setup|build|install|fingerprint" >&2; exit 2 ;;
esac
