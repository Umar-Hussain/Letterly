# Letterly — Stage 1 Design Brief

*App name (suggested): **Letterly** — "know when to follow up". Platform: responsive web app (plain HTML/CSS/JS, no server, works on a phone). Team: ByteBite (3 students).*

## 0. Files received and what each covers

| # | File | Used for |
|---|------|----------|
| 1 | `applied-hci-application-build-guide.md` (Downloads) | The rule set: 19 lecture files summarised phase by phase, anti-patterns, gaps. **Primary source.** |
| 2 | `SectionD-i230850-ByteBite.docx`, `…D0-Revised.docx` | D0: team charter, problem space (recommendation-letter tracking), stakeholders, assumptions |
| 3 | `…D1A.docx` | Research question, participant criteria, interview protocol |
| 4 | `…D2.docx` | Affinity map, Theme→Insight→Need (N1–N3), personas A/B/C, journey map, HTA, requirements **R1–R5** |
| 5 | `…D3 (1).pdf` | Ideation: alternatives, selection rationale, storyboard |
| 6 | `…D4.docx` | Card sort, hub-and-spoke IA, wireframes, functional prototype, design system, accessibility audit |
| 7 | `…D5.docx`, `…D5-CORRECTED.docx` | Heuristic evaluation, user tests, issue register A-01…A-10, redesign recommendations B5 |

**Not received:** the lecture decks and PDFs themselves (`CS3014-*.pptx`, supplements). Where I cite a "lecture", I am citing the build guide's summary of it, not the slide. I cite as `Guide §Phase N.x` and `D#`.

**Source conflict:** the original D5 says hub cards have no text labels (A-02); the corrected D5 says labels exist but are misread. I resolved it by making every status chip show **symbol + words** and by using plain wording (e.g. "Asked, no reply"). Reason: both versions agree the problem is status misreading (3 of 5 participants).

## 1. Personas and key scenarios (from D2 §1.3 — not invented)

- **Persona A, systematic tracker** (P1, P2, P4): 2–3 overlapping requests, uses a spreadsheet, feels guilty about "being a nuisance". *This is the primary persona.*
- **Persona B, tracks in head** (P3): relies on memory, picks the nearest deadline.
- **Persona C, low friction, few requests** (P5, P6): follows up only when a professor is silent.

Key scenarios
1. **Set up** — Persona A enters 3 requests in under 5 minutes (R1).
2. **Morning check** — opens the app, sees which letter is most at risk and *why* in under 60 s (R4, R2).
3. **Follow up without awkwardness** — app says "follow up today", drafts a polite email; the student edits, copies, sends it elsewhere, logs it (R3, N1).
4. **Waiting is also an answer** — app says "wait until Thursday" so the student does not nag (N3, Guide §Phase 4.3 "forgiving systems").
5. **Recommender declines** — app flags it and prompts to choose someone else.

## 2. MVP user stories and acceptance criteria

| ID | As a student I can… | Acceptance criteria (testable) | Req |
|----|---------------------|--------------------------------|-----|
| US1 | add a recommender | Name + valid email required; errors name the field and the fix | R1 |
| US2 | add an application (program, deadline, letters needed) | Deadline accepted only as a real date `YYYY-MM-DD`; keyboard only works | R1, R5 |
| US3 | log a letter request (who, which program, status, date asked) | New recommender/program can be added inline; a toast confirms the save | R1 |
| US4 | see all requests on one ranked page | List ordered by priority; each card shows status, deadline, days since contact | R1, R2 |
| US5 | see which request is most at risk and why | "Most at risk" card with a plain-language reason within the first screen | R4 |
| US6 | understand how ranking works | Every card has a reason; detail page lists each factor with points | N3 |
| US7 | get a follow-up draft | Editable, copyable, tone-selectable, no pressure wording | R3 |
| US8 | change status and see re-ranking | Status change re-ranks instantly; undo available | R2 |
| US9 | snooze or dismiss a suggestion | Snoozed/dismissed items drop below active ones; reversible | R3 |
| US10 | control reminders | Off / daily digest / urgent only / weekly; browser notification is opt-in | R3 |
| US11 | keep my data | Saved on this device; export/import JSON; sample data on first run | — |
| US12 | use it with keyboard and screen reader | Skip link, labels, live-region toasts, error summary, 4.5:1 text contrast | R5 |

