# Letterly: QA and Usability Report

**Date:** 2026-11-26. **Tester:** QA agent. **Build:** Vite dev server (`localhost:5173`) on the Firebase emulators (`demo-letterly`).

**Accounts used:**
- `qa.one@example.com`: created through the REST API and seeded with `scripts/seed.mjs`. Six extra requests were added in the browser: a program whose deadline passed 3 days ago, with requests in the statuses asked, said yes, submitted and not asked.
- `qa.two@example.com`: created through the sign-up UI, then deleted through the UI.

The shared demo account was not changed. It was already empty when testing started.

**Viewports and themes:** desktop at the pane's width, and 375×812 phone emulation, in both light and dark.

**Method:**
- Ran the app live in the in-app browser, driving it through the DOM and real key presses.
- Ran `npm test`, `npm run test:rules` and `npx vite build`.
- Reviewed the code in `src/`.

**How severity is rated:** Each defect gets the course's 0–4 scale (rule 37), mapped to a word as follows:

| Course score | Word |
|---|---|
| 4 | blocker |
| 3 | major |
| 2 | minor |
| 1 | cosmetic |

The score uses F/I/P (frequency, impact, persistence) as in the design research. Every defect below was reproduced in the running app, or checked against the code where it says "code-verified".

## 1. Summary

| Severity | Count |
|---|---|
| Blocker (4) | 0 |
| Major (3) | 3 (QA-01, QA-02, QA-03) |
| Minor (2) | 7 (QA-04 to QA-10) |
| Cosmetic (1) | 8 (QA-11 to QA-18) |

**Automated checks:**

| Check | Result |
|---|---|
| `npm test` | 74/74 pass |
| `npm run test:rules` | 17/17 pass |
| `vite build` | OK. One 662 kB JS chunk, which is only a size warning |

**Console:** No errors from the app during the session.
- The `400 Bad Request` lines come from auth rejections the tests caused on purpose: a wrong password, an email that already exists, and a wrong password at re-authentication.
- Two `Uncaught` errors carried HMR timestamps from before this session started (`browserSessionPersistence`, `prefsFrom`). They were builders' edits in progress. Neither could be reproduced against the current code.

## 2. Test matrix

