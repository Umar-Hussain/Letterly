# Letterly: Firebase set-up

Letterly uses **Firebase Authentication** (email + password, Google) and **Cloud Firestore**.
Passwords never touch our code or the device's storage: Firebase handles them, and the
security rules in `firestore.rules` let each person read and write only `users/{their uid}/…`.

The free Spark plan is enough.

---

## 1. Create the project (5 minutes)

1. Go to <https://console.firebase.google.com> → **Create a project**. Name it `letterly` (any name works).
   Google Analytics: off is fine.
2. **Build → Authentication → Get started → Sign-in method**:
   - **Email/Password** → Enable → Save. (Leave "Email link" off.)
   - **Google** → Enable → choose your support email → Save.
3. **Build → Firestore Database → Create database** → choose a location close to your users
   (for example `eur3` or `asia-south1`) → **Start in production mode** → Create.

> Using the CLI instead: after `firebase login`, these commands do steps 1 and 3
> (providers in step 2 still need the console):
> ```
> firebase projects:create letterly-<something-unique> --display-name "Letterly"
> firebase firestore:databases:create "(default)" --location=eur3 --project letterly-<id>
> ```

## 2. Security rules

From the `letterly` folder:
```
firebase use --add            # pick your project, alias "default"
firebase deploy --only firestore:rules
```
*Expected:* `✔ Deploy complete!`. You can check them in the console under **Firestore → Rules**.

What the rules enforce:
- signed-out requests are refused;
- a signed-in person can only touch documents under `users/{their own uid}`;
- every write must have exactly the shape the app writes: only the known fields per collection
  (profile, recommenders, programs, letters), the right types, and size limits (names 120 characters, notes 4,000,
  at most 100 follow-ups and 500 history entries per letter); a status must be one of the six, dates look like
  `YYYY-MM-DD`, names are not empty, `createdAt`/`updatedAt` are real timestamps;
- everything else in the database is closed.

The rules have tests (`tests/rules.test.mjs`, 17 cases). With the emulators running (see the end of this file):
```
npm run test:rules
```
*Expected:* `pass 17`, `fail 0`. If you change `src/services/data.js` to write a new field, add it to
`firestore.rules` too, or that write will be refused.

## 3. Web keys → `src/firebase-config.js`

Console → ⚙ **Project settings → General → Your apps → Add app → Web (</>)** → nickname `Letterly web` → Register.
Copy the `firebaseConfig` object into `src/firebase-config.js`:

```js
export const firebaseConfig = {
  apiKey: '…',
  authDomain: '<project-id>.firebaseapp.com',
  projectId: '<project-id>',
  storageBucket: '<project-id>.firebasestorage.app',
  messagingSenderId: '…',
  appId: '…',
};
```
CLI alternative: `firebase apps:sdkconfig WEB <web-app-id>` prints the same object.
These keys are not secret; the rules and Firebase Auth protect the data.

## 4. Android app + Google sign-in → `android/app/google-services.json`

1. Project settings → **Add app → Android**. Package name: **`app.letterly.student`** (must match `capacitor.config.json`).
2. Add the **SHA-1** fingerprint of the key that signs your APK. For the debug APK built on this PC:
   ```
   keytool -list -v -keystore "%USERPROFILE%\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
   ```
   Copy the `SHA1:` line into the console (also add `SHA-256`). Without it, Google sign-in on Android fails with error 10.
3. Download **`google-services.json`** *after* enabling Google sign-in and adding the SHA-1, and put it in `android/app/`.
   CLI alternative: `firebase apps:android:sha:create <android-app-id> <sha1>` then `firebase apps:sdkconfig ANDROID <android-app-id> > android/app/google-services.json`.

## 5. Password-reset emails

Authentication → **Templates → Password reset**: set the sender name to `Letterly` and, if you like, edit the
subject to "Reset your Letterly password". The default link works as is.

## 6. Build and check

```
npm run android:apk
```
This runs `vite build`, `npx cap sync android` and `gradlew assembleDebug` (script: `scripts/build-apk.mjs`).
Capacitor 8 needs **JDK 21**. The script finds it (`$LETTERLY_JDK`, `$JAVA21_HOME`, `$JAVA_HOME`, then
`C:\Program Files\Microsoft\jdk-21*`, Adoptium, Java, Android Studio's `jbr`) and passes
`-Dorg.gradle.java.home=<jdk>`, which overrides an older JDK pinned in `%USERPROFILE%\.gradle\gradle.properties`.
Use `npm run android:apk -- --skip-web` to rebuild only the Android part. It warns if
`android/app/google-services.json` is missing (the APK still builds, but Google sign-in won't work).

Doing it by hand instead:
```
npm run build
npx cap sync android
cd android
gradlew.bat -Dorg.gradle.java.home="C:\Program Files\Microsoft\jdk-21.0.13.102-hotspot" assembleDebug
```
Notifications: Android 13+ asks for the notification permission in context. Exact alarms (`SCHEDULE_EXACT_ALARM`)
are off by default on Android 14+; reminders then arrive within a few minutes of the chosen hour, which is fine for
day-level nudges. `USE_EXACT_ALARM` is deliberately not declared. App backup is off (`allowBackup="false"`), so the
sign-in session and offline copy of the letters are not copied into cloud backups.

The APK is `android/app/build/outputs/apk/debug/app-debug.apk`. Install it on a phone (allow "install unknown apps"), sign up, and you should land on an empty **My requests** screen.

## Local development without a project (emulators)

```
firebase emulators:start --only auth,firestore --project demo-letterly
npm run dev          # with .env.development.local containing VITE_EMULATORS=1
```
Emulators need Java 21. Password-reset links appear in the emulator log instead of an inbox.
`npm run test:rules` checks `firestore.rules` against the running Firestore emulator (127.0.0.1:8081);
without the emulator those tests are skipped, not failed.

Offline: the app keeps a local copy of your letters (IndexedDB) and queues edits until you're back online.
Deleting the account needs a connection, so it stops with a clear message when offline.

## Filling an account with realistic letters (for demos and usability tests)

Not part of the app. Sign up in the app first, then:
```
node scripts/seed.mjs --email you@example.com --password "your-password" --reset
```
`--reset` clears that account first. Add `--emulator` to seed the local emulators.
