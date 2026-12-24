import { useEffect, useState } from 'react'
import { Archive, ArrowUpRight, Box, ChevronDown, Cpu, GitBranch, Layers3, Play, Radio, ShieldCheck } from 'lucide-react'
import { houseWorkOrder, liveAvailable, readTelemetry, simulation, workflow } from './engineering/telemetry.ts'
import type { Telemetry } from './engineering/telemetry.ts'

const icons = [GitBranch, Layers3, Cpu, Box, ShieldCheck, Archive]
const simulationTasks = workflow.flatMap((stage, stageIndex) => stage.tasks.map((_, taskIndex) => ({ stageIndex, taskIndex })))

export default function Golem() {
  const [mode, setMode] = useState<'simulation' | 'live'>('simulation')
  const [progress, setProgress] = useState<number | null>(null)
  const [selection, setSelection] = useState<number | 'follow' | 'closed'>('follow')
  const [snapshot, setSnapshot] = useState<Telemetry>()
  const [error, setError] = useState('')
  const isSimulation = mode === 'simulation'
  const activeTask = progress === null ? undefined : simulationTasks[progress]
  const finished = progress === simulationTasks.length
  const data = isSimulation ? { ...simulation, stage: finished ? workflow.length : activeTask?.stageIndex ?? 0 } : snapshot
  const currentStage = isSimulation ? activeTask?.stageIndex : snapshot?.stage
  const openStage = selection === 'follow' ? Math.min(data?.stage ?? 0, workflow.length - 1) : selection
  const followingStage = isSimulation && selection === 'follow' ? currentStage : undefined

  useEffect(() => {
    if (!isSimulation || progress === null || finished) return
    const timer = window.setTimeout(() => setProgress(progress + 1), 1100)
    return () => window.clearTimeout(timer)
  }, [isSimulation, progress, finished])

  useEffect(() => {
    if (followingStage === undefined) return
    document.getElementById(`golem-${workflow[followingStage].id}`)?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [followingStage])

  useEffect(() => {
    if (mode !== 'live') return
    let timer: number | undefined
    const controller = new AbortController()
    async function refresh() {
      try {
        const next = await readTelemetry(AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]))
        if (controller.signal.aborted) return
        setSnapshot(next)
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
    <section className="secondary-heading"><div className="section-kicker"><span /> DISTRIBUTED INFRASTRUCTURE</div><h1>GOLEM</h1><p>Follow a containerized Blender work order from a parametric house recipe to a validated 3D model.</p></section>
    <section className="content-panel golem-panel" aria-labelledby="golem-title">
      <div className="panel-heading">
        <div>
          <div className="eyebrow">{isSimulation ? 'Example containerized work order' : 'Workload pipeline'}</div>
          <h2 id="golem-title">{isSimulation ? `${simulation.preset} · ${houseWorkOrder.name}` : 'Generation run'}</h2>
        </div>
        <div className="golem-actions">
          {liveAvailable && <div className="mode-buttons" role="group" aria-label="Telemetry mode">
            <button className="model-settings" type="button" aria-pressed={isSimulation} onClick={() => {
              if (!isSimulation) { setSelection('follow'); setMode('simulation') }
            }}>Simulation</button>
            <button className="model-settings" type="button" aria-pressed={!isSimulation} onClick={() => {
              if (isSimulation) { setSnapshot(undefined); setError(''); setSelection('follow'); setMode('live') }
            }}>Live telemetry</button>
          </div>}
          <span className={`mode-badge ${mode}`}><Radio size={14} aria-hidden="true" /> {isSimulation ? 'Simulated demonstration' : 'Live · read-only'}</span>
        </div>
      </div>
      {data && <dl className="provenance">
        <div><dt>Run ID</dt><dd>{data.runId}</dd></div>
        {isSimulation ? <div><dt>House recipe</dt><dd>{houseWorkOrder.dimensions}</dd></div> : <div><dt>Workload</dt><dd>{data.preset}</dd></div>}
        <div><dt>Generator</dt><dd>{data.generator}</dd></div>
        {isSimulation && <div><dt>Runtime</dt><dd>Blender {houseWorkOrder.blender} · headless</dd></div>}
        <div><dt>Seed</dt><dd>{data.seed}</dd></div>
        <div><dt>Worker pool</dt><dd>{data.workers} workers</dd></div>
      </dl>}
      <div className="pipeline-toolbar">
        <p className="telemetry-status" role="status">{isSimulation
          ? activeTask && progress !== null
            ? `${workflow[activeTask.stageIndex].name} · task ${progress + 1} of ${simulationTasks.length}`
            : finished ? 'Simulation complete' : 'Ready to run'
          : data ? workflow[data.stage]?.name ?? 'Run complete' : error || 'Reading telemetry…'}</p>
        <div className="golem-actions">
          {selection !== 'follow' && currentStage !== undefined && currentStage < workflow.length &&
            <button className="model-settings" type="button" onClick={() => setSelection('follow')}>Follow active stage</button>}
          {isSimulation && <button className="button-primary" type="button" disabled={Boolean(activeTask)} onClick={() => { setProgress(0); setSelection('follow') }}>
            <Play size={15} aria-hidden="true" /> {activeTask ? 'Simulation running' : finished ? 'Replay simulation' : 'Run simulation'}
          </button>}
        </div>
      </div>
      <ol className="pipeline" role="list" aria-label="Generation stages">{workflow.map((stage, index) => {
        const Icon = icons[index]
        const open = openStage === index
        let status = 'Unavailable'
        if (data) status = data.stage > index ? 'Complete' : currentStage === index ? 'Running' : 'Queued'
        const panelId = `golem-${stage.id}`
        return <li className="pipeline-stage" key={stage.id}>
          <h3>
            <button className={`pipeline-step ${status.toLowerCase()}`} type="button" aria-expanded={open} aria-controls={panelId} aria-current={status === 'Running' ? 'step' : undefined} onClick={() => setSelection(open ? 'closed' : index)}>
              <Icon size={19} aria-hidden="true" />
              <span className="pipeline-stage-name">{stage.name}</span>
              <span className="pipeline-stage-status">{status}</span>
              <ChevronDown className="pipeline-chevron" size={16} aria-hidden="true" />
            </button>
          </h3>
          <div id={panelId} className="pipeline-details" hidden={!open}>
            <p>{stage.description}</p>
            {!isSimulation && <p className="pipeline-example">Example Blender tasks</p>}
            <ol className="pipeline-tasks">{stage.tasks.map((task, taskIndex) => {
              const taskStatus = status === 'Complete' || (status === 'Running' && activeTask && taskIndex < activeTask.taskIndex) ? 'Done'
                : status === 'Running' && taskIndex === activeTask?.taskIndex ? 'Active' : 'Pending'
              return <li key={task} data-status={isSimulation ? taskStatus.toLowerCase() : undefined} aria-current={isSimulation && taskStatus === 'Active' ? 'step' : undefined}>
                <div className="pipeline-task">
                  <span>{task}</span>
                  {isSimulation && <span className="pipeline-task-status">{taskStatus}</span>}
                </div>
              </li>
            })}</ol>
          </div>
        </li>
      })}</ol>
      {data && <div className="pipeline-artifact">
        <dl><dt>Artifact</dt><dd>{data.stage === workflow.length ? data.artifact : 'Pending validation'}</dd></dl>
        {isSimulation && finished && <a className="secondary-link" href={houseWorkOrder.referenceUrl}>View reference house <ArrowUpRight size={14} aria-hidden="true" /></a>}
      </div>}
    </section>
  </main>
}