| # | Area | Test | Result | Evidence |
|---|---|---|---|---|
| 1 | Auth | Sign up with name, email and password (8 or more characters) | PASS | `qa.two` was created. The profile name "Riley Moss" was saved and the greeting reads "Good afternoon, Riley." |
| 2 | Auth | Sign up with a short password | PASS | Focused summary: "One thing to fix: Use at least 8 characters." |
| 3 | Auth | Sign up with an email that already has an account | PASS | "You already have an account with this email. Sign in instead." plus the link "Go to sign in", which pre-fills the email |
| 4 | Auth | Sign in with a wrong password | PASS | role=alert panel takes focus: "That email and password don't match. Try again, or reset your password." The email is kept |
| 5 | Auth | Sign in with empty fields | PASS | "A few things to fix:" with links that move focus to the field. `aria-invalid` and `aria-describedby="email-error"` are set |
| 6 | Auth | Log out | PASS | Lands on `#/signin` with "You're signed out. See you soon." Focus is on the h1 |
| 7 | Auth | Password reset, unknown email | PASS | Shows "Check your inbox" and does not reveal whether the account exists |
| 8 | Auth | Password reset, known email → oobCode → new password | PASS | The emulator issued a `PASSWORD_RESET` code. The new password signs in. "Back to sign in" pre-fills the email |
| 9 | Auth | Google button (web) | PASS | "Continue with Google" is on both screens and opens the provider (the emulator IDP widget) |
| 10 | Auth | Expired session (Firebase signs out without the person asking) | PASS | Notice: "You were signed out. Sign in again to pick up where you left off." The route is remembered |
| 11 | Auth | Offline sign-in or delete | PASS | Deleting while offline: "We couldn't finish deleting your account. Check your connection and try again." Nothing was deleted |
| 12 | Routes | Signed out, open `#/programs` | PASS | Redirected to `#/signin`. `letterly.next=#/programs` is kept in sessionStorage |
| 13 | Routes | Signed in, open `#/signin` | PASS | Replaced with `#/` |
| 14 | Routes | Deep link comes back after sign-in | PASS | After sign-in the app opened `#/programs` |
| 15 | Routes | Remembered route used by a different account | **FAIL** | QA-07 |
| 16 | Data | Each user sees only their own data | PASS | As `qa.two`, reading or writing under `users/{qa.one uid}` gave `permission-denied` on both. The rules tests passed 17/17 |
| 17 | Settings | Edit name | PASS (with a defect) | Saved and persisted. A blank name is accepted: QA-10 |
| 18 | Settings | Notification preferences | PASS | Mode "Only when it's urgent" and "Keep it to one reminder" were still set after a reload. The web note explains that notifications are Android-only |
| 19 | Settings | Export data | PASS | `exportAll()` returns app, exportedAt, profile, recommenders, applications and requests, with ids. Timestamps become ISO strings. The web path downloads a `.json` file (code-verified) |
| 20 | Settings | Delete account | PASS | Confirm dialog with focus on "Keep my account". Re-authentication with a wrong password shows the mismatch message. With the right password: "Your account and everything in it has been deleted…". `signInWithPassword` then returns `EMAIL_NOT_FOUND` |
| 21 | Settings | Theme: Match device, Light, Dark | PASS | `data-theme` is applied, `aria-checked` updates and focus stays on the pressed button |
| 22 | Content | No sample/demo/test/prototype/lorem/John Doe/University X/Powered by/© | PASS | Crawled 16 routes as rendered: no matches. A grep of `src/` finds only regexes and the emulator project id |
| 23 | States | Loading | PASS | A splash with the SR text "Opening Letterly…", then a skeleton with role=status and "Getting your requests…" |
| 24 | States | Empty states | PASS | New account hub shows "Start with the people writing for you". Programs shows "No programs yet" and Recommenders "No one here yet" (code). With recommenders but no requests the hub shows "Connect a recommender…" (code) |
| 25 | States | Error and not found | PASS | `#/nope` and `#/letter/zzz` show "Nothing here" with "Back to My requests". `errorView` covers offline, permission and other errors with "Try again" (code) |
| 26 | States | Offline banner | PASS | Firing the offline event shows the banner (role=status) "You're offline. Changes are saved…". Going back online shows the toast "Back online. Everything is syncing." |
| 27 | Hub | Brief example sentence | PASS | "Dr. Khan hasn't replied in 9 days and your deadline is in 12." |
| 28 | Hub | Order: progress, then most at risk, then runway and timeline | PASS | "1 of 7 letters in · next deadline Wed 2 Dec" with a meter, the "Most at risk" card, the runway, then the grouped timeline |
| 29 | Hub | Runway on a phone | PASS | Labels hidden, with a legend of icon plus "2 Dec · Edinburgh" |
| 30 | Logic | Past the deadline | PASS (with a defect) | Agreed: "Send one follow-up…". Asked or not asked: "Check with the program". The detail screen's button goes nowhere: QA-01 |
| 31 | Logic | Already submitted | PASS | The "Letter in" stamp plays and the toast offers "Write a thank-you". After that the request shows "All done", with "When you hear back…" once the thank-you is logged |
| 32 | Logic | Declined | **FAIL** | Still due after a replacement request is added: QA-02 |
| 33 | Logic | No reply, with one follow-up sent | **FAIL** (wording) | QA-04 |
| 34 | Logic | No deadline | N/A in the UI | Validation and the rules both reject an empty deadline. An injected empty-deadline program was refused by the rules. The engine branch is covered by unit tests |
| 35 | Logic | Snoozed | PASS | Chip "Snoozed until Sun 29 Nov". Leaves the needs-you count (9 → 8). Undo restores it |
| 36 | Logic | Hidden | PASS | Chip "Suggestion hidden". A status change clears it |
| 37 | Logic | "Followed up, waiting" set through Edit | **FAIL** | QA-03 |
| 38 | Logic | Outcome email logged | **FAIL** | QA-05 |
| 39 | Draft | Kind follows the suggestion; edit protection | PASS | Defaults to `check_in`. Editing, then changing the kind, opens "Replace your edits?" with focus on "Keep my edits", and Keep restores the kind |
| 40 | a11y | Focus moves to the h1 on route change | PASS | 14 of 14 hash routes focus `#page-title`, each page has exactly 1 h1, and titles take the form "{h1} · Letterly" |
| 41 | a11y | Focus after an in-place action or sign-in | **FAIL** | QA-06 |
| 42 | a11y | Skip link is the first Tab stop | PASS | Tab after load reaches "Skip to content" with a 3px solid outline. Enter, then Tab, reaches the first link in the most-at-risk card |
| 43 | a11y | Error summaries can take focus | PASS | `.form-alert` has tabindex=-1 and role=alert, takes focus, and its links focus the field |
| 44 | a11y | Status and risk never shown by colour alone | PASS | Each chip has words, then an icon, with the hidden prefixes "Status:" and "Risk:". The stepper uses icon plus label plus `aria-current="step"` |
| 45 | a11y | Chip contrast (measured from computed styles) | PASS | Light: 5.41 to 6.57 (lowest is "Said yes"). Dark: 6.65 to 9.26. Chip icons: light 5.41 or more, dark 6.65 or more. Timeline nodes: 5.61 or more (light), 7.1 or more (dark) |
| 46 | a11y | Other text contrast | PASS | No text under 4.5:1 in either theme. The scripted flags were checked and were false positives from translucent or absolute-positioned layers |
| 47 | Layout | 375 px reflow | PASS | `scrollWidth` is 375 on all 16 routes. No text under 13 px |
| 48 | Touch | 48 px targets | **FAIL** (partial) | Buttons, tabs, inputs, radio and checkbox labels (48–166 px) and stepper steps pass. Some stand-alone links do not: QA-09 |
| 49 | Design | Distinctive, polished, dark mode | PASS | Airmail stripe, the runway, an uneven timeline, and the Bricolage and Atkinson fonts. Light and dark both checked on phone and desktop |

