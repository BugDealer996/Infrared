# ThermoSight — demo site

A scroll-driven editorial story for the drone thermal leak-inspection project, built for investor demos. Candidate zones are found by deterministic rules; the language model is called only at the final step, to write the inspection report.

## What is here

- `index.html` — editorial page structure: hero → the gap → the data → the locate → **the detect** → the intelligence → the opportunity
- `styles.css` — visual system: soft ambient gradient, glass cards, large editorial type, one restrained aurora button; responsive down to phones
- `js/main.js` — composition root; wires modules, owns no business logic
- `js/core/` — pure utilities: temperature interpolation, coordinate conversion, optional sound, **cold-region detector**
- `js/data/` — demo dataset
- `js/ui/` — independent view modules: compare slider, probe, inspector, **detect studio**
- `js/ai/report.js` — staged analysis + chat-style streaming; sends the inspector's typed question to the live endpoint. No fake fallback.
- `api/report.js` — Vercel serverless function that proxies DeepSeek
- `public/images/` — real survey imagery from the project documents; `*-original.webp` are the original renders, aligned to one aspect ratio; real coordinates redacted

Modules use native ES Modules. Every dependency is injected at construction time.

## Run locally

```bash
cd web
python3 -m http.server 8000
```

Open `http://localhost:8000`. Everything except **Run AI analysis** works locally. The AI button needs the live endpoint (see Deploy); when it is unreachable the page shows an explicit error — it does **not** silently substitute a fake report.

## The Detect section (upload → box defects)

- The uploaded image never leaves the browser. It is decoded to a canvas, downsampled into cells, and each cell's temperature is estimated by inverting the ironbow palette.
- Cells colder than the frame median beyond the sensitivity threshold are flood-filled into connected regions. Each region becomes a YOLO-style labelled box: 渗漏 / 裂缝管涌 / 疑似渗漏 / 环境噪声.
- `Export JSON` downloads the raw findings with normalised box coordinates and the palette-derived disclaimer.
- `Use detected regions ↗` in the intelligence section copies these findings into the question box so the LLM can reason over your own image.
- This is a transparent heuristic, **not** a trained YOLO model and **not** raw radiometric data. Findings require engineer verification.

## Deploy (Vercel + DeepSeek)

The project is one Vercel app: static site + one serverless function. GitHub Pages alone will **not** run the AI function — use Vercel for the live demo.

1. In [DeepSeek](https://platform.deepseek.com/) create an API key. Set a spend limit. **Use a new key** — never commit it.
2. In Vercel → **Create New → Project** → import `BugDealer996/Infrared`.
3. If Vercel asks for Root Directory, set it to the folder that contains `index.html` (the `web/` folder if you pushed the parent). `vercel.json` already sets output directory and the function.
4. Project → **Settings → Environment Variables** → add:
   ```
   DEEPSEEK_API_KEY = sk-...your key
   ```
   (Never put this in code, `index.html`, or git.)
5. Deploy. Open the Vercel URL. Scroll to **The intelligence**, type a question (or click `Use detected regions ↗`), press **Run AI analysis**.

No `window.THERMO_API_URL` is needed when site and function share one Vercel domain — the frontend calls the same-origin `/api/report`.

If you keep the frontend on GitHub Pages and the API on Vercel, add this before the module script in `index.html`:

```html
<script>window.THERMO_API_URL = 'https://your-project.vercel.app/api/report';</script>
```

CORS is already allowed in the function.

### Verify the endpoint

```bash
curl -X POST https://your-project.vercel.app/api/report \
  -H 'Content-Type: application/json' \
  -d '{"anomalies":[{"id":"A1","type":"Suspected seepage","delta":"-2.8 C"}],"prompt":"Is this active leakage?"}'
```

A 200 with a `blocks` array means it is live. A 503 means `DEEPSEEK_API_KEY` is missing in Vercel.

## Notes on data

- Coordinates on the demo page (`30.27413, 112.39052` area) are **fictional**, in China so WGS84 → GCJ-02 → BD-09 conversion produces meaningful results.
- The thermal and visible-light images (`*-original.webp`) are original renders from the project documents, aligned to 750×455. Real coordinates are redacted; do not restore them in a public repo.
- No database. Everything is static except the LLM proxy.
- The probe readout inverts the thermal palette from the rendered image — an estimate, **not** a decoded radiometric value. Replace with DJI R-JPEG/TIFF decoding for real per-pixel °C; see `js/core/temperature-source.js` for the swap point.
