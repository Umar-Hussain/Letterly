# Letterly — Best-practice Checklist, Limitations, Next Steps


## Best practice → where it is in the app

| ✓ | Practice (source) | Where in Letterly |
|---|-------------------|-------------------|
| ✓ | A-02 status misread → text with icon | `UI.statusChip`: symbol + words, plain wording |
| ✓ | A-01 no save confirmation → toast | `app.js` submit handlers |
| ✓ | A-03 save buttons unclear → say what happens | "Save and finish" / "Save, then add another" |
| ✓ | A-04 date picker traps focus → plain text field + format hint | All date fields are text `YYYY-MM-DD` with an example and "Use today" |
| ✓ | A-05 disabled button unexplained → keep available, explain | Detail page: "Write an email anyway" + "Letterly suggests waiting until…" |
| ✓ | A-06 hidden risk reason → inline | Reason shown on every card; full factors in "How was this worked out?" |
| ✓ | A-10 follow-up invisible → show on hub | "Follow-up sent [date]" on cards and detail |
| ✓ | A-07 failure not announced → alert + focus | Error summary `role="alert"` gets focus (`ui.js`) |
| ✓ | Transparent triage replaces emotional strain (N3) | Score table per letter; *How priority is worked out* page |
| ✓ | Low social friction follow-ups (N1, R3) | Polite drafts, "easy to say no", never-nag cooldown, snooze/dismiss |
| ✓ | Software basics *assumption* | Local storage, JSON export/import validated, XSS-safe escaping, 30 logic tests |

## Known limitations

1. **Not tested with real users yet.** Everything above is built to established HCI rules, but the target numbers (R1–R5) still need your sessions.
2. **Assumed numbers.** Lead times (14/7/7/4 days), score weights and the 3-day cooldown are our assumptions, not research results. They are shown on screen.
3. **No inbox or portal link.** Status is only what the student enters, so the advice is only as good as their updates.
4. **Notifications work only while the tab is open** and only if allowed. No email, no phone push.
5. **Data lives in one browser.** No sync between devices; clearing site data deletes it (export is the backup).
6. **Accessibility is checked by structure and contrast, not by a person using a screen reader.** Run the accessibility session in the kit.
7. **One student, one device.** No faculty side, no sharing (out of scope, from the design research).
8. **English only; dates as `YYYY-MM-DD`.**

## Sensible next steps (next)
1. Run the usability kit with 5–8 students; fix by severity, retest T1–T4.
2. Keyboard-only and NVDA passes; fix anything that blocks R5.
3. Tune the rule numbers from what participants say ("too early / too late to nudge").
4. Optional: let students edit lead times; add a calendar (.ics) export of next check-in dates.
