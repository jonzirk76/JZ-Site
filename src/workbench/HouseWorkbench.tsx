import { lazy, Suspense, useEffect, useState } from 'react'
import { ChevronDown, Download, FileJson, House, Maximize2, Minimize2, Mouse, Shuffle } from 'lucide-react'

export const houseSampler = { id: 'procedural', title: 'House sampler', category: 'Procedural generation' }
const HouseScene = lazy(() => import('./HouseScene.tsx'))
const assets = './house-sampler/'
const recipesUrl = `${assets}houses.json`

interface HouseSample {
  id: string
  name: string
  model: string
  settings: { width: number; depth: number; floor_count: number; seed: number }
  design: { roofPitchDegrees: number }
}

interface HouseBatch {
  seed: number
  generator: string
  houses: HouseSample[]
}

export function HouseWorkbench() {
  const [batch, setBatch] = useState<HouseBatch>()
  const [selected, setSelected] = useState('')
  const [failed, setFailed] = useState(false)
  const [expanded, setExpanded] = useState(false)

  useEffect(() => {
    const request = new AbortController()
    async function loadRecipes() {
      const response = await fetch(recipesUrl, { signal: request.signal })
      if (!response.ok) throw new Error('Could not load house recipes.')
      const data: HouseBatch = await response.json()
      if (!data.houses.length) throw new Error('The house sampler is empty.')
      if (request.signal.aborted) return
      setSelected(new URLSearchParams(location.search).get('house') ?? '')
      setBatch(data)
    }
    loadRecipes().catch(() => { if (!request.signal.aborted) setFailed(true) })
    return () => request.abort()
  }, [])

  const house = batch?.houses.find(item => item.id === selected) ?? batch?.houses[0]
  const modelUrl = house && `${assets}${house.model}`

  function selectHouse(id: string) {
    setSelected(id)
    const url = new URL(location.href)
    url.searchParams.set('house', id)
    history.replaceState(history.state, '', url)
  }

  function randomHouse() {
    if (!batch || !house || batch.houses.length < 2) return
    const others = batch.houses.filter(item => item.id !== house.id)
    selectHouse(others[Math.floor(Math.random() * others.length)].id)
  }

  const loading = <div className="scene-fallback" role="status">Loading house sampler…</div>
  return <section className={`workbench${expanded ? ' expanded' : ''}`} aria-label="House sampler workbench" onKeyDown={event => { if (event.key === 'Escape') setExpanded(false) }}>
    <div className="workbench-header">
      <div className="assembly-title">
        <span className="assembly-icon"><House size={19} strokeWidth={1.5} aria-hidden="true" /></span>
        <div><div className="eyebrow"><span>P-501</span><i />{houseSampler.category}</div><h2>{houseSampler.title}</h2></div>
      </div>
      <div className="header-actions">
        <button className="square-button" type="button" aria-label={expanded ? 'Close expanded workspace' : 'Expand workspace'} title={expanded ? 'Close expanded workspace' : 'Expand workspace'} onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
      </div>
    </div>
    <div className="workbench-content">
      <div className="viewport">
        <div className="viewport-meta"><span className="online-dot" /><span>3D VIEWPORT</span><span className="viewport-separator" /><span>ORTHOGRAPHIC</span></div>
        {modelUrl && house
          ? <Suspense fallback={loading}><HouseScene url={modelUrl} name={house.name} /></Suspense>
          : failed ? <div className="scene-fallback" role="status">The house sampler could not load.</div> : loading}
      </div>
      <aside className="inspector" aria-label="House inspector">
        <h3 className="house-inspector-heading">House details</h3>
        <div className="inspector-content house-inspector-content">
          {batch && house && modelUrl && <>
            <label className="select-label" htmlFor="house-select">Selected house</label>
            <div className="house-picker">
              <div className="component-select">
                <select id="house-select" value={house.id} onChange={event => selectHouse(event.target.value)}>
                  {batch.houses.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
                <ChevronDown size={14} aria-hidden="true" />
              </div>
              <button className="square-button" type="button" title="Random house" aria-label="Random house" disabled={batch.houses.length < 2} onClick={randomHouse}><Shuffle size={16} /></button>
            </div>
            <dl className="property-list">
              <div><dt>Footprint</dt><dd>{house.settings.width} × {house.settings.depth} m</dd></div>
              <div><dt>Storeys</dt><dd>{house.settings.floor_count}</dd></div>
              <div><dt>Roof pitch</dt><dd>{house.design.roofPitchDegrees}°</dd></div>
              <div><dt>House seed</dt><dd>{house.settings.seed}</dd></div>
              <div><dt>Batch seed</dt><dd>{batch.seed}</dd></div>
            </dl>
            <p className="component-description">Four seeded house designs from {batch.generator}, adapted with standing-seam roofs and ribbon windows.</p>
            <div className="house-downloads">
              <a className="button-primary" href={modelUrl} download><Download size={15} aria-hidden="true" /> Download GLB</a>
              <a className="secondary-link" href={recipesUrl} download><FileJson size={15} aria-hidden="true" /> Recipes JSON</a>
            </div>
          </>}
        </div>
      </aside>
    </div>
    <div className="workbench-footer">
      <span className="mouse-hint"><Mouse size={13} aria-hidden="true" /> Drag to orbit <i /> Scroll to zoom</span>
      <span className="touch-hint">Drag to orbit <i /> Pinch to zoom</span>
      <span className="view-units">{batch && <><b>{batch.houses.length}</b> houses <i /></>} Metric units</span>
    </div>
  </section>
}
