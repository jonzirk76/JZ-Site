import { ArrowRight, ArrowUpRight } from 'lucide-react'

export default function CaseStudies() {
  return <main className="page-shell secondary-page case-studies" id="main-content" tabIndex={-1}>
    <header className="secondary-heading">
      <h1>Engineering case studies</h1>
    </header>

    <article className="content-panel featured-study" id="performance" aria-labelledby="traversal-title">
      <div className="featured-study-content">
        <p className="section-kicker"><span /> FRAZIER INDUSTRIAL COMPANY</p>
        <h2 id="traversal-title">Native AutoCAD drawing traversal</h2>
        <p className="study-lead">I enabled bulk ingestion of AutoCAD drawing sets and orchestrated agents that edit production drawings through an agentic toolchain.</p>
        <p>The original .NET workflow opened each drawing as an editor document before it could traverse the drawing data. I moved traversal into AutoCAD’s side databases, so the pipeline could read drawing records without opening an editor window for each file.</p>
        <p>The change also let engineering software work with drawings that people were still editing. Ingested records feed a common model that retains source provenance, so downstream tools can trace generated documentation and 3D geometry back to the drawing data.</p>
        <a className="secondary-link" href="./profile.html#experience">View professional experience <ArrowRight size={15} aria-hidden="true" /></a>
      </div>
      <div className="traversal-benchmark">
        <h3>Core traversal benchmark</h3>
        <p className="benchmark-speedup"><strong>~1,426×</strong> faster</p>
        <dl>
          <div><dt>Editor document</dt><dd>~77 s</dd></div>
          <div><dt>Side database</dt><dd>54 ms</dd></div>
        </dl>
      </div>
    </article>

    <section className="related-studies" aria-labelledby="related-studies-title">
      <h2 id="related-studies-title">Interactive case studies</h2>
      <div className="study-grid">
        <article className="content-panel study-card" id="model">
          <h3>Parametric detailing and quantities</h3>
          <p>Each component in the workbench carries a stable identifier, geometry, and material. An added facade bay generates three cassettes, a rail, and three carrier clips. Changing the truss span recalculates chord cuts, web ends, and screw positions.</p>
          <p>The viewer and bill of materials use the same model. Automated tests check repeatable generation, part counts, connections, and mass totals.</p>
          <a className="button-primary" href="./#exhibits/facade">Regenerate the facade assembly <ArrowUpRight size={15} aria-hidden="true" /></a>
          <div className="article-links">
            <a className="secondary-link" href="./#exhibits/steel">Inspect the steel connection <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a className="secondary-link" href="./source/model.ts.txt">Model &amp; quantity code <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a className="secondary-link" href="./source/exhibits.ts.txt">Exhibit generators <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a className="secondary-link" href="./source/model.test.ts.txt">Model tests <ArrowUpRight size={14} aria-hidden="true" /></a>
          </div>
        </article>
        <article className="content-panel study-card" id="generation">
          <h3>Reproducible distributed generation</h3>
          <p>GOLEM records the workload preset, generator version, and seed so an artifact can be regenerated from the same inputs. Jobs move through scheduling, container execution, validation, and artifact storage.</p>
          <p>The browser simulation traces one job across a three-worker pool. An optional same-origin telemetry adapter validates status snapshots and displays their progress in the same viewer.</p>
          <a className="button-primary" href="./golem.html">Run the GOLEM simulation <ArrowUpRight size={15} aria-hidden="true" /></a>
          <div className="article-links">
            <a className="secondary-link" href="./#exhibits/procedural">Explore the seeded houses <ArrowUpRight size={14} aria-hidden="true" /></a>
            <a className="secondary-link" href="./source/telemetry.ts.txt">Telemetry adapter code <ArrowUpRight size={14} aria-hidden="true" /></a>
          </div>
        </article>
      </div>
    </section>
  </main>
}
