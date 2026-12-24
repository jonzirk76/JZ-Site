export const specialization = 'Software Engineer · Computational Engineering & Distributed Systems'
export const linkedInUrl = 'https://www.linkedin.com/in/jonathan-z-2380b234'

export const pages = {
  exhibits: {
    file: 'index.html',
    title: 'Jonathan Zirkle | Computational Engineering & Distributed Systems',
    description: 'Jonathan Zirkle builds software for computational geometry, engineering automation, and distributed workloads. Explore his career and five interactive engineering models.',
  },
  profile: {
    file: 'profile.html',
    title: 'Experience & Contact | Jonathan Zirkle',
    description: 'Jonathan Zirkle’s engineering experience at Frazier Industrial Company, BAMCO, and American Panel Tec. View his career timeline, résumé, and contact details.',
  },
  'case-studies': {
    file: 'case-studies.html',
    title: 'Engineering Case Studies | Jonathan Zirkle',
    description: 'How native AutoCAD traversal through side databases enabled bulk ingestion and agent-orchestrated edits to production drawings. Explore parametric modeling and distributed generation.',
  },
  golem: {
    file: 'golem.html',
    title: 'GOLEM Distributed Generation | Jonathan Zirkle',
    description: 'Follow a simulated Blender work order as GOLEM schedules, generates, validates, and publishes a parametric house.',
  },
} as const

export type SitePage = keyof typeof pages

export const publishedSources = ['model.ts', 'exhibits.ts', 'model.test.ts', 'telemetry.ts'] as const
