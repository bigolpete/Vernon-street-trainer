# Vernon Street Trainer

A personal street and address map quiz for the Village of Vernon in Waukesha County, Wisconsin.
A street name (or address) is shown and you click it on a map with no street names. After each guess
the street is highlighted, names appear, and the app shows how far off the click was, which street
was actually clicked, and the street's address ranges.

**Personal practice aid only. Not affiliated with any government agency or department, and not for
navigation.** Map data may be out of date or wrong. Provided as is, with no warranty.

## Running it
Open `index.html` directly in your browser, or serve the folder locally with any static web server.
Everything except the optional Satellite view works offline (Leaflet is bundled in `vendor/`).

## Data sources and licenses
| Data | Source | License |
|---|---|---|
| Roads, street names, water, parks, rail | [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| Building footprints | Microsoft US Building Footprints, via the Waukesha County "Structures" layer | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| Village limits, zone boundaries, address points, supplemental centerlines | Waukesha County GIS public map services | Public data, no warranty |
| Satellite imagery (optional view) | USGS The National Map (USDA NAIP) | Public domain |
| Map library | [Leaflet](https://leafletjs.com) | BSD 2-Clause (notice kept in `vendor/leaflet`) |

The generated files in `data/` that are built from OpenStreetMap and the building footprints are a
derived database and are made available under the **ODbL 1.0**. Street-name labels after a guess
are drawn by the app from the OpenStreetMap names, not from third-party map tiles.

## Files
| File | What it is |
|---|---|
| `data/streets.csv` | **The street list. Edit this** (Excel works). One row per street. |
| `data/districts.js` | Zone areas (Waukesha County GIS `VEF01`–`VEF04` boundaries). |
| `data/streets.js`, `data/network.js`, `data/boundary.js` | Generated. Don't edit by hand. |
| `tools/fetch-osm.mjs` | Re-downloads village limits, road geometry, and zone polygons. |
| `tools/fetch-addresses.mjs` | Re-downloads Village of Vernon (`VERN_V`) address points. |
| `tools/fetch-buildings.mjs` | Re-downloads building footprints from Waukesha County GIS. |
| `tools/build-data.mjs` | Rebuilds the generated files from `streets.csv` and `raw/`. |

## Updating the street list
`data/streets.csv` columns:

| Column | Example | Notes |
|---|---|---|
| `name` | `National Ave` | Shown in the game. Abbreviations are fine. Matched to the map automatically. |
| `category` | `Primary` | `Primary`, `Secondary`, `Tertiary` or `Dead end`. Tertiary courts, circles and one-way-in streets become `Dead end` automatically. |
| `secondary_for` | `Zone 1 (NE)\|Zone 3 (SE)` | Optional. Secondary streets only: zones whose list has it. Blank = every zone it runs through. |
| `district` | `Zone 1 (NE)` or `Zone 1 (NE)\|Zone 2 (NW)` | Optional. Blank = worked out from the map. |
| `blocks` | `S63W22800-S63W22999` | Optional address range override; `;` between ranges. |
| `map_name` | `National Avenue` | Optional. Use when the name doesn't match the map, or to combine pieces. |
| `notes` | `County Hwy ES` | Optional, shown after the guess. |

Then run:
```
node tools/build-data.mjs
```
It lists any street it couldn't find on the map. Fill in `map_name` for those.

## Address mode
The "Up the stakes" checkbox asks for exact addresses (e.g. *S63W22985 Townline Rd*) instead of
streets. Addresses come from the Waukesha County NG911 Site Address points for the Village of Vernon
(`VERN_V`, unit/suite records skipped). A guess counts if it is within the chosen distance of the
address point, on the address's own building, **or** on the right street within that distance of the
spot directly in front of the address. Distances: Easy 250 m (default), Normal 125 m, Strict 75 m.
Street questions (address mode off) always accept clicks within 75 m of the road.

To skip an address (a shed or lot with no real building), add it to `data/skip-addresses.txt`, one
per line, written the way the game shows it, then rebuild.
