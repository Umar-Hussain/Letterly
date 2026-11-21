# Letterly: Design Rules and Course Constraints

Compiled from `applied-hci-application-build-guide.md` (the "Guide", which summarises 19 CS3014 lecture files; the lecture files themselves were not available) and team ByteBite's deliverables D0, D0-Revised, D1A, D2, D3, D4, D5 and D5-CORRECTED.
Citations use the form `Guide > <lecture file>, slide/page` or `<deliverable> §<section>`. "Not found in provided files" means exactly that.

---

## A. Design rules

### A1. Research and framing

1. **Trace every feature back to evidence.** The chain is Field evidence → Theme → Insight → Need → Requirement → Design element. *Why:* it stops feature creep and keeps the user-grounded reason for each feature. *Source:* Guide > `CS3014_Week6_Lecture2.pptx`, Slide 54.
2. **Treat the team's own preferences as N=1, never as evidence.** *Why:* the Designer-as-User Fallacy produces products that only suit the people who built them. *Source:* Guide > `CS3014_Week4_Lecture1.pptx`, Slide 10.
3. **State needs independently of any solution.** A need must not name a feature such as a badge, a dashboard or a notification. *Why:* a need phrased as a feature skips problem definition and narrows the design space. *Source:* Guide > `CS3014-Lecture-Define-POV.pptx`, Slide 9; `CS3014_Week6_Lecture1.pptx`, Slides 26, 35, 94. D2 §2.2 dropped "Automated" from N1 for this reason.
4. **Every requirement needs a measurable criterion that names the participant group, the scale and the threshold.** *Why:* a vague requirement cannot be verified in testing. *Source:* Guide > `CS3014-Lecture-Define-POV.pptx`, Slides 17, 21, 22. For the measures this app uses, see R1–R5 in B4.
5. **Personas and journeys must contain only attributes that are tagged with evidence IDs.** *Why:* invented details reintroduce the designer's assumptions. *Source:* Guide > `CS3014_Week6_Lecture2.pptx`, Slides 8, 13, 19, 43.
6. **Match the depth of research to the risk of the decision (Agile UX).** *Why:* it avoids heavy research on small tweaks while still backing big decisions. *Source:* Guide > `CS3014_Week4_Lecture1.pptx`, Slide 42.
7. **Choose concepts by requirements rather than taste, using Rose-Thorn-Bud critique and a 5-part rationale.** *Why:* the decision can be defended. *Source:* Guide > `CS3014-Lecture-Ideate.pptx`, Slides 31, 34, 35. D3 §4 does this: B1 lost to the selected concept because it left R2 unanswered.

### A2. Information architecture and navigation

8. **Use a navigation pattern that fits the task: hub-and-spoke, with My requests as the hub.** *Why:* Plan 0 in D2 repeats monitoring, deciding and following up in no fixed order, so the student keeps returning to one overview. *Source:* Guide > `CS3014-Lecture-Prototype.pptx`, Slides 2, 9; D4 §A1 "Navigation pattern".
9. **Group content by how users think about it, not by screen.** *Why:* in D4's card sort the screen-based draft scored only 24–42% agreement in three of its four areas. *Source:* D4 §A1 "Fit of our draft".
10. **Make the one short sequence, Follow up, reachable only from a specific request.** *Why:* following up only makes sense for a particular letter. *Source:* D4 §A1.
11. **Use plain labels and define jargon.** Give "follow-up" a one-line meaning, name the field "Application portal link", and write "Back to My requests" rather than a bare "Back". *Why:* R10 did not know what a follow-up was and R11 found the link card confusing. *Source:* D4 §A1, §A4, S11.

### A3. Interaction and input

