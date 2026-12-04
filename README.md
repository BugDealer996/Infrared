# ThermoSight — demo site

A scroll-driven editorial story for the drone thermal leak-inspection project, built for investor demos. Candidate zones are found by deterministic rules; the language model is called only at the final step, to write the inspection report.

## What is here

- `index.html` — editorial page structure: hero → the gap → the data → the locate → **the detect** → the intelligence → the opportunity
- `styles.css` — visual system: dark full-bleed layout, glass cards, restrained controls; responsive down to phones
- `js/main.js` — composition root; wires modules, owns no business logic
- `js/core/` — pure utilities: temperature interpolation, coordinate conversion, optional sound, **cold-region detector**, EXIF/HEIC GPS readers
- `js/data/` — demo dataset
- `js/ui/` — independent view modules: compare slider, probe, inspector, **detect studio**
- `js/ai/report.js` — staged analysis + chat-style streaming; sends the inspector's typed question to the live endpoint. No fake fallback.
- `api/report.js` — Vercel serverless function that proxies DeepSeek (deployed in the `thermosight-ai` project)
- `public/images/` — real survey imagery from the project documents; `*-original.webp` are the original renders, aligned to one aspect ratio; real coordinates redacted
- `vendor/` — local HEIC decoding and EXIF libraries, so uploaded images stay in the browser

Modules use native ES Modules. Every dependency is injected at construction time.

## Live demo

- **Frontend (GitHub Pages):** https://bugdealer996.github.io/Infrared/ — this is the page to present.
- **AI service (Vercel):** the single `/api/report` function in the `thermosight-ai` project, with `DEEPSEEK_API_KEY` configured. The GitHub page calls it through `window.THERMO_API_URL`; CORS is enabled.

Everything except the final AI call is client-side. The uploaded image never leaves the browser.

## Run locally

```bash
cd web
python3 -m http.server 8000
```

Open `http://localhost:8000`. Everything except **Run AI analysis** works locally. The AI button needs the live endpoint (see Deploy); when it is unreachable the page shows an explicit error. There is no fake or local report fallback.

## The Detect section (upload → box defects)

- The uploaded image never leaves the browser. It is decoded to a canvas, downsampled into cells, and each cell's temperature is estimated by inverting the ironbow palette.
- Cells colder than the frame median beyond the sensitivity threshold are flood-filled into connected regions. Each region becomes a YOLO-style labelled box: Suspected seepage / Crack / piping / Possible moisture / Environmental.
- GPS, when present in EXIF or HEIC metadata, is decoded locally and shown as map links only. No metadata is uploaded.
- `Use detected regions ↗` in the intelligence section copies these findings into the question box so the LLM can reason over your own image.
- Uploading an image is optional. With no upload, the AI still analyses the built-in demo zones; uploading only adds your own findings to the question.
- This is a transparent heuristic, **not** a trained YOLO model and **not** raw radiometric data. Findings require engineer verification.

## Deploy (GitHub frontend + one Vercel AI service)

The frontend lives on `BugDealer996/Infrared` GitHub Pages. GitHub Pages serves static files only, so the AI function runs as one Vercel serverless function in the `thermosight-ai` project.

1. Keep the repository pushed to `BugDealer996/Infrared`; GitHub Pages publishes the root `index.html`.
2. In Vercel, import this repository into the `thermosight-ai` project (Root Directory `.`, Framework Preset **Other**, Build Command empty, Output Directory `.`). `vercel.json` sets `maxDuration: 60` for `api/report.js`.
3. Project → **Settings → Environment Variables** → add:
   ```
   DEEPSEEK_API_KEY = sk-...your key
   ```
   Apply it to **Production** (and Preview if you want PR previews to work). Never put the key in code, `index.html`, or git.
4. Redeploy. Note the deployment URL — for example `https://thermosight-ai.vercel.app`. This is the **only** AI service the frontend calls.
5. Present https://bugdealer996.github.io/Infrared/. Scroll to **The intelligence**, type a question (or click `Use detected regions ↗`), press **Run AI analysis**.

No `window.THERMO_API_URL` is needed only when the site itself is served from the same Vercel domain. On GitHub Pages it is already set in `index.html`:

```html
<script>
  window.THERMO_API_URL = 'https://thermosight-ai.vercel.app/api/report';
  window.THERMO_API_URLS = [window.THERMO_API_URL];
</script>
```

CORS is allowed by the function.

### Verify the endpoint

```bash
curl -X POST https://thermosight-ai.vercel.app/api/report \
  -H 'Content-Type: application/json' \
  -d '{"anomalies":[{"id":"A1","type":"Suspected seepage","delta":"-2.8 C"}],"prompt":"Is this active leakage?"}'
```

A 200 with a `blocks` array means it is live.

### What the error codes mean

| Code | Cause | Fix |
| --- | --- | --- |
| `405` | Static host without a configured API URL | Keep the GitHub page and its `window.THERMO_API_URL` pointing at the Vercel function |
| `503` | `DEEPSEEK_API_KEY` missing in Vercel | Add the env var in Vercel → Settings → Environment Variables, then redeploy |
| `502` | DeepSeek rejected the request (bad key / no balance / upstream error) | Check the key and balance at platform.deepseek.com |
| `504` | DeepSeek took too long to respond | Try again, shorten the question, or check Vercel Runtime Logs |
| `500` | Function threw an exception | Check Vercel → Deployments → Functions → Runtime Logs |

## Notes on data

- Coordinates on the demo page (`30.27413, 112.39052` area) are **fictional**, in China so WGS84 → GCJ-02 → BD-09 conversion produces meaningful results.
- The thermal and visible-light images (`*-original.webp`) are original renders from the project documents, aligned to 750×455. Real coordinates are redacted; do not restore them in a public repo.
- No database. Everything is static except the LLM proxy.
- The probe readout inverts the thermal palette from the rendered image — an estimate, **not** a decoded radiometric value. Replace with DJI R-JPEG/TIFF decoding for real per-pixel °C; see `js/core/temperature-source.js` for the swap point.
