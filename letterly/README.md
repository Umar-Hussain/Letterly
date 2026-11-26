# Letterly

Keep track of every recommendation letter and get a clear, kind answer to "should I follow up?".
Android app (APK) and responsive web app. Accounts and data are handled by Firebase.

## Run instructions (Stage 3)

### What you need
- Node.js 20 or newer (`node -v`)
- Firebase CLI (`npm i -g firebase-tools`; on Windows PowerShell call it as `firebase.cmd`)
- For the APK: JDK 21 and the Android SDK (platform 36, build-tools 36). Android Studio installs both.

### 1. Install
```
cd letterly
npm install
```
*Expected:* `added … packages`.

### 2. Connect Firebase (one time)
Follow **[SETUP.md](SETUP.md)**: create the project, enable Email/Password and Google, create Firestore, deploy the rules, paste the web keys into `src/firebase-config.js` and put `google-services.json` in `android/app/`.
*Expected:* `firebase deploy --only firestore:rules` ends with `Deploy complete!`.

### 3. Run in the browser
```
npm run dev
```
Open <http://localhost:5173>.
*Expected:* the **Welcome back** sign-in screen. Create an account and you land on **My requests**, which shows "Start with the people writing for you" and an **Add your first recommender** button.

### 4. Build the Android APK
```
npm run android:apk
```
This runs `vite build`, `npx cap sync android` and `gradlew assembleDebug` (`scripts/build-apk.mjs`). Capacitor 8 needs JDK 21, and a global `~/.gradle/gradle.properties` that pins `org.gradle.java.home` to an older JDK (for example 17) would win over `JAVA_HOME`, so the script finds a JDK 21 (`$LETTERLY_JDK`, `$JAVA21_HOME`, `$JAVA_HOME`, then common install folders and Android Studio's `jbr`) and passes `-Dorg.gradle.java.home` to Gradle. Add `-- --skip-web` to reuse the current `dist/`.
*Expected:* `BUILD SUCCESSFUL`; the APK is at `android/app/build/outputs/apk/debug/app-debug.apk`.

Manual fallback (same steps by hand; point the path at your own JDK 21):
```
npm run build
npx cap sync android
cd android
gradlew.bat -Dorg.gradle.java.home="C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot" assembleDebug
```
(macOS/Linux: `./gradlew -Dorg.gradle.java.home=/path/to/jdk-21 assembleDebug`)

### 5. Install on a phone
Copy the APK to the phone and open it (allow "Install unknown apps" for your file manager), or with USB debugging:
```
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```
*Expected:* a teal envelope icon called **Letterly**. It opens on the sign-in screen.

### 6. Optional: realistic letters for a demo or usability test
Sign up in the app, then:
```
node scripts/seed.mjs --email <that email> --password "<that password>" --reset
```
*Expected:* `Seeded 4 recommenders, 4 programs and 8 letters…`. Pull down or reopen the app to see them.

### 7. Tests
```
npm test
```
*Expected:* `pass 81`, `fail 0` (64 engine and QA-fix tests plus 17 security-rules tests). The rules tests need the Firestore emulator (`firebase emulators:start --only auth,firestore --project demo-letterly`, see SETUP.md); without it they are reported as skipped, not failed, and you see `pass 64`, `skipped 17`. To run only the rules tests: `npm run test:rules` (*expected:* `pass 17`).

## Project layout
```
letterly/
├── index.html, vite.config.js, capacitor.config.json
├── firebase.json, firestore.rules        security rules: each user sees only users/{uid}/…
├── src/
│   ├── main.js                           start-up, auth guard, router, events
│   ├── firebase-config.js                your Firebase web keys
│   ├── lib/        util.js, engine.js (follow-up rules), emails.js (drafts)
│   ├── services/   firebase.js, auth.js, data.js (Firestore + offline), reminders.js (notifications)
│   ├── ui/         components.js, views/ (auth, today, letter, draft, people, account, states)
│   └── styles/     tokens.css (design tokens, light + dark), app.css, dashboard.css (My requests hub), settings.css (Account)
├── public/         logo.svg, icon.svg (the Letterly mark)
├── android/                              native project (Capacitor)
├── scripts/        build-apk.mjs (APK build with JDK 21), seed.mjs (demo data), make_icons.py (app icon + splash)
├── tests/          engine.test.js, qa-fixes.test.js, rules.test.mjs (Firestore rules, needs the emulator)
└── docs/           01-design-brief.md, 02-usability-test-kit.md, 03-checklist.md, design-rules.md,
                    research-findings.md, ux-spec.md, critic-review.md, qa-report.md, agent-log.md
```
