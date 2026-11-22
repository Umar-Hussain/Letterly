# Letterly: UX/UI Specification (v1)

Written 2026-11-26 by the UX/UI design agent for the builders. Inputs: `docs/design-rules.md` (binding; cited as **rule N** or by deliverable section), `docs/research-findings.md` (cited as **[x.y]**), `docs/01-design-brief.md` (cited as **Brief §N**), and the current build (`src/styles/*`, `src/ui/**`, `src/main.js`, `src/lib/engine.js`), which I read and also used in the running app (desktop and 375 px phone width).

Rules for this document: when a deliverable decision conflicts with a Brief choice, the deliverable wins, because the Brief marks its own extras as "outside course material" and team preference is N=1 (rule 2). Every change says why. Nothing here is a code edit; section 7 is the work list.

---

## 1. Visual direction

**"Quiet desk, loud deadline": calm paper surfaces and one ink-teal accent, with strong colour and the airmail stripe kept for the one request that is most at risk.** Course basis: Gestalt common region, proximity, similarity and alignment structure the screen (rule 18; Guide > `CS3014-Lecture-Prototype.pptx`, Slides 16, 18), and the hub is ordered by visual hierarchy with the most-at-risk card carrying the heaviest weight (rule 19; D4 §A2). It serves N1/N3: lower the social anxiety of following up and replace gut feeling with a visible, explained signal (D2 §1.1–1.2).

---

## 2. Design system

The existing tokens in `src/styles/tokens.css` are kept. They are distinctive (Bricolage Grotesque with Atkinson Hyperlegible, ink-teal, airmail stripe) and every text pair passes. Changes are listed in 2.8, each with its reason.

### 2.1 Colour: light / dark, with measured contrast

Ratios were computed with the WCAG relative-luminance formula against the token hex values (script run 2026-11-26). Threshold: text ≥ 4.5:1, non-text ≥ 3:1 (rule 29).

| Token | Light | Dark | Use | Key pair: light / dark ratio |
|---|---|---|---|---|
| `--paper` | `#eef2f1` | `#0f1719` | Page background | — |
| `--surface` | `#ffffff` | `#172225` | Cards, inputs, panels | — |
| `--surface-2` | `#e3e9e7` | `#1f2d30` | Quiet fills, skeleton | — |
| `--ink` | `#14212b` | `#e7eeec` | Body text | on paper 14.51 / 15.42; on surface 16.38 / 13.81 |
| `--ink-2` | `#45535e` | `#a7b5b3` | Secondary text | on paper 7.02 / 8.56; on surface-2 6.44 / 6.71 |
| `--accent` | `#0e6b62` | `#5cc9bb` | **The one accent**: primary button fill, focus ring, current tab | `--on-solid` on accent 6.37 / 9.10; accent on paper (focus ring) 5.64 / 9.10 |
| `--accent-ink` | `#0a524b` | `#7fd8cc` | Accent-coloured text, links | on paper 8.02 / 10.89; on accent-soft 7.32 / 7.35 |
| `--accent-soft` | `#d5ece8` | `#163b37` | Current tab, past steps | — |
| `--line` | `#c6d1ce` | `#2e3e41` | Decorative dividers only | 1.57 / 1.46: **never** the only boundary of an interactive element |
| `--line-strong` | `#6b7a84` | `#7f8f8d` | Input borders, timeline axis | on surface 4.43 / 4.81; on paper 3.92 / 5.37 (≥ 3:1 non-text) |
| `--urgent` / `-soft` | `#b42318` / `#fde7e4` | `#ff8a7a` / `#3d1c19` | Urgent risk, errors, "Can't write" | text on soft 5.55 / 6.65; on-solid on urgent 6.57 / 7.92 |
| `--soon` / `-soft` | `#8a5300` / `#fcefd6` | `#f2b65a` / `#3a2c12` | High risk, "Asked, waiting", offline banner | 5.56 / 7.50 |
| `--watch` / `-soft` | `#5b4ea3` / `#ebe8f8` | `#b7adf5` / `#2a2645` | Medium risk, "Followed up, waiting" | 5.69 / 7.05 |
| `--calm` / `-soft` | `#2f6b3a` / `#e1f0e3` | `#8fd39b` / `#1a3320` | Low risk, "Said yes", all-clear | 5.41 / 7.77 (lowest text pair in the system; passes) |
| `--done` / `-soft` | `#2f4f9e` / `#e3e9f8` | `#9db4f2` / `#1e2741` | "Submitted", stamp, progress meter | 6.32 / 7.21 |
| `--brand` / `--on-brand` | `#0e6b62` / `#fff` | `#12403b` / `#e7eeec` | Auth side panel | 6.37 / 9.79 |
| `--airmail-a/b` | urgent / done | urgent / done | Airmail stripe: most-at-risk card, auth, wordmark only | decorative |

