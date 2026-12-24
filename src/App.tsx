import { useEffect, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, Box, Boxes, House, Mail, PanelsTopLeft, Triangle } from 'lucide-react'
import { exhibits } from './engineering/exhibits.ts'
import { HouseWorkbench, houseSampler } from './workbench/HouseWorkbench.tsx'
import { Workbench } from './workbench/Workbench.tsx'
import CaseStudies from './CaseStudies.tsx'
import Golem from './Golem.tsx'
import Profile from './Profile.tsx'
import { linkedInUrl, pages, specialization } from './site.ts'
import type { SitePage } from './site.ts'

const exhibitIndex = [...exhibits, houseSampler]
const exhibitIcons = [Triangle, PanelsTopLeft, Box, Boxes, House]
const navigation = [['exhibits', 'Exhibits'], ['golem', 'GOLEM'], ['case-studies', 'Case studies']] as const

export function App({ page }: { page: SitePage }) {
  const [location, setLocation] = useState<{ page: SitePage; exhibit?: string }>({ page })
  useEffect(() => {
    function navigate() {
      const [section, exhibit] = window.location.hash.slice(1).split('/')
      if (page === 'exhibits' && (section === 'golem' || section === 'case-studies' || section === 'profile')) {
        setLocation({ page: section })
      } else if (page === 'exhibits' && (section === 'exhibits' || !section)) {
        setLocation({ page, exhibit })
      }
    }
    navigate()
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [page])
  useEffect(() => { document.title = pages[location.page].title }, [location.page])

  const activeModel = exhibits.find(item => item.id === location.exhibit) ?? exhibits[2]
  const showHouseSampler = location.exhibit === houseSampler.id
  const activeId = showHouseSampler ? houseSampler.id : activeModel.id

  return <>
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.querySelector('main')?.scrollIntoView(); document.querySelector('main')?.focus() }}>Skip to content</a>
    <header className="site-header"><div className="page-shell header-inner">
      <a className="brand" href="./" aria-label="Jonathan Zirkle, homepage"><span className="brand-mark">JZ<span>.</span></span><span className="brand-text">Jonathan Zirkle<small>ENGINEERING PORTFOLIO</small></span></a>
      <nav className="site-nav" aria-label="Main navigation">{navigation.map(([id, label]) => <a key={id} href={id === 'exhibits' ? './' : `./${pages[id].file}`} aria-current={location.page === id ? 'page' : undefined}>{label}</a>)}</nav>
      <a className="profile-link" href="./profile.html" aria-current={location.page === 'profile' ? 'page' : undefined}>Profile <ArrowUpRight size={14} /></a>
    </div></header>
    {location.page === 'exhibits' && <main className="page-shell portfolio" id="main-content" tabIndex={-1}>
      <section className="hero" aria-labelledby="hero-name">
        <div className="hero-intro">
          <h1 id="hero-name">Jonathan Zirkle</h1>
          <p className="hero-specialization">{specialization}</p>
          <p>I build software for physical systems, from CAD and computational geometry to engineering automation and distributed workloads.</p>
          <div className="hero-links">
            <a className="button-primary" href="./profile.html#experience">View experience <ArrowUpRight size={15} /></a>
            <a className="secondary-link" href={linkedInUrl}>LinkedIn <ArrowUpRight size={14} /></a>
            <a className="secondary-link" href="mailto:jonzirk@gmail.com"><Mail size={14} /> Email</a>
            <a className="secondary-link" href="#exhibit-index">Browse exhibits <ArrowDown size={15} /></a>
          </div>
        </div>
        <a className="hero-result" href="./case-studies.html#performance">
          <strong>Native AutoCAD drawing traversal <ArrowUpRight size={16} aria-hidden="true" /></strong>
          <span className="hero-result-detail">Learn about how I enabled completely new ways of working with AutoCAD through side databases. These include bulk ingestion and agent-orchestrated edits to production drawings.</span>
          <span className="hero-result-value">77 s → 54 ms · ~1,426× faster</span>
        </a>
      </section>
      {showHouseSampler ? <HouseWorkbench /> : <Workbench key={activeModel.id} exhibit={activeModel} />}
      <section id="exhibit-index" className="exhibit-index" aria-labelledby="exhibit-heading">
        <h2 id="exhibit-heading">Engineering exhibits</h2>
        <div className="exhibit-grid">{exhibitIndex.map((item, index) => {
          const Icon = exhibitIcons[index]
          return <a
            key={item.id}
            href={`./#exhibits/${item.id}`}
            className="exhibit-card"
            aria-current={activeId === item.id ? 'true' : undefined}
            onClick={event => {
              if (page !== 'exhibits' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
              event.preventDefault()
              window.location.hash = `exhibits/${item.id}`
              document.querySelector('.workbench')?.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
              })
            }}
          >
            <Icon className="exhibit-card-icon" size={19} strokeWidth={1.6} aria-hidden="true" />
            <strong>{item.title}</strong>
            <small>{item.category}</small>
            <ArrowRight className="card-arrow" size={15} />
          </a>
        })}</div>
      </section>
    </main>}
    {location.page === 'golem' && <Golem />}
    {location.page === 'case-studies' && <CaseStudies />}
    {location.page === 'profile' && <Profile />}
    <footer className="site-footer page-shell"><span>Jonathan Zirkle <i /> Engineering portfolio</span><a href="./profile.html">Résumé &amp; contact <ArrowUpRight size={14} /></a></footer>
  </>
}
