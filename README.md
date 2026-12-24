# Jonathan Zirkle · Engineering Portfolio

The structural steel connection is the landing exhibit. The four assembly exhibits support component selection, isolation, exploded views, and projected annotations. Their inspectors and material schedules use the same component records as the renderer. The house sampler displays four seeded GLBs with downloadable models and recipes. All five exhibits support touch orbit and pinch zoom.

## Run locally

Use Node.js 22.24.0, then run `npm ci` and `npm run dev`. Open the URL printed by Vite. `npm test` exercises the models and `npm run build` produces a standalone static site in `dist/`. The build prerenders the homepage, profile, case studies, and GOLEM, and publishes the source files linked from the case studies.

```sh
docker build -t jz-portfolio .
docker run --rm -p 8080:8080 jz-portfolio
```

## Engineering assumptions

- The assembly exhibits display imperial units and calculate geometry and material quantities in SI. The truss span adjusts in 1 ft increments and the steel beam length in 6 in increments. The house sampler displays footprints in metres.
- Steel section calculations use rectangular webs and flanges, gross geometry, and a density of about 490.1 lb/ft³. Beam inertia uses the centroidal axes of the idealized I-section. Bolt holes, rolled fillets, and coatings are omitted. Each repeated bolt assembly includes its simplified shaft, head, and nut.
- The weld callout indicates the positive-Z plate face and follows the projected weld line and viewing side. Geometry and quantities are for this illustrative connection.
- The light-gauge truss uses a 5:12 pitch and a 12 in horizontal overhang at each eave. The top chords have plumb cuts at the ridge and eaves, and the bottom chord has planar cuts against the top chords at the heels. The model includes nested channel webs and simplified self-drilling screws. Threads and hole deductions are omitted from the gross quantities.
- BOM rows group occurrences by designation and material. Material schedules aggregate gross modeled volume multiplied by the density defined in `src/engineering/model.ts`.

## House sampler

The exhibit adapts the supplied Switz house sampler exports, which were built with Andrew Gonzales’s Coastal Building Generator. To reproduce the adapted GLBs and recipe manifest in `public/house-sampler/`, run `node scripts/modernize-house-sampler.mjs /path/to/extracted/house-sampler/site`. The input directory contains the original `houses.json` and `models/`. The published manifest records the original generator settings and the modernized design values.

## GOLEM telemetry

The default build runs a deterministic simulation in the browser. To enable the optional read-only live tab, set `VITE_TELEMETRY_URL` to a same-origin route such as `/telemetry.json` at build time. For Docker, pass it as a build argument. Deploy the telemetry route separately and publish a payload containing only approved fields.

```json
{
  "runId": "example-001",
  "preset": "Pavilion + character",
  "generator": "procedural-v2",
  "seed": 42,
  "stage": 6,
  "workers": 3,
  "artifact": "P-501 / seed-42"
}
```

Use `stage` 0–5 for the current stage, or 6 for completion. The adapter performs a periodic GET without credentials. Keep private worker identifiers, infrastructure addresses, and secrets out of the published feed.
