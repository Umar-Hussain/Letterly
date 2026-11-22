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
