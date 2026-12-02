# Brand and assets

## Emblem
`frontend/src/components/Logo.tsx` draws the GU Tech emblem (university gateway arch containing a "G" monogram) as an SVG, used on the login page, sidebar, loading screen and (via `public/favicon.svg`) as favicon and app icon (`public/icons/*.png`, `manifest.webmanifest`). Regenerate the PNGs with `cd e2e && node icons.mjs` after editing `public/favicon.svg`.

This is a **newly designed portal identity, not the university's official registered logo.** To use the official logo, put it at `frontend/src/assets/brand/logo.png` (or `.svg`/`.jpg`/`.webp`) and rebuild: it replaces the emblem everywhere at build time, with no failing requests when absent.

## Colours
Maroon `#7a1f2b` (`--m-700`) is the primary; scale `--m-50 … --m-950`; white surfaces; warm greys; charcoal `#211a1c`. Adjust the scale in `frontend/src/styles.css` if the official brand value differs.

## Reference material
The four screenshots and the design video mentioned in the brief were **not available** in the working folder; put them in `assets/` if you want them kept with the project. They are not served by the app.
