# Single restaurant collection Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this local change task by task.

**Goal:** Add the one-restaurant room-service mode with a Lobby Bar dish collection.

**Architecture:** Extend shared view values and the existing three home templates. Reuse supplied local photos, the existing theme, collection sizes and mouse-drag behavior. No new restaurant or dish pages.

**Tech Stack:** Static HTML, DC runtime, JavaScript, CSS, Node test runner.

**Spec:** `../specs/2026-12-17-single-restaurant-design.md`.

## Global Constraints

- Work in the existing local prototype; preserve unrelated pending changes and the published release.
- Keep 08:00–22:00 hours, the main title, hotel-only visibility, and existing other room-service modes.
- Prices and dish names are demo content; reuse the four supplied Lobby Bar photos.

## Review Focus

- Mode survives responsive navigation and reloads without leaking dishes into other modes.
- No room-service content on the chain landing, error pages or all-popular screen.
- Heading, subtitle and all-items action fit phone widths without overflow.
- Card dragging does not activate a dish; keyboard focus reveals clipped cards.

## Task: Single-restaurant collection

- [x] Add failing tests for one-restaurant data, persistence, switching modes, hotel-only visibility and temporary link actions.
- [x] Extend `chain/chain-landing.js`; enable the selector in Main/Tablet/Desktop and Service/Cart Desktop.
- [x] Add the same conditional collection and heading/subtitle/action in the three Main templates. Style cards and responsive widths like the existing hotel collections.
- [x] Run the complete Node suite and syntax checks. Inspect phone, tablet and desktop, mouse dragging, keyboard focus, link actions and the other modes. Complete a focused read-only review.

## Verification

- Four new behavior tests failed before implementation, then passed. They cover local images/prices, responsive persistence, switching/visibility and action feedback; the all-popular screen also hides/restores dishes correctly.
- Full suite: 100/100 pass. JavaScript syntax check passed.
- Live local UI: 1440 px desktop, 980 px tablet and 390/320 px phone; all four images load, page width stays within the viewport, and the heading/action fit together. Mobile mouse dragging moves the row without activating a dish; Tab reveals the clipped last card. The all-menu action shows its temporary status.
- Read-only review passed focused behavior tests and found a mobile image-height mismatch; corrected to the reference 140 px and verified in the live browser.
- Screenshots: `artifacts/room-service/single-restaurant-desktop.jpg`, `single-restaurant-tablet.jpg`, `single-restaurant-mobile.jpg`. Local only; no new publication.
