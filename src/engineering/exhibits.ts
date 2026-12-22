import { box, cylinder, distance, mm } from './model.ts'
import type { Component, Exhibit, Material, Solid, Vec3 } from './model.ts'

function component(id: string, designation: string, name: string, assembly: string, material: Material, anchor: Vec3, explode: Vec3, solids: Solid[], details: Partial<Component> = {}): Component {
  return { id, designation, name, assembly, material, anchor, explode, solids, description: '', properties: {}, ...details }
}

function wideFlange(center: Vec3, axis: 'x' | 'y', section: NonNullable<Component['section']>) {
  const { depth, width, web, flange, length } = section
  const [x, y, z] = center
  const offset = (depth - flange) / 2
  return axis === 'x'
    ? [box([x, y - offset, z], [length, flange, width]), box([x, y + offset, z], [length, flange, width]), box(center, [length, depth - 2 * flange, web])]
    : [box([x - offset, y, z], [flange, length, width]), box([x + offset, y, z], [flange, length, width]), box(center, [depth - 2 * flange, length, web])]
}

function steel(span: number) {
  const length = span / 1000
  const beamCenter: Vec3 = [-0.42 + length / 2, 2.17, 0]
  const columnCenter: Vec3 = [-0.65, 1.53, 0]
  const beam = { depth: 0.43, width: 0.24, web: 0.013, flange: 0.024, length }
  const column = { depth: 0.39, width: 0.39, web: 0.025, flange: 0.035, length: 2.98 }
  const plateCenter: Vec3 = [-0.27, 2.17, 0.036]
  const plateThickness = 0.018
  const weldFrom: Vec3 = [-0.455, 2.045, 0.045]
  const weldTo: Vec3 = [-0.455, 2.295, 0.045]
  const parts = [
    component('beam', 'B-01', 'Wide-flange beam', 'Primary framing', 'steel', beamCenter, [0.68, 0.27, 0], wideFlange(beamCenter, 'x', beam), {
      description: 'The beam web transfers shear through the bolted plate into the supporting column.',
      section: beam, properties: { Section: 'WF 430 × 240', Grade: 'ASTM A992', Length: mm(length) },
      annotation: { label: 'Wide-flange beam', anchor: [beamCenter[0] + length * 0.15, 2.33, 0.124], placement: 'right' },
    }),
    component('column', 'C-01', 'Wide-flange column', 'Primary framing', 'steel', columnCenter, [-0.4, 0, 0], wideFlange(columnCenter, 'y', column), {
      description: 'A wide-flange support receives load from the beam connection and transfers it to the base plate.',
      section: column, properties: { Section: 'WF 390 × 390', Grade: 'ASTM A992', Length: mm(column.length) },
      annotation: { label: 'Wide-flange column', anchor: [-0.65, 2.61, 0.195], placement: 'left' },
    }),
    component('shear-plate', 'PL-01', 'Shear tab plate', 'Shear connection', 'steel', plateCenter, [0.08, 0.1, 0.46], [box(plateCenter, [0.37, 0.295, plateThickness])], {
      description: 'A single plate welded at the column and bolted through the beam web. The connection is shown with a representative bolt layout.',
      properties: { Grade: 'ASTM A36', Thickness: mm(plateThickness), Dimensions: '370 × 295 mm' },
      annotation: { label: 'Shear tab plate', anchor: [-0.17, 2.035, 0.048], placement: 'right' },
    }),
    component('weld', 'W-01', 'Fillet weld', 'Shear connection', 'steel', [-0.452, 2.17, 0.049], [-0.12, 0.02, 0.22], [{ kind: 'fillet', from: weldFrom, to: weldTo, leg: 0.006 }], {
      description: 'The annotation follows the projected weld axis as the camera orbits. The near side is defined relative to the plate face at positive Z.',
      properties: { Process: 'Illustrative fillet weld', Leg: '6 mm', Length: mm(distance(weldFrom, weldTo)), Side: 'Near (+Z)' },
      annotation: { label: '6 mm fillet', anchor: [-0.452, 2.17, 0.055], placement: 'below', weld: { from: weldFrom, to: weldTo, leg: 0.006, side: 'near' } },
    }),
    component('base', 'PL-02', 'Column base plate', 'Foundation', 'steel', [-0.65, 0.026, 0], [0, -0.32, 0], [box([-0.65, 0.026, 0], [0.71, 0.052, 0.69])], {
      description: 'The base plate provides a bearing surface and an interface for four anchor rods.',
      properties: { Grade: 'ASTM A36', Thickness: '52 mm', Dimensions: '710 × 690 mm' },
      annotation: { label: 'Base plate', anchor: [-0.79, 0.065, 0.31], placement: 'left' },
    }),
  ]

  for (let index = 0; index < 4; index++) {
    const y = 2.063 + index * 0.071
    const x = -0.185
    parts.push(component(`bolt-${index + 1}`, 'F-01', 'Hex bolt assembly', 'Shear connection', 'fastener', [x, y, 0.067], [0.15, 0.12, 0.72], [
      cylinder([x, y, -0.035], [x, y, 0.051], 0.015),
      cylinder([x, y, 0.051], [x, y, 0.074], 0.03, 6),
      cylinder([x, y, -0.052], [x, y, -0.035], 0.029, 6),
    ], { description: 'Bolt, head and nut form one schedule item. Repeated fasteners are aggregated by designation.', properties: { Diameter: '30 mm', Spacing: '71 mm', Position: `${index + 1} of 4` } }))
  }
  for (const [index, [x, z]] of [[-0.9, -0.25], [-0.9, 0.25], [-0.4, -0.25], [-0.4, 0.25]].entries()) {
    parts.push(component(`anchor-${index + 1}`, 'F-02', 'Anchor rod assembly', 'Foundation', 'fastener', [x, 0.067, z], [0, 0.25, 0], [
      cylinder([x, -0.065, z], [x, 0.071, z], 0.014),
      cylinder([x, 0.071, z], [x, 0.101, z], 0.029, 6),
    ], { properties: { Diameter: '28 mm', Position: `${index + 1} of 4` } }))
  }
  return parts
}