## 3. Data model

```
Student   { name, email }                      (profile)
Recommender { id, name, title, salutation, email, relationship, courses, notes }
Application { id, university, program, degree, deadline, lettersNeeded, portalUrl, notes }
LetterRequest { id, recommenderId, applicationId, status, askedOn, repliedOn,
                agreedOn, submittedOn, followUps[{on,note}], snoozedUntil,
                dismissedStatus, notes, history[{on,status,note}], createdOn }
Settings  { reminderMode, browserNotify, lastNudgeDay, testDate }
status ∈ not_asked | asked | reminded | agreed | submitted | declined
```
Responsiveness is **derived**, never typed: average days from "asked" to reply for that recommender (a long silent wait counts as a slow sample).

## 4. Screens and flows (hub-and-spoke, D4 §A1; Guide §Phase 3.3)

```
              ┌─ Add / edit letter request ─ Email draft
My letters ◄──┼─ Letter detail ─────────────┘
 (hub)        ├─ Recommenders (list, add/edit)
              ├─ Applications (list, add/edit)
              └─ Settings (reminders, data) ─ How priority works
```

| Screen | Course principles applied |
|--------|---------------------------|
| **My letters (hub)** | Hub-and-spoke (Guide 3.3); status visible without asking (N1); risk shown as words + symbol, never colour alone (D4 B2, D5 A-02); reason inline on the card (D5 A-06) |
| **Letter detail** | Recognition over recall; suggestion explained (heuristic: visibility of system status); "wait" shown with a reason and the button still available (D5 A-05); "Follow-up sent [date]" visible (D5 A-10) |
| **Add/edit request** | Form fill-in suits repeated data entry (Guide 3.1); labels above fields (Gestalt proximity, 3.4); buttons say what happens next: *Save and finish* / *Save, then add another* (D5 A-03); confirmation toast with `role=status` (D5 A-01); plain `YYYY-MM-DD` input, no popup that traps focus (D5 A-04) |
| **Email draft** | User control and freedom: editable, nothing sent automatically; polite wording supports N1 and R3 |
| **Recommenders / Applications** | Consistency; error prevention (duplicate request check) |
| **Settings** | User control over reminders (helpful, not annoying); data portability |
| **How priority works** | Transparency builds trust (N3); explains every constant, marks assumptions |

All screens: seven component states (default, focus, hover, active, disabled, loading, empty — Guide 4.1), 48 px touch targets (Guide 3.2), errors as `role=alert` with focus moved to the summary (D5 A-07), undo instead of "are you sure" where possible (Guide 4.3).

## 5. Follow-up priority logic (rule-based, transparent)

Score 0–100 = **deadline pressure + silence + status + recommender responsiveness**.

*Slack* = days to deadline − days the letter usually still needs (assumed: not asked 14, asked/reminded 7, agreed 4 — **outside course material**, same approach as D4's risk rule and shown on screen as an assumption).

| Factor | Points |
|--------|--------|
| Deadline pressure (by slack) | overdue 50 · ≤0 → 50 · ≤3 → 38 · ≤7 → 26 · ≤14 → 15 · ≤30 → 6 · else 1 |
| Silence since last contact (asked/reminded) | ≥14 d → 30 · ≥10 → 24 · ≥7 → 18 · ≥4 → 10 · ≥2 → 4 |
| Not asked yet | +20 |
| Agreed, no news | ≥10 d → 12 · ≥5 → 6 |
| Responsiveness | slow +10 · unknown +4 · average +2 · fast 0 |
| Declined | 30 + deadline pressure |

Levels: ≥70 Urgent · ≥50 High · ≥30 Medium · else Low.

**Politeness rules** (not scored): never suggest a follow-up within 3 days of the last message; nudge after 4–6 days of silence depending on responsiveness; after 3 follow-ups suggest a backup recommender. Snoozed or dismissed suggestions drop below active ones; dismissal resets when status changes.

Example output: *"Dr. Maya Hassan has not replied in 9 days and the deadline is in 12 days: follow up today."*

## 6. Outside course material (marked)

Lead-time days; score weights; 3-day cooldown; browser Notification API; JSON export/import; email wording; localStorage. The course covers none of these (Guide §6 states software-engineering topics are not covered).