## 3. Defect list

### QA-01: Primary button on a past-deadline request goes nowhere

**Severity:** Major (3). F1 + I2 + P1 = 4.

**Files:**
- `src/ui/views/today.js` (`actionLink`, the `contact_program` fall-through)
- `src/ui/views/letter.js` (line 60)

**Steps to reproduce:**
1. Create a program whose deadline was 3 days ago.
2. Add a request with the status Asked, waiting.
3. Open it.

**Expected:** The urgent "Check with the program" card offers a way forward, such as the portal link or the program details.

**Actual:** The only button is "Open request", with `href="#/letter/{same id}"`. Pressing it does nothing, because the hash doesn't change. On the hub the same button only opens the request.

**Suggested fix:**
- For `action.type === 'contact_program'`, render "Open the application portal" when `app.portalUrl` is set, otherwise "See program details" (`#/programs/{id}/edit`).
- Never render a link to the current request from `letterView`.

### QA-02: A declined request keeps demanding "Ask someone else" after a replacement is added

**Severity:** Major (3). F1 + I1 + P1 = 3, plus the inflated badge and notifications.

**Files:**
- `src/lib/engine.js` (declined branch, `rankAll`)

**Steps to reproduce:**
1. Open the declined Mr. Herrera / TU Delft request.
2. Press "Ask someone else".
3. Save Prof. Okafor for TU Delft as Asked, waiting.
4. Return to the hub.

**Expected:** The declined request is resolved and leaves "needs you".

**Actual:** The row is still `is-due`, High risk and "Ask someone else". The needs-you count is unchanged at 6, and the request can stay on the badge and in notifications until the deadline.

**Suggested fix:**
- In `rankAll` (or in `evaluate`, given the sibling requests), check whether another non-declined request exists for the same `applicationId`.
- If one does, set `due:false`, use the level `low`, and use the reason "You've asked {other} instead."

