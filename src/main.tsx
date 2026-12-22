import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDown, ArrowRight, ArrowUpRight, Box, Boxes, Building2, Cpu, PanelsTopLeft, Triangle } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import { exhibits } from './engineering/exhibits.ts'
import { Workbench } from './workbench/Workbench.tsx'
import './styles.css'

const Golem = lazy(() => import('./Golem.tsx'))
const CaseStudies = lazy(() => import('./CaseStudies.tsx'))
const Profile = lazy(() => import('./Profile.tsx'))
const exhibitIcons = [Triangle, PanelsTopLeft, Box, Boxes, Cpu]
const navigation = [['exhibits', 'Exhibits'], ['golem', 'GOLEM'], ['case-studies', 'Case studies']] as const

function route() {
  const [page, exhibit] = window.location.hash.slice(1).split('/')
  if (page === 'golem' || page === 'case-studies' || page === 'profile') return { page, exhibit: undefined }
  return { page: 'exhibits', exhibit }
}

function App() {
  const [location, setLocation] = useState(route)
  useEffect(() => {
    function navigate() {
      const next = route()
      if (next.page !== routeBefore) window.scrollTo({ top: 0, behavior: 'instant' })
      routeBefore = next.page
      setLocation(next)
    }
    let routeBefore = route().page
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const active = exhibits.find(item => item.id === location.exhibit) ?? exhibits[2]

  return <>
    <a className="skip-link" href="#main-content" onClick={event => { event.preventDefault(); document.querySelector('main')?.scrollIntoView(); document.querySelector('main')?.focus() }}>Skip to content</a>
    <header className="site-header"><div className="page-shell header-inner">
      <a className="brand" href="#exhibits" aria-label="Jonathan Zirkle, exhibits"><span className="brand-mark">JZ<span>.</span></span><span className="brand-text">Jonathan Zirkle<small>ENGINEERING PORTFOLIO</small></span></a>
      <nav className="site-nav" aria-label="Main navigation">{navigation.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={location.page === id ? 'page' : undefined}>{label}</a>)}</nav>
      <a className="profile-link" href="#profile" aria-current={location.page === 'profile' ? 'page' : undefined}>Profile <ArrowUpRight size={14} /></a>
    </div></header>
    <Suspense fallback={<main className="page-shell secondary-page">Loading…</main>}>
      {location.page === 'exhibits' && <main className="page-shell portfolio" id="main-content" tabIndex={-1}>
        <div className="hero"><div><div className="section-kicker"><span /> INTERACTIVE ENGINEERING PORTFOLIO</div><h1>Engineering, <em>assembled.</em></h1><p>Explore the geometry, connections, and data behind five engineered systems.</p></div><a className="secondary-link" href="#exhibit-index" onClick={event => { event.preventDefault(); document.getElementById('exhibit-index')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }) }}>Browse exhibits <ArrowDown size={15} /></a></div>
        <Workbench key={active.id} exhibit={active} />
        <section id="exhibit-index" className="exhibit-index" aria-labelledby="exhibit-heading"><div className="index-header"><h2 id="exhibit-heading">Engineering exhibits</h2><span>05 INTERACTIVE MODELS</span></div>
          <div className="exhibit-grid">{exhibits.map((item, index) => {
            const Icon = exhibitIcons[index]
            return <a key={item.id} href={`#exhibits/${item.id}`} className="exhibit-card" aria-current={active.id === item.id ? 'true' : undefined} onClick={() => { if (active.id !== item.id) document.querySelector('.workbench')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' }) }}><div className="exhibit-card-top"><Icon size={19} strokeWidth={1.6} /><span>{item.number}</span></div><strong>{item.title}</strong><small>{item.category}</small><ArrowRight className="card-arrow" size={15} /></a>
          })}</div>
        </section>
      </main>}
      {location.page === 'golem' && <Golem />}
      {location.page === 'case-studies' && <CaseStudies />}
      {location.page === 'profile' && <Profile />}
    </Suspense>
    <footer className="site-footer page-shell"><span>Jonathan Zirkle <i /> Engineering portfolio</span><a href="#profile">Résumé &amp; contact <ArrowUpRight size={14} /></a></footer>
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
