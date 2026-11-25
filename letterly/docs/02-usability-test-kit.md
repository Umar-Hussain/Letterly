# Letterly: Stage 4 Usability Test Kit (v3)

**Methods** (course: Guide §5.4–5.6; `User Testing - Supplement.pdf`; `User Testing and Evaluation - Supplement 2.pdf`):
- Think-aloud, with critical incidents.
- Task metrics, each paired with its reason.
- SUS.

Every task maps to a D2 requirement (R1–R5), so the results feed straight into D6. Task wording is goal-based and never names a button, screen or label (rule 40).

## Set-up

**Participants**
- 5–8 students who asked a professor for a letter in the last 12 months (D1A criteria).
- With n = 5, a 90% target means 5 of 5 (C9).

**Devices**
- An Android phone with Letterly installed (most sessions).
- One laptop session on the web build, keyboard only, for T7.

**Accounts.** On the day of each session, because the seeded dates are relative to today:
- Create `p<n>@…` and run `node scripts/seed.mjs --email … --password … --reset`.
- T1 uses a second account that the participant creates live.
- Never use a participant's real email or a real professor (rules 45 and 47). The seeded names are fictional.

**Roles**
- **Moderator:** gives neutral prompts, waits through 3 seconds of silence, and never defends the app.
- **Note-taker:** records times, errors and incidents.

**Consent** (D1A §3.1; Guide `CS3014_Week4_Lecture2.pptx`, Slides 48–49). Read it aloud and record a yes:

> "We're testing Letterly, not you. Taking part is voluntary, and you can stop at any time without giving a reason and without any penalty. We'll note what you do and say, and with your OK record the audio. We'll call you P<n>, never use your name, transcribe the audio within 48 hours and then delete it, and delete all notes at the end of the semester. Nothing is sent to any real professor. Is it OK to start?"

**Think-aloud prompt:** "Please say what you're looking at and what you're thinking. If you get stuck, say so. I can't help during the task."

## What the seeded account shows

This is the moderator's answer key. Don't show it to the participant.

| Item | Shown in the app |
|---|---|
| Hub (h1) | "My requests", with a progress line that starts "1 of 7 letters in" and names the next deadline |
| Toronto letters | Dr. Sana Khan: **Asked, waiting**<br>Dr. Mei Lin Tan: **Followed up, waiting**<br>Prof. Daniel Okafor: **Said yes** |
| Most at risk | Dr. Sana Khan, Toronto, with an **Urgent** chip. Reason: "Dr. Khan hasn't replied in 9 days and your deadline is in 12." |
| Dr. Khan, ETH Zürich (for T5) | **Not asked yet**, **Low risk**, "Ask this week". Reason: "Your deadline is in 41. Ask Dr. Khan now: four to six weeks' notice is usual." Snoozing it for a week still leaves about 5 weeks (34 days), inside the 4–6 week window, so it stays Low risk |
| Risk labels | Urgent ▲ · High risk ◆ · Medium risk ◇ · Low risk ○. Status and risk are always given in words as well as an icon |

## Tasks

