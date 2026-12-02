# Chain storefront prototype

Independent snapshot of the approved local hotel-chain storefront.

- Entry point: `index.html`. The approved design automatically selects the mobile (<700 px), tablet (700–1179 px) or desktop (≥1180 px) page on entry and when the window changes size. The baseline uses responsive CSS.
- All page links and assets stay within `/chain/`.
- Browser storage keys use `uslugi-chain-` so this version has its own cart and demo settings.
- The original storefront at the repository root is published separately.

## Local design comparison

- The floating demo panel includes **Редизайн** and **Сетевой отель** switches at every viewport size (both on by default).
- The redesigned panel retains **Фото**, style scope, hotel theme, error and loading controls on mobile, tablet and desktop. The photo preference follows viewport changes.
- **On:** redesigned chain landing and hotel storefronts in this directory.
- **Off:** Nemchinovka storefront in `next/`, with its own catalog, theme, modal dialogs and initial hotel selection over the loaded catalog.
- Both versions retain independent components, styles and prototype logic. The off version uses the original TravelLine theme variables and local hotel assets.
- The switch remembers `uslugi-chain-redesign` and keeps the current page, query and hash when switching. All device variants and page links follow the chosen version.
- **Сетевой отель** remembers `uslugi-chain-network` independently and applies to both versions. Off shows a single-hotel catalog: no chain landing, hotel breadcrumb or initial hotel picker. Turning it off also removes `hotel` from the URL; separate hotel carts remain saved.
- `chain-version.js` is shared routing code. The original storefront outside `/chain/` has no switch.

## Chain landing and hotel pages

- With network mode on, Main without `hotel` is the chain landing: **Услуги сети отелей**, four **Услуги отеля 1–4** collections, no booking controls or complete category catalog.
- Collection cards and **Смотреть все** lead to `Main*.html?hotel=1|2|3|4`.
- Hotel pages retain the full bookable catalog; **К услугам сети** above the hotel heading returns to the chain landing.
- The redesigned header hotel selector is retained in the templates but hidden at every viewport size. The redesigned header keeps the logo, combined language/currency control and login in one row, including mobile (8 px between controls). The baseline retains its header hotel picker when network mode is enabled.
- `chain-landing.js` supplies shared view values and keeps hotel context through services, cart, confirmation and resize routing.
- Cart and order storage keys are isolated with `-hotel-1` through `-hotel-4`. The four hotel collections currently reuse the prototype catalog.
