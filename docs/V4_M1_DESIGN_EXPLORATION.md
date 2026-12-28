# GeoInsight V4, milestone M1: Measure design exploration

Status: **ready for owner approval (checkpoint 2).** No design has been chosen and the application is unchanged. Roadmap: [`V4_FRONTEND_ROADMAP.md`](V4_FRONTEND_ROADMAP.md).

| | Concept A: Cartographic Instrument | Concept B: Spatial Intelligence Studio |
|---|---|---|
| Idea | A survey sheet you can operate | A map that explains its own results |
| Interactive preview | [Open A](https://claude.ai/artifact/RwLfnuGMaC25GUcL1FFLZq) | [Open B](https://claude.ai/artifact/7tGbVDfbp8Ffnifabdt3yf) |

The previews are private to the owner's Claude account and replay recorded API results, so they open the three samples but cannot measure a new file. To upload your own, [run the prototypes locally](../frontend/prototypes/v4-measure/README.md).

## The concepts

### A: Cartographic Instrument

![Concept A with a selected reservoir](images/v4-prototypes/concept-a-1536x864-selected.webp)

- Layers, map, table, inspector and file record are all visible at once, so selecting never hides anything.
- The map frame is a working instrument: its UTM or degree marks follow the map, and ticks on the edges follow the cursor.
- The file record is set like the title block of an engineering drawing: coordinate systems, counts, fingerprint and downloads.
- One pink, the colour of surveyor's flagging tape, always means "selected" and nothing else.
- A small scale shows where the selected feature's difference falls among all the others.

### B: Spatial Intelligence Studio

![Concept B overview](images/v4-prototypes/concept-b-1536x864-overview.webp)

- The left column opens with what the file says in plain sentences. Pointing at a finding highlights its features; clicking opens or frames them.
- The chart shares the map's horizontal axis, so each dot sits directly below its feature. It shows that the gap between planar and geodesic shrinks from west to east, along the curve expected from the UTM projection.
- Each feature is drawn with its difference at the same scale. For the 9.83 km² reservoir, the whole difference is a square 43 m wide.
- The table is a wider mode of the same column, with outline thumbnails.

Neither chart invents data: every value comes from the API. The dashed "expected" lines are the published UTM scale formula.

## Side by side

| | A | B |
|---|---|---|
| Best for | Surveyors, repeated work, large files | Reviewers, clients, first-time visitors |
| First thing you read | The map and exact values | A sentence about the result |
| Map area at 1536 × 864 | Smaller; frame, table and side panels share the space | Larger; about two-thirds of the width |
| Table with inspector | Together | Table or inspector, one click apart |
| Planar and geodesic | Two columns, plus a scale | Two rows, a sentence, a drawing and a chart |
| Map tools | Coordinates, scale ratio, scale bar, UTM or degrees | None of these yet |
| Phone | Four tabs; the table scrolls sideways | Three tabs; the table fits, without the geodesic column |
| Main risk | Dense for a first visit | Every analysis page needs its own well-written findings |

| Phone, A | Phone, B |
|---|---|
| ![Concept A on a phone](images/v4-prototypes/concept-a-390x844-selected.webp) | ![Concept B on a phone](images/v4-prototypes/concept-b-390x844-selected.webp) |

All 28 screenshots are in [`images/v4-prototypes`](images/v4-prototypes), at 1920 × 1080, 1536 × 864, 1366 × 768 and 390 × 844.

## Recommendation

**Concept B, with A's coordinate readout and scale bar added.** The owner decides.

- It is the stronger answer to what V4 set out to fix: V3 makes people scroll through numbers before they understand them.
- The map is larger, and the chart below it explains a question that a table only raises.
- Its column can hold Quality, Compare and Topology results without a new layout.

**Choose A instead if** most users will be surveyors working through large files every day. It shows more at once and needs fewer clicks. This recommendation is a design judgement; no users have tested either concept.

## Design decisions

| | A | B |
|---|---|---|
| Type | Barlow and Barlow Semi Condensed, related to road-sign lettering; narrow figures suit dense tables | Commissioner, with its flared style on headings only |
| Colours | Ink `#17324a`, sheet white, water `#1f6fa8`, selection pink `#b8145f`, failure rust `#a85200` | Petrol `#0d3b44`, white, water `#0f6b80`, selection marigold `#f5a400`, failure plum `#7d2150` |
| Shape | Square corners, ruled lines, no shadows | Small radii; shadows only on panels that float over the map |
| Map | Pale sheet, brown contours, hatched areas | Relief and land cover in green, solid features |
| Motion | The map jumps | The map flies for 0.6 s |

- Fonts were chosen from a rendered comparison of eight. All are self-hosted.
- Menus open in 0.18 s and the phone sheet in 0.42 s. Keyboard row changes do not animate. Reduced-motion settings are respected.
- **Components:** all are written for the prototypes, using React and Leaflet that the project already has. No dependency was added. 21st.dev and React Bits were blocked by the network and could not be inspected, so nothing from them is used.
- Light mode only, as approved.

## Research

These come from search summaries of official pages; not every page was read in full. Earlier findings are in [section 5 of the roadmap](V4_FRONTEND_ROADMAP.md#5-visual-design-research). The owner's reference, `shivammer.me`, was blocked by the network and could not be viewed.

| Finding | Source | Used in |
|---|---|---|
| Layers on the left, map in the centre | [Mapbox Studio](https://docs.mapbox.com/console-tools/studio/studio-interface/) | A |
| Summaries beside the map that filter it, and zoom-to on each layer | [CARTO widgets](https://docs.carto.com/carto-user-manual/maps/widgets), [CARTO layers](https://docs.carto.com/carto-user-manual/maps/layers) | B; zoom-to in both |
| QGIS shows ellipsoidal and flat values separately because people confused them | [QGIS changelog](https://changelog.qgis.org/en/entry/910) | Both |
| Details on hover, a legend that also controls the layers | [kepler.gl interactions](https://docs.kepler.gl/docs/user-guides/g-interactions), [map settings](https://docs.kepler.gl/docs/user-guides/m-map-settings) | B |
| Emphasise what matters, leave out the rest, let relief carry the terrain | [swisstopo](https://www.swisstopo.admin.ch/en/modernisation-of-the-national-maps-2001-2021) | Both maps |

OpenStreetMap, CARTO and Esri tiles were also blocked. The map is drawn instead from a local extract of [Overture Maps](https://docs.overturemaps.org/release-calendar/) and AWS Terrain Tiles, and covers only the sample areas. A map provider for the finished product still has to be chosen.

## Critique and changes

I reviewed the screenshots using Impeccable's guidance and cognitive-load checklist. This was a self-review, with no independent reviewer. Its automatic detector reported no issues in either concept.

| Problem seen | Change |
|---|---|
| The failed parcel was invisible on the map, because the API returns no outline for it | Both maps now mark the position named in the error message |
| On phones, the sheet covered the feature just selected | The map moves the feature above the sheet |
| On phones, the last table rows could not be reached with the sheet half open | The sheet's content now ends at the screen edge |
| On phones, B's error message was hidden behind the sheet, and its table was cut off | Message moved to the bottom; columns resized to fit |
| The sheet could not be dragged by its title | The whole header drags |
| "Next feature" lost keyboard focus after each press | Focus stays on the button |
| B opened a feature already scrolled down | It opens at the top |
| Terrain became a dark smudge when zoomed in | Relief fades out close up |
| In A, reservoirs and tanks looked the same in the layer list | Different fills |
| The Compare and Topology icons were almost identical | New Compare icon |

Still open:

- Both list seven layers at once, above the checklist's limit of four per group.
- A's phone table needs sideways scrolling.
- A's phone scale bar can overlap a place name.
- B has no scale bar or coordinate readout.

## Verification

Run on 28 December 2026 in Chromium.

| Check | Result |
|---|---|
| [`tools/verify.cjs`](../frontend/prototypes/v4-measure/tools/verify.cjs), both concepts, desktop and phone, live API | 89 of 89 passed |
| Existing frontend tests | 48 of 48 passed |
| Existing GeoInsight API tests | 182 of 182 passed |
| Lint and application build | Passed |
| PostGIS platform tests | Not run; no backend file changed |

The browser script covers a real upload, refused files, selection from map and table, keyboard control, search, sorting, layers, all four downloads, the recorded-data label and the phone sheet. It also checks for text contrast of at least 4.5:1, text of at least 12 px, touch targets of at least 44 px and no sideways page overflow. The contrast check excludes text drawn on the map.

Not tested: Safari, Firefox, real phones, screen readers, and files much larger than 56 features.
