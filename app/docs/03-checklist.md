# Letterly — Stage 5: Best-practice Checklist, Limitations, Next Steps

`Guide §` = `applied-hci-application-build-guide.md`. `D#` = your deliverable. Items marked *(outside course)* are not in the course material.

## Course practice → where it is in the app

| ✓ | Practice (source) | Where in Letterly |
|---|-------------------|-------------------|
| ✓ | Designer-as-user fallacy: design from evidence (Guide §1.2) | Personas, needs and scenarios come from D2; rules show assumptions openly (`docs/01-design-brief.md`) |
| ✓ | Measurable requirements (Guide §2.9; D2 R1–R5) | Usability kit targets in `docs/02-usability-test-kit.md` |
| ✓ | Hub-and-spoke navigation (Guide §3.3; D4 A1) | My letters hub; spokes return with "Back" links; nav bar `index.html` |
| ✓ | Interaction style fits task (Guide §3.1) | Forms for entry (`views.js` requestForm), direct buttons for status |
| ✓ | Touch targets ≥ 48 px, visible affordances (Guide §3.2) | `.btn`, `.filter`, inputs `min-height: 48px`, text on every button; swipe-free (`styles.css`) |
| ✓ | Gestalt: proximity, common region, alignment (Guide §3.4) | Cards group recommender + program + status; labels sit above fields; fieldsets group related inputs |
| ✓ | Storyboarded core task (Guide §3.6; D3) | "Follow up today" → draft → copy → log → "Follow-up sent" on hub |
| ✓ | Seven interaction states (Guide §4.1) | Default, hover, focus-visible, active, disabled and empty are built (`styles.css`; empty states in `views.js`). There is no loading state because nothing runs over a network |
| ✓ | Immediate feedback (Guide §4.2; Heuristic 1) | Toast after every change, re-ranking at once, button `aria-pressed` |
| ✓ | Forgiving: error recovery, undo (Guide §4.3; Heuristic 9) | Undo toast on status, snooze, delete, import, clear; plain error text with the fix (`store.js` validators) |
| ✓ | Accessibility from the start (Guide §4.4; R5) | Skip link, landmarks, labels, `role="status"` toasts, `role="alert"` error summary that takes focus, focus moved to the page title on each screen, 4.5:1+ contrast, text on all chips, reduced-motion |
| ✓ | D5 A-02 status misread → text with icon | `UI.statusChip`: symbol + words, plain wording |
| ✓ | D5 A-01 no save confirmation → toast | `app.js` submit handlers |
| ✓ | D5 A-03 save buttons unclear → say what happens | "Save and finish" / "Save, then add another" |
| ✓ | D5 A-04 date picker traps focus → plain text field + format hint | All date fields are text `YYYY-MM-DD` with an example and "Use today" |
| ✓ | D5 A-05 disabled button unexplained → keep available, explain | Detail page: "Write an email anyway" + "Letterly suggests waiting until…" |
| ✓ | D5 A-06 hidden risk reason → inline | Reason shown on every card; full factors in "How was this worked out?" |
| ✓ | D5 A-10 follow-up invisible → show on hub | "Follow-up sent [date]" on cards and detail |
| ✓ | D5 A-07 failure not announced → alert + focus | Error summary `role="alert"` gets focus (`ui.js`) |
| ✓ | Disclose simulations (Guide §6.1) | Footer note; sample-data banner; test-date banner |
| ✓ | Traceability need → requirement → design (Guide §7.1) | Brief tables map each story to R#; code comments name D5 ids |
| ✓ | Standardised evaluation ready (Guide §5) | Test kit: tasks, SUS, think-aloud, error codes, severity |
| ✓ | Ethics in testing (Guide §1.4) | Consent text and data handling in the test kit |
| ✓ | Transparent triage replaces emotional strain (N3) | Score table per letter; *How priority is worked out* page |
| ✓ | Low social friction follow-ups (N1, R3) | Polite drafts, "easy to say no", never-nag cooldown, snooze/dismiss |
| ✓ | Software basics *(outside course)* | Local storage, JSON export/import validated, XSS-safe escaping, 30 logic tests |

## Known limitations

1. **Not tested with real users yet.** Everything above is built to the course's rules, but the target numbers (R1–R5) still need your sessions.
2. **Assumed numbers.** Lead times (14/7/7/4 days), score weights and the 3-day cooldown are our assumptions, not research results. They are shown on screen.
3. **No inbox or portal link.** Status is only what the student enters, so the advice is only as good as their updates.
4. **Notifications work only while the tab is open** and only if allowed. No email, no phone push.
5. **Data lives in one browser.** No sync between devices; clearing site data deletes it (export is the backup).
6. **Accessibility is checked by structure and contrast, not by a person using a screen reader.** Run the accessibility session in the kit.
7. **One student, one device.** No faculty side, no sharing (out of scope, per D0).
8. **English only; dates as `YYYY-MM-DD`.**

## Sensible next steps (for D6)
1. Run the usability kit with 5–8 students; fix by severity, retest T1–T4.
2. Keyboard-only and NVDA passes; fix anything that blocks R5.
3. Tune the rule numbers from what participants say ("too early / too late to nudge").
4. Optional: let students edit lead times; add a calendar (.ics) export of next check-in dates.
5. Record the 5-minute review video: context, requirement, core workflow, error and recovery, accessibility and limits (Guide §6.2).
6. **Disclose AI use** in your D6 AI-use note (the earlier deliverables had one): which parts of Letterly were generated with Claude, what you checked and what you changed.