### QA-03: Marking "Followed up, waiting" through Edit request records no follow-up

**Severity:** Major (3). F1 + I2 + P1 = 4. The suggestion contradicts the status and erodes trust (R2, R3).

**Files:**
- `src/services/data.js` (`updateRequest`)

**Steps to reproduce:**
1. Open Dr. Khan / Toronto (asked 9 days ago).
2. Press Edit request.
3. Set Status to "Followed up, waiting".
4. Press Save changes.

**Expected:** A follow-up is logged, and the advice becomes "Wait until …".

**Actual:** The chip reads "Followed up, waiting" while the advice still reads "Follow up today. Dr. Khan hasn't replied in 9 days…". `setStatus` (the stepper) and `addRequest` push a `followUps` entry, but `updateRequest` → `applyStatus` does not.

**Suggested fix:**
- In `updateRequest`, when the status changes to `reminded`, append `{ on: today, note: 'Follow-up sent' }` the same way `setStatus` does.
- Better still, ask for the follow-up date in the form.

### QA-04: Backup suggestion counts the wrong days, and its button contradicts its advice

**Severity:** Minor (2). F1 + I1 + P0 = 2.

**Files:**
- `src/lib/engine.js` (around line 390, `backup` branch)
- `src/ui/views/today.js` (`actionLink`)

**Steps to reproduce:** Look at Dr. Tan / Toronto: asked 10 days ago, followed up 2 days ago.

**Expected:** Wording such as "Dr. Tan hasn't replied in 10 days, even after your follow-up on Tue 24 Nov", with a primary action that matches the advice.

**Actual:**
- The reason reads "hasn't replied in 2 days, even after your follow-up". It uses `since`, which counts from the last follow-up.
- The primary button is "Write a follow-up" (the draft kind "Short second nudge"). The text above it says to try office hours or a backup, and research allows one unanswered nudge (NUDGE.max = 1).

**Suggested fix:**
- Use days since `askedOn` in the reason.
- For `backup`, make "Ask a backup recommender" the primary button and show "Write a short second nudge" as secondary.

### QA-05: Logging an "outcome" email records a follow-up on a submitted letter

**Severity:** Minor (2). F0 + I1 + P1 = 2.

**Files:**
- `src/services/data.js` (`logSent`)
- `src/main.js` (`log-sent`)

**Steps to reproduce:**
1. On a submitted request that has already been thanked, press "Write a thank-you". The draft opens with the kind `outcome`.
2. Press "I sent it, log it".

**Expected:** A history entry such as "Outcome shared", and a toast like "Logged. Nice to keep them posted."

**Actual:**
- History gets "Follow-up sent · Submitted".
- The detail screen shows "Last follow-up: Thu 26 Nov."
- The toast reads "Follow-up to Dr. Khan logged. We'll tell you when to check in."

**Suggested fix:** Handle `kind === 'outcome'` like `thanks`: add a history note only, with no `followUps` push, and give it its own toast.

### QA-06: Focus falls to `<body>` after in-place actions and after sign-in

**Severity:** Minor (2). F2 + I1 + P0 = 3, rounded to 2 because it is not on the core path. Breaks rule 31 for keyboard and screen-reader users.

**Files:**
- `src/main.js` (`D.onChange` → `route(null)`, `paintApp`)
- `src/ui/views/states.js` (`loadingView` has no h1)

**Steps to reproduce:**
1. On a request, press "Not now: In 3 days", or "Hide this suggestion", or "Undo" in the toast. The same happens with "Remind me in 2 days" on the hub.
2. Then read `document.activeElement`.
3. Separately, sign in from `#/signin`.

**Expected:** Focus stays on the matching control, or moves to the h1 or the message.

**Actual:** `BODY` in every case. The live repaint replaces `main.innerHTML` and passes `focus = null`. After sign-in the first paint is the loading skeleton, which has no `#page-title`, and the paint after the data arrives does not move focus.

**Suggested fix:**
- In `paintApp`, when `focus` is null and the old `activeElement` is no longer in the DOM, refocus `[data-action][data-id]` with the same action and id, or fall back to `#page-title`.
- When the previous view was the loading view, paint with `focus = 'title'`.

