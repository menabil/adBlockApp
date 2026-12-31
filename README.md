# AdBlocker (Android)

A lightweight, privacy-first **Android Ad Blocker** powered by a **Local VPN + DNS filtering** engine. No root required, no external VPN routing, and no browsing history ever leaves your device.

[![Download Latest APK](https://img.shields.io/badge/Download-Latest%20APK-2563EB?style=for-the-badge&logo=android&logoColor=white)](https://github.com/YOUR_USERNAME/YOUR_REPO/releases/latest/download/app-release.apk)

> **Note:** Replace `YOUR_USERNAME/YOUR_REPO` above with your actual GitHub username and repository name after uploading `app-release.apk` to your latest GitHub Release.

---

## Features

- **Local DNS Filtering:** Intercepts DNS requests on-device using Android's `VpnService` (Kotlin) with fast in-memory `HashSet` lookups.
- **No Root / No External VPN:** Only routes a dummy DNS IP—regular traffic stays direct for minimal latency and battery drain.
- **Custom Blocklist & Whitelist:** Add or remove domains anytime; saved locally on-device via `SharedPreferences`.
- **Works 100% Offline:** No account required. Optional Node.js + MongoDB backend is included strictly for syncing custom lists across devices.
- **Dark Theme UI:** Clean, lightweight React Native control panel.

## Install on Android (Direct APK)

1. Tap the **Download Latest APK** button above to download `app-release.apk`.
2. Open the downloaded file on your Android phone.
3. If prompted, allow **Install unknown apps** for your browser/file manager.
4. If Google Play Protect warns about an unknown developer, tap **More details → Install anyway**.
5. **Important:** On your phone, go to `Settings → Network & internet → Private DNS` and set it to **Off** (also turn off **Use secure DNS** in Chrome if enabled).
6. Open **AdBlocker**, tap **ON**, and approve the VPN connection request.

## Architecture

- **UI (React Native CLI, plain JavaScript):** `src/screens/`, `src/components/`, `src/constants/theme.js`
- **Native Engine (Kotlin):** `android/app/src/main/java/com/adblocker/vpn/` (`AdBlockerVpnService`, `DnsBlocklist`, `DnsPacketParser`)
- **Native Bridge:** `android/app/src/main/java/com/adblocker/bridge/` & `src/native/adBlocker.js`
- **Bundled Blocklist:** `android/app/src/main/assets/default_blocklist.txt`
- **Optional Auth/Sync Backend:** `backend/` (Node.js + Express + MongoDB + JWT + bcrypt)

## Build from Source

### Prerequisites
- Node.js (LTS)
- JDK 17 (`JAVA_HOME` configured)
- Android Studio / Android SDK (`ANDROID_HOME` configured)

### Run Locally (Development)
```bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
npm install
npx react-native run-android
```

### Build Standalone Release APK
```bash
cd android
./gradlew assembleRelease
```
Output APK:
```text
android/app/build/outputs/apk/release/app-release.apk
```

*(For public distribution, configure your own release keystore via `MYAPP_UPLOAD_STORE_FILE`, `MYAPP_UPLOAD_PASSWORD`, `MYAPP_UPLOAD_KEY_ALIAS`, and `MYAPP_UPLOAD_KEY_PASSWORD`.)*

### Optional Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MONGO_URI and JWT_SECRET
node src/server.js
```

## Real-Device Test Checklist
- [ ] Private DNS set to **Off**
- [ ] VPN permission prompt accepted & status shows **Active**
- [ ] `doubleclick.net` / `googlesyndication.com` blocked & counter increments
- [ ] Normal sites (e.g., `google.com`, `wikipedia.org`) load normally
- [ ] Custom Blocklist / Whitelist entries persist after app restart
- [ ] Stopping VPN cleanly restores normal DNS connectivity

## Known Limitations
- Local DNS filtering cannot reliably block 100% of first-party in-app or video ads (e.g., YouTube or Facebook feeds).
- Apps using built-in DNS-over-HTTPS (DoH) or Android Private DNS can bypass local port 53 filtering.

## License
MIT
