# Restaurant carousel

Local extension of the existing room-service block, authorized by the user's detailed request and follow-up for two restaurants.

- [x] Enable the persisted `3-plus` mode with the existing two restaurants and three new restaurants, each using one supplied photograph.
- [x] Share a horizontal row between both modes. Five restaurants: 3 full + 1/3 on desktop, 2 + 1/3 on tablet, 1 + 1/3 on phone. Two restaurants: both fit on desktop/tablet; 1 + 1/3 on phone.
- [x] Reserve horizontal gestures for scrolling the restaurant row. Preserve independent photo-strip controls, keyboard access, full-card activation, themes and existing spacing.
- [x] Verify mode persistence, supplied images, clipping geometry, dragging without activation, photo controls and both phone variants. Run the existing suite and inspect responsive browser views.

Verification:

- New mode/preservation checks failed before implementation, then passed. A separate keyboard-focus regression reproduced a clipped focused card; a new failing test and focus handler now reveal it fully without moving pointer-focused cards.
- `node --test uslugi-prototype/tests/*.test.cjs`: 96/96 pass.
- Live browser at 1440, 768 and 390 px: next-card visibility measured exactly 1/3 in five-restaurant mode; two-restaurant phone layout also measured 1/3. Page width stays equal to viewport width.
- All eleven supplied photographs are local. Five initial restaurant covers loaded, and the original second gallery changed to its next image without activating the restaurant or resetting the row offset.
- Real pointer dragging passed at tablet and phone widths: row moves, selected photo stays unchanged, restaurant status stays empty. Horizontal wheel scrolling snaps to the next card. Tab reveals the clipped second restaurant fully.
- Read-only review confirmed the formulas and mode/gallery behavior, and caught the missing mobile mouse-drag opt-in; fixed and verified in the live browser.
- Screenshots: `artifacts/room-service/carousel-desktop.jpg`, `carousel-tablet.jpg`, `carousel-mobile-five.jpg`, `carousel-mobile-two.jpg`.

No restaurant pages, commits or publication.

## Publication requested after local review

The user subsequently requested publication of the reviewed prototype. Publish the room-service block, its eleven supplied assets, the compact settings dialog, agreed spacing refinements and their tests/docs to the existing GitHub Pages repository. Prepare an isolated release checkout; preserve unrelated local changes in the original storefront and `chain/next/`. Refresh the shared main-page stylesheet version to avoid stale cached spacing. Verify the isolated release tests, publish by a normal fast-forward update of `main`, and inspect the deployed hotel page.