**Contrast problem found:** `input::placeholder` is `--ink-2` at `opacity: .75`, which renders `#747e86` on white = **4.14:1** in light mode (fails 4.5). Fix in 7, item C-12.

Status and risk colours are always paired with a word and a symbol (rule 20). The status word comes first and the symbol second (rule 21).

### 2.2 Type

| Token | Value | Use |
|---|---|---|
| `--font-display` | Bricolage Grotesque Variable | h1–h3, wordmark, timeline day numbers, stamp |
| `--font-body` | Atkinson Hyperlegible 400/700 | Everything else. Designed for low-vision readers, which supports R5 |
| `--fs-xs` | 13 px | Chips, meta. **This is the minimum size**: nothing goes below 13 px (see C-13) |
| `--fs-sm` | 15 px | Secondary text, hints, tab labels (desktop) |
| `--fs-md` | 17 px | Body, inputs, buttons |
| `--fs-lg` | 20 px | h2, lede, reason text |
| `--fs-xl` | 26 px | Phone h1, card names |
| `--fs-2xl` | 34 px | Desktop h1 |
| `--lh` | 1.55 body, 1.15 headings | |

This maps onto D4's L1/L2/L3 levels (28/18/16, D4 §B2), one step larger, which keeps the three-level hierarchy and helps readability.

### 2.3 Spacing

4-point scale `--s1`…`--s8` = 4, 8, 12, 16, 24, 32, 48, 64 px. This is a superset of D4's 4/8/16/24/32 (D4 §B2). Off-scale literals in `app.css` (6px, 10px, 76px, 3px…) are to be replaced (C-18).

### 2.4 Radius

`--r: 6px` is the single radius. Circles (`50%`) are a shape rather than a radius and are allowed only for: the timeline node, step dot, avatar monogram, spinner and switch knob. Everything else uses `var(--r)`, including the badge, switch track, progress meter, segmented control and wordmark mark (C-18).

### 2.5 Touch and focus

- `--touch: 48px` is the floor for every interactive target (rule 14, C2).
- Focus ring: 3 px solid `--accent`, 2 px offset (rule 31).

### 2.6 Motion

| Token | Value | Use |
|---|---|---|
| `--ease` | `cubic-bezier(.2,.7,.2,1)` | All transitions |
| `--t-fast` | 140 ms | Hover, colour, press |
| `--t-med` | 260 ms | Page rise, toast in, step change, switch |
| `--t-slow` | **420 ms (new)** | Stamp landing and fade-out. These currently use the hard-coded values 420 ms and 400 ms |

Rules:
- The "Letter in" stamp is the only flourish.
- `prefers-reduced-motion` reduces every animation to 1 ms. The stamp is then shown without scaling, and the toast still announces the moment.
- Motion is not covered by the course (C11), so this section is **outside course material**.

### 2.7 Components (the D4 §B2 set, as built)

- Buttons: primary, secondary, quiet, danger, Google.
- Status chip and risk chip.
- Message panels: `form-alert` (error), `form-note` (info/success), offline banner (warning), toast.
- Empty hero.
- Form field with hint and error slot.
- Stage list (stepper).
- Timeline row, deadline runway, roster row, panel and dialog.

Every component covers the 8 states: Default, Focus, Hover, Active, Disabled, Loading, Empty, Error/Success (rule 23).

### 2.8 Token changes and why

| Change | Why |
|---|---|
| Remove the placeholder opacity; use `--ink-2` at full strength | 4.14:1 fails rule 29 |
| Add `--t-slow: 420ms` | Brief requirement that every value is defined once as a token |
| Add `<meta name="theme-color">` for dark (`#0f1719`) next to the light one | Polished dark mode on Android and in the browser chrome |
| No colour, font or scale changes | All pairs pass in both themes, and the direction meets the brief |

---

## 3. Screens and user flows

### 3.1 Screen list

| # | Route | Screen (h1) | Tab | Notes |
|---|---|---|---|---|
| S0 | (boot) | Splash | — | Shown while the auth state is unknown |
| S1 | `#/signin` | Welcome back | — | Logged-out only |
| S2 | `#/signup` | Create your account | — | Logged-out only |
| S3 | `#/reset` | Reset your password, then "Check your inbox" | — | Logged-out only. Never reveals whether an account exists |
| H | `#/` | **My requests** (hub) | My requests | Renamed from "Today"; see 3.3 |
| S4 | `#/letter/:id` | Recommender name (request detail) | My requests | |
| S5 | `#/letter/new`, `#/letter/:id/edit` | Add a request / Edit request | My requests | Same form for add and edit (D4 §A1 "kept on purpose") |
| S6 | `#/letter/:id/draft` | Write to {name} | My requests | Only reachable from one request (rule 10) |
| S7 | `#/people` | Recommenders | Recommenders | |
| S8 | `#/people/:id` | Recommender name | Recommenders | |
| S9 | `#/people/new`, `/:id/edit` | Add a recommender / Edit details | Recommenders | |
| S10 | `#/programs` | Programs | Programs | |
| S11 | `#/programs/new`, `/:id/edit` | Add a program / Edit program | Programs | |
| S12 | `#/account` | Account | Account | |
| S13 | `#/how` | How suggestions work | Account | Also linked from the hub's most-at-risk card and from every "Why this suggestion?" |
| S14 | any unknown | Nothing here | — | |

