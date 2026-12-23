import { ArrowDownToLine, ArrowUpRight, ChevronDown, GitFork, Link, Mail } from 'lucide-react'
import { linkedInUrl, specialization } from './site.ts'

const experience = [
  {
    company: 'Frazier Industrial Company',
    role: 'Senior Project Designer, AS/RS Engineering',
    dates: '2026–present',
    highlights: [
      'Built ingestion pipelines that normalize legacy CAD into canonical engineering data with source provenance, then feed documentation and 3D model generation.',
      'Moved a core AutoCAD drawing traversal from opening documents programmatically to reading their side databases. Runtime dropped from about 77 seconds to 54 milliseconds, enabling bulk ingestion and workflows that interoperate with drawings people are still editing.',
      'Built geometry and visualization workflows supporting about 250,000 components and established about 3,900 automated tests.',
    ],
    link: './case-studies.html#performance',
    linkLabel: 'Engineering data case study',
  },
  {
    company: 'BAMCO Inc.',
    role: 'Engineering Detailer',
    dates: '2022–2026',
    highlights: [
      'Automated repetitive CAD operations, reducing that work by approximately 85–90%.',
      'Translated façade assembly constraints into coordinated fabrication and installation drawings.',
    ],
    link: './#exhibits/facade',
    linkLabel: 'Explore the façade exhibit',
  },
  {
    company: 'American Panel Tec',
    role: 'Truss Estimator / Designer',
    dates: '2015–2022',
    highlights: [
      'Developed manufacturable cold-formed steel framing from geometric constraints, engineering requirements, and fabrication specifications.',
      'Coordinated framing information across estimating, manufacturing, and construction.',
    ],
    link: './#exhibits/trusses',
    linkLabel: 'Explore the light-gauge truss exhibit',
  },
]

export default function Profile() {
  return <main className="page-shell secondary-page" id="main-content" tabIndex={-1}>
    <section className="secondary-heading">
      <h1>Jonathan Zirkle</h1>
      <p>{specialization}</p>
    </section>
    <div className="profile-layout">
      <section id="experience" aria-labelledby="experience-title">
        <h2 id="experience-title">Professional experience</h2>
        <ol className="career-timeline">{experience.map((entry, index) => <li key={entry.company}>
          <details className="content-panel career-entry" open={index === 0}>
            <summary>
              <span className="career-entry-title">
                <span className="career-dates">{entry.dates}</span>
                <strong>{entry.company}</strong>
                <span className="career-role">{entry.role}</span>
              </span>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="career-entry-body">
              <ul>{entry.highlights.map(highlight => <li key={highlight}>{highlight}</li>)}</ul>
              <a className="secondary-link" href={entry.link}>{entry.linkLabel} <ArrowUpRight size={14} /></a>
            </div>
          </details>
        </li>)}</ol>
        <section className="content-panel profile-card independent-project">
          <h2>Independent infrastructure engineering</h2>
          <p>I’m building a self-hosted Linux worker pool for distributed procedural generation and agent workflows.</p>
          <a className="secondary-link" href="./golem.html">Explore the GOLEM simulation <ArrowUpRight size={14} /></a>
        </section>
      </section>
      <aside className="content-panel profile-card">
        <h2>Résumé &amp; contact</h2>
        <p>New Jersey · Remote</p>
        <a className="button-primary" href="./Jonathan_Zirkle_AI_Infrastructure.pdf" download="Jonathan_Zirkle_Resume.pdf"><ArrowDownToLine size={16} /> Download résumé</a>
        <a className="contact-link" href="mailto:jonzirk@gmail.com"><Mail size={18} /><span>jonzirk@gmail.com</span><ArrowUpRight size={15} /></a>
        <a className="contact-link" href={linkedInUrl}><Link size={18} /><span>LinkedIn</span><ArrowUpRight size={15} /></a>
        <a className="contact-link" href="https://github.com/jonzirk76"><GitFork size={18} /><span>GitHub</span><ArrowUpRight size={15} /></a>
        <h3>Education</h3>
        <p>Rutgers University · B.S. Mechanical Engineering, 2015</p>
      </aside>
    </div>
  </main>
}
