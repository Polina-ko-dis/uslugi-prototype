# Persistent Cart Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the cart visible beside the storefront at 1024 px and above.

**Architecture:** Compose the existing `P.cartPageVals` and delivery editor into MainTablet/MainDesktop. Reuse cart HTML and styles, with a responsive right column. Redirect wide Cart links to Main with the same context.

**Tech Stack:** DC templates, JavaScript, CSS, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-18-cart-sidebar.md`

## Global Constraints

- Boundary 1024 px; narrow layouts retain the popup and collapsed cart.
- Reuse cart grouping, delivery data, hotel storage and checkout; no publication.

## Review Focus

- Empty cart and final removal keep the column visible.
- Mixed groups retain independent totals and checkout; single-group tabs disappear.
- Inline delivery draft, validation, save/cancel and keyboard behavior.
- Long lists keep the total visible while catalog scroll does not move the cart.
- 1023/1024/1180/1440 px, deep links, chain landing and error pages.

### Task 1: Shared cart behavior and wide routing

- [x] Add failing behavior tests for eligibility, shared updates, editor, checkout and routing.
- [x] Compose sidebar values, support nonmodal editor keyboard behavior and implement wide route redirects.
- [x] Run focused tests.

### Task 2: Responsive sidebar interface

- [x] Reuse cart content and delivery markup in MainTablet and MainDesktop; load existing cart assets.
- [x] Add responsive column, catalog container styles and visible animation target; remove collapsed cart in that mode.
- [x] Run full suite; verify boundary, scrolling, editor and checkout in browser.
- [x] Read-only review, address findings, record verification and screenshot.

## Verification

- `node --test`: 685 passed, 0 failed (includes archived tests discovered under artifacts).
- `node --check chain/cart-sidebar-route.js`: passed.
- Scoped `git diff --check`: passed; only existing LF/CRLF normalization notices.
- Browser: 1023 px collapsed cart/popup; 1024 px persistent panel; expanding an open CartTablet across the boundary redirects to MainTablet with hotel/group intact.
- Browser: 1440 px desktop; empty panel, single/mixed groups, form validation/save/Escape, adding a dish while editing, and food checkout preserving other services.
- Long cart at 1440 × 600: cart scrollTop 479, catalog scrollTop unchanged at 569, footer top unchanged at 455.
- Read-only review: both findings addressed (delivery animation anchor and resize routing); no remaining Critical/Important findings.
- Test hotel 4 cart restored empty; hotel 1 cart preserved. Temporary viewport reset.
- Screenshot: `artifacts/cart-sidebar-desktop.jpg`.
