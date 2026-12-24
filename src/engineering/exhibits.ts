import { box, cylinder, distance, feet, formatDimensions, formatInches, inches } from './model.ts'
import type { Component, Exhibit, Material, Point2, Solid, Vec3 } from './model.ts'

function component(id: string, designation: string, name: string, assembly: string, material: Material, anchor: Vec3, explode: Vec3, solids: Solid[], details: Partial<Component> = {}): Component {
  return { id, designation, name, assembly, material, anchor, explode, solids, description: '', properties: {}, ...details }
}

const pointInches = (x: number, y: number, z: number): Vec3 => [inches(x), inches(y), inches(z)]

function wideFlange(center: Vec3, axis: 'x' | 'y', section: NonNullable<Component['section']>) {
  const { depth, width, web, flange, length } = section
  const [x, y, z] = center
  const offset = (depth - flange) / 2
  return axis === 'x'
    ? [box([x, y - offset, z], [length, flange, width]), box([x, y + offset, z], [length, flange, width]), box(center, [length, depth - 2 * flange, web])]
    : [box([x - offset, y, z], [flange, length, width]), box([x + offset, y, z], [flange, length, width]), box(center, [depth - 2 * flange, length, web])]
}

function steel(span: number) {
  const length = feet(span)
  const columnCenter = pointInches(-25.5, 61, 0)
  const beam = { depth: inches(17), width: inches(9.5), web: inches(0.5), flange: inches(1), length }
  const column = { depth: inches(16), width: inches(16), web: inches(1), flange: inches(1.375), length: inches(118) }
  const columnFace = columnCenter[0] + column.depth / 2
  const beamEndClearance = inches(1)
  const beamCenter: Vec3 = [columnFace + beamEndClearance + length / 2, inches(85.5), 0]
  const plateSize = pointInches(14.5, 12, 0.75)
  const plateCenter: Vec3 = [columnFace + plateSize[0] / 2, beamCenter[1], (beam.web + plateSize[2]) / 2]
  const plateFace = beam.web / 2 + plateSize[2]
  const weldFrom: Vec3 = [columnFace, plateCenter[1] - inches(5), plateFace]
  const weldTo: Vec3 = [columnFace, plateCenter[1] + inches(5), plateFace]
  const weldLeg = inches(0.25)
  const weldAnchor: Vec3 = [columnFace, plateCenter[1], plateFace]
  const boltDiameter = inches(1.125)
  const boltSpacing = inches(2.75)
  const weldToBoltLine = inches(10.25)
  const baseCenter = pointInches(-25.5, 1, 0)
  const baseSize = pointInches(28, 2, 27)
  const parts = [
    component('beam', 'B-01', 'Wide-flange beam', 'Primary framing', 'steel', beamCenter, [0.68, 0.27, 0], wideFlange(beamCenter, 'x', beam), {
      description: 'The model shows the shear load path from the beam web through the bolts and plate to the column flange.',
      section: beam, properties: { Section: 'Idealized I-section', 'Assumed grade': 'ASTM A992', Length: formatInches(length), 'End clearance': formatInches(beamEndClearance) },
      annotation: { label: 'Wide-flange beam', anchor: [beamCenter[0] + length * 0.15, beamCenter[1] + beam.depth * 0.375, beam.width / 2], placement: 'right' },
    }),
    component('column', 'C-01', 'Wide-flange column', 'Primary framing', 'steel', columnCenter, [-0.4, 0, 0], wideFlange(columnCenter, 'y', column), {
      description: 'A wide-flange support receives load from the beam connection and transfers it to the base plate.',
      section: column, properties: { Section: 'Idealized I-section', 'Assumed grade': 'ASTM A992', Length: formatInches(column.length) },
      annotation: { label: 'Wide-flange column', anchor: pointInches(-25.5, 103, 8), placement: 'left' },
    }),
    component('shear-plate', 'PL-01', 'Shear tab plate', 'Shear connection', 'steel', plateCenter, [0.08, 0.1, 0.46], [box(plateCenter, plateSize)], {
      description: 'A single plate meets the column flange and carries a vertical row of four bolts through the beam web.',
      properties: { 'Assumed grade': 'ASTM A36', Thickness: formatInches(plateSize[2]), Dimensions: formatDimensions(plateSize[0], plateSize[1]), 'Weld to bolt line': formatInches(weldToBoltLine) },
      annotation: { label: 'Shear tab plate', anchor: pointInches(-6.5, 80, 1), placement: 'right' },
    }),
    component('weld', 'W-01', 'Fillet weld', 'Shear connection', 'steel', weldAnchor, [-0.12, 0.02, 0.22], [{ kind: 'fillet', from: weldFrom, to: weldTo, leg: weldLeg }], {
      description: 'One illustrative weld bead runs along the positive-Z plate face. The callout follows that bead as the camera orbits.',
      properties: { Leg: formatInches(weldLeg), Length: formatInches(distance(weldFrom, weldTo)), Side: 'Positive Z plate face' },
      annotation: { label: `${formatInches(weldLeg)} fillet`, anchor: [weldAnchor[0], weldAnchor[1], weldAnchor[2] + weldLeg], placement: 'below', weld: { from: weldFrom, to: weldTo, leg: weldLeg, side: 'near' } },
    }),
    component('base', 'PL-02', 'Column base plate', 'Foundation', 'steel', baseCenter, [0, -0.32, 0], [box(baseCenter, baseSize)], {
      description: 'The base plate provides a bearing surface and an interface for four anchor rods.',
      properties: { 'Assumed grade': 'ASTM A36', Thickness: formatInches(baseSize[1]), Dimensions: formatDimensions(baseSize[0], baseSize[2]) },
      annotation: { label: 'Base plate', anchor: pointInches(-31, 2, 12), placement: 'left' },
    }),
  ]

  for (let index = 0; index < 4; index++) {
    const y = plateCenter[1] + (index - 1.5) * boltSpacing
    const x = columnFace + weldToBoltLine
    const front: Vec3 = [x, y, plateFace]
    const back: Vec3 = [x, y, -beam.web / 2]
    parts.push(component(`bolt-${index + 1}`, 'F-01', 'Hex bolt assembly', 'Shear connection', 'fastener', front, [0.15, 0.12, 0.72], [
      cylinder(back, front, boltDiameter / 2),
      cylinder(front, [x, y, plateFace + inches(0.75)], inches(1.125), 6),
      cylinder([x, y, back[2] - inches(0.75)], back, inches(1.125), 6),
    ], { description: 'A simplified round shank, hex head, and nut form one schedule item.', properties: { Diameter: formatInches(boltDiameter), 'Vertical spacing': formatInches(boltSpacing), Grip: formatInches(distance(back, front)), Position: `${index + 1} of 4` } }))
  }
  const rodDiameter = inches(1.125)
  for (const [index, [x, z]] of [[-35.5, -10], [-35.5, 10], [-15.5, -10], [-15.5, 10]].entries()) {
    const plateTop = pointInches(x, 2, z)
    const rodBottom = pointInches(x, -2.5, z)
    parts.push(component(`anchor-${index + 1}`, 'F-02', 'Anchor rod assembly', 'Foundation', 'fastener', plateTop, [0, 0.25, 0], [
      cylinder(rodBottom, plateTop, rodDiameter / 2),
      cylinder(plateTop, pointInches(x, 3.125, z), inches(1.125), 6),
    ], { description: 'A short rod and nut show the base plate interface. The rod length applies to the rendered geometry.', properties: { Diameter: formatInches(rodDiameter), 'Modeled rod length': formatInches(distance(rodBottom, plateTop)), Position: `${index + 1} of 4` } }))
  }
  return parts
}

