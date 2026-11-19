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