function linearBox(from: Vec3, to: Vec3, depth: number, width: number) {
  return box([(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], [distance(from, to), depth, width], Math.atan2(to[1] - from[1], to[0] - from[0]))
}

function truss(span: number) {
  const length = span / 1000
  const pitch = 0.41
  const left: Vec3 = [-length / 2, 0.19, 0]
  const right: Vec3 = [length / 2, 0.19, 0]
  const peak: Vec3 = [0, 0.19 + length * pitch / 2, 0]
  const parts: Component[] = []
  const add = (id: string, code: string, name: string, group: string, from: Vec3, to: Vec3, gauge: number, offset: Vec3) => {
    const member = linearBox(from, to, 0.13, 0.08)
    if (member.kind !== 'box') return
    const angle = member.angle ?? 0
    const [x, y] = member.center
    const walls = [-1, 1].map(side => box([x - Math.sin(angle) * side * 0.064, y + Math.cos(angle) * side * 0.064, 0], [member.size[0], gauge, 0.08], angle))
    walls.push(box([x, y, -0.039], [member.size[0], 0.13 - 2 * gauge, gauge], angle))
    parts.push(component(id, code, name, group, 'steel', member.center, offset, walls, {
      description: 'A formed channel sized from the truss node coordinates.',
      properties: { Length: mm(member.size[0]), Gauge: `${gauge * 1000} mm`, Profile: '130 × 80 channel' },
      annotation: id === 'top-left' ? { label: 'Top chord', anchor: member.center, placement: 'left' } : undefined,
    }))
  }
  add('top-left', 'TC-01', 'Top chord', 'Chords', left, peak, 0.002, [-0.15, 0.32, 0])
  add('top-right', 'TC-01', 'Top chord', 'Chords', peak, right, 0.002, [0.15, 0.32, 0])
  add('bottom', 'BC-01', 'Bottom chord', 'Chords', left, right, 0.002, [0, -0.3, 0])
  const leftTop: Vec3 = [-length / 4, (peak[1] + left[1]) / 2, 0]
  const rightTop: Vec3 = [length / 4, (peak[1] + right[1]) / 2, 0]
  const mid: Vec3 = [0, 0.19, 0]
  add('web-left', 'WB-01', 'Diagonal web', 'Web members', leftTop, mid, 0.0015, [-0.2, 0, 0.42])
  add('web-right', 'WB-01', 'Diagonal web', 'Web members', mid, rightTop, 0.0015, [0.2, 0, 0.42])
  add('king', 'WB-02', 'King post', 'Web members', mid, peak, 0.0015, [0, 0, -0.42])
  for (const [index, anchor] of [left, right, peak, leftTop, rightTop, mid].entries()) {
    const [x, y] = anchor
    parts.push(component(`gusset-${index}`, 'GP-01', 'Gusset plate', 'Connections', 'steel', [x, y, 0.049], [0, 0, 0.38], [box([x, y, 0.049], [0.20, 0.13, 0.008])], { properties: { Thickness: '8 mm' } }))
  }
  return parts
}

function facade(bays: number) {
  const parts: Component[] = []
  const pitch = 0.83
  const start = -(bays - 1) * pitch / 2
  for (let col = 0; col < bays; col++) {
    const x = start + col * pitch
    for (let row = 0; row < 3; row++) {
      const y = 0.42 + row * 0.79
      const anchor: Vec3 = [x, y, 0.13]
      const id = `panel-${col}-${row}`
      parts.push(component(id, 'FP-01', 'Folded cassette', 'Panel cassettes', 'aluminum', anchor, [(col - (bays - 1) / 2) * 0.15, (row - 1) * 0.19, 0.45], [
        box(anchor, [0.792, 0.75, 0.008]),
        ...[-1, 1].map(side => box([x + side * 0.392, y, 0.106], [0.008, 0.75, 0.04])),
        ...[-1, 1].map(side => box([x, y + side * 0.371, 0.106], [0.776, 0.008, 0.04])),
      ], { description: 'A folded aluminum face with four returns and consistent joints between modules.', properties: { Face: '792 × 750 mm', Return: '40 mm', Joint: '38 mm vertical' }, annotation: id === 'panel-1-1' ? { label: 'Folded cassette', anchor, placement: 'right' } : undefined }))
    }
  }
  for (let col = 0; col <= bays; col++) {
    const x = start + (col - 0.5) * pitch
    parts.push(component(`rail-${col}`, 'FR-01', 'Vertical rail', 'Subframe', 'aluminum', [x, 1.2, -0.08], [(col - bays / 2) * 0.17, 0, -0.25], [box([x, 1.2, -0.08], [0.058, 2.4, 0.092])], { properties: { Length: '2,400 mm' } }))
    for (let row = 0; row < 3; row++) {
      const y = 0.42 + row * 0.79
      const anchor: Vec3 = [x, y, 0.006]
      parts.push(component(`clip-${col}-${row}`, 'FC-01', 'Carrier clip', 'Subframe', 'steel', anchor, [0, 0, -0.14], [box(anchor, [0.13, 0.037, 0.13])], { properties: { Width: '130 mm' } }))
    }
  }
  return parts
}

function storage(levels: number) {
  const parts: Component[] = []
  const height = levels * 0.56 + 0.3
  const posts = [-1.6, -0.53, 0.53, 1.6]
  const faces = [-0.49, 0.49]
  for (const [col, x] of posts.entries()) {
    for (const [side, z] of faces.entries()) {
      parts.push(component(`post-${col}-${side}`, 'RP-01', 'Rack upright', 'Rack structure', 'steel', [x, height / 2, z], [x * 0.12, 0, z * 0.4], [box([x, height / 2, z], [0.067, height, 0.067])], { properties: { Height: mm(height) } }))
    }
  }
  for (let level = 0; level < levels; level++) {
    const y = 0.24 + level * 0.56
    for (let bay = 0; bay < posts.length - 1; bay++) {
      const x = (posts[bay] + posts[bay + 1]) / 2
      const anchor: Vec3 = [x, y, 0]
      parts.push(component(`shelf-${bay}-${level}`, 'RS-01', 'Load support', 'Rack structure', 'steel', anchor, [x * 0.16, (level - levels / 2) * 0.17, 0], [box(anchor, [0.98, 0.042, 0.91])], { properties: { Elevation: mm(y) } }))
      if ((bay * 3 + level) % 4 !== 2) {
        const load: Vec3 = [x, y + 0.157, 0]
        parts.push(component(`load-${bay}-${level}`, 'UT-01', 'Unit tote', 'Stored loads', 'polymer', load, [0, (level - levels / 2) * 0.18, 0.49], [box([x, y + 0.042, 0], [0.70, 0.04, 0.66]), ...faces.map(z => box([x, y + 0.16, z * 0.65], [0.70, 0.20, 0.018])), ...faces.map(side => box([x + side * 0.69, y + 0.16, 0], [0.018, 0.20, 0.62]))], {
          description: 'A representative tote occupying one addressable rack position.', properties: { Address: `B${bay + 1} / L${level + 1}`, Width: '700 mm' }, annotation: bay === 1 && level === 1 ? { label: 'Addressable load', anchor: [x, y + 0.23, 0.34], placement: 'right' } : undefined,
        }))
      }
    }
  }
  parts.push(component('shuttle', 'ST-01', 'Transfer shuttle', 'Handling equipment', 'aluminum', [0.88, 0.32, 1.09], [0.3, 0, 0.44], [box([0.88, 0.26, 1.09], [0.76, 0.23, 0.65]), box([0.88, 0.405, 1.09], [0.67, 0.06, 0.57])], { properties: { Envelope: '760 × 650 mm' }, annotation: { label: 'Transfer shuttle', anchor: [0.88, 0.35, 1.35], placement: 'below' } }))
  for (const [index, z] of [0.84, 1.34].entries()) {
    parts.push(component(`track-${index}`, 'TR-01', 'Shuttle rail', 'Handling equipment', 'steel', [0, 0.095, z], [0, -0.15, 0.23], [box([0, 0.095, z], [3.55, 0.10, 0.075])]))
  }
  return parts
}

function procedural(seed: number) {
  let state = seed >>> 0
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const parts: Component[] = [component('plinth', 'AP-01', 'Pavilion plinth', 'Pavilion', 'concrete', [-0.39, 0.1, 0], [0, -0.22, 0], [box([-0.39, 0.10, 0], [2.92, 0.20, 1.44])])]
  for (let index = 0; index < 7; index++) {
    const x = -1.65 + index * 0.42
    const height = 1.43 + next() * 0.48
    const crown = height + next() * 0.24
    const anchor: Vec3 = [x, crown, 0]
    const segments: Vec3[] = [[x, 0.2, -0.59], [x, height - 0.32, -0.49], [x, crown, -0.15], [x, height, 0.52]]
    parts.push(component(`rib-${index}`, `AR-0${index + 1}`, 'Pavilion rib', 'Pavilion', 'aluminum', anchor, [(index - 3) * 0.12, 0.3, 0], segments.slice(1).map((end, i) => cylinder(segments[i], end, 0.062, 8)), { description: 'A reproducible rib profile generated from the seed, using a bounded height and crown variation.', properties: { Seed: String(seed), Crown: mm(crown), Segments: '3' }, annotation: index === 3 ? { label: 'Seeded pavilion rib', anchor, placement: 'left' } : undefined }))
  }
  const x = 1.47
  const armHeight = 0.64 + next() * 0.15
  const torso: Vec3 = [x, 0.74, 0.15]
  parts.push(component('character-core', 'AC-01', 'Character chassis', 'Character', 'polymer', torso, [0.38, 0.12, 0], [box(torso, [0.38, 0.38, 0.24]), box([x, 1.06, 0.17], [0.27, 0.24, 0.24])], {
    description: 'An original low-poly character assembled from a seeded chassis and limb proportions.', properties: { Seed: String(seed), Height: '1,180 mm' }, annotation: { label: 'Character chassis', anchor: [x, 1.1, 0.29], placement: 'right' },
  }))
  for (const side of [-1, 1]) {
    const arm: Vec3 = [x + side * 0.24, armHeight, 0.15]
    const leg: Vec3 = [x + side * 0.11, 0.29, 0.15]
    parts.push(component(`arm-${side}`, 'AC-02', 'Character arm', 'Character', 'polymer', arm, [side * 0.25, 0.12, 0], [box(arm, [0.12, 0.36, 0.12], side * 0.19)]))
    parts.push(component(`leg-${side}`, 'AC-03', 'Character leg', 'Character', 'steel', leg, [side * 0.13, -0.22, 0], [box(leg, [0.13, 0.41, 0.15]), box([leg[0], 0.055, 0.18], [0.17, 0.11, 0.22])]))
  }
  return parts
}

export const exhibits: Exhibit[] = [
  { id: 'trusses', number: '01', title: 'Light-gauge trusses', category: 'Cold-formed steel', modelId: 'T-101', assembly: 'Gable roof truss', description: 'A parameterized gable truss with formed channels, web members, and gusset plates.', parameter: { label: 'Truss span', unit: 'mm', min: 3400, max: 5400, step: 200, initial: 4400 }, defaultSelection: 'top-left', camera: [3.0, 2.5, 7.8], target: [0, 0.64, 0], generate: truss },
  { id: 'facade', number: '02', title: 'Facade systems', category: 'Building envelope', modelId: 'F-201', assembly: 'Rainscreen panel assembly', description: 'Modular aluminum cassettes with discrete carrier clips and a rail subframe.', parameter: { label: 'Panel bays', unit: 'bays', min: 2, max: 6, step: 1, initial: 4 }, defaultSelection: 'panel-1-1', camera: [4.3, 2.9, 7.5], target: [0, 1.2, 0], generate: facade },
  { id: 'steel', number: '03', title: 'Structural steel', category: 'Connections & assemblies', modelId: 'S-301', assembly: 'Beam-to-column connection', description: 'A bolted shear connection with inspectable members, fasteners, and welds.', parameter: { label: 'Beam length', unit: 'mm', min: 1400, max: 3200, step: 100, initial: 2300 }, defaultSelection: 'beam', camera: [4.8, 3.34, 7.2], target: [0.42, 1.38, 0], generate: steel },
  { id: 'storage', number: '04', title: 'Automated storage', category: 'Material handling', modelId: 'R-401', assembly: 'Rack and shuttle system', description: 'An automated storage and retrieval system with addressable rack positions and a transfer shuttle.', parameter: { label: 'Rack levels', unit: 'levels', min: 2, max: 6, step: 1, initial: 4 }, defaultSelection: 'load-1-1', camera: [4.6, 3.4, 7.1], target: [0, 1.2, 0.35], generate: storage },
  { id: 'procedural', number: '05', title: 'Procedural assets', category: 'Generative geometry', modelId: 'P-501', assembly: 'Seeded pavilion and character', description: 'A procedural pavilion and modular character generated from one reproducible seed.', parameter: { label: 'Generation seed', unit: '', min: 1, max: 99, step: 1, initial: 42 }, defaultSelection: 'rib-3', camera: [3.4, 2.8, 6.7], target: [-0.08, 0.92, 0], generate: procedural },
]
