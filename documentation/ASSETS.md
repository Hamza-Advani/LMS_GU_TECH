# Branding assets

All branding comes from the official GU Tech website (https://www.gutech.edu.pk/), retrieved on 2026-12-03:

| File (frontend/src/assets/brand/) | What it is | Source |
|---|---|---|
| `logo-white.png` | Official "GU TECH — Ghazali University School of Technology" logo, original white artwork on transparent background, 1549×553 | website header image "GU TECH logo (Full)" |
| `logo-maroon.png` | The same artwork recoloured to a single maroon (#850E27) for white backgrounds. Shapes, typography and proportions are unchanged | derived from the file above |
| `icon.png` | Official round GU emblem (the website's favicon artwork) | website favicon |
| `campus.jpg` | Photograph of the GU Tech building facade, resized to 1600 px wide JPEG | website home-page hero photograph |

`frontend/public/favicon.png` and `frontend/public/icons/*` are resized copies of `icon.png`. Full-size copies are kept in `assets/official/`.

One component, `src/components/Logo.tsx` (`Logo`, `Brand`, `GuMark`), renders the logo everywhere (login, public pages, sidebar, loading screen). Replace the files above to change the logo in one place.

Notes
- The site's image server resets direct downloads, so the images were captured from the page as rendered by the browser; the logo and icon were separated from the page background using black/white captures, which is lossless for flat artwork but is not the original file. If the university supplies the original vector/PNG, drop it over `logo-white.png`.
- The campus photo is one of the photographs published on the official site; the website's terms of use have not been reviewed here. Confirm that its use in the portal is permitted.
- The Campus Tour page images were not used.
