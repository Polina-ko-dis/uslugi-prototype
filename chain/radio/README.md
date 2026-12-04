# Hotel picker comparison with ALMA radios

- Radio variant: `/chain/radio/`.
- Original published picker: `/chain/next/`.
- This route always opens without redesign, independently of the redesign preference saved on other pages.
- Hotel selection, cart and network-mode preference use the existing shared storage.

The entry pages use `../next/` as their document base to share catalog data, runtime, application logic and assets. Styles and templates are a separate snapshot in this directory, preserving the original published picker. Application navigation uses the current location, so service, cart and confirmation pages stay under `/chain/radio/`.

The hotel rows use the ALMA Radio assembly from Figma node `19413:32360`: a 20 px radio, Body Medium name (14/20), Body Small description (12/20), and the source colors. City headings and full-width separators retain their styling. The city-to-options gap is 24 px; the gap between hotel rows is 16 px.
