# Room-service quantity controls implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add immediate secondary add buttons and quantity controls to Lobby Bar dish cards.

**Architecture:** Register dish records in the shared catalog's cart lookup without placing them in general services. Read quantity from `CAT.cart`, update through its existing API, and render controls in all three Main templates. Use total shared-cart counts for the Main cart pill.

**Tech Stack:** Static HTML/CSS, DC runtime JavaScript, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-17-room-service-quantity.md`

## Global constraints

- Local only; retain unrelated dirty files and existing hotel cart isolation.
- Five dishes and current prices; secondary theme and 44 px controls.
- Preserve hover, drag, shadow spacing and general-service exclusions.

## Review focus

- Rapid increments and stale callbacks must use the current cart quantity.
- Zero and nine copies must restore the add button or disable increment respectively.
- Cart reload and cart-page rendering must recognize every dish.
- Dish-only and mixed carts must show correct pill counts and totals.
- Keyboard focus and narrow viewports must remain usable.

## Task 1: Shared cart integration

- [x] Add failing tests in `tests/chain-landing.test.cjs` for add/decrement/zero/cap, mixed cart counts, saved cart restoration, hotel isolation and cart-page lines.
- [x] Add canonical dish records to `chain/catalog.js`, expose `CAT.roomServiceDishes`, and register them in `CAT.byId` before saved-cart loading.
- [x] Update `chain/chain-landing.js` dish view values and callbacks, Main pill totals, and keyboard focus restoration after control replacement.
- [x] Run `node --test tests/chain-landing.test.cjs` and confirm all assertions pass.

## Task 2: Card controls and responsive verification

- [x] Replace the standalone price in `chain/Main.html`, `chain/MainTablet.html`, `chain/MainDesktop.html` with themed secondary add/stepper controls outside the dish link.
- [x] Update `chain/room-service.css` for full-width controls, stable card sizing, readable narrow layouts and visible focus.
- [x] Refresh catalog, landing and stylesheet cache versions in affected chain entry pages; document behavior in `chain/README.md`.
- [x] Run the full Node suite and diff checks; verify actual add/+/-/zero, keyboard, reload, cart page, mouse drag and 320/390/980/1440 px layouts. Save a clean screenshot.

## Verification record

- Full suite: 109 tests passed; both edited JavaScript files pass syntax checks; diff check clean.
- Browser: add, increment, decrement, zero restoration, reload, cart page removal, mouse drag without activation; 320/390/980/1440 px without page overflow.
- Keyboard: initial add and final removal retain focus; reaching nine copies moves focus from disabled plus to minus. The longest total (5 310 ₽) fits at 320 px.
- Independent read-only review found no other actionable issues; cap focus concern was reproduced and fixed with a failing/passing regression.
- Local branch codex/room-service-quantity; no publication or commit.
