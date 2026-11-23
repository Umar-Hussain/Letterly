# Letterly: Stage 1 Design Brief (v2)

*Letterly is an Android app and responsive web app that helps students applying for master's and PhD programs keep track of their recommendation letters and know when to follow up.*
*Stack: Vite + plain JavaScript, Firebase Authentication + Cloud Firestore, Capacitor for Android.*

Sources: `Guide §` = `applied-hci-application-build-guide.md` (the course rules); `D#` = ByteBite deliverables D0–D5. `Guide §P.I` = Phase P, item I of Guide §3 ("Practical Build Guide"); `Guide §P` alone = all of Phase P. Choices the course does not cover are marked **(outside course material)**. The lecture decks themselves were not provided; citations point to the guide's summary of them.

## 1. What changed from v1

| Change | Why |
|--------|-----|
| Real accounts (email/password, Google), per-user data in Firestore, security rules | Brief requirement. Data now follows the student across devices **(outside course material)** |
| Android APK via Capacitor; local notifications | Students check this on their phones (D2 Persona A uses notes and calendar reminders) |
| New visual direction, dark mode, deadline timeline dashboard | Brief requirement; Guide §3.4 Gestalt and §4.4 accessibility still apply |
| No "sample data" in the product; seeding is a separate script | Brief requirement. Seeded data supports usability tests (Guide §5) without showing up in the app |

## 2. Personas and key scenarios (from D2 §1.3)

- **Persona A, systematic tracker** (P1, P2, P4): 2–3 overlapping requests, anxious about "being a nuisance". *Primary.*
- **Persona B, tracks in head** (P3): picks the nearest deadline.
- **Persona C, few requests** (P5, P6): follows up only when a professor goes silent.

Scenarios:
1. **First run.** Sign up, add the first recommender, then the first letter (R1).
2. **Morning check on the phone.** The notification says "Time to check in with Dr. Khan"; My requests shows why (R2, R4).
3. **Follow up without awkwardness.** Edit, copy and send the polite draft, then log it (R3, N1).
4. **Being told to wait.** "Give them until Thu 3 Dec" stops a too-early nudge (N3).
5. **A no.** "Can't write" moves "Ask someone else" up the list.
6. **Lost phone or new laptop.** Sign in and everything is there (account-backed data).

## 3. MVP user stories and acceptance criteria

| ID | As a student I can… | Done when | Req |
|----|---------------------|-----------|-----|
| A1 | create an account with email or Google | Account is created; I land on an empty My requests screen with one clear next step | — |
| A2 | sign in, sign out, reset my password | Wrong password, existing account, offline and expired session each show a plain message; the reset email arrives | — |
| A3 | see only my own data | Firestore rules reject other users (tested: 403) | — |
| A4 | delete my account and data | Password or Google check, then all documents and the account are removed | — |
| L1 | add recommenders, programs and letters | Required fields validated with a fix-it message; an inline "someone new / a new program" option | R1 |
| L2 | see the most urgent follow-up first | "Most at risk" card with a one-line human reason | R4 |
| L3 | see all letters along my deadlines | Timeline grouped by "this week / next three weeks / further out" | R1, R2 |
| L4 | understand why | "Why this suggestion?" table: every point labelled | N3 |
| L5 | snooze or hide a suggestion | Tomorrow / 3 days / next week / hide; undo available | R3 |
| L6 | draft a polite email | Kind, tone and three options; edit, copy, open in mail app, log | R3 |
| L7 | get reminders that don't nag | At most one notification a day; daily / urgent only / Monday summary / off; chosen time | R3 |
| L8 | export my data | JSON download (web) or share sheet (Android) | — |
| L9 | use it with keyboard, screen reader, large text, dark mode | WCAG 2.1 AA contrast in both themes; focus moved and announced on every screen | R5 |

## 4. Data model (Firestore)

```
users/{uid}                      name, email, settings{ reminderMode, reminderHour, theme }, createdAt
users/{uid}/recommenders/{id}    name, title, salutation, email, relationship, courses, notes
users/{uid}/applications/{id}    university, program, degree, deadline (YYYY-MM-DD), lettersNeeded, portalUrl, notes
users/{uid}/requests/{id}        recommenderId, applicationId, status, askedOn, repliedOn, agreedOn, submittedOn,
                                 followUps[{on,note}], snoozedUntil, dismissedStatus, notes, history[{on,status,note}]
status ∈ not_asked | asked | reminded | agreed | submitted | declined
```
Deadlines live on the application; a letter's follow-ups and status history live on the letter. Responsiveness is derived, never typed. Offline: Firestore's local cache keeps everything readable and editable, and it syncs later **(outside course material)**.

## 5. Visual direction