12. **Pick the interaction style to fit the user's expertise and how often the task is done.** Form fill-in suits structured entry. *Why:* no single style is best for every task. *Source:* Guide > `CS3014_Week3_Lecture1.pptx`, Slides 14, 37.
13. **Prefer recognition over recall, and use progressive disclosure.** *Why:* it reduces memory load. *Source:* Guide inventory > `CS3014_Week3_Lecture1.pptx` (slide numbers not given).
14. **Touch targets must be at least 48×48 dp.** *Why:* touch has no hover state and no physical edges. *Source:* Guide > `CS3014_Week3_Lecture2.pptx`, Slides 2, 54. The D4 value differs; see C2.
15. **Never rely only on a hidden gesture for a primary task.** If you add a swipe, also show a visible button. *Why:* gestures are hard for new users to discover. *Source:* Guide > `CS3014_Week3_Lecture2.pptx`, Slides 2, 54.
16. **Button labels must say what happens next.** Examples are "Save and finish" and "Save, then add another". *Why:* issue A-03, where students picked the wrong save button. *Source:* D5 §A3 #2, §B5 #4.
17. **Date entry must have a keyboard route that cannot trap focus,** such as a plain text field with a hint like YYYY-MM-DD. *Why:* issue A-04, a possible keyboard trap rated severity 4. *Source:* D5 §B5 #3.

### A4. Visual design and layout

