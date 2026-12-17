# Separate Cart Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Independently submit room-service dishes and hotel services from two cart tabs, with room service first.

**Architecture:** Extend `CAT.cart.placeOrder(group)` with scoped selection while preserving the no-argument legacy API. `P.cartPageVals` provides ordered nonempty groups to three responsive Cart templates. Reuse the existing confirmation, with a return-to-cart link for unsubmitted items.

**Tech Stack:** Static HTML, DC templates, JavaScript, CSS, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-17-cart-orders-design.md`

## Global Constraints

- Apply only to the redesigned `chain/` prototype; preserve previous local edits.
- Room-service classification uses `roomService`, not `cat === 'food'`.
- No shared checkout button; no cooking/delivery status implementation or publication.

## Review Focus

- Mixed carts: submit only the selected group and persist the remainder.
- Free and quoted services: group totals and quote labels remain accurate.
- Empty groups and stale callbacks: no empty order or unexpected navigation.
- Hotel routing: preserve hotel and device context; other hotels' carts stay unchanged.
- Narrow screens and long service names: both controls remain reachable without horizontal overflow.

### Task 1: Grouped checkout and responsive cards

**Files:** `chain/catalog.js`, `chain/proto-logic.js`, `chain/Cart{,Tablet,Desktop}.html`, `chain/Success{,Tablet,Desktop}.html`, new `chain/cart-groups.css`, `chain/README.md`, new `tests/cart-orders.test.cjs`.

**Interfaces:** `placeOrder('room-service' | 'services')` returns selected order or null; `cartPageVals(...).groups` supplies title/items/total/countLabel/bookLabel/book. Existing `items`, no-argument checkout and success details stay compatible.

- [x] Add behavioral tests for ordered grouping, correct totals, both directions of independent checkout, persistence, scoped quote state, empty/stale/invalid submissions and responsive navigation.
- [x] Run `node --test tests/cart-orders.test.cjs`; confirm missing grouping/scoping failures.
- [x] Implement scoped checkout and grouped view values, responsive cards, scoped confirmation return link and documentation.
- [x] Run `node --test tests/*.test.cjs`; expect all passing.
- [x] Verify mixed, single-group and empty baskets through the browser at 390, 768 and 1440 px, including checkout and remaining positions. Check 320 px for overflow.
- [x] Review only this task's edits; keep all changes local and uncommitted.

## Execution record

- Baseline: `node --test tests/*.test.cjs` — 110 passed, 0 failed.
- Ruling: execute inline in the current branch `codex/room-service-quantity`; the existing uncommitted work contains the approved room-service features required by this task.
- Final verification: 120 tests passed, 0 failed; JavaScript syntax and diff whitespace checks passed. Test logs are in `artifacts/cart-split-*-tests.txt`.
- Browser: verified both directions of independent checkout, selected confirmation contents, remaining cart after reload, empty basket, all three responsive templates and 320 px with a long service name (no horizontal overflow). Left a mixed demo cart open.
- Independent read-only review used before-task snapshots to exclude pre-existing changes and found no correctness/regression issues.

## Follow-up: cart tabs

- [x] Replace stacked order cards with tabs after the user's revision; show only the selected group and remove the numeric badge beside the Cart heading.
- [x] Keep tabs above the scrolling list and the selected total/checkout below it, with independent submission preserved.
- [x] Add behavioral coverage for selection, URL persistence, keyboard navigation and empty-group fallback; confirm the new tests fail before implementation.
- [x] Run all 125 tests successfully; syntax and whitespace checks passed. Logs: `artifacts/cart-tabs-*-tests.txt`.
- [x] Verify long-order scrolling, tab switching and selection after reload across mobile, tablet and desktop, including 320 px without horizontal overflow. Restore the original mixed demo cart after testing.
