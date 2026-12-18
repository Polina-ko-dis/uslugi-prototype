# Sidebar checkout implementation plan

Goal: show the sidebar only for a nonempty cart; collect guest details in a modal after either group's checkout action.

Spec: `docs/superpowers/specs/2026-12-18-cart-sidebar.md`.

Execution: inline in the current branch; preserve unrelated changes; no commit or publication.

## Task 1: Cart visibility and checkout state

Files: `chain/chain-landing.js`, `chain/cart-delivery.js`, `tests/chain-landing.test.cjs`, `tests/cart-orders.test.cjs`.

- [x] Observe failing tests: empty/first/final cart visibility; either group's checkout opens a form without ordering; validation, cancellation, storage failure and a removed group cannot submit an order.
- [x] Add `{checkout: true}` to the existing cart model. Capture the selected group on opening, preserve the cart behind the modal, validate and save before invoking fresh group checkout. Keep default editor behavior unchanged.
- [x] Run focused tests; expect all passing.

## Task 2: Modal UI and verification

Files: MainTablet/MainDesktop, cart-sidebar.css and script cache versions.

- [x] Remove sidebar guest/delivery blocks; move the form outside the aside into a native modal dialog, with original fields/rules, cart radius/shadow and group-specific submit label.
- [x] Verify first add, final removal, both group actions, saved details, invalid save, X/Escape/backdrop and focus return in browser; verify narrow cart still uses its existing editor.
- [x] Run `node --test tests/*.test.cjs` and scoped `git diff --check`; expect no failures.
- [x] Fresh read-only review of this task; address significant findings; save screenshots and reset viewport.

Review focus: other group's preservation; group disappearance during editing; saved data still opens a modal; empty column absent; modal focus and dismissal; first-add animation when the cart was hidden.

## Verification and review

- Root suite: 163 passed, 0 failed. Scoped diff check and cart-delivery.js syntax check passed.
- Review finding fixed: ordinary services must enter the wide cart before the animation, so its visible sidebar is available as the destination. Regression test observed RED → GREEN at 1023/1024 for card and modal additions; checks quantity is never duplicated. Toast metadata fallback also observed RED → GREEN after adding internal animation flags.
- Browser QA on isolated localhost origin: empty cart has no aside and catalog width equals viewport; first food/ordinary addition mounts the cart; last removal hides it; sidebar contains no guest/delivery card.
- Native modal: initial room focus, invalid fields remain open, X/Escape/backdrop cancel, trigger focus returns. Successful food order preserves services; services open the same modal with saved details and complete separately. Final checkout restores the empty full-width catalog.
- At 1000 px the existing cart still has its delivery block and save-to-cart editor. Temporary viewport reset and test tab closed; user cart preserved.
- Reviewer set aside visual/native-focus/breakpoint inspection and older changes. Runtime inspection above covers the first three; older changes remain outside this task.
- Screenshots: `artifacts/sidebar-checkout-cart.jpg`, `artifacts/sidebar-checkout-dialog.jpg`.
