# Letterly — Design Brief


## 0. Files received and what each covers

| # | File | Used for |
|---|------|----------|



## 1. Personas and key scenarios (from the design research)

- **Persona A, systematic tracker** (P1, P2, P4): 2–3 overlapping requests, uses a spreadsheet, feels guilty about "being a nuisance". *This is the primary persona.*
- **Persona B, tracks in head** (P3): relies on memory, picks the nearest deadline.
- **Persona C, low friction, few requests** (P5, P6): follows up only when a professor is silent.

Key scenarios
1. **Set up** — Persona A enters 3 requests in under 5 minutes (R1).
2. **Morning check** — opens the app, sees which letter is most at risk and *why* in under 60 s (R4, R2).
3. **Follow up without awkwardness** — app says "follow up today", drafts a polite email; the student edits, copies, sends it elsewhere, logs it (R3, N1).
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


```
              ┌─ Add / edit letter request ─ Email draft
My letters ◄──┼─ Letter detail ─────────────┘
 (hub)        ├─ Recommenders (list, add/edit)
              ├─ Applications (list, add/edit)
              └─ Settings (reminders, data) ─ How priority works
```

| Screen | Design principles applied |
|--------|---------------------------|
| **My letters (hub)** | Hub-and-spoke ; status visible without asking (N1); risk shown as words + symbol, never colour alone (the design research B2, A-02); reason inline on the card (A-06) |
| **Letter detail** | Recognition over recall; suggestion explained (heuristic: visibility of system status); "wait" shown with a reason and the button still available (A-05); "Follow-up sent [date]" visible (A-10) |
| **Add/edit request** | Form fill-in suits repeated data entry ; labels above fields (Gestalt proximity, 3.4); buttons say what happens next: *Save and finish* / *Save, then add another* (A-03); confirmation toast with `role=status` (A-01); plain `YYYY-MM-DD` input, no popup that traps focus (A-04) |
| **Email draft** | User control and freedom: editable, nothing sent automatically; polite wording supports N1 and R3 |
| **Recommenders / Applications** | Consistency; error prevention (duplicate request check) |
| **Settings** | User control over reminders (helpful, not annoying); data portability |
| **How priority works** | Transparency builds trust (N3); explains every constant, marks assumptions |

All screens: seven component states (default, focus, hover, active, disabled, loading, empty —, 48 px touch targets , errors as `role=alert` with focus moved to the summary (A-07), undo instead of "are you sure" where possible .

## 5. Follow-up priority logic (rule-based, transparent)

Score 0–100 = **deadline pressure + silence + status + recommender responsiveness**.

*Slack* = days to deadline − days the letter usually still needs (assumed: not asked 14, asked/reminded 7, agreed 4 — **assumption**, same approach as the design research's risk rule and shown on screen as an assumption).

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

## 6. assumption (marked)

