# Chain storefront prototype

Independent snapshot of the approved local hotel-chain storefront.

- Entry point: `index.html`; `?device=mobile|tablet|desktop` selects a viewport variant.
- All page links and assets stay within `/chain/`.
- Browser storage keys use `uslugi-chain-` so this version has its own cart and demo settings.
- The original storefront at the repository root is published separately.

## Local design comparison

- The desktop demo panel includes the **Редизайн** switch (on by default).
- **On:** approved design in this directory.
- **Off:** Nemchinovka storefront in `next/`, with its own catalog, theme, modal dialogs and initial hotel selection over a loading skeleton.
- Both versions retain independent components, styles and prototype logic. The off version uses the original TravelLine theme variables and local hotel assets.
- The switch remembers `uslugi-chain-redesign` and keeps the current page, query and hash when switching. All device variants and page links follow the chosen version.
- `chain-version.js` is shared routing code. The original storefront outside `/chain/` has no switch.
