# ThermoSight — demo site

A single-screen console for the drone thermal leak-inspection project. Candidate zones are found by deterministic rules; the language model is called only at the final step, to write the inspection report.

## What is here

- `index.html` — page structure
- `styles.css` — Swiss-style visual system (grid, red/black/white, hairlines)
- `js/main.js` — composition root; wires modules, owns no business logic
- `js/core/` — pure utilities: temperature interpolation, coordinate conversion, optional sound
- `js/data/` — demo dataset and the simulated temperature grid
- `js/ui/` — independent view modules: console modes, compare slider, probe, inspector
- `js/ai/report.js` — staged analysis and chat-style streaming report
- `api/report.js` — Vercel serverless function that proxies DeepSeek
- `public/images/` — imagery cropped from the project's PDF documents; white margins removed, both frames aligned to the same 867×508 crop, real coordinates redacted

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
- The thermal and visible-light images are real survey imagery from the project documentation, but they are embedded in a PDF and are low-resolution. Replace them with original radiometric frames when available.
- The metadata image has its real coordinates painted over. Do not restore them in a public repository.
- No database is required. Everything is static; edit `js/data/anomalies.js` to change the demo.
- The probe readout is interpolated from `js/data/temperature-grid.js` — a simulated field derived from the thermal palette. The info drawer states this; replace the grid with real decoded temperatures before using the page for technical validation.
- `Run AI analysis` plays five staged steps, then streams a report into a chat-style bubble. When the live endpoint is unreachable it falls back to the built-in sample report so the demo never stalls.
