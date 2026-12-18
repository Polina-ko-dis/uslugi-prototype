# Persistent cart on wide storefronts

User request: try a cart permanently visible at the side of the storefront; remove the collapsed cart there. Use the existing page-gutter boundary: wide starts at 1024 px; 1023 px and below retain the current flow.

- Reserve a right column on hotel storefronts, including single-hotel mode, only while the cart contains at least one item. The last removal hides the column and restores catalog width. Do not add a cart to the chain landing or error pages.
- Keep the catalog and cart independently scrollable. Keep the cart total and checkout button visible below the cart items.
- Reuse current cart groups, conditional tabs, remove actions, hotel-specific storage and checkout. Keep food first; a single group has no tabs.
- Omit guest/delivery information cards from the sidebar. Both group checkout buttons open a centered modal above the storefront, reusing the three ALMA fields (room, full name, phone), registered-guest helper and all three rules links. Saved details prefill the form but do not skip it.
- The modal's primary button validates, saves details and places only the group chosen on opening. Invalid fields or failed storage keep the draft open and do not submit an order. X, Escape and backdrop cancel checkout and return focus to the sidebar button. Native modal focus containment applies.
- Keep the existing narrow cart editor and its save-to-cart behavior unchanged.
- Hide the collapsed cart and its attached notification only in the persistent mode. Point first-add image animation to the visible side cart.
- Wide cart deep links return to the corresponding storefront with its side cart, preserving query context. Narrow cart links keep opening the existing popup.
- Adapt service grids to the remaining catalog width. Do not create horizontal page overflow.
- Center the catalog and cart together as one group, with a fixed 16 px gap. The catalog can grow to 1200 px and the cart to 400 px; additional space stays outside the group. The shared header matches the group's outer edges.
- Work in the current prototype branch and keep existing uncommitted changes. No commit or publication requested.

Implementation choice: right column approximately 336–400 px, with existing rounded card styling. The shared header stays above both columns. The checkout dialog uses the cart's existing radius, shadow and button shape.