Route URLs (`#/letter/…`) stay as they are. Only the visible labels change.

### 3.2 Flows

**Auth and protected routes**

1. **Cold start:** S0 → the auth state resolves.
   - Signed out: go to S1. *(Change C-07:)* remember the requested hash, for example a notification deep link `#/letter/abc`, and return to it after sign-in.
   - Signed in: go to the requested route, or H.
2. **Sign in** (S1): email + password, then "Sign in".
   - Success: the saved route, or H.
   - Failure: a message panel at the top of the form takes focus (rule 31) and the typed email is kept (rule 24).
   - "Continue with Google": on Android this opens the native account picker; on the web, a popup. If the person closes it, say nothing.
3. **Create account** (S2): name, email, password (≥ 8 characters), then "Create my account". The person lands on an empty H with one next step (Brief A1).
   - If the email is already registered: the message includes a "Go to sign in" link with the email pre-filled.
4. **Reset** (S3): email, then "Send reset link", then "Check your inbox" (shown whether or not the account exists), then "Back to sign in" with the email pre-filled.
5. **Any app route while signed out:** replaced with S1, and the route is remembered. **Any auth route while signed in:** replaced with H.
6. **Session ends without the person signing out:** S1 with the notice "You were signed out. Sign in again to pick up where you left off."
7. **Sign out** (S12): S1 with "You're signed out. See you soon."
8. **Delete account** (S12):
   1. Confirm dialog, with focus on "Keep my account" (rule 25).
   2. Re-authenticate with a password or Google [4.9].
   3. A persistent "Deleting…" toast.
   4. S1 with a farewell notice.

**Core (hub-and-spoke, rule 8)**

- **First run:**
  1. Empty H: "Add your first recommender".
  2. S9: "Save recommender" goes straight to S5 with that person pre-selected (toast).
  3. S5: pick or add a program inline, then "Save and finish". H now shows the timeline.
- **Morning check (R2, R4):**
  1. The notification "Time to check in with Dr. Khan" opens S4, or H if several requests are due.
  2. On H, the "Most at risk" card shows the name, the one-line reason and a primary action.
