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