18. **Use Gestalt principles to structure the screen: common region, proximity, similarity and alignment.** *Why:* layout tells the user which things belong together. *Source:* Guide > `CS3014-Lecture-Prototype.pptx`, Slides 16, 18. In D4 §A2, each request is one bordered box, each label sits close above its field, and status and risk always use pill shapes.
19. **Order the hub by visual hierarchy:** overall progress first, then "what needs me first", then everything else. Give the most-at-risk card the heaviest border. *Why:* it answers the student's questions in order and supports R4. *Source:* D4 §A2.
20. **Colour must never carry meaning on its own.** Chips always include words, and status chips also include a symbol. *Why:* R5 and colour-blind users. *Source:* D4 §B2.
21. **Text is the main element of a status and the icon is secondary.** *Why:* 3 of 5 participants misread a status (B5 #1). *Source:* D5 §B5 #1.

### A5. Feedback, errors and states

22. **Every action gives immediate, visible feedback.** *Why:* without it users repeat actions or abandon the task. *Source:* Guide > `CS3014_Week3_Lecture1.pptx`, Slide 14; `Heuristic Evaluation.pptx`, Slide 10. For the per-action list, see D4 §B3.
23. **Cover every component state.** The Guide lists 7 (Default, Focus, Hover, Activation, Disabled, Loading, Empty). D4 adds Error and Success, making 8. *Why:* a missing state causes glitches and dead ends. *Source:* Guide > `CS3014-Lecture-Prototype.pptx`, Slide 35; D4 §B3.
24. **Every error has a constructive message and a recovery path.** Name the problem, say what to do, keep what the user typed, and offer a retry or a manual alternative. *Why:* it lowers the cost of mistakes. *Source:* Guide > `CS3014-Lecture-Prototype.pptx`, Slides 10, 36; `Heuristic Evaluation.pptx`, Slide 19. For the exact message texts, see D4 §B3.
25. **Ask before a destructive action, with focus on the safe choice.** *Why:* error prevention. *Source:* D4 §B3 "Remove a request".
26. **An unavailable action stays focusable and explains why** ("Not right now…"). Do not hide it. *Why:* this addresses K6/S9. *Source:* D4 §A3, §B3.
27. **Disclose everything that is simulated.** Show a banner on every screen and label the source, for example "From the portal (simulated)". *Why:* it avoids misleading people about how far the backend has got. *Source:* Guide > `CS3014-Lecture-Prototype.pptx`, Slide 24; D4 §B4.
28. **Make the risk rule explainable and show it on screen.** *Why:* users will not trust an unexplained ranking (open risk R4 in D3). *Source:* D3 §4; D4 Starting point.

### A6. Accessibility

29. **Target WCAG 2.1 AA with 0 critical failures and text contrast of at least 4.5:1.** Non-text elements need at least 3:1. *Source:* D2 §3.2 R5; D4 §B2.
30. **Build accessibility in from the start: contrast, full keyboard operation, and live-region announcements.** *Why:* it is hard to retrofit. *Source:* Guide > `CS3014-Lecture-Prototype.pptx`, Slide 32.
31. **Manage focus on every route change and message.**
    - On a route change, move focus to the h1.
    - On an error or success, move focus to the message panel.
    - On an in-place update, keep focus where it is.
    - Give the focus ring 3px with an offset.
    - Make the skip link the first Tab stop.

    *Why:* this addresses K1, K7, S8 and S10. *Source:* D4 §A3, §B5.
32. **Use semantics throughout:**
    - a unique page title per route
    - a single h1
    - header, nav, main and footer landmarks
    - requests as list items with headings
    - hidden "Status:" and "Risk:" prefixes
    - `aria-current="step"` on the stage list
    - real labels on every field
    - `aria-invalid` and `aria-describedby` on errors
    - error-summary links that move focus to their field

    *Source:* D4 §A3, §B5.
33. **Allow reflow at 320 CSS px with no sideways scrolling, and survive the 1.4.12 text-spacing override.** *Source:* D4 §B4; D5 §A1.3.
34. **Test with a real screen reader (NVDA) as well as automated tools.** *Why:* "zero automated violations does not mean WCAG conformance". *Source:* D4 §A3, deferred item D1.

### A7. Evaluation

35. **Run a heuristic evaluation before user testing,** against Nielsen's 10 heuristics. D5 also used Shneiderman's 8 Golden Rules. *Source:* Guide > `Heuristic Evaluation.pptx`, Slides 3, 4, 8; D5 §A1.
36. **Use 3–5 independent evaluators.** They find about 75% of problems, while one evaluator finds about 35%. *Source:* Guide > `Heuristic Evaluation.pptx`, Slide 5.
37. **Rate severity from 0 to 4 using Frequency × Impact × Persistence.** *Source:* Guide > `Heuristic Evaluation.pptx`, Slide 6. D5 §A1 applies it as a sum: F (0–2) + I (0–2) + P (0–1). A total up to 1.5 is 1, up to 2.5 is 2, up to 4 is 3, and above 4 is 4. An issue that blocks a core task is 4.
38. **Check each finding against the build before rating it.** *Why:* six of the ten D5 issues described things the build already did. *Source:* D5 §A4.
39. **Run think-aloud user tests and pair the numbers with qualitative evidence.** Track critical incidents. *Source:* Guide > `User Testing - Supplement.pdf`, Pages 1, 2.
40. **Use goal-based, non-leading tasks** that never name a button, screen or label. *Source:* D5 §B1.3. This also matches the Guide's rule on moderator neutrality (`CS3014_Week5_Lecture1_B.pptx`, Slides 7, 10).
41. **Measure perceived usability with SUS.** The average is 68, and the Guide's example target is above 80. *Source:* Guide > `User Testing and Evaluation - Supplement 2.pdf`, Pages 1–2. D5 used SEQ instead; see C5.
42. **Do not treat perceived usability as proof.** Monitor actual usability as well. *Source:* Guide > `User Testing and Evaluation - Supplement 2.pdf`, Page 2.

### A8. Ethics and data

43. **Get informed, voluntary consent, with the right to withdraw at any time without penalty, and anonymise participants (P1, P2, …).** *Source:* Guide > `CS3014_Week4_Lecture2.pptx`, Slides 48–49; D1A §3.1.
44. **Data plan:**
    - Store data in an access-restricted team Drive.
    - Transcribe audio within 48 hours, then delete it.
    - Delete all raw data at the end of the semester.

    *Source:* D1A §3.2; D5 §B1.7.
45. **Keep real faculty out of the data.** D1A does not ask for the professor's name, and the test cards use fictional names (Prof. A/B/C). *Source:* D1A §3.1; D5 §B1.3.
46. **Never upload identifiable participant data to any AI tool.** *Source:* D1A "Hard Constraints"; D5 §B1.7.
47. **Never send real email to real faculty during tests;** simulate sending instead. *Source:* D4 §B4.

---

## B. Decisions already made in the deliverables

### B1. Problem and research (D0-Revised, D1A)

- **Problem space.** Tracking recommendation-letter and reference requests between students and faculty, after the original D0 (campus canteen ordering) and a Lost and Found idea were both pivoted away from.
- **Primary stakeholders.** Students requesting letters, and the faculty who write them.
- **Research question (D1A §1).** What triggers uncertainty after a professor says "yes", and how do students decide whether, when and how to follow up?
- **Participants (D1A §2).** Purposive sampling with convenience recruitment. Students who received a "yes" within the past 12 months. Faculty were excluded.

### B2. Needs, insights and themes (D2 §1.1–1.2)

- **N1.** "Automated status transparency to remove interpersonal follow-up friction." It comes from I1, that follow-ups are experienced as risky social interactions (Theme 3). It has the most evidence: P1-Q4, P2-Q4, P2-Q5, P4-Q4 and P6-Q4.
- **N2.** "Standardized submission formats and centralized tracking across academic institutions." It comes from I2, that tracking systems are built out of necessity to cope with black-box portals (Themes 4 and 1).
- **N3.** "Objectified triaging indicators to replace emotional strain during deadline crunches." It comes from I3, that a recommender's non-response causes anxiety because of the power asymmetry (Theme 2).
- **Boundary case.** Theme 5 (P5, P6) covers low friction when professors cooperate.

**POV (D2 §2.2):** "Students juggling several overlapping recommendation requests need status transparency that removes interpersonal follow-up friction, because they experience follow-ups not as administrative tasks, but as risky social interactions."

**HMWs:**
- **HMW1:** Help students know where each request stands without asking the recommender.
- **HMW2:** Help students with overlapping requests tell which one needs attention first.

### B3. Personas (D2 §1.3, a persona spectrum)

| Persona | Based on | Key traits |
|---|---|---|
| A – Systematic tracker | P1, P2, P4 | 2–3 overlapping requests in a 2-week to 2-month window. Tracks in a notes table, a colour-coded Google Sheet with reminders, or a spreadsheet. Prioritises by deadline, recommender busyness or responsiveness, and personal stakes. Feels "anxious, cautious, guilty, 'a constant nuisance'". Wants real-time visibility of the recommender's progress. |
| B – Tracks in head | P3 | Asks in person and waits outside offices. Tracks "entirely in their head". Prioritises by the fastest-approaching deadline. "Much more hectic to work out which to prioritize". Wants an interactive system that professors update. |
| C – Low-friction, few requests | P5, P6 | Two letters, requested days before the deadline. Tracks in a Word document or a notes reminder. Prioritises by recommender standing or non-response. No wish expressed, or unsure. |

D2 notes the limitation: B rests on one participant and C on two. D3 and D5 design for Persona A.

### B4. User stories and requirements (D2 §3; criteria quoted exactly)

- **US1 (Persona A).** See the status of every request in one place.
- **US2 (Persona A).** Know whether a recommender has acted before following up.
- **US3 (Persona B).** See which request is most at risk.

| ID | Requirement | Success criterion |
|---|---|---|
| R1 | A first-time student can record several overlapping requests and view all of them together. | "≥90% of first-time test users enter 3 requests (recommender, program, deadline) and see all 3 on one view within 5 minutes, unassisted." |
| R2 | A student can tell the current status of each request without contacting a recommender. | "In a test with 3 requests at different stages, ≥90% of participants state each request's status correctly within 30 seconds, without contacting anyone." |
| R3 | A student feels less anxious about following up than with their current method. | "Mean self-rated follow-up anxiety (1 = not at all, 5 = very) is ≤2.5 after the task, and lower than the same participants' rating of their current method." |
| R4 | A student can identify which request is most at risk of missing its deadline. | "≥80% of participants pick the pre-defined highest-risk request out of 3 within 60 seconds." |
| R5 | Core tasks can be done using only the keyboard and a screen reader, with readable contrast. | "0 critical failures against WCAG 2.1 AA in a manual + automated audit of the core flow; text contrast ≥4.5:1." |

R5 is a baseline requirement and does not come from participant evidence (D2 §3.2).

### B5. HTA (D2 §2.1)

- **Goal 0.** Get every required letter submitted on time across several overlapping applications.
- **Plan 0.** "Do 1, then 2. Repeat 3, 4 and 5 until all letters are confirmed; do 6 at the end."

| Sub-goal | Sub-tasks | Plan |
|---|---|---|
| 1 Request letters | 1.1 Choose a recommender per program; 1.2 Ask in person or by email; 1.3 Share CV, projects, deadlines and portal links | Do 1.1 → 1.3 for each recommender |
| 2 Set up tracking | 2.1 Choose a method; 2.2 Record recommender, program, deadline and status | Do 2.1, then 2.2; update 2.2 whenever the status changes |
| 3 Monitor status | 3.1 Check portals or inbox; 3.2 Note what changed | Repeat at intervals or at milestone dates |
| 4 Decide whom to chase | 4.1 Compare deadlines; 4.2 Judge responsiveness and workload; 4.3 Weigh personal stakes | Do 4.1 and 4.2; if unclear, add 4.3 |
| 5 Follow up | 5.1 Draft a message or visit office hours; 5.2 Send or ask; 5.3 Record the response | If 3 shows no progress, do 5.1 → 5.3 |
| 6 Confirm completion | 6.1 Check each portal; 6.2 Resolve any problem found | Do 6.2 only if a letter is missing |

### B6. Journey stages (D2 §1.4) and the need behind each

1. **Plan and line up recommenders.** One shared place for all requests and deadlines (N2).
2. **Make requests.** A consistent request format (N2).
3. **Set up tracking.** Centralised tracking, so memory is not the system (N2).
4. **Wait and monitor.** Status visible without asking or refreshing (N1).
5. **Decide whom to chase first.** Objective indicators of risk (N3).
6. **Follow up.** Follow up only with a concrete reason (N1, N3).
7. **Confirm submission.** Clear, consistent confirmation (N1, N2).

### B7. Concept (D3)

- **Selected concept.** One view of every request with its status, plus a most-at-risk flag, plus a concrete reason before any follow-up. It combines A1 (status board), A4 and B1 (risk), and B3 and A5 (reason to follow up).
- **Runner-up.** B1, the deadline calendar, which was rejected because it leaves R2 unanswered.
- **Out of scope in D4.** C2 (locker), B1 (calendar), A5 (faculty view), accounts and notifications (D4 §B4).

### B8. IA from the D4 card sort (D4 §A1)

- **Method.** Open sort on UXtweak with 20 cards and 6 completed sorts (3 users, 3 stand-ins), on 3–4 Nov 2026.
- **Structure:**
  - **My requests (hub).** Overall progress, last checked and "check for updates"; the most-at-risk request with why and how risk is worked out; all other requests with status, risk and deadline.
  - **Add a request.** Recommender, what the letter is for, and deadline, plus an optional group with the recommender's email and the Application portal link.
  - **Request detail.** Where it stands (stage, source, update status myself); risk and why; should I follow up (meaning, reason, past follow-ups); request details (deadline, invite sent, email, portal, edit, remove).
  - **Follow up.** Reason for writing, recipient, editable message, send, copy, "I sent it myself", and past follow-ups.
- **Navigation.** Hub-and-spoke.
- **Kept on purpose:**
  - Add stays separate from Edit and Remove, but uses the same form.
  - "Should I follow up?" sits between Risk and writing the message.
  - Status stays visible on both the hub and the detail screen.
- **Labels.** "My requests", "Where it stands", "Most at risk", "Check for updates", "Write a follow-up", "Application portal link", "Back to My requests", "Medium risk" (not "Medium"), and the status "Opened, not acted".
- **Risk rule (D4).** Days left minus the days a letter usually still needs, with day values of 7, 5 and 2 that are an assumption. Which value goes with which status: not found in provided files.
- **Reason rule (D4 §B1).** Based on status, days left, days since the invite and days since the last follow-up. It can return "not right now".

### B9. D4 design system (D4 §B2)

- **Type:**
  - L1: 28px bold (page title)
  - L2: 18px bold (section heading)
  - L3: 16px regular (body and labels)
- **Spacing.** 4, 8, 16, 24 and 32px. Buttons and form fields are at least 44px tall. Focus ring is 3px solid with an offset.
- **Components.** Button (primary, secondary, danger), card, status chip, risk chip, message panel (error, success, info, warning), empty state, form field and stage list.
- **Contrast ratios:**

  | Pair | Ratio |
  |---|---|
  | Ink on white | 15.65 |
  | Ink on page background | 14.48 |
  | Ink on warning background | 14.36 |
  | Muted on white | 7.56 |
  | Muted on page background | 6.99 |
  | White on primary | 7.76 |
  | White on primary hover | 10.61 |
  | Primary on white | 7.76 |
  | Primary on page background | 7.18 |
  | Primary on primary soft | 6.66 |
  | Error on white | 6.54 |
  | Error on error background | 5.72 |
  | Success on white | 6.28 |
  | Success on success background | 5.55 |
  | Warning on white | 6.33 |
  | Warning on warning background | 5.81 |
  | Disabled text on disabled fill | 6.09 |
  | Input border on white | 3.73 |
  | Focus ring on page background | 12.64 |

- **Hex colour values.** Not found in provided files; only the ratios are documented.
- **Status icons.** ○ ◔ ◑ ✓ (from D5).
- **Feedback example.** "Checking portals..." with a spinner, then "Prof. Y is now Submitted" or "Nothing has changed". The send action uses a 0.9 s simulated delay.

### B10. D5 issue register (corrected version; D5-CORRECTED and D5.docx agree)

| ID | Issue | Severity | Found by |
|---|---|---|---|
| A-04 | Date picker: Tab enters the popup and Esc does not close it (WCAG 2.1.2 and 2.1.1). F/I/P 1/2/1 = 4, raised to 4 because it can block a core task. Re-check needed, because the field is a native input. | **4** | 2 (E1, E2) |
| A-03 | The labels "Save and add another" and "Save request" do not show which one ends the flow (N4, G5) | **3** | 1 (E2) |
| A-10 | After a follow-up is sent, the hub risk flag does not change (N1, G3). This is by design, but the hub does not say so. | **3** | 1 (E3) |
| A-01 | No confirmation after saving. Not in the build. | 0 | 3 |
| A-02 | Status icons have no text label. Not in the build, though participants still misread statuses. | 0 | 3 |
| A-05 | Disabled "Write a follow-up" gives no reason. Not in the build. | 0 | 2 |
| A-06 | Risk explanation is hidden in a disclosure. Not in the build as written. | 0 | 3 |
| A-07 | Portal-check failure is not announced. Not in the build. | 0 | 3 |
| A-08 | Empty state has no call to action. Not in the build. | 0 | 2 |
| A-09 | Skip link appears only on focus. Logged by nobody. | 0 | 0 |

**D5 test results (B3):**

| Requirement | Result | Verdict |
|---|---|---|
| R1 | 4/5, median 258 s | Partially met |
| R2 | T2 4/5; T5 5/5 | Partially met |
| R3 | Mean anxiety 3.6 → 2.2, lower for 5 of 5 | Met |
| R4 | 4/5 | Met |
| R5 | — | "Not met if A-04 is confirmed" |

### B11. D5 B5 redesign recommendations (corrected)

1. **High, R2.** Students misread statuses even though labels exist. Check the recordings, then test clearer wording such as "Opened, not started yet" instead of "Opened, not acted", with the text as the primary element. Retest with T2.
2. **High, R4.** Students hesitate over which letter to deal with first. Make the "Most at risk" heading and its reason more prominent. Retest with T3.
3. **High, R5.** A-04. Re-run KB06 in Chrome and Edge. If the trap is confirmed, use a plain text date field with a YYYY-MM-DD hint. Retest with a keyboard-only T1.
4. **Medium, R1.** A-03. Rename the buttons to "Save and finish" and "Save, then add another", keeping their current styles. Retest with T1.
5. **Medium, R3.** A-10. Show "Follow-up sent [date]" on the hub card, and say beside the risk chip that risk changes only when the status changes.

The priority rule is in D5 §B5.

---

## C. Conflicts and gaps

### C1. Original D5 versus corrected D5

The originally submitted text survives only as tracked deletions in D5-CORRECTED. The file named `D5.docx` already contains the corrected wording, with no tracked changes. The submitted original differed as follows:

- **Register.** Only 3 rows were filled. A-01, A-02, A-03 and A-04 were all at severity 3. A-02 was described as "icons have no text label". The summary said "0 at severity 4, 3 at severity 3, 5 at severity 2, 2 at severity 1".
- **B5 list.** The original was:
  1. Add text labels.
  2. Add a save toast with `role=status`.
  3. Inline the risk factor.
  4. Use an accessible date input.
  5. Use `role=alert` for the check failure.

  The correction notes that #1, #2 and #5 asked for things the build already has.
- **R3.** The original gave "3.6 → 2.4; 4 of 5 lower". The corrected figures are 2.2 and 5 of 5.
- **R5.** The original said "Partially met (A-04, A-07)". The corrected copy says "Not met if A-04 is confirmed".
- **Evaluator records.** The original gave inspection times and "statement signed". The corrected copy says "Not recorded" and "not signed", and notes that the logs were not shown to be independent.
- **Use the corrected version.** A leftover remains in it: A3 rank 1 (A-04) still shows the recommended fix "Add a short text label next to each status icon", which belongs to a different issue.

### C2. Touch target size

The sources give four different figures:

| Source | Figure |
|---|---|
| Guide (`CS3014_Week3_Lecture2.pptx`) | ≥48×48 dp |
| D4 §B2 | Buttons and fields ≥44px tall |
| D4 §B5 | Some links raised to "44px and 32px" |
| D5 §A1.3 | Smallest target 32px tall, a pass against WCAG 2.5.8 (24px) |

The Letterly repo has an `android/` folder and a Capacitor config, so use **48 dp** as the floor for touch.

### C3. WCAG version

- R5 cites WCAG 2.1 AA.
- D4 treats target size (2.5.8) as WCAG 2.2, "beyond D2's R5".
- D5's scan covered 2.0, 2.1 and 2.2.

### C4. Contrast figure

R5 requires ≥4.5:1, but D4's B4 table describes the build as "at or above 5.5:1". The lowest measured text pair is 5.55:1, so these agree in practice.

### C5. SUS versus SEQ

The Guide prescribes SUS, with an example target above 80. D5 deliberately used SEQ per task, a 1–7 scale, instead (D5 §B1.5). No SUS data exists.

### C6. Evaluators

The Guide says 3–5 evaluators. D5's three were all team members who designed the build. D5 §A4 itself notes that evaluator agreement did not show an issue was real.

### C7. Component state count

The Guide lists 7 states and D4 implements 8. The Guide's "Hover" and "Activation" correspond to D4's "Focus/hover" and "Active".

### C8. Product name

The deliverables call the product "ByteBite", which is the team name used in the D5 tasks. "Letterly" does not appear in any provided file.

### C9. Thresholds at n = 5

A 90% threshold can only be met by 5 of 5 participants (D5 §B4).

### C10. Open items still unresolved

- No pass with a real screen reader by an assistive-technology user (D4 D1 and D4; D5 §B4).
- A-04 needs re-checking.
- No testing on mobile, touch or a phone screen reader (D5 §A4).
- The portal signal and sending are Wizard of Oz. Whether real portals provide a status feed is unconfirmed (D3 and D4, open risk R2).
- The 7/5/2-day risk values are unvalidated.
- D1A's pilot note was left as a placeholder: "[TO BE COMPLETED AFTER PILOTING…]".
- No studio critique was held on the wireframes (D4 §A4).

### C11. Not covered by the course (Guide section 6, "Gaps Not Covered in the Lectures")

The course does not cover:
- software architecture and state management
- databases and schemas
- backend and API standards
- automated unit, integration and CI testing
- security and authentication (OAuth, JWT, encryption, RBAC)
- performance and scaling
- version control, CI/CD and deployment
- production logging and monitoring

Also not found in the provided files:
- notification or reminder timing rules (the brief's "suggest when to follow up" has only D4's reason rule)
- a multi-device sync or account model (D4 kept data in local storage only)
- the faculty-side experience
- localisation
- dark mode
- motion and animation guidance
- specific dp, sp or px rules beyond those quoted above
- the D3 storyboard panel content (images only; the panel titles are Trigger, One view, At-risk indicator, Follow up with a reason, Status updates, Resolution)
