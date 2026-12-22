import { useEffect, useState } from 'react'
import { Archive, Box, Cpu, GitBranch, Layers3, Play, Radio, ShieldCheck } from 'lucide-react'
import { liveAvailable, readTelemetry, simulation, workflow } from './engineering/telemetry.ts'
import type { Telemetry } from './engineering/telemetry.ts'

const icons = [GitBranch, Layers3, Cpu, Box, ShieldCheck, Archive]

export default function Golem() {
  const [mode, setMode] = useState<'simulation' | 'live'>('simulation')
  const [simulatedStage, setSimulatedStage] = useState(0)
  const [running, setRunning] = useState(false)
  const [selectedStage, setSelectedStage] = useState(0)
  const [snapshot, setSnapshot] = useState<Telemetry>()
  const [error, setError] = useState('')
  const stageInfo = workflow[selectedStage]
  const data = mode === 'simulation' ? { ...simulation, stage: simulatedStage } : snapshot

  useEffect(() => {
    if (mode !== 'simulation' || !running) return
    const timer = window.setTimeout(() => {
      const next = simulatedStage + 1
      setSimulatedStage(next)
      if (next === workflow.length) setRunning(false)
    }, 760)
    return () => window.clearTimeout(timer)
  }, [mode, running, simulatedStage])

  useEffect(() => {
    if (mode !== 'live') return
    let timer: number | undefined
    const controller = new AbortController()
    async function refresh() {
      try {
        setSnapshot(await readTelemetry(AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])))
        setError('')
      } catch (failure) {
        if (!controller.signal.aborted) {
          setSnapshot(undefined)
          setError(failure instanceof Error ? failure.message : 'Could not read telemetry.')
        }
      } finally {
        if (!controller.signal.aborted) timer = window.setTimeout(refresh, 6000)
      }
    }
    void refresh()
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [mode])

  return <main className="page-shell secondary-page" id="main-content" tabIndex={-1}>
    <section className="secondary-heading"><div className="section-kicker"><span /> DISTRIBUTED INFRASTRUCTURE</div><h1>GOLEM</h1><p>Follow a generation job through scheduling, container execution, validation, and artifact collection.</p></section>
    <section className="content-panel golem-panel" aria-label="GOLEM workload pipeline">
      <div className="panel-heading"><div><div className="eyebrow">WORKLOAD PIPELINE</div><h2>Generation run</h2></div><div className="golem-actions">
        {liveAvailable && <div className="mode-buttons" role="group" aria-label="Telemetry mode"><button className="model-settings" type="button" aria-pressed={mode === 'simulation'} onClick={() => setMode('simulation')}>Simulation</button><button className="model-settings" type="button" aria-pressed={mode === 'live'} onClick={() => { setSnapshot(undefined); setError(''); setMode('live') }}>Live telemetry</button></div>}
        <span className={`mode-badge ${mode}`}><Radio size={14} /> {mode === 'simulation' ? 'Simulated demonstration' : 'Live · read-only'}</span>
      </div></div>
      {mode === 'live' && !data && <p className="telemetry-status" role="status">{error || 'Reading telemetry…'}</p>}
      <div className="pipeline">{workflow.map((stage, index) => {
        const Icon = icons[index]
        let status = 'Unavailable'
        if (data) status = data.stage > index ? 'Complete' : data.stage === index && (mode === 'live' || running) ? 'Running' : 'Queued'
        return <button className={`pipeline-step ${selectedStage === index ? 'active' : ''}`} type="button" key={stage.id} aria-pressed={selectedStage === index} onClick={() => setSelectedStage(index)}><Icon size={22} /><strong>{stage.name}</strong><span className={status.toLowerCase()}>{status}</span></button>
      })}</div>
      <div className="pipeline-details"><div><h3>{stageInfo.name}</h3><p>{stageInfo.description}</p></div>{mode === 'simulation' && <button className="button-primary" type="button" disabled={running} onClick={() => { setSimulatedStage(0); setRunning(true) }}><Play size={15} />{running ? 'Simulation running' : simulatedStage === workflow.length ? 'Replay simulation' : 'Run simulation'}</button>}</div>
      {data && <dl className="provenance"><div><dt>Run ID</dt><dd>{data.runId}</dd></div><div><dt>Workload</dt><dd>{data.preset}</dd></div><div><dt>Generator</dt><dd>{data.generator}</dd></div><div><dt>Seed</dt><dd>{data.seed}</dd></div><div><dt>Workers</dt><dd>{data.workers}</dd></div><div><dt>Artifact</dt><dd>{data.stage === workflow.length ? data.artifact : 'Pending validation'}</dd></div></dl>}
    </section>
  </main>
}
