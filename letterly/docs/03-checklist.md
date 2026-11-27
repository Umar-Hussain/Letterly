# Letterly: Checklist (v3)


## A. Best practice → where it shows up

| Practice (source) | In Letterly |
|-------------------|-------------|
| A-01 to A-10 fixes | Status words before every icon (text first); save confirmations; "Save, then add another"; plain date fields; wait advice keeps the email button available; reason shown inline; "Followed up [date]" on the timeline |

## B. Before you submit or show the app

**Firebase**
- [ ] Email/Password **and** Google are enabled under Authentication → Sign-in method.
- [ ] `firebase deploy --only firestore:rules` was run after the last rules change (Firestore → Rules shows `isOwner`).
- [ ] `src/firebase-config.js` has your project's keys (not `null`).
- [ ] `android/app/google-services.json` is from the **same** project and was downloaded **after** adding the SHA-1.
- [ ] The SHA-1 of the key that signed the APK you are sharing is in Project settings → Android app.
- [ ] The password-reset email template's sender name is "Letterly".

**On a real phone (fresh install)**
- [ ] Sign up with email → lands on an empty My requests screen with “Add your first recommender”.
- [ ] Sign out, sign in with a wrong password → friendly message; correct password → data is back.
- [ ] "Continue with Google" opens the account picker and signs in.
- [ ] Forgot password → email arrives (check spam) → new password works.
- [ ] Airplane mode: offline banner appears, adding a letter still works, and it syncs when back online.
- [ ] Notifications: Account → Reminders → Allow; one arrives at the chosen time on a day something is due.
- [ ] Dark mode (phone setting and in-app) looks right on every screen.
- [ ] Back button: goes back; on My requests it closes the app.
- [ ] Download my data → share sheet opens with a `.json` file.
- [ ] Delete account on a throwaway account → asks for password → returns to sign-in with a goodbye message; the user is gone in the Firebase console.

**Content**
- [ ] The demo account was filled with `scripts/seed.mjs`, not by hand, so the dates are current.
- [ ] Nothing on screen says "test", "sample" or "demo", and no test accounts are signed in.
- [ ] Your name in Account is correct (it signs every draft).
- [ ] `npm test` passes; `npm run build` has no errors.

**Course deliverable**
- [ ] Simulated or limited parts are named in the video (the app can't read inboxes or portals).

## A2. Research-backed behaviour

| Finding (research-findings.md) | In Letterly |
|---|---|
| Ask 4–6 weeks before the deadline | “Ask by” dates; warnings under 4 and 2 weeks |
| Wait about a week before nudging; never under 48 h | First follow-up after 7 quiet days, with a 2-business-day floor |
| One or two reminders at most | Reminder cap, plus an optional one-reminder mode; office hours or a backup after that |
| Reminders a week and two days before the deadline | Timed reminders for letters already agreed |
| Portals already send their own reminders | Phone notifications avoid those days |

## C. Known limitations
1. **Not yet tested with students.** R1–R5 still need the sessions in the kit.
2. **Timing comes from advising sources** (`research-findings.md`): ask about 6 weeks ahead, first follow-up after 7 quiet days, at most 2 reminders, reminders 7 and 2 days before the deadline. **The score's point weights are assumptions**, labelled in the code and on “How suggestions work”.
3. **No inbox or portal integration.** Status is what the student records.
4. **Debug APK.** For the Play Store you need a release keystore, a signed AAB and a privacy policy.
5. **Notifications on Android only.** The web version has no background reminders.
6. **Screen readers checked in code, not yet with TalkBack or NVDA by a person.**
7. **English only;** dates are typed as `YYYY-MM-DD`.

## D. Next steps
1. Run the usability kit (5–8 students) and fix by severity.
2. Do a TalkBack pass on Android and an NVDA pass on the web.
3. Build a signed release (`gradlew bundleRelease`) if you plan to publish.
4. Optional: email verification, calendar export of check-in dates, editable lead times.
