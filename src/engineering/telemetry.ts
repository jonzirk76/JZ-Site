export const workflow = [
  {
    id: 'orchestrator', name: 'Orchestrator',
    description: 'Turns the generation request into a versioned work order.',
    tasks: [
      'Read the house recipe and check the footprint, storey count, and roof settings.',
      'Record the seed, Blender version, and generator version.',
      'Set the expected GLB and recipe outputs and submit the work order.',
    ],
  },
  {
    id: 'scheduler', name: 'Job scheduler',
    description: 'Assigns the work order to an available worker.',
    tasks: [
      'Place the work order in the Blender generation queue.',
      'Match the job’s CPU and memory requirements to an available worker.',
      'Reserve the worker and dispatch the recipe and container image reference.',
    ],
  },
  {
    id: 'worker', name: 'Worker pool',
    description: 'Prepares an isolated workspace for the assigned job.',
    tasks: [
      'Load the pinned container image with Blender and the house generator.',
      'Mount the recipe read-only and allocate a writable output directory.',
      'Apply the resource limits and start Blender in background mode.',
    ],
  },
  {
    id: 'workload', name: 'Container workload',
    description: 'Runs the seeded generator and exports its output inside the container.',
    tasks: [
      'Start with an empty scene and load the generator and house parameters.',
      'Build the floors, walls, openings, and roof from the seeded recipe.',
      'Prepare the generated meshes and export the house as a GLB.',
    ],
  },
  {
    id: 'validator', name: 'Validation',
    description: 'Checks the generated model and its provenance before publication.',
    tasks: [
      'Open the GLB and confirm that it contains nonempty meshes.',
      'Check the model bounds against the recipe, including the roof overhang.',
      'Verify the recorded inputs and compute the artifact checksum.',
    ],
  },
  {
    id: 'storage', name: 'Artifact storage',
    description: 'Publishes the validated model with the inputs needed for a rerun.',
    tasks: [
      'Store the GLB, recipe, and validation report together.',
      'Index the artifact under the run ID and retain its checksum.',
      'Mark the work order complete and make the artifact available for review.',
    ],
  },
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

// The example recipe and reference model are from the first entry in the house sampler.
export const houseWorkOrder = {
  name: 'Alloy house',
  dimensions: '9 × 6 m · 2 storeys',
  blender: '5.3.1',
  referenceUrl: './index.html?house=house-1#exhibits/procedural',
} as const

export const simulation: Telemetry = {
  runId: 'DEMO-042', preset: 'Parametric house', generator: 'Coastal Building Generator 0.125.0',
  seed: 1447534932, stage: 0, workers: 3, artifact: 'house-1.glb',
}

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
