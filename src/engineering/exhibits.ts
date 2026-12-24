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
const trussPitch = { label: 'Roof pitch', unit: ':12', min: 4, max: 6, step: 1, initial: 5 }

function truss(span: number, pitch = trussPitch.initial) {
  const halfSpan = feet(span) / 2
  const bottomY = inches(7)
  const topAtHeel = bottomY + inches(13)
  const ridgeY = topAtHeel + halfSpan * pitch / 12
  const eaveX = halfSpan + trussOverhang
  const ridgeSetback = inches(1.75)
  const chordHalfFlange = inches(0.75)
  const chordThickness = inches(5 / 64)
  const webSize = inches(1.5)
  const webHalfSize = webSize / 2
  const webThickness = inches(1 / 16)
  const clearOpening = webSize + inches(1 / 16)
  const chordInside = clearOpening / 2
  const chordFront = chordInside + chordThickness
  const webBack = chordInside - webSize
  const seatDepth = chordHalfFlange - chordThickness - inches(1 / 16)
  const jointThickness = inches(0.125)
  const peakSide = chordInside + jointThickness
  const socketRoof = ridgeY - inches(1.25)
  const peakSeatY = ridgeY - inches(2.875)

  function memberLine(from: Point2, to: Point2) {
    const dx = to[0] - from[0]
    const dy = to[1] - from[1]
    const length = Math.hypot(dx, dy)
    return { from, axis: [dx / length, dy / length] as Point2, normal: [-dy / length, dx / length] as Point2 }
  }
  type Line = ReturnType<typeof memberLine>
  const dot = (a: Point2, b: Point2) => a[0] * b[0] + a[1] * b[1]
  const delta = (point: Point2, origin: Point2): Point2 => [point[0] - origin[0], point[1] - origin[1]]
  const shift = (point: Point2, direction: Point2, distance: number): Point2 =>
    [point[0] + direction[0] * distance, point[1] + direction[1] * distance]
  const pointOn = (line: Line, along: number, across = 0) => shift(shift(line.from, line.axis, along), line.normal, across)
  const alongAtX = (line: Line, x: number) => (x - line.from[0]) / line.axis[0]
  const prism = (outline: Point2[], fromZ: number, toZ: number): Solid => ({ kind: 'prism', outline, fromZ, toZ })
  const strip = (line: Line, start: number, end: number, low: number, high: number) =>
    [pointOn(line, start, low), pointOn(line, end, low), pointOn(line, end, high), pointOn(line, start, high)]
  const lines = {
    left: memberLine([-halfSpan, topAtHeel], [0, ridgeY]),
    right: memberLine([0, ridgeY], [halfSpan, topAtHeel]),
    bottom: memberLine([halfSpan, bottomY], [-halfSpan, bottomY]),
    peak: memberLine([0, peakSeatY], [1, peakSeatY]),
  }
  type Seat = keyof typeof lines
  const webs: Component[] = []
  const fasteners: Component[] = []

  const shankLength = inches(0.5)
  const shankDiameter = inches(7 / 32)
  function addScrew(id: string, point: Point2, surface: number, position: string, assembly = 'Web-to-chord fasteners') {
    const [x, y] = point
    const anchor: Vec3 = [x, y, surface + inches(3 / 16)]
    fasteners.push(component(id, 'SC-01', 'Self-drilling screw', assembly, 'fastener', anchor, [0, 0, 0.52], [
      cylinder([x, y, surface - shankLength], [x, y, surface], shankDiameter / 2),
      cylinder([x, y, surface], anchor, inches(7 / 32), 6),
    ], {
      description: 'A simplified shank and hex head secure the overlapping steel plates.',
      properties: { Diameter: formatInches(shankDiameter, 32), 'Shank length': formatInches(shankLength), Position: position },
    }))
  }

  function addWeb(id: string, code: string, name: string, position: string, bottomX: number, topSeat: Seat, topX: number, note?: string) {
    const start = pointOn(lines.bottom, alongAtX(lines.bottom, bottomX))
    const end = pointOn(lines[topSeat], alongAtX(lines[topSeat], topX))
    const web = memberLine(start, end)
    const cutAt = (seat: Seat, across: number, offset: number) => {
      const line = lines[seat]
      const origin = pointOn(web, 0, across)
      const along = (offset - dot(delta(origin, line.from), line.normal)) / dot(web.axis, line.normal)
      return shift(origin, web.axis, along)
    }
    const topDepth = topSeat === 'peak' ? socketRoof - peakSeatY - inches(1 / 16) : seatDepth
    const webStrip = (low: number, high: number) =>
      [cutAt('bottom', low, seatDepth), cutAt(topSeat, low, topDepth), cutAt(topSeat, high, topDepth), cutAt('bottom', high, seatDepth)]
    const fullWidth = webStrip(-webHalfSize, webHalfSize)
    const anchor: Vec3 = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, chordInside]
    webs.push(component(id, code, name, 'Web members', 'steel', anchor, [0, 0, -0.3], [
      prism(fullWidth, chordInside - webThickness, chordInside),
      prism(fullWidth, webBack, webBack + webThickness),
      prism(webStrip(-webHalfSize, -webHalfSize + webThickness), webBack + webThickness, chordInside - webThickness),
      prism(webStrip(webHalfSize - webThickness, webHalfSize), webBack + webThickness, chordInside - webThickness),
    ], {
      description: note ?? 'The ends of the hollow square tube seat between the inward-facing chord flanges.',
      properties: {
        Profile: 'Square steel tube', 'Outside dimensions': formatDimensions(webSize, webSize),
        'Wall thickness': formatInches(webThickness, 64),
        'Centerline length': formatInches(Math.hypot(...delta(cutAt(topSeat, 0, topDepth), cutAt('bottom', 0, seatDepth)))),
        Position: position,
      },
      annotation: id === 'heel-right' ? { label: 'Vertical heel web', anchor, placement: 'right' } : undefined,
    }))

    for (const [joint, seat] of (['bottom', topSeat] as const).entries()) {
      for (const [column, across] of [-inches(0.375), inches(0.375)].entries()) {
        addScrew(`screw-${id}-${joint}-${column}`, cutAt(seat, across, 0), seat === 'peak' ? peakSide : chordFront,
          `${position} ${name.toLowerCase()}, ${joint === 0 ? 'bottom' : 'top'} ${column + 1}`)
      }
    }
  }

  for (const [side, sign, label] of [['left', -1, 'Left'], ['right', 1, 'Right']] as const) {
    const heelX = halfSpan - inches(1.25)
    const jointSpacing = inches(2.25)
    const innerTop = 0.31 * halfSpan
    const middleBottom = 0.54 * halfSpan
    const outerTop = 0.77 * halfSpan
    for (const [index, [low, high]] of [
      [inches(4.5), innerTop - jointSpacing],
      [middleBottom - jointSpacing, innerTop + jointSpacing],
      [middleBottom + jointSpacing, outerTop - jointSpacing],
      [heelX - inches(3.5), outerTop + jointSpacing],
    ].entries()) {
      addWeb(index === 0 ? `web-${side}` : `web-${side}-${index + 1}`, 'WB-01', 'Diagonal web',
        `${label} bay ${index + 1}`, sign * low, side, sign * high)
    }
    addWeb(`heel-${side}`, 'WB-03', 'Vertical heel web', label, sign * heelX, side, sign * heelX,
      'This square tube closes the final bracing bay at the heel. The top chord continues past the heel to the eave.')
  }
  addWeb('king', 'WB-02', 'King post', 'Center', 0, 'peak', 0,
    'The center tube nests between the peak joint’s two side walls and fastens through the front wall.')

  const chords = ([
    { seat: 'left', id: 'top-left', mark: 'TC-01', name: 'Top chord', position: 'Left', ends: [-eaveX, -ridgeSetback], explode: [-0.19, 0.33, 0.06] },
    { seat: 'right', id: 'top-right', mark: 'TC-01', name: 'Top chord', position: 'Right', ends: [ridgeSetback, eaveX], explode: [0.19, 0.33, 0.06] },
    { seat: 'bottom', id: 'bottom', mark: 'BC-01', name: 'Bottom chord', position: 'Bottom', ends: [halfSpan, -halfSpan], explode: [0, -0.28, 0] },
  ] as const).map(({ seat, id, mark, name, position, ends, explode }) => {
    const line = lines[seat]
    const [start, end] = ends.map(x => alongAtX(line, x))
    const anchor: Vec3 = [...pointOn(line, (start + end) / 2), chordFront]
    // The closed back sits outside the truss. Both flanges project inward toward the web members.
    const flange = strip(line, start, end, -chordHalfFlange, chordHalfFlange)
    const solids = [
      prism(flange, chordInside, chordFront),
      prism(strip(line, start, end, chordHalfFlange - chordThickness, chordHalfFlange), -chordInside, chordInside),
      prism(flange, -chordFront, -chordInside),
    ]
    const isBottom = seat === 'bottom'
    return component(id, mark, name, 'Chords', 'steel', anchor, explode, solids, {
      description: isBottom ? 'The channel opens upward to receive the square web tubes. Square cuts end the chord at the heels.'
        : 'The channel opens downward to receive the web tubes and the peak joint. The square-cut chord projects 12 inches past the heel.',
      properties: {
        Profile: 'Unlipped C-channel', Depth: formatInches(2 * chordFront, 32), 'Flange width': formatInches(2 * chordHalfFlange),
        Thickness: formatInches(chordThickness, 64), 'Clear opening': formatInches(clearOpening), 'Centerline length': formatInches(end - start),
        Opening: isBottom ? 'Upward' : 'Downward', 'End cuts': 'Square to member',
        ...(!isBottom && { 'Horizontal overhang': formatInches(trussOverhang) }), Position: position,
      },
      annotation: seat === 'left' ? { label: 'C-channel chord', anchor, placement: 'left' } : undefined,
    })
  })

  const leftSleeve = memberLine([0, ridgeY], [-feet(1), ridgeY - inches(pitch)])
  const rightSleeve = memberLine([0, ridgeY], [feet(1), ridgeY - inches(pitch)])
  const sleeveStart = inches(1.1875)
  const sleeveEnd = inches(7.5)
  const sleeveHalfWidth = inches(0.5)
  const sleeveInside = chordInside - jointThickness
  function ridgeSleeve(line: Line, flangeStart: number, spineSide: -1 | 1) {
    const flanges = strip(line, flangeStart, sleeveEnd, -sleeveHalfWidth, sleeveHalfWidth)
    const spineEdges = spineSide === 1
      ? [sleeveHalfWidth - jointThickness, sleeveHalfWidth] as const
      : [-sleeveHalfWidth, -sleeveHalfWidth + jointThickness] as const
    return [
      prism(flanges, sleeveInside, chordInside),
      prism(strip(line, sleeveStart, sleeveEnd, ...spineEdges), -sleeveInside, sleeveInside),
      prism(flanges, -chordInside, -sleeveInside),
    ]
  }
  // The center socket sits on the outside of the left hinge ears, leaving a pocket for the king post below the pin.
  const atRidge = (x: number, y: number): Point2 => [inches(x), ridgeY + inches(y)]
  const socketCheek = [atRidge(-0.875, -3.625), atRidge(0.875, -3.625), atRidge(1.25, -0.25),
    atRidge(1.25, 0.125), atRidge(0.4, 0.625), atRidge(-0.625, 0.625), atRidge(-0.875, -0.25)]
  const socketCap: Point2[] = [[-inches(0.8125), socketRoof], [inches(0.8125), socketRoof],
    [inches(0.8125), socketRoof + jointThickness], [-inches(0.8125), socketRoof + jointThickness]]
  const peakAnchor: Vec3 = [0, ridgeY, peakSide]
  const peak = component('peak-joint', 'PJ-01', 'Adjustable peak joint', 'Ridge connection', 'steel', peakAnchor, [0, -0.16, 0.25], [
    ...ridgeSleeve(leftSleeve, -inches(0.625), -1),
    ...ridgeSleeve(rightSleeve, sleeveStart, 1),
    prism(socketCheek, chordInside, peakSide),
    prism(socketCap, -chordInside, chordInside),
    prism(socketCheek, -peakSide, -chordInside),
  ], {
    description: 'Two C-shaped halves seat in the top chords and pivot on a shared pin. The center pocket opens downward to receive the king post.',
    properties: { 'Roof pitch': `${pitch}:12`, 'Plate thickness': formatInches(jointThickness), 'Socket opening': formatInches(clearOpening), 'Joint type': 'Pinned clamshell' },
    annotation: { label: 'Adjustable peak joint', anchor: peakAnchor, placement: 'right' },
  })
  const pivotRadius = inches(0.1875)
  const pin = component('peak-pin', 'PN-01', 'Ridge pivot pin', 'Ridge connection', 'fastener', peakAnchor, [0, -0.16, 0.39], [
    cylinder([0, ridgeY, -peakSide], peakAnchor, pivotRadius),
    cylinder([0, ridgeY, -peakSide - inches(0.125)], [0, ridgeY, -peakSide], inches(0.325), 6),
    cylinder(peakAnchor, [0, ridgeY, peakSide + inches(0.125)], inches(0.325), 6),
  ], { properties: { Diameter: formatInches(2 * pivotRadius) } })
  for (const [label, line] of [['Left', leftSleeve], ['Right', rightSleeve]] as const) {
    for (const [index, along] of [inches(4), inches(6)].entries()) {
      addScrew(`screw-peak-${label.toLowerCase()}-${index}`, pointOn(line, along), chordFront, `${label} ridge sleeve ${index + 1}`, 'Ridge connection')
    }
  }
  return [...chords, ...webs, peak, pin, ...fasteners]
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
  { id: 'trusses', title: 'Light-gauge trusses', category: 'Cold-formed steel', modelId: 'T-101', assembly: 'Gable roof truss', description: 'Small C-channel chords frame zigzag webs, vertical heels, and a pinned peak joint.',
    assumptions: 'The top channels open downward and the bottom channel opens upward. The 1½ in square tubes fit into 1 9/16 in clear openings. Bracing stops at the vertical heels. The peak sleeves follow the roof pitch, and the center pocket receives the king post.',
    parameter: { label: 'Truss span', unit: 'ft', min: 12, max: 18, step: 1, initial: 14 }, secondaryParameter: trussPitch,
    defaultSelection: 'top-left', camera: [1.55, 2.15, 8.25], target: [0, 0.84, 0], generate: truss },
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