export const trussOverhang = feet(1)

function truss(span: number) {
  const length = feet(span)
  const heelY = inches(9)
  const rise = length / 2 * (5 / 12)
  const nodes: Point2[] = [[-length / 2, heelY], [0, heelY + rise], [length / 2, heelY]]
  const chordHalfDepth = inches(2.5)
  const chordThickness = inches(5 / 64)
  const front = inches(1.5)
  const chordInside = front - chordThickness
  const webThickness = inches(1 / 16)
  const webFace = front + webThickness
  const parts: Component[] = []
  const chordLines = nodes.map((from, index) => {
    const to = nodes[(index + 1) % nodes.length]
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    const length = Math.hypot(dx, dy)
    return { from, direction: [dx / length, dy / length] as Point2, normal: [-dy / length, dx / length] as Point2 }
  })
  const dot = (a: Point2, b: Point2) => a[0] * b[0] + a[1] * b[1]
  const translate = (point: Point2, direction: Point2, amount: number): Point2 => [point[0] + direction[0] * amount, point[1] + direction[1] * amount]
  const signedDistance = ({ from, normal }: typeof chordLines[number], point: Point2) => (point[0] - from[0]) * normal[0] + (point[1] - from[1]) * normal[1]
  const prism = (outline: Point2[], fromZ: number, toZ: number): Solid => ({ kind: 'prism', outline, fromZ, toZ })
  const eaveX = length / 2 + trussOverhang
  const chords = [
    { id: 'top-left', code: 'TC-01', name: 'Top chord', position: 'Left', explode: [-0.19, 0.35, 0.06], startX: -eaveX, endX: 0 },
    { id: 'top-right', code: 'TC-01', name: 'Top chord', position: 'Right', explode: [0.19, 0.35, 0.06], startX: 0, endX: eaveX },
    { id: 'bottom', code: 'BC-01', name: 'Bottom chord', position: 'Bottom', explode: [0, -0.31, 0], startX: null, endX: null },
  ] as const
  for (const [index, { id, code, name, position, explode, startX, endX }] of chords.entries()) {
    const { from, direction, normal } = chordLines[index]
    const cut = (offset: number, x: number | null, topChord: typeof chordLines[number]) => {
      const origin = translate(from, normal, offset)
      // The top chords have plumb cuts at the eaves and ridge. The bottom chord fits between their undersides.
      const along = x === null ? (-chordHalfDepth - signedDistance(topChord, origin)) / dot(topChord.normal, direction)
        : (x - origin[0]) / direction[0]
      return translate(origin, direction, along)
    }
    const start = (offset: number) => cut(offset, startX, chordLines[1])
    const end = (offset: number) => cut(offset, endX, chordLines[0])
    const strip = (inner: number, outer: number) => [start(inner), end(inner), end(outer), start(outer)]
    const [a, b] = [start(0), end(0)]
    const anchor: Vec3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, front]
    parts.push(component(id, code, name, 'Chords', 'steel', anchor, explode, [
      prism(strip(-chordHalfDepth, chordHalfDepth), chordInside, front),
      prism(strip(-chordHalfDepth, -chordHalfDepth + chordThickness), -front, chordInside),
      prism(strip(chordHalfDepth - chordThickness, chordHalfDepth), -front, chordInside),
    ], {
      description: startX === null ? 'A cold-formed C-channel with planar heel cuts that fit against the underside of each top chord.'
        : 'A cold-formed C-channel with plumb cuts at the ridge and eave. The chord extends past the heel to form the eave.',
      properties: { Profile: 'Idealized unlipped channel', 'Depth × flange': formatDimensions(chordHalfDepth * 2, front * 2), Thickness: formatInches(chordThickness, 64), 'Centerline length': formatInches(Math.hypot(b[0] - a[0], b[1] - a[1])),
        ...(startX === null ? {} : { 'Horizontal overhang': formatInches(trussOverhang) }), Position: position },
      annotation: index === 0 ? { label: 'C-channel chord', anchor, placement: 'left' } : undefined,
    }))
  }

  const webs = [
    { id: 'web-left', code: 'WB-01', name: 'Diagonal web', position: 'Left', from: [-length / 4, heelY + rise / 2], to: [-inches(10), heelY], explode: [-0.18, 0, 0.32] },
    { id: 'web-right', code: 'WB-01', name: 'Diagonal web', position: 'Right', from: [length / 4, heelY + rise / 2], to: [inches(10), heelY], explode: [0.18, 0, 0.32] },
    { id: 'king', code: 'WB-02', name: 'King post', position: 'Center', from: nodes[1], to: [0, heelY], explode: [0, 0, 0.39] },
  ] as const
  for (const { id, code, name, position, from, to, explode } of webs) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1])
    const direction: Point2 = [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
    const normal: Point2 = [-direction[1], direction[0]]
    // Intersect a line along the web with the three offset chord centerlines.
    const ends = (across: number, chordOffset: number) => {
      const origin = translate(from, normal, across)
      let start = -Infinity
      let end = Infinity
      for (const line of chordLines) {
        const rate = dot(line.normal, direction)
        if (Math.abs(rate) < 1e-9) continue
        const limit = (chordOffset - signedDistance(line, origin)) / rate
        if (rate < 0) start = Math.max(start, limit)
        else end = Math.min(end, limit)
      }
      return [translate(origin, direction, start), translate(origin, direction, end)] as const
    }
    const halfDepth = inches(1)
    const webWidth = inches(1.75)
    const lapOffset = inches(1.75)
    // The flat webs lap face to face. Shorter returns leave the lap and screw heads exposed.
    const flangeStop = -chordHalfDepth
    const strip = (low: number, high: number, chordOffset: number) => {
      const [lowStart, lowEnd] = ends(low, chordOffset)
      const [highStart, highEnd] = ends(high, chordOffset)
      return [lowStart, lowEnd, highEnd, highStart]
    }
    const [start, end] = ends(0, lapOffset)
    const anchor: Vec3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, webFace]
    parts.push(component(id, code, name, 'Web members', 'steel', anchor, explode, [
      prism(strip(-halfDepth, halfDepth, lapOffset), front, webFace),
      prism(strip(-halfDepth, -halfDepth + webThickness, flangeStop), webFace, front + webWidth),
      prism(strip(halfDepth - webThickness, halfDepth, flangeStop), webFace, front + webWidth),
    ], {
      description: 'The web laps the face of each chord with two modeled screws per joint. The flanges stop short of the lap.',
      properties: { Profile: 'Idealized unlipped channel', 'Depth × flange': formatDimensions(halfDepth * 2, webWidth), Thickness: formatInches(webThickness), 'Centerline length': formatInches(Math.hypot(end[0] - start[0], end[1] - start[1])), Position: position },
    }))

    const shankLength = inches(0.5)
    const shankDiameter = inches(7 / 32)
    for (const [column, across] of [-inches(0.5), inches(0.5)].entries()) {
      for (const [joint, [x, y]] of ends(across, inches(0.5)).entries()) {
        const screwAnchor: Vec3 = [x, y, webFace + inches(3 / 16)]
        parts.push(component(`screw-${id}-${joint}-${column}`, 'SC-01', 'Self-drilling screw', 'Web-to-chord fasteners', 'fastener', screwAnchor, [0, 0, 0.56 + column * 0.065], [
          cylinder([x, y, webFace - shankLength], [x, y, webFace], shankDiameter / 2),
          cylinder([x, y, webFace], screwAnchor, inches(7 / 32), 6),
        ], {
          description: 'The screw passes through the lapped web plates. The model uses a simplified shank and hex head.',
          properties: { Diameter: formatInches(shankDiameter, 32), 'Shank length': formatInches(shankLength), Position: `${position} web, ${joint === 0 ? 'top' : 'bottom'} ${column + 1}` },
          annotation: id === 'web-right' && joint === 0 && column === 1 ? { label: 'Web-to-chord screw', anchor: screwAnchor, placement: 'right' } : undefined,
        }))
      }
    }
  }
  return parts
}

