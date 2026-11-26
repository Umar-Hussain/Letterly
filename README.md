# Letterly

> A student-centered recommendation letter tracking and gentle follow-up management platform.

Letterly helps students pursuing graduate admissions, scholarships, and academic opportunities keep track of every recommendation letter request and get a clear, kind, and research-backed answer to *"should I follow up, and why?"*.

---

## Project Structure

This repository contains both deliverables for the HCI Project:

```
Letterly/
├── app/                  # Stage 3 Client-Side Prototype (HTML5, Modern CSS, Vanilla ES6)
├── letterly/             # Hybrid Mobile & Web Application (Vite, Capacitor 8, Firebase)
│   ├── android/          # Native Android Project (Gradle, SDK 36, Material 3)
│   ├── docs/             # HCI Design Brief, Research Findings, UX Specs, QA Audit
│   ├── public/           # Vector branding and application icons
│   ├── scripts/          # Automation scripts (APK build, seed data, icon generator)
│   ├── src/              # Modular application source code (UI views, services, engine)
│   └── tests/            # Test suites (engine tests, security rules, QA regression tests)
└── APK/
    └── Letterly-debug.apk  # Pre-built, signed debug Android APK ready for installation
```

---

## Quick Start

### 1. Run the Web Prototype (`app/`)
- Pure HTML, CSS, and vanilla JavaScript without any external dependencies or build tools.
- Simply open `app/index.html` in any modern web browser, or serve locally with `python -m http.server 8080`.

### 2. Run the Full Hybrid Mobile App (`letterly/`)
```bash
cd letterly
npm install
npm run dev
```
Open [http://localhost:5173](http://localhost:5173) in your browser.

### 3. Build & Run the Android App (`letterly/android/`)
- Pre-built APK is located at: `APK/Letterly-debug.apk`
- To rebuild from source:
```bash
cd letterly
npm run android:apk
```

---

## Testing & Quality Assurance
- **Engine Logic Tests**: `node letterly/tests/engine.test.js`
- **Firestore Security Rules**: `npm run test:rules` (requires Firebase emulator)
- **QA Regression Suite**: `node letterly/tests/qa-fixes.test.js`

---

## Design & Evaluation Documentation
- [Design Brief](letterly/docs/01-design-brief.md)
- [Usability Test Kit](letterly/docs/02-usability-test-kit.md)
- [Compliance Checklist](letterly/docs/03-checklist.md)
- [HCI Design Rules](letterly/docs/design-rules.md)
- [Timeline Research](letterly/docs/research-findings.md)
- [UX Specifications](letterly/docs/ux-spec.md)
- [QA Audit Report](letterly/docs/qa-report.md)
- [Critic Review](letterly/docs/critic-review.md)


<!-- Documentation verified against HCI submission requirements -->

## Release

- Version: `v1.0.0`
- Milestone: Stage 3 HCI Deliverable
