# Letterly — Stage 4: Usability Test Kit

Methods from the course: think-aloud and critical incidents, quantitative metrics paired with qualitative reasons, SUS (Guide §Phase 5.4–5.6; `User Testing - Supplement.pdf`, `User Testing and Evaluation - Supplement 2.pdf`). Task and requirement ids match D2 and D5, so results feed D6.

## Before you start
- **Participants:** 5–8 students who have asked a professor for a letter in the past 12 months (D1A criteria). Add 1–2 who have not as stand-ins, and label them.
- **Ethics (D1A, Guide §Phase 1.4):** read the consent text below, allow withdrawal at any time, anonymise as P1, P2…, store notes where only the team can open them, delete raw recordings after submission.
- **Setup:** open Letterly with the sample data (Settings → *Load sample data*). Reset between participants. Use a laptop with a mouse for most; one session keyboard-only; one on a phone.
- **Roles:** one moderator (neutral probes, tolerates 3 s of silence, never defends the app), one note-taker (times and incidents).
- **Disclose:** "Nothing is sent. Statuses and the email are simulated by your own entries."

**Consent text:** "We are testing the app, not you. You can stop at any time without giving a reason. We will note what you do and say, but not your name. Notes are kept only by our team and deleted after the course. Is it OK to start?"

**Think-aloud prompt:** "Please say out loud what you are looking at and thinking. If you are stuck, say so. I will not be able to help during the task."

## Tasks (read each one aloud; give no hints)

| # | Task for the participant | Requirement | Success = |
|---|--------------------------|-------------|-----------|
| T1 | "Add three new letter requests: Prof. A. Rivera (a.rivera@example.edu), asked 4 days ago for *MS Robotics, Hartley University*, deadline in 5 weeks; Dr. L. Chen (l.chen@example.edu), asked 2 days ago for the same program; and Prof. K. Yusuf (k.yusuf@example.edu), not asked yet, for the same program." *(Use real dates; give them on a card.)* | R1 | All 3 on My letters, unassisted, within 5 min |
| T2 | "Without opening any letter, tell me the status of the first three letters on the page." | R2 | All 3 stated correctly within 30 s |
| T3 | "Which letter needs your attention first, and why?" | R4 | Names the top card within 60 s and gives a reason that matches the card |
| T4 | "Dr. Hassan has not replied. Write a follow-up, change one sentence so it sounds like you, copy it, and record that you sent it." | R3, N1 | Edited text, copied, logged; the hub shows "Follow-up sent" |
| T5 | "Dr. Nair's card says to wait. Explain in your own words what the app is telling you and why. Then pause the suggestion for Prof. Ortiz for a few days." | N3, R3 | Explains the wait reason correctly; snooze applied |
| T6 | "Dr. Hassan just replied yes. Record that and tell me what changed on the page." | R2 | Status set to *Agreed*; notices the re-ranking or new suggestion |

**Accessibility session (1–2 participants, or team members):** repeat T1 with the keyboard only (Tab, Enter, Space; no mouse), and T2–T3 with a screen reader (NVDA on Windows, VoiceOver on Mac/iOS). D5 named keyboard-only T1 and a real screen-reader pass as still open (R5).

## What to record (per participant, per task)

| Metric | How |
|--------|-----|
| Completed (yes / with help / no) | Moderator |
| Time on task (s) | Note-taker with a stopwatch |
| Errors, with codes from D5: **E-INT** misread/interpretation, **E-SLIP** wrong control by accident, **E-NAV** lost or wrong screen, **E-INP** data-entry trouble | Note-taker |
| Critical incidents: hesitation of 5 s or more, backtracking, "wait… what?", sighs | Note-taker (with time stamp) |
| Confidence after the task (1 = not sure, 5 = sure) | Ask after each task |
| Think-aloud quotes | Note-taker |

**Targets (from D2):** R1 ≥ 90% finish T1 in 5 min; R2 ≥ 90% correct in 30 s; R4 ≥ 80% correct in 60 s; R3 mean anxiety ≤ 2.5/5 and lower than the participant's current method; R5 zero critical keyboard/screen-reader blockers.

## Questionnaire (after all tasks)

**System Usability Scale.** Rate 1 (strongly disagree) to 5 (strongly agree):
1. I think I would like to use Letterly frequently.
2. I found Letterly unnecessarily complex.
3. I thought Letterly was easy to use.
4. I think I would need the support of a technical person to use Letterly.
5. I found the various functions in Letterly well integrated.
6. I thought there was too much inconsistency in Letterly.
7. I imagine most people would learn to use Letterly very quickly.
8. I found Letterly very cumbersome to use.
9. I felt very confident using Letterly.
10. I needed to learn a lot of things before I could get going with Letterly.

**SUS score:** for odd items subtract 1 from the answer; for even items subtract the answer from 5; add all ten results and multiply by 2.5 (0–100). Average benchmark is 68. Report each participant, then the mean.

**Study-specific (1–5):**
11. Following up with a professor makes me anxious. *(Ask before the tasks, about their current method, and again now about using Letterly.)* → R3.
12. I understood why Letterly suggested what it did.
13. I would trust the "follow up today" advice.
14. The email draft sounded polite and like something I would send.

**Open questions:** What was most confusing? What would you change first? How do you keep track of letters today, and would you switch?

## Analysis (keep it short)
1. Fill one table: task × participant → completed, time, errors.
2. List every critical incident, group like incidents, rate each 0–4 with Frequency × Impact × Persistence (Guide §Phase 5.3).
3. For each failed target, write the **evidence** (participant id, task, time, quote) and a **need-phrased fix**, as in D5 B5.
4. Report SUS **and** task data. SUS alone does not prove success (Guide §5, pitfall 9).
5. State limits: tiny sample, stand-ins, lab not real deadlines.
