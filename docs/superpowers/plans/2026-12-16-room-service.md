# Room service home block Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this local change in the current session.

**Goal:** Add the two supplied restaurants to the hotel home page with independent photo galleries.

**Architecture:** Extend shared `chain-landing.js` view values, insert the same section into the three Main templates, and style it with a focused shared CSS file.

**Tech Stack:** Existing static HTML, DC runtime, JavaScript, CSS, Node test runner.

**Spec:** `../specs/2026-12-16-room-service-design.md`.

## Global Constraints

- Local only; no restaurant pages, publishing or commits.
- Keep supplied copy, hours and eight photos; no order buttons.
- Hide on chain landing, error pages and the popular-services screen.
- Work in the supplied directory: all application files are untracked, so a separate checkout would omit the prototype. Git metadata is read-only in this workspace.

## Review Focus

- Switching the network mode must preserve the correct hotel-only visibility.
- Moving photos in one restaurant must preserve the other gallery.
- Swiping photos must not activate the card; keyboard activation must still work.
- Gallery buttons must not activate the restaurant card.
- Time and description share a line when they fit; otherwise the description wraps below and aligns left, with no overflow or truncation.

## Task 1: Hotel-only block and photo interaction

- [x] Add behavior checks to `tests/chain-landing.test.cjs` for hotel-only visibility, independent gallery navigation, and preventing activation after swipes/control clicks. Run and confirm failure because the feature is missing.
- [x] Extend `chain/chain-landing.js` with restaurant values, per-card photo state, gallery handlers and a temporary status on card activation.
- [x] Add `chain/room-service.css` and insert the section and stylesheet in `chain/Main.html`, `chain/MainTablet.html`, `chain/MainDesktop.html`.
- [x] Run `node --test uslugi-prototype/tests/*.test.cjs`; expect all tests to pass.
- [x] Start the local server and inspect desktop, tablet and phone. Check photos, gallery controls, swipe, keyboard, network landing, single-hotel mode, and overflow. Record results here.

## Verification

- Four new behavior tests failed with missing room-service values before implementation, then passed.
- Full suite: 89/89 pass.
- Browser: 1440 px desktop, 768 px tablet and 390 px phone. Two columns on desktop/tablet, stacked cards on phone, both mobile descriptions fit in a single line, page width stays 390 px.
- All eight photographs were selected in the live galleries and loaded successfully. A real pointer drag changed the lobby photo without activating the restaurant; arrows and indicators work. Enter activates the focused card.
- Live network switch: block visible in single-hotel mode and absent on the chain landing. Opening all popular services hides it; reload restores it on the hotel home.
- No browser console errors. Independent read-only review found no actionable issue and separately passed 22/22 chain tests.
- Screenshot: `artifacts/room-service/desktop.jpg`. Server: `http://127.0.0.1:3010/chain/MainDesktop.html?hotel=1&ab=off&pop=1`.
- Local only; no commits or publication.
