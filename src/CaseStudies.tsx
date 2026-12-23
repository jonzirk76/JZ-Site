import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

const studies = [
  {
    title: 'Engineering data and geometry', link: './#exhibits/steel', demo: 'Inspect the steel connection',
    problem: 'Legacy CAD and downstream applications need to agree on component identity, geometry, quantities, and source provenance.',
    architecture: 'An ingestion pipeline normalizes source records into a canonical representation. Deterministic compilers transform those records into documentation and interactive models.',
    decisions: 'For ingestion, traverse drawing data in an AutoCAD side database instead of opening each drawing as an editor document. Keep source provenance and stable part identifiers in the canonical record so downstream tools can trace generated output back to its inputs.',
    constraints: 'Preserve engineering conventions as records move between tools. The public demonstration uses an original assembly with idealized sections and illustrative weld geometry.',
    validation: 'Engineering rules and geometric invariants are backed by automated regression checks and technical review. This demo checks section area, part counts, and mass totals.',
    outcomes: 'At Frazier Industrial Company, side-database traversal brought a core .NET drawing operation from about 77 seconds to 54 milliseconds, a roughly 1,426× speedup. That made bulk ingestion and interoperability with in-progress drawings possible. The engineering workflows supported about 250,000 physical components and had about 3,900 automated tests.',
  },
  {
    title: 'Parametric detailing', link: './#exhibits/facade', demo: 'Regenerate the facade assembly',
    problem: 'Manual geometry updates can leave schedules and documentation out of sync when a dimension changes.',
    architecture: 'Generation parameters feed typed components, which supply geometry, material quantity, and identifiers to the viewer and inspector.',
    decisions: 'Model folded cassette faces and returns explicitly. Generate rails and clips from bay extents so the subframe follows a change in panel count.',
    constraints: 'The demonstration models an original envelope segment with fixed joints. Its quantities are gross geometric estimates.',
    validation: 'Check deterministic output and verify that each bay change updates cassettes, rails, and carrier clips together.',
    outcomes: 'Each additional demo bay yields three cassettes, one rail, and three clips. Separately, résumé-reported professional CAD automation reduced repetitive operations by approximately 85–90%.',
  },
  {
    title: 'Distributed generation', link: './golem.html', demo: 'Run the GOLEM simulation',
    problem: 'Concurrent generators need a way to share worker capacity and produce traceable results.',
    architecture: 'A versioned job enters a scheduler, runs in a container on a worker node, passes validation, and lands in artifact storage with generator provenance.',
    decisions: 'Track seed and generator identity with every job. Keep the public demonstration interactive through a local simulation with a separately configured read-only adapter.',
    constraints: 'Workers may differ in capacity and availability. The public interface works on a static deployment without access to private infrastructure.',
    validation: 'The demo exercises the full stage sequence. Validation considers artifact structure, geometry invariants, and metadata before publication.',
    outcomes: 'The simulation traces one workload through six stages and illustrates a three-worker pool. These figures are simulation inputs and outputs.',
  },
]

const sections = [['problem', 'Problem definition'], ['architecture', 'System architecture'], ['decisions', 'Implementation decisions'], ['constraints', 'Engineering constraints'], ['validation', 'Validation & testing'], ['outcomes', 'Quantitative outcomes']] as const

export default function CaseStudies() {
  const [active, setActive] = useState(0)
  const study = studies[active]
  return <main className="page-shell secondary-page" id="main-content" tabIndex={-1}>
    <section className="secondary-heading"><div className="section-kicker"><span /> TECHNICAL CASE STUDIES</div><h1>Engineering decisions.</h1><p>Explore the constraints, architecture, and validation behind the demonstrations.</p></section>
    <div className="study-layout"><nav aria-label="Choose a case study" className="study-nav">{studies.map((item, index) => <button type="button" key={item.title} aria-pressed={index === active} onClick={() => setActive(index)}>{item.title}<ArrowUpRight size={15} /></button>)}</nav>
      <section className="content-panel study-panel"><div className="panel-heading"><h2>{study.title}</h2><a className="button-primary" href={study.link}>{study.demo} <ArrowUpRight size={16} /></a></div><div className="study-sections">{sections.map(([key, label]) => <section key={key}><h3>{label}</h3><p>{study[key]}</p></section>)}</div></section>
    </div>

    <section className="architecture" aria-labelledby="architecture-title">
      <h2 id="architecture-title">Technical architecture</h2>
      <article className="content-panel architecture-article" id="performance">
        <h3>Traversing AutoCAD drawings through side databases</h3>
        <p>The original .NET workflow programmatically opened AutoCAD drawings as editor documents before it could traverse them. I moved the traversal to a side database, which gives the ingestion code access to drawing data without opening that drawing in an editor window. A core operation went from about 77 seconds to 54 milliseconds, roughly 1,426× faster.</p>
        <p>The change made bulk ingestion practical and let the software interoperate with drawings that people were still editing. Once drawing records are ingested, the pipeline normalizes them into a canonical model with source provenance. Documentation and geometry generators consume that model through their own downstream representations.</p>
      </article>
      <article className="content-panel architecture-article" id="model">
        <h3>One engineering model for geometry and quantities</h3>
        <p>In the public workbench, each generated component has a stable identifier, material, geometry, and inspector properties. For the light-gauge truss, a span change recomputes the chord cuts, web ends, and screw positions. The viewer renders the resulting solids, while the schedule calculates gross mass from the same solids and groups fasteners by designation.</p>
        <p>The tests check that regeneration is deterministic, component identifiers are unique, and the mass rollups agree. Because the bill of materials is computed from the model, a change to a channel profile or its fasteners carries through to the schedule.</p>
        <div className="article-links">
          <a className="secondary-link" href="./source/model.ts.txt">Model &amp; quantity code <ArrowUpRight size={14} /></a>
          <a className="secondary-link" href="./source/exhibits.ts.txt">Exhibit generators <ArrowUpRight size={14} /></a>
          <a className="secondary-link" href="./source/model.test.ts.txt">Model tests <ArrowUpRight size={14} /></a>
        </div>
      </article>
      <article className="content-panel architecture-article" id="generation">
        <h3>Reproducing a generation job from its inputs</h3>
        <p>To reproduce an artifact, a run needs the workload preset and generator version as well as the seed. The procedural exhibit turns that seed into a deterministic sequence used to size the pavilion ribs and character. Keeping the inputs with the artifact makes it possible to rerun a job with the same generator and compare the results.</p>
        <p>The GOLEM simulation follows a job from orchestration and scheduling through container execution, validation, and storage. The optional telemetry adapter accepts a same-origin status snapshot, checks the stage and run metadata, and presents progress in the same viewer. The demo simulates the worker pool in the browser.</p>
        <div className="article-links">
          <a className="secondary-link" href="./golem.html">Run the GOLEM simulation <ArrowUpRight size={14} /></a>
          <a className="secondary-link" href="./#exhibits/procedural">Try the seeded generator <ArrowUpRight size={14} /></a>
          <a className="secondary-link" href="./source/telemetry.ts.txt">Telemetry adapter code <ArrowUpRight size={14} /></a>
        </div>
      </article>
    </section>
  </main>
}
