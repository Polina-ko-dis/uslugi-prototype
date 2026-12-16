# Chain storefront prototype

Independent snapshot of the approved local hotel-chain storefront.

- Entry point: `index.html`. The approved design automatically selects the mobile (<700 px), tablet (700–1179 px) or desktop (≥1180 px) page on entry and when the window changes size. The baseline uses responsive CSS.
- All page links and assets stay within `/chain/`.
- Browser storage keys use `uslugi-chain-` so this version has its own cart and demo settings.
- The original storefront at the repository root is published separately.

## ALMA typography

- Source: [ALMA Foundation / Typography](https://www.figma.com/design/AOIjZFCupnwK3Nqbiu3ovw/ALMA-Foundation?node-id=2977-1604).
- Use the bound Figma text styles and variables for typography, including font family, size, line height, weight and letter spacing. When the printed size labels differ from their bound values, the bound values take precedence.
- The verified reference is [alma-typography.reference.json](../docs/design/alma-typography.reference.json). For example, Headline Medium is **28/32**, and Body Large is **16/24**.

## Local design comparison

- A compact floating **Настройки прототипа** button opens a native modal dialog at every viewport size. The dialog retains all existing controls, including **Редизайн** and **Сетевой отель** (both on by default), with immediate application. Close, Escape and backdrop dismiss the dialog and restore focus to the launcher; Tab and Shift+Tab stay within its controls. A/B modes retain hidden prototype settings.
- Existing redesigned floating panels also include **Румсервис** with **Нет румсервиса**, **1 рестик**, **2 рестика** and **3 и больше рестиков**. **Нет румсервиса** hides the restaurant block while preserving the service catalog; **2 рестика** restores both original restaurants and is the default. **3 и больше рестиков** shows five restaurants. Only **1 рестик** remains disabled. The selected mode is shared between pages and viewport sizes, and saved in `uslugi-chain-room-service-mode`.
- The settings dialog retains **Фото**, style scope, hotel theme, error and loading controls on mobile, tablet and desktop. The photo preference follows viewport changes.
- **On:** redesigned chain landing and hotel storefronts in this directory.
- **Off:** Nemchinovka storefront in `next/`, with its own catalog, theme, modal dialogs and initial hotel selection over the loaded catalog.
- Both versions retain independent components, styles and prototype logic. The off version uses the original TravelLine theme variables and local hotel assets.
- The switch remembers `uslugi-chain-redesign` and keeps the current page, query and hash when switching. All device variants and page links follow the chosen version.
- **Сетевой отель** remembers `uslugi-chain-network` independently and applies to both versions. Off shows a single-hotel catalog: no chain landing, hotel breadcrumb or initial hotel picker. Turning it off also removes `hotel` from the URL; separate hotel carts remain saved.
- `chain-version.js` is shared routing code. The original storefront outside `/chain/` has no switch.

## Chain landing and hotel pages

- With network mode on, Main without `hotel` is the chain landing: **Услуги сети отелей**, four **Услуги отеля 1–4** collections, no booking controls or complete category catalog.
- City filters use compact category chips without icons. The three cities with demo hotels are **Казань**, **Москва**, **Санкт-Петербург**; seven additional cities demonstrate horizontal overflow. Their empty result explicitly explains that it is only a demonstration, not a real storefront state. Clicking the selected city again clears the filter. The `city` query preserves the selection through hotel navigation, reloads and responsive page changes.
- When the photo hero is visible, city filters sit on the light hotel photo below the heading, with matte glass backgrounds and a solid white selected chip. Hover reduces the background transparency. The scroll area reaches both photo edges, with the initial and final insets inside it. The photo gradient ends at 35% black.
- With photos off or the hero collapsed while scrolling, the city filters appear above the collections and include **Все**; the selected city is retained. The existing **Фото** switch selects between both published variants.
- City filters on tablet and desktop support dragging with the left mouse button, using the same gesture as hotel collections. A drag scrolls the row without choosing a city; a normal click still filters it. Touch scrolling remains native.
- Below 1024 px, the main page header and content blocks span the full screen width. At 1024–1179 px they have 16 px outer margins; from 1180 px they retain the existing desktop spacing. Inner content spacing is retained.
- Every hotel collection includes a sample address beneath its heading, using ALMA Body Medium (14/20, regular) in secondary text color. Demo hotels 1–2 are in Saint Petersburg, 3 in Moscow, 4 in Kazan; these are prototype addresses.
- Collection headings and **Смотреть все** lead to `Main*.html?hotel=1|2|3|4`.
- Collection services lead to the matching hotel Main page with `service=<catalog ID>` and open that service modal. Closing or adding replaces `service` with `focus=<catalog ID>` without creating another history entry; the catalog stays at the service card. Responsive navigation preserves the open modal or closed card position.
- Hotel pages retain the full bookable catalog; **К услугам сети** above the hotel heading returns to the chain landing.
- Hotel home pages include the local **Закажите еду в номер** block before popular services, including single-hotel mode. **Лобби-бар** (08:00–22:00) and **Ресторан «Вечерняя Москва»** (14:00–02:00) each use four supplied local photographs. The five-restaurant mode adds **Суши-бар «Токио»** (12:00–23:00), **Ресторан «Тбилиси»** (11:00–23:00) and **Кафе «Зелёный сад»** (09:00–21:00), each with one supplied photograph. The horizontal row shows 3 complete cards and 1/3 of the fourth on desktop, 2 and 1/3 on tablet, and 1 and 1/3 on phone. With two restaurants, both fit on desktop/tablet; phone uses the same horizontal layout. Touch gestures scroll the row; mouse dragging is also available at every viewport size, with no card activation on release. Photo galleries use clickable strips and keyboard arrows, with no controls for single images. The whole card is interactive; until restaurant pages are built it shows a short “меню скоро появится” status. The block is hidden on the chain landing, error pages and the popular-services screen; `room-service.css` uses the current hotel theme.
- Adding a service on a hotel page collapses its photo hero into the compact title header for the current page view, while keeping the **Фото** preference on. Toggling photos off and back on expands the hero again.
- The redesigned header hotel selector is retained in the templates but hidden at every viewport size. The redesigned header keeps the logo, combined language/currency control and login in one row, including mobile (8 px between controls). The baseline retains its header hotel picker when network mode is enabled.
- `chain-landing.js` supplies shared view values and keeps hotel context through services, cart, confirmation and resize routing.
- Cart and order storage keys are isolated with `-hotel-1` through `-hotel-4`. The four hotel collections currently reuse the prototype catalog.
