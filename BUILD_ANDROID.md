# PURNIMA: The Curse of the Blood Moon — Android APK Build Guide

A compiled, signed, installable Android debug APK is already generated at:

- **`src/apk/purnima-debug.apk`** (package `com.purnima.bloodmoon.debug`, `minSdkVersion 24`, `targetSdkVersion 36`, `compileSdkVersion 37`, `fullSensor` portrait & landscape orientation, `IMMERSIVE_STICKY` fullscreen).

## Toolchain
- **JDK**: OpenJDK 21
- **Android SDK**: Compile SDK 37 (`platforms;android-37.0`), Target SDK 36, Min SDK 24, Build Tools `37.0.0`
- **Gradle / AGP**: Gradle `9.8.2` + Android Gradle Plugin `9.4.1` (Capacitor 9)

## Rebuild Debug APK into `src/apk/purnima-debug.apk`
```bash
npm run build:apk
```
Or manually:
```bash
npm install
npm run build
rm -rf android/app/src/main/assets/public
mkdir -p android/app/src/main/assets/public
cp -r dist/* android/app/src/main/assets/public/
cd android
./gradlew assembleDebug
mkdir -p ../src/apk
cp app/build/outputs/apk/debug/app-debug.apk ../src/apk/purnima-debug.apk
```

## Install on Android Device via ADB
```bash
adb install -r src/apk/purnima-debug.apk
adb shell monkey -p com.purnima.bloodmoon.debug -c android.intent.category.LAUNCHER 1
```