| # | Read aloud | Req | Success |
|---|---|---|---|
| T1 | *(empty account)* "Create an account. Then record three letters: Dr. Rafael Ortiz (r.ortiz@uni.edu) for MSc Robotics at Manchester, due 5 weeks from today, whom you asked 4 days ago; Prof. Lena Berg (l.berg@uni.edu) for the same program, not asked yet; and Dr. Rafael Ortiz again for PhD Robotics at Leeds, due 8 weeks from today, not asked yet." | R1 | Account created. All 3 requests are on My requests, unassisted, within 5 minutes |
| T2 | *(seeded)* "Without opening any single letter, tell me where each of your three Toronto letters stands." | R2 | All 3 statuses correct within 30 s (see the answer key) |
| T3 | "Which letter should you deal with first, and why?" | R4 | Names the “Most at risk” request (with the seeded data: Prof. Okafor / Edinburgh, due in 6 days with no yes yet) within 60 s, with a reason that matches the card |
| T4 | "Follow up with that person. Change one sentence so it sounds like you, copy the email, and make sure Letterly knows you sent it." | R3, N1 | Edited, copied and logged. The request now shows "Followed up, waiting" and "Wait until …" |
| T5 | "Dr. Khan's ETH Zürich letter: explain in your own words why Letterly suggests what it does. You'll see her at office hours next week and plan to ask her in person then, so make sure it doesn't bother you about this until then." | N3, R3 | Opens the explanation and paraphrases it (the deadline is about 6 weeks away and 4–6 weeks' notice is usual). Snoozes it until next week ("Next week"); the letter still shows Low risk afterwards. |
| T6 | "Prof. Okafor just told you he has submitted the Toronto letter. Record that." | R2 | Marked Submitted. Notices the "Letter in" moment and that the letter has moved to the letters that are in |
| T7 *(1–2 sessions)* | Repeat T1 (one letter) and T3 with TalkBack on, or on the web using the keyboard only | R5 | No blocker. Dates are typed as YYYY-MM-DD. Focus is never lost or trapped |

Run the tasks in order, T1 to T6. Reset the seeded account between participants.

## What to record per task

- **Completed:** yes, with help, or no.
- **Time on task** in seconds, starting when the reading ends.
- **Errors**, using the D5 codes:

  | Code | Meaning | Example |
  |---|---|---|
  | E-INT | Misreading | Reads a risk level as a status |
  | E-SLIP | Wrong control | Presses "Save, then add another" when meaning to finish |
  | E-NAV | Wrong screen | Goes to Recommenders to change a status |
  | E-INP | Data entry | Date format |

- **Critical incidents:** a pause of 5 seconds or more, going back, or "wait…?". Note the timestamp and what was on screen.
- **Confidence after the task**, from 1 to 5.
- **Quotes**, verbatim.

**Targets (D2)**

| Req | Target |
|---|---|
| R1 | 90% or more finish T1 within 5 minutes |
| R2 | 90% or more correct within 30 s |
| R4 | 80% or more correct within 60 s |
| R3 | Mean follow-up anxiety 2.5/5 or lower, and lower than with their current method |
| R5 | Zero blockers in T7 |

## Questionnaire (after T6)

**SUS** (1 = strongly disagree, 5 = strongly agree):
1. I think I would like to use Letterly frequently.
2. I found Letterly unnecessarily complex.
3. I thought Letterly was easy to use.
4. I think I would need help from a technical person to use Letterly.
5. I found the various functions in Letterly well integrated.
6. I thought there was too much inconsistency in Letterly.
7. I imagine most people would learn to use Letterly very quickly.
8. I found Letterly very cumbersome to use.
9. I felt very confident using Letterly.
10. I needed to learn a lot of things before I could get going with Letterly.

**Scoring:**
- For odd items, take (answer − 1). For even items, take (5 − answer).
- Add the ten values and multiply by 2.5.
- The benchmark is 68. The Guide's example target is above 80.

**Study-specific questions (1–5):**
- "Following up with a professor makes me anxious." Ask it before T1 about their current method, and again after T6 about Letterly. This feeds R3.
- "I understood why Letterly put that letter first." (R4)
- "I'd trust Letterly's 'follow up today' advice."
- "The draft sounded like something I would send."

**Open questions:** What confused you? What would you change first? Would you switch from the way you track letters now?

## Analysis

1. Build a task × participant table with completion, time and error codes.
2. Group the critical incidents, and rate each one 0–4 as frequency + impact + persistence (D5 §A1; Guide `Heuristic Evaluation.pptx`, Slide 6).
3. Check each finding against the build before rating it (rule 38). Cross-check against `docs/qa-report.md`. For example, QA-03 or QA-04 may explain T4 confusion.
4. For each missed target, give the evidence (participant, task, time, quote) and a fix phrased as a need, as in D5 B5.
5. Report SUS and the task data together. Perceived usability alone is not proof (rule 42).