### QA-07: A remembered deep link is reused for a different account

**Severity:** Minor (2). F0 + I1 + P1 = 2.

**Files:**
- `src/main.js` (`rememberRoute`, `takeRememberedRoute`, `signup`)

**Steps to reproduce:**
1. While signed in as `qa.one`, the session ends on `#/programs`.
2. Create a new account, `qa.two`.

**Expected:** The new account lands on the empty My requests hub with "Add your first recommender" (spec 3.2, flow 3).

**Actual:** The new account lands on `#/programs` ("No programs yet"). A remembered `#/letter/{id}` would show "Nothing here" to the other user.

**Suggested fix:**
- Call `forgetRoute()` before `signUp`.
- Store `{uid, hash}` and only restore it when the uid matches. Otherwise skip the restore after a new sign-up.

### QA-08: Declined request advises "Thank them" but gives no way to

**Severity:** Minor (2). F1 + I1 + P0 = 2.

**Files:**
- `src/ui/views/letter.js` (lines 59–62 and the source line at line 94)

**Steps to reproduce:** Open the declined Mr. Herrera request.

**Expected:** A "Write a thank-you" action next to "Ask someone else".

**Actual:**
- The only action is "Ask someone else", and there is no route to the draft.
- The source line says "check there to be sure it arrived", which makes no sense for a letter that won't be written.

**Suggested fix:**
- For `declined`, add a secondary `<a href="#/letter/{id}/draft?kind=thanks">Write a thank-you</a>`.
- Show the "to be sure it arrived" sentence only for `agreed` and `submitted`.

### QA-09: Some stand-alone links are below the 48 dp touch floor

**Severity:** Minor (2). F2 + I0 + P1 = 3, rounded to 2 because it does not block a task. Rule 14, C2.

**Files:**
- `src/ui/views/auth.js`
- `src/ui/views/people.js`
- `src/styles/app.css`

**Steps to reproduce:** At 375 px, measure the targets.

| Target | Height |
|---|---|
| "Forgot your password?" | 18 px |
| "Create an account" and "Sign in" switch links | 21 px |
| Program name links on Programs | 24 px |
| "2 more to ask" | 18 px |
| Program links on a recommender page | 26 px |
| Wordmark link | 20 px |

**Expected:** At least 48 px. The 03-checklist says "All buttons, tabs… 48 px or more".

**Actual:** As in the table above. Inline links inside sentences, such as the email in Details, are exempt.

**Suggested fix:** Give `.auth-forgot a`, `.auth-switch a`, `.program-name a`, `.program-count a`, `.plain-list a` and `.wordmark` the rules `display:inline-flex; align-items:center; min-height:var(--touch)`. Alternatively, make the list row the link.

### QA-10: A blank name is accepted with a success message

**Severity:** Minor (2). F0 + I1 + P1 = 2. The feedback is false (rule 22/24).

**Files:**
- `src/main.js` (`case 'profile'`)

**Steps to reproduce:**
1. Go to Account.
2. Set Your name to spaces.
3. Press Save name.

**Expected:** The field error "Add your name so we can sign your drafts."

**Actual:** The toast "Saved. Your drafts will be signed with this name." The name is now empty.

**Suggested fix:** `if (!v.pname.trim()) return C.showErrors(f, { pname: 'Add your name so we can sign your drafts.' });`

### QA-11: "Contact support" still in the switched-off account message

**Severity:** Cosmetic (1).

**Files:** `src/services/auth.js` (line 24, `auth/user-disabled`). Code-verified.

**Expected:** No dead "Contact support". Spec 6.4 and C-21 say to use a real address or drop the sentence.

**Actual:** "This account has been switched off. Contact support if that seems wrong."

**Suggested fix:** Change it to "This account has been switched off." or add a real address.

### QA-12: "Why this one?" opens the explanation below the fold on a phone

**Severity:** Cosmetic (1).

**Files:**
- `src/main.js` (`focusAfterPaint`)
- `src/ui/views/letter.js`

