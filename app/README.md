# Letterly

A student-side app that tracks recommendation-letter requests and tells you **when to follow up, and why**.
Plain HTML, CSS and JavaScript. No install, no server, no account. Your data stays in your browser.

## Run it ()

You need a recent Chrome, Edge, Firefox or Safari. Node is only needed for the optional tests.

**Option A: just open the file (simplest)**
1. Open the `app` folder.
2. Double-click `index.html`.
3. *Expected:* a page titled **My letters** with a blue "This is sample data" box and a "Most at risk" card.

**Option B: small local server (best for notifications and clipboard)**
1. Open a terminal in the `app` folder.
2. Run `python -m http.server 8080` (or `npx serve .`).
   *Expected:* `Serving HTTP on … port 8080`.
3. Open <http://localhost:8080> in your browser.
   *Expected:* the same **My letters** page.

**First things to try (about 2 minutes)**
1. Click **Write follow-up email** on the top card. *Expected:* a polite, editable draft.
2. Click **Copy email text**. *Expected:* a message "Email copied".
3. Click **I sent it: log it**. *Expected:* you return to My letters, a message says "Logged: follow-up…", and the card shows "Follow-up sent [date]" and a new suggestion ("Wait a little").
4. Open **Settings**, type a date a week from now in **Test date**, press **Use this date**. *Expected:* the list re-ranks.
5. Press **Undo** on any message to reverse the last change.

**Run the logic tests (optional)**
```
node tests/engine.test.js
```
*Expected:* `30 tests passed.`

**Start fresh or reset:** Settings → *Delete all my data*, or *Load sample data*.

## Folder structure

```
app/
├── index.html            page shell, navigation, message area
├── css/styles.css        design tokens + all styles (contrast-checked)
├── js/
│   ├── util.js           dates, escaping, names
│   ├── engine.js         priority score, follow-up rules, reasons (pure logic)
│   ├── store.js          localStorage, sample data, validation, undo, export/import
│   ├── emails.js         email draft generator
│   ├── notify.js         reminder rules (max one notification a day)
│   ├── ui.js             toasts, dialog, chips, form fields, error summary
│   ├── views.js          every screen
│   └── app.js            router and event handling
├── tests/engine.test.js  30 logic tests
└── docs/                 design brief, usability test kit, checklist
```

## Notes
- Letterly cannot see your inbox or any application portal. Statuses are what you enter (this is disclosed in the footer, like the Wizard-of-Oz note in the design research).
- Browser notifications only appear while Letterly is open in a tab. They are off until you allow them.
- The day values and weights in the priority rules are our **assumptions**, listed on the *How priority is worked out* page.
