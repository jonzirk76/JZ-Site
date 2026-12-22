export const workflow = [
  { id: 'orchestrator', name: 'Orchestrator', description: 'Accepts a versioned workload specification and records its input parameters and generator identity.' },
  { id: 'scheduler', name: 'Job scheduler', description: 'Queues jobs, matches worker capability, and assigns a worker to the workload.' },
  { id: 'worker', name: 'Worker pool', description: 'Runs the assigned job with a pinned container and resource limits.' },
  { id: 'workload', name: 'Container workload', description: 'Executes a deterministic generator using the recorded seed and build parameters.' },
  { id: 'validator', name: 'Validation', description: 'Checks artifact structure, geometry invariants, and metadata before publishing.' },
  { id: 'storage', name: 'Artifact storage', description: 'Retains the output and its provenance record for review and reproducibility.' },
] as const

export interface Telemetry {
  runId: string
  preset: string
  generator: string
  seed: number
  stage: number
  workers: number
  artifact: string
}

export const simulation: Telemetry = { runId: 'DEMO-042', preset: 'Pavilion + character', generator: 'procedural-v1', seed: 42, stage: 0, workers: 3, artifact: 'P-501 / seed-42' }

const endpoint: string | undefined = import.meta.env.VITE_TELEMETRY_URL
export const liveAvailable = Boolean(endpoint?.startsWith('/') && !endpoint.startsWith('//'))

function shortText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 120
}

export async function readTelemetry(signal: AbortSignal): Promise<Telemetry> {
  if (!endpoint || !liveAvailable) throw new Error('Set a same-origin telemetry endpoint.')
  const url = new URL(endpoint, window.location.origin)
  if (url.origin !== window.location.origin) throw new Error('Telemetry must be same-origin.')
  const response = await fetch(url, { signal, credentials: 'omit', redirect: 'error', cache: 'no-store' })
  if (!response.ok) throw new Error(`Telemetry returned HTTP ${response.status}.`)
  const value = await response.json() as Partial<Telemetry> | null
  if (!value || !shortText(value.runId) || !shortText(value.preset) || !shortText(value.generator) || !shortText(value.artifact) ||
      typeof value.stage !== 'number' || !Number.isInteger(value.stage) || value.stage < 0 || value.stage > workflow.length ||
      typeof value.workers !== 'number' || !Number.isSafeInteger(value.workers) || value.workers < 0 ||
      typeof value.seed !== 'number' || !Number.isSafeInteger(value.seed)) throw new Error('Invalid telemetry snapshot.')
  return { runId: value.runId, preset: value.preset, generator: value.generator, seed: value.seed, stage: value.stage, workers: value.workers, artifact: value.artifact }
}