**Steps to reproduce:** At 375 px, on the hub, press "Why this one?".

**Expected:** The risk explanation is on screen (rule 28).

**Actual:** The `<details>` is open, but its top sits at 679 of 812 px and focus is on the h1. The table is off screen.

**Suggested fix:** When `?why` is set, scroll `#why` into view and focus its `<summary>` instead of the h1.

### QA-13: System copy uses first names

**Severity:** Cosmetic (1).

**Files:**
- `src/ui/views/letter.js` (line 35 `first`, used at lines 57 and 81)

**Steps to reproduce:** Open Dr. Tan or Dr. Khan.

**Expected:** "Dr. Tan's office hours" and "not facts about Dr. Khan", matching the respectful tone used everywhere else.

**Actual:** "A short visit to Mei's office hours…" and "rules of thumb, not facts about Sana."

**Suggested fix:** Use `shortName(rec)`.

### QA-14: Duplicate-request error says "letter" and doesn't link to the existing request

**Severity:** Cosmetic (1).

**Files:** `src/services/data.js` (line 141)

**Actual:** "This person is already writing for this program. Open that letter to update it."

**Expected:** The spec copy, "…Open that request to update it.", ideally with a link to it.

**Suggested fix:** Change the text, and return the duplicate's id so the summary can link to it.

### QA-15: Request detail and recommender page share the same page title

**Severity:** Cosmetic (1). Rule 32 asks for a unique title per route.

**Files:** `src/ui/views/letter.js` (line 120)

**Actual:** Both `#/letter/{id}` and `#/people/{id}` are titled "Dr. Sana Khan · Letterly". So are all four of Khan's requests.

**Suggested fix:** `title: \`${recName(rec)}, ${app.program}\``

### QA-16: Heading levels skip under the timeline groups

**Severity:** Cosmetic (1).

**Files:** `src/ui/views/today.js` (lines 83 and 241)

**Actual:** The group headings ("Due this week") and the row titles are both `h3`, so the rows aren't nested under their group in the heading outline.

**Suggested fix:** Make the row titles `h4`, and keep the styling through the class.

### QA-17: Button reads "Write a thank-you" after the thank-you is logged

**Severity:** Cosmetic (1).

**Files:** `src/ui/views/letter.js` (line 59)

**Actual:** After a thank-you is logged, the reason says "When you hear back, let Dr. Khan know how it went". The button still says "Write a thank-you" but opens the "Telling them how it went" draft.

**Suggested fix:** When `action.kind === 'outcome'`, label the button "Tell them how it went".

### QA-18: Appearance radiogroup doesn't support arrow keys

**Severity:** Cosmetic (1).

**Files:** `src/ui/views/account.js` (lines 91–93)

**Actual:** `role="radiogroup"` with three `role="radio"` buttons, all `tabindex=0`. There are no arrow keys and no roving tabindex. It works, but it isn't the ARIA radio pattern that screen-reader users expect.

**Suggested fix:**
- Either use real `<input type="radio">` elements styled as a segmented control,
- or switch to `aria-pressed` toggle buttons and drop the radio roles.

## 4. Notes (not defects)

- **Out-of-date labels in `docs/03-checklist.md`:** It still says "Today hub", "Today tab" and "Save and add another", and lists the rule numbers as "14/7/4 days, 3-day cooldown". The app now uses "My requests", "Save, then add another" and 42/28/14 with a 2-day floor. The checklist needs a text refresh.
- **"Ask this week" counts as needing you:** A request still at the "Ask this week" stage (for example ETH, 41 days out) counts towards "needs you today" while it is Low risk. That follows the engine's design, but it makes the count large (6 of 7 in the seed). Worth watching in T3.
- **The "Followed up, waiting" step on the stepper:** Pressing it logs a follow-up dated today. If the student also logs the email from the draft, it is counted twice. This came from reading the code and was not reproduced.
- **Email in the URL:** The reset screens put the email in the hash (`#/reset?sent=…`). A hash isn't sent to any server, but it does stay in browser history.
