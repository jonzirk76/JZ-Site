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
- B-01 and C-01 are exhibit part marks for idealized I-sections with rectangular webs and flanges. Their section properties use the centroidal axes and their mass uses 7,850 kg/m³ (about 490.1 lb/ft³). Standard AISC W-shape designations encode nominal depth and nominal weight per foot. [AISC shape designation conventions](https://www.aisc.org/globalassets/aisc/manual/v15.0-shapes-database/naming-convention-for-structural-steel-products-for-use-in-electronic-data-interchange-edi.pdf)
- The shear tab meets the column flange and laps the beam web. Four 1⅛ in bolt shanks span the plate and web. A single ¼ in by 10 in fillet bead sits on the positive-Z plate face, 10¼ in from the bolt line. Bolt heads, nuts, and anchor rods are schematic. Connection capacity and foundation anchorage are outside the exhibit’s geometry and quantity scope. [AISC Steel Construction Manual](https://www.aisc.org/aisc/publications/steel-construction-manual/)
- The light-gauge truss defaults to a 5:12 pitch, adjustable from 4:12 to 6:12. Square-cut C-channels open downward at the top and upward at the bottom. Their 1 9/16 in clear openings receive the 1½ in square tubes. Zigzag bracing ends at each vertical heel. Two C-shaped sleeves fit into the top chord ends and pivot on a shared pin. The center socket opens downward to receive the king post.
- BOM rows group occurrences by part mark and material. Mass uses gross modeled volume multiplied by the density in `src/engineering/model.ts`, before any deductions for fastener holes or threads. Facade rails and rack members use solid envelopes, so the schedules report masses for the model geometry.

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
