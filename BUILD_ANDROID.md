# PURNIMA: The Curse of the Blood Moon — Android APK Build Guide

The AI Studio sandbox uses Node `v22.23.5` and does not include JDK 17, Gradle, or the Android SDK, so the `.apk` binary cannot be compiled inside the cloud container. All Capacitor and Android Gradle configuration files (`capacitor.config.ts`, `android/build.gradle`, `android/settings.gradle`, `android/app/build.gradle`, `AndroidManifest.xml`, `MainActivity.java`, `strings.xml`) are configured—including `fullSensor` orientation (portrait + landscape), `IMMERSIVE_STICKY` fullscreen, and an automatic Gradle task that copies the built APK directly into `src/apk/`.

## Prerequisites
- Node.js `>= 24.0.0`
- JDK `17`
- Android Studio / Android SDK (Compile/Target SDK 35, Min SDK 24)

## Build Debug APK (Outputs directly to `src/apk/purnima-debug.apk`)
```bash
npm install
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```
Output APK: `src/apk/purnima-debug.apk` (also in `android/app/build/outputs/apk/debug/`)

## Build Release APK (Outputs directly to `src/apk/purnima-release.apk`)
1. Configure your signing keystore in `android/app/build.gradle`.
2. Run:
```bash
./gradlew assembleRelease
```
Output APK: `src/apk/purnima-release.apk`

## Install on Android Device via ADB
```bash
adb install -r src/apk/purnima-debug.apk
adb shell monkey -p com.purnima.bloodmoon.debug -c android.intent.category.LAUNCHER 1
```
