# V4 Measure prototypes

Two design prototypes of the Measure page, kept apart from the application. `npm run build` does not include this folder, and nothing in `frontend/src` imports it. To remove the prototypes, delete `frontend/prototypes/v4-measure` and `docs/images/v4-prototypes`.

Design rationale and comparison: [`docs/V4_M1_DESIGN_EXPLORATION.md`](../../../docs/V4_M1_DESIGN_EXPLORATION.md).

## Run

From the repository root, start the measurement API (optional; without it the prototypes replay recorded results):

```bash
python -m uvicorn aereo.api:app --host 127.0.0.1 --port 18130
```

In a second terminal:

```bash
cd frontend
npm ci
npx vite --config prototypes/v4-measure/vite.config.js --port 5180
```

- Concept A: `http://localhost:5180/concept-a/`
- Concept B: `http://localhost:5180/concept-b/`

Add `?state=empty` for the upload view, `?file=mixed` or `?file=square` for the other samples, and `?data=recorded` to ignore a running API.

To build one concept as a single HTML file, in `frontend/dist/v4-prototypes`:

```bash
PROTOTYPE=concept-a npx vite build --config prototypes/v4-measure/vite.config.js
```

## Check

With both servers running, from this folder. Both scripts need Playwright, which is not a project dependency.

```bash
node tools/verify.cjs
```

```bash
node tools/capture.cjs OUTPUT_FOLDER
```

## Data

| Data | What it is |
|---|---|
| `fixtures/nugu-command-area.geojson` | **Prototype fixture, not a survey.** 56 features. The shapes are real, from Overture Maps release 2026-12-16.0. Names such as "Tank near Hadya" are derived from the nearest place. One parcel is deliberately invalid, to show how a failure looks. |
| `fixtures/recorded-*.json` | Responses recorded from this repository's own API for three files. The interface labels them "Recorded API results". |
| `fixtures/basemap-*.json` | Roads, water, land cover, buildings and places from Overture Maps |
| `fixtures/relief-*.webp` and contours | Derived from AWS Terrain Tiles |

The base map covers only the two sample areas. A file from anywhere else is drawn on a plain sheet. Map data © OpenStreetMap contributors (ODbL), Overture Maps Foundation. Fonts are under the SIL Open Font License; see `fonts/`.

`tools/fetch_overture.py`, `build_terrain.py` and `build_fixtures.py` rebuild the fixtures, in that order.