- **Follow up (R3):**
  1. H or S4: "Write a follow-up" opens S6.
  2. Edit the draft, then "Copy email" or "Open in mail app".
  3. "I sent it, log it" returns to S4 and shows an undo toast. The hub card then shows "Followed up {date}" and the next check date (B11 #5, A-10).
- **Told to wait (N3):** S4 shows "Wait until Sat 28 Nov", and its primary button becomes the secondary "Write an email anyway".
- **A no:** S4 stepper, then "They can't write it". The request rises with "Ask someone else", which opens S5 with the program pre-filled.
- **Letter in:** S4 stepper, then "Submitted". The stamp moment plays, and an undo toast offers "Write a thank-you" ([2.17]).

### 3.3 Decision: hub label "My requests", not "Today"

**Decision: rename the hub to "My requests"** (tab, h1, page title and every back link). "Today" is not kept.

- **Evidence beats preference.** "My requests" is the hub label that came out of D4's open card sort (6 sorts; D4 §A1, B8). D4 also recorded that the screen-based draft labels scored only 24–42% agreement (rule 9). "Today" is a Brief v2 invention with no participant evidence, which makes it team preference, N=1 (rule 2).
- **It describes the content.** The hub lists every request, including ones due in January and ones already submitted. "Today" promises a daily to-do list and contradicts that content, and also the "Further out" and "Submitted" groups.
- **It fixes the back link.** Rule 11 asks for "Back to My requests" instead of a bare "Back". The current back link reads just "Today".
- **Urgency is kept.** The time-of-day greeting and the "{n} need you today" count stay in the lede.

**Term consistency that follows from this.** The tracked thing is a **request**: one recommender writing for one program. This follows D4's "Add a request" and "Request detail". The word **letter** is kept only for the document itself: "Letter in", "letter deadline", "2 of 3 letters in". The email that asks for a letter becomes the "request email", so it no longer collides with "request".

---

## 4. Dashboard concept (My requests)

Order follows rule 19 and D4 §A2: overall progress first, then "what needs me first", then everything else.

1. **Header.**
   - h1 "My requests". It receives focus on route change.
   - Lede, two lines:
     - The greeting with the count: "Good afternoon, Ayesha. 4 requests need you today."
     - *New* overall progress: "1 of 8 letters in · next deadline Wed 2 Dec", with a thin `--done` meter (role img, label "1 of 8 letters submitted").
2. **Most at risk card** (the one heavy element on the page).
   - Airmail stripe on top, shadow, full width.
   - h2 **"Most at risk"**, in the display face at `--fs-lg` and `--ink` instead of the current small muted label, per B11 #2. It is followed by the risk chip (for example "Urgent ▲").
   - Recommender name (link), then program and university.
   - The one-line reason in `--fs-lg`.
   - Meta line: "Followed up Tue 24 Nov" when there has been one (B11 #5).
   - Actions: the primary action (for example "Write a follow-up"), the quiet "Remind me in 2 days", and the text link "Why this one?". The link opens S4 at `#why`, so the risk rule is visible from the hub (rule 28, A-06).
   - When nothing needs the student, the card is replaced by the calm all-clear line: "You're on top of everything. Next check-in: Fri 27 Nov."
3. **Deadline runway.** Six weeks drawn to scale, with one mark per program deadline.
   - Marks use the risk shape and the risk colour.
   - At phone width the labels are currently hidden, which leaves shape and colour only. **Change:** at ≤ 560 px, show a two-column legend under the track ("2 Dec · Edinburgh", …) (rule 20, C-09).
4. **Your deadlines (timeline).**
   - Grouped as "Past the deadline", "Due this week", "Due in the next three weeks" and "Further out" (Brief L3), each with a count.
   - Rows that need the student are raised (surface + shadow) and carry a small primary action. Other rows sit flat on the paper. Rows are deliberately **not** equal.
   - Row reading order:
     1. Day and month.
     2. Risk node.
     3. Name (h3 link covering the row).
     4. Program.
     5. Chips: status first, then risk.
     6. **Bold action label** + reason.
   - Switch: "Only what needs me".
   - Collapsed group: "Letters in (n)".
   - Closing button: "Add a request".
5. **Badge** on the My requests tab: the needs-you count, with the accessible label "4 requests need you".

Why this is not a generic dashboard: there is no grid of identical cards, no KPI tiles and no hero gradient. The calendar axis (runway + dated timeline) matches how students already think about deadlines (Persona A/B rank by deadline, D2 §1.3), and only one element on the screen shouts.

---

## 5. Empty, loading and error states (final copy)

`{x}` marks a variable. Every error panel takes focus or is announced (role alert or status) and offers a way forward (rule 24).

| Screen | Loading | Empty | Error |
|---|---|---|---|
| S0 Splash | Wordmark + spinner. SR text: "Opening Letterly…" | — | Missing config (build error only). h1 "Letterly can't start". Body "This copy of the app is missing its connection settings. Please install the latest version." |
| S1 Sign in | Button: spinner + "Signing in…". Google: "Opening Google…" | — | Field: "Enter your email." / "That email doesn't look quite right." / "Enter your password." Panel: see the auth error list in 6.4 |
| S2 Create account | "Creating your account…" | — | Field: "Add your name so we can sign your drafts." / "Use at least 8 characters." Panel: 6.4 |
| S3 Reset | "Sending…" | — | Field: as S1. Panel: 6.4 (an unknown email is never reported) |
| H My requests | Timeline-shaped skeleton. SR: "Getting your requests…" | **No recommenders and no requests:** h2 "Start with the people writing for you". Body "Add a professor or supervisor you plan to ask. Then add your programs, and Letterly will tell you who to follow up with and when, with a reason you can see." Button "Add your first recommender"<br>**Recommenders but no requests:** lede "You've added your recommenders. One step to go." h2 "Connect a recommender to a program". Body "A request is one person writing for one program. Add it, say whether you've asked yet, and your timeline starts here." Button "Add a request"<br>**Everything submitted:** lede "Every letter is in. That's the hard part done." Calm line "Thank each recommender, and tell them how it went once you hear back." Link "Letters in ({n})"<br>**Filter on, nothing due:** "Nothing needs you right now. Turn off "Only what needs me" to see every request." | Load failure, full-page state card, focus on the h1:<br>Offline: h1 "Can't reach Letterly". Body "You seem to be offline, and this device has no saved copy yet. Connect once and Letterly will keep a copy for next time." Button "Try again"<br>Access: h1 "We couldn't load your requests". Body "Your session no longer has access. Sign out and back in to refresh it." Buttons "Try again", "Sign out"<br>Other: same h1. Body "Something on our side didn't respond. Your requests are safe, so let's try again." Button "Try again" |
| S4 Request detail | Same skeleton | No history yet: the History section is hidden. No suggestion (submitted): h2 "All done" | Not found: h1 "Nothing here". Body "That request was deleted, or the link is out of date." Button "Back to My requests". Recommender or program gone: "This request's recommender or program was removed." |
| S5 Add/Edit request | Instant (local cache). Save is optimistic | No recommenders: the select reads "Add someone below", with the "+ Someone new" option. No programs: "Add a program below" | Error summary "One thing to fix:" / "A few things to fix:" + linked list; field messages in 6.4. Edit target gone: as S4 |
| S6 Email draft | Instant | No name on profile: note "Add your name in Account and we'll sign your drafts for you." | Copy failed (toast): "Couldn't copy automatically. Select the text and copy it." Not found: as S4 |
| S7 Recommenders | Skeleton | h2 "No one here yet". Body "Add the professors and supervisors you plan to ask. You only need a name and an email." Button "Add your first recommender" | Shared load error |
| S8 Recommender | Skeleton | Letters: "No requests yet." + button "Add a request for {first name}" | "This person was removed." (S14 card) |
| S9 Recommender form | — | — | Field messages in 6.4 |
| S10 Programs | Skeleton | h2 "No programs yet". Body "Add each program you're applying to with its letter deadline. That date drives every suggestion." Button "Add your first program" | Shared load error |
| S11 Program form | — | — | Field messages in 6.4; "This program was removed." |
| S12 Account | — | — | Export (Android): "We couldn't create the file. Please try again." Delete: "We couldn't finish deleting your account. Check your connection and try again." |
| S13 How | — | — | — |
| Any screen | Offline banner (role status): "You're offline. Changes are saved on this device and sync when you're back." | — | Write failed (toast, error): "That change didn't save. Check your connection and try again." / "That change wasn't saved because your session ran out. Please sign in again." |

---

## 6. Microcopy sheet (final wording)

Voice: warm, short, active, second person, no blame, and no exclamation marks except the stamp. Button labels say what happens next (rule 16; D5 A-03). Rows marked **(changed)** differ from the current build.

### 6.1 Navigation and headings

| Element | Copy |
|---|---|
| Tabs | **My requests** (changed, was Today) · Recommenders · Programs · Account |
| Skip link | Skip to content |
| Back links | **Back to My requests** (changed) · Back to the request (changed) · Back to Recommenders (changed) · Back to {name} · Back to Programs (changed) · Back to Account (changed) |
| Page titles (`<title>`) | "{Screen h1} · Letterly", unique per route (rule 32) |
| H h1 / lede | **My requests** (changed) / "{Greeting}, {first name}. {summary}" |
| H summary | none due: "Nothing needs you today. We'll tell you when it's time." · 1: "One request needs you today. Everything else can wait." · n: "{n} requests need you today. Start at the top." (changed: letters → requests) |
| H progress | **"{a} of {b} letters in · next deadline {Day d Mon}"** (new) |
| H sections | **Most at risk** (changed, was Start here) · Your deadlines · Past the deadline · Due this week · Due in the next three weeks · Further out · **Letters in** (changed, was Submitted) |
| S4 sections | {action label} · Why this suggestion? · Where it stands · Details · History |
| S5 | **Add a request / Edit request** (changed) · lede "One person, writing for one program." · legends "Who and where", "Where it stands" |
| S6 | **Write to {name}** (changed, was "Email to") · lede "Here's a kind first draft. Make it sound like you, then send it from your own email." · **"A follow-up is a short, polite check-in when someone hasn't replied yet."** (new, rule 11) · box h2 "Sent it?" |
| S7/S8/S9 | Recommenders · "The people writing for you." · Add a recommender · Edit details |
| S10/S11 | Programs · "Where you're applying, soonest deadline first." · Add a program · Edit program |
| S12 | Account · You · Reminders · "When should we nudge you?" · Appearance · Your data · Delete account |
| Auth | Welcome back / "Sign in to see who to follow up with today." (changed: nudge → follow up with) · Create your account / "It takes a minute. Your requests stay private to you." · Reset your password · Check your inbox |

### 6.2 Buttons and links

| Where | Label |
|---|---|
| Auth | Sign in · **Continue with Google** (on both screens, changed from "Sign up with Google") · **Create my account** (changed) · Send reset link · Back to sign in · Send it again · Forgot your password? · Create an account · Show / Hide (password) |
| H | {primary action} · Remind me in 2 days · **Why this one?** (new) · **Add a request** (changed) · switch "Only what needs me" |
| Primary actions | Ask → **Write the request email** (changed) · Follow up / backup → Write a follow-up · Agreed → Write a reminder · Declined → Ask someone else · Other → **Open request** (changed) |
| S4 | Write a thank-you · Write an email anyway · Show this suggestion again · Not now: Tomorrow / In 3 days / Next week / Hide this suggestion · stepper steps (status labels) · They can't write it / Marked as "can't write" · Open the application portal · **Edit request** (changed) · **Delete request** (changed) |
| S5 | **Save and finish** (changed, was "Save letter"; D5 B5 #4) · **Save, then add another** (changed, was "Save and add another") · Save changes · Cancel · Today (fills the date) · select options "+ Someone new", "+ A new program" |
| S6 | Copy email · Open in mail app · **I sent it, log it** (changed, was "Yes, I sent it") |
| S7–S11 | Add someone · Add your first recommender · Save recommender · Save changes · **Add a request for {first name}** (changed) · Edit details · Remove {first name} · Add a program · Add your first program · Save program · Delete program · "{n} more to ask" |
| S12 | Save name · Save reminders · Allow notifications · Match device / Light / Dark · Download my data · How suggestions work · Sign out · Delete my account |
| Dialogs | Remove: "Keep" (focused) / "Remove" · **Delete request: "Keep it" (focused) / "Delete request"** (new, rule 25) · Delete account: "Keep my account" (focused) / "Yes, delete everything", then "Cancel" / "Delete my account" or "Continue with Google" · Draft rewrite: "Keep my edits" (focused) / "Rewrite it" |
| States | Try again · Sign out · Back to My requests |
| Toast | Undo · Dismiss (accessible name of ×) |

### 6.3 Status, risk and reasons

| Item | Copy |
|---|---|
| Status (chip text, then icon) | Not asked yet · Asked, waiting · **Followed up, waiting** (changed from "Reminded", which was ambiguous; B11 #1) · Said yes · Submitted · Can't write |
| Risk (chip text, then icon; hidden prefix **"Risk:"**, changed from "Priority:") | **Urgent ▲ · High risk ◆ · Medium risk ◇ · Low risk ○** (changed from Urgent / Soon / Keep an eye / Relaxed to the D4 labels; D4 §A1 lists "Medium risk") |
| Deadline words | "is in {n}" (kept: brief wording, agent-log #19) · is tomorrow · is today · passed {n} days ago |
| Reasons (engine) | Keep the current sentences, with these edits: "Ask someone else" reason → "{who} can't write this one, and your deadline is in {n}." (drop the repeated "Time to ask someone else.") · wait reason → "You wrote {n} days ago, so give {who} a little space." (drop the repeated date, which already appears in the bold "Wait until …" label) · submitted → "Submitted on {date}. A short thank-you goes a long way, and they'll love hearing how it turns out." ([2.17]) |
| Source line under "Where it stands" | **"Updated by you on {date}. Letterly can't see portals, so check there to be sure it arrived."** (new; [1.4], [1.8]) |
| Portal tip on S5 when the status is Not asked yet | **"Add them in the application portal only after they say yes. Most portals email them as soon as you do."** (new; [1.6]) |
| Stamp | "Letter in" · {name} |

### 6.4 Toasts and errors

**Toasts (success, role status)**
- Saved. {name} is on your timeline.
- Saved {name}'s request. Next one?
- Changes saved.
- {name} is saved. Now, which program are they writing for?
- Saved.
- {program} saved.
- Okay, we'll bring it back on {date}.
- Hidden. It comes back if the status changes.
- The suggestion is back.
- Marked as "{status}".
- That's {name}'s letter in. One less thing to carry. Action: **Write a thank-you** (new)
- Request to {name} logged. We'll tell you when to check in.
- Follow-up to {name} logged. **Next check: {date}.** (changed, adds the date; A-10)
- Thank-you logged. Lovely touch.
- **Deleted the request from {name}.** (changed)
- Removed {name}.
- Done, it's back.
- Copied. Paste it into a new email.
- Saved. Your drafts will be signed with this name.
- Reminders are off. **My requests** will still show what needs you. (changed)
- Reminder settings saved.
- Notifications are on. We'll only ping you when it matters.
- Notifications stay off. You can turn them on later in your phone's settings.
- Your data is downloading.
- Back online. Everything is syncing.
- Deleting your account. This takes a few seconds…

**Auth errors (form panel, role alert)**
- That email and password don't match. Try again, or reset your password.
- That email address doesn't look quite right.
- You already have an account with this email. Sign in instead. (+ link "Go to sign in")
- Choose a longer password: at least 8 characters.
- Too many tries in a row. Wait a few minutes, or reset your password.
- You're offline. Connect to the internet and try again.
- This account has been switched off. **Write to your Letterly contact if that seems wrong.** Builders: replace this with a real support address or drop the sentence. A dead "Contact support" is not production copy.
- Your session ended. Please sign in again.
- For your security, confirm it's you first.
- This email already uses a password. Sign in with your password instead.
- Your browser blocked the Google window. Allow pop-ups for this site and try again.
- This sign-in method is switched off for now.
- Fallback: Something went wrong on our side. Please try again in a moment.

**Field errors**
- Recommender:
  - Add their name so you can find them later.
  - Add their email so drafts can open in your mail app.
  - That email looks incomplete. It should look like name@university.edu.
- Program:
  - Add the university.
  - Add the program, for example MSc Computer Science.
  - Add the deadline as YYYY-MM-DD.
  - That date doesn't exist. Use YYYY-MM-DD, for example 2027-01-15.
  - Use a whole number from 1 to 10.
- Request:
  - Choose who is writing this letter.
  - Choose which program it is for.
  - Choose where things stand.
  - Add the day you sent the request. Haven't sent it yet? Choose "Not asked yet".
  - That's in the future. Use the day you actually sent it.
  - This person is already writing for this program. Open that request to update it. (changed)
- Delete account: Enter your password.

**Notifications (Android)**
- Single: "Time to check in with {name}" / "{program}: {action}."
- Several: "{n} requests need you today" (changed) / "Start with {name} ({program})."

---

## 7. Prioritized change list for builders

P1 = blocks a binding rule or brief requirement; P2 = clear rule or finding; P3 = polish. All the copy is in section 6.

| # | Pri | File(s) | Exact change | Reason |
|---|---|---|---|---|
| C-01 | P1 | `src/main.js` (TABS, `updateBadge`), `src/ui/views/today.js` (h1, `title`, summary), `letter.js`, `draft.js`, `states.js`, `account.js` (`permNote`), `services/reminders.js` | Rename the hub "Today" to **"My requests"**: tab label, h1 `#page-title`, document title, badge aria-label "{n} requests need you". Move the greeting into the lede. Every back link reads "Back to My requests". Replace user-facing "Today" in the copy | Rule 8, 9, 11; D4 §A1 card sort; decision 3.3 |
| C-02 | P1 | `src/ui/components.js` `statusChip`, `riskChip`; `app.css .chip` | Put the text first and the icon second: `<span class="chip">` → sr prefix, label, then `icon()`. Icon 14 px; padding `3px 8px 3px 10px` → on-scale `var(--s1) var(--s2) var(--s1) var(--s3)`. Change the risk sr prefix to **"Risk: "** | Rule 21 (D5 B5 #1), rule 32 |
| C-03 | P1 | `src/ui/views/letter.js` (form buttons) | "Save letter" → **"Save and finish"**; "Save and add another" → **"Save, then add another"**. Keep the styles | Rule 16; D5 A-03 sev 3, B5 #4 |
| C-04 | P1 | `src/ui/views/today.js` (`next-up`), `app.css .next-label` | "Start here" → h2 **"Most at risk"** in the display font, `--fs-lg`, colour `--ink`, followed by the risk chip. Add the link **"Why this one?"** → `#/letter/{id}?why` (or open `#why`). Add "Followed up {date}" when present | Rule 19, 28; D5 B5 #2, #5; A-06, A-10 |
| C-05 | P1 | `src/lib/engine.js` `STATUS`, `LEVELS`; `account.js` howView | Status "Reminded" → **"Followed up, waiting"**. Levels → **Urgent / High risk / Medium risk / Low risk** | D4 §A1 labels; D5 B5 #1 (R2 misreads) |
| C-06 | P1 | `today.js` header | Add the overall-progress line "{a} of {b} letters in · next deadline {date}" + a `--done` meter above the most-at-risk card | Rule 19 ("overall progress first"); D4 §A2 |
| C-07 | P1 | `src/main.js` `route()` | When signed out on an app route, store the hash (sessionStorage, in try/catch) and restore it after `watchAuth` signs in. Without this, notification taps while signed out lose their target | Brief A2 / scenario 2; protected-route flow 3.2 |
| C-08 | P2 | `main.js` `delete-letter` | Ask first with `confirmDialog({ title: 'Delete this request?', message: 'Its history and follow-ups go too. You can undo straight after.', confirm: 'Delete request', cancel: 'Keep it', danger: true })`, then keep the undo toast | Rule 25; D4 §B3 "Remove a request". Person and program already ask |
| C-09 | P2 | `today.js` `runway()`, `app.css` @560px | At ≤ 560 px, labels are hidden, so marks carry shape + colour only. Render a `<ul class="runway-legend">` under the track: icon + "{d Mon} · {uni}" per mark. Remove `display:none` reliance | Rule 20 (never colour alone); brief "polished on phone" |
| C-10 | P2 | `app.css` `.toast-btn` (40 px), `.segmented button` (42 px) | `min-height`/`min-width: var(--touch)` | Rule 14, C2 (48 dp) |
| C-11 | P2 | `letter.js` letterView "Where it stands" | Add the source line "Updated by you on {last history date}. Letterly can't see portals, so check there to be sure it arrived." | Rule 27 (disclose what the system does not know; there is no simulated portal, so none is shown); [1.4], [1.8] |
| C-12 | P2 | `app.css` `input::placeholder` | Remove `opacity: .75` (4.14:1 → 7.92:1) | Rule 29 |
| C-13 | P2 | `app.css` `.runway-lbl` (11 px), `.step-lbl` @480 (11 px), `.tabs a` @719 (12 px) | Use `var(--fs-xs)` (13 px). The tab label may wrap to two lines; keep `min-height: 56px` | Type scale minimum; readability (R5) |
| C-14 | P2 | `src/lib/engine.js` `deadlineWords`, reasons | ~~"is in {n}" → "is in {n} days"~~ (rejected: "is in {n}" kept as the brief wording, agent-log #19). De-duplicate the declined and wait reasons (6.3). Add the outcome hint to the submitted reason | Production-ready copy; [2.17] |
| C-15 | P2 | `letter.js` form | When status = Not asked yet, show the portal tip under the Status select (6.3). Rename the program field "Portal link" → **"Application portal link"** in `people.js` programFormView, and Details "Portal" → "Application portal" | [1.6]; rule 11 (R11) |
| C-16 | P2 | `draft.js` | Add the follow-up definition line under the lede. Rename the h1 "Write to {name}". Button "I sent it, log it". When `followUps.length >= 2`, show a note: "This would be follow-up {n+1}. Most advisers suggest no more than two, so an office-hours visit or a backup recommender may work better." | Rule 11 (R10); [2.5], [2.6] |
| C-17 | P2 | `letter.js`, `people.js` (placeholders "Sana Khan", "University of Toronto/Edinburgh", "MSc …", "Thesis supervisor") | Remove the name and university placeholders. Move examples into hints ("For example MSc Computer Science"). Keep the `name@university.edu` format example only as a hint. "Sana Khan" also matches a seeded recommender, which confuses tests | Brief: no placeholder names; placeholders vanish on typing (recognition over recall, rule 13) |
| C-18 | P3 | `app.css` | Single radius: `.badge`, `.switch-ui`, `.meter`, `.meter span`, `.wordmark-dot` → `var(--r)` (circles excepted, per 2.4). Replace off-scale literals: `gap: 6px` → `var(--s2)`; `.tl-group/.tl-done/.add-letter` `76px` → `calc(48px + 32px - var(--s1))` expressed via tokens or a `--tl-gutter` token; `stampIn`/`.out` → `var(--t-slow)` | Brief: tokens defined once, single radius |
| C-19 | P3 | `index.html` | Add `<meta name="theme-color" content="#0f1719" media="(prefers-color-scheme: dark)">` next to the light one | Dark-mode polish |
| C-20 | P3 | `main.js` set-status → submitted | Make the undo toast's action **"Write a thank-you"** (routes to the draft with kind thanks). Undo remains available on the request page through the stepper. If both are needed, keep Undo and put the thank-you button in S4's All done card, which already exists | [2.17]; satisfying letter-in moment |
| C-21 | P3 | `auth.js`, `services/auth.js` | "Sign up with Google" → "Continue with Google". "Create account" → "Create my account". Sub copy "nudge" → "follow up with". `auth/user-disabled` copy: replace "Contact support" with a real address or drop it | Consistency; production-ready copy |
| C-22 | P3 | `today.js` | Rename the "Submitted" disclosure to "Letters in ({n})". Add the all-submitted calm line (5) | Warm copy; empty state completeness |
| C-23 | P3 | `letter.js` stepper hint | "Tap the step you've reached" → "Select the step you've reached" (it works with a mouse and keyboard as well as touch) | Device-neutral copy (R5) |

**Checked and already compliant (no change):**
- Focus moves to the h1 on every route, and the skip link is the first Tab stop (rule 31).
- Form errors use a focused summary with links, plus `aria-invalid` and `aria-describedby` (rule 32).
- Dates are plain `YYYY-MM-DD` text fields (rule 17, A-04).
- The focus ring is 3 px with an offset.
- There is a skeleton loading state on every app screen.
- Dark mode contrast passes everywhere (2.1).
- No "demo", "sample" or "prototype" text is visible to users. `demo-letterly` exists only in the emulator config.
- No generic footer.
- No simulated feature is presented as real.

**Deliberate deviation:** D4's hub had a "Check for updates" control backed by a Wizard-of-Oz portal feed. Letterly has no portal feed (C10, open risk R2), so it is left out rather than faked. C-11 tells the student this honestly (rule 27).

**For the logic owner (not UI, flagged only):**
- `MAX_FOLLOWUPS = 3` exceeds the research cap of two reminders ([2.6] "never more than two"; [2.5] one). Consider 2.
- Program-level "portal sends its own reminders" suppression ([1.1], [3.12]) is not modelled.
