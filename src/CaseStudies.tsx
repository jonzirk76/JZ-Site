import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'

const studies = [
  {
    title: 'Engineering data and geometry', link: '#exhibits/steel', demo: 'Inspect the steel connection',
    problem: 'Legacy CAD and downstream applications need to agree on component identity, geometry, quantities, and source provenance.',
    architecture: 'An ingestion pipeline normalizes source records into a canonical representation. Deterministic compilers transform those records into documentation and interactive models.',
    decisions: 'Keep source provenance and stable part identifiers in the canonical record. Calculate properties and schedules before the rendering layer consumes the geometry.',
    constraints: 'Preserve engineering conventions as records move between tools. The public demonstration uses an original assembly with idealized sections and illustrative weld geometry.',
    validation: 'Engineering rules and geometric invariants are backed by automated regression checks and technical review. This demo checks section area, part counts, and mass totals.',
    outcomes: 'Résumé figures include approximately 250,000 physical components, 3,900 automated tests, and a core traversal reduced from 77 seconds to 54 milliseconds. These describe professional work.',
  },
  {
    title: 'Parametric detailing', link: '#exhibits/facade', demo: 'Regenerate the facade assembly',
    problem: 'Manual geometry updates can leave schedules and documentation out of sync when a dimension changes.',
    architecture: 'Generation parameters feed typed components, which supply geometry, material quantity, and identifiers to the viewer and inspector.',
    decisions: 'Model folded cassette faces and returns explicitly. Generate rails and clips from bay extents so the subframe follows a change in panel count.',
    constraints: 'The demonstration models an original envelope segment with fixed joints. Its quantities are gross geometric estimates.',
    validation: 'Check deterministic output and verify that each bay change updates cassettes, rails, and carrier clips together.',
    outcomes: 'Each additional demo bay yields three cassettes, one rail, and three clips. Separately, résumé-reported professional CAD automation reduced repetitive operations by approximately 85–90%.',
  },
  {
    title: 'Distributed generation', link: '#golem', demo: 'Run the GOLEM simulation',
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
      <article className="content-panel study-panel"><div className="panel-heading"><h2>{study.title}</h2><a className="button-primary" href={study.link}>{study.demo} <ArrowUpRight size={16} /></a></div><div className="study-sections">{sections.map(([key, label]) => <section key={key}><h3>{label}</h3><p>{study[key]}</p></section>)}</div></article>
    </div>
  </main>
}
