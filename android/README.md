# Prodigy Android pilot

The Bubblewrap Trusted Web Activity opens https://dev-prodigy.leadschool.in/ in the installed browser. It uses the same HTTPS origin for login, tutoring and saved sessions. A network connection and a compatible browser are required. The app supports Android 7.0 and later, with both phone and tablet orientations.

## Build on Mac

Use Java 17, Android command-line tools and ADB. The script detects Homebrew on Apple Silicon. For other locations set JAVA_HOME and ANDROID_HOME. The Gradle wrapper is included.

Run from the repository root.

```sh
pnpm android:setup
pnpm android:build
pnpm android:install
```

Setup requests Android platform 36 and build tools 35.0.0. Review the SDK licence prompt. Build produces and verifies `android/build/Prodigy-dev.apk`. For install, enable USB debugging on a test phone, connect a data cable and approve the computer. Use ANDROID_SERIAL if multiple devices are connected. Turn USB debugging off when testing is done.

## Signing and updates

Keep the existing dev signing files in `~/.local/share/prodigy/android-dev/` or set PRODIGY_ANDROID_KEYS to their protected location. Back them up securely outside Git. Never upload the signing files to the website. The `init-key` command is for a new signing identity only. Changing it breaks in-place updates and requires publishing a new fingerprint. Use a separate application ID and key for production.

The app ID is `in.leadschool.prodigy.dev`. The committed Gradle project was generated using Bubblewrap core 1.28.1. For a new APK increment versionCode and update versionName in app/build.gradle and the corresponding fields in twa-manifest.json. Content updates only require deployment of Canvas.

## Verification

Compare `bash android/pilot.sh fingerprint` with the public `/.well-known/assetlinks.json` on the dev host. The endpoint must return JSON over HTTPS without redirects. Preserve the explicit route in serve-canvas.cjs. If the browser displays an address bar check domain verification, browser support and signing identity. External origins such as Google sign-in can display browser controls.

Try cold launch, sign-in, lesson resume, microphone, camera, graph interaction, sleep prevention, back navigation and rotation on phone and tablet. Confirm the student home and lesson render without clipping at the system bars.
