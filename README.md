# ThermoSight — demo site

A scroll-driven editorial story for the drone thermal leak-inspection project, built for investor demos. Candidate zones are found by deterministic rules; the language model is called only at the final step, to write the inspection report.

## What is here

- `index.html` — editorial page structure: hero → the gap → the data → the locate → the intelligence → the opportunity
- `styles.css` — visual system: soft ambient gradient, glass cards, large editorial type, one restrained aurora button; responsive down to phones
- `js/main.js` — composition root; wires modules, owns no business logic
- `js/core/` — pure utilities: temperature interpolation, coordinate conversion, optional sound
- `js/data/` — demo dataset and the simulated temperature grid
- `js/ui/` — independent view modules: compare slider, probe, inspector
- `js/ai/report.js` — staged analysis and chat-style streaming report
- `api/report.js` — Vercel serverless function that proxies DeepSeek
- `public/images/` — real survey imagery from the project documents; `*-original.webp` are the original renders, aligned to one aspect ratio; real coordinates redacted

Modules use native ES Modules. Every dependency is injected at construction time, so a module can be tested or replaced without touching the others.

## Run locally

```bash
cd web
python3 -m http.server 8000
```

Open `http://localhost:8000`. The report button will fall back to the built-in sample report when no API is configured.

## Deploy

Recommended: put the static site and the API in **one Vercel project** — one domain, no cross-origin issues, better load times in China than GitHub Pages.

1. Push `web/` to a GitHub repository.
2. In Vercel → **Create New → Project** → import that repository.
3. Vercel reads `vercel.json` from the repo, so Framework / Build Command / Output Directory are already set. Set **Root Directory** to `web` if you pushed the parent folder.
4. Add the environment variable below, then Deploy.

Alternative: frontend on GitHub Pages, API on Vercel. Set the API URL in `index.html` before the app script:

```html
<script>window.THERMO_API_URL = 'https://your-project.vercel.app/api/report';</script>
<script type="module" src="js/main.js"></script>
```

CORS is already allowed in the function.

## Environment variable

In Vercel → Project → Settings → Environment Variables, add:

```
DEEPSEEK_API_KEY = <your new key>
```

Use a **newly rotated key**. The key must never appear in this repository, in `index.html`, or in any JS module. Also add a spend limit in the DeepSeek console.

For local development, put it in `web/.env.local` and make sure that file is gitignored.

## Notes on data

- Coordinates on the demo page (`30.27413, 112.39052` area) are **fictional**. They are in China so that the WGS84 → GCJ-02 → BD-09 conversion produces meaningful results.
- The thermal and visible-light images (`*-original.webp`) are the original renders from the project documents, aligned to the same 750×455 frame. The other PNGs are lower-resolution page crops used for the metadata/detail views. Replace them with original radiometric frames when available.
- The metadata image has its real coordinates painted over. Do not restore them in a public repository.
- No database is required. Everything is static; edit `js/data/anomalies.js` to change the demo.
- The probe readout is interpolated from `js/data/temperature-grid.js` — a simulated field derived from the thermal palette. The note under the compare image states this; replace the grid with real decoded temperatures before using the page for technical validation.
- `Run AI analysis` plays five staged steps, then streams a report into a chat-style bubble. When the live endpoint is unreachable it falls back to the built-in sample report so the demo never stalls.
