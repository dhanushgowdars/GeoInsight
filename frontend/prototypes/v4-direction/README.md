# GeoInsight V4, round 2: Field and Relief

Two new visual directions for the primary workspace. They replace nothing: the application, the backend and the rejected round 1 prototypes are unchanged. No direction has been chosen.

| | Field | Relief |
|---|---|---|
| Mood | Light, a drawn map beside a quiet page | Dark, raised satellite terrain across the whole screen |
| Type | Newsreader for names, Host Grotesk for controls and data | Mona Sans, widened for headings and figures |
| Navigation | Resizable column that opens and closes | Map caption, west to east strip, resizable details panel |
| The difference | A square or line of ground at its true size, with a 1.7 m person | The digits that differ, and the length of each stem in the strip |
| Phone | Cards you swipe choose what the map shows | Caption and strip over the terrain, with a pull-up sheet |

## Run

Start the measurement API from the repository root, in its own terminal:

```bash
python -m uvicorn aereo.api:app --host 127.0.0.1 --port 18130
```

Then, in a second terminal:

```bash
cd frontend/prototypes/v4-direction
npm ci
npm run dev
```

Open `http://localhost:5190`. Without the API, the samples use recorded responses, labelled "Recorded result", and your own files cannot be measured. Add `?data=recorded` to force this.

Shortcuts: `⌘K` or `Ctrl K` for commands, `/` to search, arrow keys to move between features, `Esc` to step back, `D` to colour by difference, `[` for Field's column, `I` for Relief's details, `F` to lay Relief's terrain flat.

## Data

- Measurements come from the existing API. The Nugu sample is a demonstration survey, with one parcel left invalid on purpose.
- The ground covers only the sample areas. A file from elsewhere is drawn on a plain background.
- Relief raises the terrain 1.7 times its real height by default. This changes the picture, not the measurements.
- Only Measure is designed. Other tools appear in the menu, disabled.

## Checks

With the dev server and API running:

```bash
node tools/verify.cjs http://localhost:5190 field
node tools/verify.cjs http://localhost:5190 relief
node tools/audit.cjs http://localhost:5190
```

These need Playwright with Chromium. The audit covers text on plain backgrounds; text over the map was judged by eye.

## Packages and licences

This folder has its own `package.json`. Nothing was added to the application. Using these packages in the application needs separate approval.

MapLibre GL JS (BSD-3-Clause), Base UI, cmdk and Phosphor Icons (MIT). Fonts are under the SIL Open Font License, with licence files in `fonts/`. No component was copied from 21st.dev or React Bits.

Contains modified Copernicus Sentinel data 2025. Map data © OpenStreetMap contributors, Overture Maps Foundation. Heights: AWS Terrain Tiles. `tools/build_ground.py` rebuilds the imagery and heights.
