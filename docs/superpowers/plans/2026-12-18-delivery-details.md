# Delivery Details Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the cart with a working delivery-details popup and return on close/save.

**Architecture:** Add a cart-only module wrapping `P.cartPageVals`, keeping saved hotel-specific details separate from the form draft. Reuse the three existing cart dialog shells with conditional content, and add focused form styles and the Figma close/phone assets.

**Tech Stack:** DC templates, JavaScript, CSS, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-18-delivery-details-design.md`

## Global Constraints

- Exactly three inputs, FIO helper, original consent links; cart rounding and shadow.
- One visible dialog, focus containment and return to cart for close/Escape/backdrop.
- Existing uncommitted changes and collapsed-cart rollback stay intact; no publication.

## Review Focus

- Empty/invalid fields and unchecked consent keep the draft open with field errors.
- Closing never stores partial values; reopening shows the saved values.
- Saving and reloading preserve values only in the matching hotel.
- Long names, narrow screens and limited height keep controls reachable.

### Task 1: Delivery form behavior and responsive view

- [x] Add failing behavior tests for open/close, validation, save/edit, errors and hotel isolation.
- [x] Implement `chain/cart-delivery.js`, `chain/cart-delivery.css` and the three Cart template changes.
- [x] Run appropriate tests; inspect both modal states, keyboard and phone/tablet/desktop layouts.
- [x] Verify asset geometry and legal-link targets; document the result.

## Verification

- 28 focused cart tests pass; 138 tests pass across the full suite. Initial failing run is recorded in `artifacts/delivery-form-red-tests.txt`.
- Browser: one dialog replaces the cart; room receives focus; close button, Escape and backdrop restore the cart and focus; unsaved draft is discarded. Tab and Shift+Tab wrap inside the form.
- Successful save, reload and canceling an edit checked in demo hotel 4; its temporary dish was removed. Hotel 1 cart items and delivery details were not changed.
- Tablet width 440 px and desktop width 480 px retain Cart radius 28 px and shadow `0 24px 64px rgba(0,0,0,.25)`. Phone shell retains its own Cart corners and shadow.
- Phone at 320×568 has no horizontal overflow. At 390×320 the body scrolls and Save stays visible; viewport override reset after testing.
- Exact Figma close and phone assets render at intrinsic 20×20 and 18×18. All three original prototype legal link targets are present.
- Read-only code review reported no important findings. Screenshot: `artifacts/delivery-form-tablet.jpg`. No publication.