function facade(bays: number) {
  const parts: Component[] = []
  const pitch = inches(32.5)
  const rowPitch = inches(31)
  const joint = inches(1.5)
  const width = pitch - joint
  const height = rowPitch - joint
  const sheet = inches(0.25)
  const depth = inches(1.5)
  const faceZ = inches(5.125)
  const returnZ = faceZ - (sheet + depth) / 2
  const railZ = -inches(3.125)
  const railSize = pointInches(2.25, 94, 3.5)
  const clipBack = railZ + railSize[2] / 2
  const clipFront = returnZ - depth / 2
  const clipSize: Vec3 = [inches(5), joint, clipFront - clipBack]
  const start = -(bays - 1) * pitch / 2
  for (let col = 0; col < bays; col++) {
    const x = start + col * pitch
    for (let row = 0; row < 3; row++) {
      const y = inches(16.5) + row * rowPitch
      const anchor: Vec3 = [x, y, faceZ]
      const id = `panel-${col}-${row}`
      parts.push(component(id, 'FP-01', 'Folded cassette', 'Panel cassettes', 'aluminum', anchor, [(col - (bays - 1) / 2) * 0.15, (row - 1) * 0.19, 0.45], [
        box(anchor, [width, height, sheet]),
        ...[-1, 1].map(side => box([x + side * (width - sheet) / 2, y, returnZ], [sheet, height, depth])),
        ...[-1, 1].map(side => box([x, y + side * (height - sheet) / 2, returnZ], [width - 2 * sheet, sheet, depth])),
      ], { description: 'A folded aluminum face with four returns and consistent joints between modules.', properties: { Face: formatDimensions(width, height), Return: formatInches(depth), Joint: formatInches(joint) }, annotation: id === 'panel-1-1' ? { label: 'Folded cassette', anchor, placement: 'right' } : undefined }))
    }
  }
  for (let col = 0; col <= bays; col++) {
    const x = start + (col - 0.5) * pitch
    const railCenter: Vec3 = [x, railSize[1] / 2, railZ]
    parts.push(component(`rail-${col}`, 'FR-01', 'Vertical rail', 'Subframe', 'aluminum', railCenter, [(col - bays / 2) * 0.17, 0, -0.25], [box(railCenter, railSize)], { properties: { Length: formatInches(railSize[1]) } }))
    for (let row = 0; row < 3; row++) {
      const y = inches(16.5) + row * rowPitch
      const anchor: Vec3 = [x, y, (clipBack + clipFront) / 2]
      parts.push(component(`clip-${col}-${row}`, 'FC-01', 'Carrier clip', 'Subframe', 'steel', anchor, [0, 0, -0.14], [box(anchor, clipSize)], { properties: { Width: formatInches(clipSize[0]) } }))
    }
  }
  return parts
}

