import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Box, ChevronDown, Crosshair, Layers3, Maximize2, Minimize2, Mouse, ScanLine, Settings2, Tags, RotateCcw, X } from 'lucide-react'
import { billOfMaterials, componentMass, feet, formatDimensions, formatPounds, inches, materials, scheduleMaterials, sectionProperties } from '../engineering/model.ts'
import type { Exhibit } from '../engineering/model.ts'
import type { CameraAction } from './Scene.tsx'

const Scene = lazy(() => import('./Scene.tsx'))
const sectionNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

export function Workbench({ exhibit }: { exhibit: Exhibit }) {
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])
  const parameters = exhibit.secondaryParameter ? [exhibit.parameter, exhibit.secondaryParameter] : [exhibit.parameter]
  const [values, setValues] = useState(() => parameters.map(parameter => parameter.initial))
  const [draft, setDraft] = useState(() => values.map(String))
  const [selected, setSelected] = useState(exhibit.defaultSelection)
  const [tab, setTab] = useState<'details' | 'materials'>('details')
  const [exploded, setExploded] = useState(false)
  const [isolated, setIsolated] = useState(false)
  const [annotations, setAnnotations] = useState(true)
  const [settings, setSettings] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [action, setAction] = useState<CameraAction>({ type: 'reset', revision: 0 })
  const components = useMemo(() => exhibit.generate(values[0], values[1]), [exhibit, values])
  const rows = useMemo(() => billOfMaterials(components), [components])
  const schedule = useMemo(() => scheduleMaterials(components), [components])
  const total = schedule.reduce((sum, row) => sum + row.mass, 0)
  const component = components.find(item => item.id === selected) ?? components[0]
  const profile = component.section
  const section = profile ? sectionProperties(profile) : undefined
  const density = materials[component.material].density
  const groups = [...new Set(components.map(item => item.assembly))]
  const aim = (type: CameraAction['type']) => setAction(previous => ({ type, revision: previous.revision + 1 }))

  function regenerate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.some(value => value.trim() === '' || !Number.isFinite(Number(value)))) return
    const next = parameters.map(({ min, max, step }, index) =>
      Math.min(max, Math.max(min, min + Math.round((Number(draft[index]) - min) / step) * step)))
    setValues(next)
    setDraft(next.map(String))
    if (!exhibit.generate(next[0], next[1]).some(item => item.id === selected)) setSelected(exhibit.defaultSelection)
    setSettings(false)
    aim('reset')
  }

  return <section className={`workbench${expanded ? ' expanded' : ''}`} aria-label={`${exhibit.title} workbench`} onKeyDown={event => { if (event.key === 'Escape') { setExpanded(false); setSettings(false) } }}>
    <div className="workbench-header">
      <div className="assembly-title"><span className="assembly-icon"><Box size={19} strokeWidth={1.5} /></span><div><div className="eyebrow"><span>{exhibit.modelId}</span><i />{exhibit.title}</div><h2>{exhibit.assembly}</h2></div></div>
      <div className="header-actions">
        <button className="model-settings" type="button" aria-label="Parameters" aria-expanded={settings} onClick={() => setSettings(!settings)}><Settings2 size={15} /><span>Parameters</span></button>
        <button className="square-button" type="button" aria-label={expanded ? 'Close expanded workspace' : 'Expand workspace'} title={expanded ? 'Close expanded workspace' : 'Expand workspace'} onClick={() => setExpanded(!expanded)}>{expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}</button>
      </div>
      {settings && <form className="parameters" onSubmit={regenerate}>
        <div className="parameter-header"><h3>Model parameters</h3><button type="button" className="square-button" onClick={() => setSettings(false)} aria-label="Close parameters"><X size={16} /></button></div>
        {parameters.map(({ label, unit, min, max, step }, index) => {
          const fieldId = index === 0 ? 'model-parameter' : 'model-secondary-parameter'
          return <div key={label}>
            <label htmlFor={fieldId}>{label}</label>
            <div className="number-input">
              <input id={fieldId} type="number" required value={draft[index]} min={min} max={max} step={step}
                onChange={event => setDraft(draft.map((value, field) => field === index ? event.target.value : value))} />
              <span>{unit}</span>
            </div>
            <p>{unit === ':12' ? `${min}:12–${max}:12` : `${min.toLocaleString('en-US')}–${max.toLocaleString('en-US')} ${unit}`}{unit === 'ft' && ` · ${step} ft increments`}</p>
          </div>
        })}
        <button className="button-primary" type="submit"><RotateCcw size={15} /> Regenerate assembly</button>
      </form>}
    </div>
    <div className="workbench-content">
      <div className="viewport">
        <div className="viewport-meta"><span className="online-dot" /><span>3D VIEWPORT</span><span className="viewport-separator" /> <span>ORTHOGRAPHIC</span></div>
        <Suspense fallback={<div className="scene-fallback">Loading 3D model…</div>}>
          {mounted ? <Scene exhibit={exhibit} parameter={values[0]} components={components} selected={component.id} exploded={exploded} isolated={isolated} annotations={annotations} action={action} onSelect={setSelected} /> : <noscript><div className="scene-fallback">Enable JavaScript to interact with the 3D model.</div></noscript>}
        </Suspense>
        <div className="view-toolbar" aria-label="3D view controls">
          <button type="button" onClick={() => aim('reset')} title="Reset camera"><RotateCcw size={16} /><span>Reset<span className="wide-toolbar-label"> view</span></span></button>
          <button type="button" aria-pressed={exploded} onClick={() => setExploded(!exploded)} title="Toggle exploded view"><Layers3 size={17} /><span>Explode</span></button>
          <button type="button" aria-pressed={isolated} onClick={() => setIsolated(!isolated)} title="Isolate selected assembly"><ScanLine size={17} /><span>Isolate</span></button>
          <button type="button" aria-pressed={annotations} onClick={() => setAnnotations(!annotations)} title="Toggle annotation labels"><Tags size={16} /><span>Labels</span></button>
        </div>
      </div>
      <aside className="inspector" aria-label="Assembly inspector">
        <div className="inspector-tabs" role="group" aria-label="Inspector view">
          <button type="button" aria-pressed={tab === 'details'} onClick={() => setTab('details')}>Component</button>
          <button type="button" aria-pressed={tab === 'materials'} onClick={() => setTab('materials')}>Bill of materials <span>{rows.length}</span></button>
        </div>
        {tab === 'details' ? <div className="inspector-content">
          <label className="select-label" htmlFor="component-select">Selected component</label>
          <div className="component-select"><select id="component-select" value={component.id} onChange={event => setSelected(event.target.value)}>
            {groups.map(group => <optgroup key={group} label={group}>{components.filter(item => item.assembly === group).map(item => <option value={item.id} key={item.id}>{item.designation} · {item.name}{item.properties.Position ? ` (${item.properties.Position})` : ''}</option>)}</optgroup>)}
          </select><ChevronDown size={14} aria-hidden="true" /></div>
          <div className="selected-component" aria-live="polite"><span className="part-id">{component.designation}</span><span>{component.assembly}</span></div>
          <h3>{component.name}</h3>
          {component.description && <p className="component-description">{component.description}</p>}
          <dl className="property-list">
            {Object.entries(component.properties).map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
            {section && <div><dt>Section area</dt><dd>{sectionNumber.format(section.area / inches(1) ** 2)} in²</dd></div>}
            <div><dt>Calculated mass</dt><dd>{formatPounds(componentMass(component))}</dd></div>
          </dl>
          <button className="focus-button" type="button" onClick={() => aim('focus')}><Crosshair size={16} /> Focus component</button>
          <details className="calculation-details">
            <summary>{section ? 'Section properties & assumptions' : 'Model assumptions'}</summary>
            {profile && section && <dl className="property-list">
              <div><dt>Depth × flange width</dt><dd>{formatDimensions(profile.depth, profile.width)}</dd></div>
              <div><dt>Web × flange thickness</dt><dd>{formatDimensions(profile.web, profile.flange)}</dd></div>
              <div><dt>Mass per foot</dt><dd>{formatPounds(section.area * feet(1) * density)}/ft</dd></div>
              <div><dt>Major-axis inertia</dt><dd>{sectionNumber.format(section.majorInertia / inches(1) ** 4)} in⁴</dd></div>
              <div><dt>Minor-axis inertia</dt><dd>{sectionNumber.format(section.minorInertia / inches(1) ** 4)} in⁴</dd></div>
            </dl>}
            <p>Mass uses gross modeled volume × {formatPounds(density * feet(1) ** 3)}/ft³.{section && ' The model uses rectangular webs and flanges with sharp corners.'}</p>
            <p>{exhibit.assumptions}</p>
          </details>
        </div> : <div className="inspector-content bom-content">
          <div className="bom-title"><h3>Assembly quantities</h3><span>{components.length} parts</span></div>
          <p className="component-description">Select a row to inspect its first component in the 3D view.</p>
          <table className="bom-table"><thead><tr><th scope="col">Component</th><th scope="col">Qty</th><th scope="col">Mass</th></tr></thead><tbody>
            {rows.map(row => <tr key={`${row.designation}/${row.material}`} className={row.ids.includes(component.id) ? 'current-row' : ''}><th scope="row"><button type="button" onClick={() => setSelected(row.ids[0])}><b>{row.designation}</b> {row.name}</button></th><td>{row.quantity}</td><td>{formatPounds(row.mass)}</td></tr>)}
          </tbody></table>
          <h4>Material schedule</h4>
          <dl className="property-list">{schedule.map(row => <div key={row.material}><dt>{materials[row.material].label}</dt><dd>{formatPounds(row.mass)}</dd></div>)}</dl>
          <details className="calculation-details"><summary>Mass assumptions</summary>
            <p>Component codes are exhibit part marks. The schedule sums gross modeled masses, including simplified hardware.</p>
            <p>{exhibit.assumptions}</p>
          </details>
        </div>}
        <div className="inspector-total"><span>Modeled assembly mass</span><strong>{formatPounds(total)}</strong></div>
      </aside>
    </div>
    <div className="workbench-footer"><span className="mouse-hint"><Mouse size={13} /> Drag to orbit <i /> Scroll to zoom <i /> Click a part to inspect</span><span className="touch-hint">Drag to orbit <i /> Pinch to zoom <i /> Tap a part</span><span className="view-units"><b>{components.length}</b> components <i /> Imperial units</span></div>
  </section>
}