**"Quiet desk, loud deadline."** Calm cool-paper surfaces and one ink-teal accent. Strong colour appears only where action is needed, and the airmail stripe marks the single most urgent letter. *Course basis:* Guide §3.4 (Gestalt: common region and contrast should signal what matters) and D2 N1/N3 (reduce the anxiety of following up, and replace gut feeling with objective signals).

| Token | Value |
|-------|-------|
| Accent | Ink-teal `#0E6B62` (dark mode `#5CC9BB`) |
| Status colours | Asked: amber · Reminded: violet · Said yes: green · Submitted: postal blue · Can't write: stamp red. **Each always has an icon and a word.** |
| Risk | Urgent ▲ · High risk ◆ · Medium risk ◇ · Low risk ○ (the D4 labels; always a word plus a symbol) |
| Fonts | *Bricolage Grotesque* for headings (distinctive, confident). *Atkinson Hyperlegible* for body text (Guide §4.4). It was designed by the Braille Institute for low-vision readers **(outside course material)** |
| Type scale | 13 / 15 / 17 (body) / 20 / 26 / 34 px |
| Spacing | 4-point scale: 4, 8, 12, 16, 24, 32, 48, 64 |
| Radius | 6 px everywhere |
| Motion | 140 ms / 260 ms ease-out; the "Letter in" stamp is the only flourish. All motion is off with *reduce motion* |
| Contrast | Every text pair is at least 4.5:1 in light and dark (checked by script) |
| Logo | `public/logo.svg`: an ink-teal rounded tile holding a white envelope with an airmail (red and blue) striped border, and a red "letter in" check stamp at the corner. The same mark is drawn for the Android launcher icon and splash (`scripts/make_icons.py`) and used as the web favicon (`public/icon.svg`) |

What we avoided: gradient heroes, grids of identical cards, stock icon rows, all-caps eyebrow labels.

## 6. Screens and flows (hub and spoke, D4 §A1; Guide §3.3)

```
Sign in ─ Create account ─ Reset password          (logged-out only; logged-in users skip them)
                │
My requests ─┬─ Letter ─ Email draft
   ▲          ├─ Add / edit letter
   │          ├─ Recommenders ─ Person ─ Edit
 tab bar      ├─ Programs ─ Edit
              └─ Account ─ How suggestions work
```

| Screen | Course principles applied |
|--------|---------------------------|
| **Sign in / up / reset** | Error messages name the problem and the fix (Heuristic 9); password show/hide (user control); the reset screen doesn't reveal whether an account exists (privacy) |
| **My requests** (hub) | Visibility of status (H1); "Most at risk" card uses common region and contrast (Guide §3.4); deadline runway and timeline map to the student's real mental model, the calendar (H2, match with the real world); badge count on the tab |
| **Letter** | Recognition over recall: stepper shows every stage; "Why this suggestion?" gives transparency (N3); snooze and hide give user control (H3); undo after every change (Guide §4.3) |
| **Add letter** | Form fill-in fits data entry (Guide §3.1); inline "Someone new" saves a trip (efficiency, R1); plain `YYYY-MM-DD` fields with no focus-trapping picker (D5 A-04); buttons say what happens ("Save and finish" / "Save, then add another", D5 A-03) |
| **Email draft** | Polite defaults reduce social friction (N1, R3); nothing is sent automatically (H3) |
| **Recommenders / Programs** | Consistency; progress meter "2 of 3 letters in" |
| **Account** | Real control over reminders and appearance; a clearly separated, double-confirmed "danger zone" (error prevention, H5) |

Every screen has a loading skeleton, an error state with *Try again*, and an empty state with one next step (Guide §4.1). Touch targets are at least 48 px (Guide §3.2).

## 7. Follow-up rules

The timing is research-based; every value and its source is listed in `docs/research-findings.md` (refs in brackets) and cited next to the constant in `src/lib/engine.js`.

- **When to ask:** about 6 weeks (42 days) before the deadline [3.5]; under 4 weeks (28 days) is a "tight" warning [3.2]; under 2 weeks (14 days) is critical, so also line up a backup [3.2].
- **Unanswered request:** first follow-up after about 7 quiet days [2.2], never within 2 business days (48 h) of the last message [2.1]. After 1 unanswered nudge, suggest office hours or another recommender instead of a second email [2.2], [2.3], [2.12].
- **After a yes:** reminders at T-7 [3.8], [3.9], [3.12] and T-2 (T-1 if the deadline is under 3 days away) [3.12], [3.13]; at most 2 per letter [2.6], or 1 in the optional strict mode [2.5]. No reminder on the days a portal already emails the writer (T-7, T-1) [1.1], [3.12].
- **Deadline passed, letter not in:** one follow-up the day after [3.8].
- **Score 0–100** = deadline pressure + silence + status + how this person usually replies. The day bands come from the values above; the **point weights are assumptions**, labelled as such in the code and on "How suggestions work".

Example: *"Dr. Khan hasn't replied in 9 days and your deadline is in 12."*