function storage(levels: number) {
  const parts: Component[] = []
  const height = inches(levels * 22 + 12)
  const posts = [-63, -21, 21, 63].map(inches)
  const faces = [-19, 19].map(inches)
  for (const [col, x] of posts.entries()) {
    for (const [side, z] of faces.entries()) {
      parts.push(component(`post-${col}-${side}`, 'RP-01', 'Rack upright', 'Rack structure', 'steel', [x, height / 2, z], [x * 0.12, 0, z * 0.4], [box([x, height / 2, z], [inches(2.625), height, inches(2.625)])], { properties: { Height: formatInches(height) } }))
    }
  }
  for (let level = 0; level < levels; level++) {
    const y = inches(9.5 + level * 22)
    for (let bay = 0; bay < posts.length - 1; bay++) {
      const x = (posts[bay] + posts[bay + 1]) / 2
      const anchor: Vec3 = [x, y, 0]
      const shelfSize = pointInches(39.375, 1.5, 36)
      parts.push(component(`shelf-${bay}-${level}`, 'RS-01', 'Load support', 'Rack structure', 'steel', anchor, [x * 0.16, (level - levels / 2) * 0.17, 0], [box(anchor, shelfSize)], { properties: { Elevation: formatInches(y) } }))
      if ((bay * 3 + level) % 4 !== 2) {
        const base = y + shelfSize[1] / 2
        const toteWidth = inches(28)
        const wallY = base + inches(5.5)
        const load: Vec3 = [x, wallY, 0]
        parts.push(component(`load-${bay}-${level}`, 'UT-01', 'Unit tote', 'Stored loads', 'polymer', load, [0, (level - levels / 2) * 0.18, 0.49], [
          box([x, base + inches(0.75), 0], [toteWidth, inches(1.5), inches(26)]),
          ...[-1, 1].map(side => box([x, wallY, side * inches(12.625)], [toteWidth, inches(8), inches(0.75)])),
          ...[-1, 1].map(side => box([x + side * inches(13.625), wallY, 0], pointInches(0.75, 8, 24.5))),
        ], {
          description: 'A representative tote occupying one addressable rack position.', properties: { Address: `B${bay + 1} / L${level + 1}`, Width: formatInches(toteWidth) }, annotation: bay === 1 && level === 1 ? { label: 'Addressable load', anchor: [x, wallY + inches(4), inches(13)], placement: 'right' } : undefined,
        }))
      }
    }
  }
  const shuttleSize = pointInches(30, 9, 26)
  parts.push(component('shuttle', 'ST-01', 'Transfer shuttle', 'Handling equipment', 'aluminum', pointInches(35, 12.5, 43), [0.3, 0, 0.44], [box(pointInches(35, 10.25, 43), shuttleSize), box(pointInches(35, 16, 43), pointInches(26.5, 2.5, 22.5))], { properties: { Envelope: formatDimensions(shuttleSize[0], shuttleSize[2]) }, annotation: { label: 'Transfer shuttle', anchor: pointInches(35, 14, 56), placement: 'below' } }))
  for (const [index, z] of [33, 53].entries()) {
    const center = pointInches(0, 3.75, z)
    parts.push(component(`track-${index}`, 'TR-01', 'Shuttle rail', 'Handling equipment', 'steel', center, [0, -0.15, 0.23], [box(center, pointInches(140, 4, 3))]))
  }
  return parts
}

