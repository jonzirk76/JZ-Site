import { ArrowDownToLine, ArrowUpRight, GitFork, Mail } from 'lucide-react'
import resumeUrl from '../Jonathan_Zirkle_AI_Infrastructure.pdf?url'

export default function Profile() {
  return <main className="page-shell secondary-page" id="main-content" tabIndex={-1}>
    <section className="secondary-heading"><div className="section-kicker"><span /> ABOUT</div><h1>Jonathan Zirkle</h1><p>Software engineer working across AI infrastructure, distributed systems, and engineering automation.</p></section>
    <div className="profile-grid">
      <section className="content-panel profile-card"><div className="eyebrow">ENGINEERING BACKGROUND</div><h2>From physical systems to software</h2><p>I build software that takes complex engineering inputs and turns them into repeatable, testable workflows. My background spans structural framing, façade detailing, and automated storage systems. My current work includes canonical engineering data, geometry generation, automated validation, and distributed agent workflows.</p><p>Based in New Jersey · Remote</p><a className="button-primary" href={resumeUrl} download="Jonathan_Zirkle_Resume.pdf"><ArrowDownToLine size={16} /> Download résumé</a></section>
      <section className="content-panel profile-card"><div className="eyebrow">CONTACT</div><h2>Get in touch</h2><a className="contact-link" href="mailto:jonzirk@gmail.com"><Mail size={18} /><span>jonzirk@gmail.com</span><ArrowUpRight size={15} /></a><a className="contact-link" href="https://github.com/jonzirk76"><GitFork size={18} /><span>github.com/jonzirk76</span><ArrowUpRight size={15} /></a><h3>Education</h3><p>Rutgers University · B.S. Mechanical Engineering, 2015</p></section>
    </div>
  </main>
}