export const exhibits: Exhibit[] = [
  { id: 'trusses', title: 'Light-gauge trusses', category: 'Cold-formed steel', modelId: 'T-101', assembly: 'Gable roof truss', description: 'A parameterized gable truss with overhanging C-channel top chords and screwed web members.',
    assumptions: 'Unlipped channels use sharp corners and uniform thickness. Webs lap the chord faces with two schematic screws per end. The ridge and heel cuts show member fit. This is a geometry and quantity model.',
    parameter: { label: 'Truss span', unit: 'ft', min: 12, max: 18, step: 1, initial: 14 }, defaultSelection: 'top-left', camera: [3.0, 2.5, 7.8], target: [0, 0.64, 0], generate: truss },
  { id: 'facade', title: 'Facade systems', category: 'Building envelope', modelId: 'F-201', assembly: 'Rainscreen panel assembly', description: 'Modular aluminum cassettes with discrete carrier clips and a rail subframe.',
    assumptions: 'Cassette faces and returns use flat plates with sharp corners. Rails and clips use solid rectangular sections. Clip and rail interfaces are schematic.',
    parameter: { label: 'Panel bays', unit: 'bays', min: 2, max: 6, step: 1, initial: 4 }, defaultSelection: 'panel-1-1', camera: [4.3, 2.9, 7.5], target: [0, 1.2, 0], generate: facade },
  { id: 'steel', title: 'Structural steel', category: 'Connections & assemblies', modelId: 'S-301', assembly: 'Beam-to-column connection', description: 'A bolted shear connection with inspectable members, fasteners, and welds.',
    assumptions: 'The shear tab uses four schematic bolts and one positive-Z fillet bead. Anchor rods show the base plate interface. This is a geometry and quantity model. Connection capacities are unevaluated.',
    parameter: { label: 'Beam length', unit: 'ft', min: 5, max: 10, step: 0.5, initial: 7.5 }, defaultSelection: 'beam', camera: [4.8, 3.34, 7.2], target: [0.42, 1.38, 0], generate: steel },
  { id: 'storage', title: 'Automated storage', category: 'Material handling', modelId: 'R-401', assembly: 'Rack and shuttle system', description: 'An automated storage and retrieval system with addressable rack positions and a transfer shuttle.',
    assumptions: 'Uprights, supports, rails, and the shuttle use solid placeholders for their envelopes. Tote mass covers the container only. Rack joints are schematic.',
    parameter: { label: 'Rack levels', unit: 'levels', min: 2, max: 6, step: 1, initial: 4 }, defaultSelection: 'load-1-1', camera: [4.6, 3.4, 7.1], target: [0, 1.2, 0.35], generate: storage },
]
